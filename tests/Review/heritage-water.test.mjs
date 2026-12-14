import assert from 'node:assert/strict';
import test from 'node:test';
import { createFootfalls } from '../../web/src/body-motion.ts';
import { pool } from '../../web/src/games/lock-nine/heritage-layout.ts';
import { createBathWakes } from '../../web/src/games/lock-nine/heritage-water-wakes.ts';
import { createWetSoles } from '../../web/src/games/lock-nine/heritage-wetness.ts';

const z = pool.near + 4;

test('crossing the surface launches a local wave that travels, decays and stops', () => {
  const wakes = createBathWakes(pool);
  function peak(time) {
    wakes.sample(time, true);
    let amplitude = 0, radius = 0;
    for (let i = 0; i <= 75; i++) {
      const height = wakes.height(i * .05, z);
      if (Math.abs(height) > Math.abs(amplitude)) { amplitude = height; radius = i * .05; }
    }
    return { amplitude, radius };
  }
  wakes.track(0, 0, 0, z, null);
  wakes.track(.1, 0, pool.water - .08, z, null);
  const early = peak(.2);
  assert.ok(early.amplitude > .01);
  assert.equal(wakes.height(2, z), 0);
  const late = peak(.9);
  assert.ok(late.radius > early.radius + .7 && late.amplitude > 0 && late.amplitude < early.amplitude);
  assert.equal(wakes.height(0, z), 0);
  wakes.track(2.6, 0, pool.floor, z, null);
  assert.equal(peak(2.6).amplitude, 0);

  wakes.track(2.7, 0, 0, z, null);
  const exit = peak(2.85);
  assert.ok(exit.amplitude < 0);
  wakes.track(2.7, 0, 0, z, null);
  assert.deepEqual(peak(2.85), exit);
  wakes.sample(2.85, false);
  assert.equal(wakes.height(exit.radius, z), 0);
  wakes.reset();
  assert.equal(peak(2.85).amplitude, 0);
});

test('only grounded wading leaves a trail, independent of render cadence', () => {
  function walk(fps, y, grounded) {
    const wakes = createBathWakes(pool), footsteps = createFootfalls();
    for (let i = 0; i <= 2 * fps; i++) {
      const time = Math.floor(i * 60 / fps) / 60;
      const step = footsteps.track(time, 0, z + time * 2.45, Math.PI, grounded, false, false);
      wakes.track(time, 0, y, z + time * 2.45, step);
    }
    wakes.sample(2, true);
    return Array.from({ length: 120 }, (_, i) => wakes.height(.25, z + i * .05));
  }
  const slow = walk(30, pool.floor, true), fast = walk(144, pool.floor, true);
  assert.ok(Math.max(...slow) > .005 && Math.min(...slow) < -.003);
  assert.ok(slow.every((h, i) => Math.abs(h - fast[i]) < 1e-8));
  assert.ok(walk(60, pool.floor, false).every(h => h === 0));
  assert.ok(walk(60, 0, true).every(h => h === 0));
});

test('water is carried out onto dry stone, then fades with simulation time or reset', () => {
  const soles = createWetSoles();
  const { hPrintCount, hPrints } = soles.uniforms;
  const step = time => ({ time, x: 1, z: 28 - time, side: time % 2 ? 1 : -1 });
  soles.update(1, step(1), 0, false, true, false);
  soles.update(2, step(2), 0, true, false, false);
  assert.equal(hPrintCount.value, 0, 'neither dry shoes nor a submerged floor should receive a mark');
  soles.update(3, step(3), 0, false, true, false);
  soles.update(4, step(4), 0, false, true, false);
  assert.equal(hPrintCount.value, 2);
  const first = hPrints.value[0].w;
  assert.ok(first > Math.abs(hPrints.value[1].w) && hPrints.value[1].w < 0);
  soles.update(4, null, 0, false, true, false);
  assert.equal(hPrints.value[0].w, first, 'pausing should not dry the marks');
  soles.update(14, null, 0, false, true, false);
  assert.ok(hPrints.value[0].w < first && hPrints.value[0].w > 0);
  soles.update(23, step(23), 0, false, true, false);
  assert.equal(hPrintCount.value, 0);
  soles.update(24, step(24), 0, true, true, false);
  soles.reset();
  soles.update(25, step(25), 0, false, true, false);
  assert.equal(hPrintCount.value, 0, 'restart should also dry the soles');
});
