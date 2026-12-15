import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { capture, captureStills, launchReview, openGame, restore } from './browser.mjs';
import { camera, difference, mean, rectAround, rgb } from './geometry.mjs';
import { checkGardenLight, checkOutdoorLoop, enterGardenWithKeys, transomControl } from './gardens.mjs';
import { lockedPhase } from './optics.mjs';
import { requireThat, root, runId, viewport, writeJson } from './packet.mjs';
import { galleryEntry, heritagePoses } from '../../web/src/games/lock-nine/heritage-layout.ts';
import { gardenPoses } from '../../web/src/games/lock-nine/heritage-gardens.ts';

const [url, ...flags] = process.argv.slice(2);
requireThat(url && flags.every(flag => flag === '--headless'),
  'Usage: npm run review:heritage -- <loopback-title-url> [--headless]');

function routeFrom(scene) {
  const start = scene.poses.find(pose => pose.id === scene.entrance);
  const inputs = [], marks = [];
  let [x, , z] = start.eye, yaw = start.yaw, tick = 0;
  function walk(name, targetX, targetZ, area, { sprint = false, y = 0, shower = -1 } = {}) {
    const dx = targetX - x, dz = targetZ - z;
    const nextYaw = Math.atan2(dx, -dz);
    const pace = (sprint ? 4.05 : 2.45) / 60;
    const steps = Math.round(Math.hypot(dx, dz) / pace);
    inputs.push([1, 0, 0, nextYaw - yaw, 0, 0], [steps, 0, 1, 0, 0, sprint ? 32 : 0], [12, 0, 0, 0, 0, 0]);
    tick += steps + 13;
    marks.push({ name, x: targetX, y, z: targetZ, tick, area, shower });
    x += Math.sin(nextYaw) * pace * steps;
    z -= Math.cos(nextYaw) * pace * steps;
    yaw = nextYaw;
  }
  walk('the Pump Works portal opens into the Gallery', 0, 13.41, 'gallery', { sprint: true });
  walk('the Gallery opens into the Baths', 0, 29.0, 'baths', { sprint: true });
  walk('player can wade on the pool floor', 0, 33.25, 'baths', { y: -.66 });
  walk('the submerged stairs return to the deck', 0, 29.03, 'baths');
  walk('the west deck connects around the shallow end', -5.70, 29.03, 'baths');
  walk('player reaches the Wash Court doorway', -5.70, 33.16, 'baths');
  walk('player crosses into the Wash Court', -9.60, 33.16, 'wash');
  walk('player can reach the first stall without starting it', -9.60, 28.05, 'wash');
  walk('the first shower fires when occupied', -11.18, 28.05, 'wash', { shower: 0 });
  walk('the first shower switches off on exit', -9.60, 28.05, 'wash');
  walk('player can reach the other stall', -9.60, 31.03, 'wash');
  walk('the second shower fires independently', -11.18, 31.03, 'wash', { shower: 1 });
  walk('the second shower switches off on exit', -9.60, 31.03, 'wash');
  walk('the Wash Court has a second exit', -9.60, 22.95, 'wash', { sprint: true });
  walk('the west passage returns to the Gallery', 0, 22.95, 'gallery', { sprint: true });
  walk('player can return to the Pump Works', 0, 9.40, 'works', { sprint: true });
  return { marks, replay: { version: 1, start: start.id, zone: scene.zone, inputs } };
}

function observeView() {
  const gl = WebGL2RenderingContext.prototype;
  const locations = new WeakSet();
  const { getUniformLocation, uniformMatrix4fv } = gl;
  gl.getUniformLocation = function (program, name) {
    const location = getUniformLocation.call(this, program, name);
    if (location && name === 'viewMatrix') locations.add(location);
    return location;
  };
  gl.uniformMatrix4fv = function (location, transpose, matrix, ...range) {
    if (locations.has(location) && !this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)) {
      const eye = i => -(matrix[i] * matrix[12] + matrix[i + 1] * matrix[13] + matrix[i + 2] * matrix[14]);
      window.testView = { x: eye(0), y: eye(4), z: eye(8), tilt: matrix[4], yaw: Math.atan2(-matrix[2], matrix[10]) };
    }
    return uniformMatrix4fv.call(this, location, transpose, matrix, ...range);
  };
}

async function sampleGait(page, sprint) {
  await page.keyboard.press('KeyR');
  if (sprint) await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  try {
    const frames = await page.evaluate(() => new Promise(resolve => {
      const start = performance.now(), samples = [];
      function frame(time) {
        if (time - start > 170 && window.testView) samples.push({ time, ...window.testView });
        if (time - start >= 940) resolve(samples);
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }));
    requireThat(frames.length >= 10, 'Too few rendered camera samples');
    const first = frames[0], last = frames.at(-1), y = frames.map(view => view.y);
    return {
      heightChange: Math.max(...y) - Math.min(...y),
      maxTilt: Math.max(...frames.map(view => Math.abs(view.tilt))),
      speed: Math.hypot(last.x - first.x, last.z - first.z) / ((last.time - first.time) / 1000),
    };
  } finally {
    await page.keyboard.up('KeyW');
    if (sprint) await page.keyboard.up('ShiftLeft');
  }
}

async function bodySettings(browser, base) {
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  try {
    await context.addInitScript(observeView);
    const page = await context.newPage();
    await page.goto(base.href);
    await page.locator('.station').waitFor();
    const walk = await sampleGait(page, false), sprint = await sampleGait(page, true);
    requireThat(walk.heightChange > .044 && walk.maxTilt > .008, `Walking sway is too small: ${JSON.stringify(walk)}`);
    requireThat(sprint.heightChange > .067 && sprint.maxTilt > .017, `Sprint sway is too small: ${JSON.stringify(sprint)}`);
    await page.keyboard.press('Escape');
    const setting = page.getByRole('button', { name: 'Body movement', exact: true });
    await setting.waitFor();
    assert.equal(await setting.getAttribute('aria-pressed'), 'true');
    await setting.click();
    assert.equal(await setting.getAttribute('aria-pressed'), 'false');
    await page.keyboard.press('Escape');
    const stillSprint = await sampleGait(page, true);
    requireThat(stillSprint.heightChange < .001 && stillSprint.maxTilt < .001 && Math.abs(stillSprint.speed - sprint.speed) < .14,
      `Turning off body movement must stabilize the view without slowing sprint: ${JSON.stringify(stillSprint)}`);
    const gardenEntry = await enterGardenWithKeys(page);
    await page.reload();
    await page.locator('.station').waitFor();
    await page.keyboard.press('Escape');
    await setting.waitFor();
    assert.equal(await setting.getAttribute('aria-pressed'), 'false', 'body movement preference did not persist');
    await setting.click();
    assert.equal(await setting.getAttribute('aria-pressed'), 'true');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.querySelector('#body-motion')?.getAttribute('aria-pressed') === 'false');
    assert.equal(await setting.isDisabled(), true, 'system reduced motion did not override body movement');
    await page.locator('#motion').click();
    assert.equal(await setting.getAttribute('aria-pressed'), 'true', 'the game could not override reduced motion for this title');
    await page.reload();
    await page.locator('.station').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await setting.getAttribute('aria-pressed'), 'true', 'the reduced-motion override did not persist');
    return { walk, sprint, stillSprint, gardenEntry };
  } finally { await context.close(); }
}

async function phoneControls(browser, base, dir) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 730 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce',
  });
  try {
    await context.addInitScript(observeView);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(base.href);
    const pause = page.getByRole('button', { name: 'Pause', exact: true });
    await pause.waitFor();
    assert.ok(await page.locator('#controls').isHidden(), 'Keyboard hints covered the touch controls');
    const shot = name => page.screenshot({ path: join(dir, `phone-${name}.png`), scale: 'css' });
    await shot('portrait');
    await page.locator('#touch-crouch').tap();
    await page.waitForFunction(() => window.testView.y < 1.15);
    await page.locator('#touch-crouch').tap();
    await page.waitForFunction(() => window.testView.y > 1.6);
    await page.locator('#touch-light').tap();
    await page.locator('#touch-light[aria-pressed=true]').waitFor();
    await pause.tap();
    await page.setViewportSize({ width: 844, height: 390 });
    await shot('pause');
    await page.locator('#resume').tap();

    // Turn towards the garden doors with the right thumb while the left keeps moving.
    const session = await context.newCDPSession(page);
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const left = { id: 1, x: 85, y: 290 }, run = { ...left, y: 215 }, right = { id: 2, x: 665, y: 150 };
    await touch('touchStart', left);
    await touch('touchMove', run);
    await page.waitForFunction(() => window.testView.z > 18.2);
    assert.ok(await page.evaluate(() => Math.abs(window.testView.y - 1.65) < .001),
      'Reduced motion did not steady a touch sprint');
    await touch('touchStart', run, right);
    await touch('touchMove', run, { ...right, x: 294, y: 164 });
    await page.waitForFunction(() => window.testView.x > 2.3);
    await touch('touchCancel');
    await page.locator('#stick').waitFor({ state: 'hidden' });
    const door = page.getByRole('button', { name: 'Open garden doors', exact: true });
    await door.waitFor();
    await shot('door');
    await door.tap();
    await page.getByRole('button', { name: 'Close garden doors', exact: true }).waitFor();
    const jump = await page.locator('#touch-jump').boundingBox();
    assert.ok(jump, 'The jump button disappeared after opening the garden doors');
    await touch('touchStart', left);
    await touch('touchMove', run);
    await page.locator('#station-label').filter({ hasText: 'CANAL GARDENS' }).waitFor();
    await touch('touchStart', run, { id: 2, x: jump.x + jump.width / 2, y: jump.y + jump.height / 2 });
    await page.waitForFunction(() => window.testView.y > 1.83);
    await touch('touchEnd');
    const arrival = await page.evaluate(() => ({ ...window.testView, locked: !!document.pointerLockElement }));
    assert.ok(arrival.x > 3.9 && !arrival.locked, 'Touch controls did not cross the threshold without pointer lock');
    await pause.tap();
    await page.locator('#reset').tap();
    await page.locator('#station-label').filter({ hasText: 'THE WATER GALLERY' }).waitFor();
    assert.deepEqual(errors, []);
    return arrival;
  } finally { await context.close(); }
}

async function motionPixels(page, dir, subject, pose, clip, movesWhenReduced) {
  await restore(page);
  async function sample(name, reducedMotion, phase) {
    await page.emulateMedia({ reducedMotion });
    await page.evaluate(async ({ pose, phase }) => {
      window.lockNine.setPose(pose);
      await window.lockNine.setDiagnostics({ phase });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, { pose, phase });
    const first = await page.screenshot({ clip, path: join(dir, `${subject}-${name}-a.png`) });
    const tick = await page.evaluate(() => window.lockNine.snapshot().tick);
    await page.waitForFunction(t => window.lockNine.snapshot().tick >= t + 13, tick);
    const second = await page.screenshot({ clip, path: join(dir, `${subject}-${name}-b.png`) });
    const a = PNG.sync.read(first).data, b = PNG.sync.read(second).data;
    let changed = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) >= 6) changed++;
    }
    return changed;
  }
  const reduced = await sample('reduced', 'reduce', null);
  const full = await sample('full', 'no-preference', null);
  const locked = await sample('locked', 'reduce', lockedPhase);
  requireThat((movesWhenReduced ? reduced > 900 : reduced === 0) && full > 900 && locked === 0,
    `Unexpected ${subject} motion: ${JSON.stringify({ reduced, full, locked })}`);
  return { reduced, full, locked, clip };
}

async function galleryBounce(game, dir) {
  const cam = camera({ ...game.info.scene, poses: heritagePoses }, galleryEntry.id);
  const receiver = rectAround(cam.project([1.77, 4.2, 25.76]), 9);
  const control = transomControl(cam);
  async function take(label, gi) {
    const shot = await capture(game.page, dir, `gallery-${label}.png`, galleryEntry.id, { phase: lockedPhase, gi });
    return shot.image;
  }
  const on = await take('bounce', true), off = await take('sky-only', false), restored = await take('restored', true);
  const wall = [on, off, restored].map(img => mean(rgb(img, receiver)));
  const windowChange = difference(on, off, control);
  requireThat(wall[0] - wall[1] > 5 && difference(on, restored, receiver) < 1 && windowChange < 2,
    `Gallery bounce must reveal the plaster without lifting the window: wall=${wall}, glass delta=${windowChange}`);
  return { receiver, control, wall, windowChange };
}

async function poolWake(game, dir) {
  const { page, info } = game;
  await restore(page);
  const start = heritagePoses.find(p => p.id === 'baths-entry');
  const walk = [[1, 0, 0, Math.PI - start.yaw, -start.pitch, 0], [157, 0, 1, 0, 0, 0],
    [10, 0, 0, Math.PI / 10, -.081, 0]];
  const rest = [150, 0, 0, 0, 0, 0];
  async function take(name, inputs) {
    const replay = { version: 1, zone: info.scene.zone, start: start.id, inputs };
    const end = await page.evaluate(input => window.lockNine.playReplay(input), replay);
    const image = PNG.sync.read(await page.screenshot({ path: join(dir, `wade-${name}.png`) }));
    return { replay, end, image };
  }
  // Move the same wait to the beginning, matching the final pose, tick and ambient wave phase.
  const settled = await take('settled', [...walk, rest]);
  const fresh = await take('fresh', [rest, ...walk]);
  assert.deepEqual(fresh.end, settled.end, 'The wading comparison did not end on the same tick and pose');
  requireThat(fresh.end.grounded && fresh.end.y < -.6, 'Player did not reach the teaching pool floor');
  const crop = { x: 290, y: 360, w: 680, h: 240 };
  const delta = difference(fresh.image, settled.image, crop);
  requireThat(delta > 1.5, `Player wakes were not visible against the ambient waves: ${delta}`);
  return { settled: settled.replay, fresh: fresh.replay, end: fresh.end, crop, delta };
}

async function gaugeMovement(game, dir) {
  const { page, info } = game;
  await restore(page);
  const pose = 'intake-gauge';
  const cam = camera({ ...info.scene, poses: heritagePoses }, pose);
  const pointer = rectAround(cam.project([-.34, 2.079, -3.793]), 26);
  const idle = await capture(page, dir, 'gauge-standby.png', pose);
  const replay = page.evaluate(({ zone, hydraulics }) => {
    const api = window.lockNine;
    const done = api.playReplay({ version: 1, zone, start: 'relay',
      inputs: [[1, 0, 0, 0, 0, 1], [hydraulics.fillTicks + 4, 0, 0, 0, 0, 0]] });
    api.setPose('intake-gauge');
    return done;
  }, info.scene);
  await page.waitForFunction(() => window.lockNine.snapshot().fill >= .5);
  const primed = PNG.sync.read(await page.screenshot({ path: join(dir, 'gauge-filling.png') }));
  assert.equal((await replay).fill, 1, 'The intake did not reach regulation level');
  const regulated = PNG.sync.read(await page.screenshot({ path: join(dir, 'gauge-return.png') }));
  const rise = difference(idle.image, primed, pointer), settle = difference(primed, regulated, pointer);
  requireThat(rise > 1 && settle > 1, `The pump dial did not move through filling and recirculation: ${rise}/${settle}`);
  return { pose, pointer, rise, settle };
}

async function checkGraphicsFailure(browser, base, failure, expected) {
  const context = await browser.newContext({ viewport });
  try {
    await context.addInitScript(failure => {
      const gl = WebGL2RenderingContext.prototype;
      if (failure === 'shader') {
        const source = gl.shaderSource;
        gl.shaderSource = function (shader, text) {
          return source.call(this, shader, text.includes('float bedHit(') ? `${text}\ninvalid_test_shader` : text);
        };
      } else {
        gl.clientWaitSync = function () {
          const loss = this.getExtension('WEBGL_lose_context');
          if (!loss) throw new Error('Cannot simulate WebGL context loss.');
          loss.loseContext();
          return this.WAIT_FAILED;
        };
      }
    }, failure);
    const page = await context.newPage();
    const errors = [];
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(base.href);
    const status = page.locator('#status[data-error]');
    await status.waitFor({ timeout: 20_000 });
    // Let any queued context-loss event finish before checking the final startup message.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.match(await status.textContent(), expected);
    assert.ok(errors.some(message => expected.test(message)), 'The startup failure was not logged');
    assert.doesNotMatch(errors.join('\n'), /Graphics warm-up (did not finish|timed out)/);
    assert.equal(await page.locator('#view').getAttribute('data-loading'), '');
  } finally { await context.close(); }
}

function frameStats(times) {
  const intervals = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b);
  return { count: intervals.length,
    median: intervals[Math.floor(intervals.length / 2)], p95: intervals[Math.ceil(intervals.length * .95) - 1],
    worst: intervals.at(-1), over100: intervals.filter(ms => ms > 100).length };
}

const launchMode = flags.includes('--headless') ? 'headless' : 'headed';
const dir = join(root, 'heritage', runId());
const browser = await launchReview({ headless: launchMode === 'headless' });
try {
  const game = await openGame(browser, url, { stage: 'dressed', launchMode });
  await game.page.emulateMedia({ reducedMotion: 'no-preference' });
  await restore(game.page);
  await game.page.keyboard.down('ShiftLeft');
  await game.page.keyboard.down('KeyW');
  await game.page.waitForFunction(() => window.lockNine.snapshot().sprinting);
  await game.page.keyboard.up('ShiftLeft');
  await game.page.waitForFunction(() => !window.lockNine.snapshot().sprinting);
  await game.page.keyboard.up('KeyW');

  const { replay, marks } = routeFrom(game.info.scene);
  const observed = await game.page.evaluate(async replay => {
    const api = window.lockNine, frames = [];
    let running = true;
    const watch = time => {
      if (!running) return;
      frames.push({ time, ...api.snapshot(), ...api.heritage() });
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    const end = await api.playReplay(replay);
    running = false;
    return { frames, end };
  }, replay);
  const reached = marks.map(mark => {
    const actual = observed.frames.find(s => Math.abs(s.tick - mark.tick) <= 8 && s.area === mark.area &&
      s.shower === mark.shower && s.grounded && Math.abs(s.y - mark.y) < .02 &&
      Math.hypot(s.x - mark.x, s.z - mark.z) < .25);
    requireThat(actual, `Heritage route failed near tick ${mark.tick}: ${mark.name}`);
    return { ...mark, actual };
  });
  const barrier = await game.page.evaluate(zone => window.lockNine.playReplay({
    version: 1, zone, start: 'baths-window',
    inputs: [[1, 0, 1, 0, 0, 8], [90, 0, 1, 0, 0, 32]],
  }), game.info.scene.zone);
  requireThat(barrier.grounded && barrier.x >= 6.9 && barrier.x < 7.3 && Math.abs(barrier.y) < .001,
    `The bathing hall window did not stop the player on the deck: ${JSON.stringify(barrier)}`);

  const frameMs = frameStats(observed.frames.map(mark => mark.time));
  await mkdir(dir, { recursive: true });
  const garden = await checkOutdoorLoop(game, dir);
  garden.frameMs = frameStats(garden.times);
  garden.lighting = await checkGardenLight(game, dir, lockedPhase);
  const wake = await poolWake(game, dir);
  const showerPixels = await motionPixels(game.page, dir, 'shower', 'wash-stall',
    { x: 340, y: 80, width: 580, height: 600 }, true);
  garden.falls = await motionPixels(game.page, dir, 'falls', 'vale-grotto',
    { x: 435, y: 204, width: 300, height: 353 }, true);
  garden.armillary = await motionPixels(game.page, dir, 'armillary', 'vale-hall',
    { x: 473, y: 8, width: 330, height: 331 }, false);
  const bounce = await galleryBounce(game, dir);
  const gauge = await gaugeMovement(game, dir);
  const interiors = heritagePoses.map(p => p.id), gardens = gardenPoses.map(p => p.id);
  const vale = ['vale-entry', 'vale-court', 'vale-falls', 'vale-grotto', 'vale-hall', 'vale-return', 'vale-arcade', 'vale-dial'];
  const stills = await captureStills(game, dir, [...interiors, ...gardens, ...vale], lockedPhase);
  requireThat(game.errors.length === 0, `Heritage browser errors: ${game.errors.join('; ')}`);
  await game.context.close();
  const gait = await bodySettings(browser, game.base);
  const touch = await phoneControls(browser, game.base, dir);
  await checkGraphicsFailure(browser, game.base, 'shader', /could not compile a game shader/);
  await checkGraphicsFailure(browser, game.base, 'context', /lost its WebGL context/);
  const { browser: product, renderer, preset } = game.info;
  await writeJson(join(dir, 'heritage.json'), {
    url, product, renderer, preset, launchMode, reached, barrier, motionSettings: 'PASS', keyboardSprint: 'PASS',
    graphicsStartupErrors: 'PASS', touch,
    route: replay, frames: observed.frames, frameMs, stills, showerPixels, gait, wake, bounce, gauge, garden,
  });
  console.log(`PASS: phone controls, both garden doors, two-way bridge gate, Starfall Vale loop, gallery bounce, player wakes, wading/exit, window collision, visible shower flow, and walk/run motion.
Heritage route: ${frameMs.median.toFixed(1)} ms median / ${frameMs.p95.toFixed(1)} ms p95 / ${frameMs.worst.toFixed(1)} ms worst (${frameMs.count} frames).
Gardens: ${garden.frameMs.median.toFixed(1)} ms median / ${garden.frameMs.p95.toFixed(1)} ms p95 / ${garden.frameMs.worst.toFixed(1)} ms worst (${garden.frameMs.count} frames).
Evidence: ${dir}/heritage.json`);
} finally {
  await browser.close();
}
