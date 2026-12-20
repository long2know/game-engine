import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { openSport, reviewSport } from './sideline.mjs';

export function smokeSoccer(browser, address, dir) {
  return openSport(browser, address, 'soccer', dir, async ({ page, start, state, wait, capture }) => {
    assert.equal(start.restart, 'Kickoff');
    assert.equal(start.players.filter(p => p.role === 'GK').length, 2);
    await capture('kickoff');
    await page.keyboard.press('Space');
    await wait(() => {
      const s = window.soccer.snapshot();
      return s.phase === 'live' && s.owner >= 0;
    });
    await page.keyboard.press('Escape');
    const paused = await state();
    assert.ok(paused.paused && paused.clock < start.clock && paused.owner !== start.owner);
    await page.keyboard.press('ArrowUp');
    assert.deepEqual(await state(), paused, 'Paused soccer game advanced');
    await page.locator('#resume').click();
    await page.keyboard.down('d');
    await page.keyboard.down('Shift');
    await page.keyboard.press('q');
    await page.waitForFunction(({ owner, x }) => {
      const s = window.soccer.snapshot();
      return s.phase === 'live' && s.ballX > x + 2 && s.lastTouch === owner && s.target >= 0;
    }, { owner: paused.owner, x: paused.ballX });
    await capture('through');
    await page.keyboard.up('d');
    await page.keyboard.up('Shift');
    await page.keyboard.press('b');
    await wait(() => window.soccer.snapshot().view === 'End');
    await capture('end');
    await page.locator('#pause').click();
    await page.locator('#new-match').click();
    await wait(() => window.soccer.snapshot().phase === 'ready');
    const reset = await state();
    assert.deepEqual([reset.ballX, reset.ballZ, reset.clock, reset.owner],
      [start.ballX, start.ballZ, start.clock, start.owner], 'Soccer restart retained play state');
    await page.locator('#camera').click();
    await wait(() => window.soccer.snapshot().view === 'Wide');
    await capture('wide');
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await reviewSport('soccer', smokeSoccer);
