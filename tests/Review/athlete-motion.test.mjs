import assert from 'node:assert/strict';
import test from 'node:test';
import { athleteBank, athleteTravel, footwork, plant, runningContact, travelCurvature }
  from '../../web/src/games/football/athlete-motion.ts';

test('a rolling shoe holds its world contact along the path, not the direction the athlete faces', () => {
  const height = 1.08, cycle = 3.54, yaw = .83, c = Math.cos(yaw), s = Math.sin(yaw);
  const foot = runningContact(0, cycle, 0);
  for (const [vx, vz] of [[5 * c, 5 * s], [-4 * c, -4 * s], [-3 * s, 3 * c], [5, 2]]) {
    const travel = athleteTravel({ vx, vz, yaw });
    const world = (phase, pitch) => {
      runningContact(phase, cycle, pitch, foot, travel);
      assert.ok(foot.load > 0);
      const along = foot.stride + (pitch < 0 ? .195 : -.09) * Math.cos(pitch) + .103 * Math.sin(pitch);
      const time = phase * cycle * height / Math.hypot(vx, vz);
      return [vx * time + height * (c * along - s * foot.lateral),
        vz * time + height * (s * along + c * foot.lateral)];
    };
    for (const sign of [-1, 1]) {
      const [x, z] = world(3.22, sign * .41);
      runningContact(-.56, cycle, .38, foot, travel);
      assert.ok(foot.swing > 0 && foot.load === 0);
      const [a, b] = world(3.02, sign * .025);
      assert.ok(Math.hypot(x - a, z - b) < 1e-9);
    }
  }
});

test('shuffles and runs share projected travel and release it on stopping or seeking', () => {
  const p = { yaw: Math.PI / 2, vx: -3, vz: 0, stride: 0 };
  const travel = athleteTravel(p);
  const step = footwork(p, 1, 1, 0, true, travel);
  const foot = runningContact(.05, 3.4, 0, undefined, travel);
  assert.ok(plant(step, 1).lateral > 0 && foot.lateral > 0);
  const first = { ...foot };
  const stopped = { ...p, vx: 0 };
  athleteTravel(stopped, travel);
  assert.equal(footwork(stopped, 1, 1, 0, true, travel), undefined);
  runningContact(.13, 3.4, 0, foot, travel);
  assert.equal(foot.load, 0);
  assert.equal(foot.lateral, 0);
  athleteTravel(p, travel);
  assert.deepEqual(runningContact(.05, 3.4, 0, foot, travel), first);
});

test('a bend across the angle wrap banks right toward +Z in the athlete frame, equally on turf and court', () => {
  const speed = 5, turn = .016, distance = .2;
  for (const [sport, scale] of [['football', .9144], ['basketball', 1]]) {
    const at = (yaw, stride) => ({ vx: speed * Math.cos(yaw) / scale, vz: speed * Math.sin(yaw) / scale,
      stride: stride / scale });
    for (const side of [-1, 1]) {
      const a = at(side * (Math.PI - turn / 2), 0), b = at(-side * (Math.PI - turn / 2), distance);
      const curvature = travelCurvature(a, b);
      const mid = { vx: (a.vx + b.vx) / 2, vz: (a.vz + b.vz) / 2, curvature };
      const expected = side * Math.atan((speed * Math.cos(turn / 2)) ** 2 * turn / (distance * 9.81));
      assert.ok(Math.abs(athleteBank(mid, sport) - expected) < 1e-10);
    }
  }
});

test('cuts are bounded; facing changes, reversals, restarts and airborne or skating poses do not bank', () => {
  const a = { vx: 7, vz: 0, stride: 4, yaw: 0 };
  for (const b of [{ ...a, stride: 4.1, yaw: 1 }, { ...a, stride: 4.1, vx: -7 },
    { ...a, vz: 1 }, { ...a, stride: 0, vz: 1 }, { ...a, stride: 31, vz: 1 }]) {
    assert.equal(travelCurvature(a, b), 0);
  }
  const b = { ...a, stride: 4.12, vz: 2 }, bend = { ...b, curvature: travelCurvature(a, b) };
  const cut = athleteBank(bend, 'soccer');
  assert.ok(cut > 0 && cut <= .43);
  assert.equal(athleteBank({ ...bend, vx: 0, vz: 0 }, 'soccer'), 0);
  assert.equal(athleteBank({ ...bend, lift: .4 }, 'soccer'), 0);
  assert.equal(athleteBank(bend, 'hockey'), 0);
});
