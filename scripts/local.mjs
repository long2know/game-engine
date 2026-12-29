import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import catalog from '../web/titles.json' with { type: 'json' };

const root = fileURLToPath(new URL('../', import.meta.url));
const project = name => join(root, 'src', name);
const web = join(root, 'web');
const vite = join(root, 'node_modules/vite/bin/vite.js');
const devUrl = 'http://127.0.0.1:5173/';
const hostUrl = 'http://127.0.0.1:5080';
const staged = join(project('Host'), '.stage/wwwroot');
const defaultBuild = join(root, 'artifacts/release/publish');
const owned = new Set();
let stopping = false;

function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of owned) child.kill('SIGTERM');
  globalThis.setTimeout(() => {
    for (const child of owned) child.kill('SIGKILL');
  }, 4000).unref();
}

for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);

function start(program, args, options = {}) {
  if (stopping) throw new Error('Launch interrupted.');
  const child = spawn(program, args, { cwd: root, stdio: 'inherit', ...options });
  owned.add(child);
  return new Promise((ok, failed) => {
    child.once('error', error => {
      owned.delete(child);
      failed(error);
    });
    child.once('exit', (code, signal) => {
      owned.delete(child);
      if (stopping || code === 0) ok();
      else failed(new Error(`${program} ${args.join(' ')} exited with ${signal ?? code}`));
    });
  });
}

async function prepare() {
  await mkdir(staged, { recursive: true });
  const fresh = await mkdtemp(join(dirname(staged), '.browser-'));
  try {
    // The .NET build folder can contain only the bootstrapper; publish materializes its fingerprinted assets.
    const jobs = await Promise.allSettled([
      start('dotnet', ['build', `${project('Host')}/Host.csproj`, '--nologo']),
      start('dotnet', ['publish', `${project('Browser')}/Browser.csproj`, '-c', 'Debug', '-o', fresh, '--nologo']),
    ]);
    const failure = jobs.find(job => job.status === 'rejected');
    if (failure) throw failure.reason;
    if (stopping) return;
    const framework = join(fresh, 'wwwroot/_framework');
    await stat(join(framework, 'dotnet.js'));
    if (!(await readdir(framework)).some(file => file.endsWith('.wasm')))
      throw new Error('Debug publish did not contain WebAssembly assets.');
    const stagedFramework = join(staged, '_framework');
    await rm(stagedFramework, { recursive: true, force: true });
    await rename(framework, stagedFramework);
  } finally {
    await rm(fresh, { recursive: true, force: true });
  }
}

async function waitForDev() {
  const deadline = Date.now() + 30_000;
  let detail = 'servers have not replied';
  while (Date.now() < deadline && !stopping) {
    try {
      const responses = await Promise.all(['healthz', '@vite/client', '_framework/dotnet.js'].map(path =>
        fetch(new URL(path, devUrl), { signal: AbortSignal.timeout(1500) })));
      const [health, client, wasm] = responses;
      if (responses.some(response => !response.ok))
        throw new Error(`expected 200 from healthz, Vite and dotnet.js; got ${responses.map(r => r.status).join('/')}`);
      const info = await health.json();
      if (info.game !== 'lock-nine' || info.status !== 'ok') throw new Error('unexpected health identity');
      if ([client, wasm].some(r => !r.headers.get('content-type')?.includes('javascript')))
        throw new Error('Vite or dotnet.js did not return JavaScript');
      await Promise.all([client.arrayBuffer(), wasm.arrayBuffer()]);
      return;
    } catch (error) {
      detail = error.message;
      await sleep(220);
    }
  }
  if (!stopping) throw new Error(`Lock Nine didn't become ready at ${devUrl}: ${detail}`);
}

async function printEntries(base, output) {
  console.log(`Play Lock Nine: ${base}`);
  const hasMenu = !output || await stat(join(output, 'wwwroot', catalog.sportsHub, 'index.html'), { throwIfNoEntry: false });
  for (const [slug, entry] of Object.entries(catalog.previews)) {
    if (slug === catalog.defaultTitle) continue;
    const label = slug === catalog.sportsHub ? `Browse ${entry.title}` :
      entry.sport ? `Play ${entry.title}` : `Explore ${entry.title.split(' | ')[0]}`;
    const path = entry.sport && hasMenu ? `${catalog.sportsHub}/${slug}` : slug;
    if (!output || await stat(join(output, 'wwwroot', slug, 'index.html'), { throwIfNoEntry: false }))
      console.log(`${label}: ${base}${path}/`);
  }
}

async function dev() {
  await prepare();
  if (stopping) return;
  const servers = [
    start('dotnet', [join(project('Host'), 'bin/Debug/net11.0/Host.dll')], {
      cwd: project('Host'),
      env: { ...process.env, ASPNETCORE_URLS: hostUrl, LOCK_NINE_WEBROOT: staged, BASE_URL: '/' },
    }),
    start(process.execPath, [vite], { cwd: web }),
  ].map(promise => promise.then(() => {
    if (!stopping) throw new Error('A development server exited unexpectedly.');
  }));
  await Promise.race([
    ...servers,
    waitForDev().then(async () => {
      if (!stopping) await printEntries(devUrl);
      await Promise.all(servers);
    }),
  ]);
}

async function build(output) {
  const parent = dirname(output);
  await mkdir(parent, { recursive: true });
  const temp = await mkdtemp(join(parent, '.lock-nine-build-'));
  const app = join(temp, 'host');
  const managed = join(temp, 'managed');
  try {
    const jobs = await Promise.allSettled([
      start('dotnet', ['publish', `${project('Host')}/Host.csproj`, '-c', 'Release', '-o', app, '--nologo']),
      start('dotnet', ['publish', `${project('Browser')}/Browser.csproj`, '-c', 'Release', '-o', managed, '--nologo']),
      start(process.execPath, [vite, 'build', '--emptyOutDir', '--outDir', join(app, 'wwwroot')], { cwd: web }),
    ]);
    const failure = jobs.find(job => job.status === 'rejected');
    if (failure) throw failure.reason;
    if (stopping) return;
    const framework = join(managed, 'wwwroot/_framework');
    await stat(join(framework, 'dotnet.js'));
    await cp(framework, join(app, 'wwwroot/_framework'), { recursive: true });
    const existing = await readdir(output).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (existing?.length) {
      if (output !== defaultBuild || !existing.includes('Host.runtimeconfig.json'))
        throw new Error(`Refusing to overwrite nonempty build directory: ${output}`);
      await rm(output, { recursive: true });
    }
    await rename(app, output);
    console.log(`Published ${output}`);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

async function serve(output) {
  const port = process.env.PORT ?? '5080';
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)
    throw new Error(`Invalid PORT: ${port}`);
  const mount = process.env.BASE_URL ?? '/';
  const url = `http://127.0.0.1:${port}`;
  await stat(join(output, 'Host.dll'));
  const server = start('dotnet', [join(output, 'Host.dll')], {
    cwd: output,
    env: { ...process.env, ASPNETCORE_URLS: url, LOCK_NINE_WEBROOT: join(output, 'wwwroot') },
  });
  const path = mount.replace(/\/+$/, '') + '/';
  await Promise.race([
    server,
    (async () => {
      for (let attempt = 0; attempt < 100 && !stopping; attempt++) {
        const info = await fetch(url + path + 'healthz', { signal: AbortSignal.timeout(1000) })
          .then(r => r.ok ? r.json() : null, () => null);
        if (info?.game === 'lock-nine' && info.status === 'ok') {
          await printEntries(url + path, output);
          await server;
          return;
        }
        await sleep(150);
      }
      if (!stopping) throw new Error(`Published host did not become ready at ${url}${path}`);
    })(),
  ]);
}

try {
  const [, , command, directory] = process.argv;
  const output = directory ? resolve(directory) : defaultBuild;
  switch (command) {
    case 'prepare': await prepare(); break;
    case 'wait': await waitForDev(); break;
    case 'dev': await dev(); break;
    case 'build': await build(output); break;
    case 'serve': await serve(output); break;
    case 'release': await build(output); if (!stopping) await serve(output); break;
    default: throw new Error(`Unknown local command: ${command}`);
  }
} catch (error) {
  if (!stopping) {
    console.error(error);
    process.exitCode = 1;
  }
  stop();
}
