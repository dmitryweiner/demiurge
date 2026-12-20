import { beforeAll, expect, it } from 'vitest';
import { initCSG, type CsgApi } from 'maker-kit/csg/manifold';
import type { SimplePolygon } from 'manifold-3d';
import { Assembly } from './assembly';
import { sample } from './cut';
import { isJob, mirror, type Mount } from '../worker/protocol';

let api: CsgApi;
beforeAll(async () => {
  api = await initCSG();
});
const ball: Mount = {
  plane: { x: 0, y: 0, z: 0, gap: 0.3, width: 22, height: 15, turn: 0, tilt: 0 },
  joint: { type: 'ball', recessed: true, x: 0, y: 0, z: 0, roll: 0, gap: 0.3, swap: false, range: 8 },
};

// Intersect a horizontal scan line using the same even-odd rule as the drawing.
function filled(loops: SimplePolygon[], x: number, y: number) {
  let inside = false;
  for (const loop of loops) {
    for (const [i, [ax, ay]] of loop.entries()) {
      const [bx, by] = loop[(i + 1) % loop.length]!;
      if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside;
    }
  }
  return inside;
}

it('requires an accepted joint index for a section request', () => {
  const job = { kind: 'section', plane: ball.plane, id: 1, file: null, mounts: [ball] };
  expect(isJob({ ...job, selected: 0 })).toBe(true);
  expect(isJob(job)).toBe(false);
  expect(isJob({ ...job, selected: 1 })).toBe(false);
  expect(isJob({ ...job, selected: 0, mounts: [] })).toBe(false);
});

it.each([true, false])('centres the ball, keeps the socket hollow and shows the stem only lengthwise (recessed %s)', (recessed) => {
  const source = sample(api);
  const model = new Assembly(api, source);
  try {
    const mounts = [{ ...ball, joint: { ...ball.joint, recessed } }];
    const { along, across, minimum } = model.section(mounts, 0);
    expect(minimum).toBeCloseTo(0.29828, 4);
    for (const view of [along, across]) {
      expect(filled(view.moving, 0, 0)).toBe(true);
      expect(filled(view.fixed, 0, 0)).toBe(false);
      expect(filled(view.moving, 0, 2.15)).toBe(false);
      expect(filled(view.fixed, 0, 2.15)).toBe(false);
      expect(filled(view.fixed, 0, 2.5)).toBe(true);
    }
    expect(filled(along.moving, 2.6, 0)).toBe(true);
    expect(filled(across.moving, 2.6, 0)).toBe(false);
  } finally {
    model.dispose();
    source.delete();
  }
});

it('follows a rolled hinge pin and exposes the radial and end gaps', () => {
  const source = sample(api);
  const model = new Assembly(api, source);
  try {
    const hinge: Mount = { ...ball, joint: { ...ball.joint, type: 'hinge', roll: 30 } };
    const { along, across, minimum } = model.section([hinge], 0);
    expect(minimum).toBeCloseTo(0.29964, 4);
    for (const view of [along, across]) {
      expect(filled(view.fixed, 0, 0)).toBe(true);
      expect(filled(view.moving, 0, 0)).toBe(false);
      expect(filled(view.fixed, 1.35, 0)).toBe(false);
      expect(filled(view.moving, 1.35, 0)).toBe(false);
      expect(filled(view.moving, 2, 0)).toBe(true);
    }
    expect(filled(along.fixed, 2, 1.75)).toBe(false);
    expect(filled(along.moving, 2, 1.75)).toBe(false);
    expect(filled(along.fixed, 2, 2.1)).toBe(true);
    expect(filled(across.fixed, 2, 2.1)).toBe(false);
  } finally {
    model.dispose();
    source.delete();
  }
});

it('inspects the selected part against the final fixed body without altering the export', () => {
  const source = api.Manifold.cube([50, 10, 10], true);
  const model = new Assembly(api, source);
  const right = { plane: { ...ball.plane, x: 13 }, joint: { ...ball.joint, x: 13 } };
  const left = mirror(right);
  left.joint = { ...left.joint, customGap: true, gap: 0.2 };
  const mounts = [right, left];
  try {
    const stl = model.export(mounts);
    const first = model.section(mounts, 0);
    const second = model.section(mounts, 1);
    expect(first.minimum).toBeCloseTo(0.3, 2);
    expect(second.minimum).toBeCloseTo(0.2, 2);
    expect(filled(first.across.fixed, 0, 2.25)).toBe(false);
    expect(filled(second.across.fixed, 0, 2.25)).toBe(true);
    expect(filled(second.along.moving, 2.6, 0)).toBe(true);
    expect(() => model.section(mounts, 2)).toThrow(/joint/i);
    expect(Buffer.from(model.export(mounts)).equals(Buffer.from(stl))).toBe(true);
  } finally {
    model.dispose();
    source.delete();
  }
});
