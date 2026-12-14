import assert from 'node:assert/strict';
import test from 'node:test';
import { createBodyMotion } from '../../web/src/body-motion.ts';
import { validateReplay } from '../../scripts/review/play.mjs';

function simulate(motion, gait, speed) {
  return Array.from({ length: 60 }, () => motion.update(1 / 60, speed, gait));
}

test('a grounded run has a lower and stronger stride without adding movement at rest', () => {
  const walk = simulate(createBodyMotion(), 'walk', 2.45);
  const run = simulate(createBodyMotion(), 'run', 4.05);
  assert.ok(Math.max(...run.map(p => Math.abs(p.roll))) > Math.max(...walk.map(p => Math.abs(p.roll))));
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
