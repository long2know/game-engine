import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { point, sides, up } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { gardens, pine } from './palatine-gardens';
import { arcade, block, flight, half, leaf, panel, paving, rail, ruin, sign, stone } from './palatine-masonry';
import { palatineWorks, type Works } from './palatine-paint';
import { courtyards, orientation, origin, palaces } from './palatine-palaces';

const summit = 26.4, lower = 16.8, bank = 6.6;
const south = -148, north = 86, west = -171, east = 79;
const flights = 8, rise = summit / flights, run = 7, landing = 1.75, steps = 20;
const imperial = point(origin, orientation);

function plateau(q: Works) {
  const rectangle = (x: number, z: number, a: number, b: number): Vec2[] =>
    [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
  const plan = (points: Vec2[]) => points.map(([x, z]) => new THREE.Vector2(x, -z));
  const hill = new THREE.Shape(plan([[south, west], [north, west], [north, east], [south, east]]));
  const cuts = courtyards.map(({ x, z, a, b }) => {
    const corners = rectangle(x, z, a, b).map(([u, v]): Vec2 => {
      const [px, , pz] = imperial(u, 0, v);
      return [px, pz];
    });
    hill.holes.push(new THREE.Path(plan(corners)));
    paving(q, imperial(x, lower, z), a * 2, b * 2, orientation, q.m.grass);
    return corners;
  }).reverse(); // Sweep the courtyard, then the stadium, from west to east.
  stone(q, q.m.grass, new THREE.ShapeGeometry(hill).rotateX(-half), [0, summit, 0]);
  q.s.solid('Colle', [(south + north) / 2, lower / 2, (west + east) / 2], [north - south, lower, east - west]);

  // A full-height box would seal the excavations. Fit strips up to each
  // cut; the four oriented rim beams cover the triangular ends of the strips.
  const y = (summit + lower) / 2, h = summit - lower;
  for (const { x, z, a, b } of courtyards) for (const side of sides) {
    q.s.solid('Ciglio', imperial(x + side * (a + 2), y, z), [4, h, b * 2 + 8], orientation);
    q.s.solid('Ciglio', imperial(x, y, z + side * (b + 2)), [a * 2, h, 4], orientation);
  }
  function slab(x0: number, x1: number, z0: number, z1: number) {
    if (z1 > z0) q.s.solid('Sommità', [(x0 + x1) / 2, y, (z0 + z1) / 2], [x1 - x0, h, z1 - z0]);
  }
  const xs = cuts.flat().map(v => v[0]), start = Math.min(...xs), end = Math.max(...xs);
  slab(south, start, west, east);
  slab(end, north, west, east);
  for (let x = start; x < end; x += 2.5) {
    const to = Math.min(end, x + 2.5);
    let z = west;
    for (const cut of cuts) {
      const clipped: number[] = [];
      for (let i = 0; i < 4; i++) {
        const [a, b] = cut[i], [c, d] = cut[(i + 1) % 4];
        if (a >= x && a <= to) clipped.push(b);
        for (const edge of [x, to]) {
          const t = (edge - a) / (c - a);
          if (t > 0 && t < 1) clipped.push(b + t * (d - b));
        }
      }
      if (clipped.length) {
        slab(x, to, z, Math.min(...clipped));
        z = Math.max(z, ...clipped);
      }
    }
    slab(x, to, z, east);
  }
}

// The lowest two terraces spread into a grassy apron under the ancient
// retaining walls. Higher up, only the east bank continues to climb.
function edges(h: number) {
  const t = Math.max(0, 1 - h / bank);
  return { s: south - 9 * t, n: north + 25 * t, w: west - 28 * t };
}

function elevation(z: number) {
  const d = z - east, i = Math.floor(d / (landing + run));
  return summit - rise * (i + Math.max(0, d - i * (landing + run) - landing) / run);
}

function track(z: number) {
  return 23.6 + .14 * (z - east) + 6.8 * Math.cos((z - east) * .1);
}

function banks(q: Works) {
  const { m } = q;
  function strip(mat: THREE.Material, a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
    stone(q, mat, sheet(1, 1, (u, v) => [a, b, c, d][u + v * 2]), [0, 0, 0]);
  }
  function cross(z: number) {
    const y = elevation(z), x = track(z), { s, n } = edges(y);
    return [s, x - 2.87, x + 2.87, 57, 63, n].map((u): Vec3 => [u, y, z]);
  }
  for (let i = 0; i < flights; i++) {
    const from = east + i * (run + landing), z = from + landing, to = z + run;
    const h = (flights - i) * rise, lo = (flights - i - 1) * rise;
    const a = edges(lo), b = edges(h), mat = h <= bank ? m.grass : m.brick;
    strip(mat, [a.s, lo, a.w], [a.s, lo, to], [b.s, h, b.w], [b.s, h, z]);
    strip(mat, [a.n, lo, to], [a.n, lo, a.w], [b.n, h, z], [b.n, h, b.w]);
    strip(mat, [a.n, lo, a.w], [a.s, lo, a.w], [b.n, h, b.w], [b.s, h, b.w]);
    for (let j = -1; j < 4; j++) {
      const end = cross(z + (j + 1) * run / 4), start = cross(z + j * run / 4);
      for (const k of [0, 1, 2, 4])
        strip(k === 1 ? m.gravel : m.grass, end[k], end[k + 1], start[k], start[k + 1]);
    }
    paving(q, [60, h + .003, from + landing / 2], 6, landing, 0, m.limestone);
    flight(q, [60, h, z], -half, steps, run, 6, rise);
    for (const x of [57, 63]) rail(q, [x, h, from], [x, h, z]);
    if (h > bank) for (const x of [south, north]) {
      rail(q, [x, h, from], [x, h, z]);
      rail(q, [x, h, z], [x, lo, to]);
    }
    for (let j = 0; j < steps; j++) {
      const top = h - j * rise / steps, cut = edges(top);
      const min = top <= bank ? cut.w : j ? z + j * run / steps : from;
      const max = z + (j + 1) * run / steps;
      q.s.solid('Pendio', [(cut.s + cut.n) / 2, top / 2, (min + max) / 2],
        [cut.n - cut.s, top, max - min], 0, true);
    }
  }
  rail(q, [south, summit, west], [south, summit, east]);
  rail(q, [south, summit, west], [north, summit, west]);
  rail(q, [north, summit, west], [north, summit, -127]);
  rail(q, [north, summit, -85], [north, summit, east]);
  q.b.finish(q.s.root, 'Palatino / Pendici e scalinata');
}

// Massive northern service arcades under the Farnese gardens.
// https://colosseo.it/en/area/domus-tiberiana/
async function substructures(q: Works, pause?: () => Promise<void>) {
  const { m, rand } = q;
  for (const [z, bays, span] of [[-149.5, 4, 9.8], [-49.2, 7, 9.55]]) {
    block(q, m.soot, [86.1, 15.7, z], [.28, 20.5, bays * span + 2.4], 0, 'Domus Tiberiana');
    arcade(q, [87.96, 5.45, z], half, bays, span, 3.21, 6.16, 10.78, 3.94);
    arcade(q, [87.43, 16.18, z], half, bays, span, 3.33, 5.04, 9.84, 2.94);
    block(q, m.earth, [87.95, 16.19, z], [4.41, .44, bays * span + 3.35]);
  }
  arcade(q, [87.58, 5.23, 28], half, 7, 10.73, 3.67, 8.1, 14.12, 3.38);
  arcade(q, [-149.53, 3.68, -106], -half, 10, 10.4, 3.56, 11.93, 17.07, 3.28);
  arcade(q, [-44, 5.66, -172.83], Math.PI, 9, 11.1, 4.06, 5.82, 11.6, 3.93);
  for (const d of sides) {
    const x = d < 0 ? south : north;
    for (let i = 0; i < 21; i++) {
      const z = west + 6.6 + i * 11.31;
      if (d < 0 ? z < -50 && z > -162 : z < 68) continue;
      ruin(q, [x + d * 1.21, 4.43, z], 2.56, 12.12 + rand() * 8.06, 2.69, half);
    }
    for (let i = 0; i < 36; i++) {
      const z = west + 6 + rand() * 235;
      if (d > 0 && z < -85 && z > -127) continue;
      const h = rand() * 6 + 1.74;
      leaf(q, 3, [x + .17 * d, summit - h * .46, z], 7.4, h, d * half);
    }
  }
  await pause?.();
  for (let i = 0; i < 22; i++) {
    const x = -142 + 10.38 * i;
    if (x < -98 || x > 9) ruin(q, [x, 5.55, -172.5], 3.1, 12 + rand() * 7, 3.33);
    leaf(q, 3, [x - 1.71, 22.78, -171.09], 8.4, 7.75, Math.PI);
    if (i % 2) pine(q, [x, 3.54, -184], 12 + rand() * 4.5);
  }
  await pause?.();
  for (const z of [-157, -79, -48, -13, 9, 34, 55, 94, 113])
    pine(q, [98, 3.43, z], 12.5 + 4.7 * rand());
  q.b.finish(q.s.root, 'Palatino / Sostruzioni e Domus Tiberiana');
}

// Re-erected Farnese portal on Via di San Gregorio, with the central arch
// and two flanking statue niches described at https://www.hmdb.org/m.asp?m=230530
function gate(q: Works) {
  const { b, m } = q;
  paving(q, [53.5, .018, 155.5], 55, 13);
  arcade(q, [60, 0, 155], 0, 1, 7.16, 2.58, 3.91, 7.42, 2.65, m.ochre);
  for (const side of sides) {
    const x = 60 + side * 7.4;
    block(q, m.ochre, [x, 2.79, 154.7], [5.72, 5.58, 1.97], 0, 'Portale');
    for (const h of [.49, 4.73, 5.57]) block(q, m.limestone, [x, h, 154.7], [5.87, h === .49 ? .98 : .28, 2.43]);
    for (const d of sides) {
      block(q, m.sand, [x + d * 2.33, 2.75, 155.81], [.63, 4.52, .54]);
      block(q, m.limestone, [60 + 3.56 * side, 3.39, 155 + d * 1.36], [1.26, 6.78, .41]);
      for (let j = 0; j < 10; j++)
        block(q, m.pale, [60 + 3.56 * side, j * .646 + .34, 155 + d * 1.56], [1.44, .609, .2]);
    }
    b.plane(m.recess, [x, 2.46, 155.7], [1.98, 2.54]);
    b.add(m.recess, new THREE.CircleGeometry(.99, 16, 0, Math.PI), [x, 3.73, 155.7]);
    b.add(m.pale, new THREE.RingGeometry(.99, 1.24, 16, 1, 0, Math.PI), [x, 3.73, 155.91]);
    for (const d of sides) block(q, m.pale, [x + 1.11 * d, 2.46, 155.85], [.25, 2.54, .28]);
    b.turned(m.sand, [x, 5.72, 154.74], up, [[.51, 0], [.16, .44], [.44, 1.34], [.59, 1.51], [0, 1.58]], 12);
    b.add(m.pale, new THREE.RingGeometry(4.9, 5.26, 14, 1, side > 0 ? .49 : 1.79, .86),
      [60, 5.31, 155.32]);
  }
  block(q, m.sand, [60, 7.27, 155], [10.08, .48, 3.28]);
  block(q, m.limestone, [60, 7.63, 155], [10.51, .3, 3.61]);
  arcade(q, [60, 7.77, 155], 0, 1, 3.24, 1.18, 1.24, 2.72, 1.17, m.sand);
  panel(q, 7, [60, 7.02, 156.691], 7.25, .86);
  sign(q, 0, [54.69, 0, 157.45]);
  sign(q, 6, [64.28, 0, 150.43]);
  for (const [a, end] of [[-143, 49.77], [70.23, 85]]) {
    const width = end - a;
    block(q, m.brick, [(a + end) / 2, .36, 155], [width, .72, .48]);
    const count = Math.ceil(width / 3.96);
    b.add(m.grille, sheet(1, 1, (u, v) => [a + u * width, .72 + 1.49 * v, 155], [count * 2, 1]));
    q.s.solid('Recinzione', [(a + end) / 2, 1.097, 155], [width, 2.194, .48]);
    for (let j = 0; j <= count; j++)
      block(q, m.iron, [a + j * width / count, 1.41, 155], [.098, 1.67, .098]);
  }
  q.b.finish(q.s.root, 'Palatino / Via di San Gregorio');
}

async function approach(q: Works, pause?: () => Promise<void>) {
  const { rand } = q;
  const h = elevation(129) - .68;
  arcade(q, [-46, h, 129], 0, 4, 10.34, 3.74, 7.39, 12.68, 2.73);
  for (const [x, z, length, height] of [
    [-77, 129, 5.74, 9.47], [-12, 129, 4.44, 8], [1, 130, 5.35, 4.91], [-122, 112, 14.2, 6.35],
    [-89, 94, 11.8, 3.1], [-79, 94, 4.5, 2.41], [-26, 105, 14.4, 5.34], [4, 112, 10.28, 4.49],
    [44, 99, 5.44, 2.17], [73, 126, 8.66, 3.17], [-120, 140, 6.74, 2.87],
  ]) ruin(q, [x, elevation(z) - .52, z], length, height, 1.94);
  await pause?.();
  for (const [x, z, height] of [[75, 144, 17], [50, 145, 16], [22, 147, 19], [9, 134, 15], [78, 110, 17],
    [46, 119, 19], [49, 97, 15], [12, 111, 16], [4, 89, 14], [-32, 89, 19], [-55, 103, 16], [-97, 104, 20],
    [-120, 84, 15], [-132, 127, 18], [-89, 141, 17], [-61, 147, 18], [-18, 140, 19]])
    pine(q, [x, elevation(z), z], height);
  for (const x of [54.5, 65.5]) for (const z of [88, 105, 123, 138])
    pine(q, [x, elevation(z), z], 9.4 + rand() * 3.1, true);
  await pause?.();
  for (let i = 0; i < 920; i++) {
    const z = 80 + 68 * rand(), x = i < 620 ? -144.5 + 227 * rand() :
      (i % 2 ? track(z) : 60) + (i % 4 < 2 ? 1 : -1) * (3.49 + rand() * 1.1);
    if (Math.abs(x - track(z)) < 3.44 || Math.abs(x - 60) < 3.41) continue;
    const size = .21 + .47 * rand();
    const slope = (elevation(z + .1) - elevation(z - .1)) / .2;
    const yaw = rand() * Math.PI, at: Vec3 = [x, elevation(z) + .39 * size, z];
    leaf(q, 2, at, size * 1.9, size, yaw, 0, slope);
    if (i > 620 || i % 3 === 0) leaf(q, 2, at, size * 1.47, size, yaw + half, 0, slope);
  }
  q.b.finish(q.s.root, 'Palatino / Arcate e sentiero');
}

export async function buildPalatine(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const q = await palatineWorks(s, art, pause);
  await pause?.();
  plateau(q);
  banks(q);
  await pause?.();
  await substructures(q, pause);
  await pause?.();
  gate(q);
  await pause?.();
  await approach(q, pause);
  await pause?.();
  await gardens(q, summit, lower, pause);
  await pause?.();
  await palaces(q, summit, lower, pause);
}
