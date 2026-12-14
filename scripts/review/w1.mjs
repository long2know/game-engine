import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { captureStills, cdpOrigin, checkHost, launchReview, loopback, openGame, restore } from './browser.mjs';
import { exerciseContainer, exportImageBuild, localImage } from './container.mjs';
import { collectOptics, lockedPhase } from './optics.mjs';
import { compactInfo, headlessReplay, playLive, probeVideo, profile, timingRoute, validateReplay } from './play.mjs';
import { playSurvey } from './survey.mjs';
import { collectHydraulics, playBasinTraversal } from './hydraulics.mjs';
import {
  canonical, checks, derivePacket, freezeBuild, lightingFiles, mounts, normal, readJson, readPacket, requireThat, root,
  runId, sealPacket, shellPath, sourceSnapshot, stages, stills, target, viewport, writeJson,
} from './packet.mjs';
import { gradeErrors, verifyQualifications } from './verify.mjs';

const help = `Release:    npm run review:w1 -- release [<published-build>] [--port <port>]
Image release: npm run review:w1 -- release-image <local-image-id-or-tag>
Docker smoke:  npm run review:w1 -- container <manifest> <local-image-id-or-tag>
Checkpoint: npm run review:w1 -- checkpoint <graybox|optics|dressed> <loopback-url>
Replay:     npm run review:w1 -- replay <manifest> [--port <port>]
Findings:   npm run review:w1 -- findings <manifest> <qa-findings.json>
Browser options: --headless or --cdp <loopback-cdp-url>. Default: headed Chrome channel chrome,
or dedicated local Chrome when LOCK_NINE_REVIEW_CDP is set.`;

const children = new Set();
const abort = new AbortController();
const terminate = (child, signal) => {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
  try {
    if (process.platform === 'win32') child.kill(signal);
    else process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
};
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  abort.abort(new Error(`Interrupted by ${signal}`));
  for (const child of children) terminate(child, 'SIGTERM');
});

function launch(program, args, env = {}) {
  abort.signal.throwIfAborted();
  const child = spawn(program, args, {
    stdio: 'inherit', env: { ...process.env, ...env }, detached: process.platform !== 'win32',
  });
  children.add(child);
  const done = once(child, 'exit').then(([code, signal]) => ({ code, signal }));
  void done.finally(() => children.delete(child)).catch(() => {});
  return { child, done };
}

const npm = args => launch('npm', args);
const local = fileURLToPath(new URL('../local.mjs', import.meta.url));

async function releaseHost(dir, port, mount, use) {
  await portAvailable(port);
  const base = `http://127.0.0.1:${port}${mount}`;
  const { child, done } = launch(process.execPath, [local, 'serve', dir], { PORT: String(port), BASE_URL: mount });
  let exited = false;
  void done.then(() => { exited = true; }, () => { exited = true; });
  let health;
  try {
    const deadline = Date.now() + 25_000;
    while (Date.now() < deadline && !exited && !abort.signal.aborted) {
      const result = await fetch(`${base}healthz`, { signal: AbortSignal.timeout(750) })
        .then(async r => r.ok ? { status: r.status, body: await r.json() } : null).catch(() => null);
      if (result?.body?.game === 'lock-nine' && result.body.status === 'ok') {
        health = result;
        break;
      }
      await sleep(175);
    }
    requireThat(health && !exited, `Frozen host not ready at ${base}healthz`);
    return await use(base, await checkHost(base));
  } finally {
    terminate(child, 'SIGTERM');
    const timeout = setTimeout(() => terminate(child, 'SIGKILL'), 5000);
    try { await done; } finally { clearTimeout(timeout); }
  }
}

async function portAvailable(port = 0) {
  const socket = createServer();
  await new Promise((ok, fail) => {
    socket.once('error', fail);
    socket.listen(port, '127.0.0.1', ok);
  });
  const chosen = socket.address().port;
  await new Promise((ok, fail) => socket.close(error => error ? fail(error) : ok()));
  return chosen;
}

function parse(args) {
  const opts = { headless: false };
  const words = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--headless') opts.headless = true;
    else if (arg === '--cdp' || arg === '--port') {
      requireThat(args[i + 1] && !args[i + 1].startsWith('-'), `${arg} requires a value`);
      opts[arg.slice(2)] = args[++i];
    } else {
      requireThat(!arg.startsWith('-'), `Unknown option ${arg}`);
      words.push(arg);
    }
  }
  if (opts.port !== undefined) {
    opts.port = Number(opts.port);
    requireThat(Number.isInteger(opts.port) && opts.port >= 1 && opts.port <= 65535, 'Invalid --port');
  }
  requireThat(!opts.headless || !opts.cdp, 'Choose --headless or --cdp, not both');
  if (!opts.headless) {
    const cdp = opts.cdp || process.env.LOCK_NINE_REVIEW_CDP;
    if (cdp) opts.cdp = cdpOrigin(cdp);
  }
  return { opts, words };
}

function report(B, P, build, path, opts, port, replay = true) {
  console.log(`B=${B}\nP=${P}\npreset=${target.preset}\npacket=${path}`);
  for (const mount of Object.values(mounts)) {
    console.log(`http://127.0.0.1:${port}${mount} → PORT=${port} BASE_URL=${mount} npm run review:serve -- ${shellPath(build)}`);
  }
  const browser = opts.cdp ? ` --cdp ${opts.cdp}` : opts.headless ? ' --headless' : '';
  if (replay) {
    console.log(`npm run review:w1 -- replay ${shellPath(path)} --port ${port}${browser}`);
    console.log(`dotnet run --project src/Replay -- --scene ${shellPath(join(build, 'wwwroot/scene/w1.json'))} --replay ${shellPath(join(path, '../replay.json'))}`);
  }
  console.log(`Repeat capture: npm run review:w1 -- release ${shellPath(build)} --port ${port}${browser}`);
  console.log(`Docker resume (local image): npm run review:w1 -- container ${shellPath(path)} <local-image-id-or-tag>${browser}`);
  console.log(`npm run verify:w1 -- ${shellPath(path)} ${P}`);
}

function pendingFindings(B) {
  return {
    B, preset: target.preset, reviewer: '',
    checks: Object.fromEntries(checks.map(key => [key, { status: 'UNMEASURED', note: '', evidence: [] }])),
  };
}

async function checkpoint(stage, url, browser, launchMode) {
  requireThat(stages.includes(stage) && url, help);
  const dir = join(root, 'checkpoints', stage, runId());
  await mkdir(dir, { recursive: true });
  const base = loopback(url);
  base.searchParams.set('stage', stage);
  const game = await openGame(browser, base.href, { stage, launchMode });
  try {
    const poses = stage === 'dressed' ? stills : stills.slice(0, 4);
    const frames = await captureStills(game, dir, poses, lockedPhase);
    await writeJson(join(dir, 'settings.json'), { ...game.info, frames, source: await sourceSnapshot(), stage });
    console.log(`${stage} HUD-free stills: ${dir}/stills (not release qualification)`);
    if (stage !== 'graybox') {
      const proofs = await collectOptics(game, dir);
      await writeJson(join(dir, 'optics.json'), proofs);
      for (const [name, result] of Object.entries(proofs)) console.log(`${name}: ${result.status} ${result.error ?? ''}`);
      if (Object.values(proofs).some(proof => proof.status !== 'PASS')) process.exitCode = 1;
    }
    await restore(game.page);
    const live = await playLive(game, dir, { startedAt: performance.now() });
    await writeJson(join(dir, 'live.json'), live);
    console.log(`Live keyboard route: ${dir}/live.json`);
  } finally {
    await game.context.close();
  }
}

async function collectRelease(input, opts, scratch, launchMode, image = null) {
  const source = await sourceSnapshot();
  const publishHere = !input;
  if (publishHere) {
    input = join(scratch, 'publish');
    const result = await npm(['run', 'build', '--', input]).done;
    requireThat(result.code === 0 && !abort.signal.aborted, `Production build failed: ${result.signal ?? result.code}`);
    requireThat(source.sha256 === (await sourceSnapshot()).sha256, 'Workspace source changed while publishing');
  }
  const frozen = await freezeBuild(resolve(input));
  const run = runId();
  const dir = join(root, frozen.B, run);
  await mkdir(dir);
  const port = await portAvailable(opts.port);
  const collection = {};
  const attempt = async (label, action) => {
    try {
      await action();
      collection[label] = { status: 'PASS' };
    } catch (error) {
      collection[label] = { status: 'UNMEASURED', error: error.message };
      console.error(`${label}: ${error.message}`);
    }
  };
  let browser, walk;
  await attempt('chrome', async () => { browser = await launchReview(opts); });
  if (browser) {
    try {
      for (const [name, mount] of Object.entries(mounts)) {
        await attempt(`${name}-host`, () => releaseHost(frozen.dir, port, mount, async (base, http) => {
          const video = name === 'root';
          const scene = await readJson(join(frozen.dir, 'wwwroot/scene/w1.json'));
          await attempt(name, async () => {
            const startedAt = performance.now();
            const game = await openGame(browser, base, {
              stage: 'dressed', recordDir: video ? scratch : undefined, frozen, launchMode, requireHardware: true,
            });
            const videoFile = game.page.video();
            try {
              requireThat(canonical(game.info.scene) === canonical(scene), 'Presented scene does not match frozen scene');
              await restore(game.page);
              await mkdir(join(dir, 'stills'), { recursive: true });
              const result = await playLive(game, dir, { video, startedAt });
              await writeJson(join(dir, `${name}.json`), { B: frozen.B, http, ...result });
              if (video) {
                walk = result;
                await writeJson(join(dir, 'replay.json'), result.end.replay);
              }
            } finally {
              await game.context.close();
              if (videoFile) await attempt('video', async () => {
                await rename(await videoFile.path(), join(dir, 'walk.webm'));
                const media = await probeVideo(join(dir, 'walk.webm'));
                await writeJson(join(dir, 'video.json'), { ...media, B: frozen.B, preset: target.preset,
                  raw: true, mount: mounts.root, recordSize: viewport, routeTrace: 'root.json' });
              });
            }
          });
          if (video) {
            await attempt('optical-captures', async () => {
              const optics = await openGame(browser, base, { stage: 'dressed', frozen, launchMode, requireHardware: true });
              try {
                requireThat(canonical(optics.info.scene) === canonical(scene), 'Optical captures did not use the frozen scene');
                const frames = await captureStills(optics, dir, stills, lockedPhase);
                const proofs = await collectOptics(optics, dir);
                requireThat(optics.errors.length === 0, `Optics browser errors: ${optics.errors.join('; ')}`);
                const observed = await optics.network.snapshot(optics.cold.bootMs);
                await writeJson(join(dir, 'optics.json'), { B: frozen.B, info: compactInfo(optics.info), frames, proofs,
                  bakeObserved: observed.files });
              } finally {
                await optics.context.close();
              }
            });
            if (scene.activity) await attempt('survey', async () => {
              const route = await readJson(new URL('../../tests/activity-replay.json', import.meta.url));
              const startedAt = Date.now();
              const game = await openGame(browser, base, {
                stage: 'dressed', recordDir: scratch, frozen, launchMode, requireHardware: true,
              });
              const recording = game.page.video();
              let trace;
              try {
                await restore(game.page);
                trace = await playSurvey(game, route, startedAt);
              } finally {
                await game.context.close();
                if (recording) await rename(await recording.path(), join(dir, 'survey.webm'));
              }
              const media = await probeVideo(join(dir, 'survey.webm'));
              requireThat(trace.marks.settled.ms / 1000 <= media.seconds + .75, 'Video ended before the survey did');
              await writeJson(join(dir, 'survey-replay.json'), route);
              await writeJson(join(dir, 'survey.json'), { ...trace, B: frozen.B, preset: target.preset,
                raw: true, video: media, info: compactInfo(game.info), cold: game.cold });
            });
            if (scene.hydraulics) await attempt('hydraulics', async () => {
              const game = await openGame(browser, base, {
                stage: 'dressed', frozen, launchMode, requireHardware: true,
              });
              try {
                const input = await readJson(new URL('../../tests/basin-traverse-replay.json', import.meta.url));
                const traversal = await playBasinTraversal(game.page, scene, input);
                const samples = await collectHydraulics(game, dir);
                await writeJson(join(dir, 'basin-traverse-replay.json'), input);
                await writeJson(join(dir, 'hydraulics.json'), { B: frozen.B, samples, traversal, pose: 'basin', info: compactInfo(game.info) });
              } finally {
                await game.context.close();
              }
            });
            if (walk) await attempt('timing', async () => {
              const game = await openGame(browser, base, { stage: 'dressed', frozen, launchMode, requireHardware: true });
              try {
                requireThat(canonical(game.info.scene) === canonical(scene), 'Timing did not use the frozen scene');
                await restore(game.page);
                const route = timingRoute(walk.end.replay);
                await writeJson(join(dir, 'timing-route.json'), route);
                await writeJson(join(dir, 'timing.json'), { B: frozen.B, ...await profile(game, route, browser, launchMode) });
              } finally {
                await game.context.close();
              }
            });
          }
        }));
      }
    } finally {
      await browser.close();
    }
  }
  if (walk) await attempt('native-replay', async () => {
    const result = await headlessReplay(join(frozen.dir, 'wwwroot/scene/w1.json'), join(dir, 'replay.json'), walk.end.state);
    await writeJson(join(dir, 'native-replay.json'), result);
  });
  const build = new Map(frozen.files.map(file => [file.path, file]));
  const bakes = Object.fromEntries(lightingFiles(build).map(path => [path.split('/').at(-1), build.get(path) ?? null]));
  await writeJson(join(dir, 'settings.json'), { B: frozen.B, target, stage: 'dressed', source, image,
    sourceRelation: publishHere ? 'source digest held during publish' : 'workspace at review; supplied publish bound by B',
    scene: build.get('wwwroot/scene/w1.json') ?? null, bakes, normal, viewpointPhase: lockedPhase, viewport, collection });
  await writeJson(join(dir, 'docker.json'), { status: 'UNMEASURED', B: frozen.B, preset: target.preset,
    error: 'Local Docker image has not been exercised. Use review:w1 -- container with a built image.' });
  await writeJson(join(dir, 'qa.json'), pendingFindings(frozen.B));
  const { path, P } = await sealPacket(dir, frozen, run);
  report(frozen.B, P, frozen.dir, path, opts, port, Boolean(walk));
  const result = await verifyQualifications(await readPacket(path));
  for (const error of result.errors) console.error(error);
  console.log(`${result.status}: review the raw artifacts and seal independent findings; this is not W1 approval.`);
  process.exitCode = result.errors.length ? 1 : 0;
}

async function replay(path, opts, launchMode) {
  const packet = await readPacket(path);
  const input = await readJson(join(packet.dir, 'replay.json'));
  validateReplay(input);
  const browser = await launchReview(opts);
  try {
    const port = await portAvailable(opts.port);
    await releaseHost(packet.buildDir, port, mounts.root, async base => {
      const game = await openGame(browser, base, { stage: 'dressed', launchMode, frozen: { files: packet.build }, requireHardware: true });
      try {
        const end = await game.page.evaluate(input => window.lockNine.playReplay(input), input);
        const original = await readJson(join(packet.dir, 'root.json'));
        const snap = original.end.state;
        requireThat(end.tick === snap.tick && end.relayUses === 1 && end.relayTick === snap.relayTick &&
          ['x', 'y', 'z', 'yaw', 'pitch'].every(key => Math.abs(end[key] - snap[key]) < 1e-8),
        'Rendered replay did not reproduce the live walk end state');
        console.log(`Replayed B=${packet.B} P=${packet.P}: ${JSON.stringify(end)}`);
      } finally {
        await game.context.close();
      }
    });
  } finally {
    await browser.close();
  }
}

async function main(args) {
  if (args.includes('--help') || args.includes('-h')) return console.log(help);
  const { opts, words: [command = 'release', value, extra, ...remaining] } = parse(args);
  requireThat(!remaining.length, help);
  if (command === 'findings') {
    requireThat(value && extra, help);
    const packet = await readPacket(value);
    const findings = await readJson(extra);
    const errors = gradeErrors(packet, findings, false);
    requireThat(!errors.length, errors.join('; '));
    const { path, P } = await derivePacket(packet, { 'qa.json': findings });
    report(packet.B, P, packet.buildDir, path, opts, opts.port ?? 5080, packet.files.has('replay.json'));
    const verdict = await verifyQualifications(await readPacket(path));
    for (const error of verdict.errors) console.error(error);
    console.log(`${verdict.status}: local gate only; owner approval is outside this packet.`);
    process.exitCode = verdict.errors.length ? 1 : 0;
    return;
  }
  await mkdir(root, { recursive: true });
  const scratch = await mkdtemp(join(root, '.w1-'));
  const oldTmp = process.env.TMPDIR;
  let chromeTmp;
  const launchMode = opts.cdp ? 'CDP to supplied Chrome' : opts.headless ? 'headless' : 'headed';
  try {
    if (!opts.cdp) {
      chromeTmp = await mkdtemp(join(tmpdir(), 'lock-nine-chrome-'));
      process.env.TMPDIR = chromeTmp;
    }
    if (command === 'release' && !extra) await collectRelease(value, opts, scratch, launchMode);
    else if (command === 'release-image' && value && !extra) {
      const image = await localImage(value);
      const build = await exportImageBuild(image, join(scratch, 'image-app'));
      await collectRelease(build, opts, scratch, launchMode, image);
    } else if (command === 'container' && value && extra) {
      const packet = await readPacket(value);
      const docker = await exerciseContainer(packet, extra, opts, scratch, launchMode, portAvailable, abort.signal);
      const findings = await readJson(join(packet.dir, 'qa.json'));
      findings.checks.container = { status: 'UNMEASURED', note: '', evidence: [] };
      const { path, P } = await derivePacket(packet, { 'docker.json': docker, 'qa.json': findings });
      report(packet.B, P, packet.buildDir, path, opts, opts.port ?? 5080, packet.files.has('replay.json'));
      const result = await verifyQualifications(await readPacket(path));
      for (const error of result.errors) console.error(error);
      console.log(`${result.status}: Docker run ${docker.status}; owner approval remains external.`);
      process.exitCode = result.errors.length ? 1 : 0;
    }
    else if (command === 'replay' && value && !extra) await replay(value, opts, launchMode);
    else if (command === 'checkpoint' && stages.includes(value) && extra) {
      const browser = await launchReview(opts);
      try { await checkpoint(value, extra, browser, launchMode); } finally { await browser.close(); }
    } else throw new Error(help);
  } finally {
    if (oldTmp === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = oldTmp;
    if (chromeTmp) await rm(chromeTmp, { recursive: true, force: true });
    await rm(scratch, { recursive: true, force: true });
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(`BLOCKED: ${error.message}`);
  process.exitCode = 1;
}
