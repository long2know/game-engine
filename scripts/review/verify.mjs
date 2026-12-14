import { open } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hardware, loopback, native } from './browser.mjs';
import { gates, lockedPhase, variants } from './optics.mjs';
import { probeVideo, timingRoute, timingSummary, validateReplay } from './play.mjs';
import { verifySurveyTrace } from './survey.mjs';
import { hydraulicShots, verifyBasinTraversal, verifyHydraulics } from './hydraulics.mjs';
import {
  canonical, checks, isDigest, mounts, normal, readJson, readPacket, requireThat, stills, target, viewport,
} from './packet.mjs';

const same = (a, b) => canonical(a) === canonical(b);
const scenePath = 'wwwroot/scene/w1.json';
const bakePaths = ['layout.json', 'blue.bin', 'red.bin'].map(name => `wwwroot/bake/${name}`);

export function gradeErrors(packet, qa, requirePass = true) {
  const errors = [];
  if (!qa || qa.B !== packet.B || qa.preset !== target.preset || typeof qa.reviewer !== 'string' ||
      typeof qa.checks !== 'object' || qa.checks === null ||
      Object.keys(qa).sort().join() !== 'B,checks,preset,reviewer' ||
      Object.keys(qa.checks).sort().join() !== [...checks].sort().join()) return ['Independent QA findings schema/IDs mismatch'];
  for (const id of checks) {
    const entry = qa.checks[id];
    if (!entry || !['PASS', 'FAIL', 'UNMEASURED'].includes(entry.status) || typeof entry.note !== 'string' ||
        !Array.isArray(entry.evidence)) {
      errors.push(`${id}: invalid independent finding`);
      continue;
    }
    if (requirePass && entry.status !== 'PASS') errors.push(`${id}: independent QA ${entry.status}${entry.note ? ` — ${entry.note}` : ''}`);
    if (entry.status !== 'UNMEASURED') {
      const valid = entry.evidence.some(ref => {
        if (!packet.files.has(ref?.file)) return false;
        if (variants[id]) return ref.file.startsWith(`optics/${id}/`) && ref.file.endsWith('.png');
        if (id === 'motion') return ref.file === 'walk.webm' && Number.isFinite(ref.seconds) && ref.seconds >= 0;
        if (id === 'gameplay') return ['root.json', 'subpath.json', 'native-replay.json'].includes(ref.file);
        if (id === 'container') return ref.file === 'docker.json';
        return ref.file === 'timing.json';
      });
      if (!qa.reviewer.trim() || !entry.note.trim() || !valid) errors.push(`${id}: measured finding needs a reviewer, observation and real proof reference`);
    }
  }
  return errors;
}

function assertAdapter(info, scene, exposure) {
  requireThat(native(info) && hardware(info) && info.stage === 'dressed' && info.bakeReady === true && info.exposure === exposure,
    `Not the same dressed native High hardware scene: ${info?.renderer ?? 'adapter missing'}`);
  requireThat(info.scene.zone === scene.zone && info.scene.seed === scene.seed &&
    info.scene.fov === scene.fov && info.scene.version === scene.version, 'Browser scene settings mismatch');
}

function verifyCold(cold, build) {
  requireThat(cold && Array.isArray(cold.files) && Number.isFinite(cold.bootMs) && cold.bootMs > 0 &&
    Number.isFinite(cold.transferBytes) && cold.transferBytes > 0, 'Cold boot bytes or time unmeasured');
  requireThat(cold.decodedBytes === cold.files.reduce((sum, f) => sum + f.bytes, 0) && cold.decodedBytes > 0,
    'Cold payload total does not match observed bytes');
  verifyServed(cold.files, build);
  requireThat(cold.files.some(f => f.path === 'wwwroot/index.html' && f.mime === 'text/html') &&
    cold.files.some(f => /^wwwroot\/_framework\/.*\.wasm$/.test(f.path) && f.mime === 'application/wasm') &&
    cold.files.some(f => f.path === 'wwwroot/_framework/dotnet.js' && /^(text|application)\/javascript$/.test(f.mime)) &&
    cold.files.some(f => /^wwwroot\/assets\/.+\.js$/.test(f.path) && /^(text|application)\/javascript$/.test(f.mime)) &&
    [scenePath, ...bakePaths].every(path => cold.files.some(f => f.path === path)), 'Cold boot missing served WASM, game bundle, scene or bake');
}

function verifyServed(files, build) {
  requireThat(Array.isArray(files) && files.every(f => {
    const expected = build.get(f.path);
    return expected && expected.bytes > 0 && f.bytes === expected.bytes && f.sha256 === expected.sha256;
  }), 'Served bytes do not match frozen build B');
}

function verifyLive(live, { B, build, scene, path, video, exposure, reference }) {
  requireThat(Number.isFinite(exposure) && exposure > 0 && live.B === B && live.mount === path &&
    loopback(live.url).pathname === path && live.video === video, 'Live mount/build mismatch');
  assertAdapter(live.info, scene, exposure);
  requireThat(live.info.renderer === reference.renderer && live.info.browser === reference.browser, 'Mount adapter mismatch');
  requireThat(live.http.health?.status === 200 && live.http.health?.body?.game === 'lock-nine' &&
    live.http.health?.body?.status === 'ok' && live.http['__w1_missing__.wasm'] === 404 &&
    live.http['_framework/__w1_missing__.js'] === 404 && (path === mounts.root || live.http.outsideMount === 404),
  'Host health and missing-file or mount checks failed');
  verifyCold(live.cold, build);
  const marks = Object.fromEntries(live.marks.map(m => [m.id, m]));
  const state = id => marks[id]?.state;
  const has = (id, key) => marks[id]?.keys.includes(key);
  requireThat(live.marks.length === Object.keys(marks).length &&
    live.marks.every((m, i) => Number.isFinite(m.ms) && m.ms >= 0 && (!i || m.ms > live.marks[i - 1].ms)) &&
    has('start', 'r') && has('wall-blocked', 'a') && has('hall-entry', 'w') && has('relay-on', 'e') &&
    has('second-use', 'e') && has('lip-west', 'a') && has('lip-south', 'w') && has('paused', 'Escape') &&
    has('paused-held', 'w') && has('resumed', 'Escape') && has('reset', 'r'), 'Missing transferred live keyboard actions');
  const wall = scene.objects.find(o => o.id === 'passage-west');
  const x = wall.at[0] + wall.size[0] / 2;
  requireThat(state('wall-blocked').x > x + .18 && state('wall-blocked').x < x + .29 &&
    state('wall-blocked').tick - state('passage-wall').tick >= 20 && state('hall-entry').z <= 2.92 &&
    state('relay-reach').canUse && state('relay-on').pumpOn && state('relay-on').relayUses === 1 &&
    state('second-use').relayUses === 1 && state('second-use').relayTick === state('relay-on').relayTick &&
    state('lip-west').z <= -1.11 && state('lip-south').x >= 3.35 && state('look-through-ripple').pitch < -.50 &&
    state('paused').paused && same(state('paused'), state('paused-held')) && !state('resumed').paused &&
    state('resumed').tick > state('paused').tick && state('reset').relayUses === 0 && !state('reset').pumpOn &&
    Math.hypot(state('reset').x - state('start').x, state('reset').z - state('start').z) < .02 && state('reset').tick < 10,
  'Collision, walk, relay, pause/resume, or reset failed');
  const chosen = state('unplanned');
  requireThat(chosen.pumpOn && Math.abs(chosen.pitch - live.selection.pitch) < .20 &&
    Math.abs(chosen.yaw - live.selection.yaw) < .20 && marks.unplanned.ms - marks.start.ms >= 8000 &&
    scene.poses.every(pose => Math.hypot(pose.eye[0] - chosen.x, pose.eye[2] - chosen.z) > .05 ||
      Math.abs(chosen.yaw - pose.yaw) > .05), 'Missing live unplanned view or uninterrupted active route');
  validateReplay(live.end.replay, { scene, ticks: live.end.state.tick });
}

async function assertPng(path, size) {
  const fd = await open(path, 'r');
  try {
    const bytes = Buffer.alloc(33);
    const { bytesRead } = await fd.read(bytes);
    requireThat(bytesRead === bytes.length && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR' &&
      bytes.readUInt32BE(16) === (size.width ?? size.w) && bytes.readUInt32BE(20) === (size.height ?? size.h),
    `Not a native PNG at expected dimensions: ${path}`);
  } finally {
    await fd.close();
  }
}

export async function verifyQualifications(packet) {
  const errors = [];
  let rework = false;
  const check = async (label, action) => {
    try { await action(); } catch (error) { errors.push(`${label}: ${error.message}`); }
  };
  const file = name => {
    requireThat(packet.files.get(name)?.bytes > 0, `missing ${name}`);
    return join(packet.dir, name);
  };
  const json = name => readJson(file(name));
  const build = new Map(packet.build.map(f => [f.path, f]));
  let scene, settings, exposure, qa, video, rootPlay, replay, optical;
  await check('settings', async () => {
    scene = await readJson(join(packet.buildDir, scenePath));
    settings = await json('settings.json');
    requireThat(settings.B === packet.B && settings.stage === 'dressed' && same(settings.target, target) &&
      same(settings.viewport, viewport) && same(settings.normal, normal) && settings.viewpointPhase === lockedPhase &&
      isDigest(settings.source?.sha256) && settings.source.count > 0 && settings.sourceRelation &&
      scene.version === 1 && scene.zone === 'lock-nine' && Number.isInteger(scene.seed) && scene.fov > 0 &&
      same(settings.scene, build.get(scenePath)), 'Incomplete frozen scene/source/diagnostics/settings');
    requireThat(packet.build.some(f => f.path.endsWith('.runtimeconfig.json')) && packet.build.some(f => f.path === 'Host.dll'),
      'Publish does not contain the production ASP.NET host');
    requireThat(bakePaths.every(path => build.get(path)?.bytes > 0 && same(settings.bakes[path.split('/').at(-1)], build.get(path))) &&
      settings.bakes['blue.bin'].sha256 !== settings.bakes['red.bin'].sha256, 'Missing or identical diagnostic rebake');
    for (const name of ['chrome', 'root', 'subpath', 'optical-captures', 'video', 'timing', 'native-replay']) {
      const result = settings.collection[name];
      requireThat(result?.status === 'PASS', `${name}: ${result?.status ?? 'UNMEASURED'} — ${result?.error ?? 'no result'}`);
    }
  });
  for (const [mount, path] of Object.entries(mounts)) {
    await check(`${mount} live gameplay`, async () => {
      const live = await json(`${mount}.json`);
      if (mount === 'root') {
        rootPlay = live;
        exposure = live.info.exposure;
      }
      verifyLive(live, { B: packet.B, build, scene, path, video: mount === 'root', exposure, reference: rootPlay.info });
    });
  }
  await check('walk video and replay', async () => {
    const path = file('walk.webm');
    video = await json('video.json');
    requireThat(video.B === packet.B && video.preset === target.preset && video.raw === true && video.mount === mounts.root &&
      video.routeTrace === 'root.json' && same(video.recordSize, viewport), 'Video identity does not match B and the native High walk');
    const probed = await probeVideo(path);
    requireThat(Object.keys(probed).every(key => probed[key] === video[key]), 'Raw video stream settings differ from recorded measurements');
    requireThat(video.seconds + .75 >= rootPlay.marks.find(m => m.id === 'unplanned').ms / 1000, 'Video does not cover the active walk');
    replay = await json('replay.json');
    requireThat(same(replay, rootPlay.end.replay), 'Replay is not the recorded keyboard input log');
    validateReplay(replay, { scene, ticks: rootPlay.end.state.tick });
    await assertPng(file('stills/unplanned.png'), viewport);
  });
  await check('deterministic native replay', async () => {
    const native = await json('native-replay.json');
    const [a, b] = native;
    const end = rootPlay.end.state;
    requireThat(native.length === 2 && a.renderHz === 30 && b.renderHz === 144 && same(a.result, b.result) &&
      a.result.Tick === end.tick && a.result.PumpOn && a.result.RelayTick === end.relayTick &&
      a.result.Events?.length === 1 && a.result.Events[0].Kind === 'pump-restored' &&
      a.result.Events[0].Entity.Object === 'relay-switch' &&
      ['X', 'Y', 'Z', 'Yaw', 'Pitch'].every(key => Math.abs(a.result.Player[key] - end[key.toLowerCase()]) < 1e-8),
    'Native 30/144 Hz did not reproduce WASM game state and relay event');
  });
  if (scene?.activity) await check('survey motion and contact', async () => {
    const survey = await json('survey.json');
    const input = await json('survey-replay.json');
    requireThat(settings?.collection?.survey?.status === 'PASS' && survey.B === packet.B &&
      survey.preset === target.preset && survey.raw === true, 'Survey was not recorded from this High build');
    assertAdapter(survey.info, scene, exposure);
    requireThat(survey.info.renderer === rootPlay.info.renderer && survey.info.browser === rootPlay.info.browser,
      'Survey and the live walk used different devices');
    verifyCold(survey.cold, build);
    const video = await probeVideo(file('survey.webm'));
    requireThat(same(video, survey.video) && survey.marks.settled.ms / 1000 <= video.seconds + .75,
      'Raw video stream does not cover the activity replay');
    verifySurveyTrace(survey, input, scene);
  });
  if (scene?.hydraulics) await check('rendered basin fill', async () => {
    const hydro = await json('hydraulics.json');
    requireThat(settings?.collection?.hydraulics?.status === 'PASS' && hydro.B === packet.B &&
      hydro.pose === 'basin' && hydro.info.renderer === rootPlay.info.renderer && hydro.info.browser === rootPlay.info.browser,
    'Basin fill was not captured at the locked pose on the same hardware and build');
    assertAdapter(hydro.info, scene, exposure);
    verifyHydraulics(hydro.samples, scene);
    for (const id of hydraulicShots) await assertPng(file(`hydraulics/${id}.png`), viewport);
    verifyBasinTraversal(hydro.traversal, await json('basin-traverse-replay.json'), scene);
  });
  await check('native presets and matched art stills', async () => {
    optical = await json('optics.json');
    requireThat(optical.B === packet.B, 'Optical captures were not made from B');
    assertAdapter(optical.info, scene, exposure);
    requireThat(optical.info.renderer === rootPlay.info.renderer && optical.info.browser === rootPlay.info.browser,
      'Optical captures used a different adapter');
    verifyServed(optical.bakeObserved, build);
    requireThat(bakePaths.every(path => optical.bakeObserved.some(f => f.path === path)), 'Diagnostic blue/red atlases were not observed');
    for (const id of stills) {
      const frame = optical.frames.find(f => f.pose === id);
      const expected = `stills/${id}.png`;
      requireThat(frame?.file === expected && frame.tick === 0 && frame.exposure === exposure &&
        same(frame.diagnostics, { ...normal, phase: lockedPhase }), `Missing locked ${id} capture`);
      await assertPng(file(expected), viewport);
    }
  });
  for (const [name, shots] of Object.entries(variants)) {
    await check(`${name} geometric proof`, async () => {
      const result = optical?.proofs?.[name];
      if (result?.status === 'FAIL') rework = true;
      requireThat(result?.status === 'PASS', `${result?.status ?? 'UNMEASURED'} — ${result?.error ?? 'no measurements'}`);
      requireThat(result.metrics && Object.values(result.metrics).every(Number.isFinite) && gates[name](result.metrics) &&
        result.geometry && result.previews?.length > 0 && result.cropRects, 'Measured pixels do not meet predeclared geometric gate');
      for (const [id, [pose, diag]] of Object.entries(shots)) {
        const frame = result.frames[id];
        const expected = `optics/${name}/${id}.png`;
        requireThat(frame?.file === expected && frame.pose === pose && frame.tick === 0 && frame.exposure === exposure &&
          same(frame.diagnostics, { ...normal, ...diag }), `Wrong/missing locked ${id} comparison`);
        await assertPng(file(expected), viewport);
      }
      for (const preview of result.previews) {
        const id = Object.keys(result.cropRects).sort((a, b) => b.length - a.length)
          .find(crop => preview.endsWith(`-${crop}.png`));
        const rect = result.cropRects[id];
        requireThat(preview.startsWith(`optics/${name}/`) && rect && [rect.x, rect.y, rect.w, rect.h].every(Number.isInteger) &&
          rect.x >= 0 && rect.y >= 0 && rect.w > 0 && rect.h > 0 && rect.x + rect.w <= viewport.width &&
          rect.y + rect.h <= viewport.height, 'Invalid/missing optical crop reference');
        await assertPng(file(preview), rect);
      }
    });
  }
  await check('30s hardware performance', async () => {
    const timing = await json('timing.json');
    const timingInput = await json('timing-route.json');
    requireThat(timing.B === packet.B && timing.preset === target.preset && timing.recordedVideo === false &&
      same(timing.diagnostics, normal), 'Timing build, preset, recording, or diagnostics mismatch');
    assertAdapter(timing.adapter, scene, exposure);
    requireThat(timing.adapter.renderer === rootPlay.info.renderer && timing.adapter.browser === rootPlay.info.browser,
      'Timing and captures used different devices');
    verifyCold(timing.cold, build);
    requireThat(same(timingInput, timingRoute(replay)), 'Timing route does not use this packet’s recorded replay');
    validateReplay(timingInput, { scene, ticks: 1800 });
    const measured = timingSummary(timing);
    requireThat(measured.medianMs === timing.medianMs && measured.p95Ms === timing.p95Ms &&
      measured.count === timing.count, 'Reported timing does not match raw frame intervals');
    if (measured.medianMs > 16.7 || measured.p95Ms >= 25) rework = true;
    requireThat(measured.medianMs <= 16.7 && measured.p95Ms < 25,
      `Frame budget missed: median ${measured.medianMs.toFixed(2)} ms, p95 ${measured.p95Ms.toFixed(2)} ms`);
  });
  await check('local Docker image smoke', async () => {
    const docker = await json('docker.json');
    if (docker.status === 'FAIL') rework = true;
    requireThat(docker.status === 'PASS', `${docker.status ?? 'UNMEASURED'} — ${docker.error ?? 'no local image run'}`);
    requireThat(docker.B === packet.B && docker.preset === target.preset && docker.imageBuild === packet.B &&
      /^sha256:[a-f0-9]{64}$/.test(docker.image?.id) &&
      docker.image.port === 8080 && docker.image.user, 'Image or image /app build identity mismatch');
    for (const [mount, path] of Object.entries(mounts)) {
      const live = docker.mounts?.[mount];
      requireThat(Number.isInteger(live?.uid) && live.uid > 0, `${mount}: image non-root run missing or failed`);
      verifyLive(live, { B: packet.B, build, scene, path, video: false, exposure, reference: rootPlay.info });
    }
  });
  await check('independent QA', async () => {
    qa = await json('qa.json');
    errors.push(...gradeErrors(packet, qa));
    rework ||= Object.values(qa?.checks ?? {}).some(entry => entry?.status === 'FAIL');
    const motion = qa?.checks?.motion;
    if (motion?.status === 'PASS' && video) {
      requireThat(motion.evidence.some(ref => ref.file === 'walk.webm' && ref.seconds <= video.seconds &&
        ref.seconds * 1000 >= rootPlay.marks.find(m => m.id === 'start').ms - 500 &&
        ref.seconds * 1000 <= rootPlay.marks.find(m => m.id === 'unplanned').ms + 500),
      'Motion observation does not reference a timestamp on the live walk');
    }
  });
  return { errors, status: errors.length ? rework ? 'REWORK' : 'BLOCKED' : 'AWAITING_OWNER' };
}

async function main(path, expected, ...extra) {
  requireThat(path && !extra.length, 'Usage: npm run verify:w1 -- <manifest> [<expected-P>]');
  const packet = await readPacket(path);
  requireThat(!expected || expected === packet.P, `P differs from expected ${expected}`);
  const { status, errors } = await verifyQualifications(packet);
  console.log(`${status} B=${packet.B} P=${packet.P} preset=${packet.preset}`);
  if (errors.length) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else console.log('Verified local evidence only. No publication or owner art approval is granted.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await main(...process.argv.slice(2));
  } catch (error) {
    console.error(`BLOCKED: ${error.message}`);
    process.exitCode = 1;
  }
}
