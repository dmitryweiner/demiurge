import { format } from 'maker-kit/core/format';
import { kitEn } from 'maker-kit/i18n/index';
import { renderControls } from 'maker-kit/ui/controls';
import { el } from 'maker-kit/ui/dom';
import { createModal } from 'maker-kit/ui/modal';
import { clearanceLimits, type Design } from './clearance';

export function setupClearance(read: () => Design, jointGap: () => number, apply: (value: number) => void) {
  const project = el('projectGap', HTMLButtonElement);
  const copy = el('copyGap', HTMLButtonElement);
  const applyButton = el('applyGap', HTMLButtonElement);
  const dialog = createModal(el('gapDialog', HTMLElement), { close: el('cancelGap', HTMLButtonElement) });
  let value = read().clearance;
  function change(next: number) {
    value = next;
  }
  const controls = renderControls<number, 'mm'>(
    el('gapSetting', HTMLElement),
    [
      {
        kind: 'range',
        key: 'gap',
        label: { text: 'Default' },
        unit: 'mm',
        ...clearanceLimits,
        get: (n) => n,
        set: (_, gap) => gap,
      },
    ],
    { read: () => value, change, idPrefix: 'project', t: (key, params) => format({ ...kitEn, mm: 'mm' }[key], params, 'en') },
  );
  function open(opener: HTMLButtonElement, gap: number) {
    const { mounts, clearance } = read();
    const linked = mounts.filter((m) => !m.joint.customGap).length;
    const count =
      mounts.length === 1
        ? linked
          ? 'One joint follows this default.'
          : 'One joint has a custom clearance.'
        : mounts.length
          ? linked + ' of ' + mounts.length + ' joints follow the project default.'
          : 'New joints start with this value.';
    el('gapSummary', HTMLElement).textContent = 'Current default · ' + clearance.toFixed(2) + ' mm. ' + count;
    change(gap);
    controls.sync(gap);
    dialog.open(opener);
  }
  project.addEventListener('click', () => open(project, read().clearance));
  copy.addEventListener('click', () => open(copy, jointGap()));
  applyButton.addEventListener('click', () => {
    dialog.close();
    if (value !== read().clearance) apply(value);
  });
  return (busy: boolean, pending: boolean) => {
    project.textContent = 'Project clearance · ' + read().clearance.toFixed(2) + ' mm';
    project.disabled = busy || pending;
    copy.disabled = project.disabled || jointGap() === read().clearance;
    el('gapPending', HTMLElement).hidden = !pending;
  };
}
