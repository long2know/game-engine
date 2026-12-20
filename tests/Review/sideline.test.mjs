import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { timeline } from '../../web/src/games/sideline/timeline.ts';
import { followPlay } from '../../web/src/games/soccer/camera.ts';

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
