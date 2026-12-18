import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Plane, Joint } from '../worker/protocol';

const rad = Math.PI / 180;
export function frame(p: Pick<Plane, 'turn' | 'tilt'>, j: Joint, reverse: boolean) {
  const q = new Quaternion().setFromEuler(new Euler(j.roll * rad, p.tilt * rad, p.turn * rad, 'ZYX'));
  if (reverse) q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI));
  return new Matrix4().makeRotationFromQuaternion(q).setPosition(j.x, j.y, j.z);
}

/** Deflect the local +X stem in the specified direction. Both angles are in degrees. */
export function pose(basis: Matrix4, angle: number, direction: number) {
  const d = direction * rad;
  return basis
    .clone()
    .multiply(new Matrix4().makeRotationAxis(new Vector3(0, -Math.sin(d), Math.cos(d)), angle * rad))
    .multiply(basis.clone().invert());
}

/** Offset the recessed pivot from the mount along its own stem axis. */
export const rim = 1.85;
export function pivotFrame(p: Plane, j: Joint, reverse: boolean) {
  const basis = frame(j.axis ?? p, j, reverse);
  if (j.type === 'ball' && j.recessed) basis.multiply(new Matrix4().makeTranslation(-rim - p.gap / 2, 0, 0));
  return basis;
}
