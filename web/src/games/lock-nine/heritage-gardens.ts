import { CatmullRomCurve3, Vector3 } from 'three';
import type { PlacedObject, Pose, SlidingDoor, Vec2, Vec3 } from '../../scene';

// Shared by the rendered courts and the simulation, without constructing any meshes.
export const fountain: Vec3 = [9.37, 0, 18.57];
export const bowl = { sides: 20, inner: 1.03, outer: 1.24, floor: .355, water: .458, rim: .53 };
export const crossing = {
  x: 22.1, z: 33.7, angle: .84, halfWidth: 1.17,
  span: 7.14, spring: .045, rise: 2.52,
  length: 10.05, crown: 3.24, rail: 1.15, gate: -9.80,
};
export const quay = { lip: .236, edge: .15, step: 1.82, curb: 2.2, rail: 1.32 };
const north = 11.6, elbow = 26, south = 45.4, west = -7.5, galleryEast = 3.9, bathsEast = 7.5;

export type Station = { x: number; z: number; nx: number; nz: number; s: number; half: number };

function canalStations(): Station[] {
  const course: Vec2[] = [[23.4, -11.8], [21.5, 1.8], [20.24, 12.6], [20.2, 18.2],
    [21.05, 25.8], [22.1, 33.4], [22.8, 39.9], [22.03, 46.5], [18.8, 52.3], [13.2, 56.44],
    [6.28, 58.35], [-1.4, 58.9], [-11.8, 60.98], [-23.8, 64.8], [-35.6, 69.3]];
  const river = new CatmullRomCurve3(course.map(([x, z]) => new Vector3(x, 0, z)));
  river.arcLengthDivisions = 600;
  const length = river.getLength(), count = Math.ceil(length / .78);
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, p = river.getPointAt(t), dir = river.getTangentAt(t);
    return { x: p.x, z: p.z, nx: dir.z, nz: -dir.x, s: t * length,
      half: 4.39 + .27 * Math.sin(7.5 * t + .8) + .21 * Math.sin(17 * t) };
  });
}

export const stations = canalStations();

export function bank(p: Station, side: -1 | 1, offset: number, y: number): Vec3 {
  const u = side * (p.half + offset);
  return [p.x + p.nx * u, y, p.z + p.nz * u];
}

export function frame(x: number, z: number, angle: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return (u: number, y: number, v: number): Vec3 => [x + c * u - s * v, y, z + s * u + c * v];
}

const bridgePoint = frame(crossing.x, crossing.z, crossing.angle);
export function bridgeLocal(x: number, z: number): Vec2 {
  const dx = x - crossing.x, dz = z - crossing.z, c = Math.cos(crossing.angle), s = Math.sin(crossing.angle);
  return [c * dx + s * dz, c * dz - s * dx];
}

// Constant 15 cm rises, longer treads towards the crown. The near quay needs one extra step.
const drops = [1.26, 2.35, 3.18, 3.88, 4.45, 4.94, 5.37, 5.76, 6.12, 6.47, 6.81,
  7.15, 7.48, 7.81, 8.14, 8.47, 8.80, 9.13];
function flight(near: boolean) {
  const edges = near ? [...drops, 9.46] : drops;
  return edges.map((u, i) => {
    const next = edges[i + 1] ?? crossing.length;
    const top = (100 * crossing.crown - 15 * (i + 1)) / 100;
    return { start: near ? -next : u, end: near ? -u : next, top };
  });
}
export const bridgeTreads = [
  ...flight(true).reverse(), { start: -drops[0], end: drops[0], top: crossing.crown }, ...flight(false),
];
// The towpath meets the sill obliquely. Spread the two approach steps onto the lower garden too.
export const bridgeApron = [
  { start: -11.42, half: 1.55, top: .14 },
  { start: -10.73, half: 1.39, top: .26 },
];
export const bridgeDoor: SlidingDoor = {
  id: 'bridge-gate', at: bridgePoint(crossing.gate, bridgeTreads[0].top, 0),
  axis: 'x', yaw: -crossing.angle, width: 1.90, height: 2.78,
};
export const bridgeLintel = { y: bridgeDoor.height - .12, height: .28, depth: .40 };

function span([x, , z]: Vec3, [xx, , zz]: Vec3) {
  const angle = Math.atan2(zz - z, xx - x);
  return { angle, length: Math.hypot(xx - x, zz - z), point: frame((x + xx) / 2, (z + zz) / 2, angle) };
}

function spans(path: Vec3[]) {
  return path.slice(1).map((p, i) => span(path[i], p));
}

const edge = stations.map(p => bank(p, -1, quay.edge, 0));
const first = edge.findIndex(p => p[2] >= north), last = edge.findIndex(p => p[0] <= west);
const posts: Vec3[] = [[edge[first][0], 0, north]];
for (let i = first + 3; i < last - 1; i += 3) posts.push(edge[i]);
posts.push([west, 0, edge[last][2]]);

// Terminate the two rail runs against the sides of the bridge, not through its deck.
function bridgeContact(side: number) {
  const lateral = ([x, , z]: Vec3) => bridgeLocal(x, z)[1];
  const i = posts.findIndex(p => lateral(p) >= side);
  const a = posts[i - 1], d = posts[i], t = (side - lateral(a)) / (lateral(d) - lateral(a));
  const point: Vec3 = [a[0] + t * (d[0] - a[0]), 0, a[2] + t * (d[2] - a[2])];
  return { i, point, u: bridgeLocal(point[0], point[2])[0] };
}

const width = crossing.halfWidth + .10, entry = bridgeContact(-width), exit = bridgeContact(width);
export const abutment = { end: exit.u, half: width };
export const rails = [
  spans([...posts.slice(0, entry.i), entry.point]),
  spans([exit.point, ...posts.slice(exit.i)]),
];
export const endWalls = [
  span([galleryEast, 0, north], posts[0]),
  span(posts[posts.length - 1], [west, 0, south]),
];

function landing(axis: 0 | 2, at: number, width: number, run: number) {
  const p = stations.reduce((a, b) =>
    Math.abs(bank(a, -1, quay.curb, 0)[axis] - at) < Math.abs(bank(b, -1, quay.curb, 0)[axis] - at) ? a : b);
  const [x, , z] = bank(p, -1, quay.curb + run - .04, 0);
  if (axis === 0) return { x: at, z, width, run, angle: Math.PI / 2 };
  return { x, z, width, run, angle: Math.atan2(p.nz, p.nx) };
}

export const landings = [landing(2, 22.29, 1.67, .97), landing(2, 42.22, 1.9, 1.04), landing(0, 0, 2.55, 1.22)];

type Bouquet = ['lavender' | 'apricot', number];
export type GardenFeature = { x: number; z: number } & (
  | { kind: 'planter'; w: number; l: number; flowers: 'lavender' | 'apricot' | 'mixed' }
  | { kind: 'bench'; angle: number; length: number }
  | { kind: 'urn'; r: number; tint: number; flowers?: Bouquet; pedestal?: boolean }
  | { kind: 'tree'; h: number; species: 'maple' | 'olive' | 'pine' }
  | { kind: 'cypress'; h: number; r: number }
  | { kind: 'shrubs'; rx: number; rz: number; h: number; count: number; flowers?: Bouquet }
);

export const springCourt: GardenFeature[] = [
  { kind: 'planter', x: 8.29, z: 15.32, w: 1.17, l: 1.8, flowers: 'apricot' },
  { kind: 'planter', x: 9.89, z: 22.61, w: 1.25, l: 2.4, flowers: 'lavender' },
  { kind: 'bench', x: 7.29, z: 16.79, angle: .04, length: 1.6 },
  { kind: 'urn', x: 8.52, z: 16.78, r: .34, tint: 0xa76b52, flowers: ['apricot', 10] },
  { kind: 'urn', x: 7.72, z: 24.01, r: .29, tint: 0x708477, flowers: ['lavender', 8] },
  { kind: 'tree', x: 11.21, z: 13.28, h: 3.63, species: 'maple' },
  { kind: 'tree', x: 12.64, z: 24, h: 4.32, species: 'olive' },
  { kind: 'cypress', x: 12.93, z: 20.38, h: 4.65, r: .49 },
];

export const bathGarden: GardenFeature[] = [
  { kind: 'planter', x: 10.86, z: 34.8, w: .85, l: 2.61, flowers: 'lavender' },
  { kind: 'planter', x: 11.35, z: 37.94, w: 1.28, l: 2.33, flowers: 'mixed' },
  { kind: 'bench', x: 9.58, z: 31.54, angle: Math.PI / 2, length: 1.6 },
  { kind: 'bench', x: 11.61, z: 42.78, angle: -.19, length: 1.6 },
  { kind: 'urn', x: 9.46, z: 27.18, r: .34, tint: 0xa0684c, flowers: ['lavender', 7] },
  { kind: 'urn', x: 10.51, z: 39.69, r: .31, tint: 0xae7757 },
  { kind: 'cypress', x: 13.96, z: 32.11, h: 5.79, r: .69 },
  { kind: 'cypress', x: 14.62, z: 39.54, h: 4.33, r: .54 },
  { kind: 'shrubs', x: 14.91, z: 44.32, rx: .76, rz: .93, h: .38, count: 13 },
  { kind: 'planter', x: -5.07, z: 48.43, w: 1.38, l: 1.55, flowers: 'apricot' },
  { kind: 'bench', x: -4.26, z: 50.88, angle: .17, length: 1.97 },
  { kind: 'urn', x: -6.06, z: 49.74, r: .43, tint: 0x748a82, flowers: ['apricot', 10] },
  { kind: 'planter', x: 4.87, z: 49.14, w: 2.03, l: 1.19, flowers: 'lavender' },
  { kind: 'shrubs', x: -2.28, z: 48.95, rx: .51, rz: 1.03, h: .252, count: 11, flowers: ['lavender', 19] },
  { kind: 'shrubs', x: 2.52, z: 50.2, rx: .67, rz: .82, h: .31, count: 12, flowers: ['apricot', 12] },
  { kind: 'bench', x: 5.88, z: 51.26, angle: -.37, length: 1.75 },
  { kind: 'urn', x: -1.51, z: 51.46, r: .206, tint: 0xa87555, pedestal: true },
  { kind: 'urn', x: 1.51, z: 51.46, r: .206, tint: 0xa87555, pedestal: true },
  { kind: 'shrubs', x: -5.42, z: 52.28, rx: 1.72, rz: .56, h: .34, count: 14 },
  { kind: 'tree', x: -6.73, z: 52.34, h: 3.28, species: 'olive' },
  { kind: 'tree', x: 8.35, z: 50.88, h: 4.84, species: 'pine' },
];

export const gardenPoses: Pose[] = [
  { id: 'garden-fountain', eye: [6.20, 1.65, 19.3], yaw: 1.36, pitch: -.17 },
  { id: 'garden-gallery', eye: [11.58, 1.65, 21.16], yaw: -1.25, pitch: .11 },
  { id: 'garden-bridge', eye: [13.1, 1.65, 30.32], yaw: 1.84, pitch: .07 },
  { id: 'garden-quay', eye: [17.08, 1.65 + quay.lip, 39.6], yaw: .63, pitch: -.10 },
  { id: 'garden-baths', eye: [2.88, 1.65, 51.96], yaw: -.38, pitch: .26 },
  { id: 'bridge-gate', eye: bridgePoint(-12.05, 1.65, 0), yaw: Math.PI / 2 + crossing.angle, pitch: .18 },
  { id: 'bridge-crown', eye: bridgePoint(0, 1.65 + crossing.crown, 0), yaw: Math.PI / 2 + crossing.angle, pitch: -.145 },
  { id: 'bridge-return', eye: bridgePoint(9.65, 1.65 + bridgeTreads.at(-1)!.top, 0), yaw: crossing.angle - Math.PI / 2, pitch: .17 },
];

export function gardenParts(): PlacedObject[] {
  const parts: PlacedObject[] = [];
  function box(id: string, at: Vec3, size: Vec3, yaw = 0, step = false) {
    parts.push({ id: `garden-${id}`, at, size, yaw, solid: true, visible: false, material: 'limestone', step });
  }

  // Slabs follow the inner edge of the curved towpath and overlap its two shallow risers.
  const shore = stations.slice(first - 1, last + 1).map(p => bank(p, -1, quay.step - .42, 0));
  function floor(x0: number, x1: number, z0: number, z1: number) {
    // Non-step support uses the feet's exact center; overlap adjoining slabs at their seams.
    box(`floor-${parts.length}`, [(x0 + x1) / 2, -.15, (z0 + z1) / 2], [x1 - x0 + .01, .30, z1 - z0 + .01]);
  }
  for (const [x, a, b] of [[galleryEast, north, elbow], [bathsEast, elbow, south]]) {
    const inland = shore.filter(([, , z]) => z >= a - .9 && z <= b + .9);
    floor(x, Math.max(...inland.map(p => p[0])), a, b);
  }
  for (let i = shore.findIndex(p => p[2] >= south) - 1; i < shore.length - 1; i += 2) {
    const run = shore.slice(i, i + 3);
    if (run[0][0] <= west) break;
    floor(Math.max(west, run[run.length - 1][0]), run[0][0], south, Math.max(...run.map(p => p[2])));
  }
  for (const [i, { angle, point, length }] of rails.flat().entries())
    box(`rail-${i}`, point(0, quay.rail / 2, 0), [length + .06, quay.rail, .19], -angle);
  for (const [i, { angle, point, length }] of spans(posts).entries()) {
    for (const [name, width, h] of [['tread', quay.step - quay.edge, quay.lip],
      ['curb', quay.curb - quay.edge, quay.lip / 2]] as const) {
      box(`${name}-${i}`, point(0, h / 2, width / 2), [length + .06, h, width], -angle, true);
    }
  }
  for (const [i, { angle, point, length }] of endWalls.entries())
    box(`wall-${i}`, point(0, 1.32, 0), [length + .31, 2.64, .42], -angle);
  for (const [i, { x, z, angle, width, run }] of landings.entries()) {
    const place = frame(x, z, angle);
    for (let j = 0; j < 2; j++) {
      const h = (j + 1) * quay.lip / 4;
      box(`landing-${i}-${j}`, place((j + .5) * run / 2, h / 2, 0), [run / 2, h, width], -angle, true);
    }
  }
  const b = crossing;
  function tread(name: string, start: number, end: number, top: number, half: number) {
    box(`bridge-${name}`, bridgePoint((start + end) / 2, top / 2, 0), [end - start, top, 2 * half], -b.angle, true);
  }
  for (const [i, { start, top, half }] of bridgeApron.entries()) tread(`apron-${i}`, start, -b.length, top, half);
  for (const [i, { start, end, top }] of bridgeTreads.entries()) tread(`tread-${i}`, start, end, top, abutment.half);
  for (const side of [-1, 1]) {
    // Continuous guards also close the cheeks below the stairs against the oblique quay rails.
    const h = b.crown + 1.18, v = side * b.rail;
    box(`bridge-parapet-${side}`, bridgePoint(0, h / 2, v), [2 * b.length, h, .28], -b.angle);
    box(`bridge-jamb-${side}`, bridgePoint(b.gate, 3, v), [.50, 6, 2 * b.rail - bridgeDoor.width], -b.angle);
  }
  box('bridge-lintel', bridgePoint(b.gate, bridgeDoor.at[1] + bridgeLintel.y, 0),
    [bridgeLintel.depth, bridgeLintel.height, bridgeDoor.width], -b.angle);

  // Low objects need radius support for landings as well as collision at their sides.
  for (const [i, item] of [...springCourt, ...bathGarden].entries()) {
    const { x, z } = item;
    const block = (w: number, h: number, d: number, angle = 0, step = true) =>
      box(`${item.kind}-${i}`, [x, h / 2, z], [w, h, d], -angle, step);
    switch (item.kind) {
      case 'planter': block(item.w + .112, .34, item.l + .115); break;
      case 'bench': block(item.length, .577, .57, item.angle); break;
      case 'urn': block(2 * item.r, 1.52 * item.r + (item.pedestal ? .63 : 0), 2 * item.r); break;
      case 'tree': block(.17 * item.h, item.h, .17 * item.h, 0, false); break;
      case 'cypress': block(1.6 * item.r, item.h, 1.6 * item.r, 0, false); break;
      case 'shrubs': block(2 * item.rx, item.h, 2 * item.rz); break;
    }
  }
  // A jump can clear the coping. Land in the bowl, not on an invisible disk above the water.
  const [x, , z] = fountain, halfAngle = Math.PI / bowl.sides;
  const radius = (bowl.inner + bowl.outer) * .5 * Math.cos(halfAngle);
  for (let i = 0; i < bowl.sides; i++) {
    const angle = (2 * i + 1) * halfAngle;
    box(`fountain-rim-${i}`, frame(x, z, angle)(radius, bowl.rim / 2, 0),
      [bowl.outer - bowl.inner, bowl.rim, 2 * bowl.outer * Math.sin(halfAngle)], -angle, true);
  }
  for (let i = 0; i < 4; i++)
    box(`fountain-bed-${i}`, [x, bowl.floor / 2, z], [2, bowl.floor, .84], i * Math.PI / 4, true);
  box('fountain-spout', [x, .472, z], [.43, .944, .43], 0, true);
  return parts;
}
