import { execFile, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { promisify } from 'node:util';
import { PNG } from 'pngjs';
import { camera, floorHit, refractedProjection } from '../../scripts/review/geometry.mjs';
import { lockedPhase, variants } from '../../scripts/review/optics.mjs';
import { probeVideo, timingRoute, timingSummary } from '../../scripts/review/play.mjs';
import {
  checks, hashJson, mounts, normal, readJson, sealPacket, stills, target, tree, viewport, writeJson,
} from '../../scripts/review/packet.mjs';

const exec = promisify(execFile);
const work = join('tests/Review', `.regression-${randomUUID()}`);
const { activity: _activity, hydraulics: _hydraulics, ...scene } = await readJson('web/public/scene/w1.json');
const exposure = .96;
let B, buildFiles, build, video, next = 0;

const machine = {
  canvas: [1280, 720], buffer: [1280, 720], viewport: [1280, 720], dpr: 1, renderScale: 1, hudFree: true,
  channel: 'chrome', browser: 'Chrome/158.0.0.0', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070, OpenGL)',
  devices: [{ vendorId: 0x10de, deviceString: 'NVIDIA GeForce RTX 3070' }], webgl: 'WebGL 2.0',
  preset: 'High', stage: 'dressed', bakeReady: true, exposure,
  scene: { version: scene.version, zone: scene.zone, seed: scene.seed, fov: scene.fov },
};
const normalPng = PNG.sync.write(new PNG({ ...viewport }));
const crop = { x: 10, y: 10, w: 17, h: 17 };
const cropPng = PNG.sync.write(new PNG({ width: crop.w, height: crop.h }));
const replay = { version: 1, zone: scene.zone, start: scene.entrance, inputs: [[509, 0, 1, 0, 0, 0], [1, 0, 0, 0, 0, 1]] };

before(async () => {
  await mkdir(work);
  const pub = join(work, 'publish');
  const fakeFiles = {
    'Host.dll': 'synthetic host', 'Host.runtimeconfig.json': '{}',
    'wwwroot/index.html': '<p>fixture</p>', 'wwwroot/scene/w1.json': JSON.stringify(scene),
    'wwwroot/assets/game.js': '/* fixture */', 'wwwroot/_framework/native.wasm': 'fixture',
    'wwwroot/_framework/dotnet.js': '/* fixture */', 'wwwroot/bake/layout.json': '{}',
    'wwwroot/bake/blue.bin': 'synthetic blue', 'wwwroot/bake/red.bin': 'synthetic red',
    'wwwroot/bake/heritage.bin': 'synthetic heritage',
  };
  for (const [file, text] of Object.entries(fakeFiles)) {
    await mkdir(join(pub, file, '..'), { recursive: true });
    await writeFile(join(pub, file), text);
  }
  buildFiles = await tree(pub);
  B = hashJson(buildFiles);
  build = join(work, B, 'build');
  await mkdir(join(work, B));
  const { rename } = await import('node:fs/promises');
  await rename(pub, build);
  await exec('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=5',
    '-t', '9', '-c:v', 'libvpx', '-deadline', 'realtime', '-threads', '1', join(work, 'fixture.webm')]);
  video = await probeVideo(join(work, 'fixture.webm'));
});

after(async () => {
  for (let n = 1; n <= next; n++) await chmod(join(work, B, `unit-${n}`), 0o755).catch(() => {});
  await chmodFilesForCleanup(work);
  await rm(work, { recursive: true, force: true });
});

async function chmodFilesForCleanup(path) {
  const { readdir } = await import('node:fs/promises');
  const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
  await chmod(path, 0o755).catch(() => {});
  for (const entry of entries) if (entry.isDirectory()) await chmodFilesForCleanup(join(path, entry.name));
}

function cold() {
  const files = buildFiles.filter(f => f.path.startsWith('wwwroot/')).map(f => ({
    ...f, mime: f.path.endsWith('.wasm') ? 'application/wasm' : f.path.endsWith('.js') ? 'text/javascript' :
      f.path.endsWith('.html') ? 'text/html' : 'application/octet-stream',
  }));
  return { bootMs: 200, files, decodedBytes: files.reduce((sum, f) => sum + f.bytes, 0), transferBytes: 1234 };
}

function gameplay(mount) {
  const enter = scene.poses.find(p => p.id === scene.entrance);
  const start = { tick: 0, x: enter.eye[0], y: 0, z: enter.eye[2], paused: false, pumpOn: false,
    yaw: enter.yaw, pitch: enter.pitch, canUse: false, relayUses: 0, relayTick: -1 };
  const end = { ...start, tick: 510, x: 3.4, z: 1.65, yaw: .82, pitch: -.58, pumpOn: true, relayUses: 1, relayTick: 310 };
  const active = { ...end, paused: true };
  const action = (id, ms, state, ...keys) => ({ id, keys, state, ms });
  const wall = scene.objects.find(o => o.id === 'passage-west');
  const x = wall.at[0] + wall.size[0] / 2 + .247;
  const marks = [
    action('start', 100, start, 'r'),
    action('passage-wall', 510, { ...start, tick: 24, x: -.966 }, 'a'),
    action('wall-blocked', 925, { ...start, tick: 50, x }, 'a'),
    action('hall-entry', 3800, { ...start, tick: 222, z: 2.90 }, 'w'),
    action('relay-reach', 5200, { ...start, tick: 309, canUse: true }, 'w'),
    action('relay-on', 5215, { ...end, tick: 310 }, 'e'),
    action('second-use', 5375, { ...end, tick: 320 }, 'e'),
    action('look-through-ripple', 5410, { ...end, tick: 322 }),
    action('lip-west', 6540, { ...end, tick: 390, z: -1.14 }, 'a'),
    action('lip-south', 7540, { ...end, tick: 450 }, 'w'),
    action('unplanned', 8580, end),
    action('paused', 8610, active, 'Escape'),
    action('paused-held', 8650, active, 'w'),
    action('resumed', 8680, { ...end, tick: 514 }, 'Escape'),
    action('reset', 8700, start, 'r'),
  ];
  return { B, mount, url: `http://127.0.0.1:5080${mount}`, video: mount === '/', info: machine,
    http: { health: { status: 200, body: { game: 'lock-nine', status: 'ok' } },
      '__w1_missing__.wasm': 404, '_framework/__w1_missing__.js': 404, outsideMount: 404 },
    marks, cold: cold(), selection: { yaw: end.yaw, pitch: end.pitch }, end: { state: end, replay } };
}

const dry = { dryNoise: 0, dryChange: 0 };
// Synthetic structural fixture. The numbers below are never emitted by collection or used as a real baseline.
const opticalMetrics = {
  gi: { ...dry, giIncrease: 3, redIncrease: 3, blueDecrease: 3, receiverNoise: 0, restoredDiff: 0 },
  refraction: { ...dry, predictedShift: 22, errorPx: 1, correlation: .90, unshifted: .13, variance: 7 },
  caustics: { ...dry, samples: 130, repeatNoise: 0, sameWorldBand: .94, focusBandA: 5, focusBandB: 6,
    advanceDifference: 4, phaseBandCorrelation: .5, bandShiftMeters: .13, flatResidual: .1, blockedResidual: .1, flatSunFootprint: 9 },
  reflection: { ...dry, offscreen: 1, notchErrorA: .4, notchErrorB: .8, notchContrastA: 6, notchContrastB: 5,
    noiseA: 0, noiseB: 0, tileErrorA: .4, tileErrorB: 1, tileCorrelationA: .9, tileCorrelationB: .92 },
  shadow: { ...dry, footGap: 0, predictedShift: 38, oldSamples: 18, newSamples: 21,
    oldFootprintBrightens: 7, newFootprintDarkens: 7, noise: 0 },
};

async function fixture(customize = data => data) {
  const run = `unit-${++next}`;
  const dir = join(work, B, run);
  await mkdir(join(dir, 'stills'), { recursive: true });
  await copyFile(join(work, 'fixture.webm'), join(dir, 'walk.webm'));
  const begin = gameplay(mounts.root);
  const frame = (file, pose, diagnostics) => ({ file, pose, diagnostics, tick: 0, exposure });
  const timing = { stamps: Array.from({ length: 1801 }, (_, i) => i * 1000 / 60),
    ticks: Array.from({ length: 1801 }, (_, i) => i), elapsedMs: 30_005, visible: true,
    end: { ...begin.end.state, tick: 1800 }, B, preset: target.preset, adapter: machine,
    diagnostics: normal, recordedVideo: false, cold: cold() };
  const native = { Tick: 510, Player: { X: 3.4, Y: 0, Z: 1.65, Yaw: .82, Pitch: -.58 },
    PumpOn: true, RelayTick: 310, Events: [{ Kind: 'pump-restored', Entity: { Object: 'relay-switch' } }] };
  const docs = {
    'settings.json': { B, target, stage: 'dressed', source: { count: 1, sha256: hashJson(scene) },
      sourceRelation: 'synthetic fixture', scene: buildFiles.find(f => f.path === 'wwwroot/scene/w1.json'),
      bakes: Object.fromEntries(buildFiles.filter(f => f.path.startsWith('wwwroot/bake/')).map(f => [f.path.split('/').pop(), f])),
      normal, viewpointPhase: lockedPhase, viewport,
      collection: Object.fromEntries(['chrome', 'root', 'subpath', 'optical-captures', 'video', 'timing', 'native-replay']
        .map(id => [id, { status: 'PASS' }])),
    },
    'video.json': { ...video, B, mount: '/', preset: target.preset, raw: true, routeTrace: 'root.json', recordSize: viewport },
    'root.json': begin,
    'subpath.json': gameplay(mounts.subpath),
    'replay.json': replay,
    'native-replay.json': [{ renderHz: 30, result: native }, { renderHz: 144, result: native }],
    'timing-route.json': timingRoute(replay),
    'timing.json': { ...timing, ...timingSummary(timing) },
    'optics.json': { B, info: machine, frames: stills.map(id => frame(`stills/${id}.png`, id, { ...normal, phase: lockedPhase })),
      bakeObserved: cold().files, proofs: {} },
    'docker.json': { status: 'PASS', B, preset: target.preset, imageBuild: B,
      image: { id: `sha256:${hashJson('synthetic image')}`, user: '1654', port: 8080 },
      mounts: Object.fromEntries(Object.entries(mounts).map(([name, path]) => [name, { ...gameplay(path), uid: 1654, video: false }])) },
    'qa.json': { B, preset: 'High', reviewer: 'structural test fixture', checks: {} },
  };
  for (const id of [...stills, 'unplanned']) await writeFile(join(dir, `stills/${id}.png`), normalPng);
  for (const [effect, shots] of Object.entries(variants)) {
    const folder = `optics/${effect}`;
    await mkdir(join(dir, folder), { recursive: true });
    const frames = {};
    for (const [key, [pose, diag]] of Object.entries(shots)) {
      const path = `${folder}/${key}.png`;
      await writeFile(join(dir, path), normalPng);
      frames[key] = frame(path, pose, { ...normal, ...diag });
    }
    const preview = `${folder}/test-crop.png`;
    await writeFile(join(dir, preview), cropPng);
    docs['optics.json'].proofs[effect] = { frames, previews: [preview], status: 'PASS',
      cropRects: { crop }, geometry: { fixture: true }, metrics: opticalMetrics[effect] };
  }
  for (const id of checks) {
    const evidence = variants[id] ? { file: docs['optics.json'].proofs[id].previews[0] } :
      id === 'motion' ? { file: 'walk.webm', seconds: 5 } :
        { file: { gameplay: 'root.json', container: 'docker.json', performance: 'timing.json' }[id] };
    docs['qa.json'].checks[id] = { status: 'PASS', note: 'synthetic; exercises verifier requirements only', evidence: [evidence] };
  }
  customize(docs);
  for (const [path, content] of Object.entries(docs)) await writeJson(join(dir, path), content);
  return sealPacket(dir, { B, files: buildFiles }, run);
}

function verify(path, P) {
  const result = spawnSync(process.execPath, ['scripts/review/verify.mjs', path, ...(P ? [P] : [])], { encoding: 'utf8' });
  return { code: result.status, message: result.stdout + result.stderr };
}

test('qualified local packet verifies without owner or Docker approval', async () => {
  const { path, P } = await fixture();
  const { code, message } = verify(path, P);
  assert.equal(code, 0, message);
  assert.match(message, /AWAITING_OWNER/);
  assert.match(message, /No publication or owner art approval/);
  assert.equal(verify(path, '0'.repeat(64)).code, 1);
});

test('deleting the original video fails integrity', async () => {
  const { path } = await fixture();
  const dir = join(path, '..');
  await chmod(dir, 0o755);
  await rm(join(dir, 'walk.webm'));
  const { code, message } = verify(path);
  assert.equal(code, 1);
  assert.match(message, /missing\/duplicate walk\.webm/);
});

test('modifying the served bake invalidates B', async () => {
  const { path } = await fixture();
  const bake = join(build, 'wwwroot/bake/blue.bin');
  try {
    await writeFile(bake, 'tampered bake');
    const { code, message } = verify(path);
    assert.equal(code, 1);
    assert.match(message, /changed wwwroot\/bake\/blue\.bin/);
  } finally {
    await writeFile(bake, 'synthetic blue');
  }
});

test('a build with heritage probes cannot qualify with only Pump Works lighting observed', async () => {
  const { path } = await fixture(docs => {
    const optics = docs['optics.json'];
    optics.bakeObserved = optics.bakeObserved.filter(f => f.path !== 'wwwroot/bake/heritage.bin');
  });
  const { code, message } = verify(path);
  assert.equal(code, 1);
  assert.match(message, /Not all lighting data was observed/);
});

test('a freshly sealed packet still rejects Low timing and unmeasured optical results', async () => {
  const { path } = await fixture(docs => {
    docs['timing.json'].preset = 'Low';
    docs['optics.json'].proofs.reflection.status = 'UNMEASURED';
    docs['qa.json'].checks.caustics.status = 'UNMEASURED';
  });
  const { code, message } = verify(path);
  assert.equal(code, 1);
  assert.match(message, /Timing build, preset/);
  assert.match(message, /reflection geometric proof: UNMEASURED/);
  assert.match(message, /caustics: independent QA UNMEASURED/);
});

test('failed geometric proof is rework even if findings say PASS', async () => {
  const { path } = await fixture(docs => { docs['optics.json'].proofs.shadow.status = 'FAIL'; });
  const { code, message } = verify(path);
  assert.equal(code, 1);
  assert.match(message, /REWORK/);
  assert.match(message, /shadow geometric proof: FAIL/);
});

test('software adapter cannot qualify the hardware route', async () => {
  const { path } = await fixture(docs => {
    docs['timing.json'].adapter = { ...machine, renderer: 'ANGLE (Google, Vulkan SwiftShader Device)' };
  });
  const { code, message } = verify(path);
  assert.equal(code, 1);
  assert.match(message, /Not the same dressed native High hardware scene/);
});

test('no local container smoke cannot qualify W1', async () => {
  const { path } = await fixture(docs => {
    docs['docker.json'] = { status: 'UNMEASURED', error: 'Docker daemon unavailable' };
  });
  const { code, message } = verify(path);
  assert.equal(code, 1);
  assert.match(message, /Docker image smoke: UNMEASURED — Docker daemon unavailable/);
});

test('default CDP configuration refuses a non-loopback browser', () => {
  const result = spawnSync(process.execPath, ['scripts/review/w1.mjs', 'checkpoint', 'graybox', 'http://127.0.0.1:5173/'], {
    env: { ...process.env, LOCK_NINE_REVIEW_CDP: 'http://192.0.2.1:9222' },
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Expected a loopback HTTP URL/);
});

test('flat oblique sightline has different Snell and bypass floor projections', () => {
  const cam = camera(scene, 'refraction');
  const ray = cam.ray([640, 360]);
  const bent = floorHit(cam.pose.eye, ray, scene.basin, true);
  const straight = floorHit(cam.pose.eye, ray, scene.basin, false);
  const predicted = refractedProjection(cam, bent, scene.basin);
  const bypass = cam.project(bent);
  assert.ok(Math.abs(straight[0] - bent[0] - .219) < .02);
  assert.ok(Math.hypot(predicted[0] - 640, predicted[1] - 360) < 1e-6);
  assert.ok(Math.hypot(bypass[0] - 640, bypass[1] - 360) > 8);
});
