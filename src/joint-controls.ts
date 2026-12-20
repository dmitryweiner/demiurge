import { clearanceLimits, linkedJoint } from './clearance';
import { format } from 'maker-kit/core/format';
import { kitEn } from 'maker-kit/i18n/index';
import { renderControls, type RangeControl } from 'maker-kit/ui/controls';
import { el } from 'maker-kit/ui/dom';
import type { Joint, Plane } from './worker/protocol';

const words = { ...kitEn, mm: 'mm', degrees: '°' };
type Unit = 'mm' | 'degrees';
export function setupJointControls(
  read: () => Joint,
  cut: () => Plane,
  clearance: () => number,
  change: (j: Joint) => void,
  pose: (angle: number, direction: number) => void,
) {
  const field = (
    key: 'x' | 'y' | 'z' | 'roll' | 'range' | 'gap',
    label: string,
    min: number,
    max: number,
    step: number,
    unit: Unit,
  ): RangeControl<Joint, Unit> => ({
    kind: 'range',
    key,
    label: { text: label },
    get: (s) => s[key],
    set: (s, n) => ({ ...s, [key]: n }),
    min,
    max,
    step,
    unit,
  });
  const controls = renderControls<Joint, Unit>(
    el('jointControls', HTMLElement),
    [
      {
        kind: 'segmented',
        key: 'type',
        label: { text: 'Type' },
        options: [
          { value: 'ball', text: 'Ball' },
          { value: 'hinge', text: 'Hinge' },
        ],
        get: (s) => s.type,
        set: (s, k) => ({ ...s, type: k === 'ball' ? 'ball' : 'hinge' }),
      },
      {
        kind: 'check',
        key: 'recessed',
        label: { text: 'Recess socket' },
        when: (s) => s.type === 'ball',
        get: (s) => !!s.recessed,
        set: (s, recessed) => ({ ...s, recessed }),
      },
      {
        kind: 'check',
        key: 'relief',
        label: { text: 'Swing relief' },
        when: (s) => s.type === 'ball' && !!s.recessed,
        get: (s) => !!s.relief,
        set: (s, relief) => ({ ...s, relief }),
      },
      {
        kind: 'check',
        key: 'customGap',
        label: { text: 'Custom clearance' },
        get: (s) => !!s.customGap,
        set: (s, custom) => (custom ? { ...s, customGap: true } : linkedJoint(s, clearance())),
      },
      {
        ...field('gap', 'Clearance', clearanceLimits.min, clearanceLimits.max, clearanceLimits.step, 'mm'),
        disabled: (s) => !s.customGap,
      },
      field('range', 'Travel ±', 1, 45, 1, 'degrees'),
      {
        kind: 'check',
        key: 'swap',
        label: { text: 'Swap parts' },
        when: () => !cut().mark,
        get: (s) => s.swap,
        set: (s, swap) => ({ ...s, swap }),
      },
    ],
    { read, change, idPrefix: 'joint', t: (key, params) => format(words[key], params, 'en') },
  );
  const orientation = (key: 'turn' | 'tilt', label: string, limit: number): RangeControl<Joint, Unit> => ({
    kind: 'range',
    key,
    label: { text: label },
    min: -limit,
    max: limit,
    step: 1,
    unit: 'degrees',
    get: (s) => (s.axis ?? cut())[key],
    set: (s, value) => {
      const { turn, tilt } = s.axis ?? cut();
      return { ...s, axis: { turn, tilt, [key]: value } };
    },
  });
  const fine = renderControls<Joint, Unit>(
    el('placement', HTMLElement),
    [
      ...(['x', 'y', 'z'] as const).map((key) => field(key, 'Mount ' + key.toUpperCase(), -1000, 1000, 0.1, 'mm')),
      orientation('turn', 'Stem turn', 180),
      orientation('tilt', 'Stem tilt', 90),
      { ...field('roll', 'Axis roll', -180, 180, 1, 'degrees'), when: (s) => s.type === 'hinge' },
    ],
    { read, change, idPrefix: 'joint', t: (key, params) => format(words[key], params, 'en') },
  );
  let angles = { angle: 0, direction: 0 };
  const motion = renderControls<typeof angles, Unit>(
    el('motion', HTMLElement),
    [
      {
        kind: 'range',
        key: 'angle',
        label: { text: 'Angle' },
        unit: 'degrees',
        step: 1,
        min: () => -read().range,
        max: () => read().range,
        get: (s) => s.angle,
        set: (s, angle) => ({ ...s, angle }),
      },
      {
        kind: 'range',
        key: 'direction',
        label: { text: 'Direction' },
        unit: 'degrees',
        step: 1,
        min: 0,
        max: 360,
        get: (s) => s.direction,
        set: (s, direction) => ({ ...s, direction }),
        when: () => read().type === 'ball',
      },
    ],
    {
      read: () => angles,
      change: (next) => {
        angles = next;
        pose(next.angle, next.direction);
      },
      idPrefix: 'pose',
      t: (key, params) => format(words[key], params, 'en'),
    },
  );
  return {
    sync() {
      controls.sync(read());
      fine.sync(read());
    },
    rest(angle = 0, direction = 0) {
      angles = { angle, direction };
      motion.sync(angles);
      pose(angle, direction);
    },
  };
}
