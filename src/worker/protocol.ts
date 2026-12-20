import { isClearance, matchesClearance } from '../clearance';
import type { SimplePolygon } from 'manifold-3d';
import type { SurfaceMesh } from 'maker-kit/3d/mesh';
export type Mark = [number, number, number];
export interface Stroke {
  /** Index in the initial split, before the optional manual swap. */
  grow: 0 | 1;
  radius: number;
  points: Mark[];
}
export const brushLimits = { min: 0.5, max: 10, points: 48, strokes: 64 };
export interface Plane {
  spin?: number;
  mark?: Mark;
  strokes?: Stroke[];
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
  customGap?: boolean;
  axis?: Pick<Plane, 'turn' | 'tilt'>;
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
const reflect = (turn: number) => (turn >= 0 ? 180 : -180) - turn;
export function mirror({ plane, joint }: Mount): Mount {
  const cut = { ...plane, x: -plane.x, turn: reflect(plane.turn) };
  if (plane.spin) cut.spin = -plane.spin;
  if (plane.mark) cut.mark = [-plane.mark[0], plane.mark[1], plane.mark[2]];
  if (plane.strokes) cut.strokes = plane.strokes.map((s) => ({ ...s, points: s.points.map(([x, y, z]) => [-x, y, z]) }));
  const mount = { ...joint, x: -joint.x, roll: joint.roll === 0 ? 0 : -joint.roll };
  if (joint.axis) mount.axis = { ...joint.axis, turn: reflect(joint.axis.turn) };
  return { plane: cut, joint: mount };
}
export interface Preview {
  rims?: Float32Array;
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
export const sectionWindow = { width: 12, height: 10 };
export interface JointSlice {
  fixed: SimplePolygon[];
  moving: SimplePolygon[];
}
export interface JointSection {
  along: JointSlice;
  across: JointSlice;
  minimum: number;
  capped: boolean;
}
export type ModelResult = Preview | Plane | JointSection | ArrayBuffer;

export interface Job {
  id: number;
  scale?: number;
  file: File | null;
  kind: 'open' | 'smart' | 'cut' | 'export' | 'coupon' | 'limb' | 'assembly' | 'section' | 'save';
  mounts?: Mount[];
  clearance?: number;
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
      value.kind !== 'smart' &&
      value.kind !== 'export' &&
      value.kind !== 'coupon' &&
      value.kind !== 'limb' &&
      value.kind !== 'assembly' &&
      value.kind !== 'section' &&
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
  const mounts = 'mounts' in value ? value.mounts : [];
  if (!Array.isArray(mounts) || !mounts.every(isMount)) return false;
  if ('clearance' in value) {
    if (!isClearance(value.clearance) || !matchesClearance(mounts, value.clearance)) return false;
  } else if (value.kind === 'save') return false;
  if ('selected' in value && (typeof value.selected !== 'number' || !Number.isSafeInteger(value.selected) || value.selected < 0))
    return false;
  if (value.kind === 'section' && (!('selected' in value) || typeof value.selected !== 'number' || value.selected >= mounts.length))
    return false;
  if ((value.kind === 'coupon' || value.kind === 'limb') && (!('joint' in value) || value.joint === undefined)) return false;
  return isPlane(value.plane) && (value.kind !== 'smart' || !!value.plane.mark);
}
export function isMount(value: unknown): value is Mount {
  return (
    !!value &&
    typeof value === 'object' &&
    'plane' in value &&
    isPlane(value.plane) &&
    'joint' in value &&
    isJoint(value.joint) &&
    !(value.plane.mark && value.joint.swap)
  );
}
function isJoint(j: unknown): j is Joint {
  return !(
    !j ||
    typeof j !== 'object' ||
    !('type' in j) ||
    (j.type !== 'ball' && j.type !== 'hinge') ||
    ('axis' in j &&
      (!j.axis ||
        typeof j.axis !== 'object' ||
        !('turn' in j.axis) ||
        !Number.isFinite(j.axis.turn) ||
        !('tilt' in j.axis) ||
        !Number.isFinite(j.axis.tilt))) ||
    ('relief' in j && typeof j.relief !== 'boolean') ||
    ('recessed' in j && typeof j.recessed !== 'boolean') ||
    !('swap' in j) ||
    typeof j.swap !== 'boolean' ||
    !['x', 'y', 'z', 'roll', 'gap', 'range'].every((k) => Number.isFinite(Reflect.get(j, k))) ||
    !('gap' in j) ||
    !isClearance(j.gap) ||
    ('customGap' in j && typeof j.customGap !== 'boolean') ||
    !('range' in j) ||
    typeof j.range !== 'number' ||
    j.range < 1 ||
    j.range > 45
  );
}
function isMark(point: unknown): point is Mark {
  return Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);
}
function isStroke(s: unknown): s is Stroke {
  return (
    !!s &&
    typeof s === 'object' &&
    'grow' in s &&
    (s.grow === 0 || s.grow === 1) &&
    'radius' in s &&
    typeof s.radius === 'number' &&
    s.radius >= brushLimits.min &&
    s.radius <= brushLimits.max &&
    'points' in s &&
    Array.isArray(s.points) &&
    s.points.length > 0 &&
    s.points.length <= brushLimits.points &&
    s.points.every(isMark)
  );
}
export function isPlane(p: unknown): p is Plane {
  if (!p || typeof p !== 'object') return false;
  if ('spin' in p && !Number.isFinite(p.spin)) return false;
  if ('mark' in p && !isMark(p.mark)) return false;
  if ('strokes' in p && (!Array.isArray(p.strokes) || p.strokes.length > brushLimits.strokes || !p.strokes.every(isStroke))) return false;
  return (
    ['x', 'y', 'z', 'width', 'height', 'gap', 'tilt', 'turn'].every((k) => Number.isFinite(Reflect.get(p, k))) &&
    ['width', 'height', 'gap'].every((k) => Number(Reflect.get(p, k)) > 0)
  );
}

export interface SectionJob {
  id: number;
  plane: Plane;
  mesh?: Pick<SurfaceMesh, 'positions' | 'indices'>;
}
