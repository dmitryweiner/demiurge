import type { Manifold } from 'manifold-3d';
import { CsgScope, type CsgApi } from 'maker-kit/csg/manifold';
import type { Stroke } from '../worker/protocol';

/** A stroke takes material only from the original fixed solid, including the old gap. */
function transfer(api: CsgApi, source: Manifold, parts: Manifold[], gap: number, stroke: Stroke, output: CsgScope, tools: Set<number>) {
  const temp = new CsgScope();
  try {
    const { radius, points, grow } = stroke;
    const mask = (r: number) => {
      const ball = temp.keep(api.Manifold.sphere(r, 32));
      tools.add(ball.originalID());
      const dabs = points.map((point) => temp.keep(ball.translate(point)));
      return dabs.length === 1 ? dabs[0]! : temp.keep(api.Manifold.union(dabs));
    };
    const connected = (body: Manifold) =>
      body.status() === 'NoError' && body.volume() > 1e-8 && body.decompose().map((part) => temp.keep(part)).length === 1;
    const inner = mask(radius);
    // Enlarge the offset slightly to cover the faceted sphere's chord error.
    const outer = mask(radius + 1.02 * gap);
    const donor = parts[1 - grow]!;
    const recipient = parts[grow]!;
    if (temp.keep(donor.intersect(inner)).volume() <= 1e-8 || temp.keep(recipient.intersect(inner)).volume() <= 1e-8)
      throw new Error('Brush across the boundary so the stroke reaches both parts.');
    const patch = temp.keep(source.intersect(inner));
    if (!connected(patch) || !connected(temp.keep(source.intersect(outer))))
      throw new Error('Brush reaches separate surfaces. Use a smaller radius or a shorter stroke.');
    const next = parts.slice();
    next[grow] = output.keep(recipient.add(patch));
    next[1 - grow] = output.keep(donor.subtract(outer));
    if (!next.every(connected)) throw new Error('Brush would leave loose fragments. Reduce the radius or move the stroke.');
    return next;
  } finally {
    temp.dispose();
  }
}

/** Release intermediate full-resolution bodies as soon as the next stroke is evaluated. */
export function applyBrush(
  api: CsgApi,
  scope: CsgScope,
  source: Manifold,
  parts: Manifold[],
  gap: number,
  strokes: Stroke[],
  tools: Set<number>,
) {
  let previous: CsgScope | undefined;
  let result = parts;
  try {
    for (const [i, stroke] of strokes.entries()) {
      const output = i === strokes.length - 1 ? scope : new CsgScope();
      try {
        result = transfer(api, source, result, gap, stroke, output, tools);
      } catch (error) {
        if (output !== scope) output.dispose();
        throw new Error('Stroke ' + (i + 1) + ' · ' + (error instanceof Error ? error.message : 'Brush failed.'), { cause: error });
      }
      previous?.dispose();
      previous = output === scope ? undefined : output;
    }
    return result;
  } finally {
    previous?.dispose();
  }
}

/** The open edges of the new cut faces trace both rims on the original surface. */
export function cutRims(cut: Manifold, tools: Set<number>) {
  const { runOriginalID, runIndex, triVerts, vertProperties, numProp } = cut.getMesh();
  const edges = new Set<number>();
  const stride = vertProperties.length / numProp;
  for (const [run, id] of runOriginalID.entries()) {
    if (!tools.has(id)) continue;
    for (let i = runIndex[run]!; i < runIndex[run + 1]!; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = triVerts[i + j]!,
          b = triVerts[i + ((j + 1) % 3)]!;
        const key = Math.min(a, b) * stride + Math.max(a, b);
        if (!edges.delete(key)) edges.add(key);
      }
    }
  }
  const lines = new Float32Array(edges.size * 6);
  let offset = 0;
  for (const key of edges) {
    for (const vertex of [Math.floor(key / stride), key % stride]) {
      for (let axis = 0; axis < 3; axis++) lines[offset++] = vertProperties[vertex * numProp + axis]!;
    }
  }
  return lines;
}
