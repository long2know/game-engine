import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false, optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());

test('near portraits join each eye to the blinking skin on both quality levels', async () => {
  const [{ eyes, pigments }, { cuts, portrait }] = await Promise.all(
    ['figures-mesh', 'figures-portrait'].map(name =>
      vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const point = new THREE.Vector3();
  for (const cut of cuts) for (const detail of [1, 2]) {
    const geometry = portrait(cut, detail);
    const { position, binding, uv, lift, part } = geometry.attributes;
    const irises = [], rims = [];
    for (let i = 0; i < position.count; i++) {
      const kind = pigments[binding.getW(i)];
      if (kind !== 'iris' && kind !== 'face') continue;
      point.fromBufferAttribute(position, i);
      assert.ok(Number.isFinite(point.lengthSq()), `Invalid ${cut} vertex`);
      if (kind === 'face') {
        assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1);
        if (binding.getY(i) === eyes.index && binding.getZ(i) === 255) rims.push({ p: point.clone(), i });
      } else if (binding.getX(i) === eyes.index) irises.push(point.clone());
    }
    // Only coincident edges fully bound to the eye stay sealed through a blink.
    for (const side of [-1, 1]) {
      const lid = rims.filter(({ p }) => Math.sign(p.x) === side && irises.some(q => p.distanceToSquared(q) < 1e-12));
      assert.ok(lid.length >= 20, `Separated ${cut} eye and lid`);
      for (const { i } of lid) {
        assert.equal(new THREE.Vector4().fromBufferAttribute(lift, i).lengthSq(), 0, `Brow unseals ${cut} eyelid`);
        assert.equal(point.fromBufferAttribute(part, i).lengthSq(), 0, `Mouth unseals ${cut} eyelid`);
      }
      const span = Math.max(...lid.map(({ p }) => p.y)) - Math.min(...lid.map(({ p }) => p.y));
      assert.ok(span > .005 && span < .015, `Invalid ${cut} eyelid opening`);
    }
    geometry.dispose();
  }
});

test('only nearby observers in front draw a pedestrian’s gaze, never a driver’s', async () => {
  const [{ createGait }, { head, rowWidth }] = await Promise.all(['figures-gait', 'figures-mesh'].map(name =>
    vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const row = new Float32Array(rowWidth * 4);
  const marks = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 3);
  const animate = createGait(row, marks);
  const pose = { id: 4, x: 11, y: 4, z: -2, yaw: Math.PI / 2 };
  function gaze(eye, poseName = 'stand') {
    marks.count = 0;
    const look = animate({ ...pose, pose: poseName }, 0, 0, 1, 1, 1, 0, undefined, false, eye);
    const headPose = new THREE.Matrix4().fromArray(row, head.index * 16);
    return { look, direction: new THREE.Vector3(0, 0, -1).transformDirection(headPose) };
  }
  const near = new THREE.Vector3(12, 5.65, -1.6);
  const first = gaze(near);
  assert.ok(first.look > .9 && first.direction.z > .18);
  assert.equal(gaze(new THREE.Vector3(10, 5.65, -1.6)).look, 0);
  assert.equal(gaze(new THREE.Vector3(21, 5.65, -1.6)).look, 0);
  assert.equal(gaze(near, 'drive').look, 0);
  assert.deepEqual(gaze(near), first);
  marks.geometry.dispose();
  marks.material.dispose();
  marks.dispose();
});

test('a tight group leaves space for the seated passenger and the wall, including after a replay seek', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths({ ground: () => 0, blocked: (x, z) => z > .25 || x < -.3 });
  paths.watch([0, 0], 0, 0);
  paths.watch([.2, .16], 0);
  paths.watch([.2, .2], 0);
  paths.walk([-2, .13], [5, .13], 2, .08);
  function sample(t) {
    const faces = [];
    paths.collect(faces, 3, 4, t, 20);
    assert.equal(faces.length, 5);
    const centers = faces.map(p => new THREE.Vector2(p.x, p.z));
    assert.deepEqual(centers[0], new THREE.Vector2(0, 0));
    for (const [i, center] of centers.entries()) {
      assert.ok(center.x >= -.3 && center.y <= .25);
      assert.ok(centers.slice(0, i).every(p => p.distanceTo(center) > .56));
    }
    return centers;
  }
  const first = sample(0);
  sample(10);
  assert.deepEqual(sample(0), first);
});

test('street and passenger batches share rest shapes without sharing live poses or disposal', async () => {
  const { createFigures } = await vite.ssrLoadModule('/web/src/games/vatican/rome/figures.ts');
  const street = new THREE.Group(), carriage = new THREE.Group(), eye = { x: 0, y: 1.6, z: 1 };
  const people = createFigures(street, true, 2), riders = createFigures(carriage, true, 1);
  const player = { id: 1, x: 0, y: 0, z: 0, yaw: 0 };
  people.begin(0, eye); people.place(player); people.end();
  riders.begin(0, eye); riders.place({ ...player, pose: 'sit' }); riders.end();
  const first = group => group.children[0].children.find(mesh => mesh.visible && mesh.geometry.attributes.person);
  const a = first(street), b = first(carriage);
  assert.ok(a.geometry.attributes.position.array === b.geometry.attributes.position.array);
  assert.notEqual(a.geometry.attributes.person.array, b.geometry.attributes.person.array);
  riders.dispose();
  people.begin(2, eye); people.place(player); people.place(player); people.end();
  assert.equal(a.geometry.instanceCount, 2);
  people.dispose();
});
