import * as THREE from 'three';
import { sampleBlink, type Breath } from '../../../engine/living-body';
import { fitSteps } from '../../../engine/walking-path';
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
import { checkCall, driverPose, lookPhase, photoPhase } from './figures-gait';
import { detailOffset, expressionOffset, gazeOffset, rowWidth } from './figures-mesh';

const joints = cast.joints.length * 8;
const frameSize = joints + 12; // Left sole, right sole and head pivot.
// Root, expression controls, two wrists, held object centre and inverse rotation.
const rowSize = frameSize + 48;

// The offline packer keeps two index ranges on one rest mesh. Crossing the
// detail boundary never changes a person's face, clothes or animation phase.
function unpackMotion(bytes: ArrayBuffer) {
  let offset = 0;
  function take(length: number) {
    offset += length;
    return offset - length;
  }
  const half = new Uint16Array(bytes, take(cast.frames * frameSize * 2), cast.frames * frameSize);
  const frames = Float32Array.from(half, THREE.DataUtils.fromHalfFloat);
  const models = cast.actors.map(({ name, vertices: n, rig, near, far, ear, lapel }) => {
    const points = new Int16Array(bytes, take(n * 6), n * 3);
    const position = new THREE.BufferAttribute(Float32Array.from(points, x => x / 16000), 3);
    const uv = new THREE.BufferAttribute(new Uint16Array(bytes, take(n * 4), n * 2), 2, true);
    const faces = new Uint16Array(bytes, take(near * 2), near);
    const distant = new Uint16Array(bytes, take(far * 2), far);
    const normal = new THREE.BufferAttribute(new Int8Array(bytes, take(n * 3), n * 3), 3, true);
    const region = new THREE.BufferAttribute(new Uint8Array(bytes, take(n * 2), n * 2), 2);
    const links = new THREE.BufferAttribute(new Uint8Array(bytes, take(n * 4), n * 4), 4);
    const weights = new THREE.BufferAttribute(new Uint8Array(bytes, take(n * 4), n * 4), 4, true);
    take(n % 2);
    const shape = () => new THREE.BufferAttribute(new Int16Array(bytes, take(n * 6), n * 3), 3);
    const blink = shape(), smile = shape(), jaw = shape(), brow = shape(), squint = shape(), press = shape();
    const furrow = shape(), rounding = shape();
    const attributes = { position, normal, uv, region, links, weights, blink, smile, jaw, brow, squint, press, furrow, rounding };
    const meshes = [distant, faces].map(indices => {
      const g = new THREE.InstancedBufferGeometry();
      for (const [key, value] of Object.entries(attributes)) g.setAttribute(key, value);
      return g.setIndex(new THREE.BufferAttribute(indices, 1));
    });
    const clips = cast.rigs[rig];
    const soles = (clip: typeof clips.walk) => {
      const length = cast.supportStride * (clip.count + 1);
      return new Int8Array(bytes, take(length), length);
    };
    const walkGround = soles(clips.walk), strollGround = soles(clips.stroll);
    take(offset % 2);
    return { name, clips, meshes, walkGround, strollGround, ear, lapel };
  });
  if (offset !== bytes.byteLength) throw new Error(`Unexpected crowd data size: ${bytes.byteLength}, expected ${offset}`);
  return { frames, models };
}

export function unpackCrowd(bytes: ArrayBuffer): Omit<Crowd, 'atlas' | 'relief'> {
  // Keep the batch factory with the motion pack, whether the caller supplies
  // its own textures or loads them asynchronously through loadCrowd.
  return {
    ...unpackMotion(bytes),
    createBatch(this: CrowdArt, high, capacity, shadows, batch, deck) {
      return createCrowd(this, high, capacity, shadows, batch, deck);
    },
  };
}

async function loadMotion() {
  const response = await fetch(packed);
  if (!response.ok || !response.body) throw new Error(`Could not load crowd data: ${response.status}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  return unpackCrowd(await new Response(stream).arrayBuffer());
}

export async function loadCrowd(tile: TileLoader, high: boolean): Promise<Crowd> {
  const [atlas, relief, motion] = await Promise.all([
    tile(high ? colour : smallColour, true), tile(high ? detail : smallDetail), loadMotion(),
  ]);
  atlas.flipY = relief.flipY = false;
  return { ...motion, atlas, relief };
}

type CrowdArt = ReturnType<typeof unpackMotion> & { atlas: THREE.Texture; relief: THREE.Texture };
type Batch = (name: string, level: number, source: () => THREE.InstancedBufferGeometry,
  material: THREE.Material) => (index: number) => void;
export interface Crowd extends CrowdArt {
  createBatch(high: boolean, capacity: number, shadows: THREE.InstancedMesh, batch: Batch, deck?: number): ReturnType<typeof createCrowd>;
}
type Clip = (typeof cast.rigs)[number]['idle'];

function sample(clip: Clip, cycles: number) {
  return clip.start + (cycles - Math.floor(cycles)) * clip.count;
}

const height = (p: FigurePose, seed: number) => driverPose(p) ? 1 : p.pose === 'sit' ? .993 : .934 + .111 * seed;

function appearance(id: number) {
  const n = cast.actors.length, block = Math.floor(id / n);
  return (5 * id + (Math.imul(block, 0x9e3779b9) >>> 16)) % n;
}

// Assign looks once, before distance culling. A newly visible neighbor
// cannot change a face already on screen, even after a replay seek.
export function seatLikeness<T extends FigurePose>(person: T, people: readonly T[], radius = 9, reserved: readonly number[] = [],
  distanceSquared?: (a: T, b: T) => number) {
  const n = cast.actors.length, space = new Float32Array(n).fill(radius ** 2);
  for (const look of reserved) space[look] = 0;
  const first = appearance(person.id);
  for (const other of people) {
    if (other.likeness === undefined) continue;
    const d2 = distanceSquared ? distanceSquared(person, other) : (person.x - other.x) ** 2 + (person.z - other.z) ** 2;
    space[other.likeness] = Math.min(space[other.likeness], d2);
  }
  let best = first;
  for (let i = 1; i < n; i++) {
    const candidate = (first + i * 5) % n;
    if (space[candidate] > space[best]) best = candidate;
  }
  return best;
}

export function castPassengers(people: FigurePose[], boarding: readonly number[] = []) {
  const assigned: FigurePose[] = [];
  // Reserve the queue's faces before seating anyone next to the open
  // doors. Allocate before distance culling so riders keep their looks.
  for (const p of people.slice().sort((a, b) => Math.abs(a.z) - Math.abs(b.z))) {
    p.likeness = seatLikeness(p, assigned, 16, boarding);
    assigned.push(p);
  }
}

export function createCrowd(art: CrowdArt, high: boolean, capacity: number, shadows: THREE.InstancedMesh, batch: Batch, deck = 0) {
  const data = new Float32Array(capacity * rowSize), { frames } = art;
  const { settle, direct, coverHands, tracks } = crowdPose(data);
  const rows = new THREE.DataTexture(data, rowSize / 4, capacity, THREE.RGBAFormat, THREE.FloatType);
  const { material, depth } = crowdMaterials(art, rows, high, deck);
  const actors = art.models.map(({ name, clips, meshes, walkGround, strollGround, ear, lapel }) => ({
    clips, walkGround, strollGround, ear, lapel, ponytail: name === 'Female_Adult_07',
    levels: meshes.map((g, level) => batch(name, level, () => g, material)),
    cast: batch(name, 0, () => meshes[0], depth),
  }));
  const world = new THREE.Matrix4(), mark = new THREE.Matrix4(), scale = new THREE.Vector3();
  const swingDrop = new THREE.Vector2();
  const steps = { stride: 0, cycle: 0, offset: 0, second: false, lock: 0 };
  const { smoothstep, lerp } = THREE.MathUtils;
  let ground = 0;

  function shade(x: number, z: number, w: number, h: number, track?: typeof tracks[number]) {
    // Follow the pivot on the ground, not the ankle roll removed by a foot lock.
    if (track) mark.makeRotationFromQuaternion(track.lock ? track.tilt : track.heading).scale(scale.set(w, 1, h));
    else mark.makeScale(w, 1, h);
    mark.setPosition(x, ground + (track?.rise ?? 0), z).premultiply(world);
    shadows.setMatrixAt(shadows.count++, mark);
  }

  function blend(row: number, frame: number, weight: number) {
    const start = Math.floor(frame) * frameSize, t = frame % 1;
    let direction = 1;
    for (let i = 0; i < frameSize; i++) {
      if (i % 8 === 0) {
        // The two clips can reach the same orientation in opposite
        // hemispheres. Flip both halves of a joint, never the foot marks.
        let dot = 0;
        if (i < joints) for (let j = i; j < i + 4; j++) dot += data[row + j] * frames[start + j];
        direction = dot < 0 ? -1 : 1;
      }
      const value = lerp(frames[start + i], frames[start + frameSize + i], t);
      data[row + i] = lerp(data[row + i], direction * value, weight);
    }
  }

  // Sample the skeleton once per instance, not per vertex. The two takes
  // of a walk have different stride lengths. The path owns all translation.
  function place(p: FigurePose, instance: number, seconds: number, seed: number, breath: Breath, d2: number,
    gait?: Float32Array, reading = false, attention = 0, observer?: THREE.Vector3, strap = 0) {
    const id = Math.abs(p.id);
    // Permute each block of consecutive IDs, so a group waiting together
    // isn't a row of twins and different stations don't repeat the same cast.
    const actor = actors[p.likeness ?? appearance(id)];
    const { clips } = actor, sit = p.pose === 'sit', chat = p.gesture === 'chat';
    const size = height(p, seed);
    const driver = driverPose(p);
    // Keep both hands and the prop in the same metric frame. Non-uniform
    // shoulder scaling shears the far edge of a map out of the other palm.
    const build = driver || reading || p.suitcase || p.gesture === 'photo' || p.gesture === 'call'
      ? 1 : .965 + .071 * Math.sin(42 * seed) + .046 * seed;
    const table = sit && p.gesture === 'table' && !reading;
    const idle = sit ? table ? clips.sit_table_idle : clips.sit_chair_idle
      : chat ? clips.talk : p.gesture === 'listen' ? clips.listen
        : (seed < .23 || seed > .73) && !p.gesture && !p.suitcase ? clips.idle_look_around
          : !p.suitcase && seed > .48 ? clips.idle_breathe : clips.idle;
    const walk = (p.pace ?? Infinity) < 1.1 || seed < .2 || seed > .77 ? clips.stroll : clips.walk;
    // Advance the shortened stride by the same distance as the shoes.
    // Otherwise a planted foot will slide during each stance phase.
    // Choose a cadence from the cruising pace, not instantaneous speed:
    // a slowdown must not rephase every previous step on the route.
    const pace = p.pace ?? 1.4;
    const length = .896 + .228 * smoothstep(pace, 1.01, 1.49) - .144 * (1 - smoothstep(pace, .79, 1.02));
    const calling = p.gesture === 'call';
    // Each loop is two steps. Vary the cadence even at cruising speed:
    // a common maximum was locking groups of faster walkers in step.
    const variation = Math.sin(52 * seed);
    const minimum = 120 * (p.pace ?? 0) / ((137 - 8 * variation) * size * walk.stride);
    let stride = THREE.MathUtils.clamp(Math.max(minimum, length / walk.stride + .043 * variation - .032 * Number(reading || calling)),
      .555, .836 + .037 * variation);
    const time = seconds + seed * 41;
    const weight = sit ? 0 : smoothstep(p.speed ?? 0, .025, .66);
    const base = sample(idle, time / idle.duration);
    // Stagger the leading foot even among adjacent walkers.
    const foot = id * .723606798 % 1 + .053 * Math.sin(21 * seed);
    const plan = fitSteps(p, walk.stride * size * stride, foot >= .5, steps);
    if (plan) stride = plan.stride / (walk.stride * size);
    const cycle = plan?.cycle ?? (p.distance ?? seconds * (p.speed ?? 0)) / (walk.stride * size * stride) + foot;
    const step = sample(walk, cycle);
    const first = weight === 1 ? step : base;
    const a = Math.floor(first) * frameSize, t = first % 1;
    const row = instance * rowSize;
    for (let i = 0; i < frameSize; i++) data[row + i] = lerp(frames[a + i], frames[a + frameSize + i], t);
    if (p.gesture === 'wave') {
      // One greeting, not a looping arm swing. Fade both ends back into
      // the idle take so a seek or a change of LOD has no gesture state.
      const wave = clips.wave, photographer = p.companion?.photographer;
      const elapsed = photographer === undefined ? time % (wave.duration + 6.8 + 5 * seed)
        : photoPhase(seconds, photographer, p.portrait) * wave.duration / 4.3;
      if (elapsed < wave.duration) {
        const mix = smoothstep(Math.min(elapsed, wave.duration - elapsed), 0, .48);
        blend(row, sample(wave, elapsed / wave.duration), mix);
      }
    }
    if (weight > 0 && weight < 1) blend(row, step, weight);
    let floor = 0;
    tracks[0].lock = tracks[1].lock = 0;
    if (weight > 0 && !driver) {
      const sole = walk === clips.walk ? actor.walkGround : actor.strollGround;
      const i = cast.supportStride * (Math.floor(step) - walk.start);
      const support = (k: number) => .001 * weight * lerp(sole[i + k], sole[i + k + cast.supportStride], step % 1);
      floor = support(0);
      // Spare W beside each foot marker, before the two-leg solve.
      data[row + joints + 3] = support(1);
      data[row + joints + 7] = support(2);
      swingDrop.set(support(3), support(4));
      if (plan?.lock) {
        // The captured takes start on opposite legs. Keep the lower shoe
        // on its idle footprint until the weight shifts to the next step.
        const mid = Math.floor(sample(walk, plan.second ? .5 : 0)) * frameSize + joints;
        const side = Number(frames[mid + 1] > frames[mid + 5]), track = tracks[side];
        const start = Math.floor(base) * frameSize, rest = start + joints + 4 * side, ankle = start + 8 * track.ankle;
        track.anchor.fromArray(frames, rest).lerp(track.sole.fromArray(frames, rest + frameSize), base % 1);
        track.flat.fromArray(frames, ankle).normalize()
          .slerp(track.heading.fromArray(frames, ankle + frameSize).normalize(), base % 1);
        track.anchor.z -= plan.offset / size;
        track.anchor.y += floor;
        track.lock = plan.lock;
      }
    } else swingDrop.set(0, 0);
    const phase = lookPhase(seconds, seed);
    const response = attention * smoothstep(Math.cos(phase + .14), -.13, .83);
    world.makeRotationY(Math.PI - p.yaw).scale(scale.set(size * build, size, size)).setPosition(p.x, p.y, p.z);
    if (p.suitcase) {
      // Settle over the foot nearest the case instead of locking the elbow.
      world.setPosition(lerp(p.x, p.suitcase.x, .14), p.y, lerp(p.z, p.suitcase.z, .14));
    }
    if (!driver) settle(row, p, seed, seconds, weight, response, clips, cycle, stride, size, swingDrop, world, breath);
    // The shoe correction has been consumed. Reuse its slot for the face material.
    data[row + joints + 3] = breath.effort;
    // Unused W alongside the animated head pivot. Encode only hair
    // attached to the gathered cut, not the other loose hairstyles.
    if (actor.ponytail) data[row + frameSize - 1] = 2 + .37 * Math.sin(time * 1.52)
      + .56 * weight * Math.sin(2 * Math.PI * cycle - .52);
    // The crossed leg on the chair take brings the supporting shoe slightly
    // below the reference toe plane. Keep the shadows on the original deck.
    const lift = driver ? 0 : sit && !table ? clips.chairLift : .003 - size * floor;
    world.elements[13] += lift;
    ground = (.009 - lift) / size;
    world.toArray(data, row + frameSize);
    const controls = row + frameSize + 16;
    data.fill(0, controls, row + rowSize);
    data[controls + 3] = seed;
    data.set(clips.eye, controls + 8);
    if (gait) {
      const phone = reading || p.gesture === 'photo';
      const side = p.suitcase?.side ?? (phone ? 1 : p.gesture === 'point' || (sit && chat) ? -1 : 0);
      const i = instance * rowWidth * 4, gaze = i + gazeOffset * 4;
      const detail = i + detailOffset * 4, expression = i + expressionOffset * 4;
      data[controls + 4] = -.4 * gait[gaze];
      data[controls + 5] = -.39 * gait[gaze + 1];
      data[controls + 6] = .47 * gait[detail + 1];
      direct(clips, p, world, row, gait, instance, attention, side, phone, controls + 4, reading, seconds, strap, actor,
        response, observer);
      if ((phone || calling || p.gesture === 'ticket') && gait[detail + 3] > 0)
        coverHands(clips, world, gait, instance, controls + 16, p.gesture);
      if (!driver && !phone && attention > 0) {
        // A glance moves between the listener's eyes and mouth. Keep the
        // short fixation while the much slower head movement catches up.
        const phase = time * (1.82 + .61 * seed) + .119 * Math.sin(2.48 * time), fix = Math.floor(phase);
        const ease = smoothstep(phase - fix, 0, .112);
        const offset = (rate: number) => lerp(Math.sin(rate * (fix - 1)), Math.sin(rate * fix), ease);
        const listen = smoothstep(attention, .31, .84);
        const focusMouth = smoothstep(offset(1.94), .64, .95);
        const glance = (.018 + .029 * listen) * Math.tanh(2.7 * offset(2.47));
        data[controls + 4] += glance * attention * (1 - .87 * focusMouth);
        data[controls + 5] += (.017 * offset(1.94) + .098 * focusMouth * listen) * attention;
      }
      // The upper lid follows a downward fixation. Bring up the lower lid
      // with the cheeks, then relax the mouth between speech envelopes.
      const pause = attention * smoothstep(Math.sin(1.87 * time + 3 * seed), .72, .994);
      // A quick blink punctuates recognition, then the eyes open more
      // slowly as the head tips back. Recover from it between fixations.
      const nod = Math.atan2(Math.sin(phase + .164), Math.cos(phase + .164));
      const release = 1 - smoothstep(Math.abs(nod), .012, nod < 0 ? .093 : .167);
      const blink = Math.max(.983 * response * release, 1 - 1.126 * gait[gaze + 2]);
      const down = Math.max(0, data[controls + 5]);
      data[controls] = Math.min(1, blink + (1 - blink) * .79 * down);
      if (gait[detail + 3] > 0) {
        const beat = Math.sin(11.3 * time) + .48 * Math.sin(18.14 * time);
        // The brow rises on recognition, the cheek follows, then the
        // smile reaches the lips. Don't hold all three at their peak.
        const speech = chat ? gait[detail] : calling ? gait[detail] * (1 - checkCall(time)) : 0;
        const phrase = time * 2.81 + 11 * seed;
        const eyebrow = attention * smoothstep(Math.cos(phase + .94), .855, .998);
        const cheek = attention * smoothstep(Math.cos(phase + .16), .29, .937);
        const laugh = response * smoothstep(Math.sin(1.37 * time + 21 * seed), -.15, .81);
        // Recognition starts with a questioning look. One corner of the
        // mouth lifts before the smile opens, then settles after the nod.
        const question = eyebrow * (1 - cheek);
        const pull = Math.max(-.16, gait[expression] + .046 + .081 * response + .13 * cheek - .09 * laugh - .13 * question);
        const smile = (pull < .67 ? pull : .67 + .36 * Math.tanh((pull - .67) / .36)) + .055 * laugh;
        const grin = smoothstep(smile, .44, .91);
        const part = smoothstep(Math.sin(phrase - .47), -.43, .86);
        data[controls + 1] = smile;
        data[controls + 2] = .88 * speech + (.038 * attention + .094 * response + .153 * part) * grin + .087 * laugh;
        data[controls + 7] = .66 * gait[expression + 2] + .106 * Math.sin(time * 1.52) + .37 * eyebrow - .24 * cheek;
        data[controls + 11] = (reading ? .21 : .048) + .24 * Math.max(0, Math.sin(time * 1.61)) ** 4 * (1 - attention);
        data[controls + 12] = (.041 + .104 * grin + .166 * cheek + .081 * laugh + .086 * pause + .093 * question) * (1 - blink);
        data[controls + 13] = (.039 + .024 * Math.sin(seed * 31 + .87 * time)) *
          (1 - smoothstep(data[controls + 2], .013, .094));
        data[controls + 14] = .71 * gait[expression + 1] + .16 * Math.sin(23 * seed + time * .93)
          + .29 * grin * Math.sin(83 * seed) + (.32 * cheek - .35 * eyebrow) * Math.cos(47 * seed);
        data[controls + 15] = speech * (.66 + .45 * beat);
      }
    } else data[controls] = sampleBlink(seconds, seed);
    data[controls + 2] = Math.max(data[controls + 2], .16 * breath.exhale);
    actor.levels[Number(d2 < (high ? 225 : 144))](instance);
    if (p.pose === 'drive') return;
    if (d2 < (high ? 42 : 29) ** 2) actor.cast(instance);
    if (sit) {
      // The footwell and the seat are different receiving planes.
      ground += .453 / size;
      shade(0, .046, .241, .163);
      ground -= .453 / size;
    } else {
      // Weight the broad shadow towards the supporting leg. The shadow
      // beneath the rising heel stays on the ground under the toe.
      const left = row + joints, right = left + 4;
      const rise = driver ? 0 : tracks[0].rise - tracks[1].rise;
      const support = smoothstep(data[left + 1] - data[right + 1] - rise, -.084, .084);
      const x = lerp(data[left], data[right], support), z = lerp(data[left + 2], data[right + 2], support);
      shade(.56 * x, .38 * z, .45, .478);
    }
    for (let j = 0; j < 2; j++) {
      const i = row + joints + 4 * j, track = sit || driver ? undefined : tracks[j];
      const foot = 1 - smoothstep(data[i + 1] - (track?.rise ?? 0), .067, .158);
      if (foot > .12) shade(data[i], data[i + 2] + .064 * (1 - foot), .147 * foot, .267 * foot, track);
    }
  }
  return { place, rows, material, depth, height };
}
