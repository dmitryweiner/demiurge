import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { CsgScope, initCSG, type CsgApi } from 'maker-kit/csg/manifold';
import { isJob, type Plane, type Mount } from '../worker/protocol';
import { sample, separate } from './cut';
import { Assembly } from './assembly';
import { smartSelect } from './smart';
import { normal, planeFrame } from './plane';

let api: CsgApi;
let scope: CsgScope;
beforeAll(async () => {
  api = await initCSG();
});
beforeEach(() => {
  scope = new CsgScope();
});
afterEach(() => scope.dispose());
const draft: Plane = { x: 4, y: 1, z: -5, turn: -80, tilt: 42, spin: 23, width: 5, height: 10, gap: 0.35 };
function box(x: number, y: number, width: number, depth: number, height: number) {
  return scope.keep(scope.keep(api.Manifold.cube([width, depth, height], true)).translate(x, y, 0));
}

it('requires a mark and leaves the draft untouched on uniform solids or an unmatched mark', () => {
  const body = box(0, 0, 50, 10, 10);
  const job = { kind: 'smart', id: 1, file: null, plane: draft };
  expect(isJob(job)).toBe(false);
  expect(() => smartSelect(api, body, draft)).toThrow(/Mark/);
  const marked: Plane = { ...draft, mark: [19, 0, 5] };
  expect(isJob({ ...job, plane: marked })).toBe(true);
  expect(() => smartSelect(api, body, marked)).toThrow(/No clear/);
  expect(marked).toEqual({ ...draft, mark: [19, 0, 5] });
  expect(() => smartSelect(api, scope.keep(sample(api)), { ...draft, mark: [34, 0, 7] })).toThrow(/No clear/);
});

it('finds the link bridge from either boss and keeps gap and stroke coordinates for Test cut', () => {
  const body = scope.keep(sample(api));
  for (const x of [-37, 34]) {
    const marked: Plane = { ...draft, mark: [x, 0, 4.5], strokes: [{ grow: 1, radius: 1, points: [[0, 6, 3.5]] }] };
    const plane = smartSelect(api, body, marked);
    expect(plane).toMatchObject({ mark: marked.mark, gap: draft.gap, strokes: marked.strokes, turn: 0, tilt: 0, spin: 0 });
    expect(Math.abs(plane.x)).toBeLessThan(4);
    const { sorted } = separate(api, scope, body, { ...plane, strokes: [] });
    expect(sorted[1]!.boundingBox()[x < 0 ? 'max' : 'min'][0]).toBeCloseTo(plane.x + (Math.sign(x) * plane.gap) / 2);
  }
});

it('rejects equally strong necks on opposite sides of a marked hub', () => {
  const body = scope.keep(
    api.Manifold.union([box(0, 0, 50, 5, 5), box(0, 0, 10, 14, 14), box(-23, 0, 10, 14, 14), box(23, 0, 10, 14, 14)]),
  );
  const marked: Plane = { ...draft, mark: [0, 0, 7], strokes: [{ grow: 1, radius: 1, points: [[5, 0, 2.5]] }] };
  const original = structuredClone(marked);
  expect(() => smartSelect(api, body, marked)).toThrow(/Several narrowings/);
  expect(marked).toEqual(original);
});

function twoNecks(ridge: number) {
  // Two 2 mm long, 5 × 5 mm necks on one branch, separated by a 2 mm collar.
  return scope.keep(api.Manifold.union([box(-33, 0, 60, 12, 12), box(0, 0, 8, 5, 5), box(0, 0, 2, ridge, 5), box(9, 0, 12, 12, 12)]));
}

it.each([5.25, 12])('keeps the draft for two nearby necks separated by a %f mm wide collar', (ridge) => {
  const body = twoNecks(ridge);
  const marked: Plane = { ...draft, mark: [10, 0, 6], strokes: [{ grow: 1, radius: 1, points: [[2, 0, 2.5]] }] };
  const original = structuredClone(marked);
  expect(() => smartSelect(api, body, marked)).toThrow(/Several narrowings/);
  expect(marked).toEqual(original);
});

it('treats a small ripple along one neck as a single choice', () => {
  const plane = smartSelect(api, twoNecks(5.15), { ...draft, mark: [10, 0, 6] });
  expect(Math.abs(plane.x)).toBeLessThan(3);
});

it('follows a bent root away from the model axes', () => {
  const ball = (x: number, y: number, r: number) => scope.keep(scope.keep(api.Manifold.sphere(r, 32)).translate(x, y, 0));
  const raw = scope.keep(
    api.Manifold.union([ball(-11, 0, 10), ball(-4, 0, 5), ball(0, 1, 3.5), ball(3, 3, 3.5), ball(6, 6, 5), ball(7, 11, 6)]),
  );
  const frame = planeFrame({ ...draft, turn: 22, tilt: 31 });
  const body = scope.keep(raw.transform(frame.elements));
  const mark = new Vector3(7, 11, 6).applyMatrix4(frame).toArray();
  const plane = smartSelect(api, body, { ...draft, mark });
  const local = new Vector3(plane.x, plane.y, plane.z).applyMatrix4(frame.clone().invert());
  expect(local.distanceTo(new Vector3(1, 2, 0))).toBeLessThan(5);
  const { sorted } = separate(api, scope, body, plane);
  expect(sorted[1]!.volume()).toBeLessThan(sorted[0]!.volume());
});

it('keeps the adjacent limb intact and searches only the fixed prefix of an assembly', () => {
  const body = scope.keep(
    api.Manifold.union([box(-8, 0, 20, 30, 14), ...[-6, 6].flatMap((y) => [box(11, y, 24, 7, 8), box(24, y, 10, 10, 11)])]),
  );
  const model = new Assembly(api, body);
  try {
    const right: Plane = { ...draft, gap: 0.3, mark: [25, 6, 5.5] };
    const p = model.suggest([], right);
    expect(p.y).toBeCloseTo(6);
    expect(normal(p).x).toBeCloseTo(1);
    const { sorted, removed } = separate(api, scope, body, p);
    expect(sorted[1]!.boundingBox().min[1]).toBeCloseTo(1);
    expect(removed).toBeCloseTo(7 * 8 * p.gap);
    const brushed = separate(api, scope, body, {
      ...p,
      width: p.width + 0.2,
      strokes: [{ grow: 1, radius: 1.2, points: [[p.x, p.y + 2, 4]] }],
    });
    expect(brushed.sorted[1]!.volume()).toBeGreaterThan(sorted[1]!.volume());
    expect(brushed.sorted[1]!.boundingBox().min[1]).toBeCloseTo(1);
    const neighbour = box(24, -6, 10, 10, 11);
    expect(scope.keep(neighbour.subtract(brushed.sorted[0]!)).isEmpty()).toBe(true);
    const first: Mount = {
      plane: p,
      joint: { type: 'ball', x: p.x, y: p.y, z: p.z, roll: 0, gap: 0.3, range: 3, recessed: true, swap: false },
    };
    expect(model.build([first]).parts).toHaveLength(2);
    expect(() => model.suggest([first], right)).toThrow(/No clear/);
    const second = model.suggest([first], { ...draft, mark: [25, -6, 5.5] });
    expect(second.y).toBeCloseTo(-6);
    expect(model.cut([first], second).parts).toHaveLength(3);
    expect(model.suggest([], right)).toEqual(p);
  } finally {
    model.dispose();
  }
});

it('isolates the same short oblique neck from nearby marks without clipping its neighbour', () => {
  // Two 5 × 5 mm stems with just 1 mm between the base and each wider end.
  const ends = [-7, 7].map((y) => box(2.5, y, 4, 9, 9));
  const raw = scope.keep(api.Manifold.union([box(-32.5, 0, 64, 32, 32), box(0, -7, 3, 5, 5), box(0, 7, 3, 5, 5), ...ends]));
  const frame = planeFrame({ ...draft, turn: 45, tilt: 19.47, spin: 0 });
  const body = scope.keep(raw.transform(frame.elements));
  const neighbour = scope.keep(ends[0]!.transform(frame.elements));
  for (const x of [2.5, 3]) {
    const mark = new Vector3(x, 11.5, 0).applyMatrix4(frame).toArray();
    const plane = smartSelect(api, body, { ...draft, gap: 0.3, mark });
    const centre = new Vector3(plane.x, plane.y, plane.z).applyMatrix4(frame.clone().invert());
    expect(centre.distanceTo(new Vector3(0, 7, 0))).toBeLessThan(0.35);
    const { sorted, removed, tool } = separate(api, scope, body, plane);
    expect(removed).toBeCloseTo(25 * plane.gap);
    expect(neighbour.minGap(tool, 10)).toBeGreaterThan(6);
    expect(scope.keep(neighbour.subtract(sorted[0]!)).volume()).toBeCloseTo(0, 8);
  }
});
