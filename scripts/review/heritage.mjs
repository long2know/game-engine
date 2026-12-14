import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { captureStills, launchReview, openGame, restore } from './browser.mjs';
import { lockedPhase } from './optics.mjs';
import { requireThat, root, runId, viewport, writeJson } from './packet.mjs';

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
    if (locations.has(location)) {
      const eye = i => -(matrix[i] * matrix[12] + matrix[i + 1] * matrix[13] + matrix[i + 2] * matrix[14]);
      window.testView = { x: eye(0), y: eye(4), z: eye(8), tilt: matrix[4] };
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
    return { walk, sprint, stillSprint };
  } finally { await context.close(); }
}

async function showerMotion(page, dir) {
  await restore(page);
  const clip = { x: 340, y: 80, width: 580, height: 600 };
  async function sample(name, reducedMotion, phase) {
    await page.emulateMedia({ reducedMotion });
    await page.evaluate(async phase => {
      window.lockNine.setPose('wash-stall');
      await window.lockNine.setDiagnostics({ phase });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, phase);
    const first = await page.screenshot({ clip, path: join(dir, `shower-${name}-a.png`) });
    const tick = await page.evaluate(() => window.lockNine.snapshot().tick);
    await page.waitForFunction(t => window.lockNine.snapshot().tick >= t + 13, tick);
    const second = await page.screenshot({ clip, path: join(dir, `shower-${name}-b.png`) });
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
  requireThat(reduced > 900 && full > 900 && locked === 0,
    `Shower flow must visibly animate in both settings and hold a locked proof: ${JSON.stringify({ reduced, full, locked })}`);
  return { reduced, full, locked, clip };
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

const launchMode = flags.includes('--headless') ? 'headless' : 'headed';
const dir = join(root, 'heritage', runId());
const browser = await launchReview({ headless: launchMode === 'headless' });
try {
  const game = await openGame(browser, url, { stage: 'dressed', launchMode });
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

  const intervals = observed.frames.slice(1).map((mark, i) => mark.time - observed.frames[i].time).sort((a, b) => a - b);
  const frameMs = { count: intervals.length,
    median: intervals[Math.floor(intervals.length / 2)], p95: intervals[Math.ceil(intervals.length * .95) - 1],
    worst: intervals.at(-1), over100: intervals.filter(ms => ms > 100).length };
  await mkdir(dir, { recursive: true });
  const showerPixels = await showerMotion(game.page, dir);
  const stills = await captureStills(game, dir, ['gallery-entry', 'gallery-vault', 'gallery-exhibit', 'gallery-window',
    'baths-entry', 'baths-reverse', 'baths-window', 'baths-south', 'wash-entry', 'wash-stall'], lockedPhase);
  requireThat(game.errors.length === 0, `Heritage browser errors: ${game.errors.join('; ')}`);
  await game.context.close();
  const gait = await bodySettings(browser, game.base);
  await checkGraphicsFailure(browser, game.base, 'shader', /could not compile a game shader/);
  await checkGraphicsFailure(browser, game.base, 'context', /lost its WebGL context/);
  const { browser: product, renderer, preset } = game.info;
  await writeJson(join(dir, 'heritage.json'), {
    url, product, renderer, preset, launchMode, reached, barrier, motionSettings: 'PASS', keyboardSprint: 'PASS',
    graphicsStartupErrors: 'PASS',
    route: replay, frames: observed.frames, frameMs, stills, showerPixels, gait,
  });
  console.log(`PASS: both directions, wading/exit, window collision, visible shower flow, and distinct walk/run camera motion.
Heritage route: ${frameMs.median.toFixed(1)} ms median / ${frameMs.p95.toFixed(1)} ms p95 / ${frameMs.worst.toFixed(1)} ms worst (${frameMs.count} frames).
Evidence: ${dir}/heritage.json`);
} finally {
  await browser.close();
}
