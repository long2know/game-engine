import assert from 'node:assert/strict';
import { mkdir, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import { launchReview, loopback } from './browser.mjs';
import { difference, percentile } from './geometry.mjs';
import { probeVideo } from './play.mjs';
import { root, runId, viewport, writeJson } from './packet.mjs';
import { stops, views } from '../../web/src/games/vatican/route.ts';

const still = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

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
  assert.equal(files.filter(file => file.endsWith('.webp')).length, 32, 'Not all the frescoes were fetched');
  assert.ok(!files.some(file => /^\/(scene|bake|lock-nine)\//.test(file.slice(url.origin.length + url.pathname.length - 1))));
  const renderer = await page.evaluate(() => {
    const gl = document.querySelector('#view').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (gl.isContextLost()) throw new Error('WebGL context lost');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  return { page, errors, files, bootMs, renderer };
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
  function walk(name, area, east, south, elevation) {
    const dx = east - x, dz = south - z;
    look(Math.atan2(dx, -dz), elevation);
    const duration = Math.hypot(dx, dz) * 60 / 4.05;
    add(Math.ceil(duration), duration / Math.ceil(duration));
    x = east; z = south;
    add(18);
    marks.push({ name, area, x, z, tick });
  }
  add(73);
  walk('central approach', 'square', 0, 28, .21);
  walk('nave', 'basilica', 0, -8, .18);
  walk('crossing', 'basilica', 0, -52, .36);
  look(0, 1.37); add(68);
  walk('east arcade', 'basilica', 0, -24, .14);
  walk('sculptures', 'museums', 30, -24, .09);
  walk('vestibule exit', 'museums', 49, -24, .13);
  walk('maps', 'museums', 49, -53.7, .22);
  look(-1.51, .2); add(47);
  walk('chapel entrance', 'chapel', 49, -102, .25);
  walk('beyond marble screen', 'chapel', 49, -115.8, .25);
  look(0, 1.34); add(80);
  walk('altar', 'chapel', 49, -124, .52);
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
  for (const [index, { area, name, x, z }] of route.marks.entries()) {
    const p = result.reached[index];
    assert.ok(p.area === area && p.grounded && Math.abs(p.y) < .001 && Math.hypot(p.x - x, p.z - z) < .12,
      `Missed ${name}: ${JSON.stringify(p)}`);
  }
  const intervals = result.stamps.slice(1).map((t, i) => t - result.stamps[i]);
  return { ...result, median: percentile(intervals, .5), p95: percentile(intervals, .95), worst: Math.max(...intervals) };
}

async function inspect(page, dir) {
  for (const { id } of views) {
    const position = await page.evaluate(id => {
      window.vatican.visit(id);
      window.vatican.pause(true);
      return window.vatican.snapshot();
    }, id);
    assert.ok(position.grounded, `Unsupported pose: ${id}`);
    await still(page);
    await page.screenshot({ path: join(dir, `${id}.png`) });
  }
  const spray = async ticks => {
    await page.evaluate(ticks => window.vatican.playReplay({
      version: 1, zone: 'vatican', start: 'fountain', inputs: [[ticks, 0, 0, 0, 0, 0]],
    }), ticks);
    return PNG.sync.read(await page.screenshot({ path: join(dir, `spray-${ticks}.png`) }));
  };
  const first = await spray(1), later = await spray(36);
  const fountain = difference(first, later, { x: 245, y: 225, w: 415, h: 372 });
  assert.ok(fountain > 2, `Static fountain: ${fountain}`);
  const obelisk = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'square', inputs: [[250, 0, -1, 0, 0, 0]],
  }));
  assert.ok(obelisk.grounded && obelisk.z > 83.9 && obelisk.z < 84.3, `Obelisk: ${JSON.stringify(obelisk)}`);
  const wall = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'museums', inputs: [[1, 0, 0, Math.PI / 2, 0, 0], [153, 0, 1, 0, 0, 32]],
  }));
  assert.ok(wall.grounded && wall.x > 55 && wall.x < 55.6, `Gallery window: ${JSON.stringify(wall)}`);
  return { fountain, obelisk, wall };
}

async function guide(browser, url, dir) {
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  try {
    const { page, errors } = await open(context, url, false, false);
    await page.screenshot({ path: join(dir, 'arrival.png') });
    await page.getByRole('button', { name: /Guide/ }).click();
    const menu = page.getByRole('dialog');
    await menu.waitFor();
    await page.screenshot({ path: join(dir, 'guide.png') });
    await page.locator('#body-motion').click();
    await page.locator('#motion').click();
    assert.equal(await page.locator('#body-motion').isDisabled(), true);
    await page.locator('#sound').click();
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true');
    await page.locator('#stops button').nth(3).click();
    await page.locator('#location').filter({ hasText: 'Sistine Chapel' }).waitFor();
    await page.keyboard.down('KeyZ');
    try {
      await page.locator('#directions').filter({ hasText: 'The Last Judgment / Michelangelo' }).waitFor({ timeout: 5000 });
      await page.screenshot({ path: join(dir, 'detail.png') });
    } finally { await page.keyboard.up('KeyZ'); }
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
