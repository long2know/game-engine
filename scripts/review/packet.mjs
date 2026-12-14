import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { chmod, copyFile, cp, lstat, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';

export const root = resolve('artifacts/review');
export const viewport = Object.freeze({ width: 1280, height: 720 });
export const target = Object.freeze({ preset: 'High', channel: 'chrome', chromeMajor: 158, gpu: 'GeForce RTX 3070' });
export const normal = Object.freeze({
  gi: true, bend: true, focus: true, reflect: true, waterSun: true, flat: false, phase: null, railLift: 0, bake: 'blue',
});
export const stages = ['graybox', 'optics', 'dressed'];
export const stills = ['doorway', 'stair', 'basin', 'relay', 'close', 'reverse'];
export const mounts = { root: '/', subpath: '/games/lock-nine/' };
export function lightingFiles(build) {
  const required = ['wwwroot/bake/layout.json', 'wwwroot/bake/blue.bin', 'wwwroot/bake/red.bin'];
  // Pre-heritage candidates keep their original three-file proof contract.
  if (build.has('wwwroot/bake/heritage.bin')) required.push('wwwroot/bake/heritage.bin');
  return required;
}
export const checks = ['gi', 'refraction', 'caustics', 'reflection', 'shadow', 'motion', 'gameplay', 'performance', 'container'];
export const digest = data => createHash('sha256').update(data).digest('hex');
export const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export const runId = () => `${new Date().toISOString().replaceAll(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`;
export const safePath = name => typeof name === 'string' && name.split('/').every(
  part => part !== '' && part !== '.' && part !== '..' && !/[\\:\u0000-\u001f]/.test(part),
);

export function requireThat(value, message) {
  if (!value) throw new Error(message);
}

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  const json = JSON.stringify(value);
  requireThat(json !== undefined && (typeof value !== 'number' || Number.isFinite(value)), 'Non-JSON value in manifest');
  return json;
}

export const hashJson = value => digest(canonical(value));
export const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

export async function writeJson(path, data) {
  await writeFile(path, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx' });
}

async function fileDigest(path) {
  const hash = createHash('sha256');
  let bytes = 0;
  for await (const data of createReadStream(path)) {
    hash.update(data);
    bytes += data.length;
  }
  return { bytes, sha256: hash.digest('hex') };
}

export async function tree(dir, skip = () => false) {
  const files = [];
  async function walk(prefix) {
    const path = prefix ? join(dir, prefix) : dir;
    requireThat((await lstat(path)).isDirectory(), `Not a real directory: ${path}`);
    for (const name of await readdir(path)) {
      const rel = prefix ? `${prefix}/${name}` : name;
      requireThat(safePath(rel), `Unsafe manifest path: ${rel}`);
      if (skip(rel)) continue;
      const stat = await lstat(join(dir, rel));
      if (stat.isDirectory()) await walk(rel);
      else {
        requireThat(stat.isFile(), `Not a regular file (symlinks are not allowed): ${rel}`);
        const info = await fileDigest(join(dir, rel));
        requireThat(info.bytes === stat.size, `File changed while hashing: ${rel}`);
        files.push({ path: rel, ...info });
      }
    }
  }
  await walk('');
  return files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

export async function sourceSnapshot() {
  const inputs = new Set(['.gitignore', '.nvmrc', 'global.json', 'package.json', 'package-lock.json', 'Dockerfile',
    'web', 'src', 'scripts', 'tests']);
  const files = await tree('.', path => {
    const [top, ...rest] = path.split('/');
    return !inputs.has(top) || rest.some(part => ['bin', 'obj', 'node_modules', 'dist', '.stage'].includes(part) ||
      part.startsWith('.regression-'));
  });
  return { method: 'SHA-256 of sorted current workspace source files', count: files.length, sha256: hashJson(files) };
}

export async function makeReadOnly(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await makeReadOnly(path);
    else {
      const mode = (await lstat(path)).mode;
      await chmod(path, mode & 0o555);
    }
  }
  await chmod(dir, 0o555);
}

export async function freezeBuild(source) {
  const files = await tree(source);
  requireThat(files.some(f => f.path === 'wwwroot/index.html') && files.some(f => f.path === 'wwwroot/scene/w1.json') &&
    files.some(f => f.path.endsWith('.runtimeconfig.json')) && files.some(f => /^wwwroot\/_framework\/.*\.wasm$/.test(f.path)),
  'Expected the complete published ASP.NET host, web entry, W1 scene, and WASM framework');
  const B = hashJson(files);
  const base = join(root, B);
  const dir = join(base, 'build');
  await mkdir(base, { recursive: true });
  const staging = join(base, `.freeze-${randomUUID()}`);
  try {
    const exists = await lstat(dir).then(() => true, error => {
      if (error.code !== 'ENOENT') throw error;
      return false;
    });
    if (!exists) {
      await cp(source, staging, { recursive: true, errorOnExist: true, force: false });
      requireThat(hashJson(await tree(staging)) === B && hashJson(await tree(source)) === B, 'Publish changed during freeze');
      try {
        await rename(staging, dir);
      } catch (error) {
        if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      }
    }
    requireThat(hashJson(await tree(dir)) === B, `Existing frozen build does not match ${B}`);
    await makeReadOnly(dir);
    return { B, dir, files };
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export async function sealPacket(dir, { B, files }, run, from = null) {
  const payload = {
    schema: 1, B, run, preset: target.preset, from, build: files, evidence: await tree(dir),
  };
  const P = hashJson(payload);
  const path = join(dir, 'manifest.json');
  await writeJson(path, { ...payload, P });
  await makeReadOnly(dir);
  return { path, P };
}

export async function readPacket(path) {
  path = resolve(path);
  requireThat((await lstat(path)).isFile(), 'The packet manifest must be a regular file');
  const { P, ...payload } = await readJson(path);
  requireThat(Object.keys(payload).sort().join() === 'B,build,evidence,from,preset,run,schema' &&
    payload.schema === 1 && isDigest(payload.B) && isDigest(P) && payload.preset === target.preset &&
    typeof payload.run === 'string' && safePath(payload.run) && !payload.run.includes('/') &&
    (payload.from === null || isDigest(payload.from)), 'Invalid W1 packet schema, IDs, or preset');
  requireThat(P === hashJson(payload), 'P does not match the evidence manifest');
  const dir = dirname(path);
  const base = dirname(dir);
  requireThat(path === join(base, payload.run, 'manifest.json') && base === join(dirname(base), payload.B),
    'Expected <B>/<run>/manifest.json beside <B>/build');
  const buildDir = join(base, 'build');
  const build = await tree(buildDir);
  compareFiles('build', payload.build, build);
  requireThat(payload.B === hashJson(build), 'B does not match the frozen build');
  compareFiles('evidence', payload.evidence, await tree(dir, file => file === 'manifest.json'));
  return { ...payload, P, path, dir, buildDir, files: new Map(payload.evidence.map(file => [file.path, file])) };
}

function compareFiles(label, expected, actual) {
  requireThat(Array.isArray(expected) && expected.every(f => safePath(f?.path) && isDigest(f.sha256) &&
    Number.isSafeInteger(f.bytes) && f.bytes >= 0), `Invalid ${label} file manifest`);
  const actualByPath = new Map(actual.map(file => [file.path, file]));
  const problems = [];
  for (const file of expected) {
    const found = actualByPath.get(file.path);
    if (!found) problems.push(`missing/duplicate ${file.path}`);
    else if (canonical(file) !== canonical(found)) problems.push(`changed ${file.path}`);
    actualByPath.delete(file.path);
  }
  for (const path of actualByPath.keys()) problems.push(`unexpected ${path}`);
  requireThat(!problems.length, `${label}: ${problems.join('; ')}`);
  requireThat(canonical(expected) === canonical(actual), `${label}: unsorted file manifest`);
}

export async function derivePacket(packet, updates) {
  const run = runId();
  const dir = join(dirname(packet.dir), run);
  await mkdir(dir);
  for (const [file] of packet.files) {
    if (Object.hasOwn(updates, file)) continue;
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await copyFile(join(packet.dir, file), join(dir, file));
  }
  for (const [file, value] of Object.entries(updates)) {
    requireThat(safePath(file) && file !== 'manifest.json', `Invalid derived evidence path: ${file}`);
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await writeJson(join(dir, file), value);
  }
  return sealPacket(dir, { B: packet.B, files: packet.build }, run, packet.P);
}

export function shellPath(path) {
  return `'${(relative(process.cwd(), path) || '.').replaceAll("'", "'\\''")}'`;
}
