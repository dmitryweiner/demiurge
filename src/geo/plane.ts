import { Box3, Euler, Matrix3, Matrix4, Quaternion, Ray, type Vector2, Vector3 } from 'three';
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
function translatePlane(p: Plane, offset: Vector3, limit: number): Plane {
  let travel = offset.length();
  const dir = offset.normalize();
  for (const key of ['x', 'y', 'z'] as const) {
    if (Math.abs(dir[key]) > 1e-10) travel = Math.min(travel, (Math.sign(dir[key]) * limit - p[key]) / dir[key]);
  }
  const centre = new Vector3(p.x, p.y, p.z).addScaledVector(dir, Math.max(0, travel));
  return { ...p, x: centre.x, y: centre.y, z: centre.z };
}

export function slidePlane(p: Plane, distance: number, limit: number): Plane {
  return translatePlane(p, normal(p).multiplyScalar(distance), limit);
}

/** Pick the bounded box in its local frame, including a small margin for edge-on views.
 * Keep the grabbed point at its initial camera depth throughout the drag. */
export function frameDrag(p: Plane, view: Matrix4, projection: Matrix4, start: Vector2, width: number, height: number) {
  const localToCamera = view.clone().multiply(planeFrame(p));
  const depth = -localToCamera.elements[14];
  if (depth <= 0 || !width || !height) return undefined;
  const pixel = 2 / (height * projection.elements[5]);
  const direction = new Vector3((2 * start.x) / width - 1, 1 - (2 * start.y) / height, 0)
    .applyMatrix4(projection.clone().invert())
    .normalize();
  const ray = new Ray(new Vector3(), direction).applyMatrix4(localToCamera.clone().invert());
  const half = new Vector3(p.gap, p.width, p.height).multiplyScalar(0.5);
  const box = new Box3(half.clone().negate(), half);
  const hit = ray.intersectBox(box, new Vector3()) ?? ray.intersectBox(box.expandByScalar(3 * pixel * depth), new Vector3());
  if (!hit) return undefined;
  const scale = -hit.applyMatrix4(localToCamera).z * pixel;
  const cameraToModel = new Matrix3().setFromMatrix4(view).invert();
  return (delta: Vector2, limit: number) => {
    const offset = new Vector3(delta.x, -delta.y, 0).multiplyScalar(scale).applyMatrix3(cameraToModel);
    return translatePlane(p, offset, limit);
  };
}
