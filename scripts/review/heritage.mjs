import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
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

async function bodySettings(browser, base) {
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  try {
    const page = await context.newPage();
    await page.goto(base.href);
    await page.waitForFunction(() => document.getElementById('objective')?.textContent?.includes('Cypress Baths ahead'));
    await page.keyboard.press('Escape');
    const setting = page.getByRole('button', { name: 'Body movement', exact: true });
    await setting.waitFor();
    assert.equal(await setting.getAttribute('aria-pressed'), 'true');
    await setting.click();
    assert.equal(await setting.getAttribute('aria-pressed'), 'false');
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
  const stills = await captureStills(game, dir, ['gallery-entry', 'gallery-vault', 'gallery-exhibit', 'gallery-window',
    'baths-entry', 'baths-reverse', 'baths-window', 'baths-south', 'wash-entry', 'wash-stall'], lockedPhase);
  requireThat(game.errors.length === 0, `Heritage browser errors: ${game.errors.join('; ')}`);
  await game.context.close();
  await bodySettings(browser, game.base);
  const { browser: product, renderer, preset } = game.info;
  await writeJson(join(dir, 'heritage.json'), {
    url, product, renderer, preset, launchMode, reached, barrier, motionSettings: 'PASS', keyboardSprint: 'PASS',
    route: replay, frames: observed.frames, frameMs, stills,
  });
  console.log(`PASS: both directions, wading/exit, both showers, window collision, live sprint and motion settings.
Heritage route: ${frameMs.median.toFixed(1)} ms median / ${frameMs.p95.toFixed(1)} ms p95 / ${frameMs.worst.toFixed(1)} ms worst (${frameMs.count} frames).
Evidence: ${dir}/heritage.json`);
} finally {
  await browser.close();
}
