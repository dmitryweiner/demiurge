import { it, expect } from 'vitest';
import { pack, unpack } from './project';
import { scarabPlane } from './geo/scarab';
import { mirror, type Mount } from './worker/protocol';
import { encodeProjectFile } from 'maker-kit/core/projectFile';
const plane = scarabPlane(2);
const mount: Mount = {
  plane,
  joint: { type: 'ball', recessed: true, x: plane.x, y: plane.y, z: plane.z, roll: 0, gap: 0.3, range: 8, swap: false },
};
it('round trips both mounts, scale and the original STL bytes', async () => {
  const file = new File([new Uint8Array([3, 4, 254, 12])], 'Жук.stl');
  const mounts = [mount, mirror(mount)];
  const result = await unpack(pack(file, 2, mounts));
  expect(result.mounts).toEqual(mounts);
  expect(result.scale).toBe(2);
  expect(result.file?.name).toBe(file.name);
  expect(await result.file?.arrayBuffer()).toEqual(await file.arrayBuffer());
});
it('round trips the built-in link without an asset', async () => {
  expect(await unpack(pack(null, 1, [mount]))).toEqual({ mounts: [mount], file: null, scale: 1, clearance: 0.3 });
});
it('reads a version 1 project with implicit axes and a manual swap', async () => {
  const mounts = [{ ...mount, joint: { ...mount.joint, swap: true } }];
  expect((await unpack(header(1, { mounts }))).mounts).toEqual(mounts);
});
it.each([
  { ...mount.joint, swap: true },
  { ...mount.joint, axis: { turn: NaN, tilt: 3 } },
])('rejects malformed axes and contradictory side choices', async (joint) => {
  const marked: Mount = { joint, plane: { ...plane, mark: [1, 2, 3] } };
  await expect(unpack(pack(null, 1, [marked]))).rejects.toThrow(/project/i);
});
it('rejects truncated assets and invalid dimensions', async () => {
  const bin = pack(new File(['sample'], 'a.stl'), 1, [mount]);
  await expect(unpack(bin.slice(0, -1))).rejects.toThrow(/project/i);
  await expect(unpack(pack(null, 1, [{ ...mount, plane: { ...plane, width: -1 } }]))).rejects.toThrow(/project/i);
});

function header(version: number, state: object) {
  const bytes = new TextEncoder().encode(
    encodeProjectFile({ app: 'demiurge', name: 'Pair', version, state: { scale: 1, size: 0, ...state } }),
  );
  const length = new ArrayBuffer(4);
  new DataView(length).setUint32(0, bytes.length, true);
  return new Blob([length, bytes]);
}

it.each([1, 2, 3, 4])('keeps the physical gaps from version %i and links only 0.30 mm', async (version) => {
  const second = mirror(mount);
  second.joint.gap = 0.25;
  const result = await unpack(header(version, { mounts: [mount, second] }));
  expect(result.clearance).toBe(0.3);
  expect(result.mounts[0]).toEqual(mount);
  expect(result.mounts[1]?.joint).toEqual({ ...second.joint, customGap: true });
});

it.each([0.25, 0.35])('saves a 0.35 mm profile and a %f mm independent joint', async (gap) => {
  const first = { ...mount, joint: { ...mount.joint, gap: 0.35 } };
  const second = mirror(first);
  second.joint = { ...second.joint, gap, customGap: true };
  const mounts = [first, second];
  const blob = pack(null, 1, mounts, 0.35);
  expect(JSON.parse(await blob.slice(4).text()).version).toBe(5);
  expect(await unpack(blob)).toMatchObject({ clearance: 0.35, mounts });
});

it.each([undefined, null, '0.3', 0.14, 0.51, 0.4])('rejects missing, invalid or inconsistent version 5 clearance %s', async (clearance) => {
  await expect(unpack(header(5, { clearance, mounts: [mount] }))).rejects.toThrow(/Invalid project/);
});

it('checks the override flag and preserves the legacy header for the default profile', async () => {
  const invalid = { ...mount, joint: { ...mount.joint, customGap: 'no' } };
  await expect(unpack(header(5, { clearance: 0.3, mounts: [invalid] }))).rejects.toThrow(/Invalid project/);
  expect(JSON.parse(await pack(null, 1, [mount]).slice(4).text()).version).toBe(2);
});
