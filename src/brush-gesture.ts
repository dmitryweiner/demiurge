import * as THREE from 'three';
import type { Viewer } from 'maker-kit/3d/viewer';
import { brushLimits, type Mark } from './worker/protocol';

export type BrushMode = 'orbit' | 'add' | 'remove';
export type Paint = (mode: Exclude<BrushMode, 'orbit'>, radius: number, points: Mark[]) => void;

/** Intercept primary drags only while painting. Other gestures stay with OrbitControls. */
export function brushGesture(
  canvas: HTMLCanvasElement,
  viewer: Viewer,
  pick: (e: PointerEvent) => { point: THREE.Vector3; index: number } | undefined,
  paint: Paint,
  warn: (message: string) => void,
) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false });
  const stamps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), material, brushLimits.points);
  stamps.frustumCulled = false;
  stamps.count = 0;
  viewer.model.add(stamps);
  let mode: BrushMode = 'orbit';
  let radius = 2;
  let pointer: number | undefined;
  let samples: Mark[] = [];
  let fault = '';
  const matrix = new THREE.Matrix4();
  function clear() {
    samples = [];
    fault = '';
    stamps.count = 0;
    viewer.render();
  }
  function sample(e: PointerEvent) {
    const hit = pick(e);
    if (pointer === undefined) clear();
    if (!hit || fault) return;
    if (hit.index > 0) {
      if (pointer !== undefined) fault = 'Keep the brush off previously attached parts.';
      return;
    }
    const last = samples.at(-1);
    if (last) {
      const distance = hit.point.distanceTo(new THREE.Vector3(...last));
      if (distance < radius * 0.4) return;
      if (distance > radius * 1.5) fault = 'The stroke jumped across a gap. Paint more slowly or zoom in.';
    }
    if (samples.length >= brushLimits.points) fault = 'Stroke too long. Use shorter strokes or a larger radius.';
    if (fault) return;
    stamps.setMatrixAt(samples.length, matrix.makeScale(radius, radius, radius).setPosition(hit.point));
    stamps.count = samples.length + 1;
    stamps.instanceMatrix.needsUpdate = true;
    if (pointer !== undefined) samples.push(hit.point.toArray());
    viewer.render();
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (mode === 'orbit' || e.button !== 0) return;
      e.stopImmediatePropagation();
      if (pointer !== undefined) return;
      clear();
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      sample(e);
    },
    true,
  );
  canvas.addEventListener('pointermove', (e) => {
    if (mode === 'orbit' || (pointer === undefined ? e.buttons !== 0 : e.pointerId !== pointer)) return;
    sample(e);
  });
  canvas.addEventListener('pointerleave', () => {
    if (pointer === undefined && stamps.count) clear();
  });
  function finish(e: PointerEvent) {
    if (e.pointerId !== pointer) return;
    pointer = undefined;
    e.stopImmediatePropagation();
    if (e.type === 'pointerup' && mode !== 'orbit') {
      if (fault) warn(fault);
      else if (samples.length) paint(mode, radius, samples);
      else warn('Start on the blue or grey surface next to the cut.');
    }
    clear();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(event, finish, true);
  return (next: BrushMode, size: number) => {
    if (mode === next && radius === size) return;
    pointer = undefined;
    clear();
    mode = next;
    radius = size;
    material.color.setHex(mode === 'add' ? 0x12d4ff : 0xff724d);
  };
}
