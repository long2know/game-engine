import assert from 'node:assert/strict';
import test from 'node:test';
import { createDebris, createStreetWind, sampleStreetWind } from '../../web/src/games/vatican/rome/wind.ts';

const flat = () => 0, open = () => false;
const calm = (x, z, time, wind) => { wind.x = wind.z = 0; };

test('the same gusts reach plants and debris regardless of render cadence or pauses', () => {
  function simulate(fps) {
    const bodies = [0, 16].map(x => createDebris('leaf', x, 0, 0, 1));
    const sim = createStreetWind(flat, open);
    for (let frame = 0; frame <= fps * 2; frame++) sim.update(frame / fps, bodies);
    const paused = structuredClone(bodies);
    sim.update(2, bodies);
    assert.deepEqual(bodies, paused);
    return bodies;
  }
  const [near, far] = simulate(30);
  assert.deepEqual(simulate(144), [near, far]);
  const speed = (x, time) => {
    const air = sampleStreetWind(x, 0, time, { x: 0, z: 0 });
    return Math.hypot(air.x, air.z);
  };
  assert.ok(speed(0, 1) > speed(0, 0) * 2 && speed(0, 1) > speed(16, 1) * 2);
  assert.ok(Math.hypot(near.x, near.z) > .2);
  assert.equal(Math.hypot(far.x - 16, far.z), 0);
});

test('scraps fall, resist a light breeze, tumble on re-lift and settle on the sloping pavement', () => {
  const grade = (x, z) => 1 + .03 * x + .015 * z;
  const bodies = ['leaf', 'paper', 'wrapper'].map(kind => createDebris(kind, 0, 1.6, 0, 0));
  let breeze = 0, frame = 0;
  const sim = createStreetWind(grade, open, (x, z, time, wind) => { wind.x = breeze; wind.z = 0; });
  function advance(seconds, speed) {
    breeze = speed;
    for (; frame <= seconds * 60; frame++) {
      sim.update(frame / 60, bodies);
      for (const b of bodies) assert.ok(b.y >= grade(b.x, b.z));
    }
  }
  advance(.2, 0);
  assert.ok(bodies.every(b => b.vy < 0 && b.y < 1.6));
  advance(2, 0);
  assert.ok(bodies.every(b => b.grounded && b.y === 1));
  advance(3, 1.9);
  const [, sheet, wrapper] = bodies;
  assert.ok(wrapper.x > .1 && sheet.x === 0, 'the heavier sheet should stay put');
  advance(3.2, 4);
  assert.ok(bodies.every(b => !b.grounded && b.vx > 0 && Math.abs(b.pitch) + Math.abs(b.roll) > .1));
  advance(6, 0);
  assert.ok(bodies.every(b => b.grounded && b.y === grade(b.x, b.z)));
  const resting = structuredClone(bodies);
  advance(7, .5);
  assert.deepEqual(bodies, resting);
});

test('a wall arrests only the blocked component and a drop leaves the body unsupported', () => {
  const height = (x, z) => z >= .4 ? 1 : 2;
  const sim = createStreetWind(height, x => x >= .13, calm);
  const sheet = createDebris('paper', 0, 2, 0, 1);
  sheet.vx = 1;
  sheet.vz = 1.4;
  let sliding = false, falling = false;
  for (let i = 0; i <= 180; i++) {
    sim.update(i / 60, [sheet]);
    assert.ok(sheet.x < .13 && sheet.y >= height(sheet.x, sheet.z));
    sliding ||= sheet.grounded && sheet.x > .1 && sheet.vx === 0 && sheet.vz > 0;
    falling ||= sheet.z >= .4 && sheet.y > 1 && sheet.vy < 0;
  }
  assert.ok(sliding && falling && sheet.grounded && sheet.y === 1);
});

test('walking stirs only nearby scraps at foot level, without a wake on visits or clock jumps', () => {
  function walk(fps, y) {
    const sim = createStreetWind(flat, open, calm);
    const bodies = [.3, 2].map(z => createDebris('leaf', 0, 0, z, 1));
    for (let i = 0; i <= 3 * fps; i++) sim.update(i / fps, bodies, { x: i / fps * 2.45 - 1.5, y, z: 0 });
    assert.equal(bodies[1].z, 2);
    return bodies[0];
  }
  const slow = walk(30, 0), fast = walk(144, 0);
  assert.ok(slow.z > .5 && Math.hypot(slow.x - fast.x, slow.z - fast.z) < 1e-8);
  assert.equal(walk(60, 2).z, .3);

  const roadside = createDebris('paper', 0, 0, .35, 1);
  const pass = createStreetWind(flat, open, calm);
  for (let tick = 0; tick <= 90; tick++) pass.update(tick / 60, [roadside], { x: -.9 + tick * .3, z: 0 });
  assert.ok(roadside.z > .5 && roadside.grounded, 'a passing scooter should stir loose paper');

  const sim = createStreetWind(flat, open, calm);
  const leaf = createDebris('leaf', 0, 0, .3, 1);
  sim.update(0, [leaf], { x: 40, z: 0 });
  sim.update(1 / 60, [leaf], { x: 0, z: 0 });
  assert.equal(leaf.z, .3);
  leaf.vy = 2;
  sim.update(3600, [leaf]);
  assert.ok(leaf.y > 0 && leaf.vy > 0, 'a long time gap should only run a bounded catch-up');
});
