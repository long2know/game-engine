import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import type { PerspectiveClip } from '../perspective';
import { trafficStride } from '../ride';
import { level } from '../route';
import { automobileSize, buildAutomobiles, type AutomobileKind } from './automobiles';
import { circuits } from './circuits';
import { avenueAxis } from './sites';
import { grade, type Town } from './terrain';

export interface TrafficLane {
  path: Vec2[];
  speed: number;
  cars: { offset: number; width: number; length: number }[];
}

const models: AutomobileKind[] = ['hatch', 'estate', 'classic', 'hatch', 'van', 'hatch', 'classic'];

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

export async function buildTraffic(s: Studio, town: Town, pause?: () => Promise<void>) {
  const random = seed(1948);
  const parked: { kind: AutomobileKind; x: number; y: number; z: number; yaw: number }[] = [];
  const ground = (x: number, z: number) => grade(town.terrain, x, z);
  function park(x: number, z: number, yaw: number) {
    const kind = models[Math.floor(random() * models.length)];
    const { width, length, height } = automobileSize[kind];
    const turn = yaw + .053 * (random() - .5);
    const y = ground(x, z);
    parked.push({ kind, x, y: y + level.street, z, yaw: turn });
    s.solid(`Roma / parked ${parked.length}`, [x, y + height * .46, z],
      [width - .13, height + .12, length], -turn);
  }
  for (const [side, ...stations] of [
    [-1, 307, 313, 325, 343, 352, 406, 413, 437, 444, 453, 489, 495, 525, 532, 586, 592, 598, 649, 686, 692, 714],
    [1, 307, 320, 326, 348, 354, 390, 396, 418, 424, 447, 453, 483, 492, 514, 521, 547, 587, 593, 612, 637, 698, 706],
  ]) {
    for (const z of stations) park(avenueAxis(z) + side * (9.19 + random() * .28), z,
      (side === 1 ? 0 : Math.PI) - (z < 324 ? 0 : .042));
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
      const kind = j ? (i % 3 === 1 ? 'classic' : 'hatch') : models[(i + 2) % models.length];
      const { width, length } = automobileSize[kind];
      moving.push(kind);
      return { offset, width, length };
    });
    return { path, speed: j ? 5.4 : 6.5, cars };
  });
  const fleet = await buildAutomobiles(s, pause);
  const range = s.high ? 195 : 127;
  let traffic: readonly number[] = [];
  function sync(frame: readonly number[]) {
    if (frame.length !== moving.length * trafficStride) throw new Error('Unexpected traffic frame.');
    traffic = frame;
  }
  const ray = new THREE.Ray(), box = new THREE.Box3(), hit = new THREE.Vector3();
  // The car meshes share changing instance buffers. Sweep against their current
  // footprints rather than caching the triangles from a single traffic frame.
  const clip: PerspectiveClip = (from, to, radius) => {
    let clear = Infinity;
    const reach = from.distanceTo(to) + 4;
    function test(kind: AutomobileKind, x: number, y: number, z: number, yaw: number) {
      const dx = from.x - x, dz = from.z - z;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) return;
      const { width, length, height } = automobileSize[kind];
      const c = Math.cos(yaw), sn = Math.sin(yaw), u = to.x - from.x, v = to.z - from.z;
      ray.origin.set(c * dx + sn * dz, from.y - y, c * dz - sn * dx);
      ray.direction.set(c * u + sn * v, to.y - from.y, c * v - sn * u).normalize();
      box.min.set(-width / 2, 0, -length / 2);
      box.max.set(width / 2, height, length / 2);
      box.expandByScalar(radius);
      if (box.containsPoint(ray.origin)) clear = 0;
      else if (ray.intersectBox(box, hit)) clear = Math.min(clear, ray.origin.distanceTo(hit));
    }
    for (const p of parked) test(p.kind, p.x, p.y, p.z, p.yaw);
    for (let i = 0, k = 0; i < moving.length; i++, k += trafficStride)
      test(moving[i], traffic[k], traffic[k + 1], traffic[k + 2], traffic[k + 3]);
    return clear;
  };
  function vehicle(kind: AutomobileKind, id: number, x: number, z: number, yaw: number, distance?: number, braking?: boolean) {
    const { wheelbase, width } = automobileSize[kind];
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const u = wheelbase * .5, v = (width - .37) * .5;
    const front = ground(x + sn * u, z - cs * u), rear = ground(x - sn * u, z + cs * u);
    const right = ground(x + cs * v, z + sn * v), left = ground(x - cs * v, z - sn * v);
    fleet.place(kind, id, x, (front + rear) / 2, z, yaw,
      Math.atan2(front - rear, wheelbase), Math.atan2(right - left, 2 * v), distance, braking);
  }
  function draw(camera: THREE.Camera) {
    fleet.begin(camera, range);
    const near = (x: number, z: number) => (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < range * range;
    for (let i = 0; i < parked.length; i++) {
      const { x, z, kind, yaw } = parked[i];
      if (near(x, z)) vehicle(kind, i, x, z, yaw);
    }
    for (let i = 0; i < moving.length; i++) {
      const k = i * trafficStride, x = traffic[k], z = traffic[k + 2];
      if (near(x, z)) vehicle(moving[i], i + parked.length, x, z, traffic[k + 3], traffic[k + 6], traffic[k + 5] === 1);
    }
    fleet.finish();
  }
  return { lanes, sync, draw, clip };
}
