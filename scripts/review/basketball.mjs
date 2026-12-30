import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import { openSport, reviewSport } from './sideline.mjs';

// The near seating tier once obscured a running match without a WebGL error.
async function checkHardwood(page) {
  const { width, height, data } = PNG.sync.read(await page.screenshot());
  let maple = 0;
  for (let y = Math.floor(height / 3); y < height * .7; y += 4)
    for (let x = Math.floor(width * .15); x < width * .85; x += 4) {
      const i = (y * width + x) * 4;
      if (data[i] > 150 && data[i + 1] > 110 && data[i] > data[i + 2] + 30) maple++;
    }
  assert.ok(maple > width * height * .002, 'The central view of the basketball court is obstructed');
}

function courtClock(page, state) {
  const step = async ms => { await page.clock.fastForward(ms); return state(); };
  async function until(condition, maxSteps, ms = 100) {
    let s = await state();
    for (let n = 0; n < maxSteps && !condition(s); n++) s = await step(ms);
    assert.ok(condition(s), `Play stalled at ${s.tick}: ${s.phase} / ${s.ball} / ${s.event}`);
    return s;
  }
  return { step, until };
}

async function checkDrives(page, state, capture, { step, until }) {
  await page.keyboard.press('b');
  assert.equal((await step(50)).view, 'Sideline');
  for (const kind of ['runner', 'layup', 'dunk']) {
    await page.keyboard.press('Space');
    await page.keyboard.down('d');
    if (kind === 'dunk') await page.keyboard.down('Shift');
    const ready = await until(s => s.preview === kind, 18);
    assert.equal((await page.locator('#shot').textContent()).toLowerCase(), kind);
    assert.ok(await page.locator('#finish-cue').isVisible());
    await capture(`${kind}-drive`);
    await page.keyboard.press('e');
    await page.keyboard.up('d');
    if (kind === 'dunk') await page.keyboard.up('Shift');
    const gather = await step(75);
    assert.equal(gather.finish, kind);
    assert.equal(gather.owner, ready.controlled);
    assert.equal(gather.charge, 0);
    assert.ok(await page.locator('#meter').isHidden());
    if (kind === 'dunk') {
      await page.keyboard.press('Escape');
      const paused = await state();
      assert.ok(paused.paused);
      assert.deepEqual(await step(150), paused);
      await page.locator('#resume').click();
    }
    const jump = await until(s => s.finishTick >= s.takeoff, 12, 50);
    assert.ok(jump.players[jump.finisher].x > ready.players[ready.controlled].x);
    await capture(`${kind}-plant`);
    const shot = await until(s => s.ball === 'shot', 18, 30);
    assert.equal(shot.event.toLowerCase(), kind);
    assert.equal(shot.owner, -1);
    assert.ok(shot.ballY > (kind === 'dunk' ? 3.1 : 2.4));
    await capture(`${kind}-release`);
    const result = await until(s => s.phase === 'basket' || s.ball === 'loose', 20);
    if (kind !== 'runner') assert.equal(result.homeScore, 2);
    await capture(`${kind}-rim`);
    if (kind === 'dunk') {
      await step(200);
      await page.keyboard.press('r');
      const replay = await until(s => s.replaying && s.finish === kind && s.finishTick >= s.takeoff, 32);
      assert.equal(replay.view, 'Baseline');
      await capture('dunk-replay');
      await page.keyboard.press('Space');
      const restored = await step(60);
      assert.equal(restored.homeScore, 2);
      assert.ok(!restored.replaying);
    }
    await page.locator('#pause').click();
    await page.locator('#new-match').click();
    const start = await step(75);
    assert.ok(start.phase === 'ready' && start.finish === 'none' && start.homeScore === 0);
  }
}

export function smokeBasketball(browser, address, dir) {
  return openSport(browser, address, 'basketball', dir, async ({ page, start, state, capture }) => {
    // Exercise the same shot cues and button edges on native GPUs and slower software renderers.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1200));
    const clock = courtClock(page, state);
    const { step, until } = clock;
    assert.equal(start.shotClock, 24 * start.hz);
    await checkHardwood(page);
    await capture('opening');
    await page.keyboard.press('Space');
    assert.equal((await step(100)).phase, 'live');
    await page.keyboard.press('c');
    assert.ok((await step(100)).screen > 0);
    await page.keyboard.press('Escape');
    const paused = await state();
    assert.ok(paused.paused && paused.clock < start.clock && paused.shotClock < start.shotClock);
    await page.keyboard.press('q');
    assert.deepEqual(await step(100), paused);
    await page.locator('#resume').click();
    await step(50);
    await page.keyboard.down('w');
    await page.keyboard.press('Space');
    await until(s => s.owner !== start.owner, 5);
    await page.keyboard.up('w');
    const catchFrame = await until(s => s.owner >= 0, 12);
    assert.ok(catchFrame.homePossession && catchFrame.owner === catchFrame.controlled && catchFrame.owner !== start.owner);
    await capture('wing');
    await page.keyboard.down('e');
    const set = await until(s => s.charge >= 30, 8);
    assert.equal(set.finish, 'none');
    assert.ok(await page.locator('#meter').isVisible());
    await page.keyboard.up('e');
    const flight = await until(s => s.ball === 'shot', 5);
    assert.ok(flight.ballY > 2 && flight.owner === -1);
    await capture('shot');
    await until(s => s.ball !== 'shot', 16);
    await capture('rim');
    await page.keyboard.press('b');
    assert.equal((await step(100)).view, 'Baseline');
    await capture('baseline');
    await page.locator('#pause').click();
    await page.locator('#new-match').click();
    const reset = await step(100);
    assert.equal(reset.phase, 'ready');
    assert.deepEqual([reset.clock, reset.shotClock, reset.homeScore, reset.awayScore, reset.owner],
      [start.clock, start.shotClock, 0, 0, start.owner]);
    await page.locator('#camera').click();
    assert.equal((await step(100)).view, 'Wide');
    await checkHardwood(page);
    await capture('wide');
    await checkDrives(page, state, capture, clock);
  }, { clock: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await reviewSport('basketball', smokeBasketball);
