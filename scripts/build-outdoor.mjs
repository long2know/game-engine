import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const sha256 = data => createHash('sha256').update(data).digest('hex');
const json = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const { engines, dependencies } = await json('package.json');
const npm = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim();
if (process.versions.node !== engines.node || npm !== engines.npm)
  throw new Error(`Outdoor requires Node ${engines.node} and npm ${engines.npm}.`);
if (git('status', '--porcelain', '--untracked-files=normal'))
  throw new Error('Build Outdoor from a clean, committed game-engine checkout.');
const revision = git('rev-parse', 'HEAD');
if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('Outdoor requires a full Git SHA-1 revision.');
const three = (await json('node_modules/three/package.json')).version;
if (three !== dependencies.three || three !== (await json('package-lock.json')).packages['node_modules/three'].version)
  throw new Error('Install the locked Three.js with npm ci.');
const built = await build({
  root, configFile: false, envFile: false, publicDir: false, base: './', mode: 'production',
  define: { __OUTDOOR_REVISION__: JSON.stringify(revision) },
  build: {
    target: 'es2022', write: false, sourcemap: false, reportCompressedSize: false, minify: 'esbuild',
    lib: { entry: resolve(root, 'web/src/engine/outdoor.ts'), formats: ['es'], fileName: () => 'outdoor.js' },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const outputs = (Array.isArray(built) ? built : [built]).flatMap(result => result.output);
const [entry] = outputs;
if (outputs.length !== 1 || entry.type !== 'chunk' || entry.fileName !== 'outdoor.js' ||
    entry.imports.length || entry.dynamicImports.length || entry.referencedFiles.length)
  throw new Error('Outdoor must be one self-contained ES module.');
const dataIds = new Set([
  'web/src/games/vatican/rome/head-forms.json', 'web/src/games/vatican/rome/wheel-hand.json',
  ...['sky', 'borgo', 'lime', 'sampietrini'].map(name => `web/src/games/vatican/surfaces/${name}.webp`),
  ...['prato', 'breccia', 'laterizio', 'pino'].map(name => `web/src/games/vatican/rome/forum/${name}.webp`),
  'web/public/materials/concrete.webp',
]);
for (const [path, info] of Object.entries(entry.modules)) {
  if (!info.renderedLength && !info.renderedExports.length) continue;
  const id = relative(root, path).replaceAll('\\', '/');
  if (id.startsWith('node_modules/three/')) continue;
  if ((id.startsWith('web/src/') && id.endsWith('.ts')) || dataIds.has(id)) continue;
  throw new Error(`Unexpected Outdoor bundle input: ${id}`);
}

const code = Buffer.from(entry.code);
if (code.length > 4 * 1024 * 1024) throw new Error(`Outdoor module exceeds 4 MiB: ${code.length} bytes.`);
const entrySha256 = sha256(code);
const metadata = JSON.stringify({ schemaVersion: 1, engineRevision: revision, entry: 'outdoor.js', entrySha256,
  dependencies: { three }, credits: 'CREDITS.txt' }) + '\n';
const notices = await readFile(resolve(root, 'web/src/engine/outdoor-credits.txt'), 'utf8');
const threeLicense = await readFile(resolve(root, 'node_modules/three/LICENSE'), 'utf8');
const out = resolve(root, 'artifacts/outdoor', revision);
await mkdir(out, { recursive: true });
await Promise.all([
  writeFile(resolve(out, 'outdoor.js'), code),
  writeFile(resolve(out, 'outdoor.json'), metadata),
  writeFile(resolve(out, 'CREDITS.txt'), `${notices.trimEnd()}\n\nTHREE.JS ${three}\n\n${threeLicense}`),
]);
const tar = execFileSync('tar', ['--format=ustar', '--owner=0', '--group=0', '--numeric-owner',
  '--mode=0644', '--mtime=@0', '-cf', '-', '--', 'outdoor.js', 'outdoor.json', 'CREDITS.txt'],
{ cwd: out, maxBuffer: 5 * 1024 * 1024 });
const archive = gzipSync(tar, { level: 9 });
if (archive.length > 3 * 1024 * 1024) throw new Error(`Outdoor archive exceeds 3 MiB: ${archive.length} bytes.`);
const archiveName = `outdoor-${revision}.tar.gz`;
await writeFile(resolve(out, archiveName), archive);
console.log(`${relative(root, resolve(out, archiveName))} (${archive.length} bytes)`);
console.log(`revision=${revision}\narchive_sha256=${sha256(archive)}\nmodule_sha256=${entrySha256}\nthree=${three}`);
