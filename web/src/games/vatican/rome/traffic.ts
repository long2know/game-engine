import * as THREE from 'three';
import type { PlacedObject, Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import { boxClipper, type PerspectiveClip } from '../perspective';
import { trafficStride, type Ride } from '../ride';
import { automobileSeat, automobileSize, buildAutomobiles, type AutomobileKind } from './automobiles';
import { circuits } from './circuits';
import { crashEffects, type EffectsVehicle } from './crash-effects';
import { streetGround } from './edges';
import { motorino } from './motorino';
import { avenueAxis } from './sites';
import { skids } from './skids';
import type { Town } from './plan';

export interface TrafficLane {
  path: Vec2[];
  speed: number;
  cars: { offset: number; width: number; length: number; height: number; doorZ: number }[];
}

interface Bay {
  x: number; z: number; yaw: number; kind: AutomobileKind; occupied?: boolean;
}

const models: AutomobileKind[] = ['hatch', 'estate', 'classic', 'hatch', 'van', 'hatch', 'classic'];

// Use existing bays and lane slots, keeping the other drivers' IDs and paint seeds stable.
const curbside: Partial<Record<number, AutomobileKind>> = {
  0: 'beetle', 3: 'microbus', 10: 'beetle', 36: 'microbus', // Via della Conciliazione
  43: 'beetle', 60: 'beetle', 64: 'beetle', 73: 'microbus', // Navona, Corso and Colosseum
};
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

export async function buildTraffic(s: Studio, town: Town, fronts: CanvasImageSource, pause?: () => Promise<void>) {
  const random = seed(1948);
  const bays: Bay[] = [];
  function park(x: number, z: number, yaw: number, occupied = false) {
    const regular = models[Math.floor(random() * models.length)];
    const kind = curbside[bays.length] ?? regular;
    const turn = yaw + .053 * (random() - .5);
    bays.push({ x, z, yaw: turn, occupied, kind });
  }
  for (const [side, ...stations] of [
    [-1, 307, 313, 325, 343, 352, 406, 413, 437, 444, 453, 489, 495, 525, 532, 586, 592, 598, 649, 686, 692, 714],
    [1, 307, 320, 326, 348, 354, 390, 396, 418, 424, 447, 453, 483, 492, 514, 521, 547, 587, 593, 612, 637, 698, 706],
  ]) {
    for (const z of stations) {
      const waiting = side === 1 && z === 307;
      // At the Guide stops the driver's door opens onto the pavement.
      const outward = waiting || side === 1 && (z === 354 || z === 547);
      const inward = side === -1 && z === 307;
      park(avenueAxis(z) + side * (9.19 + random() * .28), z,
        (inward || side === 1 && !outward ? 0 : Math.PI) - (z < 324 ? 0 : .042), waiting);
    }
  }
  // Short runs on wide kerbs, kept out of pedestrian squares and bridge approaches.
  for (const [x, z, yaw, count] of [
    [-371.8, 1563, 1.486, 4], [-372.5, 1554.6, -1.655, 3], [-566.2, 1586.7, 1.476, 3],
    [-692.7, 1932.5, -.018, 4], [-635.4, 1633, -.15, 3], [-229.4, 2128.4, -1.899, 4],
    [-1445.3, 3053.3, .027, 5], [-925.2, 2928.7, 2.817, 4], [-221.6, 1637.3, -1.61, 3],
    [-719.4, 1767.3, -1.556, 3], [162.4, 662, -1.45, 3],
  ]) {
    for (let i = 0; i < count; i++) park(x - 6 * Math.sin(yaw) * i, z + 6 * Math.cos(yaw) * i, yaw);
  }

  const moving: AutomobileKind[] = [];
  const lanes: TrafficLane[] = [boulevard(), ...circuits].map((path, j) => {
    const distance = path.reduce((d, [x, z], k) => {
      const next = path[(k + 1) % path.length];
      return d + Math.hypot(next[0] - x, next[1] - z);
    }, 0);
    const count = Math.max(2, Math.floor(distance / 58));
    const offsets = j ? Array.from({ length: count }, (_, i) => (i + .18 + .52 * random()) * distance / count)
      : [28, 96, 149, 264, 348, 417, 480, 527, 618, 672, 747, 826];
    const cars = offsets.map((offset, i) => {
      const regular = j ? (i % 3 === 1 ? 'classic' : 'hatch') : models[(i + 2) % models.length];
      const kind = circulating[moving.length] ?? regular;
      moving.push(kind);
      return dimensions(kind, offset);
    });
    return { path, speed: j ? 5.4 : 6.5, cars };
  });
  return buildFleet(s, fronts, (x, z) => streetGround(town, x, z), bays, lanes, moving, pause);
}

export async function buildFleet(s: Studio, fronts: CanvasImageSource, ground: (x: number, z: number) => number,
  bays: Bay[], lanes: TrafficLane[] = [], moving: AutomobileKind[] = [], pause?: () => Promise<void>) {
  const parking = bays.map(({ x, z, yaw, occupied = false, kind }) => ({ x, z, yaw, occupied, size: dimensions(kind, 0) }));
  const parked = bays.map(bay => bay.kind);
  const effects = crashEffects(s, ground);
  const affected: EffectsVehicle[] = [];
  const fleet = await buildAutomobiles(s, fronts, pause);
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
  function vehicle(kind: AutomobileKind, id: number, x: number, z: number, yaw: number, distance: number, braking: boolean,
    seconds: number) {
    const { wheelbase, width, length, height } = automobileSize[kind];
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const u = wheelbase * .5, v = (width - .37) * .5;
    const front = ground(x + sn * u, z - cs * u), rear = ground(x - sn * u, z + cs * u);
    const right = ground(x + cs * v, z + sn * v), left = ground(x - cs * v, z - sn * v);
    const parkedId = id - moving.length;
    const active = ride?.car?.id === id ? ride.car : undefined;
    const damage = ride?.damageById.get(id), y = (front + rear) / 2;
    const occupied = (parkedId < 0 || parking[parkedId].occupied) && !ride?.taken.includes(id);
    const taking = active?.phase === 'pulling' && active.progress < .25;
    const seated = active?.driving || active?.phase === 'entering' && active.progress >= .7 ||
      active?.phase === 'exiting' && active.progress < .3;
    // Keep paint, trim and wheel phase with the same car when it leaves its lane.
    const paint = fleet.place(kind, parkedId < 0 ? id + parked.length : parkedId, x, y, z, yaw,
      Math.atan2(front - rear, wheelbase), Math.atan2(right - left, 2 * v),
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
  return { lanes, parking, sync, draw, clip, info, obstacles, movingCount: moving.length, atlas: fleet.atlas,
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
    const rear = bike.mirrors.prepare(camera, tick, !!frame[12] || !!frame[18]);
    traffic.draw(camera, tick, reduced, rear);
    const tyre = car?.driving ? { ...car, axle: car.wheelbase / 2, track: car.width - .37 }
      : ride?.riding ? { ...ride, axle: .63, track: 0 } : undefined;
    trails(tyre, tick, reduced);
  }
  return { update, mirrors: bike.mirrors };
}
