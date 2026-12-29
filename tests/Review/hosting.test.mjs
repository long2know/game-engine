import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer, get } from 'node:http';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const web = join(root, 'web');
const work = join(root, 'artifacts', `.hosting-test-${randomUUID()}`);
const host = join(work, 'managed/bin/Host/debug');
const wwwroot = join(work, 'wwwroot');
const revision = '0123456789abcdef0123456789abcdef01234567';
const hub = 'sideline-sports';
const titles = {
  'lock-nine': 'Lock Nine: Last Shift',
  vatican: 'Vatican City | A Walk in Rome',
  rome: 'Rome | A Walk Through the Eternal City',
  [hub]: 'Sideline Sports',
  football: 'Sideline Football',
  boxing: 'Sideline Boxing',
  soccer: 'Sideline Soccer',
  basketball: 'Sideline Basketball',
  hockey: 'Sideline Hockey',
  rugby: 'Sideline Rugby Sevens',
  volleyball: 'Sideline Beach Volleyball',
  lacrosse: 'Sideline Lacrosse',
  handball: 'Sideline Team Handball',
  baseball: 'Sideline Baseball',
};
const sports = {
  football: '11-on-11 American football', boxing: '1-on-1 boxing', soccer: '11-on-11 soccer', basketball: '5-on-5 basketball',
  hockey: '6-on-6 ice hockey', rugby: '7-on-7 rugby', volleyball: '2-on-2 beach volleyball',
  lacrosse: '10-on-10 field lacrosse', handball: '7-on-7 team handball', baseball: 'baseball',
};
const slugs = Object.keys(titles);
const routes = [...slugs, ...Object.keys(sports).map(slug => `${hub}/${slug}`)];
const missing = [
  'unknown-game/', 'api/session', 'lock-nine/api/session', 'lock-nine/deep/link/', 'lock-nine/missing.wasm',
  'vatican/chapel/', 'rome/colosseum/',
  `${hub}/unknown-game/`, `${hub}/${hub}/football/`, `${hub}/football/${hub}/soccer/`,
  ...['unknown-game', 'lock-nine', 'vatican', 'rome', hub].flatMap(slug => [
    `${hub}/${slug}`, `${hub}/${slug}/index.html`, `${hub}/${slug}/_framework/probe.wasm`,
  ]),
  ...routes.filter(path => path !== 'lock-nine').map(path => `${path}/scene/w1.json`),
  ...slugs.filter(slug => slug !== 'lock-nine').map(slug => `lock-nine/${slug}/index.html`),
  ...routes.flatMap(path => [
    `${path}-extra/`, `${path}/healthz`, `${path}/_framework/missing.js`,
    ...slugs.filter(nested => path !== hub || !sports[nested]).map(nested => `${path}/${nested}/`),
  ]),
];
const exec = promisify(execFile);
const request = (url, method = 'GET') => fetch(url, {
  method, redirect: 'manual', headers: { accept: 'text/html' }, signal: AbortSignal.timeout(5000),
});

function buildWeb(outDir, revision) {
  return exec(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'error', '--outDir', outDir], {
    cwd: web, env: { ...process.env, TMPDIR: work, BUILD_REVISION: revision },
  });
}

async function checkVersion(base, revision) {
  const response = await request(`${base}version.json`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { revision });
}

function checkBuild(html, revision) {
  assert.ok(html.includes(`<meta name="build-revision" content="${revision}">`), 'Missing full revision in page metadata');
  assert.ok(html.includes(`title="${revision}">Build ${revision.slice(0, 12)}<`), 'Missing short build ID or full revision tooltip');
}

function checkDiscovery(html, entry, base) {
  const menu = html.match(/<a id="sports-menu" href="([^"]+)"/)?.[1];
  assert.ok(menu, `Missing sports menu at ${entry}`);
  assert.equal(new URL(menu, entry).href, `${base}${hub}/`);
}

function checkEntry(html, slug, revision) {
  checkBuild(html, revision);
  assert.ok(html.includes(`<title>${titles[slug]}</title>`), `Wrong title for ${slug}`);
  assert.ok(html.includes(`<meta name="title-slug" content="${slug}">`), `Wrong entry for ${slug}`);
  if (slug === 'lock-nine') return;
  if (slug === hub) {
    const games = [...html.matchAll(/<a\b[^>]*\bhref="\.\/([^"/]+)\/"/g)].map(([, game]) => game);
    assert.deepEqual(games, Object.keys(sports));
    assert.doesNotMatch(html, /%GAME_\w+%|<!-- sports-menu -->/);
    for (const game of games)
      assert.ok(html.includes(`aria-label="Play ${titles[game]}"`), `Missing ${game} menu label`);
    assert.match(html, />Beach Volleyball</);
    assert.match(html, /6 v 6/);
    assert.match(html, /2 innings/);
    return;
  }
  if (sports[slug]) {
    assert.ok(html.includes(`aria-label="${titles[slug]}, ${sports[slug]}"`));
    assert.ok(html.includes(`<h1>${titles[slug]}</h1>`));
    for (const sibling of Object.keys(sports).filter(key => key !== slug))
      assert.ok(html.includes(`href="../${sibling}/"`), `Missing ${slug} menu link to ${sibling}`);
    return;
  }
  const district = slug === 'rome' ? 'Rome' : 'Vatican City';
  assert.ok(html.includes(`data-district="${slug}"`));
  assert.ok(html.includes(`aria-label="First-person walk in ${district}"`));
  assert.ok(html.includes(`<h1>${district}</h1>`));
  assert.match(html, /<dialog id="menu"/);
}

async function checkPreview(entry, slug) {
  const url = new URL(entry);
  const publicEntry = `https://games.example${url.pathname}`;
  // A link unfurler behind the TLS proxy reads the initial response, not the DOM.
  const headers = { Host: 'games.example', 'X-Forwarded-Proto': 'https' };
  const page = await new Promise((resolve, reject) =>
    get(`${entry}?preset=High`, { headers }, resolve).on('error', reject));
  assert.equal(page.statusCode, 200);
  const html = await text(page);
  const tags = Object.fromEntries([...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)"/g)]
    .map(([, key, value]) => [key, value]));
  assert.equal(tags['og:url'], publicEntry);
  assert.equal(tags['og:title'], titles[slug]);
  assert.equal(tags['og:description'], tags.description);
  assert.ok(tags['og:image:alt']);
  assert.equal(tags['twitter:image'], tags['og:image']);
  assert.ok(tags['og:image'].startsWith(`${publicEntry}assets/${slug}-`), tags['og:image']);
  const icon = html.match(/<link rel="icon" [^>]*href="([^"]+)"/)?.[1];
  assert.ok(icon && html.includes(`rel="apple-touch-icon" type="image/png" sizes="180x180" href="${icon}"`));
  for (const [path, type] of [[tags['og:image'].slice(publicEntry.length), 'image/jpeg'], [icon, 'image/png']]) {
    const asset = new URL(path, entry);
    assert.ok(asset.href.startsWith(`${entry}assets/${slug}-`), asset.href);
    const response = await request(asset);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), type);
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
}

before(async () => {
  await mkdir(work, { recursive: true });
  await Promise.all([
    exec('dotnet', ['build', 'src/Host/Host.csproj', '--artifacts-path', join(work, 'managed'), '--nologo'], {
      cwd: root, env: { ...process.env, TMPDIR: work },
    }),
    buildWeb(wwwroot, revision),
  ]);
  await mkdir(join(wwwroot, '_framework'));
  await writeFile(join(wwwroot, '_framework/probe.wasm'), '\0asm');
});

after(() => rm(work, { recursive: true, force: true }));

test('production builds without a revision explicitly identify as local', async () => {
  const directory = join(work, 'local');
  await buildWeb(directory);
  assert.deepEqual(JSON.parse(await readFile(join(directory, 'version.json'), 'utf8')), { revision: 'local' });
  for (const slug of slugs)
    checkBuild(await readFile(join(directory, slug === 'lock-nine' ? '' : slug, 'index.html'), 'utf8'), 'local');
});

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
    const query = '?review=1&preset=Low';
    const health = await request(`${legacy}healthz`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { game: 'lock-nine', status: 'ok' });
    await checkVersion(legacy, revision);

    for (const path of ['', ...routes]) {
      const entry = path ? `${legacy}${path}/` : legacy;
      const slug = path.split('/').at(-1) || 'lock-nine';
      if (entry !== `${origin}/`) {
        const redirect = await request(entry.slice(0, -1) + query);
        assert.equal(redirect.status, 302);
        assert.equal(redirect.headers.get('location'), new URL(entry).pathname + query);
      }
      const page = await request(entry + query);
      assert.equal(page.status, 200);
      assert.equal(page.headers.get('cache-control'), 'no-store');
      const html = await page.text();
      checkEntry(html, slug, revision);
      if (slug !== hub && !sports[slug]) checkDiscovery(html, entry, legacy);
      if (path.startsWith(`${hub}/`))
        assert.equal(html, await readFile(join(wwwroot, slug, 'index.html'), 'utf8'));
      assert.equal(await (await request(`${entry}index.html`)).text(), html);
      await checkPreview(entry, slug);

      const assets = [...html.matchAll(/\b(?:src|href)="([^"]+\.(?:js|css))"/g)].map(([, asset]) => asset);
      assert.ok(assets.some(asset => asset.endsWith('.js')) && assets.some(asset => asset.endsWith('.css')));
      const photos = slug === hub ? [...html.matchAll(/<img\b[^>]*src="([^"]+\.jpg)"/g)].map(([, src]) => src) : [];
      if (slug === hub)
        assert.deepEqual(photos.map(src => src.match(/^\.\/assets\/([a-z]+)-/)?.[1]), Object.keys(sports));
      const station = [
        ['scene/w1.json', /application\/json/], ['materials/tile.webp', /image\/webp/],
        ['bake/blue.bin', /application\/octet-stream/], ['bake/heritage.bin', /application\/octet-stream/],
      ];
      for (const [asset, mime] of [
        ...assets.map(path => [path, path.endsWith('.js') ? /javascript/ : /text\/css/]),
        ...photos.map(path => [path, /image\/jpeg/]),
        ...(slug === 'lock-nine' ? station : []),
        ['_framework/probe.wasm', /^application\/wasm$/],
      ]) {
        const url = new URL(asset, entry);
        assert.ok(url.href.startsWith(entry), `${asset} escaped ${entry}`);
        const response = await request(url, 'HEAD');
        assert.equal(response.status, 200, url.href);
        assert.match(response.headers.get('content-type') ?? '', mime, url.href);
      }
    }

    const addresses = missing.map(path => legacy + path);
    if (prefix) addresses.push(`${origin}/`, `${origin}/healthz`, `${origin}/version.json`,
      ...routes.flatMap(path => [`${origin}/${path}/`, `${origin}${prefix}-other/${path}/`]));
    await Promise.all(addresses.map(async url => assert.equal((await request(url)).status, 404, url)));
  });
}

test('Vite serves titles and sports aliases without a game fallback and proxies title WASM', async t => {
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
  await checkVersion(`${base}/`, 'local');
  for (const path of routes) {
    const redirect = await request(`${base}/${path}?review=1`, 'HEAD');
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), `/${path}/?review=1`);
  }

  for (const path of ['/', ...routes.flatMap(path => [`/${path}/`, `/${path.toUpperCase()}/`])]) {
    const response = await request(base + path);
    assert.equal(response.status, 200);
    const slug = path.split('/').at(-2).toLowerCase() || 'lock-nine';
    const html = await response.text();
    checkEntry(html, slug, 'local');
    if (slug !== hub && !sports[slug]) checkDiscovery(html, base + path, base + '/');
    if (sports[slug]) assert.ok(html.includes(`src="/src/games/${slug}/${slug}.ts"`));
    else if (slug !== 'lock-nine' && slug !== hub) assert.ok(html.includes('src="/src/games/vatican/walk.ts"'));
    assert.equal((await request(`${base}${path}scene/w1.json`)).status, slug === 'lock-nine' ? 200 : 404);
    const wasm = await request(`${base}${path}_framework/probe.wasm`, 'HEAD');
    assert.equal(wasm.status, 200);
    assert.equal(wasm.headers.get('content-type'), 'application/wasm');
  }
  for (const path of missing)
    assert.equal((await request(`${base}/${path}`)).status, 404, path);
});
