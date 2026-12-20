import assert from 'node:assert/strict';
import test from 'node:test';
import { grade } from '../../web/src/games/vatican/rome/grade.ts';
import { contour, court, drop, streetRadius } from '../../web/src/games/vatican/rome/trevi-plan.ts';
import { offset, trevi } from '../../web/src/games/vatican/rome/sites.ts';
import { mud, trailMap, trails, wetness } from '../../web/src/games/vatican/rome/country/plan.ts';

test('both bridleways stay clear of crops and meet the same muddy stretches as the horse', () => {
  const { cover, crop } = trailMap();
  const visited = new Set();
  for (const path of trails) for (const { x, z } of path) {
    assert.equal(cover(x, z) + crop(x, z), 0, 'Vegetation on the centre line');
    if (wetness(x, z) > .75) for (const patch of mud)
      if (Math.hypot(x - patch.x, z - patch.z) < Math.max(patch.rx, patch.rz)) visited.add(patch);
  }
  assert.equal(visited.size, mud.length);
  const ford = mud[0];
  assert.ok(cover(ford.x - 8, ford.z) > .9 && crop(ford.x + 13, ford.z) > .9);
});

test('the landing, curved Trevi stair and both side runs meet the same ten tread heights', () => {
  const field = { minX: -200, minZ: 2200, columns: 2, spacing: 240, heights: [5, 5, 5, 5], court };
  for (let step = 0; step <= court.steps; step++) {
    const r = streetRadius + (.5 - step) * court.tread;
    for (const [x, z] of [...contour(r).slice(1, -1), [0, court.straight + r], [court.half + r, 8]]) {
      const floor = grade(field, ...offset(trevi, x, z));
      assert.ok(Math.abs(floor - (5 - step * court.rise)) < 1e-7);
    }
  }
  assert.equal(grade(field, ...offset(trevi, 0, 21.5)), 5 - drop);
  assert.equal(grade(field, ...offset(trevi, 0, -2)), 5);
});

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
