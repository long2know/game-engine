import assert from 'node:assert/strict';
import { mkdir, readdir, rename } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import { launchReview, loopback } from './browser.mjs';
import { difference, percentile } from './geometry.mjs';
import { probeVideo } from './play.mjs';
import { root, runId, viewport, writeJson } from './packet.mjs';
import { centre, chapelDoor, elevation, focus, galleryAxis, junction, portico, stops, views } from '../../web/src/games/vatican/route.ts';

const still = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const assets = (await readdir(new URL('../../web/src/games/vatican/', import.meta.url), { recursive: true }))
  .filter(file => file.endsWith('.webp'));
const filesIn = pool => [...pool].filter(url => url.endsWith('.webp'))
  .map(url => basename(url).replace(/-[\w-]{8}\.webp$/, '.webp')).sort();
const startup = assets.filter(file => dirname(file) !== 'photographs').map(file => basename(file)).sort();

async function open(context, address, review, low) {
  const url = loopback(address);
  assert.ok(url.pathname.endsWith('/vatican/'), 'Expected the Vatican title URL with trailing slash');
  if (review) url.searchParams.set('review', '1');
  if (low) url.searchParams.set('preset', 'Low');
  const page = await context.newPage(), errors = [], resources = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(`${r.failure()?.errorText}: ${r.url()}`));
  page.on('response', response => {
    const path = response.url();
    if (!response.ok() || !path.startsWith(url.origin + url.pathname)) errors.push(`${response.status()}: ${path}`);
    resources.add(path);
  });
  const before = performance.now();
  await page.goto(url.href);
  await page.waitForFunction(() => {
    const loading = document.querySelector('#loading');
    return loading?.hidden || loading?.hasAttribute('data-error');
  }, null, { timeout: 55_000 });
  assert.deepEqual(errors, [], 'Tour boot errors: ' + errors.join('; '));
  assert.ok(await page.locator('#loading').isHidden(), await page.locator('#status').textContent());
  const bootMs = performance.now() - before;
  const files = [...resources];
  assert.ok(files.some(file => file.endsWith('.wasm')), 'The tour did not load the shared simulation');
  assert.deepEqual(filesIn(files), startup, 'Expected every scene plate but no reference photographs at boot');
  assert.ok(!files.some(file => /^\/(scene|bake|lock-nine)\//.test(file.slice(url.origin.length + url.pathname.length - 1))));
  const renderer = await page.evaluate(() => {
    const gl = document.querySelector('#view').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (gl.isContextLost()) throw new Error('WebGL context lost');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  return { page, errors, files, bootMs, renderer, resources };
}

export async function smokeVatican(browser, address) {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' });
  try {
    const { page, errors } = await open(context, address, true, true);
    const progress = await page.evaluate(async () => {
      const api = window.vatican, marks = [];
      for (const start of ['square', 'basilica', 'museums', 'chapel']) {
        api.visit(start);
        const before = api.snapshot();
        const after = await api.playReplay({ version: 1, zone: 'vatican', start, inputs: [[22, 0, 1, 0, 0, 32]] });
        marks.push({ start, before, after });
      }
      return marks;
    });
    for (const { start, before, after } of progress) {
      assert.ok(after.area === start && after.grounded && after.z < before.z - 1.4,
        `Could not walk in ${start}: ${JSON.stringify(after)}`);
    }
    assert.deepEqual(errors, []);
    console.log(`PASS ${new URL(address).pathname}: shared WASM, local frescoes and movement in all four locations.`);
  } finally { await context.close(); }
}

function itinerary() {
  const inputs = [], marks = [];
  let [x, , z] = stops[0].eye, yaw = stops[0].yaw, pitch = stops[0].pitch, tick = 0;
  function add(n, forward = 0, turn = 0, tilt = 0) {
    inputs.push([n, 0, forward, turn / n, tilt / n, forward ? 32 : 0]);
    tick += n;
  }
  function look(to, elevation) {
    const delta = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
    const ticks = Math.ceil(38 * Math.max(Math.abs(delta), Math.abs(elevation - pitch)));
    if (ticks) add(ticks, 0, delta, elevation - pitch);
    yaw = to;
    pitch = elevation;
  }
  function walk(name, area, east, south, tilt, y = 0) {
    const dx = east - x, dz = south - z;
    look(Math.atan2(dx, -dz), tilt);
    const duration = Math.hypot(dx, dz) * 60 / 4.05;
    add(Math.ceil(duration), duration / Math.ceil(duration));
    x = east; z = south;
    add(18);
    marks.push({ name, area, x, y, z, tick });
  }
  add(73);
  walk('north optical center', 'square', focus, centre, .138, -elevation);
  look(1.94, .09); add(44);
  walk('central approach', 'square', 0, 125, .154, -elevation);
  walk('foot of the stairs', 'square', 0, 37, .33, -elevation);
  walk('upper landing', 'square', 0, portico + 4, .21);
  walk('narthex', 'basilica', 0, 7, .21);
  look(1.53, .3); add(35);
  walk('nave', 'basilica', 0, -16, .199);
  walk('crossing', 'basilica', 0, -103.8, .28);
  look(0, 1.33); add(68);
  walk('museum side arch', 'basilica', 0, junction, .174);
  walk('sculptures', 'museums', 48, junction, .14);
  walk('vestibule exit', 'museums', galleryAxis, junction, .11);
  walk('maps', 'museums', galleryAxis, junction - 33.75, .276);
  look(-1.57, .25); add(47);
  walk('end of the gallery', 'museums', galleryAxis, chapelDoor + 4, .201);
  walk('chapel entrance', 'chapel', galleryAxis, chapelDoor - 5.7, .265);
  walk('beyond marble screen', 'chapel', galleryAxis, chapelDoor - 19.8, .21);
  look(0, 1.34); add(80);
  walk('altar', 'chapel', galleryAxis, chapelDoor - 27, .446);
  add(102);
  return { replay: { version: 1, zone: 'vatican', start: 'square', inputs }, marks };
}

async function play(page, route) {
  const result = await page.evaluate(async ({ replay, marks }) => {
    const stamps = [], reached = [], api = window.vatican;
    let active = true;
    function observe(time) {
      if (!active) return;
      const state = api.snapshot();
      stamps.push(time);
      if (reached.length < marks.length && state.tick >= marks[reached.length].tick - 12) reached.push(state);
      requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
    const end = await api.playReplay(replay);
    active = false;
    return { reached, end, stamps };
  }, route);
  assert.equal(result.reached.length, route.marks.length);
  for (const [index, { area, name, x, y, z }] of route.marks.entries()) {
    const p = result.reached[index];
    assert.ok(p.area === area && p.grounded && Math.abs(p.y - y) < .001 && Math.hypot(p.x - x, p.z - z) < .12,
      `Missed ${name}: ${JSON.stringify(p)}`);
  }
  const intervals = result.stamps.slice(1).map((t, i) => t - result.stamps[i]);
  return { ...result, median: percentile(intervals, .5), p95: percentile(intervals, .95), worst: Math.max(...intervals) };
}

async function inspect(page, dir) {
  const captions = { navicella: /^Navicella /, chart: /Mantuae ducatus/, creation: /Creation of Adam/, altar: /Last Judgment/ };
  for (const { id } of views) {
    const position = await page.evaluate(id => {
      window.vatican.visit(id);
      window.vatican.pause(true);
      return window.vatican.snapshot();
    }, id);
    assert.ok(position.grounded, `Unsupported pose: ${id}`);
    await still(page);
    if (captions[id]) assert.match(await page.evaluate(() => window.vatican.identify()), captions[id], id);
    const frame = await page.screenshot({ path: join(dir, `${id}.png`) });
    if (['portal', 'basilica', 'crossing'].includes(id)) {
      const { data } = PNG.sync.read(frame);
      let black = 0;
      for (let j = 0; j < data.length; j += 4) if (!(data[j] || data[j + 1] || data[j + 2])) black++;
      assert.ok(black < 256, `Invalid black cutout or reflection at ${id}: ${black} pixels`);
    }
  }
  const spray = async ticks => {
    await page.evaluate(ticks => window.vatican.playReplay({
      version: 1, zone: 'vatican', start: 'fountain', inputs: [[ticks, 0, 0, 0, 0, 0]],
    }), ticks);
    return PNG.sync.read(await page.screenshot({ path: join(dir, `spray-${ticks}.png`) }));
  };
  const first = await spray(1), later = await spray(36);
  const fountain = difference(first, later, { x: 350, y: 252, w: 403, h: 235 });
  assert.ok(fountain > 2, `Static fountain: ${fountain}`);
  const obelisk = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'obelisk', inputs: [[530, 0, 1, 0, 0, 32]],
  }));
  assert.ok(obelisk.grounded && Math.abs(obelisk.z - (centre - 3.535)) < .07, `Obelisk: ${JSON.stringify(obelisk)}`);
  const wall = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'museums', inputs: [[1, 0, 0, Math.PI / 2, 0, 0], [60, 0, 1, 0, 0, 32]],
  }));
  assert.ok(wall.grounded && Math.abs(wall.x - (galleryAxis + 2.675)) < .07, `Gallery window: ${JSON.stringify(wall)}`);
  const descent = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'narthex', inputs: [[1, 0, 0, Math.PI - 1.536, -.22, 0], [760, 0, 1, 0, 0, 0]],
  }));
  assert.ok(descent.grounded && Math.abs(descent.y + elevation) < .001 && descent.z > 38,
    `Could not return down the stairs: ${JSON.stringify(descent)}`);
  const landings = [];
  for (const start of ['belfry', 'landing']) {
    const yaw = views.find(v => v.id === start).yaw;
    const end = await page.evaluate(({ start, yaw }) => window.vatican.playReplay({
      version: 1, zone: 'vatican', start, inputs: [[1, 0, 0, Math.PI - yaw, 0, 0], [1, 0, 1, 0, 0, 8], [68, 0, 1, 0, 0, 32]],
    }), { start, yaw });
    assert.ok(end.grounded && Math.abs(end.y) < .001 && end.z >= 18.45 && end.z < 18.5,
      `Unguarded ${start} edge: ${JSON.stringify(end)}`);
    landings.push(end);
  }
  return { fountain, obelisk, wall, descent, landings };
}

async function photographs(page, dir, resources) {
  await page.locator('#photo-open').click();
  const frame = page.locator('#photo-frame');
  await frame.locator('img').waitFor();
  const credit = page.locator('#photo-source');
  for (const name of ['Diliff', 'Jebulon', 'Wilfredo Rodríguez', 'Alvesgaspar', 'Tim Sackton', 'Burkhard Mücke']) {
    await frame.locator('img').waitFor();
    assert.equal(await credit.textContent(), name);
    assert.ok(await frame.locator('img').evaluate(image => image.complete && image.naturalWidth > 1000));
    await page.locator('#photo-next').click();
  }
  await page.locator('#photographs[data-panorama]').waitFor();
  assert.equal(await credit.textContent(), 'Andreas Mischok');
  const panorama = PNG.sync.read(await page.screenshot({ path: join(dir, 'square-night.png') }));
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(344, 353);
  await page.mouse.up();
  const turned = PNG.sync.read(await page.screenshot());
  assert.ok(difference(panorama, turned, { x: 520, y: 295, w: 240, h: 125 }) > 10, 'The panorama did not turn');
  await page.keyboard.press('Escape');
  await page.locator('#menu[open]').waitFor();
  assert.deepEqual(filesIn(resources), assets.map(file => basename(file)).sort());
}

async function guide(browser, url, dir) {
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  try {
    const { page, errors, resources } = await open(context, url, false, false);
    await page.screenshot({ path: join(dir, 'arrival.png') });
    await page.getByRole('button', { name: /Guide/ }).click();
    const menu = page.locator('#menu[open]');
    await menu.waitFor();
    await page.screenshot({ path: join(dir, 'guide.png') });
    await photographs(page, dir, resources);
    await page.locator('#body-motion').click();
    await page.locator('#motion').click();
    assert.equal(await page.locator('#body-motion').isDisabled(), true);
    await page.locator('#sound').click();
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true');
    await page.locator('#stops button').nth(3).click();
    await page.locator('#location').filter({ hasText: 'Sistine Chapel' }).waitFor();
    await page.keyboard.press('KeyP');
    await page.locator('#photo-frame img[alt*="Sistine Chapel"]').waitFor();
    await page.locator('#photo-plus').click();
    assert.ok(await page.locator('#photo-frame img').evaluate(img => img.getBoundingClientRect().width > innerWidth));
    await page.keyboard.press('KeyP');
    await page.locator('#hud').waitFor();
    await page.keyboard.down('KeyZ');
    try {
      await page.locator('#directions').filter({ hasText: 'The Last Judgment / Michelangelo' }).waitFor({ timeout: 5000 });
      await page.screenshot({ path: join(dir, 'detail.png') });
    } finally { await page.keyboard.up('KeyZ'); }
    await page.keyboard.down('KeyS');
    try {
      await page.locator('#directions').filter({ hasText: 'back to the Gallery of Maps' }).waitFor({ timeout: 5000 });
      await page.locator('#directions').filter({ hasText: 'doorway to the basilica' }).waitFor({ timeout: 5000 });
    } finally { await page.keyboard.up('KeyS'); }
    for (const [i, { name }] of stops.entries()) {
      await page.keyboard.press(`Digit${i + 1}`);
      await page.locator('#location').filter({ hasText: name }).waitFor();
    }
    await page.keyboard.press('Escape');
    await menu.waitFor();
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    await page.keyboard.press('KeyR');
    await page.locator('#location').filter({ hasText: stops[0].name }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function review(url, record) {
  const dir = join(root, 'vatican', runId());
  await mkdir(dir, { recursive: true });
  console.log(`Vatican evidence: ${dir}`);
  const browser = await launchReview({ headless: false });
  try {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const { page, files, bootMs, renderer, errors } = await open(context, url, true, false);
    const route = itinerary();
    const samples = await inspect(page, dir);
    const walk = await play(page, route);
    assert.deepEqual(errors, []);
    await context.close();
    await writeJson(join(dir, 'replay.json'), route.replay);
    await writeJson(join(dir, 'walk.json'), { url, files, bootMs, renderer, marks: route.marks, samples, ...walk });
    await guide(browser, url, dir);
    if (record) {
      const recording = await browser.newContext({ viewport, recordVideo: { dir, size: viewport } });
      const tour = await open(recording, url, true, false);
      assert.deepEqual(tour.files.sort(), files.sort());
      const video = tour.page.video();
      const movie = await play(tour.page, route);
      assert.deepEqual(movie.end, walk.end);
      assert.deepEqual(tour.errors, []);
      await recording.close();
      const path = join(dir, 'walk.webm');
      await rename(await video.path(), path);
      await writeJson(join(dir, 'video.json'), await probeVideo(path));
    }
    console.log(`PASS: ${walk.reached.length} continuous stops, guide, collisions, fountain. ${renderer}
Frames: median ${walk.median.toFixed(1)} ms, p95 ${walk.p95.toFixed(1)} ms, worst ${walk.worst.toFixed(1)} ms.`);
  } finally { await browser.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [url, ...flags] = process.argv.slice(2);
  assert.ok(url && flags.every(f => f === '--record'), 'Usage: npm run review:vatican -- <loopback-vatican-URL> [--record]');
  await review(url, flags.includes('--record'));
}
