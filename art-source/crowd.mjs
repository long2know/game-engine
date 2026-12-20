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
import { wheelHand } from './crowd-grip.mjs';
import { hair } from './crowd-hair.mjs';
import { earpiece, eyelids, fingertips, joinCollar, lapel, refine } from './crowd-refine.mjs';
import { visibility } from './crowd-shade.mjs';

const out = fileURLToPath(new URL('../web/src/games/vatican/rome/', import.meta.url));
const names = [
  'Female_Adult_04', 'Male_Adult_03', 'Female_Adult_14', 'Male_Adult_04', 'Female_Adult_08', 'Male_Adult_07',
  'Business_Female_01', 'Male_Adult_05', 'Female_Adult_05', 'Male_Adult_12', 'Female_Adult_07', 'Male_Adult_08',
];
const clips = { idle: 9, idle_look_around: 10, walk: 30, stroll: 30, talk: 9, listen: 8,
  sit_chair_idle: 8, sit_table_idle: 5, idle_breathe: 10, wave: 18 };
const folder = process.argv[2];
if (!folder) throw new Error('Usage: node art-source/crowd.mjs <archive directory>');
function archive(name, hash) {
  const path = join(folder, `rocketbox-threejs-${name}.zip`);
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), hash, `Unexpected ${path}`);
  return path;
}
const models = archive('high', '669a083b48d06654c2755b861acd3d7c42cf8de7c035535deb6953fb2eff3be6');
const motion = archive('animations', '7a7393b4a99b693ed82b77b6f24e0bed4c73ed591253f4b87b5b5aaf144e1d63');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
await MeshoptSimplifier.ready;

async function load(archive, file) {
  const bytes = execFileSync('unzip', ['-p', archive, file], { maxBuffer: 6 << 20 });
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

const format = { joints: [], frames: 0, rigs: [], actors: [], supportStride: 5 };
let grip;
const buffers = [];
const half = THREE.DataUtils.toHalfFloat;
const tracked = ['Bip01_L_Foot', 'Bip01_R_Foot', 'Bip01_Head'];
const frames = [];

async function skeleton(gender) {
  const { scene, animations } = await load(motion, `rocketbox-anims-${gender}.glb`);
  const mixer = new THREE.AnimationMixer(scene);
  scene.updateMatrixWorld();
  // Keep all the finger chains. Facial joints are different on every head;
  // the fitted facial shapes below take their place.
  if (!format.joints.length) format.joints = animations.find(t => t.name === 'walk').tracks
    .filter(t => t.name.endsWith('.quaternion') && !t.name.includes('Eye')).map(t => t.name.split('.')[0]);
  const bones = format.joints.map(name => scene.getObjectByName(name));
  const bind = bones.map(b => b.matrixWorld.clone());
  const inverse = bind.map(matrix => matrix.clone().invert());
  const pelvis = scene.getObjectByName('Bip01_Pelvis'), basis = new THREE.Matrix4();
  const q = new THREE.Quaternion(), dual = new THREE.Quaternion(), v = new THREE.Vector3();
  const shoes = ['L', 'R'].map(side => {
    const foot = scene.getObjectByName(`Bip01_${side}_Foot`);
    return { foot, rest: foot.getWorldQuaternion(new THREE.Quaternion()).invert() };
  });
  const parent = new THREE.Quaternion(), step = new THREE.Quaternion(), lateral = new THREE.Vector3(1, 0, 0);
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
      clavicle: pivot(side + '_Clavicle'), shoulder: pivot(side + '_UpperArm'),
      elbow: pivot(side + '_Forearm'), wrist: pivot(wrist),
      align: new THREE.Quaternion().setFromRotationMatrix(align).normalize().toArray().map(n => +n.toFixed(7)),
      fingers: Array.from({ length: 5 }, (_, k) =>
        ['', '1', '2'].flatMap(suffix => pivot(`${side}_Finger${k}${suffix}`))),
    };
  });
  // Measured from the lowest skinned shoe across the seated take.
  const legs = ['L', 'R'].map(side => ({
    hip: pivot(side + '_Thigh'), knee: pivot(side + '_Calf'), ankle: pivot(side + '_Foot'),
  }));
  const rig = { arms, legs, spine: pivot('Spine1'), eye: pivot('LEye'), head: pivot('Head'),
    chairLift: gender === 'female' ? .016 : .007 };
  for (const [name, rate] of Object.entries(clips)) {
    const clip = animations.find(c => c.name === name);
    assert.ok(clip.userData.loop || name === 'wave');
    const count = Math.round(clip.duration * rate);
    const root = clip.tracks.find(t => t.name === 'Bip01_Pelvis.position').values;
    const stride = root.at(-1) - root[2];
    const previous = bones.map(() => new THREE.Quaternion());
    rig[name] = { start: format.frames, count, duration: clip.duration, stride };
    const action = mixer.clipAction(clip);
    if (!clip.userData.loop) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    action.play();
    for (let frame = 0; frame <= count; frame++) {
      const t = (clip.userData.loop ? frame % count : frame) / count;
      mixer.setTime(clip.duration * t);
      // The game already advances the root along the path.
      pelvis.position.z -= t * stride;
      scene.updateMatrixWorld();
      if (name === 'walk' || name === 'stroll') for (const { foot, rest } of shoes) {
        // A slow walk has less heel strike and push-off than the long
        // source stride. Keep the toe joint's independent bend at release.
        foot.getWorldQuaternion(q);
        step.multiplyQuaternions(q, rest);
        const pitch = Math.asin(THREE.MathUtils.clamp(v.set(0, 0, 1).applyQuaternion(step).y, -1, 1));
        const lift = Math.max(0, pitch - .02), release = THREE.MathUtils.smoothstep(-pitch, .31, 1.31);
        let roll = name === 'stroll' ? .883 * lift - .52 * release : .714 * lift - .37 * release;
        // Recover from push-off as the foot passes the standing leg.
        // Keeping the toe pointed down forces the knee up to clear the floor.
        const pass = THREE.MathUtils.smoothstep(v.setFromMatrixPosition(foot.matrixWorld).z, -.29, -.033);
        roll -= pass * .67 * Math.max(0, -pitch - roll - .104);
        if (!roll) continue;
        foot.parent.getWorldQuaternion(parent).invert();
        foot.quaternion.copy(step.setFromAxisAngle(lateral, roll)).multiply(q).premultiply(parent);
        foot.updateMatrixWorld(true);
      }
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
assert.equal(frames.length, format.frames * (format.joints.length * 8 + 12));
buffers.push(Buffer.from(new Uint16Array(frames).buffer));
const motionData = Float32Array.from(frames, THREE.DataUtils.fromHalfFloat);

// During a roll the ankle moves but the part of the sole touching the
// ground should not. Measure the same vertices on both sides of each
// sample, so transferring weight from heel to toe isn't itself a slide.
function plant(samples, clip, values, side) {
  const { smoothstep } = THREE.MathUtils;
  const steps = [];
  let drift = 0, flight = 0;
  for (let i = 0; i < clip.count; i++) {
    const a = samples[i], b = samples[i + 1];
    let sum = 0, weight = 0, gap = Infinity;
    for (const [j, p] of a.feet[side].entries()) {
      const q = b.feet[side][j];
      const above = Math.max(p.y - a.ground, q.y - b.ground);
      const w = 1 - smoothstep(above, .001, .013);
      sum += w * (q.z - p.z);
      weight += w;
      gap = Math.min(gap, above);
    }
    // The runtime shortens the track, not the shoe. Fit the roll at the
    // middle of its stride range, in the unshortened track's coordinates.
    const dz = b.mark[side] - a.mark[side];
    const slip = weight ? (dz + (sum / weight - dz) / .79 + clip.stride / clip.count)
      * (1 - smoothstep(gap, .003, .013)) : 0;
    const free = smoothstep(gap, .013, .047);
    steps.push({ slip, free });
    drift += slip;
    flight += free;
  }
  assert.ok(flight > 0 && flight < clip.count, 'Missing foot contact or swing');
  // Return the accumulated correction during free swing. Centre the
  // periodic track so the average stride and the loop seam stay fixed.
  let z = 0;
  const path = steps.map(({ slip, free }) => {
    const start = z;
    z += drift * free / flight - slip;
    return start;
  });
  const mean = path.reduce((s, p) => s + p, 0) / path.length;
  for (let i = 0; i <= clip.count; i++) {
    const shift = Math.round(1000 * (path[i % clip.count] - mean));
    assert.ok(Math.abs(shift) < 128, `Excessive shoe displacement: ${shift} mm`);
    values[format.supportStride * i + 1 + side] = shift;
  }
}

// Two skeletons, but a different heel and toe profile on every shoe.
// Store ground height, both track offsets and both swing corrections in mm.
function supportPlane({ xyz, joints, weights }, clip) {
  const stride = format.joints.length * 8 + 12;
  const q = new THREE.Quaternion(), d = new THREE.Quaternion(), temp = new THREE.Quaternion();
  const pointRotation = new THREE.Quaternion(), values = new Int8Array(format.supportStride * (clip.count + 1));
  const samples = [];
  for (let f = 0; f <= clip.count; f++) {
    const start = (clip.start + f) * stride;
    const feet = [[], []];
    const mark = [motionData[start + stride - 10], motionData[start + stride - 6]];
    let ground = Infinity;
    for (let i = 0; i < xyz.length / 3; i++) {
      if (xyz[3 * i + 1] > .107) continue;
      pointRotation.fromArray(motionData, start + 8 * joints[4 * i]);
      q.set(0, 0, 0, 0);
      d.set(0, 0, 0, 0);
      for (let j = 4 * i; j < 4 * i + 4 && weights[j]; j++) {
        const slot = start + 8 * joints[j];
        temp.fromArray(motionData, slot);
        const w = temp.dot(pointRotation) < 0 ? -weights[j] : weights[j];
        q.set(q.x + w * temp.x, q.y + w * temp.y, q.z + w * temp.z, q.w + w * temp.w);
        temp.fromArray(motionData, slot + 4);
        d.set(d.x + w * temp.x, d.y + w * temp.y, d.z + w * temp.z, d.w + w * temp.w);
      }
      const scale = 2 / q.lengthSq();
      d.multiply(temp.copy(q).conjugate());
      const point = new THREE.Vector3().fromArray(xyz, i * 3).applyQuaternion(q.normalize());
      point.y += scale * d.y;
      point.z += scale * d.z;
      feet[Number(xyz[i * 3] < 0)].push(point);
      ground = Math.min(ground, point.y);
    }
    assert.ok(Math.abs(ground) < .05, `Walking shoe off the ground: ${ground}`);
    const offset = format.supportStride * f;
    values[offset] = Math.round(1000 * ground);
    for (const [side, shoe] of feet.entries()) {
      // Short steps need less lift. Measure spare clearance under the
      // actual boot, including the bent toe; never move a planted sole.
      const gap = Math.min(...shoe.map(p => p.y)) - ground;
      const landing = THREE.MathUtils.smoothstep(mark[side], .164, .302);
      const spare = Math.max(0, gap - (.016 - .009 * landing));
      const lower = Math.round((800 + 109 * landing) * spare * THREE.MathUtils.smoothstep(spare, 0, .023));
      assert.ok(lower < 128, `Excessive swing height: ${gap} m`);
      values[offset + 3 + side] = lower;
    }
    samples.push({ ground, feet, mark });
  }
  plant(samples, clip, values, 0);
  plant(samples, clip, values, 1);
  return values;
}

async function actor(name) {
  const { scene, parser, slots } = await load(models, `${name}.high.glb`);
  const rig = Number(name.startsWith('Male'));
  const xyz = [], normal = [], uv = [], joints = [], weights = [], region = [], indices = [];
  const shapes = [['MouthDimpleLeft', 'MouthDimpleRight'], ['MouthSmileLeft', 'MouthSmileRight', 'CheekSquintLeft', 'CheekSquintRight'],
    ['JawOpen'], ['MouthUpperUpLeft', 'MouthUpperUpRight'], ['NoseSneerLeft', 'NoseSneerRight'],
    ['MouthClose'], ['MouthLowerDownLeft', 'MouthLowerDownRight'], ['MouthFunnel']];
  const smileWeights = [1, 1, .48, .48];
  // Only the cheek lift crosses the eye/cheek boundary. Share the
  // remaining channels between the lid controls and the lip muscles.
  const upper = [...shapes];
  upper[0] = ['EyeBlinkLeft', 'EyeBlinkRight'];
  upper[2] = ['EyeWideLeft', 'EyeWideRight'];
  upper[3] = ['BrowInnerUp', 'BrowOuterUpLeft', 'BrowOuterUpRight'];
  upper[4] = ['EyeSquintLeft', 'EyeSquintRight'];
  upper[5] = ['EyeLookDownLeft', 'EyeLookDownRight'];
  upper[6] = ['BrowDownLeft', 'BrowDownRight'];
  upper[7] = ['EyeLookUpLeft', 'EyeLookUpRight'];
  const changes = Array.from({ length: 2 * shapes.length }, () => []);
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
    const p = new THREE.Vector3(), delta = new THREE.Vector3(), slope = new THREE.Vector3();
    const targets = set => set.map(label => {
      const key = Object.keys(mesh.morphTargetDictionary ?? {}).find(key => key.endsWith('_' + label));
      if (!key) return;
      const index = mesh.morphTargetDictionary[key];
      return { point: g.morphAttributes.position[index], normal: g.morphAttributes.normal[index] };
    }).filter(Boolean);
    const morphs = shapes.map(targets), lids = upper.map(targets);
    if (area === 1) {
      assert.deepEqual(morphs.map(m => m.length), shapes.map(m => m.length));
      assert.deepEqual(lids.map(m => m.length), upper.map(m => m.length));
    }
    for (let i = 0; i < position.count; i++) {
      xyz.push(...p.fromBufferAttribute(position, i).applyMatrix4(lift).toArray());
      const eye = area === 1 && Math.abs(p.y - format.rigs[rig].eye[1]) < .021 &&
        tex.getY(i) > .85 && tex.getX(i) > .2 && tex.getX(i) < .33;
      const upperFace = p.y > format.rigs[rig].eye[1] - .024;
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
      for (const [k, set] of (upperFace ? lids : morphs).entries()) {
        delta.setScalar(0);
        slope.setScalar(0);
        for (const [j, attr] of set.entries()) {
          const w = k === 1 ? smileWeights[j] : 1;
          delta.addScaledVector(p.fromBufferAttribute(attr.point, i), w);
          slope.addScaledVector(p.fromBufferAttribute(attr.normal, i), w);
        }
        changes[k].push(...delta.multiplyScalar(meter * 2500).toArray().map(Math.round));
        changes[k + shapes.length].push(...slope.multiplyScalar(72).toArray().map(Math.round));
      }
    }
  });
  joinCollar({ xyz, region, joints, weights }, format.rigs[rig].eye);
  const [far] = MeshoptSimplifier.simplify(new Uint32Array(indices), new Float32Array(xyz), 3,
    Math.floor(indices.length * .24 / 3) * 3, .009, ['Prune']);
  // Both moving eyes are on the head map. Keep the whole island together
  // even where the artist weighted its rim to a lid.
  assert.ok(region.includes(3));
  for (const list of [indices, far]) for (let i = 0; i < list.length; i += 3)
    assert.ok(region[list[i]] === region[list[i + 1]] && region[list[i]] === region[list[i + 2]], `${name}: split material`);
  const sky = visibility(xyz, normal, region, indices);
  const shape = { xyz, normal, uv, region, joints, weights, indices, changes, sky };
  if (name === 'Male_Adult_05') grip = wheelHand(shape, format.joints, format.rigs[rig].arms[1]);
  const digits = new Set(format.joints.flatMap((name, i) => /_(Hand|Finger)/.test(name) ? [i] : []));
  refine(shape, digits);
  eyelids(shape, format.rigs[rig].eye);
  fingertips(shape, format.joints, format.rigs[rig]);
  hair(name, format.rigs[rig].eye, format.joints.indexOf('Bip01_Head'), shape);
  const vertices = xyz.length / 3;
  assert.ok(vertices > 0 && vertices < 65536 && xyz.every(x => Math.abs(x) < 2));
  const fit = format.rigs[rig];
  format.actors.push({ name, rig, vertices, near: indices.length, far: far.length,
    ear: earpiece(shape, fit.eye), lapel: lapel(shape, fit) });
  const surface = Uint8Array.from(region.flatMap((area, i) => [area, sky[i]]));
  // Each component carries both a position delta and a normal delta.
  // Eight separate normal attributes would exceed WebGL2's 16 slots.
  const byte = n => THREE.MathUtils.clamp(n, -127, 127);
  const morphs = shapes.map((_, k) => Int16Array.from(changes[k], (shift, i) =>
    256 * byte(shift) + 128 + byte(changes[k + shapes.length][i])));
  const arrays = [Int16Array.from(xyz, x => Math.round(16000 * x)), new Uint16Array(uv),
    new Uint16Array(indices), new Uint16Array(far), new Int8Array(normal), surface,
    new Uint8Array(joints), new Uint8Array(weights)];
  for (const array of arrays) buffers.push(Buffer.from(array.buffer));
  if (vertices % 2) buffers.push(Buffer.alloc(1));
  for (const array of morphs) buffers.push(Buffer.from(array.buffer));
  const { walk, stroll } = format.rigs[rig];
  buffers.push(Buffer.from(supportPlane(shape, walk)), Buffer.from(supportPlane(shape, stroll)));
  if ((walk.count + stroll.count) % 2) buffers.push(Buffer.alloc(1));
}

for (const name of names) await actor(name);
const bytes = Buffer.concat(buffers);
const packed = gzipSync(bytes, { level: 9 });
const tones = execFileSync('python', [fileURLToPath(new URL('crowd-maps.py', import.meta.url)), models, ...names],
  { input: JSON.stringify(grip.texels) });
delete grip.texels;
writeFileSync(join(out, 'wheel-hand.json'), JSON.stringify({ ...grip, tones: JSON.parse(tones) }) + '\n');
writeFileSync(join(out, 'citizens.bin'), packed);
writeFileSync(join(out, 'citizens.json'), JSON.stringify(format, null, 2) + '\n');
console.log(`${names.length} adults, ${format.frames} joint frames, ${bytes.length} bytes (${packed.length} compressed).`);
