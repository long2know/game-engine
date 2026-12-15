import * as THREE from 'three';
import type { PlacedObject, Vec2, Vec3 } from '../../scene';
import { crossing, frame } from './heritage-gardens';
import { shoot } from './heritage-vista-foliage';
import { Planting, surface, VistaMesh } from './heritage-vista-mesh';
import { cascadeFlow, poolLevel } from './starfall-water-flow';

const place = frame(crossing.x, crossing.z, crossing.angle);
const rim: Vec2[] = [[24.2, -10.91], [24.2, -6.42], [25.42, -5.2], [32.58, -5.2], [33.8, -6.42], [33.8, -10.91]];
const top = 1.67, half = .19;
const runs = rim.slice(1).map(([u, v], i) => {
  const [x, z] = rim[i], angle = crossing.angle + Math.atan2(v - z, u - x);
  const [a, , b] = place(x, 0, z);
  return { at: frame(a, b, angle), length: Math.hypot(u - x, v - z), yaw: -angle };
});

export function cascadeParts(): PlacedObject[] {
  // Even a jump from the elevated hall (y=1.02) peaks below the lip. Keep the chamfered corners walkable.
  const parts: PlacedObject[] = runs.map(({ at, length, yaw }, i) => ({
    id: `starfall-rim-${i}`, at: at(length / 2, (.5 + top) / 2, 0), size: [length + .15, top - .5, 2 * half],
    material: 'limestone', solid: true, visible: false, yaw,
  }));
  parts.push({ id: 'starfall-cliff', at: place(29, 2.15, -10.73), size: [9.7, 3.3, .5],
    material: 'limestone', solid: true, visible: false, yaw: -crossing.angle });
  return parts;
}

function coping(mesh: VistaMesh) {
  const brass = 0xc79953;
  for (const [i, { at, length, yaw }] of runs.entries()) {
    const course = (y: number, h: number, w: number, tint: number, finish: number) =>
      mesh.box(at(length / 2, y, 0), [length + .14, h, w], tint, finish, yaw);
    course(.995, 1.0, .31, 0x8f9384, surface.courses);
    course(.63, .19, .367, 0x596264, surface.stone);
    course(.766, .073, .35, 0xc3b495, surface.stone);
    course(1.096, .41, .324, 0x32565a, surface.slate);
    for (const y of [.899, 1.292, 1.43]) course(y, .026, .34, brass, surface.gilt);
    course(1.471, .056, .363, 0x5c6560, surface.stone);

    const slabs = Math.ceil(length / .92), span = length / slabs;
    for (let j = 0; j < slabs; j++) {
      const slab = (end: number, y: number, v: number) => {
        const miter = Math.tan(Math.PI / 8) * v;
        const cut = end === 0 && i > 0 ? -miter : end === slabs && i < runs.length - 1 ? miter : 0;
        return at(span * end + cut, y, v);
      };
      const a = slab(j, top, half), b = slab(j + 1, top, half);
      const c = slab(j + 1, top, -half), d = slab(j, top, -half);
      const tint = [0xc6b796, 0xcdbfa1, 0xb7af99, 0xbdb29a][(i + j) % 4];
      mesh.face([a, b, c, d], tint, surface.stone);
      mesh.face([slab(j, 1.494, half), slab(j + 1, 1.494, half), b, a], tint, surface.stone);
      mesh.face([slab(j + 1, 1.494, -half), slab(j, 1.494, -half), d, c], tint, surface.stone);

      const x = span * (j + .5);
      const ray = (k: number) => {
        const a = k * Math.PI / 8, r = k % 2 ? .053 : k % 4 ? .105 : .174;
        return at(x + Math.cos(a) * r, 1.096 + Math.sin(a) * r, .167);
      };
      for (let k = 0; k < 16; k++)
        mesh.face([at(x, 1.096, .189), ray(k), ray(k + 1)], k % 2 ? brass : 0xf3d999, surface.gilt);
      mesh.stem(at(x, 1.096, .178), at(x, 1.096, .197), .043, .026, 0x89ebdf, 8, surface.opal);
    }
  }
}

// Slanted beds share a fracture direction but have independent, chipped ledges and undercuts.
function escarpment(mesh: VistaMesh, plants: Planting) {
  const stack = (u: number, v: number, h: number, rx: number, rz: number, beds: number, front = Infinity) => {
    const slope = plants.between(-.24, .19), phase = plants.between(0, 6.28);
    let low = .36;
    for (let j = 0; j < beds; j++) {
      const high = j + 1 === beds ? h : .36 + (h - .36) * (j + plants.between(.68, 1.26)) / beds;
      const seed = phase + .7 * j, width = plants.between(.9, 1.04);
      const bed = new THREE.CylinderGeometry(1, 1, 1, 9, 4, false, .23 * seed);
      const p = bed.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), band = Math.round(4 * (p.getY(i) + .5));
        const radial = width * [.79, .99, .96, .97, .74][band] * (1 + .11 * Math.sin(8 * x - 5 * z + seed)
          + .076 * Math.sin(4 * x + 3 * z + band + seed));
        const dx = rx * (radial * x + .093 * Math.sin(seed + z + .58 * band)), dz = rz * radial * z;
        const y = THREE.MathUtils.lerp(low - .17, high, [0, .12, .47, .89, 1][band])
          + dx * slope - .067 * dz + .083 * Math.sin(5 * x + 4 * z + seed);
        const point = place(u + dx, y, Math.min(front, v + dz));
        p.setXYZ(i, ...point);
        // Grow the hanging fans from the changing contour rather than through the cliff.
        const offset = Math.abs(u + dx - 29);
        if (band !== 3 || i % 10 === 9 || z < -.4 || y < 1.93 || offset < 2.16 || offset > 4.6
          || Math.cos(seed * 7 + i * 2.2) < -.23) continue;
        const length = .62 + .29 * Math.sin(seed + i), angle = crossing.angle + Math.atan2(z, x);
        mesh.clump(point, [.23, .106, .18], 0x5a813f, seed, surface.leaf, 0);
        for (let k = -2; k <= 2; k++)
          plants.sprays.add(point, .39, length * (1 - .081 * k * k), angle + .49 * k, -1.23 + .14 * k,
            k % 2 ? 0x7eaa54 : 0x60a572, shoot.narrow);
      }
      const g = bed.toNonIndexed();
      g.computeVertexNormals();
      mesh.add(g, plants.pick([0x666675, 0x626471, 0x586168, 0x6b7470, 0x778082, 0x525866]), surface.crag, .16);
      low = high;
    }
  };
  stack(28.96, -12.16, 7.56, 2.58, 1.84, 5, -10.72);
  mesh.clump(place(29, 7.27, -11.51), [2.07, .36, .93], 0x52656c, .038, surface.crag);
  mesh.clump(place(28.68, 7.46, -12.52), [2.13, .78, 1.46], 0x6a7970, .15, surface.crag);
  stack(26.13, -12.06, 8.64, 1.86, 1.91, 5);
  stack(32.08, -12.34, 7.85, 1.72, 1.98, 4);
  stack(25.93, -10.6, 6.39, 1.41, 1.46, 4);
  stack(32.19, -10.4, 5.85, 1.28, 1.58, 3);
  stack(27.21, -10.33, 4.58, 1.02, 1.07, 3);
  stack(31.26, -10.47, 4.17, 1.11, 1.36, 3);
  stack(25.56, -9.68, 3.42, 1.07, 1.18, 2);
  stack(32.51, -8.99, 3.01, .99, .91, 2);
  stack(30.79, -9.68, 2.19, .65, .79, 2);
  for (const [u, v, h, r] of [[25.24, -8.1, 2.58, .8], [25.06, -7.28, 1.9, .54], [26.2, -8.81, 2.0, .57],
    [32.19, -8.04, 2.27, .66], [32.97, -7.41, 2.07, .57], [32.53, -6.55, 1.72, .41]]) {
    stack(u, v, h, r, .91 * r, 1);
  }
}

function fern(mesh: VistaMesh, u: number, y: number, v: number, size: number) {
  const positions: number[] = [], indices: number[] = [];
  for (let j = 0; j < 7; j++) {
    const angle = .085 + .48 * j, c = Math.cos(angle), s = Math.sin(angle);
    const length = size * (.86 + .17 * Math.sin(j * 2.4 + u)), arch = 1.53 + .27 * Math.cos(j * 2.4 + u);
    const tip = (t: number, w: number): Vec3 => place(u + length * (t * c - w * s),
      y + length * (t * (arch - 1.34 * t) + .36 * Math.abs(w)), v + length * (t * s + w * c));
    for (let i = 0; i < 7; i++) for (const side of [-1, 1]) {
      const t = i * .125, w = side * (.045 + .124 * Math.sin((t + .15) * Math.PI));
      const k = positions.length / 3;
      const blade = [tip(t, 0), tip(t + .04, w * .78), tip(t + .16, w), tip(t + .145, 0)];
      positions.push(...(side < 0 ? blade.reverse() : blade).flat());
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.setIndex(indices.concat([...indices].reverse()));
  mesh.add(g, 0x9ac456, surface.leaf, .3);
}

function forest(mesh: VistaMesh, plants: Planting) {
  plants.tree(mesh, ...place(25.87, 8.39, -12.12), 3.27, 'pine', true);
  plants.cypress(mesh, ...place(26.85, 8.37, -12.32), 3.96, .6, true);
  plants.tree(mesh, ...place(32.32, 7.65, -12.72), 3.67, 'willow', true);
  for (const [u, y, v, r] of [[26.18, 8.53, -11.59, 1.08], [32.18, 7.73, -11.83, 1.09],
    [25.96, 6.31, -10.18, .97], [32.27, 5.76, -9.94, .96], [26.6, 4.51, -10.16, .58],
    [31.68, 4.07, -9.87, .66], [25.64, 3.36, -9.18, .77], [32.56, 2.95, -8.62, .68],
    [25.29, 2.51, -7.97, .54], [25.08, 1.84, -7.16, .43], [32.97, 2.0, -7.27, .43]]) {
    plants.shrubs(mesh, ...place(u, y - .09, v), r, r * .58, .36 * r, 6);
    for (let j = 0; j < 18; j++) {
      const a = plants.between(.14, 3.0), length = r * plants.between(.43, 1.18);
      const root = place(u + .66 * r * Math.cos(a), y + .05, v + .33 * r * Math.sin(a));
      const tilt = j % 3 === 0 ? plants.between(-1.49, -.64) : plants.between(.04, .87);
      plants.sprays.add(root, .47 * length, length, crossing.angle + a, tilt,
        plants.pick([0x437c54, 0x628448, 0x8dae55, 0x457f73]), shoot.narrow);
    }
    if (y < 6) plants.flowers(mesh, ...place(u, y, v), .66 * r, .32 * r, 8,
      [0xffb066, 0xf3929b, 0xe898da, 0xf6e5ce], y > 3);
    if (y < 5) fern(mesh, u, y, v + .19 * r, .97 * r);
  }
  for (const [u, v] of [[25.63, -7.37], [26.09, -8.13], [32.26, -7.43], [31.86, -8.27], [32.87, -6.36]]) {
    plants.reeds(mesh, ...place(u, poolLevel - .03, v), .83, 15);
  }
}

function lilies(mesh: VistaMesh, plants: Planting) {
  for (const [u, v] of [[25.98, -6.62], [26.71, -6.16], [31.62, -6.61], [32.23, -7.06]]) {
    for (let j = 0; j < 6; j++) {
      const phase = j * 2.4 + u, spread = j ? .29 + .038 * j : 0;
      const x = u + spread * Math.cos(phase), z = v + spread * Math.sin(phase);
      const r = plants.between(.12, .225), y = poolLevel + .009 + .004 * j;
      const pad = (a: number, radius: number, lift: number) =>
        place(x + radius * Math.cos(a), y + lift, z + radius * Math.sin(a));
      for (let k = 0; k < 13; k++) {
        const edge = (n: number) => pad(phase - .45 * n, r, .011 + .009 * Math.cos(2 * n + phase));
        mesh.face([place(x, y, z), edge(k), edge(k + 1)], k % 3 ? 0x478264 : 0x639352, surface.leaf);
      }
      if (j) continue;
      for (let k = 0; k < 15; k++) {
        const a = u + k * 2.4, inner = k > 7;
        const petal = [pad(a, 0, .015), pad(a + .48, .074, .061), pad(a, inner ? .081 : .157,
          inner ? .193 : .106), pad(a - .48, .074, .061)];
        const tint = inner ? 0xffe3e4 : 0xe495c9;
        mesh.face(petal, tint, surface.petal);
        mesh.face(petal.reverse(), tint, surface.petal);
      }
      mesh.clump(place(x, y + .098, z), [.044, .057, .044], 0xffde82, u, surface.lamp, 0);
    }
  }
}

export function buildCascade(parent: THREE.Group, mesh: VistaMesh, plants: Planting, high: boolean): (seconds: number) => void {
  coping(mesh);
  escarpment(mesh, plants);
  forest(mesh, plants);
  lilies(mesh, plants);
  return cascadeFlow(parent, rim, high);
}
