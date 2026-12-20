import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { launchReview, loopback } from './browser.mjs';
import { difference } from './geometry.mjs';
import { root, runId, viewport, writeJson } from './packet.mjs';
import { height, wetness } from '../../web/src/games/vatican/rome/country/plan.ts';

const url = loopback(process.argv[2]);
assert.ok(url.pathname.endsWith('/rome/'), 'Expected a mounted Rome URL ending in /rome/');
url.searchParams.set('demo', 'horse');
url.searchParams.set('review', '1');
const dir = join(root, 'country', runId());
await mkdir(dir, { recursive: true });
console.log('Riding evidence:', dir);

const wait = ticks => [ticks, 0, 0, 0, 0, 0];
const gallop = (ticks, turn = 0) => [ticks, turn, 1, 0, 0, 32];
const toggle = [1, 0, 0, 0, 0, 64], stop = [190, 0, 0, 0, 0, 8];
const browser = await launchReview({ headless: false });
try {
  const errors = [], shots = [];
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => errors.push(request.url()));
  page.on('response', response => {
    if (!response.ok() || !response.url().startsWith(url.origin + url.pathname) || /\/streets-[^/]+\.json$/.test(response.url()))
      errors.push(`${response.status()}: ${response.url()}`);
  });
  await page.goto(url.href);
  await page.waitForFunction(() => window.vatican || document.querySelector('#loading[data-error]'), null, { timeout: 55000 });
  assert.deepEqual(errors, []);
  assert.ok(await page.locator('#loading').isHidden(), await page.locator('#status').textContent());
  async function shot(name, inputs, mode = 'chase') {
    const replay = { version: 1, zone: 'country', start: 'horse', inputs };
    const result = await page.evaluate(async ({ replay, mode }) => {
      const api = window.vatican;
      api.setCamera(mode);
      const end = await api.playReplay(replay);
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const gl = document.querySelector('#view').getContext('webgl2');
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('Countryside WebGL failure');
      return { ...end, ...api.street() };
    }, { replay, mode });
    assert.deepEqual(errors, []);
    assert.ok(result.grounded && result.area === 'country' && result.horse && !result.scooter && !result.cars.length, name);
    const { horse } = result;
    assert.ok(Math.abs(horse.y - height(horse.x, horse.z)) < .001, `Floating mount at ${name}`);
    assert.ok(Math.abs(horse.mud - wetness(horse.x, horse.z)) < .001, `Wrong surface at ${name}`);
    assert.equal(result.avatar, mode !== 'first', `Unexpected camera obstruction at ${name}`);
    shots.push({ name, mode, replay, result });
    const image = await page.screenshot({ path: join(dir, `${name}.png`) });
    return { ...result, image };
  }
  const approach = await shot('stables', [wait(2)]);
  assert.ok(!approach.horse.riding && approach.horse.canMount);
  const parked = await shot('saddle', [toggle, wait(5)], 'first');
  const later = await shot('breeze', [toggle, wait(87)], 'first');
  assert.ok(parked.horse.riding && parked.horse.canDismount && later.horse.distance === 0);
  const wind = difference(PNG.sync.read(parked.image), PNG.sync.read(later.image), { x: 38, y: 418, w: 296, h: 160 });
  assert.ok(wind > 1, `No visible wind over the meadow: ${wind}`);
  const trot = await shot('trot', [toggle, [96, 0, 1, 0, 0, 0]]);
  assert.ok(trot.horse.speed > 4 && trot.horse.mud === 0 && trot.hoofbeats > 0);
  const fast = await shot('approach', [toggle, gallop(117)], 'first');
  assert.ok(fast.horse.speed > 10 && fast.horse.mud === 0 && !fast.spray);
  const turn = await shot('mud', [toggle, gallop(175), gallop(20, 1)]);
  assert.ok(turn.horse.mud > .9 && turn.horse.speed < fast.horse.speed && turn.horse.slip < -1 &&
    turn.spray > 0 && turn.hoofbeats > fast.hoofbeats && !turn.horse.canDismount, 'Missing mud response');
  await shot('hoofprints', [toggle, gallop(183), [1, 0, 1, -1.54, .108, 32]]);
  const halt = [toggle, gallop(150), stop];
  const dismount = await shot('on-foot', [...halt, toggle]);
  assert.ok(!dismount.horse.riding && dismount.horse.canMount && !dismount.spray);
  const returned = await shot('remount', [...halt, toggle, wait(3), toggle], 'overhead');
  assert.ok(returned.horse.riding && returned.horse.distance === dismount.horse.distance &&
    returned.horse.z === dismount.horse.z && returned.horse.z < approach.horse.z - 24);
  const fence = await shot('fence', [toggle, [27, 1, 0, 0, 0, 0], gallop(150)]);
  assert.ok(fence.horse.speed === 0 && fence.x > 4 && fence.x < 5.8, 'Crossed the paddock rails');
  const reset = await shot('reset', [wait(2)]);
  assert.deepEqual(reset.horse, approach.horse);
  assert.equal(reset.hoofbeats + reset.spray, 0);
  assert.deepEqual(errors, []);
  await writeJson(join(dir, 'ride.json'), { url: url.href, shots, wind });
  console.log('PASS: breeze, saddle, trot, gallop, wet turn, tracks, dismount, remount, fence and reset.');
} finally { await browser.close(); }
