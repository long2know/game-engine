import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ringside, views } from '../../web/src/games/boxing/camera.ts';
import { buttons, punchStick } from '../../web/src/games/boxing/match.ts';

test('a right-stick flick throws once until centered, even if it rolls through another punch', () => {
  const flick = punchStick();
  assert.equal(flick(.3, .1), 0);
  assert.equal(flick(.2, .85), buttons.jab);
  assert.equal(flick(.9, .05), 0);
  assert.equal(flick(.45, 0), 0);
  assert.equal(flick(1, 0), 0);
  for (const [x, y, action] of [[.94, .02, buttons.cross], [-.87, -.42, buttons.hook], [.11, -.92, buttons.uppercut]]) {
    assert.equal(flick(0, .05), 0);
    assert.equal(flick(x, y), action);
  }
});

test('both fighters stay above the controls through a corner cut and a full turn around the ring', () => {
  for (const view of views) for (const aspect of [390 / 844, 16 / 9, 844 / 390]) {
    const eye = new THREE.PerspectiveCamera(32, aspect, .15, 430);
    const camera = ringside(eye, false);
    let previous;
    for (let tick = 0; tick < 300; tick++) {
      const turn = tick * Math.PI / 145, spacing = 1.52 + 1.12 * Math.cos(turn * 2);
      const players = [-1, 1].map(side => ({ x: side * Math.cos(turn) * spacing, z: side * Math.sin(turn) * spacing }));
      const s = { tick, hz: 60, phase: 'live', players, impactTick: -1 };
      camera.frame(s, s, 1, view, 1 / 60, tick / 60, tick === 0);
      const right = camera.axes(1, 0), up = camera.axes(0, 1);
      const relative = (p, y) => new THREE.Vector3(p.x, y, p.z).project(eye);
      assert.ok(relative(right, 1).x > .05 && relative(up, 1).y > 0, `${view} reversed the movement controls`);
      if (previous) assert.ok(right.x * previous.x + right.z * previous.z > .98, 'Camera flipped through the back of the ring');
      for (const p of players) for (const y of [.73, 1.94]) {
        const point = relative(p, y);
        assert.ok(Math.abs(point.x) < .94 && Math.abs(point.y) < .74 && point.z < 1, `${view} lost a boxer at tick ${tick}`);
      }
      previous = right;
    }
  }
});
