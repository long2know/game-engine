import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { timeline } from '../../web/src/games/sideline/timeline.ts';
import { goalNet } from '../../web/src/games/soccer/net.ts';

function panel(geometry) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const points = geometry.getAttribute('position'), rest = points.array.slice();
  const movable = Array.from({ length: points.count }, (_, i) => points.getY(i) > .03);
  const net = goalNet(mesh, movable);
  function draw({ before, after, alpha }, seconds) {
    const ball = new THREE.Vector3(after.ballX, after.ballY, after.ballZ);
    net(before, after, alpha, seconds, ball);
    return ball;
  }
  return { points, rest, draw };
}

test('a goal stretches the struck end, releases the ball and repeats on the held replay frame', () => {
  for (const end of [-1, 1]) {
    const line = end > 0 ? 105 : 0, back = line + 2 * end;
    const { points, rest, draw } = panel(mergeGeometries([-2, 107].map(x =>
      new THREE.PlaneGeometry(7.4, 2.4, 30, 10).rotateY(Math.PI / 2).translate(x, 1.2, 0))));
    const live = { phase: 'live', hz: 60, tick: 9, ballX: line - .2 * end, ballY: 1, ballZ: 2 };
    const goal = Object.freeze({ ...live, phase: 'goal', tick: 10, phaseTick: 0, homePossession: end > 0,
      ballX: line + .23 * end });
    const kickoff = { ...live, phase: 'ready', tick: 0, ballX: 52.5, ballY: .11, ballZ: 0 };
    const time = timeline(kickoff, 8);
    const step = s => ({ ...s, tick: s.tick + 1, phaseTick: s.phaseTick + 1 });
    draw(time.advance(1 / 60, () => live), 1);
    draw(time.advance(1 / 60, () => goal), 1.02);
    const caught = draw(time.advance(.15, step), 1.17);
    assert.ok((caught.x - back) * end > .4, 'the ball must press into the net');
    assert.notDeepEqual(points.array, rest);
    for (let i = 0; i < points.count; i++) {
      if (rest[i * 3] !== back || points.getY(i) < .03 || points.getZ(i) < -2) {
        assert.equal(points.getX(i), rest[i * 3], 'the opposite goal, tethers and distant mesh must stay still');
      }
    }
    const settled = draw(time.advance(1.2, step), 2.37);
    assert.ok((settled.x - line) * end > 0 && (settled.x - back) * end < 0 && settled.y === .11);
    assert.deepEqual(points.array, rest);

    time.toggleReplay();
    const replay = dt => time.advance(dt, () => assert.fail('replay advanced live play'));
    draw(replay(0), 3);
    draw(replay(.03), 3.03);
    const held = replay(.15 / .65);
    assert.equal(held.after, goal);
    assert.ok(draw(held, 3.03 + .15 / .65).distanceTo(caught) < .001);
    time.reset(kickoff);
    assert.deepEqual(draw(time.advance(0, step), 4).toArray(), [52.5, .11, 0]);
    assert.deepEqual(points.array, rest, 'an interrupted replay left the net stretched');
  }
});

test('an angled shot catches the side panel even when rendering skipped the line-crossing tick', () => {
  const { points, rest, draw } = panel(new THREE.PlaneGeometry(2, 2.4, 8, 10).translate(106, 1.2, 3.72));
  const live = { phase: 'live', hz: 60, tick: 9, ballX: 104.92, ballY: 1.2, ballZ: 3 };
  const goal = { ...live, phase: 'goal', tick: 17, phaseTick: 7, homePossession: true, ballX: 105.2, ballZ: 3.22 };
  draw({ before: live, after: live, alpha: 0 }, 1);
  const held = { before: goal, after: goal, alpha: 0 };
  assert.ok(draw(held, 1.14).z > 3.8);
  assert.equal(draw(held, 0).z, goal.ballZ, 'reduced motion added a decorative follow-through');
  assert.deepEqual(points.array, rest);
});
