import type { Manifold } from 'manifold-3d';
import { Box3, Matrix4, Vector3 } from 'three';
import { CsgScope, type CsgApi } from 'maker-kit/csg/manifold';
import { sectionWindow, type JointSection, type Mount, type Plane, type Preview } from '../worker/protocol';
import { clippedSlice } from './section';
import { preview, separate, writeSolid } from './cut';
import { smartSelect, type SearchProgress } from './smart';
import { cutRims } from './brush';
import { articulate, blockedDirections, limbSample } from './joint';
import { pivotFrame, pose } from './motion';

interface Part {
  body: Manifold;
  mount: Mount;
  info: NonNullable<Preview['joint']>;
}
const basis = (part: Part) => pivotFrame(part.mount.plane, part.mount.joint, part.info.reverse);
function envelope(part: Part) {
  const { min, max } = part.body.boundingBox();
  const box = new Box3(new Vector3(...min), new Vector3(...max));
  const radius = box.getCenter(new Vector3()).distanceTo(new Vector3(...part.info.pivot)) + box.getSize(new Vector3()).length() / 2;
  return box.expandByScalar(2 * radius * Math.sin((part.mount.joint.range * Math.PI) / 360) + 0.01);
}

function* positions(part: Part) {
  yield part.body;
  const { range, type } = part.mount.joint;
  const frame = basis(part);
  for (let d = 0; d < 360; d += type === 'ball' ? 45 : 180)
    for (const angle of [range / 2, range]) {
      const moved = part.body.transform(pose(frame, angle, d).elements);
      try {
        yield moved;
      } finally {
        moved.delete();
      }
    }
}

/** Disjoint displacement bounds skip the expensive pairwise pose test. */
function conflict(a: Part, b: Part) {
  if (!envelope(a).intersectsBox(envelope(b))) return false;
  if (a.body.minGap(b.body, 0.55) < Math.min(a.mount.joint.gap, b.mount.joint.gap) - 0.02) return true;
  for (const x of positions(a))
    for (const y of positions(b)) {
      if (x.minGap(y, 0.03) < 0.01) return true;
    }
  return false;
}

function checkAddition(fixed: Manifold, previous: Part[], next: Part) {
  for (const [i, part] of previous.entries()) {
    const gap = part.mount.joint.gap;
    const rest = fixed.minGap(part.body, gap + 0.1);
    if (rest < gap - 0.02 || rest > gap + 0.05)
      throw new Error('This cut interferes with the attachment of joint ' + (i + 1) + '. Move the cut or swap the moving side.');
    // New material is confined to the joint hardware around the pivot. Subtraction alone cannot add a collision.
    const nearby = envelope(part)
      .expandByScalar(Math.max(6, next.mount.plane.gap + 4))
      .containsPoint(new Vector3(...next.info.pivot));
    if (nearby && blockedDirections(fixed, part.body, basis(part), part.mount.joint).length)
      throw new Error('The new housing blocks the travel of joint ' + (i + 1) + '.');
    if (conflict(part, next))
      throw new Error('Moving parts ' + (i + 1) + ' and ' + (previous.length + 1) + ' interfere. Reduce travel or change the cut.');
  }
}

/** Keep a single evaluated assembly per worker. Each new cut targets its fixed body. */
export class Assembly {
  private fixed: Manifold;
  private parts: Part[] = [];
  constructor(
    private api: CsgApi,
    private original: Manifold,
  ) {
    this.fixed = original;
  }
  dispose() {
    if (this.fixed !== this.original) this.fixed.delete();
    for (const part of this.parts) part.body.delete();
    this.fixed = this.original;
    this.parts = [];
  }
  private prepare(mounts: Mount[], report?: (i: number) => void) {
    const append =
      this.parts.length <= mounts.length && this.parts.every((part, i) => JSON.stringify(part.mount) === JSON.stringify(mounts[i]));
    if (append && mounts.length === this.parts.length) return;
    const parts = append ? [...this.parts] : [];
    const retained = parts.length;
    let fixed = append ? this.fixed : this.original;
    try {
      for (const mount of mounts.slice(retained)) {
        report?.(parts.length);
        const scope = new CsgScope();
        try {
          const { sorted } = separate(this.api, scope, fixed, mount.plane);
          const result = articulate(this.api, scope, mount.plane, mount.joint, sorted);
          if (result.info.blocked.length)
            throw new Error('Contact at sampled poses. Reduce travel, enable swing relief or adjust placement.');
          const next = { mount, body: result.parts[1]!, info: result.info };
          checkAddition(result.parts[0]!, parts, next);
          // Independent WASM handles let the temporary boolean scope be released now.
          parts.push({ ...next, body: next.body.translate(0, 0, 0) });
          const updated = result.parts[0]!.translate(0, 0, 0);
          if (fixed !== this.original && fixed !== this.fixed) fixed.delete();
          fixed = updated;
        } catch (error) {
          throw new Error('Joint ' + (parts.length + 1) + ' · ' + (error instanceof Error ? error.message : 'Build failed.'), {
            cause: error,
          });
        } finally {
          scope.dispose();
        }
      }
    } catch (error) {
      for (const part of parts.slice(retained)) part.body.delete();
      if (fixed !== this.original && fixed !== this.fixed) fixed.delete();
      throw error;
    }
    if (!append) this.dispose();
    else if (this.fixed !== this.original) this.fixed.delete();
    this.fixed = fixed;
    this.parts = parts;
  }
  private solids() {
    return [this.fixed, ...this.parts.map((p) => p.body)];
  }
  build(mounts: Mount[], report?: (i: number) => void): Preview {
    this.prepare(mounts, report);
    report?.(mounts.length);
    const bodies = this.solids();
    const all = this.api.Manifold.compose(bodies);
    try {
      return { ...preview(all, bodies), joints: this.parts.map((p) => p.info) };
    } finally {
      all.delete();
    }
  }
  /** Inspect the accepted pair at rest, including any later changes to the fixed body. */
  section(mounts: Mount[], index: number, report?: (i: number) => void): JointSection {
    if (!mounts[index]) throw new Error('Select an accepted joint to inspect.');
    this.prepare(mounts, report);
    const part = this.parts[index]!;
    const local = basis(part).invert();
    const { width, height } = sectionWindow;
    const contours = (body: Manifold, transform: Matrix4) => {
      const scope = new CsgScope();
      try {
        const rotated = scope.keep(body.transform(transform.elements));
        return clippedSlice(this.api, scope, rotated, new Vector3(), width, height).toPolygons();
      } finally {
        scope.dispose();
      }
    };
    const pair = (transform: Matrix4) => ({ fixed: contours(this.fixed, transform), moving: contours(part.body, transform) });
    // Local X follows the stem and Z follows the pin. Both longitudinal views use XZ.
    const along = new Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1).multiply(local);
    const across =
      part.mount.joint.type === 'hinge' ? local : new Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1).multiply(local);
    const limit = part.mount.joint.gap + 0.1;
    const minimum = this.fixed.minGap(part.body, limit);
    return { along: pair(along), across: pair(across), minimum, capped: minimum >= limit };
  }
  suggest(mounts: Mount[], plane: Plane, report?: SearchProgress): Plane {
    this.prepare(mounts);
    return smartSelect(this.api, this.fixed, plane, report);
  }
  cut(mounts: Mount[], plane: Plane): Preview {
    this.prepare(mounts);
    const scope = new CsgScope();
    try {
      const { cut, sorted, removed, tools } = separate(this.api, scope, this.fixed, plane);
      const bodies = [...sorted, ...this.parts.map((p) => p.body)];
      return { ...preview(scope.keep(this.api.Manifold.compose([cut, ...bodies.slice(2)])), bodies, removed), rims: cutRims(cut, tools) };
    } finally {
      scope.dispose();
    }
  }
  export(mounts: Mount[], index?: number) {
    this.prepare(mounts);
    const scope = new CsgScope();
    try {
      if (index !== undefined) {
        const part = this.parts[index];
        if (!part?.info.fit) throw new Error('Choose a recessed ball joint.');
        return writeSolid(limbSample(this.api, scope, this.fixed, part.body, basis(part), part.mount.joint.gap), 'limb test');
      }
      return writeSolid(scope.keep(this.api.Manifold.compose(this.solids())), this.parts.length + ' joints');
    } finally {
      scope.dispose();
    }
  }
}
