import { Vector3 } from 'three';
import type { Manifold, Rect } from 'manifold-3d';
import { CsgScope, type CsgApi } from 'maker-kit/csg/manifold';
import type { Plane } from '../worker/protocol';
import { separate, withProxy } from './cut';
import { sectionTransform } from './section';
import { normal, planeFrame } from './plane';

interface Slice {
  area: number;
  centre: Vector3;
  width: number;
  height: number;
}
interface Candidate {
  plane: Plane;
  score: number;
  series: Slice[];
  index: number;
}

// Axis, face diagonal and body diagonal normals, sampled in both directions.
const diagonals = [45, 135, -135, -45];
const directions = [
  ...[0, 45, 90, 135].map((turn) => ({ turn, tilt: 0 })),
  ...[0, 90, 180, -90].map((turn) => ({ turn, tilt: 45 })),
  ...diagonals.map((turn) => ({ turn, tilt: 35.26439 })),
  { turn: 0, tilt: 90 },
];

// Permutations of (±2, ±2, ±1), halfway in slope between face and body diagonals.
const intermediate = [
  ...diagonals.map((turn) => ({ turn, tilt: 19.47122 })),
  ...diagonals.flatMap((turn) => [turn - 18.43495, turn + 18.43495].map((angle) => ({ turn: angle, tilt: 41.81031 }))),
];

// Half steps join the two short traces at uniform spacing. The outer half
// supplies context for scoring shoulders beyond the local search radius.
const primary = { directions, samples: 128, offset: 0.1, limit: 24 };
const nearby = { directions: intermediate, samples: 16, offset: 0.5, limit: 8 };
type Pass = typeof primary;

function distanceToBounds({ min, max }: Rect, p: Vector3) {
  return Math.hypot(Math.max(0, min[0] - p.x, p.x - max[0]), Math.max(0, min[1] - p.y, p.y - max[1]));
}

/** Follow one contour from the mark. Never sum the areas of neighbouring limbs. */
function trace(body: Manifold, point: Vector3, step: number, pass: Pass) {
  const slices: Slice[] = [];
  let previous = point;
  for (let i = 0; i < pass.samples; i++) {
    const z = point.z + (i + pass.offset) * step;
    const scope = new CsgScope();
    try {
      const slice = scope.keep(body.slice(z));
      const parts = slice.decompose().map((c) => scope.keep(c));
      let best: Slice | undefined;
      const last = slices.at(-1);
      let nearest = Math.abs(step) * 1.5 + (last ? Math.min(last.width, last.height) * 0.5 : 0);
      for (const part of parts) {
        const bounds = part.bounds();
        const d = distanceToBounds(bounds, previous);
        if (d > nearest) continue;
        const { min, max } = bounds;
        const centre = new Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, z);
        nearest = d;
        best = { centre, area: part.area(), width: max[0] - min[0], height: max[1] - min[1] };
      }
      if (!best) break;
      slices.push(best);
      previous = best.centre;
    } finally {
      scope.dispose();
    }
  }
  return slices;
}

const flatTolerance = 0.04;

/** Look for a valley between broader sections or a straight stem ending at a shoulder. */
function neckScore(series: Slice[], i: number, mark: Vector3, step: number, span: number, gap: number) {
  const { area, centre, width, height } = series[i]!;
  const epsilon = 1.00001;
  if (area < gap ** 2 || series[i - 1]!.area * epsilon < area || series[i + 1]!.area * epsilon < area) return 0;

  // Treat nearly level samples as one neck. Prefer its middle on a flat minimum.
  let start = i,
    end = i;
  while (start > 0 && Math.abs(series[start - 1]!.area - area) < area * flatTolerance) start--;
  while (end + 1 < series.length && Math.abs(series[end + 1]!.area - area) < area * flatTolerance) end++;
  const middle = Math.round((start + end) / 2);
  if (i !== middle && series[middle]!.area <= area * epsilon) return 0;
  if (end >= series.length - 2 || series[end + 1]!.area < area || (start > 0 && series[start - 1]!.area < area)) return 0;

  // Scale the neighbourhood by the size of the section. Reject shallow end caps.
  const size = Math.sqrt(area);
  const reach = Math.max(4, Math.ceil((1.5 * size) / step));
  const before = Math.max(...series.slice(Math.max(0, start - reach), start + 1).map((s) => s.area)) / area;
  const after = Math.max(...series.slice(end, end + reach + 1).map((s) => s.area)) / area;
  if (after < 1.25 || (before < 1.15 && (after < 2 || (end - start) * step < size * 0.6))) return 0;

  // Prefer pronounced, compact sections close to the mark and perpendicular to the limb.
  const distance = centre.distanceTo(mark);
  const depth = Math.abs(centre.z - mark.z);
  if (depth < gap / 2 + 0.12 || depth < distance * 0.45) return 0;
  const drift = series[i + 1]!.centre.distanceTo(series[i - 1]!.centre) / (2 * step);
  const contrast = (1 - 1 / after) * Math.min(1, before / 1.5);
  const compactness = Math.min(1, (area / (width * height)) * 1.5);
  return (contrast * compactness) / (drift * (1 + (distance / span) * 2));
}

export type SearchProgress = (step: number, total: number) => void;

function candidates(proxy: Manifold, draft: Plane, mark: Vector3, span: number, pass: Pass, report?: SearchProgress) {
  const found: Candidate[] = [];
  const step = Math.max(span / 160, draft.gap / 2);
  for (const [index, direction] of pass.directions.entries()) {
    report?.(index, directions.length + 1);
    const frame = { ...draft, ...direction, spin: 0 };
    const transform = sectionTransform(frame);
    const local = mark.clone().applyMatrix4(transform);
    const inverse = transform.clone().invert();
    const rotated = proxy.transform(transform.elements);
    try {
      const forward = trace(rotated, local, step, pass);
      const backward = trace(rotated, local, -step, pass);
      for (const [before, after] of [
        [backward, forward],
        [forward, backward],
      ] as const) {
        // A mark close to the neck can hide the shoulder on the moving side.
        // Use the opposite trace for context, never for a candidate on this side.
        const series = pass === nearby ? before.toReversed().concat(after) : after;
        const start = series.length - after.length;
        for (let i = Math.max(1, start); i < series.length - 2; i++) {
          const score = neckScore(series, i, local, step, span, draft.gap);
          if (!score) continue;
          const { centre, width, height } = series[i]!;
          if (pass === nearby && centre.distanceTo(local) > (pass.samples / 2) * step) continue;
          const { x, y, z } = centre.clone().applyMatrix4(inverse);
          const pad = Math.max(0.45, draft.gap * 1.25);
          const plane = { ...frame, x, y, z, width: width + 2 * pad, height: height + 2 * pad };
          found.push({ plane, score, series, index: i });
        }
      }
    } finally {
      rotated.delete();
    }
  }
  return found.toSorted((a, b) => b.score - a.score);
}

function sameNeck(winner: Candidate, candidate: Candidate) {
  const { plane: w, series } = winner;
  const p = candidate.plane;
  if (Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z) >= Math.min(w.width, w.height)) return false;
  // Only one trace gives comparable areas between two nearby minima.
  if (series !== candidate.series) return true;
  const start = Math.min(winner.index, candidate.index);
  const end = Math.max(winner.index, candidate.index);
  const larger = Math.max(series[start]!.area, series[end]!.area);
  for (let i = start + 1; i < end; i++) {
    if (series[i]!.area >= larger * (1 + flatTolerance)) return false;
  }
  return true;
}

/** Require one patch clear of the frame edges, even when the cut leaves exactly two bodies. */
function valid(api: CsgApi, body: Manifold, p: Plane) {
  const scope = new CsgScope();
  try {
    const { sorted, tool } = separate(api, scope, body, p);
    // A cut toward the tip can leave almost the entire model on the marked side.
    if (sorted[1]!.volume() > 4 * sorted[0]!.volume()) return false;
    const patch = scope.keep(body.intersect(tool));
    if (patch.decompose().map((part) => scope.keep(part)).length !== 1) return false;
    const { min, max } = scope.keep(patch.transform(planeFrame(p).invert().elements)).boundingBox();
    if (Math.max(-min[1], max[1]) >= p.width / 2 - 0.01 || Math.max(-min[2], max[2]) >= p.height / 2 - 0.01) return false;
    // The mark must lead to the proposed attachment, not a neighbouring branch.
    const centre = new Vector3(p.x, p.y, p.z);
    const n = normal(p);
    const sign = Math.sign(n.dot(new Vector3(...p.mark!).sub(centre)));
    return sorted[1]!.rayCast(centre.toArray(), centre.addScaledVector(n, sign * (p.gap / 2 + 0.1)).toArray()).length > 0;
  } catch {
    return false;
  } finally {
    scope.dispose();
  }
}

export function smartSelect(api: CsgApi, body: Manifold, draft: Plane, report?: SearchProgress): Plane {
  if (!draft.mark) throw new Error('Mark the moving part first.');
  const { min, max } = body.boundingBox();
  const span = new Vector3(...max).distanceTo(new Vector3(...min));
  // Strokes stay in model coordinates. Test cut replays them after the user adjusts the frame.
  const search = { ...draft };
  delete search.strokes;
  const mark = new Vector3(...draft.mark);
  const best = withProxy(body, (proxy) => {
    // Both passes share the budget for rejected full-resolution cuts.
    let rejected = 0;
    for (const pass of [primary, nearby]) {
      const ranked = candidates(proxy, search, mark, span, pass, pass === primary ? report : undefined);
      if (pass === primary) report?.(directions.length, directions.length + 1);
      let winner: Candidate | undefined;
      for (const candidate of ranked.slice(0, pass.limit)) {
        if (winner && candidate.score < winner.score * 0.9) break;
        if (winner && sameNeck(winner, candidate)) continue;
        const p = candidate.plane;
        if (!valid(api, proxy, p)) continue;
        if (proxy !== body && !valid(api, body, p)) {
          if (++rejected >= 3) return winner?.plane;
          continue;
        }
        if (winner) throw new Error('Several narrowings match. Mark closer to one attachment or adjust Cut plane manually.');
        winner = candidate;
      }
      if (winner) return winner.plane;
    }
    return undefined;
  });
  if (!best) throw new Error('No clear narrowing found. Mark farther along the limb or adjust Cut plane manually.');
  return { ...draft, ...best };
}
