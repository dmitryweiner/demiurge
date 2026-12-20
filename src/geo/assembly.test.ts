import { withClearance } from '../clearance';
import { beforeAll, expect, it } from 'vitest';
import { initCSG, toManifold, type CsgApi } from 'maker-kit/csg/manifold';
import { parseSTL } from 'maker-kit/3d/stl';
import { Assembly } from './assembly';
import { pack, unpack } from '../project';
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
it('follows a surface mark on the larger part, preserves the assembly after a bad recut and reloads the selection', async () => {
  const body = api.Manifold.cube([50, 10, 10], true);
  const model = new Assembly(api, body);
  const marked: Mount = {
    plane: { ...right.plane, mark: [4, 0, 5] },
    joint: { ...right.joint, axis: { turn: 0, tilt: 0 } },
  };
  try {
    expect(model.cut([], marked.plane).parts[1]!.positions).toContain(-25);
    expect(model.build([marked]).joints?.[0]?.reverse).toBe(true);
    const recut = { ...marked, plane: { ...marked.plane, x: 4 } };
    expect(() => model.cut([], recut.plane)).toThrow(/removes the moving point/);
    expect(() => model.build([recut])).toThrow(/removes the moving point/);
    const { mounts } = await unpack(pack(null, 1, [marked]));
    expect(mounts).toEqual([marked]);
    expect(model.export(mounts).byteLength).toBeGreaterThan(84);
    model.dispose();
    expect(model.build(mounts).joints?.[0]?.pivot[0]).toBeCloseTo(15);
    expect(mirror(marked).plane.mark).toEqual([-4, 0, 5]);
    expect(mirror(mirror(marked))).toEqual(marked);
  } finally {
    model.dispose();
    body.delete();
  }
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

it('keeps both verified parts exportable when a larger project gap interferes with a custom socket', async () => {
  const body = api.Manifold.cube([25, 10, 10], true);
  const model = new Assembly(api, body);
  const first: Mount = { plane: { ...right.plane, x: 4.8 }, joint: { ...right.joint, x: 4.8 } };
  const other = mirror(first);
  first.joint = { ...first.joint, customGap: true };
  const { mounts, clearance } = await unpack(pack(null, 1, [first, other], 0.3));
  try {
    const previous = { mounts, clearance };
    expect(model.build(mounts).parts).toHaveLength(3);
    const revised = withClearance(previous, 0.25);
    const gaps = model.build(revised.mounts).joints?.map((j) => j.clearance);
    expect(gaps?.[0]).toBeCloseTo(0.3, 2);
    expect(gaps?.[1]).toBeCloseTo(0.25, 2);
    const before = model.export(revised.mounts);
    expect(() => model.build(withClearance(revised, 0.5).mounts)).toThrow(/Joint 2.*joint 1/);
    expect(Buffer.from(model.export(revised.mounts)).equals(Buffer.from(before))).toBe(true);
    expect(mounts).toEqual([first, other]);
    expect(revised.mounts[1]?.plane.gap).toBe(0.3);
  } finally {
    model.dispose();
    body.delete();
  }
});
