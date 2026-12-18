import type { Matrix4 } from 'three';
import { pivotFrame, pose } from './geo/motion';
import type { Mount, Preview } from './worker/protocol';

export interface Angles {
  angle: number;
  direction: number;
}

/** Temporarily sweep the independent drives and restore the user's inspection poses on stop. */
export function play(
  mounts: Mount[],
  info: NonNullable<Preview['joints']>,
  angles: Angles[],
  move: (matrix: Matrix4, index: number) => void,
) {
  const drives = mounts.map(({ joint, plane }, i) => ({
    frame: pivotFrame(plane, joint, info[i]!.reverse),
    range: joint.range,
    angle: angles[i]?.angle ?? 0,
    direction: angles[i]?.direction ?? 0,
  }));
  let request = 0;
  const start = performance.now();
  function tick(time: number) {
    const phase = ((time - start) * Math.PI) / 2000;
    drives.forEach((drive, i) => {
      const angle = (i % 2 ? -1 : 1) * drive.range * Math.sin(phase);
      move(pose(drive.frame, angle, drive.direction), i);
    });
    request = requestAnimationFrame(tick);
  }
  request = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(request);
    drives.forEach(({ frame, angle, direction }, i) => move(pose(frame, angle, direction), i));
  };
}
