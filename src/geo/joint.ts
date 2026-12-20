import { Vector3 } from 'three';
import type { Manifold, Vec3 } from 'manifold-3d';
import type { CsgApi, CsgScope } from 'maker-kit/csg/manifold';
import type { Plane, Joint } from '../worker/protocol';
import { frame, pivotFrame, pose, rim } from './motion';

/** Build in a joint frame with the neck pointing along +X and the hinge pin along Z. */
export function articulate(api: CsgApi, scope: CsgScope, p: Plane, j: Joint, sorted: Manifold[]) {
  const keep = (s: Manifold) => scope.keep(s);
  if (p.mark && j.swap) throw new Error('Clear the moving point before swapping parts.');
  const base = sorted[j.swap ? 1 : 0]!,
    limb = sorted[j.swap ? 0 : 1]!;
  const origin: Vec3 = [p.x, p.y, p.z];
  const ray = (sign: number) =>
    new Vector3(sign * (p.gap / 2 + 1), 0, 0).applyMatrix4(frame(p, { ...j, x: p.x, y: p.y, z: p.z }, false)).toArray();
  const front = limb.rayCast(origin, ray(1)).some((h) => Math.abs(h.distance * (p.gap / 2 + 1) - p.gap / 2) < 0.01);
  const back = limb.rayCast(origin, ray(-1)).some((h) => Math.abs(h.distance * (p.gap / 2 + 1) - p.gap / 2) < 0.01);
  if (front === back) throw new Error('Move the centre of the cut plane inside the attachment.');
  const normal = new Vector3().setFromMatrixColumn(frame(p, j, back), 0);
  const alignment = normal.dot(new Vector3().setFromMatrixColumn(frame(j.axis ?? p, j, false), 0));
  if (Math.abs(alignment) < 1e-6) throw new Error('The stem runs along the cut. Align the mount with the cut.');
  const reverse = alignment < 0;
  const basis = pivotFrame(p, j, reverse);
  const world = (s: Manifold) => keep(s.transform(basis.elements));
  const box = (x: number, y: number, z: number, dx: number) => keep(keep(api.Manifold.cube([x, y, z], true)).translate(dx, 0, 0));
  const sphere = (r: number) => keep(api.Manifold.sphere(r, 48));
  const cylinder = (r: number, h: number) => keep(api.Manifold.cylinder(h, r, r, 64, true));
  const gap = j.gap;
  const cutBox = (depth: number, center: number) => {
    const slab = box(depth, p.width, p.height, center);
    return p.spin ? keep(slab.rotate(reverse ? -p.spin : p.spin, 0, 0)) : slab;
  };
  // A full-width relief slab can shear off painted material behind the plane.
  // Leave the perimeter intact on brushed cuts and check its travel explicitly.
  function rootRecess(depth: number, radius: number) {
    if (!p.strokes?.length) return world(cutBox(depth, depth / 2));
    const bore = keep(cylinder(radius, depth + radius).rotate(0, 90, 0));
    const center = (depth - radius) / 2;
    const bounded = cutBox(depth + radius, center);
    return world(keep(keep(bore.translate(center, 0, 0)).intersect(bounded)));
  }
  let fixed: Manifold, moving: Manifold;
  let fit: { outside: number; engagement: number; relief: number } | undefined;
  if (j.type === 'ball' && j.recessed) {
    const axial = (profile: [number, number][]) => keep(keep(api.Manifold.revolve(profile, 64)).rotate(0, 90, 0));
    const inside = 2 + gap;
    const outer = inside + 0.9;
    // End flush with the cut instead of projecting a sphere into the moving side.
    const shell = keep(sphere(outer).trimByPlane([-1, 0, 0], -rim));
    const housing = keep(base.add(world(shell)));
    const cone = keep(keep(api.Manifold.cylinder(3, 0, 2.85, 64)).rotate(0, 90, 0));
    fixed = keep(housing.subtract(world(keep(sphere(inside).add(cone)))));
    // The short flared shoulder replaces the long exposed cylindrical stem.
    const start = rim + Math.max(1.1, p.gap);
    const recess = rootRecess(start, outer + gap);
    let trimmed = keep(limb.subtract(recess));
    const volume = trimmed.volume();
    // The edge must clear the fixed face when swung toward it. At radius r the
    // axial distance drops to x*cos(angle) - r*sin(angle). Leave 0.1 mm.
    if (j.relief) {
      const radians = (j.range * Math.PI) / 180;
      const reach = Math.hypot(p.width, p.height) / 2 + 0.05;
      const originX = (rim + 0.1) / Math.cos(radians);
      const limit = originX + reach * Math.tan(radians);
      if (limit > start) {
        const taper = keep(keep(keep(api.Manifold.cylinder(limit - originX, 0, reach, 96)).rotate(0, 90, 0)).translate(originX, 0, 0));
        const wedge = keep(cutBox(limit, limit / 2).subtract(taper));
        trimmed = keep(trimmed.subtract(world(wedge)));
      }
    }
    const stem = axial([
      [0, 0],
      [1.12, 0],
      [1.12, 1.82],
      [1.18, 2.05],
      [1.42, 2.4],
      [1.96, start],
      [1.96, start + 1.8],
      [0, start + 1.8],
    ]);
    // Measure the actual overlap of the load-bearing core, not just connectivity.
    const core = world(
      axial([
        [0, start],
        [1.7, start],
        [1.7, start + 1.8],
        [0, start + 1.8],
      ]),
    );
    const engagement = keep(trimmed.intersect(core)).volume() / core.volume();
    if (engagement < 0.85)
      throw new Error('Too little material around the stem anchor. Re-centre the mount, turn the cut or enlarge the model.');
    moving = keep(trimmed.add(world(keep(sphere(2).add(stem)))));
    fit = {
      outside: Math.max(0, housing.volume() - base.volume()),
      engagement: Math.min(1, engagement),
      relief: Math.max(0, volume - trimmed.volume()),
    };
  } else {
    const recess = rootRecess(2.1, j.type === 'ball' ? 3.1 + 2 * gap : 2.9 + gap);
    const trimmed = keep(limb.subtract(recess));
    if (j.type === 'ball') {
      const radius = 2,
        inside = radius + gap,
        outside = inside + 1.1;
      const housing = keep(base.add(world(sphere(outside))));
      const cone = keep(keep(api.Manifold.cylinder(5, 0, 4.75, 64)).rotate(0, 90, 0));
      const cavity = world(keep(sphere(inside).add(cone)));
      fixed = keep(housing.subtract(cavity));
      const stem = keep(keep(api.Manifold.cylinder(outside + gap + 1.2, 0.92, 0.92, 48)).rotate(0, 90, 0));
      const ball = world(keep(sphere(radius).add(stem)));
      moving = keep(keep(trimmed.subtract(world(sphere(outside + gap)))).add(ball));
    } else {
      const pin = 1.2,
        eye = 2.9,
        half = 1.6;
      const cap = cylinder(eye, 1.2);
      const flanges = [-1, 1].map((sign) => keep(cap.translate(0, 0, sign * (half + gap + 0.6))));
      const slot = world(cylinder(eye + gap, 2 * (half + gap)));
      const fork = world(keep(api.Manifold.union([...flanges, cylinder(pin, 2 * (half + gap + 0.6))])));
      fixed = keep(keep(base.subtract(slot)).add(fork));
      const neck = box(eye + gap + 1.4, 2.2, 2 * half, (eye + gap + 1.4) / 2);
      const knuckle = world(keep(keep(cylinder(eye, 2 * half).add(neck)).subtract(cylinder(pin + gap, 6))));
      moving = keep(keep(trimmed.subtract(world(cylinder(eye + gap, 2 * (half + gap + 1.2 + gap))))).add(knuckle));
    }
  }
  for (const body of [fixed, moving]) {
    if (body.status() !== 'NoError' || body.decompose().map(keep).length !== 1)
      throw new Error('The joint would leave loose fragments. Move its centre or adjust the cut.');
  }
  const clearance = fixed.minGap(moving, gap);
  if (clearance < gap - 0.02) throw new Error('Insufficient clearance at rest. Reposition the joint or widen the cut.');
  const blocked = blockedDirections(fixed, moving, basis, j);
  return {
    parts: [fixed, moving],
    info: { clearance, blocked, reverse, fit, pivot: new Vector3().setFromMatrixPosition(basis).toArray() },
    limbTest() {
      if (!fit) throw new Error('A limb test requires a recessed ball socket.');
      return limbSample(api, scope, fixed, moving, basis, gap);
    },
  };
}
export function blockedDirections(fixed: Manifold, moving: Manifold, basis: ReturnType<typeof frame>, j: Joint) {
  const blocked: number[] = [];
  const step = j.type === 'ball' ? 45 : 180;
  for (let dir = 0; dir < 360; dir += step) {
    for (const angle of [j.range / 2, j.range]) {
      const moved = moving.transform(pose(basis, angle, dir).elements);
      try {
        if (fixed.minGap(moved, 0.03) < 0.01) {
          blocked.push(dir);
          break;
        }
      } finally {
        moved.delete();
      }
    }
  }
  return blocked;
}
export function limbSample(api: CsgApi, scope: CsgScope, fixed: Manifold, moving: Manifold, basis: ReturnType<typeof frame>, gap: number) {
  const keep = (s: Manifold) => scope.keep(s);
  const world = (s: Manifold) => keep(s.transform(basis.elements));
  const crop = world(keep(keep(api.Manifold.cube([6.5, 7.4, 7.4], true)).translate(rim - 3.25, 0, 0)));
  // Cropping may capture unrelated slivers. Select the shell at the back of the cavity.
  const center = new Vector3().setFromMatrixPosition(basis).toArray();
  const end = new Vector3(-3, 0, 0).applyMatrix4(basis).toArray();
  const roots = keep(fixed.intersect(crop)).decompose().map(keep);
  const root = roots.find((part) => part.rayCast(center, end).some((hit) => Math.abs(hit.distance * 3 - (2 + gap)) < 0.02));
  if (!root) throw new Error('Could not isolate the socket. Use the full assembly export.');
  return keep(api.Manifold.compose([root, moving]));
}
