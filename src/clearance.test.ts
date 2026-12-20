import { expect, it } from 'vitest';
import { linkedJoint, withClearance } from './clearance';
import { scarabMounts } from './geo/scarab';
import { isJob, mirror } from './worker/protocol';

it('links all preset joints at either scale without changing the cut gap', () => {
  for (const scale of [1, 2]) {
    const mounts = scarabMounts(scale, 0.25);
    expect(mounts).toHaveLength(6);
    for (const { plane, joint } of mounts) {
      expect(joint.gap).toBe(0.25);
      expect(joint.customGap).toBeFalsy();
      expect(plane.gap).toBe(0.3);
    }
  }
});

it('mirrors an explicit value, even when equal, but starts new joints linked', () => {
  const original = scarabMounts(1)[0]!;
  const custom = { ...original, joint: { ...original.joint, customGap: true } };
  const mirrored = mirror(custom);
  const mounts = [original, custom, mirrored];
  const next = withClearance({ mounts, clearance: 0.3 }, 0.4);
  expect(next.mounts.map((m) => m.joint.gap)).toEqual([0.4, 0.3, 0.3]);
  expect(linkedJoint(mirrored.joint, 0.4)).toEqual({ ...mirror(original).joint, gap: 0.4 });
  expect(mirrored.joint.customGap).toBe(true);
});

it('validates clearance and overrides at the worker boundary', () => {
  const mount = scarabMounts(1)[0]!;
  const job = { kind: 'save', id: 1, file: null, plane: mount.plane, mounts: [mount], clearance: 0.3 };
  expect(isJob(job)).toBe(true);
  expect(isJob({ ...job, clearance: NaN })).toBe(false);
  expect(isJob({ ...job, clearance: 0.4 })).toBe(false);
  expect(isJob({ ...job, mounts: [{ ...mount, joint: { ...mount.joint, customGap: 1 } }] })).toBe(false);
});
