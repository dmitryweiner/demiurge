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
  expect(await unpack(pack(null, 1, [mount]))).toEqual({ mounts: [mount], file: null, scale: 1 });
});
it('reads a version 1 project with implicit axes and a manual swap', async () => {
  const mounts = [{ ...mount, joint: { ...mount.joint, swap: true } }];
  const json = encodeProjectFile({ app: 'demiurge', name: 'Example link', version: 1, state: { mounts, scale: 1, size: 0 } });
  const bytes = new TextEncoder().encode(json);
  const length = new ArrayBuffer(4);
  new DataView(length).setUint32(0, bytes.byteLength, true);
  expect((await unpack(new Blob([length, bytes]))).mounts).toEqual(mounts);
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
