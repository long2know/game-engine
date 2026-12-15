import assert from 'node:assert/strict';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import {
  bowl, bridgeDoor, bridgeLintel, bridgeLocal, crossing, fountain, frame, gardenPoses, quay,
} from '../../web/src/games/lock-nine/heritage-gardens.ts';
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

export async function crossBridgeGate(page) {
  const proof = await page.evaluate(async () => {
    const api = window.lockNine;
    const pass = async inputs => {
      const player = await api.playReplay({ version: 1, zone: api.scene.zone, start: 'bridge-gate', inputs });
      return { player, doors: api.doors(), area: api.heritage().area };
    };
    const closed = await pass([[1, 0, 1, 0, 0, 8], [60, 0, 1, 0, 0, 32]]);
    const opened = await pass([[1, 0, 0, 0, 0, 1], [50, 0, 0, 0, 0, 0], [62, 0, 1, 0, 0, 32]]);
    api.reset();
    return { closed, opened, reset: api.doors() };
  });
  const { closed, opened, reset } = proof;
  const along = ({ player }) => bridgeLocal(player.x, player.z)[0];
  const gate = closed.doors.find(d => d.id === bridgeDoor.id);
  assert.ok(closed.player.grounded && gate?.inReach && !gate.open && along(closed) < crossing.gate && along(closed) > crossing.gate - .38,
    `Jump crossed the closed gate or missed the prompt: ${JSON.stringify(closed)}`);
  assert.ok(opened.area === 'bridge' && opened.player.grounded && along(opened) > crossing.gate + 1.85 &&
    !opened.player.pumpOn && opened.doors.every(d => d.open === (d.id === bridgeDoor.id) && d.fraction === Number(d.open)),
    `Gate did not admit the player independently: ${JSON.stringify(opened)}`);
  assert.ok(reset.every(d => !d.open && !d.fraction), 'Restart retained an open gate');
  return proof;
}

export async function enterGardenWithKeys(page) {
  async function hold(key, until, timeout = 6500) {
    await page.keyboard.down(key);
    try { await page.waitForFunction(until, null, { timeout }); }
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
  const garden = await page.evaluate(() => window.testView);
  await hold('KeyD', () => window.testView.z > 20.52);
  await hold('KeyW', () => window.testView.x > 11.4);
  await hold('KeyD', () => window.testView.z > 24.73);
  await hold('KeyW', () => window.testView.x > 14);
  await hold('ArrowRight', () => window.testView.yaw > 2.4);
  await prompt.filter({ hasText: 'Open bridge gate' }).waitFor({ timeout: 2000 });
  await page.keyboard.press('KeyE');
  await prompt.filter({ hasText: 'Close bridge gate' }).waitFor({ timeout: 2000 });
  await hold('KeyW', () => document.querySelector('#station-label').textContent === 'STARFALL VALE', 14_000);
  const vale = await page.evaluate(() => window.testView);
  const [u, v] = bridgeLocal(vale.x, vale.z);
  assert.ok(u > crossing.length - .1 && Math.abs(v) < crossing.rail && Math.abs(vale.y - 2.19) < .03,
    `Keyboard walk missed the far landing: ${JSON.stringify(vale)}`);
  return { garden, vale };
}

export function gardenRoute(zone) {
  const gallery = gardenDoors[0], baths = gardenDoors[1];
  const start = heritagePoses.find(p => p.id === 'gallery-gate');
  const inputs = [], targets = [];
  const add = (ticks, forward = 0, yaw = 0, buttons = 0, tilt = 0) => {
    inputs.push([ticks, 0, forward, yaw / ticks, tilt / ticks, buttons]);
    tick += ticks;
  };
  let [x, , z] = start.eye, yaw = start.yaw, pitch = start.pitch, tick = 0, gateOpen = false;
  const face = (heading, angle = 0) => {
    const turn = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
    const travel = Math.max(Math.abs(turn), Math.abs(angle - pitch));
    if (travel > .001) add(Math.ceil(travel * 32), 0, turn, 0, angle - pitch);
    yaw = heading;
    pitch = angle;
  };
  const use = () => { add(1, 0, 0, 1); add(54); };
  function walk(name, toX, toZ, { area = 'garden', y = 0, sprint = false, tilt = 0 } = {}) {
    const dx = toX - x, dz = toZ - z;
    const duration = Math.hypot(dx, dz) * 60 / (sprint ? 4.05 : 2.45);
    const steps = Math.ceil(duration);
    face(Math.atan2(dx, -dz), tilt);
    add(steps, duration / steps, 0, sprint ? 32 : 0);
    add(18);
    targets.push({ name, tick, x: toX, y, z: toZ, area, gateOpen });
    x = toX; z = toZ;
  }
  use();
  walk('east threshold', gallery.at[0] + 1.4, gallery.at[2]);
  add(50);
  face(-Math.PI / 2);
  use();
  walk('fountain court', 6.4, 20.6);
  walk('past the fountain', 11.4, 20.6);
  const approach = gardenPoses.find(p => p.id === 'bridge-gate');
  const at = frame(crossing.x, crossing.z, crossing.angle);
  function cross(name, u, v, y, tilt) {
    const [x, , z] = at(u, y, v);
    walk(name, x, z, { area: u > crossing.length ? 'vale' : 'bridge', y, tilt });
  }
  function gate(inside) {
    face(approach.yaw - (inside ? Math.PI : 0), inside ? -.24 : approach.pitch);
    add(32);
    use();
    gateOpen = !gateOpen;
  }
  walk('Starfall approach', approach.eye[0], approach.eye[2], { tilt: .17 });
  gate(false);
  cross('gate clear', -8.5, 0, .99, .176);
  gate(true);
  cross('bridge crown', 0, 0, crossing.crown, .09);
  face(approach.yaw, -.13); add(56);
  cross('far landing', 11.84, 0, .54, -.106);
  cross('star court', 22, 0, .54, .23);
  cross('cascade path', 23.36, -3.45, .54, .12);
  face(crossing.angle + .82, .245); add(52);
  cross('beside the falls', 29, -4.32, .54, .12);
  face(crossing.angle, .34); add(52);
  cross('past the pool', 38.66, -4.22, .54, .11);
  cross('star dial', 40, 0, .54, .14);
  face(approach.yaw, .26); add(42);
  cross('garden arcade', 38.78, 5.25, .54, .16);
  cross('return path', 24, 5.25, .54, .158);
  cross('hall approach', 22, 0, .54, .067);
  cross('lantern hall', 26.55, 0, 1.02, .254);
  face(approach.yaw, .51); add(42);
  cross('through the hall', 40, 0, .54, .14);
  cross('towards the bridge', 20, 0, .54, .17);
  cross('return over the canal', 0, 0, crossing.crown, .12);
  cross('closed gate from the far side', -8.5, 0, .99, -.28);
  gate(true);
  walk('back through the gate', approach.eye[0], approach.eye[2], { tilt: -.165 });
  gate(false);
  walk('garden path', 11.42, 25);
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
  const bridge = await crossBridgeGate(page);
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
    const { state, area, doors } = result.marks[index];
    const gate = doors.find(d => d.id === bridgeDoor.id);
    requireThat(gate?.open === target.gateOpen && gate.fraction === Number(target.gateOpen),
      `Unexpected gate state at ${target.name}: ${JSON.stringify(doors)}`);
    requireThat(state.grounded && Math.abs(state.y - target.y) < .002 &&
      Math.hypot(state.x - target.x, state.z - target.z) < .18 && area === target.area,
      `Garden traversal failed at ${target.name}: ${JSON.stringify(state)} (${area})`);
  }
  requireThat(!result.end.pumpOn && !result.end.relayUses && result.doors.every(d => !d.open && d.fraction === 0),
    'Both doors and bridge gate must close independently after traversing the gardens, without operating the relay');
  await page.screenshot({ path: join(dir, 'baths-gate-return.png') });
  return { closed, exits, guard, landing, back, bridge, input, targets, ...result };
}

// The clear transom stays fixed above the pocket doors in all three states.
export function transomControl(cam) {
  return rectAround(cam.project([3.955, 2.95, galleryWindows[1].center - .32]), 7);
}

async function doorFrames(page, dir, phase, doorId, start, pose, prefix) {
  const shots = [], travel = [];
  for (const ticks of [0, 24, 48]) {
    travel.push(await page.evaluate(async ({ ticks, phase, doorId, start, pose }) => {
      const api = window.lockNine;
      await api.setDiagnostics({ phase });
      await api.playReplay({ version: 1, zone: api.scene.zone, start,
        inputs: ticks ? [[1, 0, 0, 0, 0, 1], [ticks - 1, 0, 0, 0, 0, 0]] : [[1, 0, 0, 0, 0, 0]] });
      api.setPose(pose);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return api.doors().find(door => door.id === doorId).fraction;
    }, { ticks, phase, doorId, start, pose }));
    shots.push(PNG.sync.read(await page.screenshot({ path: join(dir, `${prefix}-${ticks}.png`) })));
  }
  assert.deepEqual(travel, [0, .5, 1]);
  return { travel, shots };
}

export async function checkGardenLight({ info, page }, dir, phase) {
  const cam = camera({ ...info.scene, poses: heritagePoses }, galleryEntry.id);
  const floor = rectAround(cam.project([1.72, 0, 18.73]), 7);
  const leaf = rectAround(cam.project([3.9, 1.44, 19.03]), 7);
  const transom = transomControl(cam);
  const { travel, shots } = await doorFrames(page, dir, phase, gardenDoors[0].id, 'gallery-gate', galleryEntry.id, 'door-light');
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
  const bridge = await checkGateMotion(page, info.scene, dir, phase);
  return { travel, floor, leaf, transom, levels, water, stone, mirror, motion, impact, jets, bridge };
}

async function checkGateMotion(page, scene, dir, phase) {
  const cam = camera({ ...scene, poses: gardenPoses }, 'bridge-gate');
  const point = frame(crossing.x, crossing.z, crossing.angle);
  const grille = { x: 432, y: 270, w: 415, h: 337 };
  const sign = rectAround(cam.project(point(crossing.gate - bridgeLintel.depth / 2,
    bridgeDoor.at[1] + bridgeLintel.y, 0)), 22);
  const { travel, shots } = await doorFrames(page, dir, phase, bridgeDoor.id, 'bridge-gate', 'bridge-gate', 'bridge-gate');
  const [start, middle, end] = shots;
  const lift = [difference(start, middle, grille), difference(middle, end, grille)];
  requireThat(lift.every(delta => delta > 8) && difference(start, end, sign) < 1,
    `The moving bridge gate and fixed sign did not separate: ${lift}`);
  return { travel, grille, sign, lift };
}
