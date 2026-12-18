import { beforeAll, it, expect } from 'vitest';
import { CsgScope, initCSG, toManifold, type CsgApi } from 'maker-kit/csg/manifold';
import { parseSTL } from 'maker-kit/3d/stl';
import { separate, evaluateCut } from './cut';
import { isMount, mirror, type Mount, type Plane, type Stroke } from '../worker/protocol';
import { pack, unpack } from '../project';
import { Assembly } from './assembly';

let api: CsgApi;
beforeAll(async () => {
  api = await initCSG();
});
const plane: Plane = { x: 2, y: 0, z: 0, turn: 0, tilt: 0, width: 14, height: 14, gap: 0.3 };
const add: Stroke = {
  grow: 1,
  radius: 1.5,
  points: [
    [2, 2, 5],
    [2, 2.7, 5],
    [2, 3.4, 5],
  ],
};
const remove: Stroke = { grow: 0, radius: 1.5, points: [[2, -2, 5]] };
const mount: Mount = {
  plane: { ...plane, mark: [10, 0, 5], strokes: [add, remove] },
  joint: { type: 'ball', x: 2, y: 0, z: 0, roll: 0, range: 2, gap: 0.3, swap: false, recessed: true },
};

it('transfers patches in both directions and keeps the gap in the exported geometry', () => {
  const scope = new CsgScope();
  try {
    const body = scope.keep(api.Manifold.cube([40, 10, 10], true));
    const moving = (strokes: Stroke[]) => separate(api, scope, body, { ...plane, strokes }).sorted[1]!.volume();
    expect(moving([add])).toBeGreaterThan(moving([]));
    expect(moving([remove])).toBeLessThan(moving([]));
    expect(moving([add, remove])).toBeLessThan(moving([add]));
    const bytes = evaluateCut(api, body, mount.plane, true);
    const rims = evaluateCut(api, body, mount.plane, false).rims!;
    expect(rims.length).toBeGreaterThan(48);
    expect(rims.some((x, i) => i % 3 === 0 && x < 1)).toBe(true);
    const solid = scope.keep(toManifold(api, parseSTL(bytes)));
    const parts = solid.decompose().map((p) => scope.keep(p));
    expect(parts).toHaveLength(2);
    expect(parts[0]!.minGap(parts[1]!, 0.5)).toBeCloseTo(0.3, 2);
    expect(solid.volume()).toBeCloseTo(4000 - evaluateCut(api, body, mount.plane, false).removed, 3);
  } finally {
    scope.dispose();
  }
});
it('mirrors and replays the brush through project load, joint validation and export', async () => {
  const { mounts } = await unpack(pack(null, 1, [mount]));
  expect(mounts).toEqual([mount]);
  expect(mirror(mount).plane.strokes?.[0]?.points[0]).toEqual([-2, 2, 5]);
  expect(mirror(mirror(mount))).toEqual(mount);
  const body = api.Manifold.cube([40, 10, 10], true);
  const assembly = new Assembly(api, body);
  try {
    expect(assembly.build(mounts).joints?.[0]?.blocked).toEqual([]);
    expect(assembly.export(mounts).byteLength).toBeGreaterThan(84);
    for (const type of ['hinge', 'ball'] as const) {
      const next = { ...mount, joint: { ...mount.joint, type, recessed: false } };
      expect(assembly.build([next]).joints?.[0]?.blocked).toEqual([]);
    }
  } finally {
    assembly.dispose();
    body.delete();
  }
});
it('rejects disconnected strokes, changes to a protected mark and invalid project data', () => {
  const scope = new CsgScope();
  try {
    const body = scope.keep(api.Manifold.cube([40, 10, 10], true));
    expect(() => separate(api, scope, body, { ...plane, mark: [2.6, -2, 5], strokes: [remove] })).toThrow(/point/);
    expect(() => separate(api, scope, body, { ...plane, x: 10, strokes: [add] })).toThrow(/both parts/);
    for (const stroke of [null, { ...add, grow: 3 }, { ...add, radius: -1 }, { ...add, points: [] }, { ...add, points: [[1, 2, NaN]] }])
      expect(isMount({ ...mount, plane: { ...plane, strokes: [stroke] } })).toBe(false);
  } finally {
    scope.dispose();
  }
});

it('refuses a stroke that grazes a nearby arm, even when only the clearance reaches it', () => {
  const scope = new CsgScope();
  try {
    const base = scope.keep(scope.keep(api.Manifold.cube([6, 20, 6], true)).translate(-13, 0, 0));
    const arm = scope.keep(api.Manifold.cube([28, 6, 6], true));
    const body = scope.keep(api.Manifold.union([base, arm, scope.keep(arm.translate(0, 7.7, 0))]));
    const p: Plane = { ...plane, width: 7, mark: [10, 0, 3] };
    const stroke: Stroke = { grow: 1, radius: 1.5, points: [[2, 3, 0]] };
    expect(() => separate(api, scope, body, { ...p, strokes: [stroke] })).toThrow(/separate surfaces/);
    const { sorted } = separate(api, scope, body, { ...p, strokes: [{ ...stroke, radius: 1 }] });
    const neighbor = scope.keep(arm.translate(0, 7.7, 0));
    expect(scope.keep(neighbor.subtract(sorted[0]!)).volume()).toBeCloseTo(0);
  } finally {
    scope.dispose();
  }
});
