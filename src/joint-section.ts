import { el } from 'maker-kit/ui/dom';
import { sectionWindow, type JointSection, type JointSlice, type Preview } from './worker/protocol';

// SVG and Manifold use opposite vertical directions. Keep the drawing in millimetres.
function path(loops: JointSlice['fixed']) {
  return loops.map((loop) => 'M' + loop.map(([x, y]) => x + ' ' + -y).join('L') + 'Z').join('');
}

export function setupJointSection(request: () => void) {
  const button = el('inspect', HTMLButtonElement);
  const panel = el('jointSection', HTMLElement);
  const along = el('along', HTMLButtonElement);
  const across = el('across', HTMLButtonElement);
  const fixed = el('fixedSection', SVGElement);
  const moving = el('movingSection', SVGElement);
  const svg = el('sectionDrawing', SVGElement);
  const { width, height } = sectionWindow;
  svg.setAttribute('viewBox', [-width / 2, -height / 2, width, height].join(' '));
  el('sectionScale', HTMLElement).style.inlineSize = 200 / width + '%';
  let current: JointSection | undefined;
  let owner: Preview['joint'];

  function draw(direction: 'along' | 'across') {
    if (!current) return;
    const slice = current[direction];
    fixed.setAttribute('d', path(slice.fixed));
    moving.setAttribute('d', path(slice.moving));
    along.setAttribute('aria-pressed', String(direction === 'along'));
    across.setAttribute('aria-pressed', String(direction === 'across'));
    const label = direction === 'along' ? along.textContent : across.textContent;
    svg.setAttribute('aria-label', 'Rest section · ' + label + '. Fixed body in grey, moving part in blue.');
  }
  function visible(show: boolean) {
    panel.hidden = !show;
    button.textContent = show ? 'Hide joint section' : 'Inspect joint section';
    button.setAttribute('aria-expanded', String(show));
  }
  along.addEventListener('click', () => draw('along'));
  across.addEventListener('click', () => draw('across'));
  button.addEventListener('click', () => {
    if (!panel.hidden) visible(false);
    else request();
  });
  return {
    sync(info: Preview['joint']) {
      if (owner === info) return;
      owner = info;
      current = undefined;
      visible(false);
    },
    show(section: JointSection, index: number, axis: 'stem' | 'pin', gap: number) {
      current = section;
      el('sectionTitle', HTMLElement).textContent = 'Joint ' + (index + 1) + ' · Rest pose';
      along.textContent = 'Along ' + axis;
      across.textContent = 'Across ' + axis;
      el('nominalGap', HTMLElement).textContent = gap.toFixed(2) + ' mm';
      el('minimumGap', HTMLElement).textContent = (section.capped ? '≥ ' : '') + section.minimum.toFixed(4) + ' mm';
      draw('along');
      visible(true);
      panel.scrollIntoView({ block: 'nearest' });
    },
  };
}
