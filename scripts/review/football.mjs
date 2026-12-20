import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { openSport, reviewSport } from './sideline.mjs';

export function smokeFootball(browser, address, dir) {
  return openSport(browser, address, 'football', dir, async ({ page, start, state, wait, capture }) => {
    const space = () => page.keyboard.press('Space');
    async function receive() {
      assert.equal((await state()).play, 7);
      await space();
      await wait(() => window.football.snapshot().ballY > 4);
      await capture('hang-time' + ((await state()).college ? '-college' : ''));
      await wait(() => window.football.snapshot().returning);
      const caught = await state();
      assert.ok(caught.homeBall && caught.phase === 'live' && caught.controlled === caught.carrier);
      await space();
      await wait(() => window.football.snapshot().cooldown > 0);
      await wait(() => window.football.snapshot().phase === 'whistle');
      const end = await state();
      assert.ok(end.result === 'Kick return' && end.gain > 0);
      await space();
      await wait(() => window.football.snapshot().phase === 'ready');
      const next = await state();
      assert.ok(next.homeOffense && next.down === 1 && next.lineX === end.ballX);
    }
    await capture('kickoff');
    await receive();
    await capture('sideline');
    await space();
    await wait(() => window.football.snapshot().playTick >= 24);
    await page.keyboard.press('Escape');
    const paused = await state();
    assert.ok(paused.paused && paused.canThrow && paused.clock < start.clock);
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await state(), paused, 'Game advanced under the pause dialog');
    await page.keyboard.press('Escape');
    await page.keyboard.press('1');
    await wait(() => window.football.snapshot().carrier < 0);
    await capture('pass');
    await wait(() => window.football.snapshot().phase === 'whistle');
    const end = await state();
    assert.ok(end.result && end.playTick > paused.playTick);
    await capture('whistle');
    await page.keyboard.press('r');
    await wait(() => window.football.snapshot().replaying && window.football.snapshot().playTick > 8);
    assert.equal((await state()).view, 'Line');
    await capture('replay');
    await space();
    await wait(() => !window.football.snapshot().replaying);
    const restored = await state();
    assert.deepEqual([restored.tick, restored.clock, restored.result, restored.ballX],
      [end.tick, end.clock, end.result, end.ballX], 'Replay modified the live game');
    await space();
    await wait(() => window.football.snapshot().phase === 'ready');
    await page.locator('#pause').click();
    await page.locator('#college').click();
    await wait(() => window.football.snapshot().college);
    await receive();
    await page.locator('#pause').click();
    await page.locator('#roster').click();
    const backup = page.locator('#squad tr:not(.starter)').first();
    const number = Number((await backup.locator('td').nth(1).textContent()).match(/^#(\d+)/)[1]);
    await backup.getByRole('button').click();
    await page.locator('#back').click();
    await page.locator('#resume').click();
    await page.waitForFunction(n => window.football.snapshot().players[0].number === n, number);
    await page.getByRole('button', { name: '4: Dive' }).click();
    await wait(() => {
      const s = window.football.snapshot();
      return s.view === 'Line' && s.eye[0] < s.lineX - 20;
    });
    assert.equal((await state()).college, true);
    await capture('college-line');
    await page.locator('#action').click();
    await wait(() => window.football.snapshot().carrier === 1);
    assert.equal((await state()).controlled, 1);
    await capture('handoff');
    await wait(() => window.football.snapshot().phase === 'whistle');
    await space();
    await wait(() => window.football.snapshot().phase === 'ready');
    await page.keyboard.press('5');
    await wait(() => window.football.snapshot().play === 5);
    await space();
    await wait(() => parseInt(document.querySelector('#strength').textContent, 10) >= 50);
    await space();
    await wait(() => window.football.snapshot().ballY > 4);
    await capture('punt');
    assert.equal((await state()).carrier, -1);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await reviewSport('football', smokeFootball);
