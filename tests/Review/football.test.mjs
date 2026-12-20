import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { angleFor, broadcast, fieldAxes } from '../../web/src/games/football/broadcast.ts';

test('the automatic line view follows field position, not a hidden opposing play', () => {
  const ready = { lineX: 25, homeOffense: true, toGo: 10, play: 1 };
  assert.equal(angleFor('Auto', ready), 'Sideline');
  assert.equal(angleFor('Auto', { ...ready, toGo: 2 }), 'Line');
  assert.equal(angleFor('Auto', { ...ready, play: 4 }), 'Line');
  assert.equal(angleFor('Auto', { ...ready, play: 4, homeOffense: false }), 'Sideline');
  assert.equal(angleFor('Auto', { ...ready, lineX: 5, homeOffense: false, toGo: 5 }), 'Line');
  assert.equal(angleFor('Auto', { ...ready, play: 6 }), 'Line');
  assert.equal(angleFor('Auto', { ...ready, play: 7, toGo: 1 }), 'Sideline');
  assert.equal(angleFor('Sideline', { ...ready, toGo: 1 }), 'Sideline');
  assert.equal(angleFor('Line', ready), 'Line');
});

test('a kick stays in shot at its apex and the camera does not flip on a runback', () => {
  for (const aspect of [16 / 9, 390 / 844]) for (const view of ['Sideline', 'Line']) {
    const eye = new THREE.PerspectiveCamera(32, aspect, .15, 430), direct = broadcast(eye, false);
    const kick = { phase: 'ready', play: 7, homeOffense: false, lineX: 65, lineZ: 0, carrier: -1,
      target: 0, targetX: 5, targetZ: 0, players: [{ x: 5, z: 0, vx: 8, vz: 0 }] };
    direct(kick, view, 0, true);
    const facing = eye.getWorldDirection(new THREE.Vector3());
    for (let tick = 0; tick <= 200; tick++) {
      const t = tick / 200, ballX = 65 - 60 * t, ballY = .2 + 48 * t * (1 - t) + t;
      direct({ ...kick, phase: 'live', ballX, ballY, ballZ: 0 }, view, 1 / 60, false);
      const ndc = new THREE.Vector3(ballX, ballY, 0).project(eye);
      assert.ok(Math.max(Math.abs(ndc.x), Math.abs(ndc.y)) < .92, `Cropped ball in ${view} at ${tick}`);
    }
    direct({ ...kick, phase: 'live', returning: true, carrier: 0, ballX: 5, ballY: 1, ballZ: 0 }, view, 1 / 60, false);
    assert.ok(eye.getWorldDirection(new THREE.Vector3()).dot(facing) > .98);
  }
});

test('dropback keeps the QB and wide routes visible and movement screen-relative in either direction', () => {
  for (const aspect of [16 / 9, 390 / 844]) for (const view of ['Sideline', 'Line']) for (const dir of [-1, 1]) {
    const camera = new THREE.PerspectiveCamera(32, aspect, .15, 430), direct = broadcast(camera, false);
    const homeOffense = dir > 0;
    const qb = { x: 50 - dir * 5, z: 0, home: homeOffense };
    const reads = [-18, 18].map((z, i) => ({ x: 50, z, target: i + 1, home: homeOffense }));
    const players = Array(homeOffense ? 0 : 11).fill({ home: true }).concat([qb, ...reads]);
    for (let tick = 0; tick < 180; tick++) {
      for (const p of reads) p.x += dir * 8.6 / 60;
      direct({ phase: 'live', lineX: 50, homeOffense, canThrow: true, players }, view, 1 / 60, false);
      for (const p of [qb, ...reads]) {
        for (const y of [0, 2.2]) {
          const point = new THREE.Vector3(p.x, y, p.z).project(camera);
          assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y)) < .97, `Lost ${view} read at tick ${tick}`);
        }
      }
    }
    const origin = new THREE.Vector3(qb.x, 0, 0).project(camera);
    for (const [right, forward] of [[1, 0], [0, 1]]) {
      const { x, z } = fieldAxes(view, homeOffense, right, forward);
      const delta = new THREE.Vector3(qb.x + x, 0, z).project(camera).sub(origin);
      assert.ok(right ? delta.x > 0 : delta.y > 0, `Reversed control in ${view}`);
    }
  }
});
