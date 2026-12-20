import { decodeProjectFile, encodeProjectFile } from 'maker-kit/core/projectFile';
import { isMount, type Mount } from './worker/protocol';

const format = { app: 'demiurge', version: 4 };
const maxHeader = 4 * 1024 * 1024;
interface Metadata {
  mounts: Mount[];
  scale: number;
  size: number;
}
function sanitize(value: unknown): Metadata {
  if (
    !value ||
    typeof value !== 'object' ||
    !('scale' in value) ||
    (value.scale !== 1 && value.scale !== 2) ||
    !('mounts' in value) ||
    !Array.isArray(value.mounts) ||
    !value.mounts.every(isMount) ||
    !('size' in value) ||
    typeof value.size !== 'number' ||
    !Number.isSafeInteger(value.size) ||
    value.size < 0
  )
    throw new Error('Invalid project settings.');
  return { mounts: value.mounts, scale: value.scale, size: value.size };
}

/** A length-prefixed kit project followed by the unmodified source file. */
export function pack(file: File | null, scale: number, mounts: Mount[]) {
  const version = mounts.some((m) => m.plane.spin) ? 4 : mounts.some((m) => m.plane.strokes?.length) ? 3 : 2;
  const json = encodeProjectFile({
    ...format,
    version,
    name: file?.name ?? 'Example link',
    state: { scale, mounts, size: file?.size ?? 0 },
  });
  const header = new TextEncoder().encode(json);
  if (header.length > maxHeader) throw new Error('Project settings exceed 4 MiB.');
  const length = new ArrayBuffer(4);
  new DataView(length).setUint32(0, header.length, true);
  return new Blob([length, header, ...(file ? [file] : [])]);
}

export async function unpack(blob: Blob) {
  if (blob.size < 4) throw new Error('Truncated project file.');
  const length = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0, true);
  if (length > maxHeader || length + 4 > blob.size) throw new Error('Invalid project header.');
  const data = decodeProjectFile(await blob.slice(4, 4 + length).text(), { ...format, sanitize });
  if (!data.ok) throw new Error(data.reason === 'newer' ? 'This project requires a newer version of Demiurge.' : 'Invalid project file.');
  const { size, scale, mounts } = data.state;
  if (size !== blob.size - 4 - length) throw new Error('The project source file is incomplete.');
  const file = size ? new File([blob.slice(4 + length)], data.name, { type: 'model/stl' }) : null;
  return { mounts, scale, file };
}
