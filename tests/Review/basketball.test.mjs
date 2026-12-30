import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { basketNet } from '../../web/src/games/basketball/net.ts';
import { reflection } from '../../web/src/games/basketball/reflections.ts';
import { basketballMatch, buttons } from '../../web/src/games/basketball/match.ts';
import { finishAt, landingTurn, recordLanding } from '../../web/src/games/basketball/finish.ts';

test('a quick tap retains direction and sprint for just the shot edge, never through pause', () => {
  const input = [];
  const frame = [1, 60, 1, 0, 300, 240, 1, 0, 0, 0, 0, -1, 0, 24, 1, 0, 0, 36, 0, 0, 0, 0,
    0, -1, 0, 0, 0, 0, 0, 3, ...new Array(110).fill(0)];
  const game = basketballMatch({
    StartBasketball: () => frame,
    BasketballTick(...args) { input.push(args); return frame; },
  });
  const tap = () => {
    game.press(buttons.shoot, { x: .8, z: -.6, sprint: true });
    game.release();
  };
  tap();
  game.advance(1 / 120, 0, 0, false);
  game.advance(1 / 120, 0, 0, false);
  game.advance(1 / 60, 0, 1, false);
  tap();
  game.clear();
  game.advance(1 / 60, 0, 0, false);
  assert.deepEqual(input, [[.8, -.6, buttons.shoot | buttons.sprint], [0, 1, 0], [0, 0, 0]]);
});

test('a landed shooter steps into the turn after scoring, but a blocked finish releases immediately', () => {
  const frame = (tick, pose, yaw, x, poseTick = 0) => ({
    tick, hz: 60, phase: pose === 'celebrate' ? 'basket' : 'live', finisher: pose === 'layup' ? 0 : -1,
    finishTick: poseTick, finishDuration: 57, players: [{ pose, poseTick, x, z: .5, yaw }],
  });
  const landed = frame(126, 'layup', 0, 26, 56), idle = frame(127, 'ready', .08, 26.06);
  const score = frame(128, 'celebrate', -2.72, 26.1), mid = frame(145, 'celebrate', -2.72, 26.1, 17);
  const end = frame(162, 'celebrate', -2.72, 26.1, 34);
  recordLanding(landed, idle);
  recordLanding(idle, score);
  recordLanding(score, mid);
  recordLanding(mid, end);
  const show = s => {
    const pos = { ...s.players[0], seconds: s.tick / s.hz };
    const turn = landingTurn(s, 0, pos);
    return { x: pos.x, yaw: pos.yaw, turn };
  };
  const first = show(score);
  assert.equal(first.x, 26);
  assert.equal(first.yaw, 0);
  assert.ok(show(mid).yaw < -1 && show(mid).yaw > -1.7);
  assert.equal(show(end).yaw, -2.72);
  assert.deepEqual(show(score), first);
  const blocked = frame(97, 'move', .42, 26.12);
  recordLanding(frame(96, 'layup', 0, 26, 26), blocked);
  assert.deepEqual(show(blocked), { x: 26.12, yaw: .42, turn: undefined });
});

test('dunk animation carries through the rim and lands without popping into a celebration', () => {
  const sample = (tick, phase = 'live') => ({
    phase, finish: 'dunk', finisher: 0, finishHand: -1, finishTick: tick, hz: 60,
    takeoff: 11, finishRelease: 29, finishDuration: 56,
  });
  const plant = finishAt(sample(10), sample(11), 1);
  const reach = finishAt(sample(28), sample(29), 1);
  const scored = finishAt(sample(33), sample(34, 'basket'), .5);
  const land = finishAt(sample(50, 'basket'), sample(51, 'basket'), .5);
  const settled = finishAt(sample(55, 'basket'), sample(56, 'basket'), 1);
  assert.ok(plant.air === 0 && plant.push === 1 && plant.held);
  assert.ok(reach.air > .97 && reach.held && reach.hand === -1);
  assert.ok(!scored.held && scored.air > .8 && scored.follow > 0);
  assert.ok(land.air === 0 && land.land > .85);
  assert.equal(settled.land, 0);
  assert.deepEqual(finishAt(sample(29), sample(29), .25), reach, 'Pause changed the release pose');
  assert.equal(finishAt(sample(50), { finish: 'none' }, 0), undefined);
});

test('replay continues below the rim without simulating another basket or recording the wait for inbound', () => {
  let tick = 0;
  function frame() {
    const basket = tick >= 12, age = Math.max(0, tick - 12);
    return [tick, 60, basket ? 2 : 1, age, 180, 24, 1, basket ? 2 : 0, 0, 0, -1, -1,
      basket ? 4 : 2, 26.425, Math.max(.12, 3.05 - age * .06), 0, 0, 36, 2, 0, 0, 0,
      0, -1, 0, 0, 0, 0, 1, 0, ...new Array(10 * 11).fill(0)];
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
