import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ringside, views } from '../../web/src/games/boxing/camera.ts';
import { fighters } from '../../web/src/games/boxing/fighters.ts';
import { knuckles } from '../../web/src/games/boxing/gloves.ts';
import { buttons, punchStick } from '../../web/src/games/boxing/match.ts';

function bout(tick, blue = {}, red = {}) {
  const ready = { z: 0, vx: 0, vz: 0, stride: 0, guard: 0, pose: 'ready', poseTick: 0, duration: 0,
    contact: 0, body: false, side: -1, stamina: 100 };
  return { tick, hz: 60, phase: 'live', impactTick: -1, attacker: -1, power: 0, down: -1,
    players: [{ ...ready, x: -.5, yaw: 0, ...blue }, { ...ready, x: .5, yaw: Math.PI, ...red }] };
}

function ring(reduced = false) {
  const scene = new THREE.Scene(), draw = fighters(scene, true, reduced);
  const pair = scene.children.filter(child => child.isSkinnedMesh);
  const bone = (name, id = 0) => pair[id].skeleton.getBoneByName(name);
  const glove = side => bone(`${side} glove`).localToWorld(new THREE.Vector3(0, knuckles, 0));
  return { draw, bone, glove };
}

test('a tired guard breathes deeper without letting either glove slide off the cheek', () => {
  const { draw, bone, glove } = ring();
  function motion(stamina) {
    const depth = [], rise = [], jaw = [];
    for (let tick = 0; tick < 300; tick += 4) {
      const s = bout(tick, { pose: 'guard', guard: 1, stamina });
      draw(s, s, 1);
      depth.push(bone('Chest').scale.x);
      rise.push(bone('L shoulder').position.y);
      jaw.push(bone('Jaw').position.distanceTo(bone('Head').position));
      for (const side of ['L', 'R']) assert.ok(Math.abs(glove(side).y - draw.heads[0].y) < .03);
    }
    return [depth, rise, jaw].map(values => Math.max(...values) - Math.min(...values));
  }
  const fresh = motion(100), tired = motion(8);
  assert.ok(tired.every((range, i) => range > 1.3 * fresh[i]), 'Fatigue should deepen rib, shoulder and jaw motion');
  const low = bout(300, { pose: 'guard', guard: 1, stamina: 8, body: true });
  draw(low, low, 1);
  for (const side of ['L', 'R']) assert.ok(glove(side).y < draw.heads[0].y - .2);
});

test('the fighters blink independently and replay the interpolated breath even across a stoppage', () => {
  function channels({ draw, bone }) {
    return (a, b = a, alpha = 1) => {
      draw(a, b, alpha);
      return [0, 1].map(i => ({ depth: bone('Chest', i).scale.x, eyes: bone('Eyes', i).scale.y }));
    };
  }
  const pose = channels(ring()), quiet = channels(ring(true));
  const a = bout(64, { stride: 2 }), b = bout(65, { stride: 2.25 });
  const at = pose(a, b, .5);
  assert.deepEqual(quiet(a, b, .5), quiet(bout(180)), 'Reduced motion should suppress idle animation');
  const samples = Array.from({ length: 300 }, (_, tick) => pose(bout(tick)));
  for (const id of [0, 1]) assert.ok(samples.some(p => p[id].eyes < .1 && p[1 - id].eyes === 1));
  assert.notEqual(pose(bout(64.5))[0].depth, at[0].depth, 'Travel did not feed the breathing cycle');
  for (const phase of ['live', 'count', 'break', 'final']) {
    const held = { ...bout(64.5, { stride: 2.125 }), phase };
    assert.deepEqual(pose(held), at);
  }
  assert.deepEqual(pose(a, b, .5), at);
});

test('a finishing cross holds contact, then recoil and the count override idle motion', () => {
  for (const reduced of [false, true]) {
    const { draw, bone, glove } = ring(reduced);
    const event = { impactTick: 90, impact: 'counter', attacker: 0, punch: 'cross', power: .99 };
    const strike = { pose: 'cross', side: 1, contact: 18, poseTick: 18, duration: 40 };
    const live = { ...bout(90, strike, { pose: 'hurt', duration: 32 }), ...event };
    draw(live, live, 1);
    const contact = glove('R');
    assert.ok(contact.distanceTo(draw.heads[1]) < .19);
    const count = { ...bout(90, {}, { pose: 'down', duration: 36 }), ...event, phase: 'count', down: 1 };
    draw(live, count, 0);
    assert.ok(contact.distanceTo(glove('R')) < .001, 'Knockdown interrupted the striking hand');
    count.tick += 7;
    count.players[1].poseTick = 7;
    draw(count, count, 1);
    assert.ok(bone('Eyes', 1).scale.y < .1 && bone('Head', 1).rotation.z > .2);
    count.tick += 29;
    count.players[1].poseTick = 36;
    draw(count, count, 1);
    assert.ok(bone('Eyes', 1).scale.y < .1 && draw.heads[1].y < .2);
    count.tick += 7 * 60;
    Object.assign(count.players[1], { pose: 'rise', duration: 60, poseTick: 60 });
    draw(count, count, 1);
    assert.ok(draw.heads[1].y > 1.5);
  }
});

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
