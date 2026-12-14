import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { loopback } from './review/browser.mjs';
import { localImage, useContainer } from './review/container.mjs';
import { mounts } from './review/packet.mjs';

const route = JSON.parse(await readFile(new URL('../tests/container-replay.json', import.meta.url)));
const snapshot = page => page.evaluate(() => window.lockNine.snapshot());
const waitForTick = (page, tick, timeout = 15_000) =>
  page.waitForFunction(tick => window.lockNine.snapshot().tick >= tick, tick, { timeout });

async function checkGameplay(page) {
  const start = await snapshot(page);
  await page.keyboard.down('d');
  try {
    await waitForTick(page, start.tick + 45);
  } finally {
    await page.keyboard.up('d');
  }
  const blocked = await snapshot(page);
  assert.ok(blocked.x > .95 && blocked.x < 1.01, `Passage wall did not stop the player: x=${blocked.x}`);

  await page.keyboard.press('Escape');
  const paused = await snapshot(page);
  assert.ok(paused.paused, 'Escape did not pause the game');
  await page.keyboard.down('w');
  try {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await snapshot(page), paused, 'Movement or ticks advanced while paused');
  } finally {
    await page.keyboard.up('w');
  }
  await page.keyboard.press('Escape');
  await waitForTick(page, paused.tick + 1);

  const endTick = route.inputs.reduce((ticks, input) => ticks + input[0], 0);
  const [end] = await Promise.all([
    page.evaluate(route => window.lockNine.playReplay(route), route),
    waitForTick(page, endTick, 45_000),
  ]);
  assert.ok(end.pumpOn && end.relayUses === 1 && end.relayTick === 271, 'Relay must fire once on the recorded use tick');
  assert.ok(end.x > 3.3 && end.z > 1.3 && end.z < 1.9, 'Could not walk around both basin lips');

  await page.keyboard.press('r');
  const reset = await snapshot(page);
  assert.ok(!reset.pumpOn && reset.relayUses === 0 && reset.x === start.x && reset.z === start.z,
    'Reset did not return to the entrance with the relay off');
  return end;
}

export async function smokeBrowser(browser, address) {
  const base = loopback(address);
  const online = new URL('?review=1&preset=Low', base);
  if (base.pathname !== '/') {
    const noSlash = new URL(online);
    noSlash.pathname = noSlash.pathname.slice(0, -1);
    const response = await fetch(noSlash, { redirect: 'manual', signal: AbortSignal.timeout(3000) });
    assert.equal(response.status, 302, 'Mount without trailing slash must redirect');
    assert.equal(new URL(response.headers.get('location'), noSlash).href, online.href);
  }

  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const errors = [];
    const wasm = new Map();
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) return route.continue();
      errors.push(`Request outside the mount: ${url.href}`);
      return route.abort();
    });
    page.on('pageerror', error => errors.push(`Page error: ${error.message}`));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(`Console error: ${message.text()}`);
    });
    page.on('requestfailed', request => errors.push(`Request failed: ${request.url()} (${request.failure()?.errorText})`));
    page.on('response', response => {
      if (!response.ok()) errors.push(`HTTP ${response.status()}: ${response.url()}`);
      if (new URL(response.url()).pathname.endsWith('.wasm')) wasm.set(response.url(), response.headers()['content-type']);
    });

    await page.goto(online.href, { timeout: 45_000 });
    try {
      await page.waitForFunction(() => window.lockNine?.presented && window.lockNine.bakeReady, null, { timeout: 45_000 });
    } catch (error) {
      throw new Error(`No rendered WASM game at ${online.href}: ${errors.join('; ') || error.message}`, { cause: error });
    }
    assert.equal(await page.evaluate(() => window.lockNine.stage), 'dressed');
    assert.ok(wasm.size > 0, 'No WebAssembly response during browser boot');
    for (const [url, type] of wasm) assert.equal(type, 'application/wasm', url);

    const end = await checkGameplay(page);
    assert.deepEqual(errors, [], 'Browser requests or runtime errors during the smoke route');
    console.log(`PASS ${base.pathname}: ${wasm.size} WASM resources, relay tick ${end.relayTick}, collision, pause and reset.`);
  } finally {
    await context.close();
  }
}

async function main(reference) {
  const image = await localImage(reference);
  const abort = new AbortController();
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => abort.abort(new Error(signal)));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader'] });
  try {
    for (const mount of Object.values(mounts)) {
      await useContainer(image, 0, mount, abort.signal, async ({ address, uid }) => {
        await smokeBrowser(browser, address);
        console.log(`Container ${mount} ran on port 8080 as UID ${uid}.`);
      });
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main(process.argv[2]);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
