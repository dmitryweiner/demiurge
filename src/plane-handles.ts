import { Matrix4, Vector2, Vector3 } from 'three';
import { el } from 'maker-kit/ui/dom';
import type { Viewer } from 'maker-kit/3d/viewer';
import { axes, frameDrag, normal, rotatePlane, slidePlane } from './geo/plane';
import type { Plane } from './worker/protocol';

interface Drag {
  pointer: number;
  target: SVGGElement | HTMLCanvasElement;
  original: Plane;
  moved: boolean;
  update: (point: Vector2, fine: boolean) => void;
}

function pointer(e: PointerEvent, svg: SVGSVGElement) {
  const rect = svg.getBoundingClientRect();
  return new Vector2(e.clientX - rect.left, e.clientY - rect.top);
}
const pointAt = (u: Vector2, v: Vector2, t: number) => u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));

/** Map the projected ellipse back to the circular handle. Viewed edge-on, drag along its tangent. */
function ringDrag(start: Vector2, centre: Vector2, u: Vector2, v: Vector2) {
  const offset = start.clone().sub(centre);
  if (Math.abs(u.cross(v)) > 0.15 * Math.max(u.lengthSq(), v.lengthSq())) {
    const angle = (r: Vector2) => Math.atan2(u.cross(r), r.cross(v));
    const initial = angle(offset);
    return (point: Vector2) => angle(point.clone().sub(centre)) - initial;
  }
  const tangent = u.lengthSq() > v.lengthSq() ? u : v;
  return (point: Vector2) => point.clone().sub(start).dot(tangent) / tangent.lengthSq();
}

/** The overlay and its hit targets use CSS pixels, independent of zoom and device pixel ratio. */
export function planeHandles(viewer: Viewer, canvas: HTMLCanvasElement, edit: (plane: Plane) => void, click: (e: PointerEvent) => void) {
  const svg = el('cutHandles', SVGSVGElement);
  const slide = el('slideHandle', SVGGElement);
  const feedback = el('handleValue', HTMLElement);
  const rings = ['X', 'Y', 'Z'].map((axis, i) => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.id = 'ring' + axis;
    group.setAttribute('class', 'ring');
    group.innerHTML = '<title>Rotate around ' + axis + '</title><path class="hit"/><path class="arc"/>';
    svg.insertBefore(group, slide);
    const tab = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    tab.id = 'turn' + axis;
    tab.setAttribute('class', 'tab');
    tab.innerHTML = '<title>Rotate around ' + axis + '</title><circle r="11"/><text y="4">' + axis + '</text>';
    svg.append(tab);
    return { group, tab, axis: axes[i]!, u: new Vector2(), v: new Vector2() };
  });
  let plane: Plane | undefined;
  let limit = 0;
  let drag: Drag | undefined;
  const centre = new Vector2(),
    slideDirection = new Vector2();
  const view = new Matrix4();
  const projection = new Matrix4();
  function grab(point: Vector2) {
    if (!plane || svg.style.visibility === 'hidden') return undefined;
    return frameDrag(plane, view, projection, point, svg.clientWidth, svg.clientHeight);
  }
  viewer.onFrame((camera) => {
    if (!plane) return;
    const { clientWidth: w, clientHeight: h } = svg;
    projection.copy(camera.projectionMatrix);
    view.multiplyMatrices(camera.matrixWorldInverse, viewer.model.matrixWorld);
    const origin = new Vector3(plane.x, plane.y, plane.z).applyMatrix4(view);
    if (origin.z >= -camera.near || !h) {
      svg.style.visibility = 'hidden';
      return;
    }
    svg.style.visibility = 'visible';
    const ndc = origin.clone().applyMatrix4(camera.projectionMatrix);
    centre.set(((ndc.x + 1) * w) / 2, ((1 - ndc.y) * h) / 2);
    const scale = (-h * camera.projectionMatrix.elements[5]) / (2 * origin.z);
    // The phone sheet shifts the camera by half the height it covers.
    const freeHeight = h - (camera.view?.enabled ? 2 * camera.view.offsetY : 0);
    const radius = Math.min(170, w * 0.31, freeHeight * 0.28, Math.max(115, Math.hypot(plane.width, plane.height) * scale * 0.55 + 22));
    const project = (axis: Vector3) => {
      const dir = axis.clone().transformDirection(view);
      return new Vector2(dir.x - (origin.x * dir.z) / origin.z, -dir.y + (origin.y * dir.z) / origin.z);
    };
    const guide = project(normal(plane));
    if (guide.length() < 0.18) guide.set(0, -1);
    slideDirection.copy(guide).multiplyScalar(scale);
    const length = radius * 0.72;
    slide.setAttribute('transform', 'translate(' + centre.x + ' ' + centre.y + ') rotate(' + (guide.angle() * 180) / Math.PI + ')');
    slide.querySelectorAll('g').forEach((arrow, i) => {
      arrow.setAttribute('transform', 'rotate(' + i * 180 + ') translate(' + length + ' 0)');
      arrow.querySelector('line')!.setAttribute('x1', String(16 - length));
    });
    const reserved = [guide.clone().setLength(length), guide.clone().setLength(-length)];
    const projected = axes.map((axis) => project(axis).multiplyScalar(radius));
    for (const [i, ring] of rings.entries()) {
      const u = ring.u.copy(projected[(i + 1) % 3]!);
      const v = ring.v.copy(projected[(i + 2) % 3]!);
      let path = '',
        pen = false;
      let tab = new Vector2(),
        best = -Infinity;
      for (let j = 0; j <= 96; j++) {
        const t = (j * Math.PI) / 48;
        const pos = pointAt(u, v, t);
        if (pos.length() < radius * 0.42) {
          pen = false;
          continue;
        }
        path += (pen ? 'L' : 'M') + (centre.x + pos.x).toFixed(1) + ' ' + (centre.y + pos.y).toFixed(1);
        pen = true;
        const space = Math.min(
          ...reserved.map((p) => p.distanceTo(pos)),
          pos.distanceTo(u),
          pos.distanceTo(v),
          Math.hypot(pos.x + u.x, pos.y + u.y),
          Math.hypot(pos.x + v.x, pos.y + v.y),
        );
        const preference = Math.cos(t - [0.85, 3.95, -0.6][i]!);
        const score = Math.min(space, 42) + preference * 10 + (pos.length() / radius) * 4;
        if (score > best) {
          best = score;
          tab = pos;
        }
      }
      reserved.push(tab);
      for (const line of ring.group.querySelectorAll('path')) line.setAttribute('d', path);
      ring.tab.setAttribute('transform', 'translate(' + (centre.x + tab.x) + ' ' + (centre.y + tab.y) + ')');
    }
  });
  function end(cancel: boolean) {
    if (!drag) return;
    const { target, pointer: id, original } = drag;
    drag = undefined;
    target.classList.remove('dragging');
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
    feedback.hidden = true;
    if (cancel && plane) edit(original);
  }
  function bind(target: SVGGElement | HTMLCanvasElement, ring?: (typeof rings)[number]) {
    const listen = (
      type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'lostpointercapture',
      action: (e: PointerEvent) => void,
    ) => {
      if (target instanceof HTMLCanvasElement) target.addEventListener(type, action, true);
      else target.addEventListener(type, action);
    };
    listen('pointerdown', (e) => {
      if (!plane || drag || e.button !== 0) return;
      const start = pointer(e, svg);
      const move = target === canvas && e.pointerType !== 'touch' && grab(start);
      if (target === canvas) {
        if (!move) return;
        // Capture before OrbitControls receives the initial press.
        e.stopImmediatePropagation();
      }
      e.preventDefault();
      target.setPointerCapture(e.pointerId);
      target.classList.add('dragging');
      const original = plane;
      const dir = slideDirection.clone();
      const angle = ring && ringDrag(start, centre.clone(), ring.u.clone(), ring.v.clone());
      drag = {
        pointer: e.pointerId,
        target,
        original,
        moved: false,
        update(point, fine) {
          if (move && !this.moved && point.distanceTo(start) <= 4) return;
          this.moved = true;
          const factor = fine ? 0.2 : 1;
          if (move) {
            const delta = point.sub(start);
            const next = move(delta.multiplyScalar(factor), limit);
            edit(next);
            feedback.textContent = [next.x, next.y, next.z].map((v) => v.toFixed(2)).join(', ') + ' mm';
          } else if (ring && angle) {
            const raw = angle(point);
            const delta = Math.round(((Math.atan2(Math.sin(raw), Math.cos(raw)) * 180) / Math.PI) * factor * 10) / 10;
            edit(rotatePlane(original, ring.axis, delta));
            feedback.textContent = target.id.slice(-1) + ' ' + delta.toFixed(1) + '°';
          } else {
            const delta = Math.round((point.sub(start).dot(dir) / dir.lengthSq()) * factor * 100) / 100;
            const next = slidePlane(original, delta, limit);
            edit(next);
            const actual = Math.hypot(next.x - original.x, next.y - original.y, next.z - original.z) * Math.sign(delta);
            feedback.textContent = actual.toFixed(2) + ' mm';
          }
          feedback.hidden = false;
        },
      };
    });
    listen('pointermove', (e) => {
      if (drag?.pointer === e.pointerId) drag.update(pointer(e, svg), e.shiftKey);
      else if (target === canvas && plane && !drag && !e.buttons && e.pointerType !== 'touch')
        canvas.classList.toggle('overFrame', !!grab(pointer(e, svg)));
    });
    listen('pointerup', (e) => {
      if (drag?.pointer !== e.pointerId) return;
      if (target === canvas) e.stopImmediatePropagation();
      const place = target === canvas && !drag.moved;
      end(false);
      if (place) click(e);
    });
    listen('pointercancel', (e) => {
      if (drag?.pointer === e.pointerId) end(true);
    });
    listen('lostpointercapture', (e) => {
      if (drag?.pointer === e.pointerId) end(true);
    });
  }
  for (const ring of rings) {
    bind(ring.group, ring);
    bind(ring.tab, ring);
  }
  bind(slide);
  bind(canvas);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') end(true);
  });
  window.addEventListener('blur', () => end(true));
  return (next: Plane | undefined, bound: number) => {
    plane = next;
    limit = bound;
    if (!plane) {
      end(false);
      canvas.classList.remove('overFrame');
    }
    svg.style.display = plane ? 'block' : 'none';
  };
}
