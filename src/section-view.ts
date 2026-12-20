import * as THREE from 'three';
import { WorkerClient, moduleWorker } from 'maker-kit/worker/client';
import type { Viewer } from 'maker-kit/3d/viewer';
import type { SurfaceMesh } from 'maker-kit/3d/mesh';
import { el } from 'maker-kit/ui/dom';
import { planeFrame } from './geo/plane';
import type { Section } from './geo/section';
import type { Plane, SectionJob } from './worker/protocol';

/** Shade the signed sides immediately, while a worker clips and fills the section. */
export function sectionView(viewer: Viewer, solid: THREE.MeshStandardMaterial) {
  const client = new WorkerClient<SectionJob, Section>(
    moduleWorker(() => new Worker(new URL('./worker/section.worker.ts', import.meta.url), { type: 'module' })),
    { lane: () => 'slice', kept: () => false, transfer: (j) => (j.mesh ? [j.mesh.positions.buffer, j.mesh.indices.buffer] : []) },
  );
  const label = el('sectionArea', HTMLElement);
  const inverse = new THREE.Matrix4();
  const halfSize = new THREE.Vector2(-1, -1);
  solid.onBeforeCompile = (shader) => {
    shader.uniforms.cutLocal = { value: inverse };
    shader.uniforms.cutHalf = { value: halfSize };
    shader.vertexShader =
      'uniform mat4 cutLocal; varying vec3 cutPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncutPos = (cutLocal * vec4(position,1.0)).xyz;');
    shader.fragmentShader =
      'uniform vec2 cutHalf; varying vec3 cutPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (cutHalf.x > 0.0) {
          float px = max(fwidth(cutPos.x), 0.0001);
          vec3 side = mix(vec3(0.12,0.78,0.81), vec3(0.82,0.24,0.73), smoothstep(-px,px,cutPos.x));
          float outside = length(max(abs(cutPos.yz)-cutHalf,vec2(0.0)));
          float fade = smoothstep(0.0, max(cutHalf.x,cutHalf.y), outside);
          diffuseColor.rgb = mix(diffuseColor.rgb, side, 0.81*(1.0-fade));
          if (all(lessThanEqual(abs(cutPos.yz),cutHalf))) {
            diffuseColor.rgb += vec3(2.5) * (1.0-smoothstep(0.5*px,1.65*px,abs(cutPos.x)));
          }
        }`,
      );
  };
  const group = new THREE.Group();
  const overlay = { transparent: true, depthTest: false, depthWrite: false };
  const patch = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ ...overlay, color: 0x70fbe5, opacity: 0.76, side: THREE.DoubleSide }),
  );
  const border = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ ...overlay, color: 0xffffff }));
  patch.renderOrder = 3;
  border.renderOrder = 4;
  group.visible = false;
  group.matrixAutoUpdate = false;
  group.add(patch, border);
  viewer.model.add(group);

  let source: SurfaceMesh | undefined;
  let last: Plane | undefined;
  let revision = 0;
  let id = 0;
  let loaded = false;
  return (body: SurfaceMesh | undefined, p: Plane, visible: boolean) => {
    if (body !== source) {
      if (loaded) client.dispose();
      source = body;
      loaded = false;
      last = undefined;
      id++;
    }
    label.hidden = !visible;
    if (!visible || !body) {
      revision++;
      halfSize.set(-1, -1);
      last = undefined;
      group.visible = false;
      return;
    }
    if (last === p) return;
    last = p;
    const current = ++revision;
    const frame = planeFrame(p);
    inverse.copy(frame).invert();
    halfSize.set(p.width / 2, p.height / 2);
    group.visible = false;
    label.textContent = 'Section …';
    const { x, y, z, turn, tilt, width, height, gap } = p;
    const job: SectionJob = { id, plane: { x, y, z, turn, tilt, width, height, gap, spin: p.spin ?? 0 } };
    if (!loaded) {
      job.mesh = { positions: body.positions.slice(), indices: body.indices.slice() };
      loaded = true;
    }
    void client
      .run(job)
      .then((done) => {
        if (!done || current !== revision) return;
        const { fill, outline, area } = done.result;
        group.matrix.copy(frame);
        group.matrixWorldNeedsUpdate = true;
        patch.geometry.dispose();
        border.geometry.dispose();
        patch.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fill, 3));
        border.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(outline, 3));
        group.visible = fill.length > 0;
        label.textContent = area > 0 ? 'Section ≈ ' + area.toLocaleString('en', { maximumFractionDigits: 2 }) + ' mm²' : 'No section';
        viewer.render();
      })
      .catch(() => {
        if (current !== revision) return;
        loaded = false;
        label.textContent = 'Section unavailable';
      });
  };
}
