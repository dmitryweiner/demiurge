import type { Joint, Mount } from './worker/protocol';

export const defaultClearance = 0.3;
export const clearanceLimits = { min: 0.15, max: 0.5, step: 0.05 };

export interface Design {
  clearance: number;
  mounts: Mount[];
}

export function isClearance(value: unknown): value is number {
  return typeof value === 'number' && value >= clearanceLimits.min && value <= clearanceLimits.max;
}

export function matchesClearance(mounts: Mount[], clearance: number) {
  return mounts.every(({ joint }) => joint.customGap || joint.gap === clearance);
}

export function linkedJoint(joint: Joint, clearance: number): Joint {
  const next = { ...joint, gap: clearance };
  delete next.customGap;
  return next;
}

/** Propose a complete design. Only a successful worker build enters history. */
export function withClearance(design: Design, clearance: number): Design {
  const mounts = design.mounts.map((m) => (m.joint.customGap ? m : { ...m, joint: linkedJoint(m.joint, clearance) }));
  return { clearance, mounts };
}
