import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { openSport, reviewSport } from './sideline.mjs';

const teams = { hockey: 6, rugby: 7, volleyball: 2, lacrosse: 10, handball: 7, baseball: 9 };
export const exhibitions = Object.keys(teams);

export function smokeExhibition(browser, address, dir) {
  const sport = new URL(address).pathname.split('/').at(-2);
  assert.ok(Object.hasOwn(teams, sport), 'Expected a Sideline exhibition URL');
  return openSport(browser, address, sport, dir, async ({ page, start, state, capture }) => {
    // Drive real key events at a repeatable cadence, even under software rendering.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1500));
    const press = (key = 'Space') => page.keyboard.press(key);
    async function play(ms) {
      while (ms > 0) {
        const step = Math.min(200, ms);
        await page.clock.fastForward(step);
        ms -= step;
      }
      return state();
    }
    async function until(condition, description, limit = 3000, step = 100) {
      let s = await state();
      for (let ms = 0; !condition(s) && ms < limit; ms += step) s = await play(step);
      assert.ok(condition(s), `${sport}: expected ${description}, got ${s.phase}/${s.ball ?? s.puck} at ${s.tick}`);
      return s;
    }
    await capture('ready');
    await press();
    assert.equal((await play(100)).phase, 'live');
    await press('Escape');
    const paused = await state();
    assert.ok(paused.paused);
    await press('e');
    assert.deepEqual(await play(200), paused, 'Input changed a paused match');
    await page.locator('#resume').click();

    if (sport === 'baseball') {
      const pitch = await until(s => s.ball === 'pitch', 'a delivery');
      assert.notEqual(pitch.ballX, start.ballX);
      await capture('pitch');
      await play(Math.round((pitch.swingAt - pitch.phaseTick - 1) * 1000 / pitch.hz));
      await press('e');
      const hit = await until(s => s.playTick > 18, 'a runner leaving the box');
      assert.equal(hit.ball, 'hit');
      assert.ok(hit.power && hit.players[9].x > start.players[9].x);
      await capture('hit');
      await until(s => s.phase === 'call', 'the scoring decision', 10000, 200);
    } else if (sport === 'volleyball') {
      await until(s => s.ball === 'serve', 'the serve');
      await capture('serve');
      for (const [cue, key] of [['Dig', 'Space'], ['Set', 'q'], ['Spike', 'e']]) {
        const turn = await until(s => s.cue === cue && s.contactTicks <= 13, cue, 6500);
        assert.ok(turn.contactTicks > 0);
        await press(key);
        await play(250);
        await capture(cue.toLowerCase());
      }
      const point = await until(s => s.phase === 'point', 'a rally point', 14000, 200);
      assert.equal(point.homeScore + point.awayScore, 1);
    } else if (sport === 'handball') {
      await press('q');
      const jump = await until(s => s.ball === 'shot', 'a jump shot');
      assert.ok(jump.players[start.controlled].lift > 0);
      await capture('jump');
      await until(s => s.phase === 'goal', 'a goal');
    } else {
      const rugby = sport === 'rugby';
      if (rugby) await until(s => s.owner >= 0, 'the kickoff catch', 3000, 50);
      await page.keyboard.down('ArrowRight');
      await page.keyboard.down('Shift');
      await play(rugby ? 550 : 400);
      if (sport !== 'hockey') {
        await press();
        const pass = await play(200);
        assert.equal(pass.ball, 'pass');
        await capture('pass');
      }
      if (rugby) {
        await play(600);
        await press('e');
        const score = await until(s => s.phase === 'try', 'a grounded try', 10500, 200);
        assert.equal(score.homeScore, 5);
      } else {
        const attack = await until(s => s.owner >= 0 && (sport === 'hockey' ? s.puckX >= 18 : s.ballX >= 76),
          'a breakaway');
        assert.ok(attack.homePossession);
        await page.keyboard.down('ArrowUp');
        await press('e');
        const shot = await until(s => (s.ball ?? s.puck) === 'shot', 'a corner shot');
        assert.equal(shot.owner, -1);
        await capture('shot');
        await page.keyboard.up('ArrowUp');
        await until(s => s.phase === 'goal', 'a goal');
      }
      await page.keyboard.up('Shift');
      await page.keyboard.up('ArrowRight');
    }

    const end = await state();
    assert.ok(end.eye.every(Number.isFinite), `${sport} lost its broadcast view`);
    if (end.phase === 'goal') assert.equal(end.homeScore, 1);
    await capture(end.phase);
    await press('r');
    const replay = await play(100);
    assert.ok(replay.replaying && replay.view !== start.view && replay.tick < end.tick);
    await capture('replay');
    await press();
    const live = await play(100);
    assert.ok(!live.replaying && live.view === start.view);
    assert.deepEqual([live.homeScore, live.awayScore, live.phase], [end.homeScore, end.awayScore, end.phase]);
    if (sport === 'rugby') {
      await press();
      await play(800);
      await press();
      const result = await until(s => s.phase === 'result', 'a conversion');
      assert.ok(result.made && result.homeScore === 7);
      await capture('conversion');
    }
    await page.locator('#camera').click();
    assert.notEqual((await play(100)).view, start.view);
    await capture('alternate');
    await page.locator('#pause').click();
    await page.locator('#new-match').click();
    const fresh = await play(100);
    assert.equal(fresh.phase, 'ready');
    assert.deepEqual([fresh.homeScore, fresh.awayScore, fresh.clock], [start.homeScore, start.awayScore, start.clock]);
  }, { teamSize: teams[sport], clock: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sport = new URL(process.argv[2]).pathname.split('/').at(-2);
  assert.ok(Object.hasOwn(teams, sport), `Expected one of ${exhibitions.join(', ')}`);
  await reviewSport(sport, smokeExhibition);
}
