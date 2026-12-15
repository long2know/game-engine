import assert from 'node:assert/strict';
import test from 'node:test';
import { grade } from '../../web/src/games/vatican/rome/grade.ts';

test('localized settlement follows the same triangles as the hill, with no lip on the adjacent tile', () => {
  const terrain = {
    minX: -4, minZ: 2, spacing: 4, columns: 2, heights: [1, 2, 3, 5],
    detail: { tiles: 2, steps: 2, offsets: { 1: [-40], 3: [30] } },
  };
  const base = { ...terrain, detail: undefined };
  const displacement = (x, z) => Math.round((grade(terrain, x, z) - grade(base, x, z)) * 1000);
  assert.equal(displacement(-1, 3), -40);
  assert.equal(displacement(-1.75, 2.25), 0);
  assert.equal(displacement(-1.25, 2.75), -20);
  assert.equal(displacement(-1, 4), 0);
  assert.equal(displacement(-1, 4.5), 15);
  assert.equal(displacement(-1, 5), 30);
  assert.equal(displacement(-3, 5), 0);
  assert.equal(displacement(0, 6), 0);
});
