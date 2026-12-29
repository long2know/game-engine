import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { basketNet } from '../../web/src/games/basketball/net.ts';
import { reflection } from '../../web/src/games/basketball/reflections.ts';
import { basketballMatch } from '../../web/src/games/basketball/match.ts';

test('replay continues below the rim without simulating another basket or recording the wait for inbound', () => {
  let tick = 0;
  function frame() {
    const basket = tick >= 12, age = Math.max(0, tick - 12);
    return [tick, 60, basket ? 2 : 1, age, 180, 24, 1, basket ? 2 : 0, 0, 0, -1, -1,
      basket ? 4 : 2, 26.425, Math.max(.12, 3.05 - age * .06), 0, 0, 36, 2, 0, 0, 0,
      ...new Array(10 * 11).fill(0)];
  }
  const game = basketballMatch({ StartBasketball: frame, BasketballTick() { tick++; return frame(); } });
  const step = () => game.advance(1 / 60, 0, 0, false).after;
  for (let i = 0; i < 600; i++) step();
  game.replay();
  const film = [];
  while (game.replaying && film.length < 180) film.push(step());
  assert.equal(film[0].ball, 'shot');
  assert.ok(film.some(f => f.ball === 'net' && f.ballY < 2.65));
  assert.ok(film.length < 180 && tick <= 601);
  assert.equal(game.state.homeScore, 2);
});

test('a floor reflection lines up with the virtual ball as the camera crosses the court', () => {
  const eye = new THREE.PerspectiveCamera(36, 16 / 9), frame = new THREE.Matrix4();
  for (const at of [[20, 10, 21], [-4, 12, -2], [14, 20, 23]]) {
    eye.position.set(...at);
    eye.lookAt(18, 1, 0);
    eye.updateMatrixWorld();
    for (const y of [0, .12, 1.2]) {
      reflection(frame, eye.position, 19, y, -2, .16, .16);
      const floor = new THREE.Vector3().setFromMatrixPosition(frame).setY(0).project(eye);
      const mirror = new THREE.Vector3(19, -y, -2).project(eye);
      assert.ok(Math.hypot(floor.x - mirror.x, floor.y - mirror.y) < 1e-8);
      assert.ok(frame.determinant() > 0, 'the reflection should face up at both ends');
    }
  }
});

test('only the scoring net opens, stays pinned at the rim and recoils without replay history', () => {
  const left = basketNet([1.575, 3.05, 0], false), right = basketNet([26.425, 3.05, 0], false);
  const pos = left.geometry.getAttribute('position'), rest = pos.array.slice();
  const ball = new THREE.Vector3(1.575, 2.58, 0), score = { ball: 'net', event: 'Clean release' };
  const bottom = () => new THREE.Box3().setFromBufferAttribute(pos).min.y;
  const idle = bottom();
  left.update(ball, score, .13);
  right.update(ball, score, .13);
  assert.deepEqual(right.geometry.getAttribute('position').array, rest);
  assert.ok(bottom() < idle - .08);
  const stretched = pos.array.slice();
  for (let i = 0; i < pos.count; i++) if (rest[3 * i + 1] === 0)
    assert.deepEqual(stretched.slice(3 * i, 3 * i + 3), rest.slice(3 * i, 3 * i + 3));
  left.update(ball.setY(2.2), score, .21);
  assert.ok(bottom() > idle);
  left.update(ball.setY(.12), score, .8);
  assert.deepEqual(pos.array, rest);
  left.update(ball.setY(2.58), score, .13);
  assert.deepEqual(pos.array, stretched);
  left.update(ball, { ball: 'handle' }, 0);
  assert.deepEqual(pos.array, rest);
});

test('a rim hit flexes towards the court without a false swish; reduced motion disables both', () => {
  const ball = new THREE.Vector3(1.8, 3.05, 0);
  const net = basketNet([1.575, 3.05, 0], false), quiet = basketNet([1.575, 3.05, 0], true);
  const pos = net.geometry.getAttribute('position'), rest = pos.array.slice();
  assert.ok(net.update(ball, { ball: 'loose' }, 0) < 0);
  assert.ok(!net.update(ball.setX(2.5), { ball: 'loose' }, 0));
  assert.deepEqual(pos.array, rest);
  assert.equal(quiet.update(ball.set(1.575, 2.67, 0), { ball: 'net', event: 'Dunk' }, .11), 0);
  assert.deepEqual(quiet.geometry.getAttribute('position').array, rest);
});
