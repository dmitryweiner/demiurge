import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxMesh } from 'maker-kit/3d/mesh';
import { createViewer } from 'maker-kit/3d/viewer';
import type { Plane, Preview } from './worker/protocol';

export function assemblyView(canvas: HTMLCanvasElement, place: (point: THREE.Vector3, index: number) => void) {
  const viewer = createViewer(canvas);
  if (!viewer) return null;
  const solid = new THREE.MeshStandardMaterial({ color: 0xc6d3de, roughness: 0.65 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x45b9d9, roughness: 0.6 });
  const secondary = new THREE.MeshStandardMaterial({ color: 0xe8ad6b, roughness: 0.6 });
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const parts = new THREE.Group();
  viewer.model.add(parts);
  const tool = new THREE.Mesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({ color: 0xffa34e, transparent: true, opacity: 0.22, depthWrite: false, depthTest: false }),
  );
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(tool.geometry),
    new THREE.LineBasicMaterial({ color: 0xffb35d, depthTest: false, transparent: true }),
  );
  edges.renderOrder = 2;
  tool.add(edges);
  tool.visible = false;
  viewer.model.add(tool);
  const marker = new THREE.Group();
  const dot = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]);
  for (const [size, color] of [
    [14, 0x113244],
    [10, 0x40e3ff],
  ] as const) {
    const point = new THREE.Points(
      dot,
      new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, depthTest: false }),
    );
    point.renderOrder = 20 - size;
    marker.add(point);
  }
  marker.visible = false;
  viewer.model.add(marker);
  let camera: THREE.PerspectiveCamera | undefined;
  viewer.onFrame((next) => {
    camera = next;
  });
  let start: THREE.Vector2 | undefined;
  canvas.addEventListener('pointerdown', (e) => {
    start = e.button === 0 ? new THREE.Vector2(e.clientX, e.clientY) : undefined;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!camera || !start || start.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 4) return;
    start = undefined;
    const rect = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2((2 * (e.clientX - rect.left)) / rect.width - 1, 1 - (2 * (e.clientY - rect.top)) / rect.height),
      camera,
    );
    const hit = ray
      .intersectObjects(parts.children, true)
      .find(
        (h) =>
          h.object instanceof THREE.Mesh &&
          (h.object.material === solid || h.object.material === accent || h.object.material === secondary),
      );
    if (hit && hit.object.visible) place(viewer.model.worldToLocal(hit.point), parts.children.indexOf(hit.object) - 1);
  });
  let full: Preview['bounds'];
  function fit(region: Preview['bounds']) {
    // Let the kit frame the exact bounds. Use the worker normals directly on moving meshes.
    const { min, max } = region;
    const bounds = boxMesh(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!);
    for (let i = 0; i < bounds.positions.length; i += 3) {
      bounds.positions[i]! += (min[0]! + max[0]!) / 2;
      bounds.positions[i + 1]! += (min[1]! + max[1]!) / 2;
      bounds.positions[i + 2]! += min[2]!;
    }
    viewer?.setMeshes([{ mesh: bounds, material: hidden }]);
  }
  return {
    viewer,
    focus(point?: { x: number; y: number; z: number }) {
      if (!point) fit(full);
      else {
        const { x, y, z } = point;
        fit({ min: [x - 6, y - 6, z - 6], max: [x + 6, y + 6, z + 6] });
      }
      viewer.camera('iso');
    },
    draw(data: Preview, swap = false) {
      for (const part of parts.children) if (part instanceof THREE.Mesh) part.geometry.dispose();
      parts.clear();
      full = data.bounds;
      fit(full);
      const ordered = swap ? [data.parts[1]!, data.parts[0]!, ...data.parts.slice(2)] : data.parts;
      for (const [i, mesh] of ordered.entries()) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
        geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
        const display = mesh.indices.length < 30000 ? toCreasedNormals(geometry, Math.PI / 4) : geometry;
        if (display !== geometry) geometry.dispose();
        const part = new THREE.Mesh(display, i === 0 ? solid : i === 1 ? accent : secondary);
        part.matrixAutoUpdate = false;
        parts.add(part);
      }
      viewer.render();
    },
    select(index: number) {
      for (const [i, part] of parts.children.entries())
        if (i > 0 && part instanceof THREE.Mesh) part.material = i === index + 1 ? accent : secondary;
      viewer.render();
    },
    move(matrix: THREE.Matrix4, index = 0) {
      const part = parts.children[index + 1];
      if (!part) return;
      part.matrix.copy(matrix);
      part.matrixWorldNeedsUpdate = true;
      viewer.render();
    },
    isolate(on: boolean, index = 0) {
      for (const [i, part] of parts.children.entries()) part.visible = !on || i === index + 1;
      viewer.render();
    },
    position(p: Plane, visible: boolean, showMark: boolean) {
      marker.visible = showMark && !!p.mark;
      if (p.mark) marker.position.set(...p.mark);
      tool.visible = visible;
      tool.position.set(p.x, p.y, p.z);
      tool.rotation.set(0, (p.tilt * Math.PI) / 180, (p.turn * Math.PI) / 180, 'ZYX');
      tool.scale.set(p.gap, p.width, p.height);
      viewer.render();
    },
  };
}
