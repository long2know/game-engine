import * as THREE from 'three';
import type { Vec2 } from '../../scene';
import { crossing } from './heritage-gardens';
import { GardenSeed, shoot } from './heritage-vista-foliage';
import { surface, type Planting, type VistaMesh } from './heritage-vista-mesh';
import { brass, buildArchitecture, jade, pearl, shell } from './starfall-architecture';
import {
  arbor, at, block, deck, dimensions, floor, foundations, nave, parapet, rails, seats, sides, steps,
  treeRadius, treeRim, trees, type Block,
} from './starfall-architecture-layout';

const flags = [0xcbbda2, 0xd0c5ad, 0xd3c3a9, 0xc3bca5, 0xc8bea7];
const verdigris = 0x44665c, shadow = 0x284547;
const blossom = [0xffdfb2, 0xf8dab3, 0xf2c088, 0xcb98af, 0xf6d9a8];

function stone(mesh: VistaMesh, b: Block, tint: number, finish = surface.stone) {
  const { at, size, yaw } = dimensions(b);
  mesh.box(at, size, tint, finish, yaw);
}

function foundationsAndStairs(mesh: VistaMesh) {
  for (const b of foundations) stone(mesh, b, 0x647553, surface.flag);
  // Continuous retaining courses and projecting buttresses over the far quay.
  for (const [v, width] of [[6.1, 9.8], [-6.1, 9.8]]) {
    stone(mesh, block(14, v, .14, width, -.48, .41), 0x948b79, surface.courses);
    stone(mesh, block(14, v, .26, width, .39, floor), shell);
  }
  for (const v of [7.86, 9.25, 10.8]) {
    stone(mesh, block(14, v, .52, .54, -.48, .29), 0xa69377, surface.courses);
    stone(mesh, block(14, v, .59, .68, .28, .405), shell);
  }
  for (const b of steps) {
    stone(mesh, b, flags[2], surface.flag);
    stone(mesh, { ...b, width: b.width + .028, length: b.length + .028, bottom: b.top - .059, top: b.top - .025 },
      jade);
  }
}

function balustrades(mesh: VistaMesh) {
  stone(mesh, parapet, 0x776f60, surface.courses);
  const posts = new Set<string>();
  for (const b of rails) {
    const along = b.length > b.width, span = Math.max(b.length, b.width);
    const yaw = -crossing.angle - (along ? 0 : Math.PI / 2);
    const point = (s: number, y: number) => at(b.u + (along ? s : 0), y, b.v + (along ? 0 : s));
    const rail = (y: number, h: number, w: number, tint: number, finish: number) =>
      mesh.box(point(0, y), [span, h, w], tint, finish, yaw);
    rail(floor + .108, .216, .24, shell, surface.stone);
    rail(floor + .231, .045, .19, verdigris, surface.gilt);
    rail(b.top - .061, .122, .24, pearl, surface.stone);
    rail(b.top - .145, .049, .154, brass, surface.gilt);
    const count = Math.ceil(span / 2.55);
    for (let i = 0; i <= count; i++) {
      const s = span * (i / count - .5);
      const key = point(s, floor).map(n => n.toFixed(3)).join();
      if (!posts.has(key)) {
        posts.add(key);
        mesh.box(point(s, .5 * (floor + b.top)), [.24, b.top - floor, .24], shell, surface.stone, yaw);
        mesh.box(point(s, b.top + .023), [.302, .112, .302], pearl, surface.stone, yaw);
        mesh.stem(point(s, b.top + .07), point(s, b.top + .21), .11, .024, brass, 6, surface.gilt);
      }
      if (i === count) break;
      const dx = span / count / 3;
      for (let j = 0; j < 3; j++) for (const side of sides) {
        mesh.stem(point(s + j * dx, 1.158 + side * .362), point(s + (j + 1) * dx, 1.158 - side * .362),
          .029, .029, verdigris, 4, surface.gilt);
      }
    }
  }
}

function seat(mesh: VistaMesh, b: Block) {
  const u = b.length > b.width;
  for (const s of sides) {
    stone(mesh, block(b.u + (u ? s * b.length * .34 : 0), b.v + (u ? 0 : s * b.width * .34),
      u ? .287 : .51, u ? .51 : .287, b.bottom, b.top - .11), verdigris);
  }
  stone(mesh, { ...b, bottom: b.top - .129 }, pearl);
  stone(mesh, { ...b, bottom: b.top - .099, top: b.top - .077, width: b.width + .008, length: b.length + .008 },
    brass, surface.gilt);
}

// Sample the walk as ribbons so the border stones stay parallel around the
// bends, including the narrow strip between the cascade and the hall steps.
function walk(mesh: VistaMesh, route: Vec2[], half: number, y: number) {
  const curve = new THREE.CatmullRomCurve3(route.map(([u, v]) => new THREE.Vector3(u, 0, v)));
  const count = Math.ceil(curve.getLength() / .84);
  const sections = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, p = curve.getPointAt(t), tangent = curve.getTangentAt(t);
    return (d: number, seam: number) =>
      at(p.x - d * tangent.z + seam * tangent.x, y, p.z + d * tangent.x + seam * tangent.z);
  });
  for (let i = 0; i < count; i++) {
    const a = sections[i], b = sections[i + 1];
    const strip = (d: number, e: number, tint: number, finish = surface.flag, gap = .007) =>
      mesh.face([a(d, gap), a(e, gap), b(e, -gap), b(d, -gap)], tint, finish);
    for (const side of sides) {
      const offset = side > 0 ? 1 : 0;
      const span = (lo: number, hi: number, tint: number, finish = surface.flag, gap = .007) =>
        strip(side > 0 ? lo : -hi, side > 0 ? hi : -lo, tint, finish, gap);
      span(.006, half - .217, flags[(i * 3 + offset) % flags.length]);
      span(half - .21, half - .153, jade, surface.flag, 0);
      span(half - .153, half - .121, brass, surface.gilt, 0);
      span(half - .121, half, pearl);
    }
  }
}

function compass(mesh: VistaMesh, u: number, y: number, r: number) {
  const point = (angle: number, distance: number, lift = 0) =>
    at(u + r * distance * Math.cos(angle), y + lift, r * distance * Math.sin(angle));
  const arc = Math.PI / 16;
  for (let i = 0; i < 32; i++) {
    const a = i * arc, b = a + arc;
    const ring = (lo: number, hi: number, tint: number, finish = surface.flag) =>
      mesh.face([point(a, lo), point(b, lo), point(b, hi), point(a, hi)], tint, finish);
    mesh.face([point(a, 0), point(b, .78), point(a, .78)], i % 2 ? shadow : 0x285052, surface.flag);
    ring(.78, .813, brass, surface.gilt);
    ring(.813, .932, i % 4 ? pearl : jade);
    ring(.932, 1, verdigris);
    if (i % 2) continue;
    const core = point(0, 0, .005), ray = point(a, i % 4 ? .544 : .745, .005);
    mesh.face([core, point(b, .257, .005), ray], pearl, surface.flag);
    mesh.face([core, ray, point(a - arc, .257, .005)], brass, surface.gilt);
  }
}

function paving(mesh: VistaMesh) {
  walk(mesh, [[crossing.length, 0], [14, 0]], 1.04, floor + .009);
  walk(mesh, [[14, 0], [25, 0]], 1.64, floor + .009);
  walk(mesh, [[25.9, 0], [37.1, 0]], 2.17, deck + .009);
  walk(mesh, [[38, 0], [42.16, 0]], 1.62, floor + .009);
  walk(mesh, [[22, -.77], [22, -2.9], [23.5, -4.18], [25, -4.3], [27, -4.3], [33, -4.3],
    [36, -4.3], [38.66, -4.03], [40, -2.87], [40, -.8]], .59, floor + .004);
  walk(mesh, [[22, .77], [22, 3.08], [23.75, 5.05], [27.7, 5.35], [31.5, 5.46], [36, 5.35],
    [39.32, 4.29], [40, 2.65], [40, .8]], 1.17, floor + .004);
  compass(mesh, 21.98, floor + .016, 2.69);
  compass(mesh, nave, deck + .016, 1.975);
  compass(mesh, 40, floor + .016, 1.685);
}

// Low fern banks use the existing wind-swept foliage batch. Keep their seed
// separate so editing a border doesn't rearrange the surrounding woodland.
function fernBanks(mesh: VistaMesh, plants: Planting) {
  const seed = new GardenSeed(0x75a9f1);
  for (const [u0, v0, u1, v1] of [
    [14.58, -2.37, 19.31, -2.74], [14.58, 2.37, 19.31, 2.74],
    [14.72, -5.1, 14.72, -10.2], [14.72, 5.1, 14.72, 10.2],
    [15, -10.34, 23.43, -10.34], [34.76, -10.34, 43.25, -10.34], [15, 10.34, 43.25, 10.34],
    [24.95, 7.09, 36.88, 7.16], [43.31, -10.1, 43.31, -2.07], [43.31, 10.1, 43.31, 2.07],
    [39.68, -6.53, 42.44, -2.58], [39.68, 6.53, 42.44, 2.58],
  ]) {
    const count = Math.ceil(Math.hypot(u1 - u0, v1 - v0) * 4);
    for (let i = 0; i < count; i++) {
      const t = i / count, r = .22 + .107 * Math.sin(.47 * i + u0);
      const u = u0 + t * (u1 - u0) + seed.between(-.24, .24);
      const v = v0 + t * (v1 - v0) + seed.between(-.27, .27);
      const tint = seed.pick([0x43664b, 0x718844, 0x6f935a, 0x8c9953]);
      for (let j = 0; j < 4; j++) {
        plants.sprays.add(at(u, floor - .012, v), r, r * seed.between(.84, 1.47),
          i + 1.57 * j, seed.between(.55, 1.27), tint, shoot.herb);
      }
      if (i % 4 === 0) mesh.clump(at(u, floor + .036, v), [r, .55 * r, .84 * r], tint, i, surface.leaf, 0);
    }
  }
}

function gardens(mesh: VistaMesh, plants: Planting) {
  const r = treeRadius, h = treeRim - floor;
  for (const { u, v, h: height, species } of trees) {
    const pos = at(u, floor, v);
    mesh.lathe(pos, [[r, 0], [r, .11], [r - .112, .18], [r - .064, h - .143],
      [r, h - .096], [r, h], [r - .131, h], [r - .131, h - .124]], shell, surface.stone, 8);
    mesh.stem(at(u, treeRim - .19, v), at(u, treeRim - .142, v), r - .046, r - .035, brass, 8, surface.gilt);
    mesh.stem(at(u, treeRim - .18, v), at(u, treeRim - .06, v), r - .081, r - .084, 0x665039, 8, surface.ground);
    const [x, y, z] = at(u, treeRim - .06, v);
    plants.tree(mesh, x, y, z, height, species);
    plants.shrubs(mesh, x, y, z, .83, .82, .47, 10);
    plants.flowers(mesh, x, y + .15, z, .93, .88, 16, blossom);
  }
  for (const [u, v] of [[15.35, -6.55], [15.4, 6.65], [18.16, -5.47], [19.52, 4.08], [19.19, -3.58],
    [21.57, -9.52], [24.22, 7.68], [30.44, 8.98], [36.76, -8.9], [39.8, 6.9], [42.23, -4.64], [42.41, 4.33]]) {
    const [x, y, z] = at(u, floor, v);
    plants.shrubs(mesh, x, y, z, .84, .78, .26, 9);
    plants.flowers(mesh, x, y + .084, z, .89, .81, 9, blossom);
  }
  for (const { u, v, top } of arbor) {
    for (let i = 0; i < 9; i++) {
      const t = plants.between(-.63, .68);
      const p = at(u + t, top + .31 + Math.abs(t) * 1.15, v + plants.between(-.15, .16));
      plants.tuft(mesh, p, .37, .32, plants.pick([0x455f40, 0x637c4c, 0x879858]), shoot.broad, 5);
      plants.sprays.add(p, .35, plants.between(.52, 1.5), t, -1.39, 0x91a446, shoot.narrow);
    }
  }
}

export function buildStarfall(mesh: VistaMesh, plants: Planting) {
  foundationsAndStairs(mesh);
  balustrades(mesh);
  paving(mesh);
  for (const bench of seats) seat(mesh, bench);
  buildArchitecture(mesh);
  gardens(mesh, plants);
  fernBanks(mesh, plants);
}
