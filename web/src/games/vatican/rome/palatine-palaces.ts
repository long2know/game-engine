import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { position } from '../art';
import { point, sides } from '../piazza-stone';
import { arcade, bearing, block, drum, fallen, flight, half, leaf, path, paving, rail, ruin, scar, sign, stone } from './palatine-masonry';
import type { Works } from './palatine-paint';

// Imperial grid: +X up the stadium towards its straight NE end, +Z towards
// the great exedra. The stadium moves NE to keep the SW curve inside the site.
// Pleiades 132886213 (stadium), 792237246 (Augustana), 564783056 (Flavia).
export const orientation = -.737;
export const origin: Vec3 = [-66, 0, -3];
export const courtyards = [
  { x: 0, z: 0, a: 80.5, b: 24 },
  { x: -51, z: -62, a: 16.5, b: 16.5 },
];

function rubble(q: Works, at: Vec3, yaw: number) {
  const p = point(at, yaw);
  for (let i = 0; i < (q.s.high ? 5 : 2); i++) {
    const a = at[0] + at[2] + 1.76 * i;
    q.b.add(i % 3 ? q.m.earth : q.m.sand, new THREE.IcosahedronGeometry(1)
      .scale(.22 + .1 * Math.cos(a), .128, .195).rotateY(a), p(.87 * Math.sin(a), .033, .33 * Math.cos(a)));
  }
  for (const d of sides) leaf(q, 2, p(d * .47, .17), .86, .43, yaw + .6 * d);
}

function curve(q: Works, at: Vec3, a: number, b: number, n: number, start: number, end: number,
  height: number, depth: number, omit = -1) {
  const [x, y, z] = at;
  const edge = (t: number): Vec2 => [x + a * Math.cos(t), z + b * Math.sin(t)];
  for (let i = 0; i < n; i++) {
    if (i === omit || (omit >= 0 && i === (omit + n / 2) % n)) continue;
    const v = edge(start + (end - start) * i / n), w = edge(start + (end - start) * (i + 1) / n);
    const dx = w[0] - v[0], dz = w[1] - v[1], length = Math.hypot(dx, dz);
    const yaw = bearing(v, w), h = height * (.83 + .27 * q.rand());
    const p = point([v[0] + dx / 2, y, v[1] + dz / 2], yaw);
    block(q, q.m.brick, p(0, h / 2), [length + .17, h, depth], yaw, 'Basamento');
    block(q, q.m.earth, p(0, h), [length + .12, .079, depth + .035], yaw);
    if (q.rand() < .28) leaf(q, 2, p(0, h + .095), length * .69, .34, yaw);
  }
}

function exedra(q: Works, y: number, low: number) {
  const { m, b } = q;
  arcade(q, [-3, low, 20.89], Math.PI, 3, 8.55, 3.07, 4.49, y - low - .14, 6.21);
  b.plane(m.pitch, [-3, low + 3.88, 23.957], [25.5, 7.76], Math.PI);
  block(q, m.sand, [-3, y - .095, 20.76], [29.3, .19, 6.54], 0, 'Tribuna');
  block(q, m.earth, [-3, y - .38, 17.74], [31.94, .28, .52]);
  for (let j = -1; j <= 1; j++) {
    b.plane(m.grille, [-3 + j * 8.55, low + 1.32, 21.9], [6.14, 2.64], Math.PI);
    q.s.solid('Cancello', [-3 + j * 8.55, low + 1.32, 21.9], [6.14, 2.64, .09]);
  }
  for (const side of sides) {
    block(q, m.brick, [-3 + 15.11 * side, low + 4.8, 20.97], [1.71, 9.6, 6.12], 0, 'Tribuna');
    rail(q, [-3 + 15.82 * side, y, 24], [-3 + 15.82 * side, y, 17.94]);
  }
  rail(q, [-18.82, y, 17.94], [12.82, y, 17.94]);
  const count = 20;
  for (let i = 0; i < count; i++) {
    const a = (i + .5) / count * Math.PI;
    const p = point([-3 + 15 * Math.cos(a), y, 24 + 15 * Math.sin(a)], -half - a);
    const h = 5.4 + Math.sin(a) * 5 + .88 * Math.cos(7 * a) + .48 * Math.sin(13 * a);
    ruin(q, p(0, 0), 2.63, h, 1.9, -half - a);
    if (i % 3 === 1) ruin(q, p(0, 0, -1.37), 1.49, h - 1, 2, -half - a);
    block(q, m.earth, p(0, 1.37, .97), [2.47, .26, .18], -half - a);
    if (i % 3 === 0) scar(q, p(0, 3.26, 1.01), 2.09, 3.49, -half - a);
    for (const v of [2.4, 5.46, 8.13]) if (v < h - .9)
      block(q, m.pitch, p(0, v, .975), [.26, .27, .09], -half - a);
  }
  for (const side of sides) {
    const x = -3 + side * 15;
    ruin(q, [x, y, 21.1], 6.33, side < 0 ? 7.2 : 5.13, 2.17, half);
    for (const z of [19, 23]) b.box(m.earth, [x, y + 1.42, z], [2.75, .28, 1.42]);
  }
}

// Dimensions, portico, exedra and late oval: https://colosseo.it/en/marvels/palatine-stadium/
async function stadium(q: Works, y: number, low: number, pause?: () => Promise<void>) {
  const { m, rand } = q, { a, b } = courtyards[0];
  const h = y - low;
  for (const side of sides) {
    block(q, m.brick, [0, low + h / 2 - .012, side * (b + 1)], [2 * a, h, 2]);
    block(q, m.brick, [side * (a + 1), low + h / 2 - .012, 0], [2, h, 2 * b]);
    block(q, m.soot, [0, low + 1.28, side * (b - .18)], [2 * a, 2.56, .37], 0, 'Podio');
    path(q, [side * 83.94, -26.9], [side * 83.94, 26.9], y, 5.2);
    path(q, [-66, side * 13.44], [69, side * 13.44], low, 3.1);
    for (let i = -13; i <= 13; i++) {
      const u = i * 5.24;
      if (side < 0 ? u > 54 : Math.abs(u + 3) < 17) continue;
      const z = side * 16.94, r = rand();
      if (r < .31) drum(q, [u, low, z], .82, .32 + r * 4.72, 0, true);
      else {
        block(q, m.limestone, [u, low + .16, z], [2.56, .32, 2.14], 0, 'Plinto');
        ruin(q, [u, low + .32, z], 2.14, .51 + 2.89 * r ** 3, 1.89);
      }
      if (i % 2 === 0 && !(side < 0 && i >= -10 && i <= -4))
        ruin(q, [u, low, side * 23.08], 1.46, 4.18 + rand() * 5.58, 1.94);
      if (i % 3 === 1 || i % 3 === -2)
        scar(q, [u, low + 4.54, side * 23.963], 6.35, 3.73, side < 0 ? 0 : Math.PI);
      if (i % 3 === 0) leaf(q, 3, [u - 1.61, y - 1.32, side * 23.9], 3.63, 2.9, 0);
      leaf(q, 2, [u - 1.2, low + .25, z - .6], 1.81, .63, r * 4);
      if (i % 3) rubble(q, [u, low, z + 1.22 * side], 0);
    }
  }
  await pause?.();
  path(q, [-84, -27.5], [84, -27.5], y, 5.2);
  path(q, [84, 27.5], [18, 27.5], y, 4.6);
  path(q, [-84, 27.5], [-23, 27.5], y, 4.6);
  path(q, [18, 27.5], [12, 43], y, 4.6);
  path(q, [12, 43], [-17, 43], y, 4.6);
  path(q, [-17, 43], [-23, 27.5], y, 4.6);
  path(q, [-83.94, -28], [-83.94, -91], y, 4.7);
  path(q, [83.94, -27], [83.94, -45], y, 5.1);
  rail(q, [-a, y, -b], [a, y, -b]);
  rail(q, [-a, y, b], [-18.82, y, b]);
  rail(q, [12.82, y, b], [a, y, b]);
  rail(q, [-a, y, -b], [-a, y, b]);
  rail(q, [a, y, -b], [a, y, -23.2]);
  // The north viewing platform sits on the vaults, flush with the upper path.
  block(q, m.sand, [78.67, y - .18, 2.6], [3.66, .36, 42.8], 0, 'Belvedere dello Stadio');
  rail(q, [77, y, -18.8], [77, y, b]);
  rail(q, [77, y, -18.8], [a, y, -18.8]);
  flight(q, [a, y, -21], Math.PI, 60, 23.4, 4.4, h, low);
  path(q, [57.1, -21], [51.5, -21], low, 4.4);
  arcade(q, [78.88, low, 2.64], -half, 5, 7.41, 2.62, 4.81, h - .24, 3.18);
  q.b.plane(m.soot, [80.451, low + 3.96, 2.64], [37.3, 7.92], -half);
  arcade(q, [-36.68, low, -22.77], 0, 3, 10.48, 4.19, 3.64, 9.04, 2.26);
  stone(q, m.soot, new THREE.PlaneGeometry(31.53, 7.98), [-36.68, low + 3.99, -23.969]);
  curve(q, [-41.3, low, 0], 37.79, 37.79, 17, Math.PI - .68, Math.PI + .68, 4.19, 2.06);
  curve(q, [-35, low, 0], 29.94, 11.54, 38, 0, 2 * Math.PI, .84, .84, 8);
  curve(q, [44, low, 0], 8, 4.4, 12, -half, half, .89, 1.16);
  for (const [x, z, length, yaw] of [[-58, 19.9, 3.45, .26], [-24, -19.17, 2.89, -.11],
    [22, 19.85, 3.83, -.36], [33.3, -19.63, 2.52, .41]]) fallen(q, [x, low, z], length, yaw);
  exedra(q, y, low);
  sign(q, 2, [85, y, -10], half);
  q.b.finish(q.s.root, 'Palatino / Stadio Palatino');
}

function augustana(q: Works, y: number, low: number) {
  const { x, z, a } = courtyards[1], { m, rand } = q, h = y - low;
  for (let i = 0; i < 4; i++) {
    const yaw = i * half, p = point([x, low, z], yaw);
    block(q, m.brick, p(0, h / 2 - .012, a + 1), [2 * a, h, 2], yaw);
    paving(q, p(0, h + .021, a + 3), 2 * a + 10.5, 4.54, yaw);
    if (i % 2) {
      arcade(q, p(0, 0, a - 1.6), yaw + Math.PI, 4, 7.2, 2.5, 4.4, h - .19, 3.07);
      block(q, m.sand, p(0, h - .14, a - 1.62), [2 * a, .28, 3.24], yaw, 'Terrazza');
      stone(q, m.soot, new THREE.PlaneGeometry(30.24, 7.06), p(0, 3.53, a - .034), yaw + Math.PI);
      rail(q, p(-a, h, a - 3.15), p(a, h, a - 3.15));
    } else {
      rail(q, p(-a + 3.15, h, a), p(a - 3.15, h, a));
      for (let j = -2; j <= 2; j++) drum(q, p(5.28 * j, 0, a - 3.42), .76, .67 + rand() * 4.75, yaw, true);
    }
    block(q, m.limestone, p(0, .31, 9.16), [18.68, .62, .39], yaw, 'Fontana');
    // Four opposing peltae in the restored perimeter pool.
    curve(q, p(0, 0, 8.65), 4.52, 4.52, 12, Math.PI - yaw, 2 * Math.PI - yaw, .96, .54);
  }
  paving(q, [x, low + .43, z], 18.25, 18.25, 0, m.water);
  block(q, m.earth, [x, low + .4, z], [6.05, .8, 6.05], 0, 'Fontana');
  sign(q, 3, [-31.6, y, -70], half);
  for (const side of sides) {
    ruin(q, [-51, y, -62 + side * 24], 14, 5.72, 2.8);
    for (let i = -2; i <= 2; i++) {
      const u = 9 + i * 7.3, v = -62 + side * 15.8;
      if (i % 2) drum(q, [u, y, v], .82, (rand() ** 2) * 4.55 + .53, 0);
      else ruin(q, [u, y, v], 3.27 + rand(), 1.65 + rand() * 2, 1.67);
    }
    block(q, m.brick, [9, y + .37, -62 + side * 12], [27.2, .74, .61], 0, 'Peristilio');
    block(q, m.brick, [9 + side * 13.4, y + .37, -62], [.61, .74, 24], 0, 'Peristilio');
    path(q, [-15.4, -62 + 20 * side], [32, -62 + 20 * side], y, 4.24);
  }
  path(q, [-30, -62], [-13, -62], y, 4.36);
  path(q, [-13, -92], [-13, -27.5], y, 4.36);
  path(q, [31, -93], [31, -27.5], y, 4.36);
  paving(q, [9, y + .034, -62], 26.3, 23.5);
  for (let i = 0; i < 4; i++) {
    block(q, m.sand, [9, y + .14 + i * .28, -62], [13 - i, .28, 9 - i], 0, 'Sacello');
    drum(q, [5.4 + 7.2 * (i % 2), y + 1.12, i > 1 ? -60 : -64], .55, 1.44 + rand() * 1.68, 0, true);
  }
  q.b.finish(q.s.root, 'Palatino / Domus Augustana · Fontana delle Pelte');
}

function flavia(q: Works, y: number) {
  const { m, rand } = q;
  // Numidian marble drums around the dry, octagonal labyrinth fountain.
  // https://www.romasegreta.it/campitelli/palatino/domus-flavia.html
  stone(q, m.gravel, new THREE.CircleGeometry(13.96, 8, Math.PI / 8).rotateX(-half), [10, y + .021, -122]);
  for (let i = 0; i < 4; i++) {
    const yaw = i * half, p = point([10, y, -122], yaw);
    const r = 3.31 + i * 3.25;
    curve(q, [10, y, -122], r, r, 8, Math.PI / 8, Math.PI * 2.125, .49 + i * .08, .62, i);
    paving(q, p(0, .023, 16), 36.7, 4.48, yaw);
    for (let j = -2; j <= 2; j++) {
      const h = i === 1 && j === 1 ? 6.95 : .51 + rand() ** 3 * 3.8;
      drum(q, p(7.14 * j, 0, 19.13), .81, h, yaw, j === 0);
      rubble(q, p(7.14 * j, 0, 20.29), yaw);
    }
    for (const side of sides) ruin(q, p(side * 14, 0, 23.6), 13.42, 1.7 + rand() * 4.91, 2.47, yaw);
    block(q, m.limestone, p(0, .31, 8.12), [1.26, .62, 3.16], yaw, 'Labirinto');
    leaf(q, 2, p(2.86, .31, 12.09), 2.67, .78, yaw);
  }
  sign(q, 4, [15, y, -100], 0);
  path(q, [10, -106], [10, -82], y, 4.4);
  path(q, [10, -138], [10, -159], y, 4.4);
  path(q, [26, -122], [50, -122], y, 4.35);
  path(q, [51, -122], [51, -75], y, 4.35);
  path(q, [75, -69], [51, -75], y, 4.35);
  // Aula Regia, flanking basilica and the curved dining room beyond the court.
  for (const d of sides) {
    ruin(q, [42.38, y, -122 + 14 * d], 10.37, d > 0 ? 6.44 : 8.09, 2.8);
    ruin(q, [57.9, y, -122 + 14 * d], 7.57, 4.17, 2.42);
    drum(q, [43, y, -122 + 9.86 * d], 1, d > 0 ? 2.32 : 5.97, 0, true);
    ruin(q, [-29, y, -122 + d * 12.7], 18, 2.38 + d, 1.96);
    curve(q, [-28, y, -122 + d * 16.9], 9.81, 2.42, 16, 0, 2 * Math.PI, .77, .55);
  }
  curve(q, [56, y, -122], 7.59, 11.64, 13, -half, half, 5.78, 2.51);
  curve(q, [-38, y, -122], 8.4, 11.73, 11, half, 3 * half, 1.51, 1.67);
  arcade(q, [45, y, -147], 0, 3, 6.44, 2.34, 5.43, 9.36, 2.91);
  ruin(q, [37, y, -155], 12.96, 3.78, 2.26, half);
  ruin(q, [-27, y, -93.7], 16.5, 4.38, 2.19);
  fallen(q, [20.7, y, -141], 3.49, .39);
  fallen(q, [-6.59, y, -102], 2.62, -.21);
  fallen(q, [37, y, -114], 4.67, -.56);
  q.b.finish(q.s.root, 'Palatino / Domus Flavia · Aula Regia e triclinio');
}

export async function palaces(site: Works, y: number, low: number, pause?: () => Promise<void>) {
  const q = { ...site, s: position(site.s, origin, 1, 1, orientation) };
  await stadium(q, y, low, pause);
  await pause?.();
  augustana(q, y, low);
  await pause?.();
  flavia(q, y);
  await pause?.();
  for (const [x, z, length, height, yaw] of [
    [-123, -65, 32, 7.7, half], [-108, -83, 19, 4.4, 0], [-113, -62, 16, 4.9, 0],
    [-102, -43, 21, 5.8, 0], [-101, -28, 14, 2.6, half], [-79, -105, 18, 5.8, 0],
    [-74, -119, 13, 3.8, half], [-56, -125, 21.6, 2.6, half], [-54, -102, 14.3, 2.55, 0],
    [20, -29, 11, 2.8, 0], [49, -52, 13.14, 4.36, 0], [43, -62, 5.9, 3.78, half],
  ]) ruin(q, [x, y, z], length, height, 1.92, yaw);
  arcade(q, [-92, y, -63], half, 4, 7.87, 2.69, 5.96, 10.46, 3.06);
  q.b.finish(q.s.root, 'Palatino / Sostruzioni del palazzo');
}
