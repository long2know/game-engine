// Offline only. See ASSETS.md for the two MIT-licensed v0.1.4 archives.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';

const out = fileURLToPath(new URL('../web/src/games/vatican/rome/', import.meta.url));
const names = [
  'Female_Adult_04', 'Male_Adult_03', 'Female_Adult_14', 'Male_Adult_04', 'Female_Adult_08', 'Male_Adult_07',
  'Business_Female_01', 'Male_Adult_05', 'Female_Adult_05', 'Male_Adult_12', 'Female_Adult_07', 'Male_Adult_08',
];
const clips = { idle: 9, idle_look_around: 10, walk: 30, stroll: 30, talk: 9, sit_chair_idle: 8, sit_table_idle: 5 };
const folder = process.argv[2];
if (!folder) throw new Error('Usage: node art-source/crowd.mjs <archive directory>');
function archive(name, hash) {
  const path = join(folder, `rocketbox-threejs-${name}.zip`);
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), hash, `Unexpected ${path}`);
  return path;
}
const models = archive('mid', 'a0462be23a11a3b1a1a3b4bd8cb526765aad7e5f515140da3f6f8dc2d9f86577');
const motion = archive('animations', '7a7393b4a99b693ed82b77b6f24e0bed4c73ed591253f4b87b5b5aaf144e1d63');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
await MeshoptSimplifier.ready;

async function load(archive, file) {
  const bytes = execFileSync('unzip', ['-p', archive, file], { maxBuffer: 4 << 20 });
  const end = 20 + bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, end));
  // GLTFLoader needs no DOM here. Pillow handles the embedded images separately.
  const slots = json.meshes?.map(m => m.primitives.map(p => json.materials[p.material].name.split('_').at(-1)));
  if (slots) {
    delete json.images;
    delete json.textures;
    delete json.materials;
    for (const m of json.meshes) for (const p of m.primitives) delete p.material;
    const smaller = Buffer.from(JSON.stringify(json));
    assert.ok(smaller.length <= end - 20);
    smaller.copy(bytes, 20);
    bytes.fill(32, 20 + smaller.length, end);
  }
  return { ...await loader.parseAsync(Uint8Array.from(bytes).buffer, ''), slots };
}

const format = { joints: [], frames: 0, rigs: [], actors: [] };
const buffers = [];
const half = THREE.DataUtils.toHalfFloat;
const tracked = ['Bip01_L_Foot', 'Bip01_R_Foot', 'Bip01_Head'];
const frames = [];

async function skeleton(gender) {
  const { scene, animations } = await load(motion, `rocketbox-anims-${gender}.glb`);
  const mixer = new THREE.AnimationMixer(scene);
  scene.updateMatrixWorld();
  // Keep all the finger chains. Facial joints are different on every head;
  // the fitted blink, smile and jaw shapes below take their place.
  if (!format.joints.length) format.joints = animations.find(t => t.name === 'walk').tracks
    .filter(t => t.name.endsWith('.quaternion') && !t.name.includes('Eye')).map(t => t.name.split('.')[0]);
  const bones = format.joints.map(name => scene.getObjectByName(name));
  const bind = bones.map(b => b.matrixWorld.clone());
  const inverse = bind.map(matrix => matrix.clone().invert());
  const pelvis = scene.getObjectByName('Bip01_Pelvis'), basis = new THREE.Matrix4();
  const q = new THREE.Quaternion(), dual = new THREE.Quaternion(), v = new THREE.Vector3();
  const pivot = name => new THREE.Vector3().setFromMatrixPosition(scene.getObjectByName('Bip01_' + name).matrixWorld)
    .toArray().map(n => +n.toFixed(6));
  const arms = ['L', 'R'].map((side, i) => {
    const wrist = side + '_Hand', s = i ? 1 : -1;
    // The game's grip frame points down the fingers (-Y), with the index
    // on the -Z edge. The original Biped rigs point along local +X.
    const align = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(-s, 0, 0), new THREE.Vector3(0, 0, -s));
    align.multiply(inverse[format.joints.indexOf('Bip01_' + wrist)]);
    return {
      shoulder: pivot(side + '_UpperArm'), elbow: pivot(side + '_Forearm'), wrist: pivot(wrist),
      align: new THREE.Quaternion().setFromRotationMatrix(align).normalize().toArray().map(n => +n.toFixed(7)),
      fingers: Array.from({ length: 5 }, (_, k) =>
        ['', '1', '2'].flatMap(suffix => pivot(`${side}_Finger${k}${suffix}`))),
    };
  });
  // Measured from the lowest skinned shoe across the seated take.
  const rig = { arms, eye: pivot('LEye'), head: pivot('Head'), chairLift: gender === 'female' ? .016 : .007 };
  for (const [name, rate] of Object.entries(clips)) {
    const clip = animations.find(c => c.name === name);
    assert.ok(clip.userData.loop);
    const count = Math.round(clip.duration * rate);
    const root = clip.tracks.find(t => t.name === 'Bip01_Pelvis.position').values;
    const stride = root.at(-1) - root[2];
    const previous = bones.map(() => new THREE.Quaternion());
    rig[name] = { start: format.frames, count, duration: clip.duration, stride };
    const action = mixer.clipAction(clip).play();
    for (let frame = 0; frame <= count; frame++) {
      const t = (frame % count) / count;
      mixer.setTime(clip.duration * t);
      // The game already advances the root along the path.
      pelvis.position.z -= t * stride;
      scene.updateMatrixWorld();
      for (const [i, bone] of bones.entries()) {
        basis.multiplyMatrices(bone.matrixWorld, inverse[i]);
        q.setFromRotationMatrix(basis).normalize();
        // Interpolate in one quaternion hemisphere, including the loop seam.
        if (q.dot(previous[i]) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        previous[i].copy(q);
        v.setFromMatrixPosition(basis).multiplyScalar(.5);
        dual.set(v.x, v.y, v.z, 0).multiply(q);
        frames.push(...q.toArray().map(half), ...dual.toArray().map(half));
      }
      for (const name of tracked) {
        const bone = scene.getObjectByName(name);
        v.setFromMatrixPosition(bone.matrixWorld);
        if (name.endsWith('Foot')) v.lerp(new THREE.Vector3().setFromMatrixPosition(bone.children[0].matrixWorld), .5);
        frames.push(half(v.x), half(v.y), half(v.z), 0);
      }
      format.frames++;
    }
    action.stop();
  }
  format.rigs.push(rig);
  return bind;
}

const rest = [await skeleton('female'), await skeleton('male')];
assert.equal(format.joints.length, 52);
assert.ok(format.frames <= 2048);
buffers.push(Buffer.from(new Uint16Array(frames).buffer));

async function actor(name) {
  const { scene, parser, slots } = await load(models, `${name}.mid.glb`);
  const rig = Number(name.startsWith('Male'));
  const xyz = [], normal = [], uv = [], joints = [], weights = [], region = [], indices = [];
  const shapes = [['EyeBlinkLeft', 'EyeBlinkRight'], ['MouthSmileLeft', 'MouthSmileRight', 'CheekSquintLeft', 'CheekSquintRight'],
    ['JawOpen'], ['BrowInnerUp', 'BrowOuterUpLeft', 'BrowOuterUpRight']];
  const changes = shapes.map(() => []);
  scene.updateMatrixWorld();
  scene.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const { geometry: g, skeleton } = mesh;
    const slot = parser.associations.get(mesh);
    const area = ['body', 'head', 'opacity'].indexOf(slots[slot.meshes][slot.primitives]);
    assert.ok(area >= 0);
    const tile = format.actors.length * 3 + area;
    const coord = (i, t) => Math.round(65535 * (i + (1 + 62 * THREE.MathUtils.clamp(t, 0, 1)) / 64) / 6);
    const { position, normal: normals, uv: tex, skinIndex, skinWeight } = g.attributes;
    const first = xyz.length / 3;
    for (const index of g.index.array) indices.push(first + index);
    // meshopt's per-primitive dequantization lives in every inverse bind.
    const lift = skeleton.bones[0].matrixWorld.clone().multiply(skeleton.boneInverses[0]);
    const meter = new THREE.Vector3().setFromMatrixScale(lift).x;
    const links = skeleton.bones.map(bone => {
      const index = format.joints.indexOf(bone.name);
      if (index < 0) {
        assert.ok(bone.name.startsWith('Bip01_'));
        return format.joints.indexOf('Bip01_Head');
      }
      const expected = rest[rig][index];
      assert.ok(bone.matrixWorld.elements.every((n, i) => Math.abs(n - expected.elements[i]) < .0001), bone.name);
      return index;
    });
    const p = new THREE.Vector3(), delta = new THREE.Vector3();
    const morphs = shapes.map(set => set.map(label => {
      const key = Object.keys(mesh.morphTargetDictionary ?? {}).find(key => key.endsWith('_' + label));
      return key && g.morphAttributes.position[mesh.morphTargetDictionary[key]];
    }).filter(Boolean));
    if (area === 1) assert.deepEqual(morphs.map(m => m.length), shapes.map(m => m.length));
    for (let i = 0; i < position.count; i++) {
      xyz.push(...p.fromBufferAttribute(position, i).applyMatrix4(lift).toArray());
      const eye = area === 1 && Math.abs(p.y - format.rigs[rig].eye[1]) < .021 &&
        tex.getY(i) > .85 && tex.getX(i) > .2 && tex.getX(i) < .33;
      normal.push(...p.fromBufferAttribute(normals, i).normalize().toArray().map(x => Math.round(127 * x)));
      uv.push(coord(tile % 6, tex.getX(i)), coord(Math.floor(tile / 6), tex.getY(i)));
      region.push(eye ? 3 : area);
      const sums = new Map();
      for (let k = 0; k < 4; k++) {
        const bone = links[skinIndex.getComponent(i, k)];
        sums.set(bone, (sums.get(bone) ?? 0) + skinWeight.getComponent(i, k));
      }
      const sorted = [...sums].sort((a, b) => b[1] - a[1]);
      for (let k = 0; k < 4; k++) {
        joints.push(sorted[k]?.[0] ?? 0);
        weights.push(Math.round(255 * (sorted[k]?.[1] ?? 0)));
      }
      for (const [k, set] of morphs.entries()) {
        delta.setScalar(0);
        for (const [j, attr] of set.entries()) delta.addScaledVector(p.fromBufferAttribute(attr, i), k === 1 && j >= 2 ? .54 : 1);
        changes[k].push(...delta.multiplyScalar(meter * 2500).toArray().map(Math.round));
      }
    }
  });
  const vertices = xyz.length / 3;
  assert.ok(vertices > 0 && vertices < 65536 && xyz.every(x => Math.abs(x) < 2));
  const [far] = MeshoptSimplifier.simplify(new Uint32Array(indices), new Float32Array(xyz), 3,
    Math.floor(indices.length * .24 / 3) * 3, .009, ['Prune']);
  // Both moving eyes are on the head map. Keep the whole island together
  // even where the artist weighted its rim to a lid.
  assert.ok(region.includes(3));
  for (const list of [indices, far]) for (let i = 0; i < list.length; i += 3)
    assert.ok(region[list[i]] === region[list[i + 1]] && region[list[i]] === region[list[i + 2]], `${name}: split material`);
  format.actors.push({ name, rig, vertices, near: indices.length, far: far.length });
  // The byte attributes total 24 bytes/vertex, preserving two-byte alignment.
  const arrays = [Int16Array.from(xyz, x => Math.round(16000 * x)), new Uint16Array(uv),
    new Uint16Array(indices), new Uint16Array(far), new Int8Array(normal), new Uint8Array(region),
    new Uint8Array(joints), new Uint8Array(weights), ...changes.map(a => Int8Array.from(a, x => THREE.MathUtils.clamp(x, -127, 127)))];
  for (const array of arrays) buffers.push(Buffer.from(array.buffer));
}

for (const name of names) await actor(name);
const bytes = Buffer.concat(buffers);
const packed = gzipSync(bytes, { level: 9 });
execFileSync('python', [fileURLToPath(new URL('crowd-maps.py', import.meta.url)), models, ...names], { stdio: 'inherit' });
writeFileSync(join(out, 'citizens.bin'), packed);
writeFileSync(join(out, 'citizens.json'), JSON.stringify(format, null, 2) + '\n');
console.log(`${names.length} adults, ${format.frames} joint frames, ${bytes.length} bytes (${packed.length} compressed).`);
