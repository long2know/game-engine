import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { lstat, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { digest, normal, requireThat, safePath, target, viewport } from './packet.mjs';

const software = /\b(swiftshader|llvmpipe|softpipe|software|basic render|warp)\b/i;

export function hardware(info) {
  const chrome = info?.browser?.match(/^(?:Chrome|HeadlessChrome)\/(\d+)\./);
  return Number(chrome?.[1]) === target.chromeMajor && info?.channel === target.channel &&
    typeof info.renderer === 'string' && !software.test(info.renderer) &&
    info.renderer.toLowerCase().includes(target.gpu.toLowerCase()) &&
    info.webgl?.startsWith('WebGL 2.0') && info.devices?.some(device =>
      device.vendorId === 0x10de && `${device.deviceString} ${device.driverVendor}`.toLowerCase().includes('nvidia'));
}

export function native(info) {
  return info?.preset === target.preset && info?.hudFree === true &&
    info.viewport?.[0] === viewport.width && info.viewport?.[1] === viewport.height &&
    info.buffer?.[0] === viewport.width && info.buffer?.[1] === viewport.height &&
    info.dpr === 1 && info.renderScale === 1;
}

export function loopback(value) {
  const url = new URL(value);
  requireThat(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
    !url.username && !url.password, `Expected a loopback HTTP URL: ${value}`);
  return url;
}

export function cdpOrigin(value) {
  const url = loopback(value);
  requireThat(url.pathname === '/' && !url.search && !url.hash, 'Supply the HTTP origin of a dedicated Chrome CDP session');
  return url.origin;
}

export async function launchReview({ headless, cdp }) {
  if (cdp) return chromium.connectOverCDP(cdpOrigin(cdp));
  if (process.platform === 'linux' && process.env.TMPDIR) {
    const stat = await lstat(process.env.TMPDIR);
    requireThat((stat.mode & 0o777) === 0o700,
      'Chrome requires private 0700 scratch. Use a permission-preserving checkout or set LOCK_NINE_REVIEW_CDP to dedicated local Chrome.');
  }
  return chromium.launch({
    channel: target.channel,
    headless,
    ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
    args: ['--disable-software-rasterizer', ...(headless ?
      ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] : [])],
  });
}

const twoFrames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

export async function inspectCanvas(page, browser, launchMode) {
  const info = await page.evaluate(() => {
    const api = window.lockNine;
    const canvas = [...document.querySelectorAll('canvas')].find(el => {
      const rect = el.getBoundingClientRect();
      return rect.width >= innerWidth - 1 && rect.height >= innerHeight - 1;
    });
    const gl = canvas?.getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const hud = [...document.querySelectorAll('#hud, [data-hud]')].some(el => {
      const style = getComputedStyle(el);
      return el.getClientRects().length && style.visibility !== 'hidden' && style.opacity !== '0';
    });
    return {
      preset: api.preset, stage: api.stage, exposure: api.exposure, bakeReady: api.bakeReady,
      scene: api.scene, state: api.snapshot(), viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
      canvas: canvas ? [canvas.width, canvas.height] : null,
      buffer: gl ? [gl.drawingBufferWidth, gl.drawingBufferHeight] : null,
      renderScale: gl ? gl.drawingBufferWidth / (innerWidth * devicePixelRatio) : null,
      webgl: gl?.getParameter(gl.VERSION) ?? null,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null,
      hudFree: new URLSearchParams(location.search).get('review') === '1' && !hud,
    };
  });
  const cdp = await browser.newBrowserCDPSession();
  try {
    const { product, revision } = await cdp.send('Browser.getVersion');
    const { gpu } = await cdp.send('SystemInfo.getInfo');
    return {
      ...info, browser: product, revision, devices: gpu.devices, featureStatus: gpu.featureStatus,
      channel: target.channel, launchMode,
    };
  } finally {
    await cdp.detach();
  }
}

export async function checkHost(base) {
  const { pathname, origin } = loopback(base);
  const get = path => fetch(new URL(path, base), { signal: AbortSignal.timeout(1500) });
  const response = await get('healthz');
  const health = { status: response.status, body: await response.json() };
  requireThat(health.status === 200 && health.body?.game === 'lock-nine' && health.body.status === 'ok', `Bad health at ${base}`);
  const http = { health };
  for (const missing of ['__w1_missing__.wasm', '_framework/__w1_missing__.js']) {
    http[missing] = (await get(missing)).status;
    requireThat(http[missing] === 404, `${base}${missing} returned ${http[missing]}, not 404`);
  }
  if (pathname !== '/') {
    http.outsideMount = (await get(`${origin}/healthz`)).status;
    requireThat(http.outsideMount === 404, `${base} served health outside its mount`);
  }
  return http;
}

export async function openGame(browser, url, { stage, recordDir, frozen, launchMode, requireHardware = false }) {
  const base = loopback(url);
  requireThat(base.pathname.endsWith('/'), `Expected a directory mount URL with trailing slash: ${url}`);
  const online = new URL(base);
  online.searchParams.set('review', '1');
  online.searchParams.set('preset', target.preset);
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block',
    recordVideo: recordDir ? { dir: recordDir, size: viewport } : undefined,
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(`page: ${error.message}`));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    page.on('requestfailed', req => errors.push(`request: ${req.url()} (${req.failure()?.errorText})`));
    page.on('response', res => {
      if (res.status() >= 400) errors.push(`HTTP ${res.status()}: ${res.url()}`);
    });
    const network = frozen ? await watchRequests(context, page, base, frozen) : null;
    const start = performance.now();
    const res = await page.goto(online.href, { waitUntil: 'load', timeout: 55_000 });
    requireThat(res?.ok() && page.url() === online.href, `Boot did not serve ${online.href}`);
    try {
      await page.waitForFunction(stage => {
        const api = window.lockNine;
        return api?.presented && (stage === 'graybox' || api.bakeReady) && api.snapshot().tick > 0;
      }, stage, { timeout: 55_000 });
    } catch (error) {
      throw new Error(`No presented WASM tick${stage === 'graybox' ? '' : ' with loaded bake'} at ${base}: ${
        errors.join('; ') || error.message}`);
    }
    const bootMs = performance.now() - start;
    await page.waitForLoadState('networkidle');
    const info = await inspectCanvas(page, browser, launchMode);
    requireThat(info.stage === stage, `Expected ${stage}, presented ${info.stage}`);
    requireThat(native(info), `Expected HUD-free ${target.preset} 1280×720 DPR 1 native WebGL2; observed ${
      JSON.stringify({ preset: info.preset, viewport: info.viewport, buffer: info.buffer, dpr: info.dpr, hudFree: info.hudFree })}`);
    if (requireHardware) {
      requireThat(hardware(info), `Not the declared hardware target: ${info.browser}, ${info.renderer ?? 'no unmasked adapter'}`);
    }
    requireThat(errors.length === 0, `Browser boot errors: ${errors.join('; ')}`);
    const cold = network ? await network.snapshot(bootMs) : null;
    return { page, context, info, base, cold, network, errors };
  } catch (error) {
    await context.close();
    throw error;
  }
}

async function watchRequests(context, page, base, frozen) {
  const records = [];
  const transfers = [];
  const cdp = await context.newCDPSession(page);
  const requests = new Map(), pending = new Set();
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  cdp.on('Network.requestWillBeSent', ({ requestId, request }) => requests.set(requestId, request.url));
  cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const url = requests.get(requestId);
    if (url?.startsWith(base.href)) transfers.push({ url, bytes: encodedDataLength });
  });
  const buildFiles = new Map(frozen.files.map(file => [file.path, file]));
  page.on('response', response => {
    if (!response.ok()) return;
    const task = observe(response).catch(error => records.push({ error: error.message }));
    pending.add(task);
    void task.then(() => pending.delete(task));
  });
  async function observe(response) {
    const url = new URL(response.url());
    if (url.protocol === 'blob:' || url.protocol === 'data:') return;
    requireThat(url.origin === base.origin && url.pathname.startsWith(base.pathname),
      `Dependency escaped the frozen mount: ${url}`);
    const rel = decodeURIComponent(url.pathname.slice(base.pathname.length)) || 'index.html';
    requireThat(safePath(rel), `Unsafe dependency URL: ${url}`);
    const path = `wwwroot/${rel}`;
    const expected = buildFiles.get(path);
    requireThat(expected, `Dependency outside the frozen build: ${path}`);
    const data = await response.body();
    const sha256 = digest(data);
    requireThat(sha256 === expected.sha256, `Served bytes differ from B: ${path}`);
    const mime = (response.headers()['content-type'] ?? '').split(';')[0];
    if (rel.endsWith('.wasm')) requireThat(mime === 'application/wasm', `${rel}: bad WASM MIME ${mime}`);
    if (/\.(js|mjs)$/.test(rel)) requireThat(/^(text|application)\/javascript$/.test(mime), `${rel}: bad JS MIME ${mime}`);
    records.push({ path, sha256, bytes: data.length, mime });
  }
  async function snapshot(bootMs) {
    while (pending.size) await Promise.all(pending);
    const bad = records.find(r => r.error);
    requireThat(!bad, bad?.error);
    const transferBytes = transfers.reduce((sum, r) => sum + r.bytes, 0);
    requireThat(records.length > 0 && transferBytes > 0, 'No measured network payload');
    return { bootMs, files: [...records].sort((a, b) => a.path.localeCompare(b.path)),
      transferBytes, decodedBytes: records.reduce((sum, r) => sum + r.bytes, 0) };
  }
  return { snapshot };
}

export async function capture(page, dir, file, poseId, diagnostics = {}) {
  const settings = { ...normal, ...diagnostics };
  await page.evaluate(async ({ poseId, settings }) => {
    const api = window.lockNine;
    api.reset();
    api.pause(true);
    api.setPose(poseId);
    await api.setDiagnostics(settings);
  }, { poseId, settings });
  await page.evaluate(twoFrames);
  const before = await page.evaluate(() => ({ tick: window.lockNine.snapshot().tick, exposure: window.lockNine.exposure }));
  const raw = await page.screenshot({ scale: 'css' });
  const after = await page.evaluate(() => ({ tick: window.lockNine.snapshot().tick, exposure: window.lockNine.exposure }));
  const image = PNG.sync.read(raw);
  requireThat(before.tick === 0 && before.tick === after.tick && before.exposure === after.exposure && Number.isFinite(before.exposure) &&
    image.width === viewport.width && image.height === viewport.height, `Unstable or non-native still: ${file}`);
  await writeFile(join(dir, file), raw, { flag: 'wx' });
  return { image, meta: { file, pose: poseId, ...before, diagnostics: settings } };
}

export async function captureStills(game, dir, poseIds, phase) {
  await mkdir(join(dir, 'stills'), { recursive: true });
  const stills = [];
  for (const id of poseIds) {
    const frame = await capture(game.page, dir, `stills/${id}.png`, id, { phase });
    stills.push(frame.meta);
  }
  return stills;
}

export async function restore(page) {
  await page.evaluate(async diagnostics => {
    const api = window.lockNine;
    await api.setDiagnostics(diagnostics);
    api.setPose(null);
    api.reset();
    api.pause(false);
  }, normal);
  await page.evaluate(twoFrames);
}
