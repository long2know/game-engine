import assert from 'node:assert/strict';
import { mkdir, readdir, rename } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import { launchReview, loopback } from './browser.mjs';
import { difference, percentile } from './geometry.mjs';
import { probeVideo } from './play.mjs';
import { root, runId, viewport, writeJson } from './packet.mjs';
import {
  centre, chapel, city, districtAt, elevation, exitStair, focus, level, northWalk, place, portico, routeOrder, spiral, stops,
  street, transitViews, views, wing,
} from '../../web/src/games/vatican/route.ts';
import { corso, muratte, pilgrimage, sacra } from '../../web/src/games/vatican/rome/route.ts';
import { castel, colosseum, offset, palatine, pantheon, trevi, venezia } from '../../web/src/games/vatican/rome/sites.ts';

const still = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const assets = (await readdir(new URL('../../web/src/games/vatican/', import.meta.url), { recursive: true }))
  .filter(file => file.endsWith('.webp'));
const filesIn = pool => [...pool].filter(url => url.endsWith('.webp'))
  .map(url => basename(url).replace(/-[\w-]{8}\.webp$/, '.webp')).sort();
const shared = /^(?:piazza-facade-|surfaces\/(?:sky|lime|calcite|granite|sampietrini|sett-height|eagle|colonnade|apostolic-palace|borgo|portraits|citizens(?:-detail)?(?:-low)?)\.webp$)/;
const photos = assets.filter(file => dirname(file) === 'photographs');
const artwork = (low = false) => assets.filter(file => !file.startsWith('surfaces/citizens') || file.endsWith('-low.webp') === low);
const districtAssets = (district, low) => artwork(low).filter(file => !photos.includes(file) &&
  (shared.test(file) || file.startsWith('rome/') === (district === 'rome'))).map(file => basename(file));
const streetMap = url => /\/streets-[\w-]{8}\.json$/.test(url);

async function open(context, address, review, low) {
  const url = loopback(address);
  const district = url.pathname.split('/').at(-2);
  assert.ok(district === 'vatican' || district === 'rome', 'Expected a district URL with trailing slash');
  if (review) url.searchParams.set('review', '1');
  if (low) url.searchParams.set('preset', 'Low');
  const page = await context.newPage(), errors = [], resources = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(`${r.failure()?.errorText}: ${r.url()}`));
  page.on('response', response => {
    const path = response.url();
    if (!response.ok() || !path.startsWith(url.origin + url.pathname)) errors.push(`${response.status()}: ${path}`);
    resources.add(path);
  });
  const before = performance.now();
  await page.goto(url.href);
  await page.waitForFunction(() => {
    const loading = document.querySelector('#loading');
    return loading?.hidden || loading?.hasAttribute('data-error');
  }, null, { timeout: 55_000 });
  assert.deepEqual(errors, [], 'Tour boot errors: ' + errors.join('; '));
  assert.ok(await page.locator('#loading').isHidden(), await page.locator('#status').textContent());
  const bootMs = performance.now() - before;
  const files = [...resources];
  assert.ok(files.some(file => file.endsWith('.wasm')), 'The tour did not load the shared simulation');
  assert.equal(files.filter(file => /\/citizens-[\w-]{8}\.bin$/.test(file)).length, 1, 'Expected one shared crowd pack');
  assert.deepEqual(filesIn(files), districtAssets(district, url.searchParams.get('preset') === 'Low').sort(),
    `Incorrect ${district} startup artwork`);
  assert.equal(files.some(streetMap), district === 'rome', 'Unexpected street map load at boot');
  assert.equal(await page.locator('html').getAttribute('data-district'), district);
  assert.ok(!files.some(file => /^\/(scene|bake|lock-nine)\//.test(file.slice(url.origin.length + url.pathname.length - 1))));
  const renderer = await page.evaluate(() => {
    const gl = document.querySelector('#view').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (gl.isContextLost()) throw new Error('WebGL context lost');
    const error = gl.getError();
    if (error !== gl.NO_ERROR) throw new Error(`WebGL error after the first frame: 0x${error.toString(16)}`);
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  return { page, errors, files, bootMs, renderer, resources, district };
}

export async function smokeDistrict(browser, address) {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' });
  try {
    const { page, errors, district } = await open(context, address, true, true);
    const destinations = district === 'rome' ? [...city.stops, ...city.viewpoints, ...transitViews] : stops;
    assert.equal(await page.evaluate(() => window.vatican.snapshot().area), destinations[0].id);
    const progress = await page.evaluate(async ids => {
      const api = window.vatican, marks = [];
      for (const start of ids) {
        await api.visit(start);
        const before = api.snapshot();
        const after = await api.playReplay({ version: 1, zone: 'vatican', start, inputs: [[22, 0, 1, 0, 0, 32]] });
        marks.push({ start, before, after });
      }
      return marks;
    }, destinations.map(stop => stop.id));
    for (const [i, { start, before, after }] of progress.entries()) {
      const { eye, yaw, pitch } = destinations[i];
      assert.ok(Math.hypot(before.x - eye[0], before.z - eye[2]) < .001 &&
        Math.cos(yaw - before.yaw) > .99999 && Math.abs(pitch - before.pitch) < .001,
        `Wrong starting view for ${start}: ${JSON.stringify(before)}`);
      const along = (after.x - before.x) * Math.sin(before.yaw) - (after.z - before.z) * Math.cos(before.yaw);
      const area = 'name' in destinations[i] ? start : place(...eye).id;
      assert.ok(after.area === area && after.grounded && along > 1.4,
        `Could not walk in ${start}: ${JSON.stringify(after)}`);
      if (start === 'beetle' || start === 'microbus')
        assert.ok(before.car?.kind === start && !before.car.occupied && before.car.available,
          `Missing or inaccessible ${start} at its Guide stop`);
    }
    if (district === 'vatican') await crossDistricts(page);
    else {
      const lower = await page.evaluate(() => window.vatican.playReplay({
        version: 1, zone: 'vatican', start: 'trevi', inputs: [[64, 0, 1, 0, 0, 32]],
      }));
      assert.ok(lower.grounded && Math.abs(lower.y - (level.street + 3.5)) < .001, 'Trevi stairs are not walkable');
      const car = await page.evaluate(() => window.vatican.playReplay({
        version: 1, zone: 'vatican', start: 'car', inputs: [
          [1, 0, 0, 0, 0, 128], [55, 0, 0, 0, 0, 0], [65, 0, 1, 0, 0, 0], [44, 0, 0, 0, 0, 8],
        ],
      }));
      assert.ok(car.car?.driving && car.car.speed === 0 && car.z > 359 && car.grounded, 'Car did not enter, drive and stop');
      for (const bike of ['vespa', 'sport']) {
        const parked = await page.evaluate(bike => window.vatican.playReplay({
          version: 1, zone: 'vatican', start: 'via', bike,
          inputs: [[1, 0, 0, 0, 0, 64], [90, 0, 1, 0, 0, 0], [64, 0, 0, 0, 0, 8], [1, 0, 0, 0, 0, 64]],
        }), bike);
        assert.ok(parked.z > (bike === 'sport' ? 312 : 305) && parked.grounded && parked.scooter?.canMount &&
          parked.scooter.kind === bike && parked.scooter.speed === 0,
          `${bike} did not accelerate, brake and park: ${JSON.stringify(parked)}`);
      }
      await publicTransport(page);
    }
    assert.deepEqual(errors, []);
    console.log(`PASS ${new URL(address).pathname}: shared WASM, local artwork and movement at all ${destinations.length} destinations.`);
  } finally { await context.close(); }
}

async function publicTransport(page, dir) {
  const use = [1, 0, 0, 0, 0, 4096], change = [1, 0, 0, 0, 0, 8192], end = [1, 0, 0, 0, 0, 16384];
  const settle = [312, 0, 0, 0, 0, 0];
  const ride = async (start, inputs, name) => {
    const state = await page.evaluate(file => window.vatican.playReplay(file), { version: 1, zone: 'vatican', start, inputs });
    assert.ok(state.grounded && state.transit, `Unsupported transit pose: ${name}`);
    if (dir) await page.screenshot({ path: join(dir, `${name}.png`) });
    return state.transit;
  };
  const bus = await ride('bus', [use, end, settle], '40-termini');
  assert.ok(!bus.aboard && bus.stop === 'termini-bus' && Math.abs(bus.seconds - 34561) < 1,
    'The 09:05 service from Sassia missed Termini');
  const metro = [use, use, use, end, settle];
  const transfer = [change, use, use];
  const airport = await ride('metro-entrance', [...metro, ...transfer, change, settle], 'airport-arrival');
  assert.ok(airport.stop === 'fiumicino' && !airport.aboard && Math.abs(airport.seconds - 35521) < 1,
    `Missed the Metro / 09:20 Leonardo Express connection: ${JSON.stringify(airport)}`);
  if (dir) {
    const move = [264, 0, 0, 0, 0, 32];
    const street = await ride('bus', [use, move], '40-on-board');
    assert.ok(street.aboard && street.fleet[0].speed > 0 && street.next === 'Acciaioli');
    const tunnel = await ride('metro', [use, use, move], 'metro-tunnel');
    assert.ok(tunnel.aboard && tunnel.fleet[0].speed > 0 && tunnel.next === 'Cavour');
    const express = await ride('termini', [use, [500, 0, 0, 0, 0, 32]], 'leonardo-express');
    assert.ok(express.aboard && express.fleet[0].speed > 0 && express.next === 'Fiumicino Aeroporto');
    const back = await ride('fiumicino', [use, use, change, settle], 'airport-return');
    assert.equal(back.stop, 'termini');
    const turnaround = await ride('termini-bus', [use, use, end, settle], '40-sassia');
    assert.equal(turnaround.stop, 'bus');
    await writeJson(join(dir, 'transit.json'), { street, bus, tunnel, express, airport, back, turnaround });
  }
}

async function rideAvenue(page, dir, bike) {
  const ride = await page.evaluate(async bike => {
    const api = window.vatican, samples = [];
    let running = true;
    function sample() {
      if (!running) return;
      samples.push(api.snapshot());
      requestAnimationFrame(sample);
    }
    // Brake on the clear side so collision cannot stand in for stopping.
    const drive = bike === 'sport' ? 430 : 540;
    const end = api.playReplay({ version: 1, zone: 'vatican', start: 'via', bike, inputs: [
      [1, 0, 0, 0, 0, 64], [drive, 0, 1, 0, 0, 0], [16, -1, 0, 0, 0, 0],
      [180, 0, 0, 0, 0, 8], [20, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 64],
    ] });
    requestAnimationFrame(sample);
    const parked = await end;
    running = false;
    return { parked, samples };
  }, bike);
  const { parked, samples } = ride;
  const riders = samples.filter(p => p.scooter?.riding);
  const atSpeed = riders.find(p => p.scooter.speed === (bike === 'sport' ? 35 : 31));
  assert.ok(atSpeed && riders.every(p => p.grounded && p.scooter.kind === bike), `No supported full-speed ${bike} ride`);
  assert.ok(riders.some(p => p.scooter.slip > 1.5) && parked.scooter?.slip === 0, `${bike} did not slide and recover`);
  assert.ok(riders.some(p => p.y < level.street - .005), `${bike} missed the road surface depressions`);
  assert.ok(riders.some(p => p.scooter.braking && p.scooter.speed > 1 && p.scooter.speed < 10),
    `${bike} failed to slow under braking`);
  const braking = riders.filter(p => p.scooter.braking && p.scooter.speed > 0);
  assert.ok(braking.at(-1).tick - braking[0].tick > 120 && braking.at(-1).scooter.speed < 1,
    `${bike} did not brake continuously to a stop`);
  assert.ok(parked.z > 510 && atSpeed.yaw - parked.yaw > .19 && parked.grounded && !parked.scooter?.damage &&
    parked.scooter?.canMount && !parked.scooter.riding && parked.scooter.speed === 0,
    `Could not steer, stop and dismount: ${JSON.stringify(parked)}`);
  await writeJson(join(dir, bike === 'sport' ? 'motorbike.json' : 'scooter.json'), ride);
}

async function riderCockpit(page, dir) {
  async function cockpit(name, inputs) {
    await page.evaluate(inputs => {
      const api = window.vatican;
      api.setCamera('first');
      return api.playReplay({ version: 1, zone: 'vatican', start: 'via', bike: 'vespa',
        inputs: [[1, 0, 0, 0, 0, 64], ...inputs] });
    }, inputs);
    await still(page);
    return PNG.sync.read(await page.screenshot({ path: join(dir, `vespa-${name}.png`) }));
  }
  const open = await cockpit('grips', [[12, 0, 0, 0, 0, 0]]), closed = await cockpit('brake', [[12, 0, 0, 0, 0, 8]]);
  // At the same stopped tick only the fingers move above the chrome levers.
  const fingers = [415, 825].map(x => difference(open, closed, { x, y: 512, w: 40, h: 13 }));
  const gauge = { x: 606, y: 474, w: 68, h: 62 };
  const dial = difference(open, closed, gauge);
  assert.ok(fingers.every(delta => delta > 2) && dial < .03,
    `Check first-person grip contact: left/right ${fingers}, dial ${dial}`);

  // Stop just past the square. A silver hatch crosses behind the rider,
  // first in the left lens, then on both inside edges, and finally on the right.
  const at = tick => cockpit(`rear-${tick}`, [[50, 0, 1, 0, 0, 0], [tick - 51, 0, 0, 0, 0, 8]]);
  const before = await at(316), left = await at(380), middle = await at(410), right = await at(440);
  const motion = shot => [388, 852].map(x => difference(before, shot, { x, y: 395, w: 40, h: 20 }));
  const entering = motion(left), leaving = motion(right);
  const inside = [422, 844].map(x => difference(before, middle, { x, y: 396, w: 14, h: 18 }));
  assert.ok(entering[0] > 8 && entering[0] > 2 * entering[1] && leaving[1] > 8 && leaving[1] > 2 * leaving[0] &&
    inside.every(delta => delta > 8) && difference(before, right, gauge) < .03,
    `Rear traffic did not cross the mirrors: left ${entering}, inside ${inside}, right ${leaving}`);
  return { hands: { fingers, dial }, mirrors: { entering, inside, leaving } };
}

function checkCutouts({ data }, id, limit = 128) {
  let black = 0;
  for (let j = 0; j < data.length; j += 4) if (!(data[j] || data[j + 1] || data[j + 2])) black++;
  assert.ok(black < limit, `Invalid black cutout or reflection at ${id}: ${black} pixels`);
}

async function streetGames(page, dir) {
  const shot = async (name, start, inputs, mode = 'chase', pixels = false) => {
    const result = await page.evaluate(async ({ start, inputs, mode }) => {
      const api = window.vatican;
      api.setCamera(mode);
      return api.playReplay({ version: 1, zone: 'vatican', start, inputs });
    }, { start, inputs, mode });
    await still(page);
    const frame = await page.screenshot({ path: join(dir, `${name}.png`) });
    assert.ok(result.grounded, `Unsupported ${name}`);
    return pixels ? { ...result, image: PNG.sync.read(frame) } : result;
  };
  const wait = n => [n, 0, 0, 0, 0, 0];
  const press = (mask, ticks = 1) => [ticks, 0, 0, 0, 0, mask];
  const enter = press(128), fight = press(512), outbreak = press(1024), explore = press(2048);
  const board = [enter, wait(55)];
  const { hands, mirrors } = await riderCockpit(page, dir);
  const curb = await shot('sprint-curb', 'via', [[1, 0, 0, -Math.PI / 2 - .044, 0, 0], [183, 0, 1, 0, 0, 32]]);
  assert.ok(curb.x > 12 && Math.abs(curb.y - level.street - .082) < .001, 'Sprint hit the sidewalk lip');
  const across = await shot('vespa-curb', 'via', [press(64), [12, 0, 1, 0, 0, 0],
    [45, -1, 1, 0, 0, 0], [101, 0, 1, 0, 0, 0]]);
  assert.ok(across.scooter.riding && across.x > 15 && across.scooter.speed > 12 && !across.scooter.damage &&
    Math.abs(across.y - level.street) < .001, 'Bike failed to clear both curb edges');
  const open = await shot('driver-door', 'driver', [fight, enter, wait(33)]);
  assert.equal(open.car.phase, 'pulling');
  assert.equal(open.car.door, 1);
  const won = await shot('driver-exit', 'driver', [fight, enter, wait(71), press(256, 71), ...board,
    [68, 0, 1, 0, 0, 0], press(8, 50), ...board]);
  assert.ok(won.arcade.cleared === 1 && won.car.id === open.car.id && won.car.phase === 'walking' &&
    !won.car.occupied && won.z > 313, 'Failed to claim, drive and leave the same car');
  const seated = await shot('car-cockpit', 'car', board, 'first');
  assert.ok(seated.car.driving && !seated.arcade, 'An empty parked car required combat');
  const throttle = (ticks, steer = 0, buttons = 0) => [ticks, steer, 1, 0, 0, buttons];
  const slide = await shot('car-slide', 'car', [...board, throttle(58), throttle(14, 1), throttle(45),
    throttle(15, -1), throttle(118), throttle(5, 1, 8), throttle(36, 1)]);
  assert.ok(slide.car.drifting && !slide.car.braking && !slide.car.damage && slide.car.slip < -.5 * slide.car.speed,
    'A handbrake tap did not leave a sustained, powered slide');
  const firstHit = [...board, throttle(190)];
  const { image: windshield, ...glass } = await shot('car-windshield', 'car', firstHit, 'first', true);
  assert.ok(glass.car.damage?.front > .5 && !glass.car.damage.wreckTick && glass.car.speed === 0,
    'First impact did not damage the front of the car');
  checkCutouts(windshield, 'car-windshield');
  const backUp = [[380, 0, -1, 0, 0, 0], press(8, 40)];
  const wreck = await shot('car-ignition', 'car', [...firstHit, ...backUp, throttle(180), ...backUp, throttle(180), wait(108)]);
  const damage = await page.evaluate(() => [...window.vatican.snapshot().scooter.damageById.values()]);
  assert.ok(!wreck.car?.driving && damage.some(d => d.id === glass.car.id && d.wreckTick > glass.tick)
    && damage.some(d => d.id !== glass.car.id && d.damage > 0), 'Repeated impacts did not disable the car and damage its neighbour');
  const classics = {};
  for (const kind of ['beetle', 'microbus']) {
    const moving = [...board, [66, 0, 1, 0, 0, 0]];
    const drive = await shot(`${kind}-drive`, kind, moving, 'first');
    const parked = await shot(`${kind}-park`, kind, [...moving, press(8, 47), ...board]);
    assert.ok(drive.car?.driving && drive.car.kind === kind && drive.car.speed > 5 &&
      parked.car?.id === drive.car.id && parked.car.phase === 'walking' && parked.car.available &&
      parked.car.speed === 0 && Math.hypot(parked.car.x - drive.car.x, parked.car.z - drive.car.z) > 1,
      `Could not drive, stop and leave the ${kind}`);
    classics[kind] = { drive, parked };
  }
  // Use the same chase lens in all four shots; on foot the bodycam changes the field of view.
  const via = (name, start = wait(1), change = wait(1)) =>
    shot(`via-${name}`, 'via', [start, wait(29), change, wait(29)], 'chase', true);
  const normal = await via('explore'), brawl = await via('brawl', fight);
  const rush = await via('zombie-rush', outbreak), restored = await via('restored', outbreak, explore);
  assert.ok(!normal.arcade && brawl.arcade?.zombies === false && rush.arcade?.zombies &&
    rush.arcade.result === 'playing' && !restored.arcade, 'Unexpected street modes on the Via');
  const pose = ({ tick, x, y, z, yaw, pitch }) => [tick, x, y, z, yaw, pitch];
  for (const view of [brawl, rush, restored]) assert.deepEqual(pose(view), pose(normal), 'Via viewpoint drifted');
  // Upper façades and sky, above both the crowd and its moving shadows.
  const scenery = [80, 560, 1040].map(x => {
    const delta = view => difference(normal.image, view.image, { x, y: 36, w: 160, h: 84 });
    return { x, rush: delta(rush), restored: delta(restored), brawl: delta(brawl) };
  });
  assert.ok(scenery.filter(s => s.rush > 8).length >= 2 && scenery.every(s => s.restored < 2 && s.brawl < 2),
    `Expected a scenery change only during Zombie rush: ${JSON.stringify(scenery)}`);
  const pulse = await shot('outbreak', 'car', [...board, outbreak, wait(22), press(256, 12)]);
  assert.ok(pulse.arcade.zombies && pulse.arcade.event.type === 'pulse' && pulse.arcade.cleared > 0);
  const clear = await shot('street-clear', 'car', [...board, outbreak, [355, 0, 0, .038, 0, 256]]);
  assert.ok(clear.car.driving && clear.arcade.result === 'clear' && clear.arcade.cleared === clear.arcade.total);
  await writeJson(join(dir, 'street-games.json'), {
    hands, mirrors, curb, across, open, won, seated, slide, glass, wreck, damage, classics, scenery, pulse, clear,
  });
  await page.evaluate(() => window.vatican.setCamera('first'));
}

async function streetMotion(page, dir) {
  async function idle(ticks, name) {
    await page.evaluate(ticks => window.vatican.playReplay({
      version: 1, zone: 'vatican', start: 'coronari', inputs: [[1, 0, 0, .5, -.635, 0], [ticks, 0, 0, 0, 0, 0]],
    }), ticks);
    return PNG.sync.read(await page.screenshot({ path: join(dir, `${name}.png`) }));
  }
  const still = await idle(1, 'coronari-rest'), gust = await idle(128, 'coronari-gust');
  const reset = await idle(1, 'coronari-reset');
  const road = { x: 300, y: 220, w: 620, h: 430 };
  const motion = difference(still, gust, road), wall = difference(still, gust, { x: 980, y: 40, w: 240, h: 161 });
  const repeat = difference(still, reset, road);
  assert.ok(motion > .1 && wall < .03 && repeat < .03,
    `Street motion missing, drifting or not reset: road ${motion}, wall ${wall}, repeat ${repeat}`);
  return { motion, wall, repeat };
}

async function streetLife(page, dir) {
  const watch = async ticks => page.evaluate(async ticks => {
    const api = window.vatican;
    await api.playReplay({ version: 1, zone: 'vatican', start: 'via', inputs: [[ticks, 0, 0, 0, 0, 0]] });
    return api.street();
  }, ticks);
  const before = await watch(1), later = await watch(122);
  assert.ok(before.visitors > 0 && before.cars.length && before.cars.length === later.cars.length);
  assert.ok(Math.hypot(before.cars[0] - later.cars[0], before.cars[2] - later.cars[2]) > 6, 'Street traffic did not advance');
  const modes = {};
  for (const mode of ['chase', 'overhead', 'first']) {
    await page.evaluate(m => window.vatican.setCamera(m), mode);
    await still(page);
    const view = await page.evaluate(() => window.vatican.street());
    assert.equal(view.camera, mode);
    assert.equal(view.avatar, mode !== 'first');
    assert.deepEqual(view.cars, later.cars, 'Switching camera advanced the stopped clock');
    modes[mode] = view.eye;
    await page.screenshot({ path: join(dir, `via-${mode}.png`) });
  }
  assert.ok(modes.chase[2] < modes.first[2] - 2 && modes.overhead[1] > modes.first[1] + 5);
  assert.deepEqual(await watch(1), before, 'Traffic or camera state did not reset');
  return { modes, before, later };
}

async function crossDistricts(page) {
  const start = new URL(page.url());
  const crossing = await page.evaluate(async () => {
    const forward = [177, 0, 1, 0, 0, 32];
    const travel = inputs => window.vatican.playReplay({ version: 1, zone: 'vatican', start: 'rome', inputs });
    const icons = () => Array.from(document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]'), el => el.href);
    const out = await travel([forward]);
    const cityUrl = location.href, cityIcons = icons();
    const back = await travel([forward, [1, 0, 0, Math.PI, 0, 0], forward]);
    return { out, cityUrl, cityIcons, back, squareUrl: location.href, squareIcons: icons() };
  });
  assert.equal(crossing.cityUrl, new URL(`../rome/${start.search}`, start).href);
  assert.equal(crossing.squareUrl, new URL(`../vatican/${start.search}`, start).href);
  for (const [slug, icons] of [['rome', crossing.cityIcons], ['vatican', crossing.squareIcons]]) {
    assert.equal(icons.length, 2);
    assert.ok(icons.every(icon => basename(icon).startsWith(`${slug}-`)), `Wrong ${slug} icons: ${icons}`);
  }
  assert.ok(crossing.out.area === 'via' && crossing.out.tick === 177 && crossing.out.z > 280 && crossing.out.grounded &&
    crossing.back.area === 'square' && crossing.back.tick === 355 && Math.abs(crossing.back.z - 269) < .001 && crossing.back.grounded,
    `Via della Conciliazione is not open both ways: ${JSON.stringify(crossing)}`);
  return crossing;
}

function travel(start) {
  const inputs = [], marks = [];
  let [x, , z] = start.eye, yaw = start.yaw, pitch = start.pitch, tick = 0;
  function add(n, forward = 0, turn = 0, tilt = 0, sprint = false) {
    inputs.push([n, 0, forward, turn / n, tilt / n, sprint ? 32 : 0]);
    yaw += turn;
    pitch += tilt;
    tick += n;
  }
  function look(to, elevation) {
    const delta = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
    const ticks = Math.ceil(38 * Math.max(Math.abs(delta), Math.abs(elevation - pitch)));
    if (ticks) add(ticks, 0, delta, elevation - pitch);
    yaw = to;
    pitch = elevation;
  }
  function walk(name, area, toX, toZ, tilt, y = 0, sprint = true) {
    const dx = toX - x, dz = toZ - z;
    look(Math.atan2(dx, -dz), tilt);
    const duration = Math.hypot(dx, dz) * 60 / (sprint ? 4.05 : 2.45);
    add(Math.ceil(duration), duration / Math.ceil(duration), 0, 0, sprint);
    x = toX; z = toZ;
    add(18);
    marks.push({ name, area, x, y, z, tick });
  }
  const finish = () => ({ replay: { version: 1, zone: 'vatican', start: start.id, inputs }, marks });
  return { add, look, walk, finish };
}

export function itinerary() {
  const { add, look, walk, finish } = travel(stops[0]);
  add(73);
  walk('north optical center', 'square', focus, centre, .138, -elevation);
  look(1.94, .09); add(44);
  walk('central approach', 'square', 0, 125, .154, -elevation);
  walk('foot of the stairs', 'square', 0, 37, .33, -elevation);
  walk('upper landing', 'square', 0, portico + 4, .21);
  walk('narthex', 'basilica', 0, 7, .21);
  look(1.53, .3); add(35);
  walk('nave', 'basilica', 0, -16, .199);
  walk('crossing', 'basilica', 0, -103.8, .28);
  look(0, 1.33); add(68);
  walk('back through the portico', 'basilica', 0, 7, .08);
  walk('down to the square', 'square', 0, 40, -.18, -elevation, false);
  walk('between the obelisk and fountain', 'square', focus, centre, .063, -elevation);
  walk('museum sign', 'square', ...northWalk(67), .097, -elevation);
  walk('north colonnade', 'square', ...northWalk(101), .01, -elevation);
  const streetNames = ['Porta Angelica', 'Risorgimento', 'Leone IV', 'Viale Vaticano', 'Musei entrance'];
  street.forEach(([x, z], i) => walk(streetNames[i], i === 4 ? 'entrance' : 'borgo', x, z, .095, -elevation));
  const first = level.first, upper = level.second;
  walk('entrance hall', 'entrance', 461, wing.axis, .27, -elevation);
  walk('Corazze', 'entrance', 433, wing.axis, .19, first);
  walk('sculpture passage', 'entrance', 433, -18, .14, first);
  walk('upper staircase', 'entrance', 400, -18, .175, first);
  walk('second floor', 'entrance', 400, wing.axis, .29, upper);
  walk('Candelabra', 'candelabra', 365, wing.axis, .23, upper);
  walk('Tapestries', 'tapestries', wing.tapestries - 61, wing.axis, .18, upper);
  look(-Math.PI, .25); add(46);
  walk('Maps', 'museums', wing.south + 41.25, wing.axis, .276, upper);
  look(0, .25); add(47);
  walk('short itinerary', 'museums', wing.south + 5, wing.axis, .141, upper);
  walk('descent', 'museums', 92.4, wing.axis, -.19, first, false);
  walk('palace passage', 'museums', 92.4, -6.6, .165, first);
  walk('antechamber', 'museums', chapel.axis, -6.6, .06, first);
  walk('chapel entrance', 'chapel', chapel.axis, chapel.door - 5.7, .265, first);
  walk('beyond marble screen', 'chapel', chapel.axis, chapel.door - 19.8, .21, first);
  look(0, 1.34); add(80);
  walk('altar', 'chapel', chapel.axis, chapel.door - 27, .446, first);
  add(102);
  walk('back through screen', 'museums', chapel.axis, -6.6, .166, first);
  walk('palace turn', 'museums', 92.4, -6.6, .08, first);
  walk('library junction', 'museums', 92.4, -36, .155, first);
  walk('library branch', 'library', 117, -36, .1, first);
  walk('under Maps', 'library', 117, wing.axis, .14, first);
  walk('Christian Museum', 'library', 195, wing.axis, .22, first);
  walk('Library', 'library', 284, wing.axis, .16, first);
  walk('Profane Museum', 'library', 405, wing.axis, .12, first);
  walk('old exit', 'library', 405, wing.exit, .035, first);
  walk('Momo landing', 'library', 438, wing.exit, -.24, first);
  walk('spiral start', 'library', ...exitStair(0), -.18, first);
  // Turn and walk together at the angular velocity of the visitor strand.
  // A chord per tick, starting half a tick back, closes the circle without drift.
  const ticks = 1386, angle = 2 * Math.PI / ticks;
  look(Math.PI / 2 + angle / 2, -.245);
  add(ticks, 2 * spiral.radius * Math.sin(angle / 2) * 60 / 2.45, -2 * Math.PI);
  walk('spiral foot', 'library', spiral.x + 1.2, wing.exit, -.12, -elevation, false);
  walk('Viale exit', 'entrance', 474, wing.exit, .03, -elevation);
  walk('back at the entrance', 'entrance', ...street.at(-1), .13, -elevation);
  return finish();
}

export function romeItinerary() {
  const { add, look, walk, finish } = travel(views.find(v => v.id === 'rome'));
  const go = ([x, z], name = `street ${x.toFixed(1)},${z.toFixed(1)}`, y = null, pitch = .107, run = true) =>
    walk(name, place(x, y, z).id, x, z, pitch, y, run);
  const visit = (path) => { for (const pt of path) go(pt); };
  const stop = (site, x, z, name, pitch, rise = 0, run = true) =>
    go(offset(site, x, z), name, level.street + site.height + rise, pitch, run);
  add(45);
  go([0, 297], 'through the bollards', level.street);
  visit(pilgrimage.slice(1, 8));
  look(Math.PI / 2, .274); add(65);
  visit(pilgrimage.slice(8, 23));
  look(-.165, .268); add(56);
  visit(pilgrimage.slice(23, 33));
  stop(pantheon, 59, 0, 'pronaos', .315);
  stop(pantheon, 0, 0, 'rotunda', .204);
  look(0, 1.361); add(99);
  stop(pantheon, 59, 0, 'return to the square', .163);
  visit(pilgrimage.slice(33));
  visit(muratte.slice(1));
  look(1.22, .367); add(94);
  visit(muratte.slice(0, -1).reverse());
  visit(corso.slice(1, 6));
  stop(venezia, 23, 0, 'Altar of the Fatherland', .354, 10.56);
  look(Math.PI / 2 - venezia.turn, -.167); add(52);
  stop(venezia, 89, 0, 'back to Venezia', -.21, 0, false);
  visit(corso.slice(6, 11));
  visit(sacra.slice(1, -1));
  stop(colosseum, 0, -125, 'western arch', .293);
  stop(colosseum, 0, -40, 'arena overlook', .044, 8.64);
  look(2.851, -.116); add(99);
  stop(colosseum, 0, -114, 'return to the Forum', -.153, 0, false);
  visit(corso.slice(15, -1));
  stop(palatine, 60, 74, 'Palatine summit', .14, 26.4);
  stop(palatine, 83, 74, 'Colosseum terrace', .1, 26.4);
  look(2.806, -.058); add(77);
  stop(palatine, 81, -144, 'Farnese gardens', .028, 26.4);
  stop(palatine, 85.13, -144, 'Forum overlook', -.16, 26.4, false);
  return finish();
}

export function treviItinerary() {
  const { walk, finish } = travel(views.find(v => v.id === 'trevi'));
  function go(name, x, z, height = 0) {
    walk(name, 'trevi', ...offset(trevi, x, z), height ? -.18 : .097, level.street + trevi.height + height);
  }
  const bend = Array.from({ length: 7 }, (_, i) => {
    const a = i * Math.PI / 12;
    return [8.8 + 8.1 * Math.sin(a), 13.55 + 8.1 * Math.cos(a)];
  });
  go('bottom of the ten steps', 0, 21.65, -1.5);
  for (const side of [1, -1]) {
    for (const [x, z] of bend) go(`lower curve ${side}/${x.toFixed(1)}`, side * x, z, -1.5);
    go('beside the rocks', side * 16.9, 9.26, -1.5);
    go('side stair head', side * 22.4, 9.26);
    go('side stair foot', side * 16.9, 9.26, -1.5);
    for (const [x, z] of bend.toReversed()) go(`return ${side}/${x.toFixed(1)}`, side * x, z, -1.5);
    go('front promenade', 0, 21.65, -1.5);
  }
  go('return to the street', 0, 26);
  return finish();
}

export function castleItinerary() {
  const { walk, look, add, finish } = travel(city.stops.find(p => p.id === 'castel'));
  const r = Math.hypot(20, 3), start = Math.atan2(3, 20);
  const spiral = Array.from({ length: 33 }, (_, i) => {
    const a = start + (2 * Math.PI - 2 * start) * i / 32;
    return [-r * Math.cos(a), r * Math.sin(a), null];
  });
  const route = [
    [-219, 0, 0], [-80, 0, 0], [-45, 0, 0], [-36, 0, .12], [-20, 0, .12], ...spiral,
    [-20, 0, 11.12], [0, 0, 12.12], [16, 0, 15.96], [16, -14, 20.76],
    [7, -14, 22.68], [4, -16, 22.68], [-12, -16, 22.68], [-12, 4.8, 28.44], [-2, 4.8, 28.44],
    [-2, -7.35, 32.393], [-5, -7.35, 32.393], [-5, 3.55, 36.346], [-8, 3.55, 36.346],
    [-8, -7.15, 40.299], [-12, -7.15, 40.299], [-15, 3.15, 40.299], [-19, 3.15, 40.299],
  ];
  function mark([u, v, rise], returning) {
    const [x, z] = offset(castel, u, v);
    const y = rise === null ? null : level.street + rise;
    walk(`Castel ${returning ? 'return' : 'ascent'} ${u},${v}`, 'castel', x, z,
      returning ? -.16 : .15, y, !returning);
  }
  for (const point of route.slice(1)) mark(point, false);
  look(-Math.PI / 2 - castel.turn, -.185); add(108);
  for (const point of route.slice(0, -1).reverse()) mark(point, true);
  return finish();
}

async function play(page, route) {
  const result = await page.evaluate(async ({ replay, marks }) => {
    const stamps = [], reached = [], api = window.vatican;
    let active = true;
    function observe(time) {
      if (!active) return;
      const state = api.snapshot();
      stamps.push(time);
      if (reached.length < marks.length && state.tick >= marks[reached.length].tick - 12) reached.push(state);
      requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
    const end = await api.playReplay(replay);
    active = false;
    return { reached, end, stamps };
  }, route);
  assert.equal(result.reached.length, route.marks.length);
  for (const [index, { area, name, x, y, z }] of route.marks.entries()) {
    const p = result.reached[index];
    assert.ok(p.area === area && p.grounded && (y === null || Math.abs(p.y - y) < .001) && Math.hypot(p.x - x, p.z - z) < .12,
      `Missed ${name}: ${JSON.stringify(p)}`);
  }
  const intervals = result.stamps.slice(1).map((t, i) => t - result.stamps[i]);
  return { ...result, median: percentile(intervals, .5), p95: percentile(intervals, .95), worst: Math.max(...intervals) };
}

async function inspect(page, dir) {
  const captions = { navicella: /^Navicella /, chart: /Mantuae ducatus/, weaving: /^Resurrection /, pieta: /Piet/,
    nozze: /^Aldobrandini Wedding/, jerome: /Saint Jerome/, sacrament: /Tabernacle/, 'bronze-peter': /Saint Peter/,
    creation: /Creation of Adam/, altar: /Last Judgment/, trevi: /Oceanus/ };
  const grouped = views.toSorted((a, b) => districtAt(b.eye[2]).localeCompare(districtAt(a.eye[2])));
  for (const { id } of grouped) {
    const position = await page.evaluate(async id => {
      await window.vatican.visit(id);
      window.vatican.pause(true);
      return window.vatican.snapshot();
    }, id);
    assert.ok(position.grounded, `Unsupported pose: ${id}`);
    await still(page);
    if (captions[id]) assert.match(await page.evaluate(() => window.vatican.identify()), captions[id], id);
    const frame = await page.screenshot({ path: join(dir, `${id}.png`) });
    const cityEdge = ['tevere', 'angels', 'trevi', 'stadium'].includes(id) || id.startsWith('trevi-');
    if (cityEdge || ['portal', 'basilica', 'crossing'].includes(id))
      checkCutouts(PNG.sync.read(frame), id, cityEdge ? 128 : 256);
  }
  const spray = async (start, ticks) => {
    await page.evaluate(({ start, ticks }) => window.vatican.playReplay({
      version: 1, zone: 'vatican', start, inputs: [[ticks, 0, 0, 0, 0, 0]],
    }), { start, ticks });
    const name = start === 'fountain' ? 'spray' : start;
    return PNG.sync.read(await page.screenshot({ path: join(dir, `${name}-${ticks}.png`) }));
  };
  const motion = async (name, region) => difference(await spray(name, 1), await spray(name, 36), region);
  const fountain = await motion('fountain', { x: 350, y: 252, w: 403, h: 235 });
  assert.ok(fountain > 2, `Static fountain: ${fountain}`);
  const trevi = await motion('trevi', { x: 451, y: 496, w: 365, h: 116 });
  const current = await motion('tevere', { x: 410, y: 295, w: 360, h: 66 });
  assert.ok(trevi > 1 && current > 1, `Static water: Trevi ${trevi}, Tiber ${current}`);
  const poolStart = await spray('trevi-pool', 1), poolLater = await spray('trevi-pool', 36);
  const pool = difference(poolStart, poolLater, { x: 365, y: 610, w: 545, h: 47 });
  const palace = difference(poolStart, poolLater, { x: 938, y: 158, w: 113, h: 124 });
  assert.ok(pool > 1 && palace < .03, `Missing pool movement or drifting facade: pool ${pool}, palace ${palace}`);
  const gust = await streetMotion(page, dir);
  const life = await streetLife(page, dir);
  await writeJson(join(dir, 'trevi-walk.json'), await play(page, treviItinerary()));
  await rideAvenue(page, dir, 'vespa');
  await rideAvenue(page, dir, 'sport');
  await streetGames(page, dir);
  await publicTransport(page, dir);
  const crossing = await crossDistricts(page);
  const obelisk = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'obelisk', inputs: [[530, 0, 1, 0, 0, 32]],
  }));
  assert.ok(obelisk.grounded && Math.abs(obelisk.z - (centre - 3.535)) < .07, `Obelisk: ${JSON.stringify(obelisk)}`);
  const wall = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'museums', inputs: [[1, 0, 0, Math.PI / 2, 0, 0], [60, 0, 1, 0, 0, 32]],
  }));
  assert.ok(wall.grounded && Math.abs(wall.z - (wing.axis - 2.675)) < .07, `Gallery window: ${JSON.stringify(wall)}`);
  const aisle = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'sacrament', inputs: [[1, 0, 1, 0, 0, 8], [360, 0, 1, 0, 0, 32]],
  }));
  assert.ok(aisle.grounded && aisle.area === 'basilica' && aisle.x > 36 && aisle.x < 36.6,
    `The old museum shortcut should stop at the Sacrament grille: ${JSON.stringify(aisle)}`);
  const descent = await page.evaluate(() => window.vatican.playReplay({
    version: 1, zone: 'vatican', start: 'narthex', inputs: [[1, 0, 0, Math.PI - 1.536, -.22, 0], [760, 0, 1, 0, 0, 0]],
  }));
  assert.ok(descent.grounded && Math.abs(descent.y + elevation) < .001 && descent.z > 38,
    `Could not return down the stairs: ${JSON.stringify(descent)}`);
  const landings = [];
  for (const start of ['belfry', 'landing']) {
    const yaw = views.find(v => v.id === start).yaw;
    const end = await page.evaluate(({ start, yaw }) => window.vatican.playReplay({
      version: 1, zone: 'vatican', start, inputs: [[1, 0, 0, Math.PI - yaw, 0, 0], [1, 0, 1, 0, 0, 8], [68, 0, 1, 0, 0, 32]],
    }), { start, yaw });
    assert.ok(end.grounded && Math.abs(end.y) < .001 && end.z >= 18.45 && end.z < 18.5,
      `Unguarded ${start} edge: ${JSON.stringify(end)}`);
    landings.push(end);
  }
  for (const start of ['stair-right', 'stair-left']) {
    const side = start === 'stair-right' ? 1 : -1;
    const escape = await page.evaluate(async ({ start, side }) => {
      const api = window.vatican;
      const approach = [[1, 0, 1, 0, 0, 8], [46, 0, 1, 0, 0, 0], [1, side, 1, 0, 0, 8],
        [60, side, 1, 0, 0, 0], [16, 0, 0, 0, 0, 0]];
      const play = inputs => api.playReplay({ version: 1, zone: 'vatican', start, inputs });
      const stopped = await play(approach);
      const away = await play([...approach, [44, 0, -1, 0, 0, 0]]);
      return { stopped, away };
    }, { start, side });
    assert.ok(escape.stopped.grounded && Math.abs(escape.stopped.x) < 43.55 &&
      escape.stopped.y > -1.4 && escape.away.grounded && Math.abs(escape.away.x) < 42,
      `Caught on the side rail at ${start}: ${JSON.stringify(escape)}`);
    landings.push(escape);
  }
  return { fountain, trevi, pool, palace, current, gust, life, crossing, obelisk, wall, aisle, descent, landings };
}

async function photographs(page, dir, resources) {
  await page.locator('#photo-open').click();
  const frame = page.locator('#photo-frame');
  await frame.locator('img').waitFor();
  const credit = page.locator('#photo-source');
  for (const name of ['Diliff', 'Jebulon', 'Wilfredo Rodríguez', 'Alvesgaspar', 'Tim Sackton', 'Burkhard Mücke']) {
    await frame.locator('img').waitFor();
    assert.equal(await credit.textContent(), name);
    assert.ok(await frame.locator('img').evaluate(image => image.complete && image.naturalWidth > 1000));
    await page.locator('#photo-next').click();
  }
  await page.locator('#photographs[data-panorama]').waitFor();
  assert.equal(await credit.textContent(), 'Andreas Mischok');
  const panorama = PNG.sync.read(await page.screenshot({ path: join(dir, 'square-night.png') }));
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(344, 353);
  await page.mouse.up();
  const turned = PNG.sync.read(await page.screenshot());
  assert.ok(difference(panorama, turned, { x: 520, y: 295, w: 240, h: 125 }) > 10, 'The panorama did not turn');
  for (const name of ['El fosilmaníaco', 'Danbu14', 'Myrabella', 'Livioandronico2013', 'Wilfredo Rodríguez',
    'Paolo Costa Baldi', 'Nhartmannphotos', 'Wilfredo Rodríguez', 'Dietmar Rabich']) {
    await page.locator('#photo-next').click();
    await frame.locator('img').waitFor();
    assert.equal(await credit.textContent(), name);
  }
  await page.keyboard.press('Escape');
  await page.locator('#menu[open]').waitFor();
  assert.deepEqual(filesIn(resources), [...districtAssets('vatican'), ...photos.map(file => basename(file))].sort());
}

async function rainWalk(page, menu, dir) {
  await menu.locator('#inside [value="coronari"]').click();
  await page.waitForURL(url => url.hash === '#coronari');
  const here = new URL(page.url());
  const toggle = menu.locator('#rain');
  async function view(name) {
    await still(page);
    assert.ok(await page.locator('#encounter').isHidden());
    return PNG.sync.read(await page.screenshot({ path: join(dir, `${name}.png`) }));
  }
  async function change(enabled) {
    await page.keyboard.press('Escape');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-pressed'), String(enabled));
    const expected = new URL(here);
    if (enabled) expected.searchParams.set('weather', 'rain');
    assert.equal(page.url(), expected.href);
    await menu.locator('#resume').click();
  }
  const day = await view('coronari-day');
  await change(true);
  const wet = await view('coronari-rain');
  await change(false);
  const dry = await view('coronari-dry');
  for (const y of [108, 546]) {
    const region = { x: 420, y, w: 440, h: 120 };
    const delta = difference(day, wet, region), drift = difference(day, dry, region);
    assert.ok(delta > 8 && drift < 2, `Rain or daylight restoration failed at y=${y}: ${delta} / ${drift}`);
  }
}

async function guide(browser, url, dir) {
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  try {
    const { page, errors, resources } = await open(context, url, false, false);
    await page.screenshot({ path: join(dir, 'arrival.png') });
    await page.getByRole('button', { name: /Guide/ }).click();
    const menu = page.locator('#menu[open]');
    await menu.waitFor();
    assert.deepEqual(await menu.locator('#stops button').allTextContents(),
      routeOrder.map(stop => `${stops.indexOf(stop) + 1}${stop.name}`));
    const mount = new URL('.', page.url()).href;
    for (const link of await menu.locator('.credit a').all()) {
      const href = await link.evaluate(a => a.href);
      assert.ok(href.startsWith(mount), `Credit page is not hosted under the title: ${await link.textContent()}`);
      const response = await page.request.get(href);
      assert.ok(response.ok(), `Missing credits: ${href}`);
      assert.match(response.headers()['content-type'] ?? '', /^text\/plain;\s*charset=utf-8$/i, href);
    }
    await page.screenshot({ path: join(dir, 'guide.png') });
    await photographs(page, dir, resources);
    await page.locator('#body-motion').click();
    await page.locator('#motion').click();
    assert.equal(await page.locator('#body-motion').isDisabled(), true);
    await page.locator('#sound').click();
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: /Sistine Chapel/ }).click();
    await page.locator('#location').filter({ hasText: 'Sistine Chapel' }).waitFor();
    await page.keyboard.press('KeyP');
    await page.locator('#photo-frame img[alt*="Sistine Chapel"]').waitFor();
    await page.locator('#photo-plus').click();
    assert.ok(await page.locator('#photo-frame img').evaluate(img => img.getBoundingClientRect().width > innerWidth));
    await page.keyboard.press('KeyP');
    await page.locator('#hud').waitFor();
    await page.keyboard.down('KeyZ');
    try {
      await page.locator('#directions').filter({ hasText: 'The Last Judgment / Michelangelo' }).waitFor({ timeout: 5000 });
      await page.screenshot({ path: join(dir, 'detail.png') });
    } finally { await page.keyboard.up('KeyZ'); }
    await page.keyboard.down('KeyS');
    try {
      await page.locator('#directions').filter({ hasText: 'Library signs' }).waitFor({ timeout: 5000 });
      await page.locator('#directions').filter({ hasText: 'antechamber' }).waitFor({ timeout: 5000 });
    } finally { await page.keyboard.up('KeyS'); }
    for (const [i, { name }] of stops.entries()) {
      await page.keyboard.press(`Digit${i + 1}`);
      await page.locator('#location').filter({ hasText: name }).waitFor();
    }
    await page.keyboard.press('Digit8');
    await page.keyboard.down('KeyS');
    try {
      await page.locator('#directions').filter({ hasText: 'back to the Sistine Chapel' }).waitFor({ timeout: 5000 });
    } finally { await page.keyboard.up('KeyS'); }
    await page.locator('#directions').filter({ hasText: 'beneath the Gallery of Maps' }).waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await menu.waitFor();
    await menu.locator('#level').filter({ hasText: 'Library Galleries' }).waitFor();
    assert.equal(await menu.locator('#stops [aria-current] kbd').textContent(), '8');
    await page.locator('#rome-tab').click();
    await page.locator('#zoom-map:enabled').waitFor();
    assert.ok([...resources].some(streetMap));
    assert.deepEqual(filesIn(resources), [...districtAssets('vatican'), ...photos.map(file => basename(file))].sort());
    await page.getByRole('button', { name: /Colosseum/ }).click();
    await page.locator('#locator').waitFor();
    await page.locator('#location').filter({ hasText: 'Colosseum' }).waitFor();
    assert.equal(new URL(page.url()).pathname, new URL('../rome/', url).pathname);
    assert.equal(new URL(page.url()).hash, '#colosseum');
    assert.deepEqual(filesIn(resources), artwork().map(file => basename(file)).sort());
    await page.keyboard.press('Escape');
    await menu.locator('#rome-stops [aria-current]').filter({ hasText: 'Colosseum' }).waitFor();
    await page.screenshot({ path: join(dir, 'rome-guide.png') });
    await page.locator('#zoom-map').click();
    await page.screenshot({ path: join(dir, 'rome-nearby.png') });
    await rainWalk(page, menu, dir);
    for (const [i, { name }] of city.stops.entries()) {
      await page.keyboard.press(`Shift+Digit${i + 1}`);
      await page.locator('#location').filter({ hasText: name }).waitFor();
    }
    await page.keyboard.press('Escape');
    await menu.waitFor();
    await menu.locator('#inside [value="castel-terrace"]').click();
    await menu.waitFor({ state: 'hidden' });
    await page.locator('#location').filter({ hasText: 'Terrazza dell’Angelo' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#castel-terrace');
    await page.keyboard.press('KeyR');
    await page.locator('#location').filter({ hasText: city.stops[0].name }).waitFor();
    await page.locator('#ride').waitFor();
    await page.screenshot({ path: join(dir, 'vespa.png') });
    await page.keyboard.press('KeyN');
    await page.locator('#camera[data-mode="first"]').filter({ hasText: 'Bodycam' }).waitFor();
    await page.locator('#attack').filter({ hasText: 'Punch' }).waitFor();
    await page.screenshot({ path: join(dir, 'zombie-bodycam.png') });
    await page.keyboard.press('KeyN');
    await page.locator('#encounter').waitFor({ state: 'hidden' });
    await page.locator('#camera[data-mode="first"]').filter({ hasText: 'First person' }).waitFor();
    await page.keyboard.press('Escape');
    await menu.locator('#sport').click();
    assert.equal(await menu.locator('#sport').getAttribute('aria-pressed'), 'true');
    await menu.locator('#resume').click();
    await page.locator('#ride').filter({ hasText: /Sport bike/ }).waitFor();
    await page.screenshot({ path: join(dir, 'sport.png') });
    await page.keyboard.press('KeyE');
    await page.locator('#speed').waitFor();
    await page.keyboard.press('Escape');
    await menu.waitFor();
    assert.ok(await menu.locator('#vespa').isDisabled(), 'Allowed a bike change while mounted');
    await menu.locator('#resume').click();
    await page.keyboard.press('KeyB');
    await page.locator('#hud[data-external] #camera[data-mode="chase"]').waitFor();
    await page.screenshot({ path: join(dir, 'ride-chase.png') });
    await page.locator('#camera').click();
    await page.locator('#hud[data-external] #camera[data-mode="overhead"]').waitFor();
    await page.screenshot({ path: join(dir, 'ride-overhead.png') });
    await page.keyboard.press('KeyB');
    await page.locator('#hud:not([data-external]) #camera[data-mode="first"]').waitFor();
    await page.keyboard.press('KeyJ');
    await menu.locator('#gps-destination').selectOption('avenue');
    await page.keyboard.press('KeyK');
    await page.locator('#gps-toggle').filter({ hasText: 'Take over' }).waitFor();
    await page.waitForFunction(() => parseInt(document.querySelector('#speed').textContent) >= 12);
    await page.screenshot({ path: join(dir, 'self-drive.png') });
    await page.keyboard.down('KeyW');
    try {
      await page.locator('#gps-toggle').filter({ hasText: 'Self-drive' }).waitFor();
      await page.waitForFunction(() => parseInt(document.querySelector('#speed').textContent) >= 60);
      await page.screenshot({ path: join(dir, 'cockpit.png') });
    } finally { await page.keyboard.up('KeyW'); }
    await page.keyboard.down('Space');
    try { await page.locator('#ride').filter({ hasText: 'Park' }).waitFor(); }
    finally { await page.keyboard.up('Space'); }
    await page.keyboard.press('KeyE');
    await page.locator('#speed').waitFor({ state: 'hidden' });
    await page.keyboard.press('KeyR');
    await page.locator('#ride').filter({ hasText: /Sport bike/ }).waitFor();
    await page.keyboard.press('Escape');
    await menu.locator('#vespa').click();
    await menu.locator('#resume').click();
    await page.locator('#ride').filter({ hasText: /Vespa/ }).waitFor();
    await page.keyboard.press('Digit1');
    await page.locator('#location').filter({ hasText: stops[0].name }).waitFor();
    assert.equal(new URL(page.url()).pathname, new URL(url).pathname);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function review(url, record, route) {
  const dir = join(root, 'vatican', runId());
  await mkdir(dir, { recursive: true });
  console.log(`Vatican evidence: ${dir}`);
  const browser = await launchReview({ headless: false });
  try {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const { page, files, bootMs, renderer, errors } = await open(context, url, true, false);
    const samples = await inspect(page, dir);
    const walk = await play(page, route);
    assert.deepEqual(errors, []);
    await context.close();
    await writeJson(join(dir, 'replay.json'), route.replay);
    await writeJson(join(dir, 'walk.json'), { url, files, bootMs, renderer, marks: route.marks, samples, ...walk });
    await guide(browser, new URL('../vatican/', url).href, dir);
    if (record) {
      const recording = await browser.newContext({ viewport, recordVideo: { dir, size: viewport } });
      const tour = await open(recording, url, true, false);
      assert.deepEqual(tour.files.sort(), files.sort());
      const video = tour.page.video();
      const movie = await play(tour.page, route);
      assert.deepEqual(movie.end, walk.end);
      assert.deepEqual(tour.errors, []);
      await recording.close();
      const path = join(dir, 'walk.webm');
      await rename(await video.path(), path);
      await writeJson(join(dir, 'video.json'), await probeVideo(path));
    }
    console.log(`PASS: ${walk.reached.length} continuous stops, guide, collisions, fountain. ${renderer}
Frames: median ${walk.median.toFixed(1)} ms, p95 ${walk.p95.toFixed(1)} ms, worst ${walk.worst.toFixed(1)} ms.`);
  } finally { await browser.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [url, ...flags] = process.argv.slice(2);
  assert.ok(url && flags.every(f => ['--record', '--rome', '--castle'].includes(f)) &&
    !(flags.includes('--rome') && flags.includes('--castle')),
    'Usage: npm run review:vatican -- <loopback-district-URL> [--rome | --castle] [--record]');
  const route = flags.includes('--castle') ? castleItinerary() : flags.includes('--rome') ? romeItinerary() : itinerary();
  await review(url, flags.includes('--record'), route);
}
