import { setupJointSection } from './joint-section';
import { defaultClearance, linkedJoint, withClearance, type Design } from './clearance';
import { setupClearance } from './clearance-controls';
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
import { slidePlane } from './geo/plane';
import { History } from 'maker-kit/core/history';
import { mirror, type Mount, type Joint, type Job, type ModelResult, type Plane, type Preview } from './worker/protocol';
import { assemblyView } from './view';
import { brushControls } from './brush-controls';
import { registerServiceWorker } from './pwa';

const client = new WorkerClient<Job, ModelResult>(
  moduleWorker(() => new Worker(new URL('./worker/model.worker.ts', import.meta.url), { type: 'module' })),
  { lane: () => 'model', kept: (j) => j.kind === 'export' },
);
const button = (id: string) => el(id, HTMLButtonElement);
const text = (id: string) => el(id, HTMLElement);
const progress = createProgress<string>(text('progress'), { t: (k) => k });
const initial: Plane = { x: 0, y: 0, z: 0, width: 22, height: 15, gap: 0.3, turn: 0, tilt: 0 };
let plane = initial;
let source: { id: number; file: File | null; model: Preview; scale: number } | undefined;
const edits = new History<Design>({ clearance: defaultClearance, mounts: [] });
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
const defaultJoint: Joint = { type: 'ball', recessed: true, x: 0, y: 0, z: 0, roll: 0, gap: defaultClearance, range: 8, swap: false };
let joint = defaultJoint;
let marking: false | 'manual' | 'smart' = false;
const suggestions = new History<{ plane: Plane; joint: Joint; placed: boolean } | null>(null);
let handles = true;
let placed = false;
let recut: { index: number; model: Preview } | undefined;
let isolated = false;
let focused = false;
let dirty = false;
let limit = 100;
const rounded = (v: number) => Math.round(v * 10) / 10;
function brushWarning(message: string) {
  note(message, true);
  text('brushError').textContent = message;
  text('brushError').hidden = false;
}
const brush = brushControls(
  sync,
  async (strokes) => {
    if (busy || selected >= 0) return false;
    const next = { ...plane };
    if (strokes.length) next.strokes = strokes;
    else delete next.strokes;
    if (split) return run('cut', source?.file, undefined, source?.scale, next);
    edit(next);
    return true;
  },
  brushWarning,
);
const view = assemblyView(
  el('canvas', HTMLCanvasElement),
  (point, index) => {
    if (selected >= 0) {
      if (!busy && !dirty && index >= 0) selectPart(index);
      return;
    }
    if (busy || !source || split) return;
    if (index >= 0) {
      note('Choose a surface on the fixed body. Existing moving parts cannot be cut.', true);
      return;
    }
    if (marking === 'smart') {
      marking = false;
      void run('smart', source.file, undefined, source.scale, { ...plane, mark: point.toArray() });
    } else if (marking) {
      marking = false;
      joint = { ...joint, swap: false };
      edit({ ...plane, mark: point.toArray() });
      note('Moving point marked. Test the cut to check the selected side.');
    } else edit({ ...plane, x: rounded(point.x), y: rounded(point.y), z: rounded(point.z) });
  },
  (mode, radius, points) => {
    if (split && !busy) brush.paint(joint.swap, mode, radius, points);
  },
  brushWarning,
  edit,
);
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
  key: Exclude<keyof Plane, 'mark' | 'strokes'>,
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
    get: (s) => s[key] ?? 0,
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
    range('turn', 'Turn Z', -180, 180, 0.1, 'degrees'),
    range('tilt', 'Tilt Y', -90, 90, 0.1, 'degrees'),
    range('spin', 'Spin X', -180, 180, 0.1, 'degrees'),
    range('width', 'Width', 0.1, () => limit * 2),
    range('height', 'Height', 0.1, () => limit * 2),
    range('gap', 'Cut gap', 0.05, 5, 0.05),
  ],
  { read: () => plane, change: edit, idPrefix: 'plane', t: (k: KitKey | Unit, params) => format(words[k], params, 'en') },
);
const inspection = setupJointSection(() => {
  if (selected >= 0 && built && !dirty) void run('section');
});
const syncClearance = setupClearance(
  () => edits.state,
  () => joint.gap,
  (clearance) => {
    const next = withClearance(edits.state, clearance);
    if (next.mounts.length) void run('assembly', source?.file, { ...next, index: selected });
    else {
      edits.commit(next);
      syncFirstDraft();
    }
  },
);
// A clearance change before the first joint needs no geometry rebuild. Keep the current cut and strokes.
function syncFirstDraft() {
  if (!joint.customGap) joint = linkedJoint(joint, edits.state.clearance);
  sync();
}
const editor = setupJointControls(
  () => joint,
  () => plane,
  () => edits.state.clearance,
  (next) => changeJoint(next),
  (angle, direction) => {
    if (built && selected >= 0) {
      angles[selected] = { angle, direction };
      view?.move(pose(pivotFrame(plane, joint, built.reverse), angle, direction), selected);
    }
  },
);
function changeJoint(next: Joint, align = false) {
  if (busy || (!split && selected < 0)) return;
  if (align) placed = false;
  else {
    if (next.x !== joint.x || next.y !== joint.y || next.z !== joint.z) placed = true;
    if (next.roll !== joint.roll && !next.axis) next = { ...next, axis: { turn: plane.turn, tilt: plane.tilt } };
  }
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
}
function alignedJoint(j: Joint): Joint {
  const next = { ...j, x: plane.x, y: plane.y, z: plane.z, roll: 0 };
  delete next.axis;
  return next;
}
function startCut(next: Plane, settings = defaultJoint) {
  if (view?.cutFocused) view.focusCut();
  suggestions.reset(null);
  brush.reset();
  marking = false;
  placed = false;
  plane = next;
  joint = alignedJoint({ ...linkedJoint(settings, edits.state.clearance), swap: false });
}
function editMount(index: number, model: Preview) {
  const step = edits.state.mounts[index]!;
  suggestions.reset(null);
  brush.reset(step.plane.strokes);
  recut = { index, model };
  selected = -1;
  placed = true;
  joint = { ...step.joint, axis: step.joint.axis ?? { turn: step.plane.turn, tilt: step.plane.tilt } };
  plane = step.plane;
  built = undefined;
  focused = isolated = false;
  el('cutDetails', HTMLDetailsElement).open = true;
  view?.draw(model);
  note('Editing joint ' + (index + 1) + '. Test the cut and preview to recheck the entire assembly.');
  sync();
  text('cutCard').scrollIntoView({ block: 'start' });
}
function selectPart(index: number) {
  stopPlayback();
  const step = edits.state.mounts[index];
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
  recut = undefined;
  marking = false;
  split = undefined;
  dirty = false;
  isolated = false;
  focused = false;
  angles = [];
  view?.draw(assembly);
  active.replaceChildren(
    ...edits.state.mounts.map(
      ({ joint: j }, i) => new Option(i + 1 + ' · ' + (j.type === 'ball' ? 'Ball' : 'Hinge') + ' · X ' + rounded(j.x) + ' mm', String(i)),
    ),
  );
  if (edits.state.mounts.length) selectPart(Math.min(Math.max(0, index), edits.state.mounts.length - 1));
  else {
    selected = -1;
    startCut(defaults(source.model));
    built = undefined;
    el('cutDetails', HTMLDetailsElement).open = true;
    note('Place the cut plane on the model.');
    sync();
  }
}
function sync() {
  const editing = selected >= 0;
  inspection.sync(built);
  syncClearance(busy || !source, edits.state.mounts.length > 0 && (!editing || dirty));
  text('assembly').hidden = !editing;
  text('assembly').inert = busy || dirty;
  text('cutCard').hidden = editing;
  text('sideTitle').textContent = recut ? 'Joint ' + (recut.index + 1) + ' · Moving part' : 'Moving part';
  button('smart').hidden = !!split;
  button('smart').disabled = busy || !source || !view || marking === 'manual';
  button('smart').setAttribute('aria-pressed', String(marking === 'smart'));
  button('smart').textContent = marking === 'smart' ? 'Cancel Smart select' : 'Smart select';
  button('restorePlane').hidden = !suggestions.canUndo;
  button('restorePlane').disabled = busy || !!marking;
  button('mark').disabled = busy || !source || !view || marking === 'smart';
  button('mark').setAttribute('aria-pressed', String(marking === 'manual'));
  button('mark').textContent = marking === 'manual' ? 'Cancel marking' : plane.mark ? 'Move mark' : 'Mark moving part';
  button('clearMark').hidden = !plane.mark;
  button('clearMark').disabled = busy || !!marking;
  const { mode, radius } = brush.sync(!editing && !!view, !!split, busy);
  view?.brush(mode, radius);
  text('canvas').classList.toggle('marking', !!marking || mode !== 'orbit');
  text('cutHint').hidden = !!marking || !!split;
  text('markHint').textContent =
    marking === 'smart'
      ? 'Click the moving limb near its attachment to find a narrowing.'
      : marking
        ? 'Click the part that should move, away from the orange box.'
        : plane.mark
          ? 'Moving point · ' + plane.mark.map(rounded).join(', ') + ' mm'
          : joint.swap
            ? 'Swap parts is on. The larger part moves.'
            : 'Without a mark, the smaller part moves by default.';
  text('history').hidden = !edits.canUndo && !edits.canRedo && !edits.state.mounts.length;
  button('undo').disabled = busy || !edits.canUndo;
  button('redo').disabled = busy || !edits.canRedo;
  button('back').hidden = !edits.state.mounts.length || (editing && !dirty);
  button('back').disabled = busy;
  button('play').disabled = !view || busy || dirty;
  button('mirror').disabled = busy || dirty || !built;
  button('restAll').hidden = edits.state.mounts.length < 2;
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
  button('cut').disabled = busy || !source || !!split || !!marking;
  button('reset').disabled = busy || !source;
  button('export').disabled = busy || dirty || (!editing && (!split || edits.state.mounts.length > 0)) || !!built?.blocked.length;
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
  text('sixExample').hidden = button('preset').hidden || editing || !!edits.state.mounts.length;
  button('six').disabled = busy;
  if (built?.fit?.relief) text('fit').textContent += ' Swing relief removes an extra ' + built.fit.relief.toFixed(2) + ' mm³.';
  button('cancel').hidden = !busy;
  controls.sync(plane);
  text('planeTools').hidden = !!marking || !!split;
  button('handles').setAttribute('aria-pressed', String(handles));
  button('focusCut').textContent = view?.cutFocused ? 'Full view' : 'Focus cut';
  button('focusCut').disabled = busy || !source || !view;
  for (const id of ['slideBack', 'slideForward', 'handles']) button(id).disabled = busy || !source;
  view?.position(plane, !!source && !split && !editing, !editing, handles && !busy && !marking, limit);
}
function note(message: string, warn = false) {
  text('smartHint').hidden = true;
  text('brushError').hidden = true;
  text('result').textContent = message;
  text('result').classList.toggle('warning', warn);
}
function setDraft(next: Plane) {
  if (split && source) view?.draw(recut?.model ?? assembly ?? source.model);
  dirty = false;
  focused = false;
  el('cutDetails', HTMLDetailsElement).open = true;
  split = undefined;
  built = undefined;
  isolated = false;
  plane = next;
  if (!placed) joint = { ...joint, x: plane.x, y: plane.y, z: plane.z };
}
function edit(next: Plane) {
  if (busy || !source) return;
  setDraft(next);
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
  section: 'Inspecting joint at rest',
  save: 'Packing project',
  coupon: 'Building fit sample',
  limb: 'Preparing moving part and socket',
  open: 'Reading solid',
  cut: 'Checking separation',
  smart: 'Searching for a narrowing',
  export: 'Validating full resolution STL',
};
async function run(
  kind: Job['kind'],
  file: File | null = source?.file ?? null,
  update?: Design & { index: number; travel?: boolean; prepareCut?: boolean },
  scale = kind === 'open' ? 1 : (source?.scale ?? 1),
  proposal?: Plane,
) {
  if (busy) return false;
  stopPlayback();
  const id = kind === 'open' ? ++nextId : source?.id;
  if (id === undefined) return false;
  const current = ++revision;

  busy = true;
  sync();
  const design = kind === 'coupon' || kind === 'limb' || (kind === 'export' && built) ? joint : undefined;
  const cutting = kind === 'cut' || kind === 'smart';
  const clearance = update?.clearance ?? (kind === 'open' ? defaultClearance : edits.state.clearance);
  const mounts =
    update?.mounts ?? (kind === 'open' ? [] : cutting && recut ? edits.state.mounts.slice(0, recut.index) : edits.state.mounts);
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
            plane: proposal ?? plane,
            joint: design,
            scale,
            mounts,
            clearance,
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
                  (kind === 'limb'
                    ? '-limb-' + (selected + 1)
                    : edits.state.mounts.length > 1
                      ? '-assembly-' + edits.state.mounts.length
                      : '') +
                  (design?.type === 'ball' && design.recessed ? '-recessed' : '') +
                  (design ? '-' + design.type : '-cut'),
                'cut',
              ),
          data,
          'model/stl',
        );
    } else if ('along' in data) {
      inspection.show(data, selected, joint.type === 'ball' ? 'stem' : 'pin', joint.gap);
    } else if ('width' in data) {
      suggestions.commit({ plane, joint, placed });
      joint = { ...joint, swap: false };
      setDraft(data);
      if (view?.cutFocused) view.focusCut(plane);
      smartNote('Inspect the suggested plane. Adjust it if needed, then choose Test cut.');
    } else if (update?.prepareCut) {
      editMount(update.index, data);
    } else if (update && kind !== 'open') {
      if (!update.travel) edits.commit({ clearance, mounts });
      assembly = data;
      showAssembly(update.index);
    } else {
      isolated = false;
      focused = false;
      if (!proposal) dirty = false;
      built = data.joint;
      el('cutDetails', HTMLDetailsElement).open = kind === 'open';
      if (kind === 'open') {
        split = undefined;
        source = { id, file, model: data, scale };
        edits.reset({ clearance, mounts });
        assembly = data;
        selected = -1;
        angles = [];
        const { min, max } = data.bounds;
        limit = Math.ceil(Math.max(25, ...min.map(Math.abs), ...max.map(Math.abs)) * 1.25);
        recut = undefined;
        startCut(defaults(data));
        text('name').textContent = file?.name ?? 'Example link';
        text('info').textContent = max.map((n, i) => rounded(n - min[i]!)).join(' × ') + ' mm';
        const count = data.parts[0]!.indices.length / 3;
        text('detail').textContent =
          data.triangles.toLocaleString('en') + ' triangles' + (count !== data.triangles ? ' · Simplified view' : '');
        button('preset').hidden = file?.name.toLowerCase() !== 'scarab2.stl' || data.triangles !== 2180630;
        note('STL units are interpreted as millimetres.');
      } else {
        if (proposal) plane = proposal;
        split = data;
        note('Cut separated a part. Removed ' + data.removed.toFixed(2) + ' mm³. Preview the joint to attach it.');
      }
      if (data.restored && update) {
        assembly = data.restored;
        showAssembly(update.index);
      } else {
        view?.draw(data, !!split && joint.swap);
        editor.rest();
      }
    }
    text('status').textContent = view ? label + ' · ' + Math.round(done.ms) + ' ms' : '3D view requires WebGL 2';
    return true;
  } catch (error) {
    if (current !== revision) return false;
    const message = error instanceof Error ? error.message : 'Could not process the model.';
    if (kind === 'smart') smartNote(message, true);
    else if (proposal) brushWarning(message);
    else if (kind === 'assembly' && clearance !== edits.state.clearance)
      note(message + ' Demiurge kept the previous assembly and its ' + edits.state.clearance.toFixed(2) + ' mm default.', true);
    else note(message, true);
    text('status').textContent = 'Operation failed';
    return false;
  } finally {
    if (current === revision) {
      busy = false;
      sync();
      if (kind === 'assembly' && selected >= 0 && built && !text('result').classList.contains('warning'))
        text('assembly').scrollIntoView({ block: 'start' });
      else if (kind === 'cut' && split && view) text('brush').scrollIntoView({ block: 'nearest' });
      else if (kind === 'cut' || (kind === 'assembly' && !update?.prepareCut)) text('actions').scrollIntoView({ block: 'nearest' });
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
    const { file, scale, mounts, clearance } = await unpack(project);
    await run('open', file, { clearance, mounts, index: 0 }, scale);
  } catch (error) {
    note(error instanceof Error ? error.message : 'Could not read project.', true);
  }
});
button('sample').addEventListener('click', () => run('open', null));
button('handles').addEventListener('click', () => {
  handles = !handles;
  sync();
});
button('focusCut').addEventListener('click', () => {
  view?.focusCut(view.cutFocused ? undefined : plane);
  sync();
});
button('slideBack').addEventListener('click', () => edit(slidePlane(plane, -1, limit)));
button('slideForward').addEventListener('click', () => edit(slidePlane(plane, 1, limit)));
function smartNote(message: string, warn = false) {
  note(warn ? 'Smart select kept the current draft.' : 'Check that the orange frame clears nearby parts.', warn);
  const hint = text('smartHint');
  hint.textContent = message;
  hint.classList.toggle('warning', warn);
  hint.hidden = false;
}
button('smart').addEventListener('click', () => {
  text('smartHint').hidden = true;
  if (plane.mark) void run('smart');
  else {
    marking = marking ? false : 'smart';
    note(marking ? 'Pick a point on the fixed body.' : 'Smart select cancelled.');
    sync();
  }
});
button('restorePlane').addEventListener('click', () => {
  const previous = suggestions.state;
  if (!previous || busy) return;
  suggestions.undo();
  joint = previous.joint.customGap ? previous.joint : linkedJoint(previous.joint, edits.state.clearance);
  placed = previous.placed;
  if (plane.strokes !== previous.plane.strokes) brush.reset(previous.plane.strokes);
  edit(previous.plane);
  if (view?.cutFocused) view.focusCut(plane);
  note('Previous cut restored.');
});
button('mark').addEventListener('click', () => {
  marking = marking ? false : 'manual';
  if (split) edit(plane);
  sync();
});
button('clearMark').addEventListener('click', () => {
  marking = false;
  const next = { ...plane };
  delete next.mark;
  edit(next);
});
button('align').addEventListener('click', () => changeJoint(alignedJoint(joint), true));
button('cut').addEventListener('click', () => run('cut'));
button('export').addEventListener('click', () => run('export'));
button('reset').addEventListener('click', () => {
  if (selected >= 0) void apply([], 0);
  else if (source) {
    startCut(defaults(recut?.model ?? source.model));
    edit(plane);
  }
});
button('six').addEventListener('click', () => apply(scarabMounts(source?.scale ?? 1, edits.state.clearance), 0));
button('preset').addEventListener('click', () => {
  startCut(scarabPlane(source?.scale ?? 1));
  edit(plane);
});
for (const factor of [1, 2])
  button('scale' + factor).addEventListener('click', () =>
    run('open', source?.file, { clearance: edits.state.clearance, mounts: [], index: 0 }, factor),
  );
button('limb').addEventListener('click', () => run('limb'));
button('coupon').addEventListener('click', () => run('coupon'));
function apply(mounts: Mount[], index: number) {
  return run('assembly', source?.file, { clearance: edits.state.clearance, mounts, index });
}
button('build').addEventListener('click', () => {
  const next = edits.state.mounts.slice();
  const index = recut?.index ?? (selected < 0 ? next.length : selected);
  next[index] = { joint, plane };
  void apply(next, index);
});
button('mirror').addEventListener('click', () => {
  const step = edits.state.mounts[selected];
  if (step) void apply([...edits.state.mounts, mirror(step)], edits.state.mounts.length);
});
button('remove').addEventListener('click', () =>
  apply(
    edits.state.mounts.filter((_, i) => i !== selected),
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
  stopSweep = play(edits.state.mounts, assembly.joints, angles, (matrix, index) => view.move(matrix, index));
  button('play').textContent = 'Stop motion';
  text('joint').inert = true;
});
button('add').addEventListener('click', () => {
  stopPlayback();
  if (!assembly) return;
  const next = mirror({ plane, joint });
  delete next.plane.mark;
  delete next.plane.strokes;
  selected = -1;
  view?.draw(assembly);
  startCut(next.plane, joint);
  edit(plane);
  note('Place the next cut on the fixed body. The plane starts at the mirrored position.');
});
button('recut').addEventListener('click', () => {
  stopPlayback();
  if (!source || selected < 0) return;
  if (selected === 0) editMount(selected, source.model);
  else
    void run('assembly', source.file, {
      clearance: edits.state.clearance,
      mounts: edits.state.mounts.slice(0, selected),
      index: selected,
      prepareCut: true,
    });
});
button('back').addEventListener('click', () => showAssembly(recut?.index ?? selected));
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
    const empty = !edits.state.mounts.length;
    const design = edits[action]();
    if (!design) return;
    if (empty && !design.mounts.length) return syncFirstDraft();
    if (!(await run('assembly', source?.file, { ...design, index: design.mounts.length - 1, travel: true }))) {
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
