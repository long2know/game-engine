import * as THREE from 'three';
import type { PlacedObject, Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { boxClipper, type PerspectiveClip } from '../perspective';
import { trafficStride, type Ride } from '../ride';
import type { CommonSurfaces } from '../surfaces';
import { automobileSeat, automobileSize, buildAutomobiles, type AutomobileKind } from './automobiles';
import { circuits } from './circuits';
import { crashEffects, type EffectsVehicle } from './crash-effects';
import { streetGround } from './edges';
import { motorino } from './motorino';
import { models, parkingPlan, type Bay } from './parking';
import { avenueAxis } from './sites';
import { skids } from './skids';
import type { Town } from './plan';

export interface TrafficLane {
  path: Vec2[];
  speed: number;
  cars: { offset: number; width: number; length: number; height: number; doorZ: number }[];
}

// Use existing bays and lane slots, keeping the other drivers' IDs and paint seeds stable.
const circulating: Partial<Record<number, AutomobileKind>> = {
  2: 'microbus', 8: 'beetle', 29: 'beetle', 55: 'microbus',
};
const doorZ = (kind: AutomobileKind) => kind === 'microbus' ? -1.03 : kind === 'beetle' ? .08 : .35;
function dimensions(kind: AutomobileKind, offset: number) {
  const { width, length, height } = automobileSize[kind];
  return { width, length, height, offset, doorZ: doorZ(kind) };
}

// The two turns join the carriageways without routing through the bollards,
// piazza or bridge. Offset to the right of the direction of travel in Italy.
function boulevard() {
  const path: Vec2[] = [];
  for (const side of [1, -1]) {
    const end = side === 1 ? 729 : 297;
    const r = side === 1 ? 5.45 : 6.86;
    // Widen into the apron at Piazza Pio XII. Leave the centre clear for
    // bikes turning back before the bollards, then tuck in around the trees.
    if (side < 0) path.push([avenueAxis(393) + 5.45, 393], [avenueAxis(375) + r, 375], [r, 324]);
    for (let i = 0; i <= 20; i++) {
      const angle = i * Math.PI / 20;
      const z = end + side * r * Math.sin(angle);
      path.push([avenueAxis(z) - side * r * Math.cos(angle), z]);
    }
    if (side < 0) path.push([-r, 324], [avenueAxis(375) - r, 375], [avenueAxis(393) - 5.45, 393]);
  }
  return path;
}

export async function buildTraffic(s: Studio, town: Town, art: CommonSurfaces, pause?: () => Promise<void>) {
  const { bays, random } = parkingPlan();
  const moving: AutomobileKind[] = [];
  const lanes: TrafficLane[] = [boulevard(), ...circuits].map((path, j) => {
    const distance = path.reduce((d, [x, z], k) => {
      const next = path[(k + 1) % path.length];
      return d + Math.hypot(next[0] - x, next[1] - z);
    }, 0);
    const count = Math.max(2, Math.floor(distance / 58));
    const offsets = j ? Array.from({ length: count }, (_, i) => (i + .18 + .52 * random()) * distance / count)
      // Keep the gaps on the inbound side for cars leaving parking.
      // A short outbound group clears the first crossing together.
      : [28, 96, 149, 264, 348, 417, 480, 527, 618, 497, 747, 826];
    const cars = offsets.map((offset, i) => {
      const regular = j ? (i % 3 === 1 ? 'classic' : 'hatch') : models[(i + 2) % models.length];
      const kind = circulating[moving.length] ?? regular;
      moving.push(kind);
      return dimensions(kind, offset);
    });
    return { path, speed: j ? 5.4 : 6.5, cars };
  });
  return buildFleet(s, art, (x, z) => streetGround(town, x, z), bays, lanes, moving, pause);
}

export async function buildFleet(s: Studio, art: CommonSurfaces, ground: (x: number, z: number) => number,
  bays: Bay[], lanes: TrafficLane[] = [], moving: AutomobileKind[] = [], pause?: () => Promise<void>) {
  const parking = bays.map(({ x, z, yaw, occupied = false, kind }) => ({ x, z, yaw, occupied, size: dimensions(kind, 0) }));
  const parked = bays.map(bay => bay.kind);
  const effects = crashEffects(s, ground);
  const affected: EffectsVehicle[] = [];
  const fleet = await buildAutomobiles(s, art, pause);
  const kinds = [...moving, ...parked];
  function info(id: number) {
    const kind = kinds[id];
    return { kind, ...automobileSize[kind], doorZ: doorZ(kind), seat: automobileSeat(kind) };
  }
  const range = s.high ? 195 : 127;
  let traffic: readonly number[] = [];
  let ride: Ride | undefined;
  function sync(frame: readonly number[], current?: Ride) {
    if (frame.length !== kinds.length * trafficStride) throw new Error('Unexpected traffic frame.');
    traffic = frame;
    ride = current;
  }
  // The map avoids stationary vehicles, but never treats the car you're
  // driving as an obstacle. Moving traffic is evaluated by the tick driver.
  function obstacles() {
    const out: PlacedObject[] = [];
    for (let i = 0; i < kinds.length; i++) {
      if (ride?.car?.driving && i === ride.car.id) continue;
      if (i < moving.length && !ride?.taken.includes(i)) continue;
      const k = i * trafficStride, { width, height, length } = automobileSize[kinds[i]];
      out.push({ id: `Parking ${i}`, at: [traffic[k], traffic[k + 1] + height / 2, traffic[k + 2]],
        size: [width, height, length], yaw: -traffic[k + 3], solid: true, material: 'paint' });
    }
    return out;
  }
  const test = boxClipper();
  // The car meshes share changing instance buffers. Sweep against their current
  // footprints rather than caching the triangles from a single traffic frame.
  const clip: PerspectiveClip = (from, to, radius) => {
    let clear = Infinity;
    const reach = from.distanceTo(to) + 4;
    for (let i = 0, k = 0; i < kinds.length; i++, k += trafficStride) {
      if (ride?.car?.id === i && (ride.car.driving || ride.car.busy)) continue;
      const x = traffic[k], z = traffic[k + 2];
      if (Math.abs(from.x - x) > reach || Math.abs(from.z - z) > reach) continue;
      const { width, length, height } = automobileSize[kinds[i]];
      clear = Math.min(clear, test(from, to, radius, x, traffic[k + 1], z, -traffic[k + 3], width, height, length));
    }
    return clear;
  };
  const orientation = new THREE.Euler(0, 0, 0, 'YXZ'), transform = new THREE.Matrix4(), lens = new THREE.Vector3();
  function chassis(kind: AutomobileKind, x: number, z: number, yaw: number) {
    const { wheelbase, width } = automobileSize[kind];
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const u = wheelbase * .5, v = (width - .37) * .5;
    const front = ground(x + sn * u, z - cs * u), rear = ground(x - sn * u, z + cs * u);
    const right = ground(x + cs * v, z + sn * v), left = ground(x - cs * v, z - sn * v);
    orientation.set(Math.atan2(front - rear, wheelbase), -yaw, Math.atan2(right - left, 2 * v));
    return (front + rear) / 2;
  }
  function mirrorMount(car: NonNullable<Ride['car']>) {
    const { kind, x, z, yaw } = car, pane = fleet.rearView(kind);
    if (!pane) throw new Error(`Missing rear-view mirror for ${kind}`);
    const y = chassis(kind, x, z, yaw);
    transform.makeRotationFromEuler(orientation).setPosition(x, y, z);
    lens.set(pane[0], pane[1], pane[2] + .001).applyMatrix4(transform);
    return transform.setPosition(lens);
  }
  function vehicle(kind: AutomobileKind, id: number, x: number, z: number, yaw: number, distance: number, braking: boolean,
    seconds: number) {
    const { width, length, height } = automobileSize[kind];
    const parkedId = id - moving.length;
    const active = ride?.car?.id === id ? ride.car : undefined;
    const damage = ride?.damageById.get(id), y = chassis(kind, x, z, yaw);
    const occupied = (parkedId < 0 || parking[parkedId].occupied) && !ride?.taken.includes(id);
    const taking = active?.phase === 'pulling' && active.progress < .25;
    const seated = active?.driving || active?.phase === 'entering' && active.progress >= .7 ||
      active?.phase === 'exiting' && active.progress < .3;
    // Keep paint, trim and wheel phase with the same car when it leaves its lane.
    const paint = fleet.place(kind, parkedId < 0 ? id + parked.length : parkedId, x, y, z, yaw,
      orientation.x, orientation.z,
      parkedId < 0 || ride?.taken.includes(id) ? distance : undefined, braking, {
        damage, seconds, door: active?.door, driver: seated ? 'player' : occupied || taking ? 'npc' : 'none',
        driverId: 2000 + id, zombie: ride?.arcade?.zombies && !seated && ride.arcade.result === 'playing',
        steer: (active?.steer ?? 0) * .5, firstPerson: active?.firstPerson, speed: active?.speed,
      });
    if (damage || active?.slip) affected.push({ x, y, z, yaw, width, length, height, paint,
      speed: traffic[id * trafficStride + 4], slip: active?.slip ?? 0, damage });
  }
  function draw(camera: THREE.Camera, tick: number, reduced: boolean, rearViews?: readonly THREE.Camera[]) {
    const seconds = reduced ? 0 : tick / 60;
    fleet.begin(camera, range, seconds, rearViews);
    affected.length = 0;
    const near = (x: number, z: number) => (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < range * range;
    for (let i = 0; i < kinds.length; i++) {
      const k = i * trafficStride, x = traffic[k], z = traffic[k + 2];
      if (near(x, z)) vehicle(kinds[i], i, x, z, traffic[k + 3], traffic[k + 6], traffic[k + 5] === 1, seconds);
    }
    fleet.finish();
    if (ride && (ride.damage || ride.slip) && near(ride.x, ride.z)) {
      const { x, z, yaw, speed, slip, damage } = ride;
      affected.push({ x, y: ground(x, z), z, yaw, speed, slip, damage, bike: true, width: .68, length: 1.91, height: 1.23 });
    }
    effects(tick, reduced, affected);
  }
  function reflections(renderer: THREE.WebGLRenderer, scene: THREE.Scene, tick: number, frozen: boolean) {
    if (ride?.riding || ride?.car?.driving) fleet.probe.begin();
    fleet.probe.render(renderer, scene, s.root, tick, frozen);
  }
  return { lanes, parking, sync, draw, clip, info, obstacles, mirrorMount, reflections, movingCount: moving.length, atlas: fleet.atlas,
    get poses() { return traffic; } };
}

export async function vehicleView(s: Studio, ground: (x: number, z: number) => number, hdr: boolean,
  traffic: Awaited<ReturnType<typeof buildFleet>>, pause?: () => Promise<void>) {
  const bike = await motorino(s, ground, hdr, traffic.atlas, pause);
  const trails = skids(s, ground);
  function update(camera: THREE.Camera, frame?: readonly number[], ride?: Ride, reduced = false) {
    bike.update(frame, ride, reduced);
    if (!frame) return;
    const car = ride?.car, tick = frame[0] + frame[11];
    const mount = car?.driving && car.firstPerson ? traffic.mirrorMount(car) : undefined;
    const rear = bike.mirrors.prepare(camera, tick, !!frame[12] || !!frame[18], mount);
    traffic.draw(camera, tick, reduced, rear);
    const tyre = car?.driving ? { ...car, axle: car.wheelbase / 2, track: car.width - .37 }
      : ride?.riding ? { ...ride, axle: .63, track: 0 } : undefined;
    trails(tyre, tick, reduced);
  }
  return { update, mirrors: bike.mirrors };
}
