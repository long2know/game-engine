import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { sampleFooting, sampleStride } from '../../web/src/engine/footing.ts';
import { solveTwoLink } from '../../web/src/engine/locomotion.ts';

test('feet stay planted over their own stance intervals, including offsets before cycle zero', () => {
  const step = { phase: 0, swing: 0, travel: 0 };
  const stride = 1.74, duty = .61;
  for (const strike of [-.25, 0, .25, .5]) {
    for (const phase of [0, .17, .5, duty]) {
      const distance = stride * (strike + phase);
      sampleStride(distance / stride - strike, duty, step);
      assert.ok(Math.abs(distance - stride * step.travel - stride * (strike + duty / 2)) < 1e-10);
      assert.ok(step.swing < 1e-10);
    }
  }
  const at = cycle => sampleStride(cycle, duty, step).travel;
  assert.equal(at(-.25), at(.75));
  assert.ok(step.swing > 0 && step.swing < 1);
  for (const t of [0, duty]) {
    const h = 1e-6;
    assert.ok(Math.abs((at(t + h) - at(t - h)) / (2 * h) - 1) < 1e-4);
  }
  for (const invalid of [0, 1, NaN]) assert.throws(() => sampleStride(0, invalid, step), RangeError);
});

test('a footprint straddling a riser stays level and a missing surface clears the previous tilt', () => {
  const root = new Matrix4().makeTranslation(3, 2, 1), tilt = new Quaternion(), flat = tilt.clone();
  const height = sampleFooting(root, 0, 0, x => x < 3 ? 2 : 2.08, tilt);
  assert.ok(Math.abs(height - .08) < 1e-6 && tilt.angleTo(flat) < 1e-6);
  sampleFooting(root, 0, 0, x => 2 + .12 * (x - 3), tilt);
  assert.ok(tilt.angleTo(flat) > .1);
  assert.equal(sampleFooting(root, 0, 0, x => x < 3 ? NaN : 2.08, tilt), 0);
  assert.equal(tilt.angleTo(flat), 0);
});

function checkLengths(root, joint, end, upper, lower) {
  assert.ok(Math.abs(root.distanceTo(joint) - upper) < 1e-10, 'upper link');
  assert.ok(Math.abs(joint.distanceTo(end) - lower) < 1e-10, 'lower link');
}

test('the joint bends toward the projected pole direction, independent of the root position', () => {
  const root = new Vector3(2, 1, -4), target = new Vector3(2, .6, -4);
  const joint = new Vector3(), end = new Vector3();
  for (const side of [-1, 1]) {
    const pole = new Vector3(3 * side, -6, 4 * side);
    assert.equal(solveTwoLink(root, target, pole, .5, .3, joint, end), true);
    assert.deepEqual(end, target);
    assert.ok(joint.distanceTo(new Vector3(2 + .18 * side, .6, -4 + .24 * side)) < 1e-10);
    checkLengths(root, joint, end, .5, .3);
    assert.deepEqual(pole, new Vector3(3 * side, -6, 4 * side));
  }
});

test('in-place solves clamp both limits along the target ray and include the boundaries', () => {
  const root = new Vector3(1, 2, 3), joint = new Vector3(), pole = new Vector3(1, 0, 0);
  for (const [upper, lower] of [[.25, .75], [.75, .25]]) {
    for (const [distance, reach] of [[.125, .5], [.5, .5], [1, 1], [2, 1]]) {
      const goal = new Vector3(1, 2, 3 - distance);
      assert.equal(solveTwoLink(root, goal, pole, upper, lower, joint, goal), distance === reach);
      assert.deepEqual(goal, new Vector3(1, 2, 3 - reach));
      checkLengths(root, joint, goal, upper, lower);
    }
  }
});

test('a coincident goal folds along the pole and is reachable only for equal links', () => {
  const root = new Vector3(2, -1, 3), pole = new Vector3(0, 4, 0);
  const joint = new Vector3(), end = new Vector3();
  for (const [upper, lower] of [[.5, .5], [.25, .75], [.75, .25]]) {
    assert.equal(solveTwoLink(root, root, pole, upper, lower, joint, end), upper === lower);
    assert.deepEqual(joint, new Vector3(2, -1 + upper, 3));
    assert.deepEqual(end, new Vector3(2, -1 + upper - lower, 3));
    checkLengths(root, joint, end, upper, lower);
  }
});

test('collinear and zero poles give a finite, repeatable bend without prior pose state', () => {
  const root = new Vector3(), diagonal = new Vector3(.2, .3, -.4);
  for (const target of [diagonal, new Vector3(0, .5, 0), root]) {
    for (const pole of [new Vector3(), target.clone().multiplyScalar(-3)]) {
      const goal = target.clone(), joint = new Vector3(), other = new Vector3(1, 2, 3);
      assert.equal(solveTwoLink(root, goal, pole, .5, .5, joint, goal), true);
      assert.deepEqual(goal, target);
      checkLengths(root, joint, goal, .5, .5);
      solveTwoLink(root, target, pole, .5, .5, other, new Vector3());
      assert.deepEqual(other, joint);
    }
  }
});
