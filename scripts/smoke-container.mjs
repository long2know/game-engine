import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { loopback } from './review/browser.mjs';
import { localImage, useContainer } from './review/container.mjs';
import { playBasinTraversal } from './review/hydraulics.mjs';
import { crossBridgeGate, crossGardenDoor } from './review/gardens.mjs';
import { smokeDistrict } from './review/vatican.mjs';
import { smokeFootball } from './review/football.mjs';
import { smokeSoccer } from './review/soccer.mjs';
import { smokeBasketball } from './review/basketball.mjs';
import { smokeBoxing } from './review/boxing.mjs';
import { exhibitions, smokeExhibition } from './review/exhibitions.mjs';
import { smokeSportsMenu } from './review/sideline.mjs';
import { mounts } from './review/packet.mjs';

const route = JSON.parse(await readFile(new URL('../tests/container-replay.json', import.meta.url)));
const surveyRoute = JSON.parse(await readFile(new URL('../tests/activity-replay.json', import.meta.url)));
const basinRoute = JSON.parse(await readFile(new URL('../tests/basin-traverse-replay.json', import.meta.url)));
const snapshot = page => page.evaluate(() => window.lockNine.snapshot());
const waitForTick = (page, tick, timeout = 15_000) =>
  page.waitForFunction(tick => window.lockNine.snapshot().tick >= tick, tick, { timeout });

async function playRoute(page, replay) {
  const endTick = replay.inputs.reduce((ticks, input) => ticks + input[0], 0);
  const [end] = await Promise.all([
    page.evaluate(input => window.lockNine.playReplay(input), replay),
    waitForTick(page, endTick, 45_000),
  ]);
  return end;
}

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

  const end = await playRoute(page, route);
  assert.ok(end.pumpOn && end.relayUses === 1 && end.relayTick === 271, 'Relay must fire once on the recorded use tick');
  assert.ok(end.x > 3.3 && end.z > 1.3 && end.z < 1.9, 'Could not walk around both basin lips');

  await page.keyboard.press('r');
  const reset = await snapshot(page);
  assert.ok(!reset.pumpOn && reset.relayUses === 0 && reset.x === start.x && reset.z === start.z,
    'Reset did not return to the entrance with the relay off');
  if (!await page.evaluate(() => Boolean(window.lockNine.scene.activity))) return { end, survey: null };
  const survey = await playRoute(page, surveyRoute);
  assert.ok(survey.launches === 1 && survey.contacts === 1 && survey.contactTick === 461,
    `Survey did not register the deterministic sphere impact: ${JSON.stringify(survey)}`);
  const actors = await page.evaluate(() => window.lockNine.activity());
  const scene = await page.evaluate(() => window.lockNine.scene);
  assert.ok(actors.length === (scene.activity.marker ? 3 : 2) && actors.some(a => a.kind === 'roller' && a.roll > 1),
    'Survey puck did not expire after transferring its impulse');
  if (scene.hydraulics) {
    assert.ok(survey.fill === 1 && survey.grounded && !survey.crouched, 'Survey did not fill, land and return to standing');
    await page.keyboard.press('r');
    assert.equal((await snapshot(page)).fill, 0, 'Reset did not return the basin to its idle level');
    await page.keyboard.down('c');
    try {
      await page.waitForFunction(() => window.lockNine.snapshot().crouched, null, { timeout: 5000 });
    } finally { await page.keyboard.up('c'); }
    await page.waitForFunction(() => !window.lockNine.snapshot().crouched, null, { timeout: 5000 });
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !window.lockNine.snapshot().grounded && window.lockNine.snapshot().y > .15,
      null, { timeout: 5000 });
    await playBasinTraversal(page, scene, basinRoute);
  }
  return { end, survey };
}

export async function smokeBrowser(browser, address, { gameplay = true } = {}) {
  const base = loopback(address);
  assert.ok(base.pathname.endsWith('/'), 'Expected an entry URL with a trailing slash');
  const online = new URL('?review=1&preset=Low', base);
  if (base.pathname !== '/') {
    const noSlash = new URL(online);
    noSlash.pathname = noSlash.pathname.slice(0, -1);
    const response = await fetch(noSlash, { redirect: 'manual', signal: AbortSignal.timeout(3000) });
    assert.equal(response.status, 302, 'Mount without trailing slash must redirect');
    assert.equal(new URL(response.headers.get('location'), noSlash).href, online.href);
  }
  for (const path of ['__missing_title__/', 'api/session', '_framework/__missing__.wasm']) {
    const url = new URL(path, base);
    const response = await fetch(url, {
      headers: { accept: 'text/html' }, redirect: 'manual', signal: AbortSignal.timeout(3000),
    });
    assert.equal(response.status, 404, `${url} must not fall back to the title`);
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

    const navigation = await page.goto(online.href, { timeout: 45_000 });
    assert.equal(navigation?.status(), 200, online.href);
    assert.equal(page.url(), online.href);
    try {
      await page.waitForFunction(() => window.lockNine?.presented && window.lockNine.bakeReady, null, { timeout: 45_000 });
    } catch (error) {
      throw new Error(`No rendered WASM game at ${online.href}: ${errors.join('; ') || error.message}`, { cause: error });
    }
    assert.equal(await page.evaluate(() => window.lockNine.stage), 'dressed');
    assert.ok(wasm.size > 0, 'No WebAssembly response during browser boot');
    for (const [url, type] of wasm) assert.equal(type, 'application/wasm', url);

    const replay = gameplay ? await checkGameplay(page) : null;
    const exit = await crossGardenDoor(page, gameplay ? 0 : 1);
    if (!gameplay) await crossBridgeGate(page);
    assert.deepEqual(errors, [], 'Browser requests or runtime errors during the smoke route');
    console.log(`PASS ${base.pathname}: ${wasm.size} WASM resources, dressed scene and loaded bake.`);
    console.log(`PASS ${base.pathname}: ${exit.run.start} opened, outdoor ground reached, all doors reset.`);
    if (!gameplay) console.log(`PASS ${base.pathname}: closed bridge gate blocked a jump, opened with E and admitted the player.`);
    if (replay) {
      console.log(`PASS ${base.pathname}: relay tick ${replay.end.relayTick}, collision, pause and reset.`);
      if (replay.survey) console.log(`PASS ${base.pathname}: survey contact at tick ${replay.survey.contactTick}.`);
    }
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
        await smokeBrowser(browser, new URL('lock-nine/', address), { gameplay: false });
        await smokeSportsMenu(browser, address);
        await smokeFootball(browser, new URL('football/', address));
        await smokeSoccer(browser, new URL('soccer/', address));
        await smokeBasketball(browser, new URL('basketball/', address));
        await smokeBoxing(browser, new URL('sideline-sports/boxing/', address));
        for (const sport of exhibitions) await smokeExhibition(browser, new URL(`${sport}/`, address));
        for (const district of ['vatican', 'rome'])
          await smokeDistrict(browser, new URL(`${district}/`, address));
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
