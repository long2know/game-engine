import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { boxClipper, createPerspective, riseLens } from '../../web/src/games/vatican/perspective.ts';
import { readFractures } from '../../web/src/engine/breakables.ts';
import { rearViews } from '../../web/src/games/vatican/rome/rear-views.ts';
import { streetReflection } from '../../web/src/games/vatican/rome/street-reflection.ts';

function setup(piazza) {
  const camera = new THREE.PerspectiveCamera(63, 16 / 9, .085, 790), view = createPerspective(piazza);
  function frame(root, { x = 0, eye = 1.65, z = 0, yaw = 0, pitch = 0, roll = 0, dt = 1 / 60,
    ride, reduced = false, magnified = false, clip } = {}) {
    camera.position.set(x, eye, z);
    camera.rotation.set(pitch, -yaw, roll, 'YXZ');
    const visible = view.update(camera, { root }, dt, ride, reduced, magnified, clip);
    assert.equal(view.avatarVisible, visible);
    camera.updateMatrixWorld();
    return visible;
  }
  return { camera, view, frame };
}

function plane(y) {
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2));
  roof.position.y = y;
  return roof;
}

test('lens rise reduces edge lean without shifting the walking sightline', () => {
  const eye = new THREE.PerspectiveCamera(63, 16 / 9, .085, 790);
  eye.position.set(-3, 1.65, 7);
  for (const pitch of [.32, -.25]) {
    eye.rotation.set(pitch, -.41, 0, 'YXZ');
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    const centre = new THREE.Vector3(0, 0, -18).applyMatrix4(eye.matrixWorld);
    const base = new THREE.Vector3(13, -7, -18).applyMatrix4(eye.matrixWorld);
    const top = base.clone().add(new THREE.Vector3(0, 2, 0));
    const edge = new THREE.Vector3(.45, -.99, .88).unproject(eye);
    const lean = () => Math.abs(base.clone().project(eye).x - top.clone().project(eye).x);
    const before = lean();
    riseLens(eye);
    eye.updateMatrixWorld();
    assert.ok(before > .01 && lean() < before * .5);
    const point = centre.clone().project(eye);
    assert.ok(Math.hypot(point.x, point.y) < 1e-8);
    assert.ok(point.unproject(eye).distanceTo(centre) < 1e-8);
    if (pitch < 0) assert.ok(edge.project(eye).y > -1, 'The shift cropped the near edge');
  }
});

test('cycling frames the player, while the magnifier and first person preserve the exact eye pose', () => {
  const { view, camera, frame } = setup(), root = new THREE.Group();
  const pose = { x: 10, eye: 3.2, z: -4, yaw: .44, pitch: -.22, roll: .02, dt: 0 };
  assert.equal(frame(root, pose), false);
  const eye = camera.position.clone(), gaze = camera.quaternion.clone();
  assert.equal(view.cycle(), 'chase');
  assert.ok(frame(root, pose));
  assert.ok(camera.position.z > eye.z + 2 && camera.position.y > eye.y);
  const torso = eye.clone().add(new THREE.Vector3(0, -.45, 0)).project(camera);
  assert.ok(Math.abs(torso.x) < .1 && torso.y > -.6 && torso.y < 0);
  assert.equal(view.cycle(), 'overhead');
  assert.ok(frame(root, pose));
  assert.ok(camera.position.y > eye.y + 5 && camera.rotation.x < -1);
  camera.fov = 27;
  assert.equal(frame(root, { ...pose, magnified: true }), false);
  assert.ok(camera.position.equals(eye) && camera.quaternion.equals(gaze) && camera.fov === 27);
  view.reset();
  assert.equal(view.mode, 'overhead');
  assert.ok(frame(root, pose));
  assert.equal(view.cycle(), 'first');
  assert.equal(frame(root, pose), false);
  assert.ok(camera.position.equals(eye) && camera.quaternion.equals(gaze));
});

test('the scooter follows independent look across the yaw seam with time-based damping', () => {
  const root = new THREE.Group(), ride = { riding: true, speed: 10, x: 5, z: 15, yaw: 0 };
  const pose = { ride, x: 5.13, eye: 1.46, z: 15.245, yaw: Math.PI - .12 };
  function follow(hz) {
    const { view, camera, frame } = setup();
    view.mode = 'chase';
    frame(root, pose);
    for (let i = 0; i < hz / 10; i++) {
      assert.ok(frame(root, { ...pose, yaw: -Math.PI + .24, pitch: -.35, dt: 1 / hz }));
      assert.ok(camera.position.z < ride.z - 3);
    }
    return camera;
  }
  const slow = follow(30), fast = follow(120);
  assert.ok(slow.position.distanceTo(fast.position) < 1e-8);
  assert.ok(slow.position.x > ride.x);
  const { view, camera, frame } = setup();
  view.mode = 'overhead';
  frame(root, pose);
  assert.ok(frame(root, { ...pose, yaw: Math.PI / 2, dt: 0, reduced: true }));
  assert.ok(camera.position.x < ride.x - 1 && Math.abs(camera.position.z - ride.z) < .01);
});

test('a rotated single-sided portal admits the chase camera but not the jamb or lintel', () => {
  const { view, camera, frame } = setup(), root = new THREE.Group();
  const arch = new THREE.Shape();
  arch.moveTo(-4, 0).lineTo(-.6, 0).lineTo(-.6, 3).lineTo(.6, 3).lineTo(.6, 0)
    .lineTo(4, 0).lineTo(4, 9).lineTo(-4, 9).closePath();
  root.add(new THREE.Mesh(new THREE.ShapeGeometry(arch).toNonIndexed().translate(0, 0, 1)));
  root.rotation.y = .7;
  const pose = { yaw: -.7 };
  view.mode = 'chase';
  assert.ok(frame(root, pose));
  assert.ok(root.worldToLocal(camera.position.clone()).z > 3);
  // The centre line still passes through; the edge of the near plane would not.
  const side = root.localToWorld(new THREE.Vector3(.55, 1.65, 0));
  assert.equal(frame(root, { ...pose, x: side.x, z: side.z }), false);
  assert.ok(camera.position.equals(side));
  view.mode = 'overhead';
  assert.ok(frame(root, pose));
  assert.ok(root.worldToLocal(camera.position.clone()).z < .9);
});

test('overhead keeps to the correct storey and invalidates stale obstacles across district swaps', () => {
  const piazza = new THREE.Group().add(plane(10));
  const lower = new THREE.Group().add(plane(4.2)), tight = new THREE.Group().add(plane(2.7));
  const { view, camera, frame } = setup(piazza);
  view.mode = 'overhead';
  assert.ok(frame(lower));
  assert.ok(camera.position.y > 3.5 && camera.position.y < 4.05);
  assert.equal(frame(tight, { dt: 0 }), false);
  assert.equal(camera.position.y, 1.65);
  assert.ok(frame(lower, { dt: 0, eye: 5.85 }));
  assert.ok(camera.position.y > 9 && camera.position.y < 9.85);
});

test('static landmarks survive initial culling without capturing the scooter or any transient street poses', () => {
  const { view, camera, frame } = setup(), root = new THREE.Group();
  const scooter = new THREE.Group(), landmark = new THREE.Group();
  scooter.name = 'Roma / motorino';
  const geometry = new THREE.BoxGeometry(2, 5, .1).translate(0, 2, 1);
  scooter.add(new THREE.Mesh(geometry));
  const actor = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), 1);
  actor.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const avatar = new THREE.Mesh(new THREE.InstancedBufferGeometry().copy(geometry));
  const debris = new THREE.Mesh(geometry);
  debris.raycast = () => {};
  const wall = new THREE.Mesh(geometry);
  landmark.add(wall);
  landmark.position.x = 400;
  landmark.visible = wall.visible = false;
  root.add(scooter, actor, avatar, debris, landmark);
  view.mode = 'chase';
  assert.ok(frame(root));
  assert.ok(camera.position.z > 3);
  landmark.visible = wall.visible = true;
  assert.equal(frame(root, { x: 400 }), false);
  assert.ok(frame(root));
});

test('an indexed street ridge between the player and an otherwise clear endpoint stops the camera', () => {
  const { view, camera, frame } = setup(), root = new THREE.Group();
  const grade = new THREE.BufferGeometry();
  grade.setAttribute('position', new THREE.Float32BufferAttribute([
    -4, 0, 2, 4, 0, 2, -4, 3, 3, 4, 3, 3, -4, 0, 3.5, 4, 0, 3.5,
  ], 3));
  grade.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  root.add(new THREE.Mesh(grade));
  view.mode = 'chase';
  assert.ok(frame(root));
  assert.ok(camera.position.z < 3 && camera.position.y > 3 * (camera.position.z - 2) + .15);
});

test('the boom stops above the floor and eases back after clearing a wall', () => {
  const { view, camera, frame } = setup();
  const root = new THREE.Group().add(plane(0));
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, 4, .02), new THREE.MeshBasicMaterial(), 1);
  wall.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 2, 2.9));
  root.add(wall);
  view.mode = 'chase';
  assert.ok(frame(root, { x: 2, eye: 1.05, pitch: 1.42 }));
  assert.ok(camera.position.y > .15);
  view.reset();
  assert.ok(frame(root));
  const stopped = camera.position.z;
  assert.ok(stopped > 2 && stopped < 2.8);
  assert.ok(frame(root, { x: 1.2 }));
  const recovering = camera.position.z;
  assert.ok(recovering > stopped && recovering < 3.4);
  for (let i = 0; i < 30; i++) frame(root, { x: 1.2 });
  assert.ok(camera.position.z > recovering + .5);
});

test('a fast lateral move cannot tunnel through a thin pier between clear camera booms', () => {
  const { view, camera, frame } = setup(), root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(.03, 7, 3).translate(0, 3, 5.5)));
  view.mode = 'chase';
  const ride = x => ({ x, eye: 1.46, dt: .2, ride: { x, z: 0, yaw: 0, speed: 16, riding: true } });
  assert.ok(frame(root, ride(-1.6)));
  assert.equal(frame(root, ride(1.6)), false);
  assert.deepEqual(camera.position.toArray(), [1.6, 1.46, 0]);
  assert.ok(frame(root, ride(1.6)));
});

test('traffic can shorten the static boom or interrupt a sideways sweep without entering the index', () => {
  const { view, camera, frame } = setup(), root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(20, 9).translate(0, 2, 3.2)));
  view.mode = 'chase';
  assert.ok(frame(root, { clip: () => 2.4 }));
  assert.ok(camera.position.z < 2.4);
  assert.ok(frame(root, { reduced: true, clip: () => Infinity }));
  assert.ok(camera.position.z > 2.6 && camera.position.z < 3.1);
  assert.equal(frame(root, { x: 1, clip: (from, to, radius) => {
    assert.ok(radius > 0);
    return from.x < .5 && to.x > .5 ? .25 : Infinity;
  } }), false);
  assert.deepEqual(camera.position.toArray(), [1, 1.65, 0]);
  assert.ok(frame(root, { x: 1, reduced: true }));
  assert.equal(frame(root, { x: 1, clip: () => .5 }), false);
});

test('the chase camera sees a rotated cracked panel until its own section gives way', () => {
  const { view, camera, frame } = setup(), root = new THREE.Group(), box = boxClipper();
  const parts = [{ id: 'side' }, { id: 'gate' }];
  const intact = [0, 0, 0, 0], gone = [1, 96, 0, -1], cracked = [.6, 74, 0, -1];
  view.mode = 'chase';
  function follow(hits) {
    const clip = (a, b, radius) => hits.get('gate')?.damage === 1 ? Infinity :
      box(a, b, radius, 1, 0, 1.6, Math.PI / 4, 4, 4, .08);
    assert.ok(frame(root, { clip, reduced: true }));
    return camera.position.z;
  }
  const blocked = follow(readFractures(parts, [...gone, ...cracked]));
  assert.ok(blocked > 2 && blocked < 2.6);
  assert.ok(follow(readFractures(parts, [...intact, ...gone])) > 3.8);
  view.reset();
  assert.equal(follow(readFractures(parts, [...intact, ...intact])), blocked);
  assert.throws(() => readFractures(parts, gone), /Incomplete/);
});

function mirrorRendererState() {
  return {
    shadowMap: { enabled: true, autoUpdate: true, needsUpdate: true }, xr: { enabled: true },
    target: null, face: 0, level: 0,
    getRenderTarget() { return this.target; },
    getActiveCubeFace() { return this.face; },
    getActiveMipmapLevel() { return this.level; },
    setRenderTarget(target, face = 0, level = 0) {
      this.target = target;
      this.face = face;
      this.level = level;
    },
  };
}

function scooterMirrors(high) {
  const root = new THREE.Group(), bars = new THREE.Group(), silver = new THREE.MeshBasicMaterial();
  root.position.set(4, -3.15, 325);
  root.rotation.y = -3.1;
  root.add(bars);
  const mirrors = [-1, 1].map(side => {
    const face = new THREE.Mesh(new THREE.CircleGeometry(.05), silver);
    face.position.set(side * .33, 1.28, -.44);
    face.rotation.y = -side * .09;
    bars.add(face);
    return { side, face };
  });
  const eye = new THREE.PerspectiveCamera(68, 16 / 9, .085, 790);
  eye.position.copy(root.localToWorld(new THREE.Vector3(0, 1.46, .32)));
  eye.rotation.y = root.rotation.y;
  const street = new THREE.Group(), scene = new THREE.Scene().add(street, root);
  const rig = rearViews(street, { root, mirrors }, high, high);
  const draws = [], screen = new THREE.WebGLCubeRenderTarget(16, { generateMipmaps: true });
  const renderer = {
    ...mirrorRendererState(),
    render() {
      assert.ok(!root.visible && !this.shadowMap.needsUpdate);
      assert.ok(!this.shadowMap.autoUpdate && !this.xr.enabled);
      assert.equal(this.getActiveCubeFace(), 0);
      assert.equal(this.getActiveMipmapLevel(), 0);
      draws.push(this.target);
    },
  };
  renderer.setRenderTarget(screen, 3, 1);
  function frame(tick, frozen = false) {
    draws.length = 0;
    const cameras = rig.prepare(eye, tick, frozen);
    rig.render(renderer, scene);
    assert.ok(root.visible && renderer.shadowMap.needsUpdate && renderer.target === screen);
    assert.ok(renderer.shadowMap.autoUpdate && renderer.xr.enabled);
    assert.equal(renderer.getActiveCubeFace(), 3);
    assert.equal(renderer.getActiveMipmapLevel(), 1);
    return cameras;
  }
  return { eye, root, bars, mirrors, rig, frame, draws, silver };
}

test('each mirror shows its own lane, upright and reversed relative to a look back', () => {
  const { root, bars, mirrors, frame, draws } = scooterMirrors(true);
  const cameras = frame(0);
  assert.equal(cameras.length, 2);
  for (const [i, { side, face }] of mirrors.entries()) {
    const project = (x, y) => root.localToWorld(new THREE.Vector3(x, y, 10)).project(cameras[i]);
    assert.ok(Math.abs(project(3 * side, 1).x) < .5);
    assert.ok(Math.abs(project(-3 * side, 1).x) > 1);
    const image = face.material.map;
    assert.equal(image, draws[i].texture);
    image.updateMatrix();
    const uv = p => image.transformUv(new THREE.Vector2(.5 + .5 * p.x, .5 + .5 * p.y));
    const middle = uv(project(2 * side, 1));
    assert.ok(uv(project(2 * side + .5, 1)).x > middle.x && uv(project(2 * side, 2)).y > middle.y);
  }
  const before = cameras[0].getWorldDirection(new THREE.Vector3());
  bars.rotation.y = .25;
  const after = frame(10, true)[0].getWorldDirection(new THREE.Vector3());
  assert.ok(before.angleTo(after) > .25, 'Steering did not turn the reflected view');
});

test('rear passes alternate under load, synchronize on pause and stop when out of view', () => {
  const { rig, root, eye, mirrors, frame, draws, silver } = scooterMirrors(false);
  frame(1);
  const [left, right] = draws;
  assert.ok(left && right && left !== right);
  for (const [tick, frozen, expected] of [[2, false, []], [9, false, [left]], [17, false, [right]],
    [18, true, [left, right]], [18, true, []], [0, false, [left, right]]]) {
    frame(tick, frozen);
    assert.deepEqual(draws, expected);
  }
  eye.rotation.y += Math.PI;
  assert.equal(frame(12).length, 0);
  assert.ok(!draws.length && mirrors.every(({ face }) => face.material === silver));
  eye.rotation.y -= Math.PI;
  root.visible = false;
  assert.equal(rig.prepare(eye, 20, false).length, 0);
  const disposed = new Set();
  for (const t of [left, right]) t.addEventListener('dispose', () => disposed.add(t));
  rig.dispose();
  assert.equal(disposed.size, 2);
});

test('the car mirror turns with the chassis and cannot reflect its own render target', t => {
  const street = new THREE.Group(), scooter = new THREE.Group();
  const scene = new THREE.Scene().add(street, scooter);
  street.position.y = -3.15;
  const rig = rearViews(street, { root: scooter, mirrors: [] }, false, false);
  t.after(() => rig.dispose());
  const eye = new THREE.PerspectiveCamera(63, 16 / 9, .085, 790);
  const mount = new THREE.Matrix4(), pane = street.children[0];
  const renderer = {
    ...mirrorRendererState(), draws: 0,
    render() {
      assert.ok(!pane.visible && this.target.texture === pane.material.map);
      assert.ok(!this.shadowMap.autoUpdate && !this.shadowMap.needsUpdate && !this.xr.enabled);
      this.draws++;
    },
  };
  for (const yaw of [0, 1.7]) {
    const point = new THREE.Vector3(17, 1.36, 317);
    mount.makeRotationY(yaw).setPosition(point);
    eye.rotation.y = yaw;
    eye.position.set(-.31, -.11, .58).applyMatrix4(mount).add(street.position);
    const [rear] = rig.prepare(eye, yaw * 60, false, mount);
    const behind = new THREE.Vector3(0, -.71, 16).applyMatrix4(mount).add(street.position).project(rear);
    assert.ok(Math.abs(behind.x) < .01 && Math.abs(behind.y) < .17 && Math.abs(behind.z) < 1);
    rig.render(renderer, scene);
    assert.ok(pane.visible && renderer.target === null && renderer.shadowMap.needsUpdate);
    assert.ok(renderer.shadowMap.autoUpdate && renderer.xr.enabled);
  }
  assert.equal(rig.prepare(eye, 117, false).length, 0);
  rig.render(renderer, scene);
  assert.ok(!pane.visible && renderer.draws === 2);
});

test('a parked flank reflects its own side of the street, even when a closer bonnet is visible', t => {
  const street = new THREE.Group(), probe = streetReflection(false);
  const { flankImage, flankOrigin } = probe.uniforms;
  t.after(probe.dispose);
  street.position.y = -3.15;
  street.updateMatrixWorld();
  const directions = [], original = new THREE.WebGLRenderTarget();
  t.after(() => original.dispose());
  const renderer = {
    extensions: { has: () => false },
    shadowMap: { needsUpdate: true }, target: original,
    getRenderTarget() { return this.target; },
    setRenderTarget(target) { this.target = target; },
    render(_, camera) {
      assert.notEqual(this.target, original);
      assert.equal(flankImage.value, null);
      assert.equal(flankOrigin.value.w, 0);
      directions.push(camera.getWorldDirection(new THREE.Vector3()));
    },
  };
  const side = new THREE.Matrix4(), nose = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  for (const x of [-4, 4]) {
    const eye = new THREE.Vector3(x, 1.5, 0);
    probe.begin();
    nose.setPosition(x / 2, 0, 0);
    if (x < 0) probe.offer(9, 5, eye, nose, 2, 1.5, 3.8);
    probe.offer(7, 17, eye, side, 2, 1.5, 4.3);
    if (x > 0) probe.offer(9, 5, eye, nose, 2, 1.5, 3.8);
    probe.render(renderer, null, street, 42, true);
    probe.render(renderer, null, street, 42, true);
    assert.ok(directions.at(-1).x * Math.sign(x) > .9);
    assert.ok(flankOrigin.value.x * Math.sign(x) > 1 && flankOrigin.value.y < -2);
    assert.equal(flankImage.value.type, THREE.UnsignedByteType);
    assert.ok(renderer.target === original && renderer.shadowMap.needsUpdate);
  }
  probe.begin();
  probe.render(renderer, null, street, 43, false);
  assert.equal(flankOrigin.value.w, 0);
  assert.equal(directions.length, 2);
});

test('the parked-car probe follows the bonnet and boot around a turn without seeing its own cabin', t => {
  const root = new THREE.Group(), probe = streetReflection(true);
  t.after(probe.dispose);
  const chassis = new THREE.Matrix4().makeRotationY(.8).setPosition(6, .3, -4);
  const along = new THREE.Vector3().setFromMatrixColumn(chassis, 2);
  const captured = [];
  const renderer = {
    extensions: { has: name => name === 'EXT_color_buffer_float' },
    shadowMap: { needsUpdate: true },
    getRenderTarget() { return null; },
    setRenderTarget(target) { this.target = target; },
    render(_, camera) {
      assert.equal(this.target.texture.type, THREE.HalfFloatType);
      const local = camera.position.clone().applyMatrix4(chassis.clone().invert());
      const bearing = camera.getWorldDirection(new THREE.Vector3()).dot(along);
      assert.ok(Math.abs(local.x) < .001 && Math.abs(local.z) > 2.25);
      assert.ok(bearing * Math.sign(local.z) > .94);
      captured.push(Math.sign(local.z));
    },
  };
  for (const z of [-4, -4, 4, 1]) {
    const eye = new THREE.Vector3(0, 1.5, z).applyMatrix4(chassis);
    probe.begin();
    probe.offer(2, z * z + .5, eye, chassis, 2, 1.5, 4.5);
    probe.render(renderer, null, root, 41, true);
  }
  assert.deepEqual(captured, [-1, 1]);
  assert.equal(probe.uniforms.flankOrigin.value.w, 0);
});
