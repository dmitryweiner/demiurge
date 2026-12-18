import type { SurfaceMesh } from 'maker-kit/3d/mesh';
export interface Plane {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  gap: number;
  tilt: number;
  turn: number;
}
export interface Joint {
  type: 'ball' | 'hinge';
  x: number;
  y: number;
  z: number;
  roll: number;
  gap: number;
  range: number;
  swap: boolean;
  recessed?: boolean;
  relief?: boolean;
}
export interface Mount {
  plane: Plane;
  joint: Joint;
}
export function mirror({ plane, joint }: Mount): Mount {
  const turn = (plane.turn >= 0 ? 180 : -180) - plane.turn;
  return { plane: { ...plane, x: -plane.x, turn }, joint: { ...joint, x: -joint.x, roll: joint.roll === 0 ? 0 : -joint.roll } };
}
export interface Preview {
  restored?: Preview;
  joints?: NonNullable<Preview['joint']>[];

  joint?: {
    clearance: number;
    blocked: number[];
    reverse: boolean;
    pivot: [number, number, number];
    fit?: { outside: number; engagement: number; relief: number };
  };
  parts: SurfaceMesh[];
  triangles: number;
  removed: number;
  bounds: { min: number[]; max: number[] };
}
export interface Job {
  id: number;
  scale?: number;
  file: File | null;
  kind: 'open' | 'cut' | 'export' | 'coupon' | 'limb' | 'assembly' | 'save';
  mounts?: Mount[];
  selected?: number;
  plane: Plane;
  joint?: Joint;
}
export function isJob(value: unknown): value is Job {
  if (
    !value ||
    typeof value !== 'object' ||
    !('kind' in value) ||
    (value.kind !== 'open' &&
      value.kind !== 'cut' &&
      value.kind !== 'export' &&
      value.kind !== 'coupon' &&
      value.kind !== 'limb' &&
      value.kind !== 'assembly' &&
      value.kind !== 'save') ||
    ('scale' in value && value.scale !== 1 && value.scale !== 2) ||
    !('id' in value) ||
    !Number.isSafeInteger(value.id) ||
    !('file' in value) ||
    !(value.file === null || value.file instanceof File) ||
    !('plane' in value)
  )
    return false;
  if ('joint' in value && value.joint !== undefined && !isJoint(value.joint)) return false;
  if ('mounts' in value && (!Array.isArray(value.mounts) || !value.mounts.every(isMount))) return false;
  if ('selected' in value && (typeof value.selected !== 'number' || !Number.isSafeInteger(value.selected) || value.selected < 0))
    return false;
  if ((value.kind === 'coupon' || value.kind === 'limb') && (!('joint' in value) || value.joint === undefined)) return false;
  return isPlane(value.plane);
}
export function isMount(value: unknown): value is Mount {
  return !!value && typeof value === 'object' && 'plane' in value && isPlane(value.plane) && 'joint' in value && isJoint(value.joint);
}
function isJoint(j: unknown): j is Joint {
  return !(
    !j ||
    typeof j !== 'object' ||
    !('type' in j) ||
    (j.type !== 'ball' && j.type !== 'hinge') ||
    ('relief' in j && typeof j.relief !== 'boolean') ||
    ('recessed' in j && typeof j.recessed !== 'boolean') ||
    !('swap' in j) ||
    typeof j.swap !== 'boolean' ||
    !['x', 'y', 'z', 'roll', 'gap', 'range'].every((k) => Number.isFinite(Reflect.get(j, k))) ||
    !('gap' in j) ||
    typeof j.gap !== 'number' ||
    j.gap < 0.15 ||
    j.gap > 0.5 ||
    !('range' in j) ||
    typeof j.range !== 'number' ||
    j.range < 1 ||
    j.range > 45
  );
}
function isPlane(p: unknown): p is Plane {
  if (!p || typeof p !== 'object') return false;
  return (
    ['x', 'y', 'z', 'width', 'height', 'gap', 'tilt', 'turn'].every((k) => Number.isFinite(Reflect.get(p, k))) &&
    ['width', 'height', 'gap'].every((k) => Number(Reflect.get(p, k)) > 0)
  );
}
