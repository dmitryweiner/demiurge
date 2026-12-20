import { articulate } from './joint';
import { applyBrush, cutRims } from './brush';
import { Vector3 } from 'three';
import { planeFrame } from './plane';
import type { Manifold } from 'manifold-3d';
import { CsgScope, fromManifold, toManifold, type CsgApi } from 'maker-kit/csg/manifold';
import { isValidMesh } from 'maker-kit/3d/mesh';
import { encodeSTL, parseSTL } from 'maker-kit/3d/stl';
import { assessExport, validateMesh } from 'maker-kit/3d/validate';
import type { Mark, Plane, Preview, Joint } from '../worker/protocol';

export function openBody(api: CsgApi, data: ArrayBuffer): Manifold {
  const mesh = parseSTL(data);
  if (!isValidMesh(mesh)) throw new Error('Invalid coordinates in this STL.');
  const body = toManifold(api, mesh);
  const pieces = body.decompose();
  for (const part of pieces) part.delete();
  if (pieces.length !== 1 || body.volume() <= 0) {
    body.delete();
    throw new Error('Choose one closed, outward-facing solid for this cut test.');
  }
  return body;
}

/** A small link with two different bosses for an offline trial cut. */
export function sample(api: CsgApi) {
  const scope = new CsgScope();
  try {
    const ring = (x: number, r: number) => {
      const disc = scope.keep(api.Manifold.cylinder(9, r, r, 96, true));
      return scope.keep(disc.translate([x, 0, 0]));
    };
    const a = ring(-27, 15),
      b = ring(27, 11);
    const link = scope.keep(api.Manifold.cube([54, 14, 7], true));
    const outer = scope.keep(api.Manifold.union([a, b, link]));
    return outer.subtract(scope.keep(ring(-27, 8).add(ring(27, 5))));
  } finally {
    scope.dispose();
  }
}

const proxyTolerance = 0.08;
export function withProxy<T>(piece: Manifold, use: (proxy: Manifold) => T): T {
  if (piece.numTri() < 80000) return use(piece);
  const proxy = piece.simplify(proxyTolerance);
  try {
    return use(proxy.isEmpty() ? piece : proxy);
  } finally {
    proxy.delete();
  }
}
export function preview(body: Manifold, pieces: Manifold[], removed = 0): Preview {
  const parts = pieces.map((piece) => withProxy(piece, fromManifold));
  return { parts, triangles: body.numTri(), removed, bounds: body.boundingBox() };
}

export function evaluateCut(api: CsgApi, source: Manifold, p: Plane, save: true | 'limb', j?: Joint): ArrayBuffer;
export function evaluateCut(api: CsgApi, source: Manifold, p: Plane, save: false, j?: Joint): Preview;
export function evaluateCut(api: CsgApi, source: Manifold, p: Plane, save: boolean | 'limb', j?: Joint): Preview | ArrayBuffer {
  const scope = new CsgScope();
  try {
    const { sorted, cut, removed, tools } = separate(api, scope, source, p);
    const assembly = j ? articulate(api, scope, p, j, sorted) : undefined;
    if (save === 'limb' && !assembly) throw new Error('Preview a joint before exporting a limb.');
    const result = save === 'limb' && assembly ? assembly.limbTest() : assembly ? scope.keep(api.Manifold.compose(assembly.parts)) : cut;
    if (!save)
      return {
        ...preview(result, assembly?.parts ?? sorted, removed),
        joint: assembly?.info,
        rims: assembly ? undefined : cutRims(cut, tools),
      };
    if (assembly?.info.blocked.length) throw new Error('Reduce the travel before exporting.');
    return writeSolid(result, j ? j.type + ' joint' : 'test cut');
  } finally {
    scope.dispose();
  }
}

/** Both halves rest on the bed. Keep the neck horizontal for comparable prints. */
export function coupon(api: CsgApi, type: Joint['type'], gap: number, recessed = false) {
  const scope = new CsgScope();
  try {
    const solid = scope.keep(scope.keep(api.Manifold.cube([22, 10, 8], true)).translate(-1, 0, 4));
    const centre = { x: 0, y: 0, z: 4 };
    return evaluateCut(api, solid, { ...centre, width: 12, height: 10, gap: 0.3, tilt: 0, turn: 0 }, true, {
      ...centre,
      type,
      recessed,
      gap,
      range: 8,
      roll: 0,
      swap: false,
    });
  } finally {
    scope.dispose();
  }
}
export function separate(api: CsgApi, scope: CsgScope, source: Manifold, p: Plane) {
  const slab = scope.keep(api.Manifold.cube([p.gap, p.width, p.height], true));
  const tools = new Set([slab.originalID()]);
  const rotated = scope.keep(slab.rotate(p.spin ?? 0, p.tilt, p.turn));
  const tool = scope.keep(rotated.translate([p.x, p.y, p.z]));
  const cut = scope.keep(source.subtract(tool));
  if (cut.status() !== 'NoError') throw new Error('The cut failed. Adjust the plane or check the source mesh.');
  const removed = source.volume() - cut.volume();
  if (removed <= 1e-8) throw new Error('The plane misses the model. Move it inside the part.');
  const pieces = cut.decompose().map((part) => scope.keep(part));
  if (pieces.length === 1) throw new Error('Still connected. Increase the cutting area or move the plane.');
  if (pieces.length !== 2 || pieces.some((part) => part.volume() <= 0))
    throw new Error('Expected two solid parts. Resize the plane to avoid extra fragments.');
  const sorted = p.mark ? markedParts(api, scope, pieces, p, p.mark) : pieces.toSorted((a, b) => b.volume() - a.volume());
  if (p.strokes?.length) {
    const refined = applyBrush(api, scope, source, sorted, p.gap, p.strokes, tools);
    if (p.mark && markedParts(api, scope, refined, p, p.mark)[1] !== refined[1])
      throw new Error('Brush would move the marked point to the fixed part. Move the mark or adjust the stroke.');
    const combined = scope.keep(api.Manifold.compose(refined));
    return { sorted: refined, cut: combined, removed: source.volume() - combined.volume(), tools, tool };
  }
  return { sorted, cut, removed, tools, tool };
}

/** Match the display pick to exactly one surviving surface, in fixed / moving order. */
function markedParts(api: CsgApi, scope: CsgScope, pieces: Manifold[], p: Plane, point: Mark) {
  const local = new Vector3(...point).applyMatrix4(planeFrame(p).invert());
  const margin = Math.max(Math.abs(local.x) - p.gap / 2, Math.abs(local.y) - p.width / 2, Math.abs(local.z) - p.height / 2);
  if (margin <= 0) throw new Error('The cut removes the moving point. Mark the part farther from the cut or move the plane.');

  // A tiny probe allows for display simplification without projecting across a cut face.
  const tolerance = proxyTolerance + 0.02;
  const probe = scope.keep(scope.keep(api.Manifold.cube([0.002, 0.002, 0.002], true)).translate(point));
  const matches = pieces.map((part) => part.minGap(probe, 2 * tolerance) <= tolerance);
  if (margin <= tolerance || (matches[0] && matches[1]))
    throw new Error('Ambiguous moving point. Mark a surface farther from the cut and nearby parts.');
  if (!matches[0] && !matches[1])
    throw new Error('The moving point is off the remaining surface. Mark the moving part again or clear the point.');
  return matches[0] ? pieces.toReversed() : pieces;
}
export function writeSolid(result: Manifold, name: string) {
  const mesh = fromManifold(result);
  const report = assessExport(validateMesh(mesh), true);
  if (report.blockers.length) throw new Error('The cut mesh failed validation. Adjust the cut.');
  return encodeSTL(mesh, { brand: 'Demiurge', name });
}
