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

export function smokeBasketball(browser, address, dir) {
  return openSport(browser, address, 'basketball', dir, async ({ page, start, state, wait, capture }) => {
    assert.equal(start.shotClock, 24 * start.hz);
    await checkHardwood(page);
    await capture('opening');
    await page.keyboard.press('Space');
    await wait(() => window.basketball.snapshot().phase === 'live');
    await page.keyboard.press('c');
    await wait(() => window.basketball.snapshot().screen > 0);
    await page.keyboard.press('Escape');
    const paused = await state();
    assert.ok(paused.paused && paused.clock < start.clock && paused.shotClock < start.shotClock);
    await page.keyboard.press('q');
    assert.deepEqual(await state(), paused);
    await page.locator('#resume').click();
    await page.keyboard.down('w');
    await page.keyboard.press('Space');
    await page.waitForFunction(owner => window.basketball.snapshot().owner !== owner, start.owner);
    await page.keyboard.up('w');
    await wait(() => window.basketball.snapshot().owner >= 0);
    const catchFrame = await state();
    assert.ok(catchFrame.homePossession && catchFrame.owner === catchFrame.controlled && catchFrame.owner !== start.owner);
    await capture('wing');
    await page.keyboard.down('e');
    await wait(() => window.basketball.snapshot().charge >= 30);
    await page.keyboard.up('e');
    await wait(() => window.basketball.snapshot().ball === 'shot');
    const flight = await state();
    assert.ok(flight.ballY > 2 && flight.owner === -1);
    await capture('shot');
    await wait(() => window.basketball.snapshot().ball !== 'shot');
    await capture('rim');
    await page.keyboard.press('b');
    await wait(() => window.basketball.snapshot().view === 'Baseline');
    await capture('baseline');
    await page.locator('#pause').click();
    await page.locator('#new-match').click();
    await wait(() => window.basketball.snapshot().phase === 'ready');
    const reset = await state();
    assert.deepEqual([reset.clock, reset.shotClock, reset.homeScore, reset.awayScore, reset.owner],
      [start.clock, start.shotClock, 0, 0, start.owner]);
    await page.locator('#camera').click();
    await wait(() => window.basketball.snapshot().view === 'Wide');
    await checkHardwood(page);
    await capture('wide');
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await reviewSport('basketball', smokeBasketball);
