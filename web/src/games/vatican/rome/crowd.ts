import * as THREE from 'three';
import type { TileLoader } from '../surfaces';
import colour from '../surfaces/citizens.webp';
import detail from '../surfaces/citizens-detail.webp';
import smallColour from '../surfaces/citizens-low.webp';
import smallDetail from '../surfaces/citizens-detail-low.webp';
import packed from './citizens.bin?url';
import cast from './citizens.json';
import { crowdMaterials } from './crowd-material';
import { crowdPose } from './crowd-pose';
import type { FigurePose } from './figures';
import { detailOffset, expressionOffset, gazeOffset, rowWidth } from './figures-mesh';

const joints = cast.joints.length * 8;
const frameSize = joints + 12; // Left sole, right sole and head pivot.
const rowSize = frameSize + 28;

// The offline packer keeps two index ranges on one rest mesh. Crossing the
// detail boundary never changes a person's face, clothes or animation phase.
export function unpackCrowd(bytes: ArrayBuffer) {
  let offset = 0;
  function take(length: number) {
    offset += length;
    return offset - length;
  }
  const half = new Uint16Array(bytes, take(cast.frames * frameSize * 2), cast.frames * frameSize);
  const frames = Float32Array.from(half, THREE.DataUtils.fromHalfFloat);
  const models = cast.actors.map(({ name, vertices: n, rig, near, far }) => {
    const points = new Int16Array(bytes, take(n * 6), n * 3);
    const position = new THREE.BufferAttribute(Float32Array.from(points, x => x / 16000), 3);
    const uv = new THREE.BufferAttribute(new Uint16Array(bytes, take(n * 4), n * 2), 2, true);
    const faces = new Uint16Array(bytes, take(near * 2), near);
    const distant = new Uint16Array(bytes, take(far * 2), far);
    const normal = new THREE.BufferAttribute(new Int8Array(bytes, take(n * 3), n * 3), 3, true);
    const region = new THREE.BufferAttribute(new Uint8Array(bytes, take(n), n), 1);
    const links = new THREE.BufferAttribute(new Uint8Array(bytes, take(n * 4), n * 4), 4);
    const weights = new THREE.BufferAttribute(new Uint8Array(bytes, take(n * 4), n * 4), 4, true);
    const shape = () => new THREE.BufferAttribute(new Int8Array(bytes, take(n * 3), n * 3), 3);
    const blink = shape(), smile = shape(), jaw = shape(), brow = shape();
    const meshes = [distant, faces].map(indices => {
      const g = new THREE.InstancedBufferGeometry();
      for (const [key, value] of Object.entries({ position, normal, uv, region, links, weights, blink, smile, jaw, brow }))
        g.setAttribute(key, value);
      return g.setIndex(new THREE.BufferAttribute(indices, 1));
    });
    return { name, clips: cast.rigs[rig], meshes };
  });
  if (offset !== bytes.byteLength) throw new Error(`Unexpected crowd data size: ${bytes.byteLength}, expected ${offset}`);
  return { frames, models };
}

async function loadMotion() {
  const response = await fetch(packed);
  if (!response.ok || !response.body) throw new Error(`Could not load crowd data: ${response.status}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return unpackCrowd(await new Response(stream).arrayBuffer());
}

export async function loadCrowd(tile: TileLoader, high: boolean) {
  const [atlas, relief, motion] = await Promise.all([
    tile(high ? colour : smallColour, true), tile(high ? detail : smallDetail), loadMotion(),
  ]);
  atlas.flipY = relief.flipY = false;
  return { ...motion, atlas, relief };
}

export type Crowd = Awaited<ReturnType<typeof loadCrowd>>;
type Clip = (typeof cast.rigs)[number]['idle'];
type Batch = (name: string, level: number, source: () => THREE.InstancedBufferGeometry,
  material: THREE.Material) => (index: number) => void;

function sample(clip: Clip, cycles: number) {
  return clip.start + (cycles - Math.floor(cycles)) * clip.count;
}

const height = (p: FigurePose, seed: number) => p.pose === 'sit' ? .993 : .934 + .111 * seed;

// Assign seats once, before distance culling. A newly visible neighbor
// cannot change a face already on screen, even after a replay seek.
export function seatLikeness(person: FigurePose, people: readonly FigurePose[]) {
  const n = cast.actors.length, space = new Float32Array(n).fill(9 ** 2);
  for (const other of people) {
    if (other.likeness === undefined) continue;
    const d2 = (person.x - other.x) ** 2 + (person.z - other.z) ** 2;
    space[other.likeness] = Math.min(space[other.likeness], d2);
  }
  let best = person.id % n;
  for (let i = 1; i < n; i++) {
    const candidate = (person.id + i * 5) % n;
    if (space[candidate] > space[best]) best = candidate;
  }
  return best;
}

export function createCrowd(art: Crowd, high: boolean, capacity: number, shadows: THREE.InstancedMesh, batch: Batch) {
  const data = new Float32Array(capacity * rowSize), { frames } = art;
  const direct = crowdPose(data);
  const rows = new THREE.DataTexture(data, rowSize / 4, capacity, THREE.RGBAFormat, THREE.FloatType);
  const { material, depth } = crowdMaterials(art, rows, high);
  const actors = art.models.map(({ name, clips, meshes }) => ({
    clips, levels: meshes.map((g, level) => batch(name, level, () => g, material)),
    cast: depth && batch(name, 0, () => meshes[0], depth),
  }));
  const world = new THREE.Matrix4(), mark = new THREE.Matrix4(), scale = new THREE.Vector3();
  const { smoothstep, lerp } = THREE.MathUtils;
  let ground = 0;

  function shade(x: number, z: number, w: number, h: number) {
    mark.makeScale(w, 1, h).setPosition(x, ground, z).premultiply(world);
    shadows.setMatrixAt(shadows.count++, mark);
  }

  // Sample the skeleton once per instance, not per vertex. The two takes
  // of a walk have different stride lengths. The path owns all translation.
  function place(p: FigurePose, instance: number, seconds: number, seed: number, d2: number,
    gait?: Float32Array, reading = false, attention = 0) {
    const id = Math.abs(p.id);
    // Permute each block of consecutive IDs, so a group waiting together
    // isn't a row of twins and different stations don't repeat the same cast.
    const block = Math.floor(id / actors.length);
    const actor = actors[p.likeness ?? (5 * id + (Math.imul(block, 0x9e3779b9) >>> 16)) % actors.length];
    const { clips } = actor, sit = p.pose === 'sit', chat = p.gesture === 'chat';
    const size = height(p, seed);
    const build = .965 + .071 * Math.sin(42 * seed) + .046 * seed;
    const table = sit && p.gesture === 'table' && !reading;
    const idle = sit ? table ? clips.sit_table_idle : clips.sit_chair_idle
      : chat ? clips.talk : seed < .23 && !p.gesture && !p.suitcase ? clips.idle_look_around : clips.idle;
    const walk = seed < .26 ? clips.stroll : clips.walk;
    const time = seconds + seed * 41;
    const weight = sit ? 0 : smoothstep(p.speed ?? 0, .025, .66);
    const base = sample(idle, time / idle.duration);
    const step = sample(walk, (p.distance ?? seconds * (p.speed ?? 0)) / (walk.stride * size) + seed);
    const first = weight === 1 ? step : base;
    const a = Math.floor(first) * frameSize, t = first % 1;
    const row = instance * rowSize;
    for (let i = 0; i < frameSize; i++) data[row + i] = lerp(frames[a + i], frames[a + frameSize + i], t);
    if (weight > 0 && weight < 1) {
      const b = Math.floor(step) * frameSize, f = step % 1;
      for (let i = 0; i < frameSize; i++)
        data[row + i] = lerp(data[row + i], lerp(frames[b + i], frames[b + frameSize + i], f), weight);
    }
    world.makeRotationY(Math.PI - p.yaw).scale(scale.set(size * build, size, size)).setPosition(p.x, p.y, p.z);
    if (p.suitcase) {
      // Settle over the foot nearest the case instead of locking the elbow.
      world.setPosition(lerp(p.x, p.suitcase.x, .14), p.y, lerp(p.z, p.suitcase.z, .14));
    }
    // The crossed leg on the chair take brings the supporting shoe slightly
    // below the reference toe plane. Keep the shadows on the original deck.
    const lift = sit && !table ? clips.chairLift : .003;
    world.elements[13] += lift;
    ground = (.009 - lift) / size;
    world.toArray(data, row + frameSize);
    const controls = row + frameSize + 16;
    data.fill(0, controls, controls + 8);
    data[controls + 3] = seed;
    data.set(clips.eye, controls + 8);
    if (gait) {
      const phone = reading || p.gesture === 'photo';
      const side = p.suitcase?.side ?? (phone ? 1 : p.gesture === 'point' ? -1 : 0);
      const i = instance * rowWidth * 4, gaze = i + gazeOffset * 4;
      const detail = i + detailOffset * 4, expression = i + expressionOffset * 4;
      data[controls] = 1 - gait[gaze + 2];
      if (gait[detail + 3] > 0) {
        data[controls + 1] = .87 * gait[expression];
        data[controls + 2] = (chat ? .68 : .23) * gait[detail];
        data[controls + 7] = .52 * gait[expression + 2];
      }
      data[controls + 4] = -.4 * gait[gaze];
      data[controls + 5] = -.39 * gait[gaze + 1];
      data[controls + 6] = .47 * gait[detail + 1];
      direct(clips, world, row, gait, instance, attention, side, phone, !!p.suitcase, controls + 4, reading);
    }
    actor.levels[Number(d2 < (high ? 225 : 81))](instance);
    if (d2 < 900) actor.cast?.(instance);
    if (sit) {
      // The footwell and the seat are different receiving planes.
      ground += .453 / size;
      shade(0, .046, .241, .163);
      ground -= .453 / size;
    } else shade(0, .047, high ? .417 : .485, high ? .395 : .426);
    for (let i = row + joints; i < row + joints + 8; i += 4) {
      const foot = 1 - smoothstep(data[i + 1], .054, .175);
      if (foot > .12) shade(data[i], data[i + 2], .117 * foot, .217 * foot);
    }
  }
  return { place, rows, material, depth, height };
}
