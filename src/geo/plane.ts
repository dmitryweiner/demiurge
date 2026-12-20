import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Plane } from '../worker/protocol';

const rad = Math.PI / 180;
export const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)] as const;
export function orientation(p: Plane) {
  return new Euler((p.spin ?? 0) * rad, p.tilt * rad, p.turn * rad, 'ZYX');
}
export function planeFrame(p: Plane) {
  return new Matrix4().makeRotationFromEuler(orientation(p)).setPosition(p.x, p.y, p.z);
}
export function normal(p: Plane) {
  return axes[0].clone().applyEuler(orientation(p));
}

/** Rotate about a model axis through the box centre, including near vertical cuts. */
export function rotatePlane(p: Plane, axis: Vector3, degrees: number): Plane {
  const q = new Quaternion().setFromAxisAngle(axis, degrees * rad);
  q.multiply(new Quaternion().setFromEuler(orientation(p)));
  const angles = new Euler().setFromQuaternion(q, 'ZYX');
  const deg = (v: number) => Math.round((v / rad) * 1e6) / 1e6;
  return { ...p, spin: deg(angles.x), tilt: deg(angles.y), turn: deg(angles.z) };
}

/** Stop at the first coordinate limit without sliding sideways along it. */
export function slidePlane(p: Plane, distance: number, limit: number): Plane {
  const dir = normal(p).multiplyScalar(Math.sign(distance));
  let travel = Math.abs(distance);
  for (const key of ['x', 'y', 'z'] as const) {
    if (Math.abs(dir[key]) > 1e-10) travel = Math.min(travel, (Math.sign(dir[key]) * limit - p[key]) / dir[key]);
  }
  const centre = new Vector3(p.x, p.y, p.z).addScaledVector(dir, Math.max(0, travel));
  return { ...p, x: centre.x, y: centre.y, z: centre.z };
}
