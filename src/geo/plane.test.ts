import { it, expect, beforeAll } from 'vitest';
import { Vector3 } from 'three';
import { initCSG, type CsgApi } from 'maker-kit/csg/manifold';
import { axes, normal, planeFrame, rotatePlane, slidePlane } from './plane';
import { SectionPreview } from './section';
import { evaluateCut, sample } from './cut';
import { isPlane, mirror, type Mount, type Plane } from '../worker/protocol';
import { pack, unpack } from '../project';

let api: CsgApi;
beforeAll(async () => {
  api = await initCSG();
});
const plane: Plane = { x: 0, y: 0, z: 0, turn: 0, tilt: 0, width: 22, height: 15, gap: 0.3 };

it('clips the section, respects spin and matches the full-resolution cutter', () => {
  const solid = api.Manifold.cube([50, 14, 7], true);
  const section = new SectionPreview(api, solid);
  try {
    const p = { ...plane, width: 8, height: 16 };
    expect(section.slice(p).area).toBeCloseTo(56);
    expect(() => evaluateCut(api, solid, p, false)).toThrow(/connected/);
    const turned = rotatePlane(p, axes[0], 90);
    expect(section.slice(turned).area).toBeCloseTo(98);
    expect(evaluateCut(api, solid, turned, false).removed).toBeCloseTo(29.4);
    expect(section.slice(slidePlane(turned, 28, 50)).fill.length).toBe(0);
  } finally {
    section.dispose();
    solid.delete();
  }
});
it('keeps the hole in a section through a boss', () => {
  const link = sample(api);
  const section = new SectionPreview(api, link);
  try {
    const { fill, area } = section.slice({ ...plane, tilt: -90, x: -27, width: 28, height: 28 });
    let triangulated = 0;
    for (let i = 0; i < fill.length; i += 9) {
      const a = new Vector3().fromArray(fill, i);
      const b = new Vector3().fromArray(fill, i + 3);
      const c = new Vector3().fromArray(fill, i + 6);
      triangulated += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    expect(triangulated).toBeCloseTo(area, 2);
    expect(area).toBeGreaterThan(450);
    expect(area).toBeLessThan(540);
  } finally {
    section.dispose();
    link.delete();
  }
});
it('rotates around model axes and travels along the new normal only', () => {
  const p = rotatePlane(rotatePlane(plane, axes[1], 30), axes[2], 45);
  expect(p.tilt).toBeCloseTo(30);
  expect(p.turn).toBeCloseTo(45);
  const next = slidePlane(p, -5, 100);
  const local = new Vector3(next.x, next.y, next.z).applyMatrix4(planeFrame(p).invert());
  expect(local.distanceTo(new Vector3(-5, 0, 0))).toBeLessThan(1e-8);
  expect(normal(p).distanceTo(normal({ ...p, spin: 65 }))).toBeLessThan(1e-8);
  expect(slidePlane(p, 100, 10).x).toBeCloseTo(10);
});
it('uses the same frame for a compound cut, clipped preview and mark', () => {
  const p = { ...plane, x: 3, y: 5, z: -2, spin: 47, tilt: -22, turn: 38, width: 15, height: 8 };
  const frame = planeFrame(p);
  const raw = api.Manifold.cube([50, 14, 7], true);
  const solid = raw.transform(frame.elements);
  const section = new SectionPreview(api, solid);
  try {
    expect(section.slice(p).area).toBeCloseTo(98);
    expect(evaluateCut(api, solid, p, false).removed).toBeCloseTo(29.4);
    const mark = new Vector3(0, 7, 0).applyMatrix4(frame).toArray();
    expect(() => evaluateCut(api, solid, { ...p, mark }, false)).toThrow(/removes/);
    expect(section.slice({ ...p, height: 4 }).area).toBeCloseTo(56);
  } finally {
    section.dispose();
    solid.delete();
    raw.delete();
  }
});
it('persists a spun frame, mirrors it in X and rejects malformed angles', async () => {
  const mount: Mount = {
    plane: { ...plane, spin: 32, turn: 48, tilt: -11, x: 3 },
    joint: { type: 'hinge', x: 3, y: 0, z: 0, roll: 4, gap: 0.3, range: 5, swap: false },
  };
  const pair = [mount, mirror(mount)];
  expect((await unpack(pack(null, 1, pair))).mounts).toEqual(pair);
  const point = new Vector3(0, 5, 2).applyMatrix4(planeFrame(mount.plane));
  const reflected = new Vector3(0, -5, 2).applyMatrix4(planeFrame(mirror(mount).plane));
  expect(reflected.distanceTo(point.setX(-point.x))).toBeLessThan(1e-8);
  expect(isPlane({ ...plane, spin: Infinity })).toBe(false);
});
