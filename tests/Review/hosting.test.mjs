import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build, createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const web = join(root, 'web');
const work = join(root, 'artifacts', `.hosting-test-${randomUUID()}`);
const host = join(work, 'managed/bin/Host/debug');
const wwwroot = join(work, 'wwwroot');
const exec = promisify(execFile);
const request = (url, method = 'GET') => fetch(url, {
  method, redirect: 'manual', headers: { accept: 'text/html' }, signal: AbortSignal.timeout(5000),
});

before(async () => {
  await mkdir(work, { recursive: true });
  await Promise.all([
    exec('dotnet', ['build', 'src/Host/Host.csproj', '--artifacts-path', join(work, 'managed'), '--nologo'], {
      cwd: root, env: { ...process.env, TMPDIR: work },
    }),
    build({ root: web, logLevel: 'error', build: { outDir: wwwroot } }),
  ]);
  await mkdir(join(wwwroot, '_framework'));
  await writeFile(join(wwwroot, '_framework/probe.wasm'), '\0asm');
});

after(() => rm(work, { recursive: true, force: true }));

function serve(t, mount) {
  const child = spawn('dotnet', ['Host.dll'], {
    cwd: host,
    env: { ...process.env, ASPNETCORE_URLS: 'http://127.0.0.1:0', BASE_URL: mount, LOCK_NINE_WEBROOT: wwwroot },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const closed = new Promise(resolve => child.once('close', resolve));
  t.after(async () => {
    child.kill();
    await closed;
  });
  return new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error(`Host did not start:\n${output}`)), 10_000);
    const collect = chunk => {
      output += chunk;
      const origin = output.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/)?.[1];
      if (origin) {
        clearTimeout(timeout);
        resolve(origin);
      }
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.once('error', reject);
    closed.then(code => {
      clearTimeout(timeout);
      reject(new Error(`Host exited (${code}):\n${output}`));
    });
  });
}

for (const mount of ['/', '/game-engine', '/games/lock-nine/']) {
  test(`published routes and relative assets with BASE_URL=${mount}`, async t => {
    const origin = await serve(t, mount);
    const prefix = mount.replace(/\/$/, '');
    const legacy = `${origin}${prefix}/`;
    const title = `${legacy}lock-nine/`;
    const query = '?review=1&preset=Low';
    const health = await request(`${legacy}healthz`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { game: 'lock-nine', status: 'ok' });

    for (const entry of [legacy, title, `${legacy}vatican/`]) {
      const vatican = entry === `${legacy}vatican/`;
      if (entry !== `${origin}/`) {
        const redirect = await request(entry.slice(0, -1) + query);
        assert.equal(redirect.status, 302);
        assert.equal(redirect.headers.get('location'), new URL(entry).pathname + query);
      }
      const page = await request(entry + query);
      assert.equal(page.status, 200);
      const html = await page.text();
      assert.match(html, vatican ? /<title>Vatican City \| A Walk in Rome<\/title>/ : /<title>Lock Nine: Last Shift<\/title>/);
      assert.equal(await (await request(`${entry}index.html`)).text(), html);

      const assets = [...html.matchAll(/\b(?:src|href)="([^"]+\.(?:js|css))"/g)].map(([, asset]) => asset);
      assert.ok(assets.some(asset => asset.endsWith('.js')) && assets.some(asset => asset.endsWith('.css')));
      const station = [
        ['scene/w1.json', /application\/json/], ['materials/tile.webp', /image\/webp/],
        ['bake/blue.bin', /application\/octet-stream/], ['bake/heritage.bin', /application\/octet-stream/],
      ];
      for (const [asset, mime] of [
        ...assets.map(path => [path, path.endsWith('.js') ? /javascript/ : /text\/css/]),
        ...(vatican ? [] : station),
        ['_framework/probe.wasm', /^application\/wasm$/],
      ]) {
        const url = new URL(asset, entry);
        assert.ok(url.href.startsWith(entry), `${asset} escaped ${entry}`);
        const response = await request(url, 'HEAD');
        assert.equal(response.status, 200, url.href);
        assert.match(response.headers.get('content-type') ?? '', mime, url.href);
      }
    }

    const missing = ['unknown-game/', 'lock-nine-extra/', 'api/session', 'lock-nine/healthz', 'vatican/healthz',
      'vatican-extra/', 'vatican/lock-nine/', 'vatican/scene/w1.json', 'vatican/chapel/', 'vatican/_framework/missing.js',
      'lock-nine/vatican/', 'lock-nine/vatican/index.html', 'lock-nine/api/session', 'lock-nine/deep/link/',
      'lock-nine/_framework/missing.js', 'lock-nine/missing.wasm'];
    const addresses = missing.map(path => legacy + path);
    if (prefix) addresses.push(`${origin}/`, `${origin}/healthz`, `${origin}/lock-nine/`, `${origin}/vatican/`,
      `${origin}${prefix}-other/lock-nine/`, `${origin}${prefix}-other/vatican/`);
    await Promise.all(addresses.map(async url => assert.equal((await request(url)).status, 404, url)));
  });
}

test('Vite serves both titles and the alias without a game fallback and proxies title WASM', async t => {
  const origin = await serve(t, '/');
  const vite = await createServer({
    root: web,
    cacheDir: join(work, '.vite'),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null, preTransformRequests: false },
    plugins: [{
      name: 'isolate-managed-host',
      config: ({ server }) => ({
        server: { proxy: Object.fromEntries(Object.keys(server?.proxy ?? {}).map(path => [path, origin])) },
      }),
    }],
  });
  const server = createHttpServer(vite.middlewares);
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await vite.close();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const slug of ['lock-nine', 'vatican']) {
    const redirect = await request(`${base}/${slug}?review=1`, 'HEAD');
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), `/${slug}/?review=1`);
  }

  for (const path of ['/', '/lock-nine/', '/Lock-Nine/', '/vatican/', '/Vatican/']) {
    const response = await request(base + path);
    assert.equal(response.status, 200);
    const vatican = path.toLowerCase() === '/vatican/';
    assert.match(await response.text(), vatican ? /<title>Vatican City \| A Walk in Rome<\/title>/ : /<title>Lock Nine: Last Shift<\/title>/);
    assert.equal((await request(`${base}${path}scene/w1.json`)).status, vatican ? 404 : 200);
    const wasm = await request(`${base}${path}_framework/probe.wasm`, 'HEAD');
    assert.equal(wasm.status, 200);
    assert.equal(wasm.headers.get('content-type'), 'application/wasm');
  }
  for (const path of ['/unknown-game/', '/api/session', '/lock-nine/api/session', '/lock-nine/deep/link/', '/lock-nine/healthz',
    '/vatican/healthz', '/vatican/chapel/', '/vatican/lock-nine/', '/lock-nine/vatican/', '/lock-nine/vatican/index.html'])
    assert.equal((await request(base + path)).status, 404, path);
});
