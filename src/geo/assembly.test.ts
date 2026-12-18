import { beforeAll, expect, it } from 'vitest';
import { initCSG, toManifold, type CsgApi } from 'maker-kit/csg/manifold';
import { parseSTL } from 'maker-kit/3d/stl';
import { Assembly } from './assembly';
import { mirror, type Mount } from '../worker/protocol';
let api: CsgApi;
beforeAll(async () => {
  api = await initCSG();
});
const right: Mount = {
  plane: { x: 13, y: 0, z: 0, gap: 0.3, width: 14, height: 14, turn: 0, tilt: 0 },
  joint: { x: 13, y: 0, z: 0, roll: 0, gap: 0.3, swap: false, range: 8, type: 'ball', recessed: true },
};
it('reflects cut and mount coordinates without changing physical sizes', () => {
  const left = mirror(right);
  expect(left.plane.x).toBe(-13);
  expect(left.joint.x).toBe(-13);
  expect(left.joint.gap).toBe(0.3);
  expect(mirror(left)).toEqual(right);
});
it('exports both moving parts and the shared body, rolls back failed edits and isolates a limb', () => {
  const body = api.Manifold.cube([50, 10, 10], true);
  const model = new Assembly(api, body);
  try {
    const pair = [right, mirror(right)];
    expect(model.build(pair).parts).toHaveLength(3);
    expect(model.build(pair).joints?.map((j) => j.blocked)).toEqual([[], []]);
    expect(() => model.build([right, right])).toThrow(/plane|cut|connected|solid/i);
    for (const [bytes, count] of [
      [model.export(pair), 3],
      [model.export(pair, 0), 2],
      [model.export([right]), 2],
    ] as const) {
      const solid = toManifold(api, parseSTL(bytes));
      const parts = solid.decompose();
      try {
        expect(parts.length).toBe(count);
      } finally {
        parts.forEach((p) => p.delete());
        solid.delete();
      }
    }
  } finally {
    model.dispose();
    body.delete();
  }
});
const arm = (y: number, range: number): Mount => ({
  plane: { ...right.plane, x: 15, y, width: 9 },
  joint: { ...right.joint, x: 15, y, range },
});
it('finds a collision that requires both arms to swing toward one another', () => {
  const base = api.Manifold.cube([15, 24, 9], true);
  const stick = api.Manifold.cube([34, 7, 8], true);
  const a = stick.translate(22, -5, 0),
    b = stick.translate(22, 5, 0);
  const source = api.Manifold.union([base, a, b]);
  const model = new Assembly(api, source);
  try {
    expect(model.build([arm(5, 3), arm(-5, 3)]).parts).toHaveLength(3);
    expect(() => model.build([arm(5, 5), arm(-5, 5)])).toThrow(/Moving parts 1 and 2/);
  } finally {
    model.dispose();
    for (const solid of [source, base, stick, a, b]) solid.delete();
  }
});
it('bevels the outside of a wide root only when swing relief is enabled', () => {
  const source = api.Manifold.cube([50, 20, 20], true);
  const model = new Assembly(api, source);
  const m = { plane: { ...right.plane, width: 24, height: 24 }, joint: right.joint };
  try {
    expect(() => model.build([m])).toThrow(/Contact/);
    expect(model.build([{ plane: m.plane, joint: { ...m.joint, relief: true } }]).joints?.[0]?.fit?.relief).toBeGreaterThan(0);
  } finally {
    model.dispose();
    source.delete();
  }
});
