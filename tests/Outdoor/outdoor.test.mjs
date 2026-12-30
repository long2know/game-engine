import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { checkMirrors, checkSurfaces } from './views.mjs';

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
  assert.match(credits, /kloofendal_48d_partly_cloudy_puresky/);
  assert.match(credits, /pino\.webp: Jebulon/);
  assert.match(credits, /Lock Nine.*concrete\.webp/);
  assert.match(credits, /Copyright \(c\) 2020 Microsoft/);
  assert.match(credits, /Copyright © 2010-2026 three\.js authors/);
  const grip = await readFile(new URL('../../web/src/games/vatican/rome/wheel-hand.json', import.meta.url), 'utf8');
  assert.deepEqual(engine.wheelHand, JSON.parse(grip), 'the cockpit shares the Rome driver grip');
  for (const key of ['createWebGL', 'warmViewports', 'createOutdoorLighting', 'applyOutdoorResponse', 'createStudio',
    'loadOutdoorAssets', 'applyOutdoorGround', 'createOutdoorMirrors', 'nursery', 'sward',
    'CanvasTexture', 'Texture', 'CylinderGeometry',
    'TorusGeometry', 'CircleGeometry', 'LatheGeometry', 'Vector2', 'Quaternion', 'Euler', 'Matrix3',
    'DressingBatch', 'makeResponse', 'makeWeather', 'skids', 'createDebris', 'createStreetWind', 'sampleStreetWind',
    'buildOutdoorAutomobiles', 'createFigures', 'sampleStride', 'pivotFoot', 'sampleFooting', 'turnBank', 'solveTwoLink',
    'walkProgress', 'walked', 'fitSteps', 'sampleBreath', 'sampleBlink', 'buildStreetLitter', 'buildStreetWeeds', 'streetReflection'])
    assert.equal(typeof engine[key], 'function', `${key} browser export`);
});

test('Campagna swatches pair UV-mapped fans with cutout mipmaps', async () => {
  const { sward } = await import(module);
  for (const high of [true, false]) for (const wheat of [false, true]) {
    const { geometry, map } = sward(high, wheat);
    assert.equal(geometry.attributes.uv.count, geometry.attributes.position.count);
    const pixels = map.image.data;
    assert.ok(geometry.index.count && map.generateMipmaps &&
      pixels.some((value, i) => i % 4 === 3 && value > 240) && pixels.some((value, i) => i % 4 === 3 && !value));
    geometry.dispose();
    map.dispose();
  }
});

test('Outdoor embeds only the credited WebPs, byte-identical to the game surfaces', async () => {
  const code = await readFile(module, 'utf8');
  const images = [...code.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)]
    .map(match => digest(Buffer.from(match[1], 'base64')));
  const paths = [
    'public/materials/concrete.webp',
    ...['sky', 'borgo', 'lime', 'sampietrini'].map(name => `src/games/vatican/surfaces/${name}.webp`),
    ...['prato', 'breccia', 'laterizio', 'pino'].map(name => `src/games/vatican/rome/forum/${name}.webp`),
  ];
  for (const path of paths) {
    const expected = digest(await readFile(new URL(`../../web/${path}`, import.meta.url)));
    assert.ok(images.includes(expected), `Missing or altered ${path}`);
  }
  assert.equal(images.length, paths.length, 'unexpected image in outdoor.js');
});

test('a mounted outdoor scene compiles and draws actual Rome actors, dressing and effects without asset requests', {
  skip: process.env.OUTDOOR_BROWSER !== '1', timeout: 45000,
}, async t => {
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
      const stop = new AbortController();
      const load = E.loadOutdoorAssets(true, stop.signal);
      stop.abort();
      let cancelledDecode = false;
      try { await load; } catch (error) { cancelledDecode = error.name === 'AbortError'; }
      const assets = await E.loadOutdoorAssets(false);
      const tiles = [assets.street, assets.grass, assets.gravel, assets.brick, assets.concrete, assets.paving];
      const mapped = tiles.every(map => map.image.width && map.wrapS === E.RepeatWrapping &&
        map.wrapT === E.RepeatWrapping && map.colorSpace === E.SRGBColorSpace) && !assets.plaster.colorSpace;
      assets.setQuality(true);
      const detailed = assets.wood.bumpMap === assets.wood.map && assets.grass.anisotropy === 8;
      const lighting = E.createOutdoorLighting(scene, renderer, { high: false, shadowRadius: 30, assets });
      lighting.update(eye, new E.Vector3(), 100, 1.2, 'rain');
      const { studio } = E.createStudio(true);
      scene.add(studio.root);
      const ground = () => 0;
      const road = new E.MeshStandardMaterial({ color: '#8d8275', roughness: .73 });
      const packed = E.makeResponse(3, 'concrete', 1), weather = E.makeWeather(7, 1);
      E.applyOutdoorResponse(road, packed, weather);
      E.applyOutdoorGround(road, assets, 'asphalt');
      const batch = new E.DressingBatch();
      const street = new E.PlaneGeometry(32, 32).rotateX(-Math.PI / 2);
      for (let i = 0; i < 4; i++) street.attributes.uv.setXY(i, street.attributes.position.getX(i), street.attributes.position.getZ(i));
      batch.add(road, street, [0, 0, 0]);
      for (const [i, kind] of ['grass', 'concrete', 'marking'].entries()) {
        const surface = new E.MeshStandardMaterial();
        E.applyOutdoorGround(surface, assets, kind);
        batch.add(surface, new E.BoxGeometry(1, .1, 1), [i, .05, -3]);
      }
      const paintSample = new E.MeshPhysicalMaterial({ metalness: .35, roughness: .28, clearcoat: 1 });
      batch.add(paintSample, new E.SphereGeometry(.4), [2, .4, -.5]);
      batch.finish(studio.root, 'sample road');
      const tree = E.nursery(true, assets.wood, assets.leaves)(1);
      tree.plant(-4, 0, -4, 5, 2.6, .13, true);
      studio.root.add(tree.trunks, tree.branches, tree.crowns);
      const updateSkids = E.skids(studio, ground);
      updateSkids({ x: 0, y: 0, z: 0, yaw: 0, speed: 16, slip: 5, track: 1.5, axle: 1 }, 10, false);
      updateSkids({ x: 0, y: 0, z: -.52, yaw: 0, speed: 16, slip: 5, track: 1.5, axle: 1 }, 11, false);
      const pedestrians = E.createFigures(studio.root, true, 4);
      pedestrians.begin(1.2, eye.position);
      const walker = { id: 17, x: -2.5, y: 0, z: .8, yaw: .47, pace: 1.3, ground };
      walker.distance = E.walkProgress(1.2, 8, walker.pace, walker);
      pedestrians.place(walker);
      pedestrians.place({ id: 18, x: -1.3, y: 0, z: 1, yaw: Math.PI * .36, pivot: .36, ground });
      pedestrians.end();
      const fleet = await E.buildOutdoorAutomobiles(studio, undefined, assets);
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
      lighting.update(eye, new E.Vector3(), 100, 1.2);
      renderer.render(scene, eye);
      const pixelBytes = new Uint8Array(256 * 160 * 4);
      renderer.readRenderTargetPixels(target, 0, 0, 256, 160, pixelBytes);
      const tones = new Set();
      for (let i = 0; i < pixelBytes.length; i += 4) tones.add(pixelBytes[i]);
      const output = {
        revision: E.engineRevision, resized, cancelled, cancelledDecode, mapped, detailed, targetRestored,
        sky: scene.getObjectByName('Outdoor sky').material.uniforms.clouds.value === assets.sky,
        pine: tree.crowns.count > 0 && tree.crowns.material.map.image.width === 784,
        drawCalls: renderer.info.render.calls, tones: tones.size,
        car: typeof paint === 'number', skids: studio.root.getObjectByName('Roma / rubber')?.visible,
        litter: studio.root.getObjectByName('Roma / leaf')?.count,
        weeds: studio.root.getObjectByName('Roma / erbe spontanee / tuft')?.count,
      };
      const mirrors = E.createOutdoorMirrors(true), front = new E.PerspectiveCamera();
      const behind = () => fleet.place('hatch', 91, 0, 0, 14, 0, 0, 0);
      fleet.begin(front);
      output.frontOnly = behind();
      fleet.begin(front, 45, 1.2, [mirrors.view(new E.Matrix4())]);
      output.rearTraffic = behind();
      mirrors.dispose();
      renderer.setRenderTarget(null);
      target.dispose();
      fleet.dispose();
      pedestrians.dispose();
      litter.dispose();
      plants.dispose();
      lighting.dispose();
      packed.dispose();
      weather.dispose();
      const resources = [...tiles, assets.sky, assets.plaster, assets.horizon, assets.wood, assets.wood.map,
        assets.leaves, assets.leaves.map, assets.leaves.alphaMap];
      const released = resources.map(() => 0);
      resources.forEach((resource, i) => resource.addEventListener('dispose', () => released[i]++));
      assets.dispose();
      assets.dispose();
      output.released = released.every(count => count === 1);
      renderer.dispose();
      return output;
    }, modulePath);
    assert.equal(result.revision, revision);
    assert.equal(result.resized, 0, 'preset scale 1 must not clear the host canvas during preparation');
    assert.equal(result.cancelled, true, 'an aborted switch must not draw');
    assert.equal(result.cancelledDecode, true, 'cancelled asset decode must not activate');
    assert.ok(result.mapped && result.detailed && result.sky && result.pine && result.released, JSON.stringify(result));
    assert.equal(result.targetRestored, true, 'the single street probe must restore the caller target');
    assert.equal(result.car, true, 'a visible Rome car is accepted');
    assert.equal(result.frontOnly, undefined, 'the rear car should be culled by the front camera alone');
    assert.ok(Number.isFinite(result.rearTraffic), 'the mirror camera must retain rear traffic in the Rome batch');
    assert.equal(result.skids, true, 'slides submit linked tyre marks');
    assert.ok(result.litter > 0 && result.weeds > 0, JSON.stringify(result));
    assert.ok(result.drawCalls > 10 && result.tones > 16, JSON.stringify(result));
    await t.test('one rear pass feeds three oriented panes and restores the host on abort', () => checkMirrors(page, modulePath));
    await t.test('road grains do not form bands; the paint film reflects independently', () => checkSurfaces(page, modulePath));
    assert.deepEqual(external, []);
    assert.deepEqual(requests.filter(path => path !== '/favicon.ico'), [mount, modulePath]);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
