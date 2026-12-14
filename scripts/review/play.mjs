import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomInt } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { hardware, inspectCanvas, native } from './browser.mjs';
import { canonical, normal, requireThat, viewport } from './packet.mjs';

const exec = promisify(execFile);
const durationTicks = 1800;
const snap = page => page.evaluate(() => window.lockNine.snapshot());
const waitState = async (page, label, predicate, arg) => {
  try {
    const handle = await page.waitForFunction(predicate, arg, { timeout: 8500 });
    await handle.dispose();
  } catch (error) {
    throw new Error(`${label}: ${JSON.stringify(await snap(page))}`, { cause: error });
  }
};

export async function playLive(game, dir, { video = false, startedAt }) {
  const { page, info, base, cold } = game;
  const marks = [];
  const mark = async (id, keys = []) => {
    const state = await snap(page);
    marks.push({ id, keys, state, ms: performance.now() - startedAt });
    return state;
  };
  await page.bringToFront();
  await page.keyboard.press('r');
  const start = await mark('start', ['r']);
  const hold = async (label, key, predicate, arg) => {
    await page.keyboard.down(key);
    try {
      await waitState(page, label, predicate, arg);
    } finally {
      await page.keyboard.up(key);
    }
    return mark(label, [key]);
  };
  const axis = (label, key, field, threshold, sign) => hold(label, key, ({ field, threshold, sign }) =>
    (window.lockNine.snapshot()[field] - threshold) * sign >= 0, { field, threshold, sign });
  const turn = async (prefix, yaw, pitch) => {
    if (yaw !== null) {
      const current = (await snap(page)).yaw;
      if (Math.abs(current - yaw) > .02) {
        await axis(`${prefix}-yaw`, current < yaw ? 'ArrowRight' : 'ArrowLeft', 'yaw', yaw, Math.sign(yaw - current));
      }
    }
    if (pitch !== null) {
      const current = (await snap(page)).pitch;
      if (Math.abs(current - pitch) > .02) {
        await axis(`${prefix}-pitch`, current < pitch ? 'ArrowUp' : 'ArrowDown', 'pitch', pitch, Math.sign(pitch - current));
      }
    }
  };

  await axis('passage-wall', 'a', 'x', -.96, -1);
  const pushed = await hold('wall-blocked', 'a', tick => window.lockNine.snapshot().tick >= tick, (await snap(page)).tick + 24);
  const passage = info.scene.objects.find(o => o.id === 'passage-west');
  const innerWall = passage.at[0] + passage.size[0] / 2;
  requireThat(pushed.x > innerWall + .18 && pushed.x < innerWall + .29, `Crossed or never reached passage wall (x=${pushed.x})`);
  await axis('passage-center', 'd', 'x', -.08, 1);
  await axis('hall-entry', 'w', 'z', 2.92, -1);
  await axis('relay-column', 'a', 'x', -2.52, -1);
  const reached = await axis('relay-reach', 'w', 'z', .72, -1);
  requireThat(reached.canUse && !reached.pumpOn, 'Relay not reachable through live WASD');
  await page.keyboard.press('e');
  await waitState(page, 'relay did not fire', () => window.lockNine.snapshot().pumpOn);
  const relay = await mark('relay-on', ['e']);
  await page.keyboard.press('e');
  await waitState(page, 'post-relay movement clock', tick => window.lockNine.snapshot().tick >= tick, relay.tick + 8);
  const duplicate = await mark('second-use', ['e']);
  requireThat(relay.relayUses === 1 && duplicate.relayUses === 1 && duplicate.relayTick === relay.relayTick,
    'Relay must fire exactly once');
  await axis('clear-relay', 's', 'z', 1.59, 1);
  await axis('basin-approach', 'd', 'x', .87, 1);
  await turn('ripple-look', Math.PI / 2, -.55);
  await mark('look-through-ripple');
  await axis('lip-west', 'a', 'z', -1.11, -1);
  await axis('lip-return', 'd', 'z', 1.53, 1);
  await axis('lip-south', 'w', 'x', 3.35, 1);
  await turn('turn-away', -.63, -.15);
  const selection = { yaw: randomInt(25, 129) / 100, pitch: -randomInt(27, 86) / 100 };
  await turn('unplanned', selection.yaw, selection.pitch);
  await mark('unplanned');
  const end = await page.evaluate(() => ({ state: window.lockNine.snapshot(), replay: window.lockNine.inputLog() }));
  validateReplay(end.replay, { scene: info.scene, ticks: end.state.tick });
  if (video) {
    await writeFile(join(dir, 'stills/unplanned.png'), await page.screenshot({ scale: 'css' }), { flag: 'wx' });
  }
  await page.keyboard.press('Escape');
  const pause = await mark('paused', ['Escape']);
  await page.keyboard.down('w');
  try {
    await sleep(350);
  } finally {
    await page.keyboard.up('w');
  }
  const held = await mark('paused-held', ['w']);
  requireThat(pause.paused && canonical(held) === canonical(pause), 'Pause did not hold tick and position with live input');
  await page.keyboard.press('Escape');
  await waitState(page, 'resume', tick => window.lockNine.snapshot().tick > tick, pause.tick);
  await mark('resumed', ['Escape']);
  await page.keyboard.press('r');
  const reset = await mark('reset', ['r']);
  requireThat(!reset.pumpOn && reset.relayUses === 0 && reset.tick < 10 &&
    Math.hypot(reset.x - start.x, reset.z - start.z) < .02, 'Live reset did not return to entrance');
  requireThat(game.errors.length === 0, `Browser runtime errors: ${game.errors.join('; ')}`);
  return { mount: base.pathname, url: base.href, info: compactInfo(info), cold, marks, selection, end, video };
}

export function compactInfo({ scene, ...info }) {
  return { ...info, scene: { version: scene.version, zone: scene.zone, seed: scene.seed, fov: scene.fov } };
}

export function validateReplay(replay, { scene, ticks } = {}) {
  requireThat(replay?.version === 1 && replay.zone === (scene?.zone ?? 'lock-nine') &&
    replay.start === (scene?.entrance ?? 'entrance') && Array.isArray(replay.inputs) && replay.inputs.length > 0,
  'Missing or invalid W1 tick input replay');
  let count = 0, moving = 0, uses = 0;
  for (const run of replay.inputs) {
    requireThat(Array.isArray(run) && run.length === 6 && run.every(Number.isFinite) && Number.isInteger(run[0]) &&
      run[0] > 0 && Math.abs(run[1]) <= 1 && Math.abs(run[2]) <= 1 && Number.isInteger(run[5]) &&
      run[5] >= 0 && run[5] <= 31, 'Invalid tick input run');
    count += run[0];
    if (run[1] !== 0 || run[2] !== 0) moving += run[0];
    if (run[5] & 1) uses += run[0];
  }
  requireThat((ticks === undefined || count === ticks) && count <= 216000 && moving >= 8 * 60 && uses >= 1,
    `Incomplete route: ${count} ticks (expected ${ticks ?? 'walk'}), ${moving} movement ticks, ${uses} use actions`);
  return { count, moving, uses };
}

export function timingRoute(replay) {
  const { count } = validateReplay(replay);
  requireThat(count <= durationTicks, `Live route exceeds the 30s timing route (${count} ticks)`);
  const inputs = replay.inputs.map(input => [...input]);
  // Keep the remaining time moving while retracing a short step at the final view.
  const remaining = durationTicks - count;
  for (let n = 0; n < remaining; n += 20) {
    inputs.push([Math.min(20, remaining - n), n % 40 === 0 ? -1 : 1, 0, .003, 0, 0]);
  }
  return { ...replay, inputs };
}

export function timingSummary(timing) {
  const { stamps, ticks, visible, end, elapsedMs } = timing;
  requireThat(Array.isArray(stamps) && Array.isArray(ticks) && stamps.length === ticks.length && stamps.length >= 2 &&
    stamps.every(Number.isFinite) && ticks.every(Number.isInteger) && visible === true &&
    Number.isFinite(elapsedMs) && elapsedMs >= 29_950 && stamps.at(-1) - stamps[0] >= 29_900 &&
    ticks[0] < 15 && ticks.at(-1) === durationTicks && end?.tick === durationTicks &&
    end.pumpOn && end.relayUses === 1, 'No complete visible 30s timing route');
  // Integer microseconds avoid rounding a nominal 16.7 ms interval above the budget.
  const us = stamps.map(value => Math.round(value * 1000));
  const frames = us.slice(1).map((value, i) => value - us[i]);
  requireThat(frames.every(n => n > 0) && ticks.every((tick, i) => tick >= 0 && (i === 0 || tick >= ticks[i - 1])),
    'Non-monotonic timing samples');
  frames.sort((a, b) => a - b);
  const mid = Math.floor(frames.length / 2);
  const medianMs = frames.length % 2 ? frames[mid] : (frames[mid - 1] + frames[mid]) / 2;
  return { medianMs: medianMs / 1000, p95Ms: frames[Math.ceil(.95 * frames.length) - 1] / 1000, count: frames.length };
}

export async function frameIntervals(page, route) {
  validateReplay(route, { ticks: durationTicks });
  await page.bringToFront();
  return page.evaluate(async replay => {
    const api = window.lockNine;
    const stamps = [], ticks = [];
    let active = true;
    let visible = true;
    function sample(time) {
      if (!active) return;
      visible &&= document.visibilityState === 'visible';
      stamps.push(time);
      ticks.push(api.snapshot().tick);
      requestAnimationFrame(sample);
    }
    const start = performance.now();
    requestAnimationFrame(sample);
    const end = await api.playReplay(replay);
    await new Promise(resolve => requestAnimationFrame(resolve));
    active = false;
    return { stamps, ticks, visible, end, elapsedMs: performance.now() - start };
  }, route);
}

export async function profile(game, route, browser, launchMode) {
  requireThat(hardware(game.info) && native(game.info) && game.page.video() === null, 'Timing requires native hardware without video');
  const timing = await frameIntervals(game.page, route);
  requireThat(game.errors.length === 0, `Timing browser errors: ${game.errors.join('; ')}`);
  const after = await inspectCanvas(game.page, browser, launchMode);
  const summary = timingSummary(timing);
  return {
    reference: 'foreground requestAnimationFrame intervals; no recorder, trace, screenshot, or DevTools profiling',
    preset: game.info.preset, adapter: compactInfo(after), cold: game.cold, diagnostics: normal, recordedVideo: false,
    ...timing, ...summary,
  };
}

export async function probeVideo(path) {
  const { stdout } = await exec('ffprobe', ['-v', 'error', '-show_entries',
    'format=duration,format_name:stream=codec_name,codec_type,width,height', '-of', 'json', path]);
  const result = JSON.parse(stdout);
  const video = result.streams.filter(s => s.codec_type === 'video');
  const seconds = Number(result.format.duration);
  requireThat(result.format.format_name.includes('webm') && video.length === 1 && video[0].codec_name.startsWith('vp') &&
    video[0].width === viewport.width && video[0].height === viewport.height && seconds >= 8,
  'Expected unscaled 1280×720 WebM at least eight seconds long');
  return { seconds, width: video[0].width, height: video[0].height, codec: video[0].codec_name };
}

export async function headlessReplay(scenePath, replayPath, end) {
  const outputs = [];
  for (const renderHz of [30, 144]) {
    const { stdout } = await exec('dotnet', ['run', '--project', 'src/Replay', '--', '--scene', scenePath,
      '--replay', replayPath, '--render-hz', String(renderHz)], { timeout: 120_000 });
    outputs.push({ renderHz, result: JSON.parse(stdout.trim().split('\n').at(-1)) });
  }
  const result = outputs[0].result;
  requireThat(canonical(result) === canonical(outputs[1].result) && result.Tick === end.tick &&
    result.PumpOn && result.RelayTick === end.relayTick && result.Events?.length === 1 &&
    result.Events[0].Kind === 'pump-restored' && result.Events[0].Entity.Object === 'relay-switch' &&
    ['X', 'Y', 'Z', 'Yaw', 'Pitch'].every(key => Math.abs(result.Player[key] - end[key.toLowerCase()]) < 1e-8),
  'Desktop C# replay is not deterministic at 30/144 Hz and equivalent to browser final state');
  return outputs;
}
