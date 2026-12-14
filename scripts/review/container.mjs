import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { checkHost, launchReview, openGame, restore } from './browser.mjs';
import { playLive } from './play.mjs';
import { canonical, hashJson, mounts, readJson, requireThat, runId, tree } from './packet.mjs';

const exec = promisify(execFile);
const docker = async (args, timeout = 30_000) => (await exec('docker', args, { timeout })).stdout.trim();

export async function localImage(reference) {
  requireThat(/^[a-zA-Z0-9][a-zA-Z0-9._:/@-]*$/.test(reference ?? ''), 'Specify an existing local image ID or tag');
  const context = JSON.parse(await docker(['context', 'inspect']));
  const endpoint = (!process.env.DOCKER_CONTEXT && process.env.DOCKER_HOST) || context[0]?.Endpoints?.docker?.Host;
  requireThat(endpoint?.startsWith('unix://'), 'The Docker smoke accepts only a local Unix-socket daemon');
  await docker(['info', '--format', '{{.ServerVersion}}'], 10_000);
  const images = JSON.parse(await docker(['image', 'inspect', '--', reference]));
  const image = images[0];
  requireThat(images.length === 1 && /^sha256:[a-f0-9]{64}$/.test(image?.Id) &&
    image?.Os === 'linux' && image.Config.WorkingDir === '/app' && image.Config.User,
  'Expected the built Linux W1 image with /app workdir and a configured non-root user');
  return { id: image.Id, user: image.Config.User, port: 8080 };
}

export async function exportImageBuild(image, directory) {
  await mkdir(directory);
  const id = await docker(['create', '--pull=never', image.id]);
  try {
    await docker(['cp', `${id}:/app/.`, directory], 60_000);
    return directory;
  } finally {
    await docker(['rm', id]);
  }
}

export async function useContainer(image, port, mount, signal, use) {
  const name = `lock-nine-w1-${runId().slice(-8)}`;
  signal.throwIfAborted();
  const id = await docker(['create', '--pull=never', '--name', name, '--publish', `127.0.0.1:${port || ''}:8080`,
    '--env', `BASE_URL=${mount}`, image.id]);
  try {
    signal.throwIfAborted();
    await docker(['start', id]);
    const binding = await docker(['port', id, '8080/tcp']);
    const hostPort = binding.match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    requireThat(hostPort, `Unexpected 8080/tcp binding: ${binding}`);
    const address = `http://127.0.0.1:${hostPort}${mount}`;
    let response, detail = 'waiting for health';
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      signal.throwIfAborted();
      try {
        response = await checkHost(address);
        break;
      } catch (error) {
        detail = error.message;
        await sleep(250, undefined, { signal });
      }
    }
    requireThat(response, `Container mount ${address}: ${detail}`);
    const uid = Number(await docker(['exec', id, 'id', '-u']));
    requireThat(Number.isInteger(uid) && uid > 0, 'Image starts as root');
    return await use({ address, http: response, uid });
  } finally {
    await docker(['rm', '-f', id]);
  }
}

export async function exerciseContainer(packet, reference, opts, scratch, launchMode, choosePort, signal) {
  const result = { status: 'UNMEASURED', B: packet.B, preset: packet.preset, mounts: {} };
  try {
    const image = result.image = await localImage(reference);
    const output = await exportImageBuild(image, join(scratch, 'image-app'));
    const imageB = result.imageBuild = hashJson(await tree(output));
    requireThat(imageB === packet.B, `Image /app hashes to ${imageB}, not B=${packet.B}. Run review:w1 -- release-image ${image.id} to review that build.`);
    const scene = await readJson(join(packet.buildDir, 'wwwroot/scene/w1.json'));
    const browser = await launchReview(opts);
    try {
      for (const [name, mount] of Object.entries(mounts)) {
        const port = await choosePort(opts.port);
        try {
          result.mounts[name] = await useContainer(image, port, mount, signal, async ({ address, http, uid }) => {
            const game = await openGame(browser, address, { stage: 'dressed', launchMode, requireHardware: true,
              frozen: { files: packet.build } });
            try {
              requireThat(canonical(game.info.scene) === canonical(scene), 'Container presented a different scene');
              await restore(game.page);
              const gameplay = await playLive(game, packet.dir, { startedAt: performance.now() });
              return { B: packet.B, http, uid, ...gameplay };
            } finally {
              await game.context.close();
            }
          });
        } catch (error) {
          result.mounts[name] = { error: error.message };
        }
      }
    } finally {
      await browser.close();
    }
    const failed = Object.entries(result.mounts).filter(([, data]) => data.error);
    if (failed.length) {
      result.status = 'FAIL';
      result.error = failed.map(([id, data]) => `${id}: ${data.error}`).join('; ');
    } else result.status = 'PASS';
  } catch (error) {
    result.error = error.message;
  }
  return result;
}
