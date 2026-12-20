import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchReview, loopback } from './browser.mjs';
import { root, runId, viewport, writeJson } from './packet.mjs';

const state = page => page.evaluate(() => window.football.snapshot());
const wait = (page, condition) => page.waitForFunction(condition, null, { timeout: 45000 });

export async function smokeFootball(browser, address, dir) {
  const url = loopback(address);
  assert.ok(url.pathname.endsWith('/football/'), 'Expected a mounted /football/ entry');
  url.searchParams.set('review', '1');
  url.searchParams.set('hud', '1');
  if (!dir) url.searchParams.set('preset', 'Low');
  const context = await browser.newContext({ viewport: dir ? viewport : { width: 640, height: 360 },
    reducedMotion: dir ? 'no-preference' : 'reduce' });
  try {
    const page = await context.newPage(), errors = [], shots = [];
    let wasm = 0;
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('requestfailed', request => errors.push(request.url()));
    page.on('response', response => {
      if (!response.ok() || !response.url().startsWith(url.origin + url.pathname))
        errors.push(`${response.status()} ${response.url()}`);
      if (response.headers()['content-type'] === 'application/wasm') wasm++;
    });
    async function capture(name) {
      if (!dir) return;
      shots.push({ name, state: await state(page) });
      await page.screenshot({ path: join(dir, `${name}.png`) });
    }
    await page.goto(url.href);
    await wait(page, () => window.football || document.querySelector('#loading[data-error]'));
    assert.deepEqual(errors, []);
    assert.ok(wasm > 0 && await page.locator('#loading').isHidden(), await page.locator('#status').textContent());
    const start = await state(page);
    assert.equal(start.view, 'Sideline');
    assert.equal(start.phase, 'ready');
    assert.equal(start.players.length, 22);
    assert.equal(start.players.filter(p => p.home).length, 11);
    await capture('sideline');
    await page.keyboard.press('Space');
    await wait(page, () => window.football.snapshot().playTick >= 24);
    await page.keyboard.press('Escape');
    const paused = await state(page);
    assert.ok(paused.paused && paused.canThrow && paused.clock < start.clock);
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await state(page), paused, 'Game advanced under the pause dialog');
    await page.keyboard.press('Escape');
    await page.keyboard.press('1');
    await wait(page, () => window.football.snapshot().carrier < 0);
    await capture('pass');
    await wait(page, () => window.football.snapshot().phase === 'whistle');
    const end = await state(page);
    assert.ok(end.result && end.playTick > paused.playTick);
    await capture('whistle');
    await page.keyboard.press('r');
    await wait(page, () => window.football.snapshot().replaying && window.football.snapshot().playTick > 8);
    assert.equal((await state(page)).view, 'Line');
    await capture('replay');
    await page.keyboard.press('Space');
    await wait(page, () => !window.football.snapshot().replaying);
    const restored = await state(page);
    assert.deepEqual([restored.tick, restored.clock, restored.result, restored.ballX],
      [end.tick, end.clock, end.result, end.ballX], 'Replay modified the live game');
    await page.keyboard.press('Space');
    await wait(page, () => window.football.snapshot().phase === 'ready');
    await page.locator('#pause').click();
    await page.locator('#college').click();
    await wait(page, () => window.football.snapshot().college);
    await page.locator('#pause').click();
    await page.locator('#roster').click();
    const backup = page.locator('#squad tr:not(.starter)').first();
    const number = Number((await backup.locator('td').nth(1).textContent()).match(/^#(\d+)/)[1]);
    await backup.getByRole('button').click();
    await page.locator('#back').click();
    await page.locator('#resume').click();
    await page.waitForFunction(n => window.football.snapshot().players[0].number === n, number);
    await page.getByRole('button', { name: '4: Dive' }).click();
    await wait(page, () => window.football.snapshot().view === 'Line' && window.football.snapshot().eye[0] < 0);
    assert.equal((await state(page)).college, true);
    await capture('college-line');
    await page.locator('#action').click();
    await wait(page, () => window.football.snapshot().carrier === 1);
    assert.equal((await state(page)).controlled, 1);
    await capture('handoff');
    await page.evaluate(() => {
      const gl = document.querySelector('#view').getContext('webgl2');
      if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('Football WebGL failure');
    });
    assert.deepEqual(errors, []);
    if (dir) await writeJson(join(dir, 'plays.json'), { url: url.href, shots });
    console.log(`PASS ${url.pathname}: 11-on-11, dropback, pause, throw, whistle, alternate replay, substitution, college dive and handoff.`);
  } finally { await context.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = join(root, 'football', runId());
  await mkdir(dir, { recursive: true });
  console.log('Football evidence:', dir);
  const browser = await launchReview({ headless: false });
  try { await smokeFootball(browser, process.argv[2], dir); }
  finally { await browser.close(); }
}
