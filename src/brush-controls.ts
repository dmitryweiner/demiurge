import { History } from 'maker-kit/core/history';
import { el } from 'maker-kit/ui/dom';
import { format } from 'maker-kit/core/format';
import { kitEn } from 'maker-kit/i18n/index';
import { renderControls } from 'maker-kit/ui/controls';
import type { BrushMode } from './brush-gesture';
import { brushLimits, type Mark, type Stroke } from './worker/protocol';

const button = (id: string) => el(id, HTMLButtonElement);
const words = { ...kitEn, mm: 'mm' };
const modes = [
  ['orbit', 'orbit'],
  ['addPatch', 'add'],
  ['removePatch', 'remove'],
] as const;

export function brushControls(refresh: () => void, preview: (strokes: Stroke[]) => Promise<boolean>, warn: (message: string) => void) {
  const history = new History<Stroke[]>([]);
  let mode: BrushMode = 'orbit';
  let size = { radius: 2 };
  const controls = renderControls<typeof size, 'mm'>(
    el('brushSize', HTMLElement),
    [
      {
        kind: 'range',
        key: 'radius',
        label: { text: 'Radius' },
        min: brushLimits.min,
        max: brushLimits.max,
        step: 0.1,
        unit: 'mm',
        get: (s) => s.radius,
        set: (_, radius) => ({ radius }),
      },
    ],
    {
      read: () => size,
      change: (s) => {
        size = s;
        refresh();
      },
      idPrefix: 'brush',
      t: (key, params) => format(words[key], params, 'en'),
    },
  );
  for (const [id, value] of modes)
    button(id).addEventListener('click', () => {
      mode = value;
      refresh();
    });
  async function change(next: Stroke[]) {
    if (await preview(next)) history.commit(next);
    refresh();
  }
  button('clearStrokes').addEventListener('click', () => change([]));
  for (const action of ['undo', 'redo'] as const) {
    button(action + 'Stroke').addEventListener('click', async () => {
      const next = history[action]();
      if (next && !(await preview(next))) {
        if (action === 'undo') history.redo();
        else history.undo();
      }
      refresh();
    });
  }
  return {
    reset(strokes: Stroke[] = []) {
      mode = 'orbit';
      history.reset([]);
      for (const stroke of strokes) history.commit([...history.state, stroke]);
    },
    paint(swap: boolean, tool: Exclude<BrushMode, 'orbit'>, radius: number, points: Mark[]) {
      if (history.state.length >= brushLimits.strokes) {
        warn('This cut has reached the stroke limit. Undo or clear strokes to continue.');
        return;
      }
      const grow = (tool === 'add') !== swap ? 1 : 0;
      void change([...history.state, { grow, radius, points }]);
    },
    sync(visible: boolean, split: boolean, busy: boolean) {
      if (!split) mode = 'orbit';
      const count = history.state.length;
      const panel = el('brush', HTMLElement);
      panel.hidden = !visible || (!split && !count && !history.canRedo);
      panel.inert = busy;
      el('strokeCount', HTMLElement).textContent = '· ' + count + (count === 1 ? ' stroke' : ' strokes');
      el('brushModes', HTMLElement).hidden = !split;
      el('brushSize', HTMLElement).hidden = mode === 'orbit';
      for (const [id, value] of modes) button(id).setAttribute('aria-pressed', String(mode === value));
      button('undoStroke').disabled = !history.canUndo;
      button('redoStroke').disabled = !history.canRedo;
      button('clearStrokes').disabled = !count;
      el('brushHint', HTMLElement).textContent = !split
        ? 'Test the cut to replay strokes on the new boundary.'
        : mode === 'orbit'
          ? 'Orange traces the cut. Add or remove material along the blue edge.'
          : 'Drag across the edge to ' + (mode === 'add' ? 'extend' : 'trim') + ' the blue part. Release to check the cut.';
      controls.sync(size);
      return { mode: busy ? ('orbit' as const) : mode, radius: size.radius };
    },
  };
}
