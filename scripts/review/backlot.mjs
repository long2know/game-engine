import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { launchReview, loopback } from './browser.mjs';
import { difference } from './geometry.mjs';
import { root, runId, viewport, writeJson } from './packet.mjs';
import { stageZ } from '../../web/src/games/vatican/backlot/plan.ts';

const url = loopback(process.argv[2]);
assert.ok(url.pathname.endsWith('/rome/'), 'Expected a mounted Rome URL ending in /rome/');
url.searchParams.set('demo', 'backlot');
url.searchParams.set('review', '1');
const dir = join(root, 'backlot', runId());
await mkdir(dir, { recursive: true });
console.log('Backlot evidence:', dir);
const wait = ticks => [ticks, 0, 0, 0, 0, 0];
const forward = (ticks, pedal = 1) => [ticks, 0, pedal, 0, 0, 0];
const action = (key, ticks = 1) => [ticks, 0, 0, 0, 0, key];
const run = ticks => [ticks, 0, 1, 0, 0, 32];
const door = [action(128), wait(55)];
const through = [...door, forward(345), action(8, 144)];
const browser = await launchReview({ headless: false });
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [], shots = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', req => errors.push(req.url()));
  page.on('response', res => {
    if (!res.ok() || !res.url().startsWith(url.origin + url.pathname) || /\/streets-[^/]+\.json$/.test(res.url()))
      errors.push(`${res.status()}: ${res.url()}`);
  });
  await page.goto(url.href);
  await page.waitForFunction(() => window.vatican || document.querySelector('#loading[data-error]'), null, { timeout: 55000 });
  assert.deepEqual(errors, []);
  assert.ok(await page.locator('#loading').isHidden(), await page.locator('#status').textContent());
  async function shot(name, inputs, start = 'backlot', mode = 'chase') {
    const replay = { version: 1, zone: 'backlot', start, inputs };
    const result = await page.evaluate(async ({ replay, mode }) => {
      const api = window.vatican;
      api.setCamera(mode);
      const state = await api.playReplay(replay);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const gl = document.querySelector('#view').getContext('webgl2');
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('Backlot WebGL failure');
      return { ...state, ...api.street() };
    }, { replay, mode });
    assert.ok(result.grounded && result.area === 'backlot', name);
    const image = await page.screenshot({ path: join(dir, `${name}.png`) });
    assert.deepEqual(errors, []);
    shots.push({ name, replay, mode, result });
    return { ...result, image };
  }
  const ready = await shot('intact', [wait(2)]);
  assert.ok(ready.car.available && !ready.car.occupied);
  const building = await shot('building', [run(216)], 'backlot', 'first');
  const walk = await shot('blocked', [run(514)]);
  assert.ok(walk.z > stageZ && walk.z < stageZ + .6 && !Object.keys(walk.fractures).length);
  const slow = await shot('crack', [...door, forward(389, .17), wait(47)]);
  const mark = slow.fractures['front-2'];
  assert.ok(mark.damage > 0 && mark.damage < 1 && slow.car.speed === 0 && slow.z > stageZ);
  const front = await shot('break', [...door, forward(191)]);
  assert.deepEqual(Object.keys(front.fractures).sort(), ['front-2', 'front-2-loft']);
  assert.ok(front.car.speed > 0 && front.fractures['front-2'].damage === 1 && front.z < stageZ &&
    front.eye[2] > stageZ + 4, 'The front wall blocked either the car or the chase camera');
  const collapse = await shot('collapse', [...door, forward(230)], 'backlot', 'overhead');
  assert.ok(collapse.fractures['rear-2'].tick === collapse.fractures['roof-2'].tick);
  const exit = await shot('clear', through);
  assert.ok(exit.car.driving && exit.car.speed === 0 && exit.z < stageZ - 31);
  assert.deepEqual(Object.keys(exit.fractures).sort(),
    ['crate-3', 'fence-3', 'front-2', 'front-2-loft', 'rear-2', 'rear-2-loft', 'roof-2']);
  // Return along the same line that stopped the pedestrian, then look back
  // from within 5 cm of the intact view, without resetting the set.
  const back = await shot('walk-back', [...through, ...door, [1, 0, 0, Math.PI / 2, 0, 0], run(975),
    [1, 0, 0, -Math.PI, .094, 0]], 'backlot', 'first');
  assert.ok(!back.car?.driving && back.z > stageZ + 12 && Math.abs(back.x - walk.x) < .01);
  assert.deepEqual(back.fractures, exit.fractures);
  assert.ok(back.eye.every((x, i) => Math.abs(x - building.eye[i]) < .05));
  const before = PNG.sync.read(building.image), after = PNG.sync.read(back.image);
  const change = x => difference(before, after, { x, y: 183, w: 116, h: 179 });
  const gap = change(640), shop = change(438);
  assert.ok(gap > 24 && gap > 2 * shop, `Missing visible gap or destroyed neighbour: ${gap} vs ${shop}`);
  const bike = await shot('bike', [action(64), forward(320)], 'bike');
  assert.ok(bike.scooter.riding && bike.fractures['crate-1'].damage === 1 &&
    bike.fractures['front-1'].damage === 1 && bike.fractures['rear-1'].damage < 1 && !bike.fractures['roof-1']);
  const reset = await shot('reset', [wait(2)]);
  assert.deepEqual(reset.fractures, {});
  const drift = difference(PNG.sync.read(ready.image), PNG.sync.read(reset.image), { x: 0, y: 0, w: viewport.width, h: viewport.height });
  assert.ok(drift < .1, `Reset left a visible change: ${drift}`);
  await writeJson(join(dir, 'takes.json'), { url: url.href, shots, gap, shop, drift });
  console.log('PASS: intact collision, cracking, partial and full collapse, drive, walk back, bike and reset.');
} finally { await browser.close(); }
