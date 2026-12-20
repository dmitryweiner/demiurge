import { Matrix4, Vector3 } from 'three';
import type { Manifold } from 'manifold-3d';
import { CsgScope, type CsgApi } from 'maker-kit/csg/manifold';
import type { Plane } from '../worker/protocol';
import { orientation } from './plane';

export interface Section {
  fill: Float32Array;
  outline: Float32Array;
  area: number;
}

export function sectionTransform(p: Plane) {
  // Manifold slices in XY. Rotate model coordinates into (width, height, normal).
  return new Matrix4()
    .set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)
    .multiply(new Matrix4().makeRotationFromEuler(orientation(p)).transpose());
}

export function clippedSlice(api: CsgApi, scope: CsgScope, body: Manifold, centre: Vector3, width: number, height: number) {
  const slice = scope.keep(body.slice(centre.z));
  const local = scope.keep(slice.translate([-centre.x, -centre.y]));
  const bounds = scope.keep(api.CrossSection.square([width, height], true));
  return scope.keep(local.intersect(bounds));
}

/** Cache a view of the solid with the cut normal along Z for repeated slices. */
export class SectionPreview {
  private rotation = new Matrix4();
  private rotated?: Manifold;
  constructor(
    private api: CsgApi,
    private body: Manifold,
  ) {}
  dispose() {
    this.rotated?.delete();
    this.rotated = undefined;
  }
  slice(p: Plane): Section {
    const transform = sectionTransform(p);
    if (!this.rotated || !this.rotation.equals(transform)) {
      this.dispose();
      this.rotated = this.body.transform(transform.elements);
      this.rotation = transform;
    }
    const centre = new Vector3(p.x, p.y, p.z).applyMatrix4(transform);
    const scope = new CsgScope();
    try {
      const clipped = clippedSlice(this.api, scope, this.rotated, centre, p.width, p.height);
      const loops = clipped.toPolygons();
      const vertices = loops.flat();
      const outline = new Float32Array(vertices.length * 6);
      let i = 0;
      for (const loop of loops) {
        for (const [index, a] of loop.entries()) {
          const b = loop[(index + 1) % loop.length]!;
          outline.set([0, a[0], a[1], 0, b[0], b[1]], i);
          i += 6;
        }
      }
      const triangles = loops.length ? this.api.triangulate(loops) : [];
      const fill = new Float32Array(triangles.length * 9);
      i = 0;
      for (const triangle of triangles) {
        for (const index of triangle) {
          const [y, z] = vertices[index]!;
          fill.set([0, y, z], i);
          i += 3;
        }
      }
      return { fill, outline, area: clipped.area() };
    } finally {
      scope.dispose();
    }
  }
}
