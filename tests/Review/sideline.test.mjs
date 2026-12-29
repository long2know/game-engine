import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { timeline } from '../../web/src/games/sideline/timeline.ts';
import { followPlay } from '../../web/src/games/soccer/camera.ts';
import { courtside } from '../../web/src/games/basketball/camera.ts';
import { footwork, plant, sightline } from '../../web/src/games/football/athlete-motion.ts';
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
