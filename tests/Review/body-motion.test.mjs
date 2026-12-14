import assert from 'node:assert/strict';
import test from 'node:test';
import { createBodyMotion, createFootfalls } from '../../web/src/body-motion.ts';
import { validateReplay } from '../../scripts/review/play.mjs';

function simulate(motion, gait, speed) {
  return Array.from({ length: 60 }, () => motion.update(1 / 60, speed, gait));
}

test('a grounded run has a lower and stronger stride without adding movement at rest', () => {
  const walk = simulate(createBodyMotion(), 'walk', 2.45);
  const run = simulate(createBodyMotion(), 'run', 4.05);
  const peakTilt = gait => Math.max(...gait.map(p => Math.abs(p.roll)));
  assert.ok(peakTilt(walk) > .008 && peakTilt(run) > .017, 'both gaits should produce readable view motion');
  assert.ok(peakTilt(run) > peakTilt(walk) * 1.65, 'the run is not just a faster walk');
  assert.ok(run.at(-1).rise < walk.at(-1).rise);
  const motion = createBodyMotion();
  for (const pose of simulate(motion, 'run', 0)) assert.equal(Math.hypot(pose.rise, pose.sway, pose.roll), 0);
  simulate(motion, 'run', 4.05);
  assert.deepEqual(motion.update(1 / 60, 4.05, 'off'), { rise: 0, sway: 0, roll: 0 });
  assert.deepEqual(motion.update(1 / 60, 2.45, 'walk'), walk[0]);
});

test('the frozen replay validator carries sprint without permitting unknown button bits', () => {
  const replay = { version: 1, zone: 'lock-nine', start: 'entrance', inputs: [[480, 0, 1, 0, 0, 32], [1, 0, 0, 0, 0, 1]] };
  assert.equal(validateReplay(replay).count, 481);
  replay.inputs[0][5] = 64;
  assert.throws(() => validateReplay(replay), /Invalid tick input run/);
});

test('footfalls follow actual displacement, not input, camera sway or time spent airborne', () => {
  const feet = createFootfalls();
  const move = (time, z, grounded = true) => feet.track(time, 0, z, 0, grounded, false, true);
  assert.equal(move(0, 0), null);
  assert.equal(move(.2, 0), null);
  assert.equal(move(.4, -.8), null);
  const step = move(.6, -1.6);
  assert.ok(step && step.time < .6 && step.z > -1.6 && step.z < -.8);
  assert.equal(move(.6, -1.6), null);
  assert.equal(move(.8, -2.4, false), null);
  assert.equal(move(1, -3.2, false), null);
  const landing = move(1.2, -4);
  assert.ok(landing && landing.side === -step.side && landing.z === -4);
  assert.equal(move(0, 0), null);
});
