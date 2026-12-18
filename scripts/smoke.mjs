import { launch, check, binaryStl, download, offline, parseArgs, VIEWPORTS, horizontalOverflow } from 'maker-kit/harness';
const flags = parseArgs(process.argv.slice(2));
const preview = flags.has('preview');
const app = await launch({ preview, ports: { dev: 5396, preview: 4396 } });
const ready = (page) => page.waitForSelector('#cut:enabled');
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
await app.run(async () => {
  await app.step('Separate, export and reset the example', async () => {
    const { page, context } = await app.open();
    await ready(page);
    if (flags.has('shots')) await page.screenshot({ path: 'shots/link.png' });
    await page.click('#cut');
    await separated(page);
    const file = await download(page, '#export');
    check(binaryStl(file.bytes)?.triangles > 0, 'Missing STL');
    await page.getByText('Calibrate clearance').click();
    const sample = await download(page, '#coupon');
    check(sample.name === 'fit-recessed-ball-0.30mm.stl' && binaryStl(sample.bytes)?.triangles > 100, 'Invalid calibration file');
    await joint(page);
    await page.getByRole('button', { name: 'Hinge', exact: true }).click();
    await joint(page);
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
  await app.step('Phone controls', async () => {
    const { page, context } = await app.open({ viewport: VIEWPORTS.phone });
    await ready(page);
    check((await horizontalOverflow(page)) === 0, 'Page overflow');
    await page.click('#sheetClose');
    await page.click('#sheetOpen');
    await context.close();
  });
  if (preview)
    await app.step('Offline geometry worker', async () => {
      const { context, page } = await offline(app, { ready });
      await page.click('#cut');
      await separated(page);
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
      await page.click('#scale2');
      await page.waitForSelector('#scale1:enabled');
      check((await page.textContent('#info')).startsWith('120 × 211.6'), 'Model did not double in size');
      await page.click('#preset');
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
      await page.click('#top');
      if (flags.has('shots')) await page.screenshot({ path: 'shots/front-pair.png' });
      const file = await download(page, '#export', { timeout: 90000 });
      check(file.name.includes('assembly-2'), 'Wrong assembly filename');
      const parsed = binaryStl(file.bytes);
      check(parsed?.triangles > 2000000, 'Lost original resolution');
      console.log(parsed);
      await report();
      await context.close();
    });
});
