import { play, type Angles } from './playback';
import { projectFileName } from 'maker-kit/core/projectFile';
import { unpack } from './project';
import 'maker-kit/styles/kit.css';
import './style.css';
import { format } from 'maker-kit/core/format';
import { kitEn, type KitKey } from 'maker-kit/i18n/index';
import { el } from 'maker-kit/ui/dom';
import { download, pickFile } from 'maker-kit/ui/files';
import { renderControls, type RangeControl } from 'maker-kit/ui/controls';
import { setupSheet } from 'maker-kit/ui/sheet';
import { createProgress } from 'maker-kit/ui/progress';
import { moduleWorker, WorkerClient } from 'maker-kit/worker/client';
import { stlFileName } from 'maker-kit/3d/stl';
import { setupJointControls } from './joint-controls';
import { scarabPlane, scarabMounts } from './geo/scarab';
import { pivotFrame, pose } from './geo/motion';
import { History } from 'maker-kit/core/history';
import { mirror, type Mount, type Joint, type Job, type Plane, type Preview } from './worker/protocol';
import { assemblyView } from './view';
import { registerServiceWorker } from './pwa';

const client = new WorkerClient<Job, Preview | ArrayBuffer>(
  moduleWorker(() => new Worker(new URL('./worker/model.worker.ts', import.meta.url), { type: 'module' })),
  { lane: () => 'model', kept: (j) => j.kind === 'export' },
);
const button = (id: string) => el(id, HTMLButtonElement);
const text = (id: string) => el(id, HTMLElement);
const progress = createProgress<string>(text('progress'), { t: (k) => k });
const initial: Plane = { x: 0, y: 0, z: 0, width: 22, height: 15, gap: 0.3, turn: 0, tilt: 0 };
let plane = initial;
let source: { id: number; file: File | null; model: Preview; scale: number } | undefined;
const edits = new History<Mount[]>([]);
const active = el('active', HTMLSelectElement);
let assembly: Preview | undefined;
let selected = -1;
let angles: Angles[] = [];
let stopSweep: (() => void) | undefined;
function stopPlayback() {
  if (!stopSweep) return;
  stopSweep();
  stopSweep = undefined;
  button('play').textContent = 'Play motion';
  text('joint').inert = busy;
}
let nextId = 0;
let revision = 0;
let busy = false;
let split: Preview | undefined;
let built: Preview['joint'];
let joint: Joint = { type: 'ball', recessed: true, x: 0, y: 0, z: 0, roll: 0, gap: 0.3, range: 8, swap: false };
let isolated = false;
let focused = false;
let dirty = false;
let limit = 100;
const rounded = (v: number) => Math.round(v * 10) / 10;
const view = assemblyView(el('canvas', HTMLCanvasElement), (point, index) => {
  if (selected >= 0) {
    if (!busy && !dirty && index >= 0) selectPart(index);
    return;
  }
  if (!busy && source && !split) edit({ ...plane, x: rounded(point.x), y: rounded(point.y), z: rounded(point.z) });
});
for (const preset of ['iso', 'top', 'front', 'side', 'bottom'] as const)
  button(preset).addEventListener('click', () => view?.viewer.camera(preset));
setupSheet({
  panel: text('panel'),
  button: button('sheetOpen'),
  close: button('sheetClose'),
  view: text('view'),
  narrow: matchMedia('(max-width: 1023px)'),
  onInset: (px) => view?.viewer.setInset(px),
});
const words = { ...kitEn, mm: 'mm', degrees: '°' };
type Unit = 'mm' | 'degrees';
function range(
  key: keyof Plane,
  label: string,
  min: number | (() => number),
  max: number | (() => number),
  step = 0.1,
  unit: Unit = 'mm',
): RangeControl<Plane, Unit> {
  return {
    key,
    kind: 'range',
    label: { text: label },
    min,
    max,
    step,
    unit,
    get: (s) => s[key],
    set: (s, v) => ({ ...s, [key]: v }),
    disabled: () => busy || !source,
  };
}
const positive = () => limit;
const negative = () => -limit;
const controls = renderControls<Plane, Unit>(
  text('controls'),
  [
    range('x', 'X', negative, positive),
    range('y', 'Y', negative, positive),
    range('z', 'Z', negative, positive),
    range('turn', 'Turn', -180, 180, 1, 'degrees'),
    range('tilt', 'Tilt', -90, 90, 1, 'degrees'),
    range('width', 'Width', 0.1, () => limit * 2),
    range('height', 'Height', 0.1, () => limit * 2),
    range('gap', 'Cut gap', 0.05, 5, 0.05),
  ],
  { read: () => plane, change: edit, idPrefix: 'plane', t: (k: KitKey | Unit, params) => format(words[k], params, 'en') },
);
const editor = setupJointControls(
  () => joint,
  (next) => {
    if (busy || (!split && selected < 0)) return;
    if (split && joint.swap !== next.swap) view?.draw(split, next.swap);
    if (selected >= 0) {
      view?.isolate(false);
      if (focused) view?.focus();
    }
    joint = next;
    built = undefined;
    isolated = false;
    focused = false;
    dirty = true;
    note(selected < 0 ? 'Preview the new joint before exporting.' : 'Showing the previous assembly. Preview changes or discard edits.');
    sync();
  },
  (angle, direction) => {
    if (built && selected >= 0) {
      angles[selected] = { angle, direction };
      view?.move(pose(pivotFrame(plane, joint, built.reverse), angle, direction), selected);
    }
  },
);
function selectPart(index: number) {
  stopPlayback();
  const step = edits.state[index];
  const info = assembly?.joints?.[index];
  if (!step || !info) return;
  selected = index;
  plane = step.plane;
  joint = step.joint;
  built = info;
  dirty = false;
  isolated = false;
  if (focused) view?.focus();
  focused = false;
  view?.select(index);
  view?.isolate(false);
  active.value = String(index);
  const stored = angles[index];
  editor.rest(stored?.angle, stored?.direction);
  note(
    'Joint ' +
      (index + 1) +
      ' · Rest gap ≥ ' +
      (Math.floor(info.clearance * 1000) / 1000).toFixed(3) +
      ' mm. Sampled poses clear. Export uses the rest pose.',
  );
  sync();
}
function showAssembly(index: number) {
  if (!assembly || !source) return;
  split = undefined;
  dirty = false;
  isolated = false;
  focused = false;
  angles = [];
  view?.draw(assembly);
  active.replaceChildren(
    ...edits.state.map(
      ({ joint: j }, i) => new Option(i + 1 + ' · ' + (j.type === 'ball' ? 'Ball' : 'Hinge') + ' · X ' + rounded(j.x) + ' mm', String(i)),
    ),
  );
  if (edits.state.length) selectPart(Math.min(Math.max(0, index), edits.state.length - 1));
  else {
    selected = -1;
    plane = defaults(source.model);
    built = undefined;
    el('cutDetails', HTMLDetailsElement).open = true;
    note('Place the cut plane on the model.');
    sync();
  }
}
function sync() {
  const editing = selected >= 0;
  text('assembly').hidden = !editing;
  text('assembly').inert = busy || dirty;
  text('cutCard').hidden = editing;
  text('history').hidden = !edits.canUndo && !edits.canRedo && !edits.state.length;
  button('undo').disabled = busy || !edits.canUndo;
  button('redo').disabled = busy || !edits.canRedo;
  button('back').hidden = !edits.state.length || (editing && !dirty);
  button('back').disabled = busy;
  button('play').disabled = !view || busy || dirty;
  button('mirror').disabled = busy || dirty || !built;
  button('restAll').hidden = edits.state.length < 2;
  button('reset').textContent = editing ? 'Reset assembly' : 'Reset cut';

  button('save').disabled = busy || dirty || !editing;
  button('load').disabled = busy;
  button('focus').textContent = focused ? 'Full view' : 'Focus joint';
  button('build').hidden = !!built;
  text('joint').hidden = !split && !editing;
  text('joint').inert = busy;
  text('playback').hidden = !built;
  button('build').disabled = busy || !!built;
  button('cut').hidden = !!split || editing;
  button('export').textContent = editing ? 'Download assembly · STL' : 'Download test cut · STL';
  button('isolate').textContent = isolated ? 'Show all parts' : 'Isolate moving part';
  editor.sync();
  for (const id of ['open', 'sample', 'preset']) button(id).disabled = busy;
  button('cut').disabled = busy || !source || !!split;
  button('reset').disabled = busy || !source;
  button('export').disabled = busy || dirty || (!editing && (!split || edits.state.length > 0)) || !!built?.blocked.length;
  button('limb').hidden = !built?.fit;
  button('limb').disabled = button('export').disabled;
  text('fit').hidden = !built?.fit;
  if (built?.fit) {
    const { outside, engagement } = built.fit;
    text('fit').classList.toggle('warning', outside > 0.01);
    text('fit').textContent =
      'Stem core overlap ' +
      Math.round(engagement * 100) +
      '%. ' +
      (outside > 0.01
        ? 'Socket adds ' + outside.toFixed(1) + ' mm³ outside the model. Try a larger scale or a thicker attachment.'
        : 'Socket fits inside the original contour.');
  }
  text('sizing').hidden = !source?.file;
  for (const factor of [1, 2]) button('scale' + factor).disabled = busy || source?.scale === factor;
  text('sixExample').hidden = button('preset').hidden || editing || !!edits.state.length;
  button('six').disabled = busy;
  if (built?.fit?.relief) text('fit').textContent += ' Swing relief removes an extra ' + built.fit.relief.toFixed(2) + ' mm³.';
  button('cancel').hidden = !busy;
  controls.sync(plane);
  view?.position(plane, !!source && !split && !editing);
}
function note(message: string, warn = false) {
  text('result').textContent = message;
  text('result').classList.toggle('warning', warn);
}
function edit(next: Plane) {
  if (busy || !source) return;
  if (split) view?.draw(assembly ?? source.model);
  dirty = false;
  focused = false;
  el('cutDetails', HTMLDetailsElement).open = true;
  split = undefined;
  built = undefined;
  isolated = false;
  plane = next;
  note('The orange box marks material to remove.');
  sync();
}
function defaults(model: Preview): Plane {
  const { min, max } = model.bounds;
  const centre = (i: number) => rounded((min[i]! + max[i]!) / 2);
  return { ...initial, x: centre(0), y: centre(1), z: centre(2) };
}
const labels = {
  assembly: 'Checking assembly and joint travel',
  save: 'Packing project',
  coupon: 'Building fit sample',
  limb: 'Preparing moving part and socket',
  open: 'Reading solid',
  cut: 'Checking separation',
  export: 'Validating full resolution STL',
};
async function run(
  kind: Job['kind'],
  file: File | null = source?.file ?? null,
  update?: { steps: Mount[]; index: number; travel?: boolean },
  scale = kind === 'open' ? 1 : (source?.scale ?? 1),
) {
  if (busy) return false;
  stopPlayback();
  const id = kind === 'open' ? ++nextId : source?.id;
  if (id === undefined) return false;
  const current = ++revision;

  busy = true;
  sync();
  const design = kind === 'coupon' || kind === 'limb' || (kind === 'export' && built) ? joint : undefined;
  const label = labels[kind];
  text('status').textContent = label;
  try {
    const done = await progress.track(
      (onProgress) =>
        client.run(
          {
            kind,
            file,
            id,
            plane,
            joint: design,
            scale,
            mounts: update?.steps ?? (kind === 'open' ? [] : edits.state),
            selected: Math.max(0, selected),
          },
          onProgress,
        ),
      { label, delayMs: 0 },
    );
    if (current !== revision || !done) return false;
    const data = done.result;
    if (data instanceof ArrayBuffer) {
      if (kind === 'save') {
        download(projectFileName(file?.name.replace(/\.stl$/i, '') ?? 'example', 'demiurge'), data);
      } else
        download(
          kind === 'coupon'
            ? (joint.type === 'ball' && joint.recessed ? 'fit-recessed-' : 'fit-') + joint.type + '-' + joint.gap.toFixed(2) + 'mm.stl'
            : stlFileName(
                (file?.name.replace(/\.stl$/i, '') ?? 'link') +
                  (scale === 2 ? '-2x' : '') +
                  (kind === 'limb' ? '-limb-' + (selected + 1) : edits.state.length > 1 ? '-assembly-' + edits.state.length : '') +
                  (design?.type === 'ball' && design.recessed ? '-recessed' : '') +
                  (design ? '-' + design.type : '-cut'),
                'cut',
              ),
          data,
          'model/stl',
        );
    } else if (update && kind !== 'open') {
      if (!update.travel) edits.commit(update.steps);
      assembly = data;
      showAssembly(update.index);
    } else {
      isolated = false;
      focused = false;
      dirty = false;
      built = data.joint;
      el('cutDetails', HTMLDetailsElement).open = kind === 'open';
      if (kind === 'open') {
        split = undefined;
        source = { id, file, model: data, scale };
        edits.reset([]);
        assembly = data;
        selected = -1;
        angles = [];
        const { min, max } = data.bounds;
        limit = Math.ceil(Math.max(25, ...min.map(Math.abs), ...max.map(Math.abs)) * 1.25);
        plane = defaults(data);
        text('name').textContent = file?.name ?? 'Example link';
        text('info').textContent = max.map((n, i) => rounded(n - min[i]!)).join(' × ') + ' mm';
        const count = data.parts[0]!.indices.length / 3;
        text('detail').textContent =
          data.triangles.toLocaleString('en') + ' triangles' + (count !== data.triangles ? ' · Simplified view' : '');
        button('preset').hidden = file?.name.toLowerCase() !== 'scarab2.stl' || data.triangles !== 2180630;
        note('STL units are interpreted as millimetres.');
      } else {
        split = data;
        joint = { ...joint, x: plane.x, y: plane.y, z: plane.z, swap: false };
        note('Cut separated a part. Removed ' + data.removed.toFixed(2) + ' mm³. Preview the joint to attach it.');
      }
      if (data.restored && update) {
        edits.reset(update.steps);
        assembly = data.restored;
        showAssembly(update.index);
      } else {
        view?.draw(data);
        editor.rest();
      }
    }
    text('status').textContent = view ? label + ' · ' + Math.round(done.ms) + ' ms' : '3D view requires WebGL 2';
    return true;
  } catch (error) {
    if (current !== revision) return false;
    note(error instanceof Error ? error.message : 'Could not process the model.', true);
    text('status').textContent = 'Operation failed';
    return false;
  } finally {
    if (current === revision) {
      busy = false;
      sync();
      if (kind === 'assembly' && selected >= 0 && built && !text('result').classList.contains('warning'))
        text('assembly').scrollIntoView({ block: 'start' });
      else if (kind === 'cut' || kind === 'assembly') text('actions').scrollIntoView({ block: 'nearest' });
    }
  }
}
button('focus').addEventListener('click', () => {
  focused = !focused;
  const pivot = built?.pivot;
  view?.focus(focused && pivot ? { x: pivot[0], y: pivot[1], z: pivot[2] } : undefined);
  sync();
});
button('open').addEventListener('click', async () => {
  const file = await pickFile('.stl');
  if (file) await run('open', file);
});
button('save').addEventListener('click', () => run('save'));
button('load').addEventListener('click', async () => {
  const project = await pickFile('.demiurge');
  if (!project) return;
  try {
    const { file, scale, mounts } = await unpack(project);
    await run('open', file, { steps: mounts, index: 0 }, scale);
  } catch (error) {
    note(error instanceof Error ? error.message : 'Could not read project.', true);
  }
});
button('sample').addEventListener('click', () => run('open', null));
button('cut').addEventListener('click', () => run('cut'));
button('export').addEventListener('click', () => run('export'));
button('reset').addEventListener('click', () => {
  if (selected >= 0) void apply([], 0);
  else if (source) edit(defaults(source.model));
});
button('six').addEventListener('click', () => apply(scarabMounts(source?.scale ?? 1), 0));
button('preset').addEventListener('click', () => {
  joint = { ...joint, type: 'ball', recessed: true, relief: false };
  edit(scarabPlane(source?.scale ?? 1));
});
for (const factor of [1, 2]) button('scale' + factor).addEventListener('click', () => run('open', source?.file, undefined, factor));
button('limb').addEventListener('click', () => run('limb'));
button('coupon').addEventListener('click', () => run('coupon'));
function apply(steps: Mount[], index: number, travel = false) {
  return run('assembly', source?.file, { steps, index, travel });
}
button('build').addEventListener('click', () => {
  const next = edits.state.slice();
  const index = selected < 0 ? next.length : selected;
  next[index] = { joint, plane };
  void apply(next, index);
});
button('mirror').addEventListener('click', () => {
  const step = edits.state[selected];
  if (step) void apply([...edits.state, mirror(step)], edits.state.length);
});
button('remove').addEventListener('click', () =>
  apply(
    edits.state.filter((_, i) => i !== selected),
    selected,
  ),
);
button('play').addEventListener('click', () => {
  if (stopSweep) {
    stopPlayback();
    return;
  }
  if (!view || !assembly?.joints || busy || dirty) return;
  if (focused) view.focus();
  focused = false;
  isolated = false;
  view.isolate(false);
  sync();
  stopSweep = play(edits.state, assembly.joints, angles, (matrix, index) => view.move(matrix, index));
  button('play').textContent = 'Stop motion';
  text('joint').inert = true;
});
button('add').addEventListener('click', () => {
  stopPlayback();
  if (!assembly) return;
  const next = mirror({ plane, joint });
  selected = -1;
  view?.draw(assembly);
  edit(next.plane);
  note('Place the next cut on the fixed body. The plane starts at the mirrored position.');
});
button('back').addEventListener('click', () => showAssembly(selected));
active.addEventListener('change', () => selectPart(Number(active.value)));
button('restAll').addEventListener('click', () => {
  stopPlayback();
  angles = [];
  if (assembly) {
    view?.draw(assembly);
    focused = false;
    selectPart(selected);
  }
});
for (const action of ['undo', 'redo'] as const)
  button(action).addEventListener('click', async () => {
    const steps = edits[action]();
    if (steps && !(await apply(steps, steps.length - 1, true))) {
      if (action === 'undo') edits.redo();
      else edits.undo();
      sync();
    }
  });
button('rest').addEventListener('click', () => editor.rest());
button('isolate').addEventListener('click', () => {
  isolated = !isolated;
  view?.isolate(isolated, selected);
  sync();
});
button('cancel').addEventListener('click', () => {
  revision++;
  client.dispose();
  busy = false;
  text('status').textContent = 'Cancelled';
  sync();
});
void run('open', null);
if (import.meta.env.PROD) registerServiceWorker(navigator, window, document);
