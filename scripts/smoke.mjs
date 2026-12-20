// Test the assembly editor in Chromium and print step timings. Run npm run smoke
// or npm run smoke -- --preview --scarab --shots for the local scarab and offline checks.
import { launch, check, binaryStl, download, offline, parseArgs, VIEWPORTS, horizontalOverflow } from 'maker-kit/harness';
import { BoxGeometry, Mesh } from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
const flags = parseArgs(process.argv.slice(2));
const preview = flags.has('preview');
const app = await launch({ preview, ports: { dev: 5396, preview: 4396 } });
const ready = (page) => page.waitForSelector('#cut:enabled');
const section = (page, text) =>
  page.waitForFunction((s) => document.querySelector('#sectionArea').textContent.includes(s), text, { timeout: 15000 });
async function setNumber(page, id, value) {
  await page.fill('#' + id + '_n', String(value));
  await page.press('#' + id + '_n', 'Enter');
}
async function pickRightRing(page) {
  const canvas = page.locator('#canvas');
  await canvas.click({
    position: await canvas.evaluate((e) => ({
      x: e.clientWidth / 2 + 0.235 * Math.min(e.clientWidth, e.clientHeight),
      y: e.clientHeight / 2,
    })),
  });
}
async function suggestion(page) {
  await page.waitForSelector('#smartHint:visible');
  check(await page.isVisible('#restorePlane'), await page.textContent('#smartHint'));
  check((await page.isVisible('#clearMark')) && (await page.isDisabled('#export')), 'Suggestion did not stay in the draft');
  check(!(await page.isVisible('#brushModes')), 'Brush enabled before Test cut');
  await section(page, '98 mm²');
}
const separated = async (page) => {
  await page.waitForSelector('#export:enabled, #result.warning', { timeout: 90000 });
  check(await page.isEnabled('#export'), await page.textContent('#result'));
};
async function joint(page) {
  await page.click('#build');
  await page.waitForSelector('#playback:visible, #result.warning', { timeout: 90000 });
  check((await page.isVisible('#playback')) && (await page.isEnabled('#export')), await page.textContent('#result'));
  await page.fill('#pose_angle_n', '7');
  await page.press('#pose_angle_n', 'Enter');
  await page.click('#focus');
  await page.click('#isolate');
  await page.click('#isolate');
}
async function inspect(page, axis, gap, shot) {
  const pose = await page.inputValue('#pose_angle_n');
  check(!(await page.isVisible('#jointSection')), 'Previous section still visible');
  await page.click('#inspect', { timeout: 5000 });
  await page.waitForSelector('#jointSection:visible, #result.warning', { timeout: 90000 });
  check(await page.isVisible('#jointSection'), await page.textContent('#result'));
  check((await page.textContent('#along')).includes(axis), 'Wrong section axis');
  check((await page.textContent('#nominalGap')) === gap.toFixed(2) + ' mm', 'Wrong section clearance');
  const ratio = await page
    .locator('#sectionDrawing')
    .evaluate((svg) => document.querySelector('#sectionScale').getBoundingClientRect().width / svg.getScreenCTM().a);
  check(Math.abs(ratio - 2) < 0.002, 'Scale bar represents ' + ratio + ' mm');
  const actual = parseFloat(await page.textContent('#minimumGap'));
  check(Math.abs(actual - gap) < 0.004, 'Wrong full-resolution minimum');
  const paths = () => page.locator('#jointSection svg path[fill-rule]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('d')));
  const along = await paths();
  check(along.length === 2 && along.every((d) => d?.includes('Z')), 'Missing section contours');
  if (flags.has('shots') && shot) await page.screenshot({ path: 'shots/' + shot + '.png' });
  await page.click('#across');
  const across = await paths();
  check(
    across.every((d, i) => d?.includes('Z') && d !== along[i]),
    'Section did not change',
  );
  check((await page.inputValue('#pose_angle_n')) === pose && (await page.isEnabled('#export')), 'Inspection changed the pose or export');
  check(!(await page.isVisible('#sectionArea')), 'Cut preview leaked into assembly inspection');
}
await app.run(async () => {
  await app.step('Separate, export and reset the example', async () => {
    const { page, context } = await app.open();
    await ready(page);
    await section(page, '98 mm²');
    if (flags.has('shots')) await page.screenshot({ path: 'shots/link.png' });
    await page.click('#cut');
    await separated(page);
    const file = await download(page, '#export');
    check(binaryStl(file.bytes)?.triangles > 0, 'Missing STL');
    await page.getByText('Calibrate clearance').click();
    const sample = await download(page, '#coupon');
    check(sample.name === 'fit-recessed-ball-0.30mm.stl' && binaryStl(sample.bytes)?.triangles > 100, 'Invalid calibration file');
    await joint(page);
    await inspect(page, 'stem', 0.3, 'section-ball');
    await page.getByRole('button', { name: 'Hinge', exact: true }).click();
    check(!(await page.isVisible('#inspect')) && !(await page.isVisible('#jointSection')), 'Pending edits kept a stale section');
    await joint(page);
    await inspect(page, 'pin', 0.3, 'section-hinge');
    await page.click('#inspect');
    check(!(await page.isVisible('#jointSection')), 'Inspection did not close');
    check(!(await page.isVisible('#pose_direction')), 'Hinge allows swing');
    await page.click('#play');
    await page.waitForTimeout(200);
    check((await page.textContent('#play')) === 'Stop motion', 'Playback did not start');
    await page.click('#play');
    check((await page.inputValue('#pose_angle_n')) === '7', 'Playback changed the chosen pose');
    const project = await download(page, '#save');
    await page.click('#reset');
    await ready(page);
    await page.click('#undo');
    await page.waitForSelector('#playback:visible');
    await page.click('#redo');
    await ready(page);
    const chooser = page.waitForEvent('filechooser');
    await page.click('#load');
    await (await chooser).setFiles({ name: 'link.demiurge', mimeType: 'application/octet-stream', buffer: project.bytes });
    await page.waitForSelector('#playback:visible');
    check(!(await page.isVisible('#pose_direction')), 'Wrong joint after reopening');
    await page.click('#reset');
    await ready(page);
    check(await page.isDisabled('#export'), 'Stale export');
    await context.close();
  });
  await app.step('Drag the cut frame in the view, cancel and orbit outside it', async () => {
    const { page, context } = await app.open();
    await ready(page);
    await page.click('#side');
    await page.waitForFunction(() => document.querySelector('#slideHandle').getAttribute('transform')?.includes('rotate(270)'));
    await section(page, '98 mm²');
    const canvas = await page.locator('#canvas').boundingBox();
    const x = canvas.x + canvas.width / 2;
    const y = canvas.y + canvas.height / 2;
    const value = async (field) => Number(await page.inputValue('#plane_' + field + '_n'));
    const dragFrame = async (cancel, fine = false) => {
      await page.mouse.move(x + 24, y - 12);
      check(await page.locator('#canvas').evaluate((c) => getComputedStyle(c).cursor === 'grab'), 'Frame missed the pointer');
      if (fine) await page.keyboard.down('Shift');
      await page.mouse.down();
      await page.mouse.move(x + 84, y - 42, { steps: 6 });
      check(await page.isVisible('#handleValue'), 'Frame drag did not capture the mouse');
      if (cancel) await page.keyboard.press('Escape');
      await page.mouse.up();
      if (fine) await page.keyboard.up('Shift');
    };
    await dragFrame(true);
    check((await value('y')) === 0 && (await value('z')) === 0, 'Escape did not return the frame');
    await dragFrame(false, true);
    const fine = await value('y');
    await page.click('#reset');
    await dragFrame(false);
    const dy = await value('y');
    const dz = await value('z');
    check(dy > 5 && Math.abs(dy - 2 * dz) < 0.2 && Math.abs(dy - 5 * fine) < 0.4, 'Wrong frame translation or Shift precision');
    check((await value('x')) === -2 && (await value('turn')) === 0 && (await value('tilt')) === 0, 'Drag changed depth or orientation');
    await page.waitForFunction(() => {
      const area = document.querySelector('#sectionArea').textContent;
      return area.includes('mm²') && !area.includes('98 mm²');
    });
    const ring = page.locator('#ringX .arc');
    const before = await ring.getAttribute('d');
    await page.mouse.move(x - 220, y + 100);
    await page.mouse.down();
    await page.mouse.move(x - 120, y + 60, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction((path) => document.querySelector('#ringX .arc').getAttribute('d') !== path, before);
    check((await value('y')) === dy && (await value('z')) === dz, 'Orbit moved the cut');
    await context.close();
  });
  await app.step('Rotate all three handles and slide the bounded section along its normal', async () => {
    const { page, context } = await app.open();
    await ready(page);
    await section(page, '98 mm²');
    const drag = async (selector, dx, dy, cancel = false) => {
      await page.locator(selector).hover({ timeout: 3000 });
      const box = await page.locator(selector).boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 6 });
      check(await page.isVisible('#handleValue'), 'Handle did not capture drag ' + selector);
      if (cancel) await page.keyboard.press('Escape');
      await page.mouse.up();
    };
    const value = async (field) => Number(await page.inputValue('#plane_' + field + '_n'));
    for (const [axis, field] of [
      ['X', 'spin'],
      ['Y', 'tilt'],
      ['Z', 'turn'],
    ]) {
      await drag('#turn' + axis + ' circle', 30, 10);
      check(Math.abs(await value(field)) > 1, 'No rotation on ' + axis);
      check((await value('x')) === -2 && (await value('z')) === 0, 'Drag moved the centre');
      await page.click('#reset');
    }
    await drag('#slideHandle g:first-of-type path', 26, 9, true);
    check((await value('x')) === -2, 'Escape did not restore placement');
    await drag('#slideHandle g:first-of-type path', 26, 9);
    check((await value('x')) > 0 && (await value('y')) === 0 && (await value('z')) === 0, 'Slide missed the normal');
    await page.click('#reset');
    await setNumber(page, 'plane_turn', 90);
    await page.click('#slideForward');
    check((await value('y')) === 1 && (await value('x')) === -2, 'Wrong slide direction');
    await page.click('#slideBack');
    check((await value('y')) === 0, 'Slide not reversible');
    await page.click('#handles');
    check(!(await page.isVisible('#turnX circle')), 'Handles did not hide');
    await page.click('#handles');
    await page.click('#reset');
    await page.click('#focusCut');
    check((await page.textContent('#focusCut')) === 'Full view', 'Cut focus unavailable');
    await page.click('#focusCut');
    await setNumber(page, 'plane_width', 8);
    await section(page, '56 mm²');
    await setNumber(page, 'plane_spin', 90);
    await section(page, '98 mm²');
    await setNumber(page, 'plane_x', 45);
    await section(page, 'No section');
    await setNumber(page, 'plane_x', -2);
    await section(page, '98 mm²');
    await page.click('#cut');
    await separated(page);
    check(!(await page.isVisible('#cutHandles')) && !(await page.isVisible('#sectionArea')), 'Handles leaked into Brush');
    await page.click('#build');
    await page.waitForSelector('#playback:visible, #result.warning');
    check(await page.isVisible('#playback'), await page.textContent('#result'));
    const project = await download(page, '#save');
    await page.click('#sample');
    await ready(page);
    const chooser = page.waitForEvent('filechooser');
    await page.click('#load');
    await (await chooser).setFiles({ name: 'spun.demiurge', mimeType: 'application/octet-stream', buffer: project.bytes });
    await page.click('#recut');
    await section(page, '98 mm²');
    check((await value('spin')) === 90 && (await value('width')) === 8, 'Spun frame lost after reopening');
    await context.close();
  });
  await app.step('Mark the larger side, reopen, recut and recover the assembly', async () => {
    const { page, context } = await app.open();
    await ready(page);
    await page.click('#top');
    await setNumber(page, 'plane_x', 3);
    await page.click('#mark');
    const canvas = page.locator('#canvas');
    await canvas.click({ position: await canvas.evaluate((e) => ({ x: e.clientWidth / 2, y: e.clientHeight / 2 })) });
    check((await page.isVisible('#clearMark')) && (await page.inputValue('#plane_x_n')) === '3', 'Mark changed the cut');
    await page.click('#cut');
    await separated(page);
    check(!(await page.isVisible('#joint_swap')), 'Marked side can be swapped');
    await page.getByText('Placement', { exact: true }).click();
    await setNumber(page, 'joint_range', 4);
    await setNumber(page, 'joint_y', 0.2);
    await setNumber(page, 'joint_turn', 1);
    await page.locator('#cutDetails summary').click();
    await setNumber(page, 'plane_width', 21);
    await page.click('#cut');
    await separated(page);
    check((await page.inputValue('#joint_y_n')) === '0.2' && (await page.inputValue('#joint_turn_n')) === '1', 'Draft placement reset');
    await page.click('#build');
    await page.waitForSelector('#playback:visible, #result.warning');
    check(await page.isVisible('#playback'), await page.textContent('#result'));
    const project = await download(page, '#save');
    await page.click('#sample');
    await ready(page);
    const chooser = page.waitForEvent('filechooser');
    await page.click('#load');
    await (await chooser).setFiles({ name: 'marked.demiurge', mimeType: 'application/octet-stream', buffer: project.bytes });
    await page.click('#recut');
    check(await page.isVisible('#clearMark'), 'Missing mark after reopen');
    const markX = Number((await page.textContent('#markHint')).split('·')[1].split(',')[0]);
    await setNumber(page, 'plane_x', markX);
    await page.click('#cut');
    await page.waitForSelector('#result.warning');
    check((await page.textContent('#result')).includes('moving point') && (await page.isDisabled('#export')), 'Removed mark ignored');
    await page.click('#back');
    check(await page.isEnabled('#export'), 'Previous assembly unavailable');
    await page.click('#recut');
    await setNumber(page, 'plane_y', 0.5);
    await page.click('#cut');
    await page.waitForSelector('#build:visible');
    check((await page.inputValue('#joint_y_n')) === '0.2' && (await page.inputValue('#joint_turn_n')) === '1', 'Placement reset');
    await page.click('#build');
    await page.waitForSelector('#playback:visible');
    check((await page.locator('#active option').count()) === 1, 'Recut appended a joint');
    await page.click('#undo');
    await page.waitForSelector('#export:enabled');
    await page.click('#recut');
    check((await page.inputValue('#plane_y_n')) === '0', 'Undo lost the previous cut');
    await page.click('#clearMark');
    await page.click('#cut');
    await page.waitForSelector('#joint_swap:visible');
    await page.check('#joint_swap');
    await page.locator('#cutDetails summary').click();
    await setNumber(page, 'plane_width', 23);
    await page.click('#cut');
    await page.waitForSelector('#joint_swap:visible');
    check(await page.isChecked('#joint_swap'), 'Manual swap lost on recut');
    await page.click('#align');
    check((await page.inputValue('#joint_y_n')) === '0' && (await page.inputValue('#joint_turn_n')) === '0', 'Mount did not realign');
    await context.close();
  });
  await app.step('Apply project clearance, keep overrides, reopen and roll back interference', async () => {
    const { page, context } = await app.open();
    await ready(page);
    const box = new STLExporter().parse(new Mesh(new BoxGeometry(25, 10, 10)), { binary: true });
    const chooser = page.waitForEvent('filechooser');
    await page.click('#open');
    await (await chooser).setFiles({ name: 'pair.stl', mimeType: 'model/stl', buffer: Buffer.from(box.buffer) });
    await page.waitForSelector('#scale2:visible');
    const gap = async () => Number(await page.inputValue('#joint_gap_n'));
    const project = async () => page.textContent('#projectGap');
    const applyGap = async (value) => {
      await page.click('#projectGap');
      await page.fill('#project_gap_n', String(value));
      await page.click('#applyGap');
      await page.waitForSelector('#open:enabled');
    };
    await setNumber(page, 'plane_x', 4.8);
    await page.click('#cut');
    await separated(page);
    check(await page.isDisabled('#joint_gap_n'), 'First joint should follow project clearance');
    await page.check('#joint_customGap');
    await page.click('#build');
    await page.click('#mirror');
    await page.waitForSelector('#active option:nth-child(2)', { state: 'attached' });
    check(await page.isChecked('#joint_customGap'), 'Mirror lost an equal override');
    await page.uncheck('#joint_customGap');
    await page.click('#build');
    await page.waitForSelector('#save:enabled');
    await applyGap(0.25);
    check((await gap()) === 0.25 && (await project()).includes('0.25'), 'Linked clearance did not change');
    await page.click('#undo');
    await page.waitForSelector('#save:enabled');
    check((await gap()) === 0.3 && (await project()).includes('0.30'), 'Undo lost the project default');
    await page.click('#redo');
    await page.waitForSelector('#save:enabled');
    check((await gap()) === 0.25, 'Redo lost inherited clearance');
    const saved = await download(page, '#save');
    await page.click('#sample');
    await ready(page);
    check((await project()).includes('0.30'), 'Example kept a previous default');
    const load = page.waitForEvent('filechooser');
    await page.click('#load');
    await (await load).setFiles({ name: 'pair.demiurge', mimeType: 'application/octet-stream', buffer: saved.bytes });
    await page.waitForSelector('#save:enabled');
    check((await gap()) === 0.3 && (await page.isChecked('#joint_customGap')), 'Reopening lost the override');
    await page.getByText('Calibrate clearance').click();
    const sample = await download(page, '#coupon');
    check(sample.name.includes('0.30mm'), 'Calibration used the project instead of the override');
    await page.click('#copyGap');
    check(Number(await page.inputValue('#project_gap_n')) === 0.3, 'Calibration did not copy the gap');
    await page.keyboard.press('Escape');
    check((await project()).includes('0.25'), 'Closing calibration changed the project');
    await inspect(page, 'stem', 0.3);
    await page.selectOption('#active', '1');
    await inspect(page, 'stem', 0.25);
    check((await gap()) === 0.25 && (await page.isDisabled('#joint_gap_n')), 'Reopening lost the linked value');
    await applyGap(0.5);
    check(
      (await page.textContent('#result')).includes('Joint 2') && (await gap()) === 0.25 && (await project()).includes('0.25'),
      'Failed update changed the design',
    );
    check((await page.isDisabled('#undo')) && (await page.isEnabled('#save')), 'Failed update changed history');
    check((await page.textContent('#result')).includes('kept'), 'Failed update did not explain recovery');
    check(binaryStl((await download(page, '#export')).bytes)?.triangles > 0, 'Previous assembly unavailable');
    await page.selectOption('#active', '0');
    await page.click('#add');
    await setNumber(page, 'plane_x', 0);
    await page.click('#cut');
    await page.waitForSelector('#build:visible');
    check((await gap()) === 0.25 && !(await page.isChecked('#joint_customGap')), 'Add joint copied an override');
    await page.click('#back');
    await page.click('#reset');
    await ready(page);
    check((await project()).includes('0.25'), 'Reset cleared the default');
    await page.click('#scale2');
    await page.waitForSelector('#scale1:enabled');
    check((await project()).includes('0.25'), 'Resizing cleared the default');
    await context.close();
  });
  await app.step('Edit the second attachment of an imported STL and keep the first', async () => {
    const { page, context } = await app.open();
    await ready(page);
    const box = new STLExporter().parse(new Mesh(new BoxGeometry(50, 10, 10)), { binary: true });
    const chooser = page.waitForEvent('filechooser');
    await page.click('#open');
    await (await chooser).setFiles({ name: 'bar.stl', mimeType: 'model/stl', buffer: Buffer.from(box.buffer) });
    await page.waitForSelector('#scale2:visible');
    await page.click('#top');
    await setNumber(page, 'plane_x', 3);
    await page.click('#smart');
    await page.locator('#canvas').click();
    await page.waitForSelector('#smartHint.warning');
    check((await page.inputValue('#plane_x_n')) === '3' && !(await page.isVisible('#clearMark')), 'Failed search changed the draft');
    await setNumber(page, 'plane_x', 13);
    await page.click('#cut');
    await separated(page);
    await page.click('#build');
    await page.click('#mirror');
    await page.waitForSelector('#active option:nth-child(2)', { state: 'attached' });
    await page.click('#recut');
    await ready(page);
    check((await page.inputValue('#plane_x_n')) === '-13', 'Wrong cut selected');
    await setNumber(page, 'plane_turn', 179);
    await page.click('#cut');
    await page.waitForSelector('#build:visible');
    await page.getByText('Placement', { exact: true }).click();
    check((await page.inputValue('#joint_turn_n')) === '180', 'Axis followed the cut');
    await setNumber(page, 'joint_y', 10);
    await page.click('#build');
    await page.waitForSelector('#result.warning');
    check(await page.isDisabled('#export'), 'Invalid joint allowed a stale export');
    await setNumber(page, 'joint_y', 0);
    await setNumber(page, 'joint_range', 4);
    await page.click('#build');
    await page.waitForSelector('#playback:visible, #result.warning');
    check((await page.inputValue('#active')) === '1' && (await page.isEnabled('#export')), await page.textContent('#result'));
    check((await page.locator('#active option').count()) === 2, 'Recut replaced the wrong joint');
    await context.close();
  });
  await app.step('Smart select, adjust the plane, brush, reopen and discard a new suggestion', async () => {
    const { page, context } = await app.open();
    await ready(page);
    await page.click('#top');
    await page.click('#smart');
    await pickRightRing(page);
    await suggestion(page);
    check(Number(await page.inputValue('#plane_x_n')) > 0, 'Did not find the narrow bridge');
    if (flags.has('shots')) await page.screenshot({ path: 'shots/smart.png' });
    await page.click('#restorePlane');
    check((await page.inputValue('#plane_x_n')) === '-2' && !(await page.isVisible('#clearMark')), 'Suggestion undo lost draft');
    await page.click('#mark');
    await pickRightRing(page);
    const movingPoint = await page.textContent('#markHint');
    // Cancel in the same task, even on machines that finish the example search in one frame.
    await page.evaluate(() => {
      document.querySelector('#smart').click();
      document.querySelector('#cancel').click();
    });
    check(
      (await page.textContent('#status')) === 'Cancelled' && (await page.textContent('#markHint')) === movingPoint,
      'Cancel lost the point',
    );
    check((await page.inputValue('#plane_x_n')) === '-2' && !(await page.isVisible('#restorePlane')), 'Cancel replaced the draft');
    await page.click('#smart');
    await suggestion(page);
    await setNumber(page, 'plane_x', -2);
    await page.click('#cut');
    await separated(page);
    const base = await download(page, '#export');
    const canvas = await page.locator('#canvas').boundingBox();
    const x = canvas.x + canvas.width / 2,
      y = canvas.y + canvas.height / 2;
    const strokes = async (count) => {
      await page.waitForFunction(
        (n) => document.querySelector('#strokeCount').textContent.includes('· ' + n + ' ') || document.querySelector('#result.warning'),
        count,
      );
      check((await page.textContent('#strokeCount')).includes('· ' + count + ' '), await page.textContent('#result'));
    };
    await page.click('#addPatch');
    await setNumber(page, 'brush_radius', 1.5);
    await page.mouse.move(x - 4, y - 12);
    await page.mouse.down();
    await page.mouse.move(x + 4, y - 12, { steps: 4 });
    await page.mouse.up();
    await strokes(1);
    await page.click('#removePatch');
    await page.mouse.click(x + 3, y + 12);
    await strokes(2);
    await page.mouse.move(x + 60, y);
    await page.mouse.click(x + 60, y);
    await page.waitForSelector('#result.warning');
    check((await page.textContent('#result')).includes('both parts'), await page.textContent('#result'));
    check((await page.textContent('#strokeCount')).includes('2 strokes'), 'Invalid stroke committed');
    await page.click('#undoStroke');
    await page.waitForSelector('#redoStroke:enabled');
    await strokes(1);
    await page.click('#redoStroke');
    await strokes(2);
    const refined = await download(page, '#export');
    check(binaryStl(refined.bytes).triangles > binaryStl(base.bytes).triangles, 'Missing brushed boundary in STL');
    await page.click('#clearStrokes');
    await strokes(0);
    await page.click('#undoStroke');
    await strokes(2);
    await page.click('#orbit');
    if (flags.has('shots')) await page.screenshot({ path: 'shots/brush.png' });
    await setNumber(page, 'joint_range', 2);
    await page.click('#build');
    await page.waitForSelector('#playback:visible, #result.warning');
    check(await page.isVisible('#playback'), await page.textContent('#result'));
    const project = await download(page, '#save');
    await page.click('#undo');
    await ready(page);
    check(!(await page.isVisible('#clearMark')), 'Undo kept an accepted mark');
    await page.click('#redo');
    await page.waitForSelector('#playback:visible');
    await page.click('#recut');
    await strokes(2);
    check(await page.isVisible('#clearMark'), 'Redo lost the mark');
    await page.click('#sample');
    await ready(page);
    const chooser = page.waitForEvent('filechooser');
    await page.click('#load');
    await (await chooser).setFiles({ name: 'brushed.demiurge', mimeType: 'application/octet-stream', buffer: project.bytes });
    await page.click('#recut');
    await strokes(2);
    check((await page.isVisible('#clearMark')) && (await page.inputValue('#plane_x_n')) === '-2', 'Smart selection lost on reload');
    await page.click('#smart');
    await suggestion(page);
    await strokes(2);
    await page.click('#back');
    await page.click('#recut');
    check((await page.inputValue('#plane_x_n')) === '-2', 'Discard kept suggested plane');
    await strokes(2);
    await page.click('#undoStroke');
    await strokes(1);
    await page.click('#cut');
    await page.waitForSelector('#build:visible');
    await context.close();
  });
  await app.step('Phone controls', async () => {
    const { page, context } = await app.open({ viewport: VIEWPORTS.phone });
    await ready(page);
    await section(page, '98 mm²');
    for (const axis of ['X', 'Y', 'Z']) await page.locator('#turn' + axis + ' circle').hover({ timeout: 3000 });
    if (flags.has('shots')) await page.screenshot({ path: 'shots/cut-phone.png' });
    check((await horizontalOverflow(page)) === 0, 'Page overflow');
    await page.click('#cut');
    await separated(page);
    await page.click('#addPatch');
    check((await horizontalOverflow(page)) === 0, 'Brush controls overflow');
    await page.click('#projectGap');
    await setNumber(page, 'project_gap', 0.25);
    check((await horizontalOverflow(page)) === 0, 'Project clearance overflow');
    if (flags.has('shots')) await page.screenshot({ path: 'shots/clearance-phone.png' });
    await page.click('#applyGap');
    check(
      Number(await page.inputValue('#joint_gap_n')) === 0.25 && (await page.isVisible('#build')),
      'Changing the default lost the initial split',
    );
    await page.click('#orbit');
    await page.click('#build');
    await page.waitForSelector('#playback:visible');
    await inspect(page, 'stem', 0.25, 'section-phone');
    check((await horizontalOverflow(page)) === 0, 'Phone section overflows');
    await page.click('#sheetClose');
    await page.click('#sheetOpen');
    await context.close();
  });
  if (preview)
    await app.step('Offline geometry worker', async () => {
      const { context, page } = await offline(app, { ready });
      await section(page, '98 mm²');
      await page.click('#projectGap');
      await setNumber(page, 'project_gap', 0.25);
      await page.click('#applyGap');
      await page.click('#top');
      await page.click('#smart');
      await pickRightRing(page);
      await suggestion(page);
      await setNumber(page, 'plane_x', -2);
      await page.click('#cut');
      await separated(page);
      check(Number(await page.inputValue('#joint_gap_n')) === 0.25, 'Offline clearance lost');
      await page.check('#joint_customGap');
      await setNumber(page, 'joint_gap', 0.35);
      await page.getByText('Calibrate clearance').click();
      await page.click('#copyGap');
      await page.click('#applyGap');
      check(
        (await page.textContent('#projectGap')).includes('0.35') && (await page.isChecked('#joint_customGap')),
        'Copy changed the override',
      );
      await page.uncheck('#joint_customGap');
      await page.click('#undo');
      check(Number(await page.inputValue('#joint_gap_n')) === 0.25, 'Undo lost initial split or default');
      await page.click('#build');
      await page.waitForSelector('#playback:visible');
      await inspect(page, 'stem', 0.25);
      await page.click('#recut');
      await page.click('#cut');
      await page.waitForSelector('#addPatch:visible');
      await page.click('#addPatch');
      const canvas = page.locator('#canvas');
      await canvas.click({ position: await canvas.evaluate((e) => ({ x: e.clientWidth / 2 - 3, y: e.clientHeight / 2 - 14 })) });
      await page.waitForSelector('#undoStroke:enabled, #result.warning');
      check(await page.isEnabled('#undoStroke'), await page.textContent('#result'));
      await context.close();
    });
  if (flags.has('six'))
    await app.step('Build all six legs and inspect separate poses', async () => {
      const { page, context } = await app.open();
      await ready(page);
      const chooser = page.waitForEvent('filechooser');
      await page.click('#open');
      await (await chooser).setFiles('scarab2.stl');
      await page.click('#scale2');
      await page.click('#six');
      await page.waitForSelector('#active:visible, #result.warning', { timeout: 240000 });
      check((await page.locator('#active option').count()) === 6, await page.textContent('#result'));
      console.log(await page.textContent('#status'));
      await page.selectOption('#active', '5');
      check((await page.getAttribute('#pose_angle', 'max')) === '5', 'Wrong rear travel');
      await page.click('#bottom');
      await page.click('#play');
      await page.waitForTimeout(900);
      if (flags.has('shots')) await page.screenshot({ path: 'shots/six.png' });
      await page.click('#play');
      const assembly = await download(page, '#export', { timeout: 90000 });
      check(assembly.name.includes('assembly-6') && binaryStl(assembly.bytes)?.triangles > 2000000, 'Invalid assembly');
      await context.close();
    });
  if (flags.has('scarab'))
    await app.step('Full scarab import, cut and export', async () => {
      const { page, context } = await app.open();
      await ready(page);
      console.log(await page.evaluate(() => navigator.userAgent));
      const open = async () => {
        const chooser = page.waitForEvent('filechooser');
        await page.click('#open');
        await (await chooser).setFiles('scarab2.stl');
      };
      await open();
      await page.click('#cancel');
      await ready(page);
      check((await page.textContent('#name')) === 'Example link', 'Cancel replaced the previous design');
      await page.evaluate(() => {
        window.stalls = [];
        new PerformanceObserver((list) => window.stalls.push(...list.getEntries().map((e) => Math.round(e.duration)))).observe({
          type: 'longtask',
        });
      });
      async function report() {
        await page.waitForTimeout(300);
        console.log(await page.textContent('#status'), await page.evaluate(() => window.stalls.splice(0)));
      }
      await open();
      await page.click('#top');
      await page.waitForSelector('#preset:visible, #result.warning', { timeout: 90000 });
      check(await page.isVisible('#preset'), await page.textContent('#result'));
      await report();
      if (flags.has('shots')) await page.screenshot({ path: 'shots/scarab.png' });
      await page
        .locator('#canvas')
        .click({ position: await page.locator('#canvas').evaluate((e) => ({ x: e.clientWidth / 2, y: e.clientHeight / 2 })) });
      check((await page.textContent('#result')).includes('orange'), 'Pick did not move the plane');
      // Re-pick actual surface hits in Top. Rounded coordinates can land on another face.
      const canvas = page.locator('#canvas');
      async function pickLeg(dx, dy) {
        await page.click('#smart');
        await canvas.click({
          position: await canvas.evaluate((e, [x, y]) => ({ x: e.clientWidth / 2 + x, y: e.clientHeight / 2 + y }), [dx, dy]),
        });
        await page.waitForSelector('#smartHint:visible', { timeout: 90000 });
      }
      async function suggestLeg(dx, dy) {
        await pickLeg(dx, dy);
        check(await page.isVisible('#restorePlane'), await page.textContent('#smartHint'));
        await section(page, 'mm²');
        await report();
        console.log(await page.textContent('#markHint'), await page.textContent('#sectionArea'));
        const x = Number(await page.inputValue('#plane_x_n'));
        const y = Number(await page.inputValue('#plane_y_n'));
        const z = Number(await page.inputValue('#plane_z_n'));
        check(Math.hypot(x - 16.6, y + 24.4, z + 1.2) < 1.5, 'Suggestion missed the front leg narrowing');
      }
      await suggestLeg(62, 89);
      await page.click('#restorePlane');
      check(!(await page.isVisible('#clearMark')), 'Undo kept the first mark');
      await suggestLeg(64, 104);
      await page.click('#restorePlane');
      const draftY = await page.inputValue('#plane_y_n');
      await pickLeg(64, 106);
      const warning = await page.textContent('#smartHint');
      check((await page.isVisible('#smartHint.warning')) && warning.includes('Several narrowings'), warning);
      check(
        (await page.inputValue('#plane_y_n')) === draftY &&
          !(await page.isVisible('#clearMark')) &&
          !(await page.isVisible('#restorePlane')),
        'Ambiguous pick changed the draft or added an undo step',
      );
      await suggestLeg(64, 105);
      if (flags.has('shots')) await page.screenshot({ path: 'shots/smart-leg.png' });
      await page.click('#cut');
      await separated(page);
      await report();
      await page.click('#scale2');
      await page.waitForSelector('#scale1:enabled');
      check((await page.textContent('#info')).startsWith('120 × 211.6'), 'Model did not double in size');
      await page.click('#preset');
      await section(page, 'mm²');
      await page.click('#focusCut');
      if (flags.has('shots')) await page.screenshot({ path: 'shots/leg-section.png' });
      const box = await canvas.boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const initial = await page.inputValue('#plane_x_n');
      await page.mouse.move(x + 6, y + 3);
      await page.mouse.down();
      await page.mouse.move(x + 46, y - 37, { steps: 6 });
      check((await page.isVisible('#handleValue')) && (await page.inputValue('#plane_x_n')) !== initial, 'Focused frame did not move');
      await page.keyboard.press('Escape');
      await page.mouse.up();
      check((await page.inputValue('#plane_x_n')) === initial, 'Focused cut was not restored');
      await page.click('#cut');
      await page.click('#iso');
      await separated(page);
      await report();
      if (flags.has('shots')) await page.screenshot({ path: 'shots/split.png' });
      await joint(page);
      await report();
      check((await page.textContent('#fit')).includes('fits inside'), 'Socket is not flush');
      if (flags.has('shots')) await page.screenshot({ path: 'shots/joint.png' });
      const limb = await download(page, '#limb', { timeout: 90000 });
      check(binaryStl(limb.bytes)?.triangles > 90000 && limb.name.includes('2x-limb'), 'Missing limb geometry');
      await page.click('#mirror');
      await page.waitForSelector('#active option:nth-child(2), #result.warning', { state: 'attached', timeout: 90000 });
      check((await page.locator('#active option').count()) === 2, await page.textContent('#result'));
      await page.fill('#pose_angle_n', '-5');
      await page.press('#pose_angle_n', 'Enter');
      await page.selectOption('#active', '0');
      await page.fill('#pose_angle_n', '8');
      await page.press('#pose_angle_n', 'Enter');
      await page.selectOption('#active', '1');
      check((await page.inputValue('#pose_angle_n')) === '-5', 'Pose lost on selection');
      await inspect(page, 'stem', 0.3, 'section-scarab');
      await report();
      await page.click('#inspect');
      await page.click('#top');
      if (flags.has('shots')) await page.screenshot({ path: 'shots/front-pair.png' });
      const file = await download(page, '#export', { timeout: 90000 });
      check(file.name.includes('assembly-2'), 'Wrong assembly filename');
      const parsed = binaryStl(file.bytes);
      check(parsed?.triangles > 2000000, 'Lost original resolution');
      console.log(parsed);
      await report();
      await page.click('#projectGap');
      await setNumber(page, 'project_gap', 0.25);
      await page.click('#applyGap');
      await page.click('#cancel');
      check((await page.textContent('#projectGap')).includes('0.30') && (await page.isEnabled('#save')), 'Cancel changed the profile');
      await page.click('#projectGap');
      await setNumber(page, 'project_gap', 0.25);
      await page.click('#applyGap');
      await page.waitForSelector('#save:enabled', { timeout: 90000 });
      await report();
      for (const index of ['0', '1']) {
        await page.selectOption('#active', index);
        check(Number(await page.inputValue('#joint_gap_n')) === 0.25 && (await page.isDisabled('#joint_gap_n')), 'Linked preset gap lost');
        console.log(await page.textContent('#result'));
      }
      await context.close();
    });
});
