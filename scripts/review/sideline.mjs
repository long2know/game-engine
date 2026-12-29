import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launchReview, loopback } from './browser.mjs';
import { root, runId, viewport, writeJson } from './packet.mjs';
import catalog from '../../web/titles.json' with { type: 'json' };

export async function smokeSportsMenu(browser, address) {
  const hub = new URL(`${catalog.sportsHub}/`, loopback(address));
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  try {
    const errors = [];
    let wasm = 0;
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => errors.push(request.url()));
    page.on('response', response => {
      if ((!response.ok() && response.status() !== 304) || !response.url().startsWith(hub.href))
        errors.push(`${response.status()} ${response.url()}`);
      if (response.headers()['content-type'] === 'application/wasm') wasm++;
    });
    await page.goto(hub.href);
    const cards = await page.locator('#games a').evaluateAll(links => links.map(link => ({
      url: link.href, photo: link.querySelector('img')?.naturalWidth > 0,
    })));
    const sports = Object.keys(catalog.previews).filter(slug => catalog.previews[slug].sport);
    assert.deepEqual(cards, sports.map(slug => ({ url: new URL(`${slug}/`, hub).href, photo: true })));
    assert.equal(wasm, 0, 'The sports menu booted the game runtime');
    await page.getByRole('button', { name: 'Controls' }).tap();
    await page.getByRole('button', { name: 'Close controls' }).tap();
    await page.locator('[data-game="hockey"]').tap();
    await page.waitForURL(new URL('hockey/', hub).href);
    await page.locator('#pause').tap({ timeout: 45000 });
    assert.ok(wasm > 0, 'Hockey did not load WebAssembly under the menu');
    await page.locator('#menu .sports-menu-link').tap();
    await page.waitForURL(hub.href);
    await page.waitForLoadState('load');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.game), 'hockey');
    assert.deepEqual(errors, []);
    console.log(`PASS ${hub.pathname}: ${cards.length} previews, grouped game launch and touch return.`);
  } finally { await page.close(); }
}

export async function openSport(browser, address, sport, dir, play, {
  teamSize = sport === 'basketball' ? 5 : 11, clock = false, openingView = sport === 'baseball' ? 'Broadcast' : 'Sideline',
} = {}) {
  const url = loopback(address);
  assert.ok(url.pathname.endsWith(`/${sport}/`), `Expected a mounted /${sport}/ entry`);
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
    const state = () => page.evaluate(id => window[id].snapshot(), sport);
    const wait = condition => page.waitForFunction(condition, null, { timeout: 45000 });
    async function capture(name) {
      if (!dir) return;
      shots.push({ name, state: await state() });
      await page.screenshot({ path: join(dir, `${name}.png`) });
    }
    if (clock) await page.clock.install();
    await page.goto(url.href);
    await wait(() => document.querySelector('#loading').hidden || document.querySelector('#loading[data-error]'));
    assert.deepEqual(errors, []);
    assert.ok(wasm > 0 && await page.locator('#loading').isHidden(), await page.locator('#status').textContent());
    const start = await state();
    assert.equal(start.view, openingView);
    assert.equal(start.phase, 'ready');
    if (sport !== 'baseball') {
      assert.equal(start.players.length, 2 * teamSize);
      assert.equal(start.players.filter(p => p.home).length, teamSize);
    } else {
      const active = start.players.filter(p => p.active);
      assert.equal(active.filter(p => !p.home).length, teamSize, 'Missing fielders');
      assert.ok(active.some(p => p.home && p.role === 'Batter'), 'No batter at home plate');
    }
    await play({ page, start, state, wait, capture });
    await page.evaluate(() => {
      const gl = document.querySelector('#view').getContext('webgl2');
      if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('Sideline WebGL failure');
    });
    assert.deepEqual(errors, []);
    if (dir) await writeJson(join(dir, 'plays.json'), { url: url.href, shots });
    console.log(`PASS ${url.pathname}: playable ${teamSize}-on-${teamSize} ${sport} and mounted WebGL/WASM resources.`);
  } finally { await context.close(); }
}

export async function reviewSport(sport, run) {
  const dir = join(root, sport, runId());
  await mkdir(dir, { recursive: true });
  console.log(`${sport} evidence:`, dir);
  const browser = await launchReview({ headless: false });
  try { await run(browser, process.argv[2], dir); }
  finally { await browser.close(); }
}
