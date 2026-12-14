import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { loopback } from './review/browser.mjs';
import { localImage, useContainer } from './review/container.mjs';
import { mounts } from './review/packet.mjs';
import { playLive } from './review/play.mjs';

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
    const info = await page.evaluate(() => ({ stage: window.lockNine.stage, scene: window.lockNine.scene }));
    assert.equal(info.stage, 'dressed');
    assert.ok(wasm.size > 0, 'No WebAssembly response during browser boot');
    for (const [url, type] of wasm) assert.equal(type, 'application/wasm', url);

    const gameplay = await playLive({ page, info, base, errors }, undefined, { startedAt: performance.now() });
    console.log(`PASS ${base.pathname}: ${wasm.size} WASM resources, relay tick ${gameplay.end.state.relayTick}, collision, pause and reset.`);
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
