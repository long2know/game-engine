import assert from 'node:assert/strict';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { bowl, fountain, gardenPoses, quay } from '../../web/src/games/lock-nine/heritage-gardens.ts';
import { galleryEntry, galleryWindows, gardenDoors, heritagePoses } from '../../web/src/games/lock-nine/heritage-layout.ts';
import { capture } from './browser.mjs';
import { camera, difference, mean, rectAround, rgb } from './geometry.mjs';
import { requireThat } from './packet.mjs';

export async function crossGardenDoor(page, index) {
  const door = gardenDoors[index];
  const start = door.axis === 'x' ? 'gallery-gate' : 'baths-gate';
  const run = {
    version: 1, zone: 'lock-nine', start,
    inputs: [[32, 0, 1, 0, 0, 32], [1, 0, 0, 0, 0, 1], [53, 0, 0, 0, 0, 0], [38, 0, 1, 0, 0, 0]],
  };
  const proof = await page.evaluate(async run => {
    const api = window.lockNine;
    const end = await api.playReplay(run);
    return { end, area: api.heritage().area, doors: api.doors() };
  }, run);
  const along = door.axis === 'x' ? proof.end.x - door.at[0] : proof.end.z - door.at[2];
  assert.equal(proof.doors[index].id, door.id);
  assert.ok(proof.doors.every((d, i) => d.open === (i === index) && d.fraction === Number(i === index)));
  assert.ok(proof.area === 'garden' && proof.end.grounded && along > 1 && along < 1.4 &&
    !proof.end.pumpOn && proof.end.relayUses === 0, `Could not pass ${door.id}: ${JSON.stringify(proof)}`);
  await page.keyboard.press('KeyR');
  const reset = await page.evaluate(() => window.lockNine.doors());
  assert.ok(reset.every(d => !d.open && d.fraction === 0), 'Restart retained an open garden door');
  return { ...proof, run };
}

export async function enterGardenWithKeys(page) {
  async function hold(key, until) {
    await page.keyboard.down(key);
    try { await page.waitForFunction(until, null, { timeout: 6500 }); }
    finally { await page.keyboard.up(key); }
  }
  await page.keyboard.press('KeyR');
  await hold('KeyW', () => window.testView.z > 18.43);
  await hold('ArrowLeft', () => window.testView.yaw < 1.61);
  await hold('KeyW', () => window.testView.x > 2.32);
  const prompt = page.locator('#action');
  assert.match(await prompt.textContent(), /Open garden doors/);
  await page.keyboard.press('KeyE');
  await prompt.filter({ hasText: 'Close garden doors' }).waitFor({ timeout: 2000 });
  await hold('KeyW', () => window.testView.x > 4.86);
  assert.equal(await page.locator('#station-label').textContent(), 'CANAL GARDENS');
  return page.evaluate(() => window.testView);
}

export function gardenRoute(zone) {
  const gallery = gardenDoors[0], baths = gardenDoors[1];
  const start = heritagePoses.find(p => p.id === 'gallery-gate');
  const inputs = [], targets = [];
  const add = (ticks, forward = 0, yaw = 0, buttons = 0) => {
    inputs.push([ticks, 0, forward, yaw / ticks, 0, buttons]);
    tick += ticks;
  };
  let [x, , z] = start.eye, yaw = start.yaw, tick = 0;
  const face = heading => {
    const turn = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
    if (Math.abs(turn) > .001) add(Math.ceil(Math.abs(turn) * 28), 0, turn);
    yaw = heading;
  };
  const use = () => { add(1, 0, 0, 1); add(54); };
  function walk(name, toX, toZ, { area = 'garden', y = 0, sprint = false } = {}) {
    const dx = toX - x, dz = toZ - z;
    const duration = Math.hypot(dx, dz) * 60 / (sprint ? 4.05 : 2.45);
    const steps = Math.ceil(duration);
    face(Math.atan2(dx, -dz));
    add(steps, duration / steps, 0, sprint ? 32 : 0);
    add(12);
    targets.push({ name, tick, x: toX, y, z: toZ, area });
    x = toX; z = toZ;
  }
  use();
  walk('east threshold', gallery.at[0] + 1.4, gallery.at[2]);
  add(50);
  face(-Math.PI / 2);
  use();
  walk('fountain court', 6.5, 24.96);
  walk('garden bend', 8.42, 24.96);
  walk('long terrace', 8.42, 34.9, { sprint: true });
  walk('towpath approach', 8.42, 40.85, { sprint: true });
  walk('canal rail', 17.08, 40.85, { y: quay.lip });
  face(.61);
  add(71);
  walk('return from the water', 8.42, 40.85);
  walk('south terrace', 8.42, 46.43, { sprint: true });
  walk('south threshold', baths.at[0], baths.at[2] + 1.03, { sprint: true });
  face(0);
  use();
  walk('inside the baths', baths.at[0], baths.at[2] - 1.1, { area: 'baths' });
  face(Math.PI);
  use();
  return { input: { version: 1, zone, start: start.id, inputs }, targets };
}

export async function checkOutdoorLoop(game, dir) {
  const { page } = game;
  const closed = await page.evaluate(async () => {
    const api = window.lockNine;
    const player = await api.playReplay({ version: 1, zone: api.scene.zone, start: 'gallery-gate',
      inputs: [[75, 0, 1, 0, 0, 32]] });
    return { player, door: api.doors()[0] };
  });
  const gallery = gardenDoors[0];
  requireThat(closed.player.x < gallery.at[0] && closed.player.x > gallery.at[0] - .41 &&
    closed.door.inReach && !closed.door.open, 'The closed gallery door did not stop the player within reach');
  await page.screenshot({ path: join(dir, 'gallery-gate-closed.png') });
  const exits = [await crossGardenDoor(page, 0), await crossGardenDoor(page, 1)];
  const rail = gardenPoses.find(p => p.id === 'garden-quay');
  const guard = await page.evaluate(input => window.lockNine.playReplay(input), {
    version: 1, zone: game.info.scene.zone, start: rail.id,
    inputs: [[1, 0, 1, Math.PI / 2 - rail.yaw, 0, 8], [78, 0, 1, 0, 0, 32]],
  });
  requireThat(guard.grounded && guard.x > rail.eye[0] + .6 && guard.x < 18.05 && Math.abs(guard.y - quay.lip) < .001,
    `The quay rail did not contain a running jump: ${JSON.stringify(guard)}`);
  await page.screenshot({ path: join(dir, 'garden-rail.png') });
  const court = gardenPoses.find(p => p.id === 'garden-fountain');
  const face = Math.atan2(fountain[0] - court.eye[0], court.eye[2] - fountain[2]);
  const jump = [[1, 0, 0, face - court.yaw, -.72, 0], [41, 0, 1, 0, 0, 0],
    [1, 0, 1, 0, 0, 8], [33, 0, 1, 0, 0, 0], [26, 0, 0, 0, 0, 0]];
  const visit = inputs => page.evaluate(input => window.lockNine.playReplay(input),
    { version: 1, zone: game.info.scene.zone, start: court.id, inputs });
  const landing = await visit(jump);
  requireThat(landing.grounded && landing.y < bowl.water && Math.abs(landing.y - bowl.floor) < .001,
    `Jump did not land on the submerged fountain floor: ${JSON.stringify(landing)}`);
  await page.screenshot({ path: join(dir, 'garden-fountain-bed.png') });
  const back = await visit([...jump, [44, 0, -1, 0, 0, 0], [25, 0, 0, 0, 0, 0]]);
  requireThat(back.grounded && Math.abs(back.y) < .001 && back.x < fountain[0] - bowl.outer,
    `Could not leave the fountain: ${JSON.stringify(back)}`);
  const { input, targets } = gardenRoute(game.info.scene.zone);
  const result = await page.evaluate(async ({ input, targets }) => {
    const api = window.lockNine, marks = [], times = [];
    let running = true;
    const observe = time => {
      if (!running) return;
      times.push(time);
      const state = api.snapshot();
      if (marks.length < targets.length && state.tick >= targets[marks.length].tick - 8)
        marks.push({ state, doors: api.doors(), area: api.heritage().area });
      requestAnimationFrame(observe);
    };
    requestAnimationFrame(observe);
    const end = await api.playReplay(input);
    running = false;
    return { end, marks, doors: api.doors(), times };
  }, { input, targets });
  assert.equal(result.marks.length, targets.length);
  for (const [index, target] of targets.entries()) {
    const { state, area } = result.marks[index];
    requireThat(state.grounded && Math.abs(state.y - target.y) < .002 &&
      Math.hypot(state.x - target.x, state.z - target.z) < .18 && area === target.area,
      `Garden traversal failed at ${target.name}: ${JSON.stringify(state)} (${area})`);
  }
  requireThat(!result.end.pumpOn && !result.end.relayUses && result.doors.every(d => !d.open && d.fraction === 0),
    'Both doors must close independently after traversing the gardens, without operating the relay');
  await page.screenshot({ path: join(dir, 'baths-gate-return.png') });
  return { closed, exits, guard, landing, back, input, targets, ...result };
}

// The clear transom stays fixed above the pocket doors in all three states.
export function transomControl(cam) {
  return rectAround(cam.project([3.955, 2.95, galleryWindows[1].center - .32]), 7);
}

export async function checkGardenLight({ info, page }, dir, phase) {
  const cam = camera({ ...info.scene, poses: heritagePoses }, galleryEntry.id);
  const floor = rectAround(cam.project([1.72, 0, 18.73]), 7);
  const leaf = rectAround(cam.project([3.9, 1.44, 19.03]), 7);
  const transom = transomControl(cam);
  const shots = [], travel = [];
  for (const ticks of [0, 24, 48]) {
    travel.push(await page.evaluate(async ({ ticks, phase }) => {
      const api = window.lockNine;
      await api.setDiagnostics({ phase });
      await api.playReplay({ version: 1, zone: api.scene.zone, start: 'gallery-gate',
        inputs: ticks ? [[1, 0, 0, 0, 0, 1], [ticks - 1, 0, 0, 0, 0, 0]] : [[1, 0, 0, 0, 0, 0]] });
      api.setPose('gallery-entry');
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return api.doors()[0].fraction;
    }, { ticks, phase }));
    shots.push(PNG.sync.read(await page.screenshot({ path: join(dir, `door-light-${ticks}.png`) })));
  }
  assert.deepEqual(travel, [0, .5, 1]);
  const levels = shots.map(image => mean(rgb(image, floor)));
  const [closed, half, open] = shots;
  requireThat(levels[2] - levels[0] > 10 && difference(closed, open, transom) < 1 &&
    difference(closed, half, leaf) > 5 && difference(half, open, leaf) > 5,
    `Door leaves or transmitted sunlight did not move independently of the transom: ${levels}`);

  const water = { x: 920, y: 469, w: 260, h: 85 }, stone = { x: 480, y: 130, w: 196, h: 72 };
  const take = async (name, reflect, phase) =>
    (await capture(page, dir, `canal-${name}.png`, 'garden-quay', { phase, reflect })).image;
  const on = await take('reflection', true, phase), off = await take('fallback', false, phase);
  const later = await take('flow', true, phase + .43);
  const mirror = difference(on, off, water), motion = difference(on, later, water);
  requireThat(mirror > 4 && motion > 3 && difference(on, off, stone) < 1 && difference(on, later, stone) < 1,
    `Canal reflection or motion failed the fixed bridge control: ${mirror}/${motion}`);
  const spring = await capture(page, dir, 'spray.png', 'garden-fountain', { phase });
  const flow = await capture(page, dir, 'spray-later.png', 'garden-fountain', { phase: phase + .38 });
  const impact = { x: 455, y: 465, w: 340, h: 60 };
  const jets = difference(spring.image, flow.image, impact);
  requireThat(jets > 2, `The falling water did not disturb the fountain: ${jets}`);
  return { travel, floor, leaf, transom, levels, water, stone, mirror, motion, impact, jets };
}
