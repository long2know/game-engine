import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';

const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const bundle = new URL(`../../artifacts/outdoor/${revision}/`, import.meta.url);
const module = new URL('outdoor.js', bundle);
const digest = code => createHash('sha256').update(code).digest('hex');

test('Outdoor publishes a self-contained module identified by its committed source and metadata', async () => {
  const engine = await import(module);
  const code = await readFile(module);
  const metadata = JSON.parse(await readFile(new URL('outdoor.json', bundle), 'utf8'));
  assert.equal(engine.engineRevision, revision);
  assert.deepEqual(metadata, {
    schemaVersion: 1, engineRevision: revision, entry: 'outdoor.js', entrySha256: digest(code),
    dependencies: { three: '0.183.2' }, credits: 'CREDITS.txt',
  });
  const credits = await readFile(new URL(metadata.credits, bundle), 'utf8');
  assert.match(credits, /CC0 MakeHuman HM08/);
  assert.match(credits, /Copyright \(c\) 2020 Microsoft/);
  assert.match(credits, /Copyright © 2010-2026 three\.js authors/);
  for (const key of ['createWebGL', 'warmViewports', 'createOutdoorLighting', 'applyOutdoorResponse', 'createStudio',
    'DressingBatch', 'makeResponse', 'makeWeather', 'skids', 'createDebris', 'createStreetWind', 'sampleStreetWind',
    'buildOutdoorAutomobiles', 'createFigures', 'buildStreetLitter', 'buildStreetWeeds', 'streetReflection'])
    assert.equal(typeof engine[key], 'function', `${key} browser export`);
});

test('a mounted outdoor scene compiles and draws actual Rome actors, dressing and effects without asset requests', {
  skip: process.env.OUTDOOR_BROWSER !== '1', timeout: 45000,
}, async () => {
  const { chromium } = await import('playwright');
  const requests = [];
  const code = await readFile(module);
  const mount = '/games/racer/';
  const modulePath = `${mount}engine/game-engine/outdoor.js`;
  const server = createServer((req, res) => {
    requests.push(req.url);
    if (req.url === mount) res.writeHead(200, { 'Content-Type': 'text/html' }).end('<canvas width="256" height="160"></canvas>');
    else if (req.url === modulePath) res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(code);
    else res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage();
    const base = `http://127.0.0.1:${server.address().port}`;
    const external = [];
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === base) return route.continue();
      external.push(route.request().url());
      return route.abort();
    });
    await page.goto(base + mount);
    const result = await page.evaluate(async modulePath => {
      const E = await import(modulePath);
      const canvas = document.querySelector('canvas');
      const changes = new MutationObserver(() => {});
      changes.observe(canvas, { attributes: true, attributeFilter: ['width', 'height'] });
      const renderer = E.createWebGL(canvas, true, 1, 1);
      const resized = changes.takeRecords().length;
      changes.disconnect();
      const scene = new E.Scene(), eye = new E.PerspectiveCamera(53, 256 / 160, .12, 140);
      eye.position.set(4.3, 2.8, 5.5);
      eye.lookAt(0, .53, 0);
      eye.updateMatrixWorld();
      const lighting = E.createOutdoorLighting(scene, renderer, { high: false, shadowRadius: 30 });
      lighting.update(eye, new E.Vector3(), 100, 1.2, 'rain');
      const { studio } = E.createStudio(true);
      scene.add(studio.root);
      const ground = () => 0;
      const road = new E.MeshStandardMaterial({ color: '#8d8275', roughness: .73 });
      const packed = E.makeResponse(3, 'concrete', 1), weather = E.makeWeather(7, 1);
      E.applyOutdoorResponse(road, packed, weather);
      const batch = new E.DressingBatch();
      batch.add(road, new E.PlaneGeometry(32, 32).rotateX(-Math.PI / 2), [0, 0, 0]);
      batch.finish(studio.root, 'sample road');
      const updateSkids = E.skids(studio, ground);
      updateSkids({ x: 0, y: 0, z: 0, yaw: 0, speed: 16, slip: 5, track: 1.5, axle: 1 }, 10, false);
      updateSkids({ x: 0, y: 0, z: -.52, yaw: 0, speed: 16, slip: 5, track: 1.5, axle: 1 }, 11, false);
      const pedestrians = E.createFigures(studio.root, true, 4);
      pedestrians.begin(1.2, eye.position);
      pedestrians.place({ id: 17, x: -2.5, y: 0, z: .8, yaw: .47, distance: 1.2, speed: 1.3 });
      pedestrians.end();
      const fleet = await E.buildOutdoorAutomobiles(studio);
      scene.updateMatrixWorld(true);
      fleet.begin(eye, 45, 1.2);
      const paint = fleet.place('hatch', 8, 0, 0, 0, 0, 0, 0, 3.4, false, { speed: 10, scale: [1.1, .9, 1.04] });
      fleet.finish();
      const points = Array.from({ length: 20 }, (_, i) => ({ x: -3 + i * .2, z: .8, seed: 13 + i, extent: .8 }));
      const litter = E.buildStreetLitter(studio, { ground, open: () => true, blocked: () => false }, points);
      litter(0, 0, 0, 1.2);
      const plants = E.buildStreetWeeds(studio, points.map(p => ({ ...p, nx: 0, nz: 1 })), ground);
      plants(0, 0, 1.2);
      lighting.bind(studio.root);
      const target = new E.WebGLRenderTarget(256, 160);
      renderer.setRenderTarget(target);
      const monitor = new AbortController();
      monitor.abort();
      let cancelled = false;
      try {
        await E.warmViewports(renderer, scene, eye, [() => { throw Error('cancelled draw ran'); }], undefined, monitor.signal);
      } catch (error) { cancelled = error.name === 'AbortError'; }
      const live = new AbortController();
      try {
        await E.warmViewports(renderer, scene, eye, [() => {}], undefined, live.signal);
      } catch (error) { throw new Error(`${error.message}\n${error.cause ?? ''}`); }
      const expectedRenderTarget = renderer.getRenderTarget();
      fleet.probe.render(renderer, scene, studio.root, 11, false);
      const targetRestored = renderer.getRenderTarget() === expectedRenderTarget;
      renderer.render(scene, eye);
      const pixelBytes = new Uint8Array(256 * 160 * 4);
      renderer.readRenderTargetPixels(target, 0, 0, 256, 160, pixelBytes);
      const tones = new Set();
      for (let i = 0; i < pixelBytes.length; i += 4) tones.add(pixelBytes[i]);
      const output = {
        revision: E.engineRevision, resized, cancelled, targetRestored,
        drawCalls: renderer.info.render.calls, tones: tones.size,
        car: typeof paint === 'number', skids: studio.root.getObjectByName('Roma / rubber')?.visible,
        litter: studio.root.getObjectByName('Roma / leaf')?.count,
        weeds: studio.root.getObjectByName('Roma / erbe spontanee / tuft')?.count,
      };
      renderer.setRenderTarget(null);
      target.dispose();
      fleet.dispose();
      pedestrians.dispose();
      litter.dispose();
      plants.dispose();
      lighting.dispose();
      packed.dispose();
      weather.dispose();
      renderer.dispose();
      return output;
    }, modulePath);
    assert.equal(result.revision, revision);
    assert.equal(result.resized, 0, 'preset scale 1 must not clear the host canvas during preparation');
    assert.equal(result.cancelled, true, 'an aborted switch must not draw');
    assert.equal(result.targetRestored, true, 'the single street probe must restore the caller target');
    assert.equal(result.car, true, 'a visible Rome car is accepted');
    assert.equal(result.skids, true, 'slides submit linked tyre marks');
    assert.ok(result.litter > 0 && result.weeds > 0, JSON.stringify(result));
    assert.ok(result.drawCalls > 10 && result.tones > 16, JSON.stringify(result));
    assert.deepEqual(external, []);
    assert.deepEqual(requests.filter(path => path !== '/favicon.ico'), [mount, modulePath]);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
