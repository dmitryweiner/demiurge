import { defaultClearance } from '../clearance';
import { mirror, type Mount, type Plane } from '../worker/protocol';

/** Align the stem with the front leg. Only the source geometry changes scale. */
export function scarabPlane(scale: number): Plane {
  return { x: 15.2 * scale, y: -20.8 * scale, z: -2.9 * scale, turn: -52, tilt: -20, width: 10 * scale, height: 9 * scale, gap: 0.3 };
}

export function scarabMounts(scale: number, clearance = defaultClearance): Mount[] {
  const middle = scale === 2 ? ([25.5, 16.2, -4.5, 80, 10, 10, 18] as const) : ([24.8, 13.5, -4.3, 80, 10, 10, 15] as const);
  const planes = [
    scarabPlane(scale),
    ...[middle, [14.7, 31.5, -8.7, 114, 18, 7, 13] as const].map(([x, y, z, turn, tilt, width, height]) => ({
      x: x * scale,
      y: y * scale,
      z: z * scale,
      turn,
      tilt,
      width: width * scale,
      height: height * scale,
      gap: 0.3,
    })),
  ];
  return planes.flatMap((plane, i) => {
    const mount: Mount = {
      plane,
      joint: {
        type: 'ball',
        recessed: true,
        relief: i > 0,
        swap: false,
        x: plane.x,
        y: plane.y,
        z: plane.z,
        range: i === 2 ? 5 : 8,
        roll: 0,
        gap: clearance,
      },
    };
    return [mount, mirror(mount)];
  });
}
