import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { openSport, reviewSport } from './sideline.mjs';

export function smokeBoxing(browser, address, dir) {
  return openSport(browser, address, 'boxing', dir, async ({ page, start, state, capture }) => {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1500));
    const press = key => page.keyboard.press(key);
    async function advance(ms) {
      while (ms > 0) {
        const step = Math.min(200, ms);
        await page.clock.fastForward(step);
        ms -= step;
      }
      return state();
    }
    await capture('face-off');
    await press('Space');
    let windup = await advance(600);
    for (let i = 0; i < 24 && windup.players[1].pose !== 'jab'; i++) windup = await advance(50);
    assert.equal(windup.players[1].pose, 'jab');
    await press('f');
    const slip = await advance(175);
    assert.ok(slip.phase === 'live' && slip.impact === 'slip' && slip.attacker === 1);
    assert.equal(slip.players[0].health, start.players[0].health, 'Slipped jab still landed');
    await capture('slip');
    await press('e');
    const counter = await advance(300);
    assert.equal(counter.impact, 'counter');
    assert.ok(counter.players[0].landed === 1 && counter.players[0].stamina < start.players[0].stamina);
    assert.ok(counter.players[1].health < start.players[1].health && counter.players[1].stun > 0);
    await capture('counter');
    await press('Escape');
    const paused = await state();
    assert.ok(paused.paused);
    await press('c');
    assert.deepEqual(await advance(200), paused);
    await page.locator('#resume').click();
    await page.locator('#camera').click();
    await page.keyboard.down('Shift');
    await page.keyboard.down('z');
    const guard = await advance(500);
    assert.ok(guard.players[0].guard > .7 && guard.players[0].body);
    assert.equal(guard.view, 'Corner');
    assert.ok(guard.eye.every(Number.isFinite));
    await capture('low-guard');
    await page.keyboard.up('Shift');
    await page.keyboard.up('z');
    await press('b');
    assert.equal((await advance(100)).view, 'Wide');
    await capture('wide');

    if (dir) {
      let down;
      for (let i = 0; i < 300; i++) {
        down = await advance(200);
        if (down.phase !== 'live') break;
      }
      assert.equal(down.phase, 'count');
      assert.equal(down.down, 0);
      await advance(1350);
      await capture('knockdown');
      await press('r');
      assert.ok((await advance(180)).replaying);
      await capture('replay');
      await press('Space');
      const restored = await advance(80);
      assert.ok(!restored.replaying && restored.phase === 'count' && restored.down === 0);
      for (let i = 0; i < 10; i++) { await press('Space'); await advance(150); }
      assert.equal((await state()).recovery, 1);
      assert.equal((await advance(5250)).phase, 'live');
      await capture('recovered');
    }

    await page.locator('#pause').click();
    await page.locator('#new-match').click();
    const fresh = await advance(80);
    assert.equal(fresh.phase, 'ready');
    assert.deepEqual(fresh.players, start.players);
    assert.equal(fresh.clock, start.clock);
  }, { teamSize: 1, clock: true, openingView: 'Ringside' });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await reviewSport('boxing', smokeBoxing);
