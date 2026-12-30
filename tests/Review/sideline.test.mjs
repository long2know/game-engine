import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { timeline } from '../../web/src/games/sideline/timeline.ts';
import { followPlay } from '../../web/src/games/soccer/camera.ts';
import { courtside } from '../../web/src/games/basketball/camera.ts';
import { broadcast as sevens } from '../../web/src/games/rugby/camera.ts';
import { broadcast as beach } from '../../web/src/games/volleyball/camera.ts';
import { footwork, plant, runningContact, sightline } from '../../web/src/games/football/athlete-motion.ts';
import { crowdResponse } from '../../web/src/games/sideline/crowd.ts';

test('only the scoring section rises, settles through replay, and resets for a rematch', () => {
  const fans = crowdResponse(), start = { tick: 0, homeScore: 0, awayScore: 0 };
  const scored = { ...start, tick: 130, awayScore: 3 };
  fans.update(1, start, 0);
  fans.update(2, scored, 0);
  fans.update(3, scored, 0);
  assert.ok(fans.value.z > .95 && fans.value.y === 0);
  fans.update(7, scored, 0);
  assert.ok(fans.value.z < .01, 're-reading the live score during a replay restarted the cheer');
  fans.update(8, { ...scored, tick: 370, homeScore: 2 }, .42);
  assert.ok(fans.value.y > .4);
  fans.update(8.05, start, 0);
  assert.equal(fans.value.y + fans.value.z, 0);
});

test('dropbacks and lateral shuffles hold the support foot still as the other foot lifts', () => {
  for (const [yaw, vx, vz, braced] of [[0, -4, 0, false], [Math.PI, 4, 0, false], [0, 0, 3, true], [Math.PI / 2, 2, 0, true]]) {
    const speed = Math.hypot(vx, vz), height = .92, travel = { yaw, vx, vz };
    const step = stride => footwork({ ...travel, stride }, height, 1.04, .08, braced);
    const plantAt = stride => {
      const { advance, lateral, lift } = plant(step(stride), 1);
      assert.equal(lift, 0);
      return [stride * vx / speed + height * (advance * Math.cos(yaw) - lateral * Math.sin(yaw)),
        stride * vz / speed + height * (lateral * Math.cos(yaw) + advance * Math.sin(yaw))];
    };
    const start = plantAt(0), end = plantAt(.22);
    assert.ok(Math.hypot(start[0] - end[0], start[1] - end[1]) < 1e-6);
    assert.ok(plant(step(.15), -1).lift > .5);
  }
  assert.equal(footwork({ yaw: 0, vx: 7, vz: 0, stride: 1 }, 1, 1, 0, false), undefined);
});

test('off-ball players follow high passes on either side without snapping at the blind spot', () => {
  const gaze = (ballX, ballZ) => sightline({ x: 0, z: 0, yaw: 0 }, { ballX, ballY: 4, ballZ }, 1);
  const left = gaze(2, -1), right = gaze(2, 1);
  assert.ok(left.yaw > 0 && left.yaw === -right.yaw && left.pitch > 0);
  assert.ok(Math.abs(gaze(-2, .001).yaw - gaze(-2, -.001).yaw) < .001);
  assert.equal(gaze(0, 0).pitch, 0);
});

test('a rolling running shoe transfers weight without sliding its heel or toe along the floor', () => {
  for (const length of [3.28, 3.84]) for (const sign of [-1, 1]) {
    const world = (phase, pitch) => {
      const foot = runningContact(phase, length, pitch);
      const tip = sign < 0 ? .195 : -.09;
      assert.equal(foot.swing, 0);
      return phase * length + foot.stride + tip * Math.cos(pitch) + .103 * Math.sin(pitch);
    };
    assert.ok(Math.abs(world(.02, sign * .025) - world(.22, sign * .44)) < 1e-6);
    assert.equal(runningContact(.125, length, 0).load, 1);
    const swing = runningContact(.61, length, -.62);
    assert.ok(swing.swing > 0 && swing.load === 0);
  }
});

test('slow motion preserves the scoring state and cannot splice two plays across a restart', () => {
  const clock = timeline({ phase: 'ready', tick: 0, hz: 60 }, 8);
  const step = phase => clock.advance(1 / 60, s => ({ ...s, phase, tick: s.tick + 1 }));
  for (const phase of ['live', 'live', 'goal', 'ready', 'live', 'live', 'goal']) step(phase);
  const goal = clock.state;
  clock.toggleReplay();
  const during = clock.advance(.02, () => assert.fail('Live simulation advanced under replay'));
  assert.equal(during.after.tick, 5);
  assert.equal(clock.state, goal);
  clock.toggleReplay();
  const restored = clock.advance(0, () => assert.fail());
  assert.equal(restored.before, goal);
  assert.equal(restored.after, goal);
  clock.reset({ phase: 'ready', tick: 0, hz: 60 });
  assert.equal(clock.canReplay, false);
});

test('all four soccer corners and their takers stay on screen after a set-piece cut', () => {
  for (const aspect of [16 / 9, 390 / 844]) for (const view of ['Sideline', 'End', 'Wide']) {
    const eye = new THREE.PerspectiveCamera(32, aspect, .15, 430), direct = followPlay(eye);
    for (const x of [.5, 104.5]) for (const z of [-33.5, 33.5]) {
      const taker = { x, z, vx: 0, vz: 0 };
      direct({ phase: 'ready', homePossession: x > 52, players: [taker], owner: 0, controlled: 0,
        ballX: x, ballZ: z }, view, 1 / 60, true);
      for (const height of [.11, 2.2]) {
        const projected = new THREE.Vector3(x, height, z).project(eye);
        assert.ok(Math.max(Math.abs(projected.x), Math.abs(projected.y)) < .85, 'Restart under HUD');
      }
    }
  }
});

test('sideline basketball keeps the corner shooter, high arc and rim visible in both directions', () => {
  for (const aspect of [16 / 9, 390 / 844, 844 / 390]) for (const view of ['Sideline', 'Baseline', 'Wide']) {
    const eye = new THREE.PerspectiveCamera(32, aspect, .15, 430), direct = courtside(eye);
    for (const homePossession of [true, false]) for (const z of [-6.8, 6.8]) {
      const x = homePossession ? 25 : 3, hoop = homePossession ? 26.425 : 1.575;
      direct({ ball: 'handle', homePossession, ballX: x, ballZ: z }, view, 0, true);
      for (let tick = 0; tick <= 60; tick++) {
        const t = tick / 60, ballX = x + (hoop - x) * t, ballZ = (1 - t) * z;
        direct({ ball: 'shot', homePossession, ballX, ballZ }, view, 1 / 60, false);
        for (const point of [[x, 1, z], [hoop, 3.05, 0], [ballX, 2.6 + .45 * t + 7 * t * (1 - t), ballZ]]) {
          const ndc = new THREE.Vector3(...point).project(eye);
          assert.ok(Math.max(Math.abs(ndc.x), Math.abs(ndc.y)) < .95 && ndc.z < 1, `${view} cropped ${point}`);
        }
      }
    }
  }
});

test('basketball tracks a driving finish at either rim without cropping the jump or changing Wide', () => {
  for (const aspect of [16 / 9, 390 / 844, 844 / 390]) for (const view of ['Sideline', 'Baseline', 'Wide']) {
    for (const homePossession of [true, false]) for (const side of [-1, 1]) {
      const eye = new THREE.PerspectiveCamera(32, aspect, .15, 430), direct = courtside(eye);
      const dir = homePossession ? 1 : -1, hoop = 14 + dir * 12.425;
      const range = () => new THREE.Vector3(hoop, 3.05, 0).project(eye)
        .distanceTo(new THREE.Vector3(hoop, 0, 0).project(eye));
      direct({ ball: 'handle', homePossession, ballX: hoop - dir * 3, ballZ: side * 2 }, view, 0, true);
      const before = range();
      for (let tick = 0; tick <= 42; tick++) {
        const t = tick / 42, x = hoop - dir * (3 - 2.55 * t), z = side * 2 * (1 - t);
        const ballX = x + .45 * dir, ballY = 1.15 + 2.1 * Math.sin(Math.PI / 2 * t);
        direct({ ball: 'handle', homePossession, ballX, ballZ: z, finish: 'dunk', finisher: 0,
          players: [{ x, z }] }, view, 1 / 60, false, true);
        for (const point of [[x, .2, z], [x, 2.75, z], [hoop, 3.05, 0], [ballX, ballY, z]]) {
          const ndc = new THREE.Vector3(...point).project(eye);
          assert.ok(Math.max(Math.abs(ndc.x), Math.abs(ndc.y)) < .87 && ndc.z < 1, `${view} cropped ${point}`);
        }
      }
      if (view === 'Wide') assert.equal(range(), before);
      else assert.ok(range() > before * 1.45, `${view} did not close in on the finish`);
    }
  }
});

test('the rugby kickoff keeps the receiver and high ball in frame on a phone', () => {
  for (const aspect of [390 / 844, 844 / 390]) for (const view of [0, 1, 2]) {
    const eye = new THREE.PerspectiveCamera(32, aspect, .15, 430), direct = sevens(eye, true);
    for (const direction of [-1, 1]) {
      const targetX = 50 + direction * 21, receiver = { x: targetX, z: 0 };
      for (let tick = 0; tick <= 110; tick++) {
        const t = tick / 110, ballX = 50 + direction * 21 * t, ballY = .28 + 1.23 * t + 23.2 * t * (1 - t);
        direct({ phase: 'live', ball: 'kickoff', players: [receiver], controlled: 0, homePossession: direction > 0,
          ballX, ballY, ballZ: 0, ballVx: direction * 11, ballVz: 0, targetX, targetZ: 0 }, view, 1 / 60, tick === 0);
        for (const [x, y] of [[targetX, 0], [targetX, 2], [ballX, ballY]]) {
          const point = new THREE.Vector3(x, y, 0).project(eye);
          assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y)) < .9, `Kickoff clipped at tick ${tick}`);
        }
      }
    }
  }
});

test('a reduced-motion beach serve shows both pairs and the toss from either end in portrait', () => {
  for (const view of [0, 1, 2]) for (const side of [-1, 1]) {
    const eye = new THREE.PerspectiveCamera(32, 390 / 844, .15, 430);
    const players = [[8.74, 1.46], [2.2, -1.72], [-5.15, 1.93], [-5.15, -1.93]].map(([x, z]) => ({ x: side * x, z }));
    const ball = new THREE.Vector3(8.4 * side, 2.91, 1.46);
    beach(eye, true)({ phase: 'live', phaseTick: 41, ball: 'toss', server: side < 0 ? 0 : 2, players,
      ballX: ball.x, ballY: ball.y, ballZ: ball.z }, view, 1 / 60, true);
    for (const p of [ball, ...players.map(p => new THREE.Vector3(p.x, 1, p.z))]) {
      p.project(eye);
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) < .95, 'Service cut lost a player or the ball');
    }
  }
});
