import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test, { after } from 'node:test';
import { gunzipSync } from 'node:zlib';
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

async function rig(t) {
  const [{ createGait, figureBreath }, { head, rowWidth, sides }] = await Promise.all(['figures-gait', 'figures-mesh'].map(name =>
    vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const row = new Float32Array(rowWidth * 4);
  const marks = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 3);
  const animate = createGait(row, marks);
  t.after(() => {
    marks.geometry.dispose();
    marks.material.dispose();
    marks.dispose();
  });
  const breath = {};
  return { row, head, sides, marks, breath, pose(p, index, seconds, height, build, hips, seed, ...args) {
    marks.count = 0;
    figureBreath(p, seconds, seed, breath);
    return animate(p, index, seconds, height, build, hips, seed, breath, ...args);
  } };
}

async function crowdAssets(t) {
  const { unpackCrowd } = await vite.ssrLoadModule('/web/src/games/vatican/rome/crowd.ts');
  const file = new URL('../../web/src/games/vatican/rome/citizens.bin', import.meta.url);
  const motion = unpackCrowd(Uint8Array.from(gunzipSync(await readFile(file))).buffer);
  const atlas = new THREE.Texture(), relief = new THREE.Texture();
  t.after(() => { atlas.dispose(); relief.dispose(); });
  return { ...motion, atlas, relief };
}

test('the rotating eyes stay on each face map, not a neighboring outfit', async t => {
  const { models } = await crowdAssets(t);
  for (const { meshes, name } of models) {
    const { region, uv, position } = meshes[1].attributes;
    for (const [channel, attribute] of Object.entries(meshes[1].attributes))
      assert.equal(attribute.count, position.count, `${name} ${channel} crosses its mesh boundary`);
    const tiles = new Set(), eyes = new Set();
    for (let i = 0; i < region.count; i++) {
      const part = region.getX(i);
      if (part !== 1 && part !== 3) continue;
      tiles.add(6 * Math.floor(uv.getY(i) * 6) + Math.floor(uv.getX(i) * 6));
      if (part === 3) eyes.add(Math.sign(position.getX(i)));
    }
    assert.equal(tiles.size, 1, `Split head map on ${name}`);
    assert.deepEqual(eyes, new Set([-1, 1]), name);
  }
});

test('each gaze starts at the source iris centre, including asymmetric eye spacing', async t => {
  const { models } = await crowdAssets(t);
  const centre = new THREE.Vector3(538.5, 1910, 0);
  for (const { name, meshes, clips } of models) {
    const { index, attributes: { region, uv, position, smile } } = meshes[1];
    const sample = t => (t * 6 % 1 * 64 - 1) * 2048 / 62;
    const eyes = new Set();
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      if (region.getX(a) !== 3) continue;
      const vertices = [a, index.getX(i + 1), index.getX(i + 2)];
      const triangle = new THREE.Triangle(...vertices.map(j => new THREE.Vector3(sample(uv.getX(j)), sample(uv.getY(j)))));
      if (!triangle.containsPoint(centre)) continue;
      const bary = triangle.getBarycoord(centre, new THREE.Vector3()).toArray();
      const painted = new THREE.Vector3();
      vertices.forEach((j, k) => painted.addScaledVector(new THREE.Vector3().fromBufferAttribute(position, j), bary[k]));
      const side = Math.sign(painted.x);
      const offset = k => Math.floor(smile.getComponent(a, k) / 256);
      const axis = new THREE.Vector3(side * clips.eye[0] + offset(0) / 32000,
        clips.eye[1] + offset(1) / 32000, clips.eye[2] + offset(2) / 4000);
      assert.ok(painted.distanceTo(axis) < .0002, `${name}: eye ${side} looks away in the neutral pose`);
      eyes.add(side);
    }
    assert.equal(eyes.size, 2, name);
  }
});

test('the neck and torso meet without a crack at the open collar', async t => {
  const { models } = await crowdAssets(t);
  const { meshes, clips } = models.find(m => m.name === 'Female_Adult_07');
  const { attributes: { position, region, links, weights }, index } = meshes[1];
  const body = new Map(), neck = [], boundary = new Set();
  for (let i = 0; i < index.count; i += 3) for (let j = 0; j < 3; j++) {
    const a = index.getX(i + j), b = index.getX(i + (j + 1) % 3);
    if (region.getX(a) !== 1) continue;
    if (!boundary.delete(`${b}/${a}`)) boundary.add(`${a}/${b}`);
  }
  const rim = new Set([...boundary].map(pair => Number(pair.split('/')[0])));
  for (let i = 0; i < position.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(position, i);
    if (region.getX(i) === 0) body.set(p.toArray().join(), i);
    else if (rim.has(i) && p.y < clips.eye[1] - .227 && Math.abs(p.x) < .034) neck.push(i);
  }
  assert.ok(neck.length > 2);
  for (const i of neck) {
    const j = body.get(new THREE.Vector3().fromBufferAttribute(position, i).toArray().join());
    assert.notEqual(j, undefined, `Open collar at vertex ${i}`);
    for (const attr of [links, weights])
      assert.deepEqual(new THREE.Vector4().fromBufferAttribute(attr, i), new THREE.Vector4().fromBufferAttribute(attr, j));
  }
});

test('a walker keeps their stride and shoes on the ground across detail changes and replay seeks', async t => {
  const { createFigures } = await vite.ssrLoadModule('/web/src/games/vatican/rome/figures.ts');
  const root = new THREE.Group(), people = createFigures(root, true, 1, await crowdAssets(t));
  t.after(() => people.dispose());
  const marks = root.getObjectByName('Roma / passi');
  function step(distance, seconds, range) {
    people.begin(seconds, { x: 0, y: 1.6, z: -range });
    people.place({ id: 7, x: 0, y: 0, z: -distance, yaw: 0, speed: 1.2, distance });
    people.end();
    const body = root.children[0].children.find(o => o.visible && o.geometry.attributes.links && o.layers.isEnabled(0));
    const feet = [];
    for (let i = 1; i < marks.count; i++) {
      const m = new THREE.Matrix4();
      marks.getMatrixAt(i, m);
      feet.push(new THREE.Vector3().setFromMatrixPosition(m));
    }
    assert.ok(feet.length && feet.every(p => Math.abs(p.y) < .015));
    return { name: body.name, faces: body.geometry.index.count, feet };
  }
  const start = step(.15, 1, 2), far = step(.15, 13, 23);
  assert.equal(start.name, far.name);
  assert.ok(far.faces < start.faces);
  assert.deepEqual(start.feet, far.feet);
  const next = step(.25, 1.1, 2);
  assert.ok(start.feet.some(a => next.feet.some(b => a.distanceTo(b) < .025)), 'Planted shoe slid with the root');
  assert.deepEqual(step(.15, 1, 2), start);
});

async function posedCrowd(t) {
  const { createCrowd } = await vite.ssrLoadModule('/web/src/games/vatican/rome/crowd.ts');
  const { default: cast } = await vite.ssrLoadModule('/web/src/games/vatican/rome/citizens.json');
  const art = await crowdAssets(t), { row, marks, pose, breath } = await rig(t);
  let model;
  const crowd = createCrowd(art, false, 1, marks, name => () => { model = art.models.find(m => m.name === name); });
  t.after(() => { crowd.material.dispose(); crowd.depth.dispose(); });
  const packed = crowd.rows.image.data;
  return (p, seed, seconds, observer, strap = 0) => {
    const reading = p.gesture === 'read' || p.gesture === 'guide';
    const attention = pose(p, 0, seconds, crowd.height(p, seed), 1, 1, seed, undefined, reading, observer, false, true);
    crowd.place(p, 0, seconds, seed, breath, 1, row, reading, attention, observer, strap);
    const world = new THREE.Matrix4().fromArray(packed, cast.joints.length * 8 + 12);
    function at(joint, point) {
      const i = 8 * cast.joints.indexOf(`Bip01_${joint}`);
      const q = new THREE.Quaternion().fromArray(packed, i);
      const d = new THREE.Quaternion().fromArray(packed, i + 4).multiply(q.clone().conjugate());
      point.applyQuaternion(q).addScaledVector(new THREE.Vector3(d.x, d.y, d.z), 2);
      // The skin shader scales each constrained grip about its own wrist.
      if (joint.includes('Finger')) {
        const grip = cast.joints.length * 8 + (joint.startsWith('L_') ? 48 : 44);
        if (packed[grip + 3]) point.lerp(new THREE.Vector3().fromArray(packed, grip), 1 - packed[grip + 3]);
      }
      return point.applyMatrix4(world);
    }
    return { bind: model.clips, mesh: model.meshes[1], at, row, height: crowd.height(p, seed) };
  };
}

test('a deeper breath lifts both shoulder sockets without dragging the planted feet', async t => {
  const skinned = await posedCrowd(t), procedural = await rig(t);
  const seed = .37;
  for (const likeness of [undefined, 0, 1]) for (const pose of ['stand', 'sit']) {
    function measure(seconds, effort) {
      const p = { id: 1, likeness, pose, x: 0, y: 0, z: 0, yaw: 0, effort };
      if (likeness === undefined) {
        procedural.pose(p, 0, seconds, 1, 1, 1, seed);
        const at = j => j.at.clone().applyMatrix4(new THREE.Matrix4().fromArray(procedural.row, 16 * j.index));
        return procedural.sides.map(({ shoulder, ankle }) => ({ shoulder: at(shoulder), ankle: at(ankle) }));
      }
      const { at, bind } = skinned(p, seed, seconds);
      return ['L', 'R'].map((side, i) => {
        const socket = new THREE.Vector3(...bind.arms[i].shoulder);
        const shoulder = at(`${side}_UpperArm`, socket.clone());
        assert.ok(shoulder.distanceTo(at(`${side}_Clavicle`, socket)) < .001, 'separated shoulder');
        return { shoulder, ankle: at(`${side}_Foot`, new THREE.Vector3(...bind.legs[i].ankle)) };
      });
    }
    const rises = [[], []];
    for (let i = 0; i < 60; i++) {
      const rest = measure(i / 10, 0), deep = measure(i / 10, 1);
      for (const [j, { shoulder, ankle }] of deep.entries()) {
        assert.ok(ankle.distanceTo(rest[j].ankle) < .0001);
        rises[j].push(shoulder.y - rest[j].shoulder.y);
      }
    }
    for (const side of rises) {
      assert.ok(Math.min(...side) < -.001 && Math.max(...side) > .001);
      assert.ok(side.every(v => Math.abs(v) < .01), 'exaggerated shrug');
    }
  }
});

test('the same blink and parted lips reach the procedural and skinned faces after a seek', async t => {
  const [{ createFigures, figureSeed }, { gazeOffset, detailOffset }, { default: cast }, { sampleBlink, sampleBreath }] = await Promise.all([
    vite.ssrLoadModule('/web/src/games/vatican/rome/figures.ts'),
    vite.ssrLoadModule('/web/src/games/vatican/rome/figures-mesh.ts'),
    vite.ssrLoadModule('/web/src/games/vatican/rome/citizens.json'),
    vite.ssrLoadModule('/web/src/engine/living-body.ts'),
  ]);
  const actor = { id: 7, x: 0, y: 0, z: 0, yaw: 0, effort: 1 };
  const seed = figureSeed(actor.id), times = Array.from({ length: 480 }, (_, i) => i / 60);
  const blink = times.find(s => sampleBlink(s, seed) === 1);
  const exhale = times.find(s => sampleBreath(s, seed, 0, 1, {}).exhale > .95 && !sampleBlink(s, seed));
  for (const art of [undefined, await crowdAssets(t)]) {
    const root = new THREE.Group(), people = createFigures(root, true, 1, art);
    t.after(() => people.dispose());
    function face(seconds, range) {
      people.begin(seconds, { x: 0, y: 1.6, z: range });
      people.place(actor);
      people.end();
      const body = root.children[0].children.find(m => m.visible && m.layers.isEnabled(0) &&
        (art ? m.geometry.attributes.links : m.material.name === 'Roma / abiti'));
      const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
      body.material.onBeforeCompile(shader);
      if (art) {
        const { data } = shader.uniforms.crowdPoses.value.image;
        const offset = cast.joints.length * 8 + 28;
        return { closure: data[offset], jaw: data[offset + 2] };
      }
      const { data } = shader.uniforms.figurePoses.value.image;
      return { closure: 1 - data[4 * gazeOffset + 2], jaw: data[4 * detailOffset] };
    }
    const shut = face(blink, 5), open = face(exhale, 5);
    assert.ok(shut.closure > .93 && open.closure < .35 && open.jaw > .12);
    if (art) assert.ok(face(blink, 25).closure > .93 && face(exhale, 25).jaw > .12);
    assert.deepEqual(face(blink, 5), shut);
  }
});

test('waiting visitors transfer weight without sliding the planted ankle or stretching a leg', async t => {
  const place = await posedCrowd(t);
  for (const id of [0, 1]) {
    const stance = { id, x: 0, y: 0, z: 0, yaw: 0, gesture: 'guide' };
    const hips = [], feet = [];
    for (let i = 0; i < 48; i++) {
      const { bind, at } = place(stance, .31, i * .3);
      const leg = bind.legs[0];
      const hip = at('L_Thigh', new THREE.Vector3(...leg.hip));
      const knee = at('L_Calf', new THREE.Vector3(...leg.knee));
      const foot = at('L_Foot', new THREE.Vector3(...leg.ankle));
      hips.push(hip.x);
      feet.push(foot);
      const span = new THREE.Vector3(...leg.hip).distanceTo(new THREE.Vector3(...leg.knee));
      assert.ok(Math.abs(hip.distanceTo(knee) / span - 1) < .05);
    }
    assert.ok(Math.max(...hips) - Math.min(...hips) > .085);
    assert.ok(feet.every(p => p.distanceTo(feet[0]) < .01));
  }
});

test('shortening a stride preserves the length of the shin and avoids a locked knee on landing', async t => {
  const place = await posedCrowd(t);
  for (const id of [0, 1]) for (const seed of [.2, .48]) {
    let least = Infinity, most = 0;
    for (let tick = 0; tick < 88; tick++) {
      const { at, bind, height } = place({ id, x: 0, y: 0, z: -tick / 50, yaw: 0, speed: 1.2, distance: tick / 50 },
        seed, tick / 60);
      const leg = bind.legs[0];
      const hip = at('L_Thigh', new THREE.Vector3(...leg.hip));
      const knee = at('L_Calf', new THREE.Vector3(...leg.knee));
      const ankle = at('L_Foot', new THREE.Vector3(...leg.ankle));
      const cuff = at('L_Calf', new THREE.Vector3(...leg.ankle));
      const gap = cuff.distanceTo(ankle);
      assert.ok(gap < .004, `Calf and boot separated by ${gap} m at tick ${tick} on rig ${id}`);
      const lower = ankle.sub(knee);
      const angle = lower.angleTo(knee.sub(hip));
      const shin = new THREE.Vector3(...leg.knee).distanceTo(new THREE.Vector3(...leg.ankle));
      assert.ok(Math.abs(lower.length() / (shin * height) - 1) < .02);
      least = Math.min(least, angle);
      most = Math.max(most, angle);
    }
    assert.ok(least > .116 && least < .45 && most > .85, `Knee range ${least} to ${most} for ${id}/${seed}`);
  }
});

test('a slow walker rolls onto the sole without a high kick on release', async t => {
  const place = await posedCrowd(t);
  for (const likeness of [2, 7]) {
    let peak = -Infinity, low = Infinity;
    const passing = [];
    for (let tick = 0; tick < 90; tick++) {
      const seconds = tick / 60, distance = 1.02 * seconds;
      const { at, bind } = place({ id: 8, likeness, x: 0, y: 0, z: -distance, yaw: 0,
        speed: 1.02, pace: 1.02, distance }, .24, seconds);
      const pivot = new THREE.Vector3(...bind.legs[0].ankle);
      const ankle = at('L_Foot', pivot.clone());
      const hip = at('L_Thigh', new THREE.Vector3(...bind.legs[0].hip));
      if (hip.z >= ankle.z && hip.z - ankle.z < .074) passing.push(ankle.y);
      const along = at('L_Foot', pivot.add(new THREE.Vector3(0, 0, .1))).sub(ankle).normalize();
      peak = Math.max(peak, along.y);
      low = Math.min(low, along.y);
    }
    assert.ok(peak > .04 && peak < .16, `Toe raised too far or never lifted: ${peak}`);
    assert.ok(low > -.8 && low < -.38, `Missing or exaggerated heel release: ${low}`);
    const rise = Math.max(...passing) - Math.min(...passing);
    assert.ok(rise > .025 && rise < .08, `Ankle rises ${rise} m as it passes the standing leg`);
  }
});

test('each knee takes the load after landing and straightens as the hip passes over the foot', async t => {
  const place = await posedCrowd(t);
  for (const likeness of [2, 7]) for (const [i, side] of ['L', 'R'].entries()) {
    const load = [], support = [];
    for (let tick = 0; tick < 90; tick++) {
      const seconds = tick / 60, distance = 1.02 * seconds;
      const { bind, at } = place({ id: 8, likeness, x: 0, y: 0, z: -distance, yaw: 0,
        speed: 1.02, pace: 1.02, distance }, .24, seconds);
      const leg = bind.legs[i];
      const hip = at(`${side}_Thigh`, new THREE.Vector3(...leg.hip));
      const knee = at(`${side}_Calf`, new THREE.Vector3(...leg.knee));
      const ankle = at(`${side}_Foot`, new THREE.Vector3(...leg.ankle));
      const ahead = hip.z - ankle.z;
      if (ankle.y > .112) continue;
      const flex = ankle.sub(knee).angleTo(knee.sub(hip));
      if (ahead > .055 && ahead < .139) load.push(flex);
      if (ahead < 0 && ahead > -.081) support.push(flex);
    }
    assert.ok(load.length && support.length, `No stance phase for ${likeness}/${side}`);
    const extension = Math.min(...support);
    assert.ok(extension < .182 && Math.max(...load) - extension > .09,
      `Stiff stance on ${likeness}/${side}: ${Math.max(...load)} to ${extension}`);
  }
});

test('walking carries the hips over each planted leg and turns the shoulders against the stride', async t => {
  const place = await posedCrowd(t);
  for (const likeness of [2, 7]) {
    const shift = [], turns = [];
    for (let i = 0; i < 90; i++) {
      const time = i / 60, speed = 1.02, distance = speed * time;
      const { at, bind } = place({ id: 1616, likeness, pose: 'stand', speed, pace: speed, distance,
        x: 0, y: 0, z: distance, yaw: Math.PI }, .24, time);
      const centres = ['L', 'R'].map((side, k) => ({
        foot: at(`${side}_Foot`, new THREE.Vector3(...bind.legs[k].ankle)),
        hip: at(`${side}_Thigh`, new THREE.Vector3(...bind.legs[k].hip)),
        arm: at(`${side}_UpperArm`, new THREE.Vector3(...bind.arms[k].shoulder)),
      }));
      const [a, b] = centres;
      const lift = b.foot.y - a.foot.y;
      if (Math.abs(lift) > .072) shift.push(Math.sign(lift) * (a.hip.x + b.hip.x) / 2);
      if (Math.abs(a.foot.z - b.foot.z) > .35) turns.push((a.hip.z - b.hip.z) * (a.arm.z - b.arm.z));
    }
    assert.ok(shift.length > 6 && Math.min(...shift) > .011, 'Hips stayed between the shoes during single support');
    assert.ok(turns.length > 8 && turns.filter(n => n < 0).length >= .8 * turns.length, 'Arms led with the same leg');
  }
});

test('the leading heel settles instead of sliding forward on contact', async t => {
  const place = await posedCrowd(t), last = [], slides = [[], []];
  for (let i = 0; i < 240; i++) {
    const seconds = i / 60, speed = 1.378, distance = speed * seconds;
    const { bind, at } = place({ id: 6, likeness: 6, x: 0, y: 0, z: -distance, yaw: 0, speed, distance }, .845, seconds);
    for (const [j, side] of ['L', 'R'].entries()) {
      const shoe = new THREE.Vector3(...bind.legs[j].ankle).add(new THREE.Vector3(0, -.099, -.037));
      const heel = at(`${side}_Foot`, shoe);
      if (last[j] && Math.max(heel.y, last[j].y) < .011)
        slides[j].push(Math.abs(heel.z - last[j].z));
      last[j] = heel;
    }
  }
  for (const travel of slides) {
    travel.sort((a, b) => a - b);
    assert.ok(travel.length > 40 && travel[Math.floor(travel.length * .95)] < .005);
  }
});

test('procedural figures keep each shoe and its contact shadow on the correct side of a curb', async t => {
  const { pose, row, sides, marks } = await rig(t);
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths({ ground: x => x > 1 ? .08 : 0, blocked: () => false });
  paths.watch([1, 320], 0);
  const people = [];
  paths.collect(people, 5, 320, 0, 20);
  const [p] = people;
  const m = new THREE.Matrix4();
  function sample() {
    pose(p, 0, .63, 1, 1, 1, .36);
    return sides.map(({ ankle, knee }, i) => {
      const shoe = m.fromArray(row, ankle.index * 16);
      const contact = ankle.at.clone().add(new THREE.Vector3(0, -.087, 0)).applyMatrix4(shoe);
      const socket = ankle.at.clone().applyMatrix4(shoe);
      assert.ok(Math.abs(contact.y - p.y - (contact.x > 1 ? .08 : 0)) < .0001);
      assert.ok(ankle.at.clone().applyMatrix4(m.fromArray(row, knee.index * 16)).distanceTo(socket) < .0001);
      marks.getMatrixAt(1 + i, m);
      assert.ok(Math.abs(m.elements[13] - contact.y - .009) < .0001);
      return contact;
    });
  }
  const [left, right] = sample();
  assert.ok(right.y - left.y > .079);
  pose({ ...p, pose: 'sit', ground() { assert.fail('Seat should not sample street'); } }, 0, 1, 1, 1, 1, .36);
  assert.deepEqual(sample(), [left, right]);
});

test('both walking rigs plant on a cross-slope and keep the downhill boot joined to the shin', async t => {
  const place = await posedCrowd(t);
  const { default: cast } = await vite.ssrLoadModule('/web/src/games/vatican/rome/citizens.json');
  const yaw = .83, dx = Math.sin(yaw), dz = -Math.cos(yaw);
  const ground = (x, z) => 2 + .16 * (dx * z - dz * x) + .082 * (dx * x + dz * z);
  for (const likeness of [2, 7]) {
    const loaded = [0, 0], shoes = [[], []];
    const { mesh } = place({ id: 8, likeness, x: 0, y: 0, z: 0, yaw }, .24, 0);
    const { position, links, weights } = mesh.attributes;
    for (let k = 0; k < position.count; k++) {
      if (position.getY(k) > .035 || weights.getX(k) !== 1) continue;
      const joint = cast.joints[links.getX(k)].slice('Bip01_'.length);
      shoes[Number(joint.startsWith('R'))].push({ joint, p: new THREE.Vector3().fromBufferAttribute(position, k) });
    }
    for (let tick = 0; tick < 88; tick++) {
      const seconds = tick / 60, speed = 1.02, distance = seconds * speed;
      const x = dx * distance, z = dz * distance, y = ground(x, z);
      const p = { id: 8, likeness, x, y, z, yaw, speed, distance, pace: speed };
      function feet(surface) {
        const { bind, at } = place({ ...p, ground: surface }, .24, seconds);
        return bind.legs.map(({ ankle }, j) => {
          const side = j ? 'R' : 'L', rest = new THREE.Vector3(...ankle);
          const foot = at(`${side}_Foot`, rest.clone());
          assert.ok(foot.distanceTo(at(`${side}_Calf`, rest.clone())) < .003, 'Boot detached');
          return Math.min(...shoes[j].map(({ joint, p }) => {
            const v = at(joint, p.clone());
            return v.y - (surface ? surface(v.x, v.z) : y);
          }));
        });
      }
      const flat = feet(), slope = feet(ground);
      for (let i = 0; i < 2; i++) {
        if (flat[i] > .009) continue;
        loaded[i]++;
        assert.ok(Math.abs(slope[i] - flat[i]) < .003, `Wrong sole height on rig ${likeness}: ${slope[i]}`);
      }
    }
    assert.ok(loaded.every(count => count > 12));
  }
});

test('the walk starts and brakes at the speed the root actually travels, including on the return leg', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths();
  paths.walk([0, 0], [3, -4], 1, 0);
  const [p] = paths.population(), duration = p.run / p.pace, leg = duration + p.delay;
  function at(t) {
    const people = [];
    paths.collect(people, 8, 1, t, 20);
    const [{ x, z, speed, distance }] = people;
    return { x, z, speed, distance };
  }
  assert.equal(at(0).distance, 0);
  for (const lap of [2, 3]) {
    const start = (lap - p.phase) * leg, end = start + duration;
    const mid = at(start + duration / 2);
    for (const t of [start + .1, start + .29, end - .32, end - .1]) {
      const point = at(t), a = at(t - .001), b = at(t + .001);
      const travelled = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(point.speed > 0 && point.speed < mid.speed);
      assert.ok(Math.abs(point.speed - travelled / .002) < .0001);
      assert.ok(Math.abs(b.distance - a.distance - travelled) < 1e-8);
    }
    assert.ok(Math.abs(at(end).distance - at(start).distance - p.run) < 1e-8);
    assert.deepEqual(at(end + .25), at(end + .53));
    assert.deepEqual(at(start + duration / 2), mid);
  }
});

test('one shoe stays loaded while the other steps out of or into a stop', async t => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const place = await posedCrowd(t), { pose, sides, row } = await rig(t);
  const paths = new Footpaths();
  paths.walk([0, 0], [0, -8], 2, 1.4);
  for (const [i, route] of paths.population().entries()) {
    const leg = route.run / route.pace + route.delay, start = (2 - route.phase) * leg;
    for (const likeness of [2, 7, undefined]) for (const direction of [-1, 1]) {
      const stop = direction > 0 ? start : start + route.run / route.pace;
      const sample = time => {
        const people = [];
        paths.collect(people, 5, 0, time, 25);
        if (likeness === undefined) {
          pose(people[i], 0, time, .94, 1, 1, .36);
          return sides.map(({ ankle }) => ankle.at.clone().applyMatrix4(new THREE.Matrix4().fromArray(row, ankle.index * 16)));
        }
        const { at, bind } = place({ ...people[i], likeness }, .36, time);
        return bind.legs.map(({ ankle }, j) => at(j ? 'R_Foot' : 'L_Foot', new THREE.Vector3(...ankle)));
      };
      const rest = sample(stop), travel = [0, 0], lift = [0, 0];
      for (let tick = 1; tick <= 14; tick++) {
        const feet = sample(stop + direction * tick / 60);
        for (const [j, foot] of feet.entries()) {
          travel[j] = Math.max(travel[j], foot.distanceTo(rest[j]));
          lift[j] = Math.max(lift[j], foot.y - rest[j].y);
        }
      }
      assert.ok(Math.min(...travel) < .02, `Both feet drifted at a stop: ${travel}`);
      assert.ok(Math.max(...lift) > .025, `Neither shoe cleared the pavement: ${lift}`);
    }
  }
});

test('the knees ease out of their resting angle at the first hint of forward motion', async t => {
  const { walkProgress } = await vite.ssrLoadModule('/web/src/engine/walking-path.ts');
  const place = await posedCrowd(t);
  const p = { id: 7, likeness: 7, x: 0, y: 0, z: 0, yaw: 0, pace: 1.42 };
  let previous;
  for (let frame = 0; frame <= 24; frame++) {
    const time = frame / 240;
    p.distance = walkProgress(time, 8, p.pace, p);
    p.z = -p.distance;
    const { at, bind } = place(p, .61, time);
    const knees = bind.legs.map(({ knee }, j) => at(j ? 'R_Calf' : 'L_Calf', new THREE.Vector3(...knee)));
    if (previous) assert.ok(knees.every((knee, j) => knee.distanceTo(previous[j]) < .012), `Knee popped at ${time}s`);
    previous = knees;
  }
});

test('walkers step through a reversal on alternate feet instead of spinning on both soles', async t => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const place = await posedCrowd(t);
  const paths = new Footpaths();
  paths.walk([0, 0], [0, -8], 2, 1.4);
  for (const [i, route] of paths.population().entries()) {
    const leg = route.run / route.pace + route.delay, end = (3 - route.phase) * leg;
    const sample = time => {
      const people = [];
      paths.collect(people, 5, 0, time, 25);
      const p = people[i];
      const { at, bind } = place({ ...p, likeness: i }, .36, time);
      return bind.legs.map(({ ankle }, j) => at(j ? 'R_Foot' : 'L_Foot', new THREE.Vector3(...ankle)));
    };
    const start = end - route.delay, from = sample(start);
    let last = from;
    const lifted = [0, 0];
    for (let frame = 1; frame <= 90; frame++) {
      const feet = sample(start + route.delay * frame / 90);
      const movement = feet.map((foot, j) => foot.distanceTo(last[j]));
      assert.ok(Math.min(...movement) < .005, `Both shoes slid on frame ${frame}: ${movement}`);
      for (const [j, foot] of feet.entries()) if (foot.y - from[j].y > .04) lifted[j]++;
      last = feet;
    }
    assert.ok(lifted.every(frames => frames > 3));
    assert.ok(last.every((foot, j) => foot.distanceTo(from[j]) > .1));
    assert.deepEqual(sample(start), from);
  }
});

test('a bent elbow keeps the swinging palm outside the jacket during a stroll', async t => {
  const place = await posedCrowd(t);
  for (let tick = 0; tick < 120; tick++) {
    const seconds = tick / 60, distance = seconds * 1.02;
    const { bind, at, height } = place({ id: 1825, likeness: 7, x: 0, y: 0, z: -distance, yaw: 0,
      speed: 1.02, distance }, .675, seconds);
    const waist = at('Pelvis', new THREE.Vector3(0, bind.legs[0].hip[1], 0));
    for (const [i, side] of ['L', 'R'].entries()) {
      const palm = at(`${side}_Finger2`, new THREE.Vector3(...bind.arms[i].fingers[2]));
      if (Math.abs(palm.z - waist.z) < .08 * height)
        assert.ok(Math.abs(palm.x - waist.x) > .205 * height, `Palm entered the vest at ${seconds}s`);
    }
  }
});

test('a tight walking turn plants each shoe on its own arc', async t => {
  const place = await posedCrowd(t), radius = .39;
  for (const id of [0, 1]) {
    const slide = [];
    let previous;
    for (let tick = 0; tick < 160; tick++) {
      const distance = tick / 60, yaw = -distance / radius;
      const { bind, at, height } = place({ id, likeness: id, speed: 1, distance, yaw, curvature: 1 / radius,
        x: radius * (Math.cos(yaw) - 1), y: 0, z: radius * Math.sin(yaw) }, .41, distance);
      const soles = bind.legs.map((leg, i) => {
        const centre = new THREE.Vector3(...leg.ankle).add(new THREE.Vector3(i ? -.017 : .017, -.049, .066));
        return at(i ? 'R_Foot' : 'L_Foot', centre);
      });
      if (previous) for (let i = 0; i < 2; i++) {
        if (Math.max(previous[i].y, soles[i].y) < height * .073)
          slide.push(previous[i].distanceTo(soles[i]));
      }
      previous = soles;
    }
    slide.sort((a, b) => a - b);
    assert.ok(slide.length > 30 && slide[Math.floor(slide.length * .9)] < .007, `Planted foot skated on rig ${id}`);
  }
});

test('walkers carry more weight into the same bend at a brisk pace without moving the stance shoe', async t => {
  const place = await posedCrowd(t);
  for (const likeness of [2, 7]) for (const curvature of [-2, 2]) {
    function sample(speed) {
      const { at, bind } = place({ id: 8, likeness, x: 0, y: 0, z: 0, yaw: Math.PI,
        speed, distance: .4, pace: 1.25, curvature }, .24, .41);
      const hip = at('Pelvis', new THREE.Vector3(0, bind.legs[0].hip[1], 0));
      const shoulders = bind.arms.map(({ shoulder }, i) =>
        at(i ? 'R_UpperArm' : 'L_UpperArm', new THREE.Vector3(...shoulder)));
      const feet = bind.legs.map(({ ankle }, i) => at(i ? 'R_Foot' : 'L_Foot', new THREE.Vector3(...ankle)));
      return { x: hip.x, lean: (shoulders[0].x + shoulders[1].x) / 2 - hip.x, feet };
    }
    const slow = sample(.78), brisk = sample(1.28);
    assert.ok((brisk.x - slow.x) * Math.sign(curvature) > .016);
    assert.ok((brisk.lean - slow.lean) * Math.sign(curvature) > .025);
    assert.ok(slow.feet.every((p, i) => p.distanceTo(brisk.feet[i]) < .001));
  }
});

test('an arm gesturing during a walk stays attached and keeps its full reach', async t => {
  const place = await posedCrowd(t);
  const heights = [];
  for (let frame = 0; frame < 180; frame++) {
    const seconds = frame / 30, distance = 1.29 * seconds;
    const { at, bind, height } = place({ id: 7, likeness: 7, gesture: 'chat', speed: 1.29, distance,
      x: 0, y: 0, z: -distance, yaw: 0, companion: { x: 1, z: -distance - .4 } }, .69, seconds);
    const arm = bind.arms[1];
    const wrist = at('R_Hand', new THREE.Vector3(...arm.wrist));
    const elbow = at('R_Forearm', new THREE.Vector3(...arm.elbow));
    const palm = at('R_Finger1', new THREE.Vector3(...arm.fingers[1]));
    const span = new THREE.Vector3(...arm.elbow).distanceTo(new THREE.Vector3(...arm.wrist));
    const length = new THREE.Vector3(...arm.wrist).distanceTo(new THREE.Vector3(...arm.fingers[1]));
    assert.ok(Math.abs(wrist.distanceTo(elbow) / height - span) < .004);
    assert.ok(Math.abs(wrist.distanceTo(palm) / height - length) < .003);
    heights.push(wrist.y);
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > .1);
});

test('a greeting lifts the hand, releases back to idle and can be sought without a pose jump', async t => {
  const place = await posedCrowd(t);
  for (const id of [0, 1]) {
    const visitor = { id, x: 0, y: 0, z: 0, yaw: 0, gesture: 'wave' };
    function wrist(seconds) {
      const { at, bind } = place(visitor, .17, seconds);
      return at('R_Hand', new THREE.Vector3(...bind.arms[1].wrist));
    }
    const samples = Array.from({ length: 321 }, (_, i) => wrist(i / 20));
    const peak = samples.findIndex(p => p.y > 1.5);
    assert.ok(peak >= 0 && samples.slice(peak).some(p => p.y < 1));
    for (let i = 1; i < samples.length; i++)
      assert.ok(samples[i].distanceTo(samples[i - 1]) < .22, `Discontinuous greeting at ${i / 20}s`);
    assert.deepEqual(wrist(peak / 20), samples[peak]);
  }
});

test('the subject of a photo waves while the other visitor is aiming, not while checking the screen', async t => {
  const [{ pair }, { photoAim }] = await Promise.all(['figures', 'figures-gait'].map(name =>
    vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const place = await posedCrowd(t);
  const subject = { id: 4, pose: 'stand', gesture: 'wave', x: 0, y: 0, z: 0, yaw: 0 };
  pair(subject, { id: 33, x: 0, z: -3, gesture: 'photo' });
  let greetings = 0;
  for (let frame = 0; frame < 140; frame++) {
    const time = frame / 10;
    const { at, bind } = place(subject, .27, time);
    const hand = at('R_Hand', new THREE.Vector3(...bind.arms[1].wrist));
    if (hand.y > 1.5) {
      assert.ok(photoAim(time, subject.companion.photographer) > .5);
      greetings++;
    }
  }
  assert.ok(greetings > 2);
});

test('the photographer waits for their friend to return to the mark before taking a picture', async () => {
  const [{ Footpaths }, { photoAim }] = await Promise.all([
    vite.ssrLoadModule('/web/src/games/vatican/visitors.ts'),
    vite.ssrLoadModule('/web/src/games/vatican/rome/figures-gait.ts'),
  ]);
  const people = new Footpaths();
  people.photograph([2, 0], [-2, -3]);
  const [, subject] = people.population();
  const leg = subject.run / subject.pace + subject.delay;
  const start = (2 - subject.phase) * leg;
  function poseAt(t) {
    const out = [];
    people.collect(out, 0, 5, t, 20);
    const [camera, friend] = out;
    const gap = Math.hypot(camera.x - friend.x, camera.z - friend.z);
    const aim = photoAim(t, friend.companion.photographer, camera.portrait);
    const facing = (camera.x - friend.x) * Math.sin(friend.yaw) - (camera.z - friend.z) * Math.cos(friend.yaw);
    return { aim, gap, facing, speed: friend.speed };
  }
  const together = poseAt(start + leg - 2);
  assert.ok(together.gap < 1.1 && together.aim === 0 && together.speed === 0);
  const posed = poseAt(start + 2 * leg - 2.8);
  assert.ok(posed.aim > .94 && posed.gap > 4.9 && posed.facing > 4.9 && posed.speed === 0);
  for (let t = start; t < start + 2 * leg; t += 1 / 30) {
    const { aim, speed } = poseAt(t);
    if (speed > .1) assert.equal(aim, 0);
  }
  assert.deepEqual(poseAt(start + leg - 2), together);
});

test('the free hand of a traveller curls inward with the thumb facing forward', async t => {
  const place = await posedCrowd(t);
  for (const id of [0, 1]) for (const side of [-1, 1]) for (const time of [0, 3, 8, 14]) {
    const { at, bind } = place({ id, x: 0, y: 0, z: 0, yaw: 0, pose: 'stand',
      suitcase: { x: side * .39, y: .928, z: -.23, side } }, .31, time);
    const free = side > 0 ? 'L' : 'R', arm = bind.arms[side > 0 ? 0 : 1];
    const joint = (k, j) => at(`${free}_Finger${k}${j || ''}`, new THREE.Vector3().fromArray(arm.fingers[k], j * 3));
    assert.ok((joint(2, 2).x - joint(2, 0).x) * side > .004);
    assert.ok(joint(0, 2).z < joint(4, 2).z);
  }
});

test('a waiting traveller acknowledges a nearby observer without letting go of the bag', async t => {
  const place = await posedCrowd(t);
  const p = { id: 1588, likeness: 10, pose: 'stand', x: 7.21, y: .8, z: -3.21, yaw: -1.29,
    suitcase: { x: 6.877, y: 1.71, z: -2.841, side: -1 } };
  const eye = new THREE.Vector3(6.51, 2.45, -3.38);
  function hands(time, observer) {
    const { bind, at } = place(p, .363, time, observer);
    return bind.arms.map((arm, i) => at(i ? 'R_Hand' : 'L_Hand', new THREE.Vector3(...arm.wrist)));
  }
  const [caseHand, raised] = hands(2, eye);
  const [same, lowered] = hands(2);
  assert.ok(caseHand.distanceTo(same) < .001);
  assert.ok(raised.y > lowered.y + .32 && hands(4, eye)[1].y < raised.y - .32);
  assert.deepEqual(hands(2, eye), [caseHand, raised]);
});

test('listeners turn without folding the hand back across their sleeve', async t => {
  const place = await posedCrowd(t);
  for (const seed of [.122, .882]) for (const seconds of [0, 3, 8]) {
    const { bind, at } = place({ id: 3, pose: 'stand', gesture: 'listen', x: 0, y: 0, z: 0, yaw: 0,
      companion: { x: -1, z: -.47 } }, seed, seconds);
    for (const [i, side] of ['L', 'R'].entries()) {
      const arm = bind.arms[i];
      const elbow = at(`${side}_Forearm`, new THREE.Vector3(...arm.elbow));
      const wrist = at(`${side}_Hand`, new THREE.Vector3(...arm.wrist));
      const middle = at(`${side}_Finger2`, new THREE.Vector3().fromArray(arm.fingers[2]));
      const bend = middle.sub(wrist).angleTo(wrist.sub(elbow));
      assert.ok(bend < .95, `Wrist bent ${bend} radians at ${seconds}s`);
    }
  }
});

test('the two skinned rigs keep the solved grip on both suitcase handles', async t => {
  const place = await posedCrowd(t);
  const { caseRail } = await vite.ssrLoadModule('/web/src/games/vatican/rome/figures-clothing-hands.ts');
  for (const id of [0, 1]) for (const s of [-1, 1]) for (const seconds of [0, 4, 9, 11]) {
    const direction = seconds === 11 ? 1 : -1;
    const grip = new THREE.Vector3(7.21 + direction * .333, .8 + (s < 0 ? .91 : .968), direction * .369 * s);
    const p = { id, x: 7.21, y: .8, z: 0, yaw: direction * (s < 0 ? 1.29 : 1.97), suitcase: { side: s, ...grip } };
    const seed = id ? .16 : .71;
    const { bind: rig, at } = place(p, seed, seconds);
    const bind = rig.arms[Number(s > 0)];
    const palm = new THREE.Vector3(-s * .043, -.056, 0)
      .applyQuaternion(new THREE.Quaternion().fromArray(bind.align).invert()).add(new THREE.Vector3(...bind.wrist));
    at(s < 0 ? 'L_Hand' : 'R_Hand', palm);
    assert.ok(palm.distanceTo(grip) < .01, `Lost contact: ${id}, hand ${s} at ${seconds}s`);
    for (let k = 0; k < bind.fingers.length; k++) {
      const joint = j => at(`${s < 0 ? 'L' : 'R'}_Finger${k}${j}`,
        new THREE.Vector3().fromArray(bind.fingers[k], 3 * j)).sub(grip);
      const middle = joint(1), tip = joint(2);
      const side = k ? direction : -direction;
      assert.ok(side * middle.x > caseRail.width / 2 && side * tip.x > caseRail.width / 2,
        `Finger ${k} crossed the luggage rail`);
      assert.ok(tip.y < 0 && tip.y > -caseRail.height, `Finger ${k} missed the underside of the handle`);
    }
  }
});

test('a passenger can adjust their grip along a diagonal case handle without losing it', async t => {
  const place = await posedCrowd(t), turn = -.67;
  const { caseRail } = await vite.ssrLoadModule('/web/src/games/vatican/rome/figures-clothing-hands.ts');
  const grip = { side: 1, x: .285, y: .957, z: .341, turn };
  const toRail = new THREE.Matrix4().makeRotationY(turn).setPosition(grip.x, grip.y, grip.z).invert();
  for (const likeness of [0, 1]) {
    const along = [];
    let curled = 0, resting = 0;
    for (let i = 0; i < 32; i++) {
      const { bind, at } = place({ id: 37, likeness, x: 0, y: 0, z: 0, yaw: 1.39,
        pose: 'stand', suitcase: grip }, .43, i / 4);
      const fingers = bind.arms[1].fingers;
      const pad = k => at(`R_Finger${k}2`, new THREE.Vector3().fromArray(fingers[k], 6)).applyMatrix4(toRail);
      const thumb = pad(0), middle = pad(2);
      assert.ok(thumb.x < -.018 && middle.x > .018 && middle.x < .031 && middle.y < 0);
      assert.ok(Math.max(Math.abs(thumb.z), Math.abs(middle.z)) < .1);
      // A knuckle can pass the contact check with every fingertip hanging straight down.
      const wrapped = [1, 2, 3, 4].filter(k => {
        const tip = new THREE.Vector3().fromArray(fingers[k], 6);
        const last = tip.clone().sub(new THREE.Vector3().fromArray(fingers[k], 3)).setLength(.02);
        at(`R_Finger${k}2`, tip.add(last)).applyMatrix4(toRail);
        if (k === 1 && Math.abs(tip.x) < caseRail.width / 2) {
          assert.ok(Math.abs(tip.y) > caseRail.height / 2, 'Index cut through the handle');
          if (tip.y > 0 && tip.y < .038) resting++;
        }
        return Math.abs(tip.x) < caseRail.width / 2 && tip.y < -caseRail.height / 2;
      });
      assert.ok(wrapped.includes(2) && wrapped.includes(3));
      if (wrapped.length === 4) curled++;
      along.push(middle.z);
    }
    assert.ok(curled > along.length / 2, 'The outside fingers never settle around the rail');
    assert.ok(resting > 0, 'Index never came to rest along the top of the grip');
    assert.ok(Math.max(...along) - Math.min(...along) > .03);
  }
});

test('the Express passenger pinches the ticket in one hand while the other stays on the roller', async t => {
  const place = await posedCrowd(t);
  const [{ sides }, { rollerPose }, { figureSeed }] = await Promise.all(['figures-mesh', 'transit/coach-cabin', 'figures']
    .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const origin = { x: -.61, y: .8, z: -.115 };
  const { suitcase: grip, handle, move } = rollerPose(origin);
  const p = { id: 37, likeness: 11, ...origin, yaw: 1.39, gesture: 'ticket', suitcase: grip };
  const seed = figureSeed(p.id), heights = [], grips = [];
  for (const t of [0, 1, 2, 3, 4, 0]) {
    const centreOfRail = new THREE.Vector3(...handle).applyMatrix4(move(t + 41 * seed));
    grips.push(centreOfRail);
    const { at, bind, row } = place(p, seed, t);
    const { hand } = sides[0];
    const paper = new THREE.Matrix4().fromArray(row, 16 * hand.index)
      .multiply(new THREE.Matrix4().makeTranslation(...hand.at.toArray()));
    const centre = new THREE.Vector3().setFromMatrixPosition(paper);
    heights.push(centre.y);
    const facing = new THREE.Vector3(0, 0, -1).transformDirection(paper);
    const eye = at('Head', new THREE.Vector3(0, bind.eye[1], bind.eye[2]));
    assert.ok(facing.angleTo(eye.sub(centre)) < .4);
    paper.invert();
    const pad = k => at(`L_Finger${k}2`, new THREE.Vector3().fromArray(bind.arms[0].fingers[k], 6)).applyMatrix4(paper);
    assert.ok(pad(0).z < -.007 && pad(1).z > .007 && Math.abs(pad(1).y) < .03);
    const finger = at('R_Finger22', new THREE.Vector3().fromArray(bind.arms[1].fingers[2], 6));
    assert.ok(finger.distanceTo(centreOfRail) < .072);
    const arm = bind.arms[1];
    const elbow = at('R_Forearm', new THREE.Vector3(...arm.elbow));
    const wrist = at('R_Hand', new THREE.Vector3(...arm.wrist));
    const middle = at('R_Finger2', new THREE.Vector3().fromArray(arm.fingers[2]));
    const joint = at('R_Finger21', new THREE.Vector3().fromArray(arm.fingers[2], 3));
    assert.ok(middle.clone().sub(wrist).angleTo(wrist.sub(elbow)) < .65, 'Roller bent the wrist sideways');
    assert.ok(joint.clone().sub(middle).angleTo(finger.sub(joint)) > .31, 'Only the tip curled around the roller');
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > .19);
  assert.ok(grips[0].distanceTo(grips[4]) > .1);
  assert.deepEqual(grips[0], grips.at(-1));
});

test('both driver rigs stay on the steering and pedal targets on a banked street and through transfer', async t => {
  const place = await posedCrowd(t);
  const { sides } = await vite.ssrLoadModule('/web/src/games/vatican/rome/figures-mesh.ts');
  for (const id of [2000, 2001]) {
    const driver = { id, x: -8.7, y: -1.3, z: 307, yaw: 1.7, pitch: -.08, lean: .17 };
    for (const phase of [{ pose: 'drive', steer: -.39 }, { pose: 'drive', steer: .27 }, { pulled: .45 }]) {
      const { bind, at, row } = place({ ...driver, ...phase }, .52, .7);
      const target = joint => joint.at.clone().applyMatrix4(new THREE.Matrix4().fromArray(row, joint.index * 16));
      for (const [i, side] of ['L', 'R'].entries()) {
        const hand = at(`${side}_Hand`, new THREE.Vector3(...bind.arms[i].wrist));
        const ankle = at(`${side}_Foot`, new THREE.Vector3(...bind.legs[i].ankle));
        assert.ok(hand.distanceTo(target(sides[i].hand)) < .001, `${side} wrist left its target`);
        assert.ok(ankle.distanceTo(target(sides[i].ankle)) < .001, `${side} foot left its target`);
        if (phase.pose === 'drive') {
          const arm = bind.arms[i], leg = bind.legs[i];
          const check = (point, first, last) => {
            const pivot = joint => at(`${side}_${joint}`, new THREE.Vector3(...point));
            assert.ok(pivot(first).distanceTo(pivot(last)) < .002, `${side} gap between ${first} and ${last}`);
          };
          check(arm.shoulder, 'Clavicle', 'UpperArm');
          check(arm.elbow, 'UpperArm', 'Forearm');
          check(arm.wrist, 'Forearm', 'Hand');
          check(leg.knee, 'Thigh', 'Calf');
          check(leg.ankle, 'Calf', 'Foot');
        }
      }
    }
  }
});

test('the horse folds its legs fore and aft and keeps planted hooves fixed on uneven ground', async t => {
  const [{ createHorse }, { HorseForm }] = await Promise.all(['horse', 'horse-mesh'].map(name =>
    vite.ssrLoadModule(`/web/src/games/vatican/rome/country/${name}.ts`)));
  const horse = createHorse(false), mesh = horse.root.children[0], { legs } = new HorseForm(false);
  t.after(() => { mesh.geometry.dispose(); mesh.material.dispose(); });
  const at = (p, bone) => p.clone().applyMatrix4(mesh.skeleton.bones[bone.slot].matrixWorld);
  function fold(a, b, c) {
    const axis = c.clone().sub(a), bend = b.clone().sub(a);
    assert.ok(Math.abs(bend.x - axis.x * bend.dot(axis) / axis.lengthSq()) < 1e-6, 'Joint flared sideways');
    return Math.sign(bend.cross(axis).x);
  }
  const ground = (x, z) => .04 * Math.sin(4 * x + 3 * z);
  for (const speed of [1.4, 4.7, 11]) {
    const planted = [];
    for (let i = 0; i < 90; i++) {
      const seconds = i / 60, distance = speed * seconds;
      horse.root.position.set(0, ground(0, -distance), -distance);
      horse.update(seconds, distance, speed, 0, true, ground);
      for (const [j, l] of legs.entries()) {
        const origin = at(l.origin, l.upper), bend = at(l.bend, l.lower);
        const joint = at(l.joint, l.cannon), fetlock = at(l.fetlock, l.pastern);
        assert.equal(fold(origin, bend, fetlock), l.front ? 1 : -1, 'Elbow back, stifle forward');
        assert.equal(fold(bend, joint, fetlock), l.front ? -1 : 1, 'Carpus forward, hock back');
        assert.ok(at(l.bend, l.upper).distanceTo(bend) < 1e-6);
        assert.ok(at(l.joint, l.lower).distanceTo(joint) < 1e-6);
        assert.ok(at(l.fetlock, l.cannon).distanceTo(fetlock) < 1e-6);
        assert.ok(at(l.coronet, l.pastern).distanceTo(at(l.coronet, l.hoof)) < 1e-6);
        const sole = at(l.sole, l.hoof);
        assert.ok(sole.distanceTo(horse.hooves[j]) < 1e-6);
        sole.applyMatrix4(horse.root.matrix);
        const clearance = sole.y - ground(sole.x, sole.z);
        assert.ok(clearance >= -1e-6, 'Hoof below ground');
        if (clearance < 1e-6 && planted[j]) assert.ok(sole.distanceTo(planted[j]) < 1e-6, 'Planted hoof slid');
        planted[j] = clearance < 1e-6 ? sole : null;
      }
    }
  }
});

test('the rider follows the moving saddle, reins and stirrups on a banked trail', async t => {
  const { row, sides, pose } = await rig(t);
  const { createHorse } = await vite.ssrLoadModule('/web/src/games/vatican/rome/country/horse.ts');
  const horse = createHorse(true);
  const mesh = horse.root.children[0];
  t.after(() => { mesh.geometry.dispose(); mesh.material.dispose(); });
  const { root } = horse;
  root.position.set(-3, 4, 680);
  root.rotation.set(.13, -.9, -.06, 'YXZ');
  const contact = (joint, y, z) => joint.at.clone().add(new THREE.Vector3(0, y, z))
    .applyMatrix4(new THREE.Matrix4().fromArray(row, 16 * joint.index));
  for (const speed of [1.4, 4.7, 11]) {
    let lowest = Infinity, highest = -Infinity;
    for (let i = 0; i < 60; i++) {
      const steer = Math.sin(i * .12);
      horse.update(i / 60, speed * i / 60, speed, steer);
      pose({ id: 0, player: true, x: -3, y: 4, z: 680, yaw: .9, pitch: .13, lean: -.06,
        speed, steer, saddle: horse }, 0, i / 60, 1, 1, 1, .02);
      for (const [j, { hand, ankle }] of sides.entries()) {
        const palm = contact(hand, -.068, 0), boot = contact(ankle, -.087, -.108);
        assert.ok(palm.distanceTo(horse.grips[j].clone().applyMatrix4(root.matrix)) < .002);
        assert.ok(boot.distanceTo(horse.stirrups[j].clone().applyMatrix4(root.matrix)) < .002);
      }
      lowest = Math.min(lowest, horse.seat.y);
      highest = Math.max(highest, horse.seat.y);
    }
    assert.ok(highest - lowest > .015, `No saddle travel at ${speed} m/s`);
  }
});

test('the steering grip stays on both sides of the rim as the wheel turns', async t => {
  const { row, sides, pose } = await rig(t);
  const [{ Pattern, pigments }, { drivingHand }] = await Promise.all(['figures-mesh', 'figures-clothing-hands']
    .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  for (const side of sides) {
    const b = new Pattern(2);
    drivingHand(b, side);
    const g = b.geometry();
    t.after(() => g.dispose());
    const { position, binding } = g.attributes;
    let released = 0, holding = 0, thumbTravel = 0, tipTravel = 0;
    for (const steer of [-.32, 0, .32]) for (const seconds of [1, 4]) {
      pose({ id: 0, x: 0, y: 0, z: 0, yaw: 0, pose: 'drive', player: true, steer }, 0, seconds, 1, 1, 1, .02);
      const wheel = new THREE.Matrix4().makeRotationX(-.34).multiply(new THREE.Matrix4().makeRotationZ(-2 * steer));
      wheel.setPosition(0, .935, -.555).invert();
      const joints = new Map([side.hand, side.elbow, side.fingers, side.thumb, side.indexTip, side.thumbTip]
        .map(({ index }) => [index, new THREE.Matrix4().fromArray(row, 16 * index).premultiply(wheel)]));
      const p = new THREE.Vector3(), q = new THREE.Vector3(), rigid = new THREE.Vector3();
      let front = false, back = false;
      for (let i = 0; i < position.count; i++) {
        const base = binding.getX(i), joint = binding.getY(i);
        if (binding.getW(i) !== pigments.indexOf('skin') || base === side.elbow.index) continue;
        p.fromBufferAttribute(position, i).applyMatrix4(joints.get(base));
        q.fromBufferAttribute(position, i).applyMatrix4(joints.get(joint));
        if (joint === side.thumbTip.index || joint === side.indexTip.index)
          tipTravel = Math.max(tipTravel, p.distanceTo(q) * binding.getZ(i) / 255);
        p.lerp(q, binding.getZ(i) / 255);
        const travel = p.distanceTo(rigid.fromBufferAttribute(position, i).applyMatrix4(joints.get(side.hand.index)));
        if (joint === side.thumb.index || joint === side.thumbTip.index) thumbTravel = Math.max(thumbTravel, travel);
        else if (joint === side.fingers.index || joint === side.indexTip.index) {
          if (steer === 0) released = Math.max(released, travel);
          else holding = Math.max(holding, travel);
        }
        const d = Math.hypot(Math.hypot(p.x, p.y) - .17, p.z);
        assert.ok(d > .014 && p.x * side.s > .05, `Grip at ${steer} rad: ${d} m from rim axis on ${side.s}`);
        if (d < .021) {
          front ||= p.z > .008;
          back ||= p.z < -.008;
        }
      }
      assert.ok(front && back, `Open grip at ${steer} radians`);
    }
    assert.ok(released > .005 && holding < released * .5, 'Grip did not tighten on turn-in');
    assert.ok(thumbTravel > .005 && thumbTravel < .029, 'The thumb must shift without leaving the rim');
    assert.ok(tipTravel > .003, 'Pads must curl relative to their knuckles');
  }
});

test('the driver repositions one wrist at a time when coasting and braces both on a turn', async t => {
  const { row, sides, pose } = await rig(t);
  const car = { id: 0, x: 0, y: 0, z: 0, yaw: 0, pose: 'drive', player: true };
  function hands(seconds, steer) {
    pose({ ...car, steer }, 0, seconds, 1, 1, 1, .02);
    return sides.map(({ hand }) => hand.at.clone().applyMatrix4(new THREE.Matrix4().fromArray(row, hand.index * 16)));
  }
  function movement(steer) {
    const samples = Array.from({ length: 48 }, (_, i) => hands(.18 * i, steer));
    return sides.map((_, i) => Math.max(...samples.map(pair => pair[i].distanceTo(samples[0][i]))));
  }
  const loose = movement(0), tight = movement(.36);
  assert.ok(loose.every((distance, i) => distance > .04 && distance > 2 * tight[i]));
  const first = hands(0, 0);
  let previous = first;
  const shifts = new Set();
  for (let i = 1; i <= 48; i++) {
    const current = hands(i * .18, 0);
    const shifting = current.map((p, side) => p.distanceTo(previous[side]) > .01);
    assert.ok(!shifting.every(Boolean), 'Both wrists slid at once');
    if (shifting.some(Boolean)) shifts.add(shifting.indexOf(true));
    previous = current;
  }
  assert.equal(shifts.size, 2);
  assert.deepEqual(hands(0, 0), first);
});

test('seated hands follow the knees on a forward lean and meet in the lap when folded', async t => {
  const place = await posedCrowd(t);
  for (const id of [0, 1]) for (const seconds of [0, 9, 22]) {
    const passenger = { id, x: 4, y: .8, z: -3, yaw: -1.08, pose: 'sit' };
    const { bind, at } = place({ ...passenger, gesture: 'lean' }, .32, seconds);
    for (const [i, side] of ['L', 'R'].entries()) {
      const wrist = at(`${side}_Hand`, new THREE.Vector3(...bind.arms[i].wrist));
      const knee = at(`${side}_Calf`, new THREE.Vector3(...bind.legs[i].knee));
      const rise = wrist.y - knee.y;
      assert.ok(rise > .08 && rise < .19 && wrist.distanceTo(knee) < .204, `${side} wrist left knee at ${seconds}s`);
    }
    const folded = place({ ...passenger, gesture: 'fold' }, .32, seconds);
    const palms = ['L', 'R'].map((side, i) =>
      folded.at(`${side}_Finger2`, new THREE.Vector3().fromArray(folded.bind.arms[i].fingers[2])));
    assert.ok(palms[0].distanceTo(palms[1]) < .095 && Math.abs(palms[0].y - palms[1].y) > .02);
  }
});

test('both thumbs stay on the screen side of a moving phone while the fingers wrap around its back', async t => {
  const place = await posedCrowd(t);
  const [{ sides }, { phoneCentre, phoneAngle }] = await Promise.all(['figures-mesh', 'figures-clothing-hands']
    .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  for (const id of [0, 1]) for (const seconds of [0, 1.8, 7]) {
    const p = { id, x: 7.47, y: .8, z: .86, yaw: -1.61, pose: 'sit', gesture: 'read' };
    const { bind, at, row } = place(p, .325, seconds);
    const { hand } = sides[1];
    const phone = new THREE.Matrix4().fromArray(row, 16 * hand.index)
      .multiply(new THREE.Matrix4().makeTranslation(...hand.at.toArray()))
      .multiply(new THREE.Matrix4().makeRotationX(phoneAngle).setPosition(...phoneCentre)).invert();
    for (const [i, side] of ['L', 'R'].entries()) {
      const pad = k => at(`${side}_Finger${k}2`, new THREE.Vector3().fromArray(bind.arms[i].fingers[k], 6))
        .applyMatrix4(phone);
      assert.ok(pad(0).x < -.005 && pad(2).x > .005);
      assert.ok(Math.abs(pad(0).y) < .04 && Math.abs(pad(2).y) < .04);
    }
  }
});

test('reaching for the display rolls the shoulder forward without separating it from the collar', async t => {
  const place = await posedCrowd(t);
  for (const likeness of [0, 1]) {
    function shoulder(gesture) {
      const { bind, at } = place({ id: 37, likeness, x: 0, y: 0, z: 0, yaw: .72, gesture }, .24, 2.1);
      const arm = bind.arms[1], socket = new THREE.Vector3(...arm.shoulder);
      const centre = at('Spine2', socket.clone());
      const forward = at('Spine2', socket.clone().add(new THREE.Vector3(0, 0, 1))).sub(centre).normalize();
      const joint = at('R_UpperArm', socket.clone());
      assert.ok(joint.distanceTo(at('R_Clavicle', socket)) < .003);
      return joint.sub(centre).dot(forward);
    }
    assert.ok(shoulder('call') - shoulder(undefined) > .013);
  }
});

test('a walking caller checks the display and returns the speaker to the ear without losing the grip', async t => {
  const place = await posedCrowd(t);
  const [{ sides }, { handPoint, phoneAngle }] = await Promise.all(['figures-mesh', 'figures-clothing-hands']
    .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const mount = new THREE.Matrix4().makeRotationX(phoneAngle).setPosition(handPoint());
  for (const likeness of [0, 3, 4, 7]) for (const seconds of [0, 1.1, 2.1, 3, 4.2, 6]) {
    const { bind, mesh, at, row } = place({ id: 37, likeness, x: 2, y: .8, z: 3 - seconds, yaw: seconds,
      speed: 1, pace: 1, distance: seconds, gesture: 'call' }, .24, seconds);
    const phone = new THREE.Matrix4().fromArray(row, 16 * sides[1].hand.index).multiply(mount).invert();
    const { position, region } = mesh.attributes;
    let gap = Infinity;
    for (let i = 0; i < position.count; i++) {
      if (position.getX(i) > -.05 || (region.getX(i) !== 1 && region.getX(i) !== 2)) continue;
      const p = at('Head', new THREE.Vector3().fromBufferAttribute(position, i)).applyMatrix4(phone);
      if (Math.abs(p.y) < .038 && Math.abs(p.z) < .077) gap = Math.min(gap, Math.abs(p.x) - .005);
    }
    assert.ok(gap > -.001, `Handset clipped the head at ${likeness}/${seconds}: ${gap} m`);
    if (!seconds || seconds >= 4.2) assert.ok(gap < .006, `Speaker missed the ear: ${gap} m`);
    if (seconds === 2.1) {
      const eye = at('Head', new THREE.Vector3(0, bind.eye[1], bind.eye[2])).applyMatrix4(phone);
      assert.ok(eye.x < -.23 && eye.length() < .55 && Math.hypot(eye.y, eye.z) < .22, `Screen faces away: ${eye.toArray()}`);
    }
    const finger = k => at(`R_Finger${k}2`, new THREE.Vector3().fromArray(bind.arms[1].fingers[k], 6)).applyMatrix4(phone);
    assert.ok(finger(0).x < -.005 && finger(2).x > .005 && finger(2).x < .019);
  }
});

test('a caller with a backpack can swing the free arm opposite the step', async t => {
  const place = await posedCrowd(t);
  const wrist = [];
  for (let tick = 0; tick < 54; tick++) {
    const time = tick / 60, speed = 1.02, distance = time * speed;
    const { at, bind } = place({ id: 1616, likeness: 2, x: 0, y: 0, z: distance, yaw: Math.PI, speed, pace: speed,
      distance, gesture: 'call' }, .2385, time, undefined, -1);
    const foot = at('L_Foot', new THREE.Vector3(...bind.legs[0].ankle));
    const hand = at('L_Hand', new THREE.Vector3(...bind.arms[0].wrist));
    if (Math.abs(foot.z - distance) > .151) assert.ok((foot.z - distance) * (hand.z - distance) < 0);
    wrist.push(hand.z - distance);
  }
  assert.ok(Math.max(...wrist) - Math.min(...wrist) > .27);
});

test('a folded travel guide spans both hands without pulling the wrists off its edges', async t => {
  const place = await posedCrowd(t);
  const [{ sides }, { phoneCentre, phoneAngle, guideEdge }] = await Promise.all(['figures-mesh', 'figures-clothing-hands']
    .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const { hand } = sides[1];
  for (const id of [0, 1]) for (const seconds of [0, 2, 6]) {
    const { bind, at, row } = place({ id, x: 1, y: .8, z: -3, yaw: 1.51, pose: 'sit', gesture: 'guide' }, .42, seconds);
    const guide = new THREE.Matrix4().fromArray(row, 16 * hand.index)
      .multiply(new THREE.Matrix4().makeTranslation(...hand.at.toArray()))
      .multiply(new THREE.Matrix4().makeRotationX(phoneAngle).setPosition(...phoneCentre)).invert();
    for (const [i, side] of ['L', 'R'].entries()) {
      const finger = k => at(`${side}_Finger${k}2`, new THREE.Vector3().fromArray(bind.arms[i].fingers[k], 6))
        .applyMatrix4(guide);
      const thumb = finger(0), index = finger(1);
      assert.ok(thumb.x < -.005 && index.x > .005, `Grip missed paper on ${side}`);
      assert.ok(Math.abs(Math.abs(thumb.y) - guideEdge) < .009);
      const reach = index.y * sides[i].s;
      assert.ok(reach > guideEdge * .65 && reach < guideEdge, `Index missed the flat margin on ${side}`);
    }
  }
});

test('the pointing hand follows the guide when its reader steps aside', async t => {
  const place = await posedCrowd(t);
  const [{ handPoint, phoneAngle, guideEdge }, { sides }] = await Promise.all(['figures-clothing-hands', 'figures-mesh']
    .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const reader = { id: 12, likeness: 11, x: 0, y: 0, z: 0, yaw: .328, gesture: 'guide', companion: { x: .12, z: -.36 } };
  const speaker = { id: 17, likeness: 1, x: .369, y: 0, z: -.994, yaw: -2.872, gesture: 'point',
    companion: { ...reader.companion, map: reader } };
  const page = new THREE.Matrix4().makeRotationX(phoneAngle).setPosition(handPoint());
  const gaps = [];
  for (let tick = 0; tick < 240; tick++) {
    const time = tick / 60;
    reader.x = .067 * Math.sin(2 * time);
    const { row } = place(reader, .333, time);
    const paper = new THREE.Matrix4().fromArray(row, 16 * sides[1].hand.index).multiply(page).invert();
    const { bind, at } = place(speaker, .122, time);
    const chain = bind.arms[0].fingers[1];
    const tip = new THREE.Vector3().fromArray(chain, 6);
    const last = tip.clone().sub(new THREE.Vector3().fromArray(chain, 3)).setLength(.019);
    at('L_Finger12', tip.add(last)).applyMatrix4(paper);
    if (Math.abs(tip.y) < guideEdge && Math.abs(tip.z) < .103) gaps.push(-tip.x);
  }
  assert.ok(gaps.length > 24 && Math.min(...gaps) > .008 && Math.min(...gaps) < .081,
    `Index missed the guide: ${gaps.length} samples over the paper, closest ${Math.min(...gaps)} m`);
});

test('a visitor frames and lowers a landscape photo with both hands outside the lens', async t => {
  const place = await posedCrowd(t);
  const [{ handPoint, phoneAngle, shutterButton }, { sides }] = await Promise.all(['figures-clothing-hands', 'figures-mesh']
    .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const lens = new THREE.Vector2(-.063, -.023);
  const hold = [];
  for (const id of [0, 1]) for (const seconds of [0, .3, 3, 5, 8]) {
    const { bind, at, row } = place({ id, x: 0, y: 0, z: 0, yaw: -.576, gesture: 'photo' }, .46, seconds);
    const phone = new THREE.Matrix4().fromArray(row, sides[1].hand.index * 16)
      .multiply(new THREE.Matrix4().makeRotationX(phoneAngle).setPosition(handPoint())).invert();
    const eye = at('Head', new THREE.Vector3(0, bind.eye[1], bind.eye[2])).applyMatrix4(phone);
    assert.ok(eye.x < -.17 && eye.length() > .21, `Phone too close to read: ${eye.length()}`);
    for (const [i, side] of ['L', 'R'].entries()) {
      const arm = bind.arms[i];
      const shoulder = at(`${side}_UpperArm`, new THREE.Vector3(...arm.shoulder));
      const wrist = at(`${side}_Hand`, new THREE.Vector3(...arm.wrist));
      assert.ok(wrist.distanceTo(shoulder) < .562);
      const elbow = at(`${side}_Forearm`, new THREE.Vector3(...arm.elbow));
      const knuckle = at(`${side}_Finger2`, new THREE.Vector3().fromArray(arm.fingers[2]));
      assert.ok(knuckle.sub(wrist).angleTo(wrist.clone().sub(elbow)) < 1.15, `Folded ${side} camera wrist`);
      for (const k of [0, 1, 2, 3, 4]) {
        const base = new THREE.Vector3().fromArray(arm.fingers[k]);
        const middle = new THREE.Vector3().fromArray(arm.fingers[k], 3);
        const length = middle.distanceTo(base);
        const span = at(`${side}_Finger${k}`, base).distanceTo(at(`${side}_Finger${k}1`, middle));
        assert.ok(span > .7 * length && span < 1.28 * length, `Distorted ${side} knuckle ${k}: ${span / length}`);
        const pad = at(`${side}_Finger${k}2`, new THREE.Vector3().fromArray(arm.fingers[k], 6)).applyMatrix4(phone);
        if (!id && !i && k === 2) hold.push(pad.y);
        assert.ok(pad.y * sides[i].s > 0 && Math.abs(pad.y) < .078, `${side} digit ${k}: ${pad.toArray()}`);
        if (side === 'L' && k === 4) {
          assert.ok(pad.z > .042 && pad.z < .059 && Math.abs(pad.x) < .012, 'Little finger missed the lower edge');
          continue;
        }
        if (side === 'R' && k === 1) {
          const end = new THREE.Vector3().fromArray(arm.fingers[k], 6);
          const tip = end.clone().sub(new THREE.Vector3().fromArray(arm.fingers[k], 3)).setLength(.021);
          at('R_Finger12', tip.add(end)).applyMatrix4(phone);
          assert.ok(tip.z < shutterButton.z - .003 && tip.z > shutterButton.z - .018);
          assert.ok(Math.abs(tip.y - shutterButton.y) < shutterButton.half && Math.abs(tip.x) < .012);
          continue;
        }
        assert.ok(Math.abs(pad.z) < .04, `${side} digit ${k}: ${pad.toArray()}`);
        assert.ok(k ? pad.x > .005 && lens.distanceTo(new THREE.Vector2(pad.y, pad.z)) > .017 : pad.x < -.005);
      }
    }
  }
  assert.ok(Math.max(...hold) - Math.min(...hold) > .006, 'Supporting hand stayed fixed after lowering the phone');
});

test('only nearby observers in front draw a pedestrian’s gaze, never a driver’s', async t => {
  const { row, head, pose: animate } = await rig(t);
  const pose = { id: 4, x: 11, y: 4, z: -2, yaw: Math.PI / 2 };
  function gaze(eye, poseName = 'stand') {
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
});

test('pursuers can lead with either hand and recover their own gait after a cure', async t => {
  const { row, head, sides, pose: animate } = await rig(t);
  const walker = { id: 4, x: 0, y: 0, z: 0, yaw: 0, speed: 1.25, distance: .23 };
  const at = joint => joint.at.clone().applyMatrix4(new THREE.Matrix4().fromArray(row, 16 * joint.index));
  function stride(seed, zombie) {
    animate({ ...walker, zombie }, 0, 2, 1, 1, 1, seed);
    const reach = sides.map(({ shoulder, hand }) => at(shoulder).z - at(hand).z);
    return { height: at(head).y, reach };
  }
  const leads = [.44, .72].map(seed => {
    const healthy = stride(seed, false), infected = stride(seed, true);
    const [left, right] = infected.reach;
    assert.ok(infected.height < healthy.height && Math.max(left, right) > .4 && Math.min(left, right) < .3);
    assert.deepEqual(stride(seed, false), healthy);
    return Math.sign(left - right);
  });
  assert.notEqual(leads[0], leads[1]);
});

test('travellers keep a hand on each case grip through a weight shift', async t => {
  const { row, sides, pose: animate } = await rig(t);
  for (const { s, hand } of sides) {
    const grip = new THREE.Vector3(6.877, .8 + (s < 0 ? .91 : .968), -.369 * s);
    const pose = { id: 7, x: 7.21, y: .8, z: 0, yaw: s < 0 ? -1.29 : -1.97, suitcase: { side: s, ...grip } };
    for (const [height, build] of [[.92, .86], [1.08, 1.12]]) for (const time of [0, 4, 8, 12]) {
      animate(pose, 0, time, height, build, 1.05, .57, 'linen');
      const palm = hand.at.clone().add(new THREE.Vector3(-s * .043, -.056, 0));
      palm.applyMatrix4(new THREE.Matrix4().fromArray(row, hand.index * 16));
      assert.ok(palm.distanceTo(grip) < .01, `Lost contact on side ${s}, height ${height} at ${time}s`);
    }
  }
});

test('visitors frame a shot at eye level and keep looking at the phone as they lower it', async t => {
  const { row, head, sides, pose: animate } = await rig(t);
  const { phoneCentre } = await vite.ssrLoadModule('/web/src/games/vatican/rome/figures-clothing-hands.ts');
  const pose = { id: 10, x: -32, y: 6, z: 12, yaw: 1.23, gesture: 'photo' };
  const { hand } = sides[1], down = [];
  for (let i = 0; i < 48; i++) {
    animate(pose, 0, i / 4, 1, 1, 1, .42);
    const face = new THREE.Matrix4().fromArray(row, head.index * 16);
    const grip = new THREE.Matrix4().fromArray(row, hand.index * 16);
    const eye = head.at.clone().add(new THREE.Vector3(0, 0, -.08)).applyMatrix4(face);
    const phone = hand.at.clone().add(new THREE.Vector3(...phoneCentre)).applyMatrix4(grip);
    const sightline = phone.sub(eye);
    assert.ok(sightline.angleTo(new THREE.Vector3(0, 0, -1).transformDirection(face)) < .23);
    assert.ok(sightline.angleTo(new THREE.Vector3(1, 0, 0).transformDirection(grip)) < .43);
    down.push(-sightline.y);
  }
  assert.ok(Math.min(...down) < .06 && Math.max(...down) > .17);
});

test('the nearest visible camera phone looks away from its holder and never films its own screen', async t => {
  const [{ cameraPhone }, { phoneAngle, phoneCentre }, { sides }] = await Promise.all(
    ['phone-view', 'figures-clothing-hands', 'figures-mesh'].map(name =>
      vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const scene = new THREE.Scene(), phone = cameraPhone(scene, false);
  t.after(() => phone.dispose());
  const eye = new THREE.PerspectiveCamera(65, 1, .1, 15);
  const local = new THREE.Matrix4().makeRotationX(phoneAngle)
    .setPosition(sides[1].hand.at.clone().add(new THREE.Vector3(...phoneCentre))).invert();
  const screen = scene.children[0], samples = [];
  const renderer = {
    shadowMap: { needsUpdate: true }, target: null,
    getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
    render(root, view) {
      assert.ok(!screen.visible && root === scene && this.target.texture === screen.material.uniforms.preview.value);
      assert.ok(view.getWorldDirection(new THREE.Vector3()).z < -.99);
      samples.push(view.position.z);
    },
  };
  for (const tick of [7, 8, 9, 0]) {
    phone.begin(eye);
    for (const z of [-1.8, -.75, -2.31, -.44]) {
      const hand = new THREE.Matrix4().makeRotationY(z === -.44 ? -Math.PI / 2 : Math.PI / 2);
      phone.offer(z, hand.setPosition(0, 0, z).multiply(local), eye.position);
    }
    phone.render(renderer, tick, tick === 9);
    assert.ok(screen.visible && renderer.target === null && renderer.shadowMap.needsUpdate);
  }
  assert.equal(samples.length, 3);
  assert.ok(samples.every(z => z < -.75 && z > -.78));
  phone.begin(eye);
  phone.render(renderer, 5, false);
  assert.equal(screen.visible, false);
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

test('two passing walkers keep both feet on the promenade when a visitor blocks the lane', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths({ ground: (x, z) => Math.abs(x - z) / Math.SQRT2 > .94 ? .15 : 0, blocked: () => false });
  paths.promenade([-6, -6], [6, 6], 2, .69);
  const previous = new Map();
  for (let tick = 0; tick < 360; tick++) {
    const walkers = [];
    paths.collect(walkers, 0, 0, tick / 10, 20);
    assert.equal(walkers.length, 2);
    for (const p of walkers) {
      assert.ok(Math.abs(p.x - p.z) / Math.SQRT2 + .21 < .94);
      const here = new THREE.Vector2(p.x, p.z);
      if (tick) assert.ok(previous.get(p.id).distanceTo(here) < .18, 'Jumped across the path');
      previous.set(p.id, here);
    }
    assert.ok(Math.hypot(walkers[0].x - walkers[1].x, walkers[0].z - walkers[1].z) > .56);
  }
});

test('the turn at the end of a promenade follows the path tangent, including the return leg', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths();
  paths.promenade([2, 1], [2, -6], 1, .68);
  const [route] = paths.population(), leg = route.run / route.pace + route.delay;
  function at(t) {
    const out = [];
    paths.collect(out, -5, 0, t, 20);
    const [{ x, z, yaw, speed, distance }] = out;
    return { x, z, yaw, speed, distance };
  }
  for (const n of [3, 4]) {
    const time = (n - route.phase) * leg - route.delay / 2;
    const p = at(time), q = at(time + 1 / 60);
    const forward = (q.x - p.x) * Math.sin(p.yaw) - (q.z - p.z) * Math.cos(p.yaw);
    assert.ok(forward > .012 && forward <= .025);
    assert.deepEqual(at(time), p);
    const end = (n - route.phase) * leg;
    const before = at(end - 1 / 60), after = at(end + 1 / 60);
    assert.ok(before.speed > .8 && after.speed > .8);
    assert.ok(Math.abs(after.distance - before.distance - route.pace / 30) < 1e-6);
  }
});

test('opposing walkers share the open side when a viewer stands on a promenade track', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths();
  paths.promenade([0, 0], [0, -5], 3, .72);
  for (const [x, z] of [[-.36, -2.13], [.29, -2.13], [.61, -2.13], [0, .31], [.16, -5]]) {
    const previous = new Map();
    for (let frame = 0; frame < 600; frame++) {
      const out = [];
      paths.collect(out, x, z, frame / 30, 15);
      assert.equal(out.length, 3);
      for (const p of out) {
        const last = previous.get(p.id);
        assert.ok(Math.abs(p.x) <= .721 && Math.hypot(p.x - x, p.z - z) >= .45);
        if (last) assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < .1, `Jump beside observer at ${x}`);
        for (const q of out) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > .5);
        previous.set(p.id, { x: p.x, z: p.z });
      }
    }
  }
});

test('a walker yields gradually to a person beside the path before shoulder contact', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths();
  paths.watch([0, .29], 0);
  paths.walk([-5, 0], [5, 0], 1, 0);
  let last, closest = Infinity;
  for (let frame = 0; frame < 600; frame++) {
    const out = [];
    paths.collect(out, 0, -6, frame / 30, 18);
    const [bystander, walker] = out;
    closest = Math.min(closest, Math.hypot(walker.x - bystander.x, walker.z - bystander.z));
    if (last) assert.ok(Math.hypot(walker.x - last.x, walker.z - last.z) < .09);
    last = { x: walker.x, z: walker.z };
  }
  assert.ok(closest > .6 && closest < .8);
});

test('seated neighbors keep distinct appearances even when some are culled or the camera returns', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths();
  for (let i = 0; i < 10; i++) paths.watch([.69 * (i % 5), Math.floor(i / 5)], 0, .45 * Math.floor(i / 5));
  const visible = (x, reach) => {
    const out = [];
    paths.collect(out, x, 0, 0, reach);
    return new Map(out.map(person => [person.id, person.likeness]));
  };
  const full = visible(0, 10);
  assert.equal(new Set(full.values()).size, 10);
  const cropped = visible(2.7, 1.1);
  assert.ok(cropped.size > 1 && cropped.size < full.size);
  for (const [id, look] of cropped) assert.equal(full.get(id), look);
  assert.deepEqual(visible(0, 10), full);
});

test('boarding passengers do not also appear in the queue outside the open bus doors', async () => {
  const { castPassengers } = await vite.ssrLoadModule('/web/src/games/vatican/rome/crowd.ts');
  const queue = [4, 9, 2];
  const riders = [4, 5, 6, 7, 41, 8, 9].map((id, i) => ({ id, x: i % 2, y: 0, z: Math.floor(i / 2), yaw: 0 }));
  castPassengers(riders, queue);
  assert.equal(new Set([...queue, ...riders.map(p => p.likeness)]).size, riders.length + queue.length);
});

function visiblePassengers(root, cast) {
  const people = [];
  root.traverseVisible(mesh => {
    if (!mesh.geometry?.attributes.links || !mesh.layers.isEnabled(0)) return;
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    mesh.material.onBeforeCompile(shader);
    const { width, data } = shader.uniforms.crowdPoses.value.image;
    for (let i = 0; i < mesh.geometry.instanceCount; i++) {
      const row = mesh.geometry.attributes.person.getX(i) * width * 4;
      const world = row + cast.joints.length * 8 + 12;
      people.push([mesh.name, ...data.slice(world + 12, world + 15), data[world + 19]]);
    }
  });
  return people;
}

test('the same people board the front rail car at both detail levels', async t => {
  const [{ cabin }, { carriage }, { default: cast }, crowd] = await Promise.all([
    vite.ssrLoadModule('/web/src/games/vatican/rome/transit/coach-cabin.ts'),
    vite.ssrLoadModule('/web/src/games/vatican/rome/transit/coach-build.ts'),
    vite.ssrLoadModule('/web/src/games/vatican/rome/citizens.json'), crowdAssets(t),
  ]);
  function passengers(kind, high) {
    const root = new THREE.Group(), c = carriage(kind, high);
    const place = cabin(root, c, new THREE.MeshBasicMaterial(), crowd, []);
    place(1, new THREE.Vector3(0, c.floor + 1.55, 1.6));
    return visiblePassengers(root, cast).filter(([, , , z]) => z < c.end);
  }
  for (const kind of ['metro', 'express']) {
    const high = passengers(kind, true);
    assert.ok(high.length >= 5);
    assert.deepEqual(passengers(kind, false), high);
  }
});

test('the Express passes occupied platforms on both sides and restores the same travellers after a seek', async t => {
  const [{ waitingPassengers }, { railPlan }, { platforms }, { default: survey }, { default: cast }, crowd] = await Promise.all([
    ...['transit/express-passengers.ts', 'transit/express-plan.ts', 'transit/layout.ts', 'transit/express.json', 'citizens.json']
      .map(name => vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}`)),
    crowdAssets(t),
  ]);
  const { stations } = railPlan(survey);
  function journey(high) {
    const root = new THREE.Group();
    root.position.x = platforms.termini[0];
    const update = waitingPassengers(root, high, crowd, stations);
    function sample(z) {
      update(z, 0, new THREE.Vector3(root.position.x + .75, 2.35, z));
      return visiblePassengers(root, cast);
    }
    const outward = stations.map(({ z, name }) => {
      const people = sample(z);
      for (const [, x, , along] of people) {
        const across = x < 0 ? -4.6 - x : x;
        assert.ok(across > 3 && across < 6.7 && Math.abs(along) < 60, `Passenger off ${name} platform`);
      }
      for (const side of [-1, 1]) {
        assert.ok(people.some(([, x]) => x * side > 0), `Empty platform at ${name}`);
        assert.ok(people.some(([, x, , along]) => x > 0 && Math.abs(along - side * 18) < 9), `Empty shelter at ${name}`);
      }
      return people;
    });
    assert.deepEqual(sample(platforms.fiumicino[2]), []);
    for (const [i, stop] of stations.entries().toArray().reverse()) assert.deepEqual(sample(stop.z), outward[i]);
    return outward;
  }
  assert.deepEqual(journey(false), journey(true));
});

test('Trevi conversation partners turn toward each other again after leaving the tiers and seeking back', async () => {
  const [{ neighbours }, { trevi }] = await Promise.all(['neighbours', 'sites'].map(name =>
    vite.ssrLoadModule(`/web/src/games/vatican/rome/${name}.ts`)));
  const paths = neighbours({ ground: () => 0, blocked: () => false });
  function seats(t, x) {
    const out = [];
    paths.collect(out, x, trevi.z, t, 48);
    return out.filter(p => p.pose === 'sit' && p.companion).map(({ id, x, z, yaw, companion }) => {
      const ahead = (companion.x - x) * Math.sin(yaw) - (companion.z - z) * Math.cos(yaw);
      assert.ok(ahead > 0, `Visitor ${id} turned away from their companion`);
      return { id, yaw };
    });
  }
  const before = seats(2, trevi.x);
  assert.ok(before.length > 0);
  assert.equal(seats(83, trevi.x - 140).length, 0);
  assert.deepEqual(seats(2, trevi.x), before);
});

test('a walking pair keeps its pace and looks at the other walker on both legs of the path', async () => {
  const { Footpaths } = await vite.ssrLoadModule('/web/src/games/vatican/visitors.ts');
  const paths = new Footpaths();
  paths.together([-5, -1], [20, 11]);
  const [route] = paths.population(), leg = route.run / route.pace + route.delay;
  function sample(seconds) {
    const people = [];
    paths.collect(people, 8, -9, seconds, 40);
    const [a, b] = people;
    assert.ok(a.speed > 0 && a.speed === b.speed);
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - .88) < 1e-6);
    for (const [speaker, listener] of [[a, b], [b, a]])
      assert.ok(Math.hypot(speaker.companion.x - listener.x, speaker.companion.z - listener.z) < 1e-6);
    assert.ok(Math.abs(a.distance - b.distance) < 1e-6);
    return { yaw: a.yaw, distance: a.distance };
  }
  const mid = (2.4 - route.phase) * leg;
  const forward = sample(mid);
  assert.ok(Math.abs(sample(mid + leg).yaw - forward.yaw) > 3);
  assert.ok(Math.abs(sample(mid + 2 * leg).distance - forward.distance - 2 * route.run) < 1e-6);
  assert.deepEqual(sample(mid), forward);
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
