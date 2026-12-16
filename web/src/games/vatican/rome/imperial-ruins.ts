import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import { sides } from '../piazza-stone';
import { half, type Site, type Tone, turn } from './imperial-stone';

export function remnant(p: Site, t: Tone, w: number, h: number, d: number) {
  const n = Math.ceil(w / 1.44), bottom = -.21 - .037 * w;
  const path: Vec2[] = [[-w / 2, bottom]];
  for (let i = 0; i <= n; i++) {
    const x = w * (i / n - .5), y = h * (.961 - .18 * (2 * x / w) ** 2) +
      Math.min(1.76, h * .27) * (p.random() - .5);
    if (h > 3 && i) path.push([x - .076, path.at(-1)![1]]);
    path.push([x, y]);
    if (i > 0 && i < n && p.random() > .57)
      p.block(p.random() < .57 ? p.m.stone : p.m.rubble, x, y - .163, -.078 * d, .54 + .434 * p.random(),
        .129 + .277 * p.random(), d * (.565 + .257 * p.random()));
  }
  path.push([w / 2, bottom]);
  p.cut(t, path, 0, 0, 0, d, .83 + .253 * p.random());
  p.solid(0, bottom, 0, w, .895 * h - bottom, d);
}

// Fracture only the exposed end of the drum. The tilted top is shared by
// the end face and the sides, including both vertices of the UV seam.
export function shaft(p: Site, t: Tone, r: number, h: number, complete = false, fluted = false) {
  const { m } = p, base = Math.min(r, h * .565), cap = h - (complete ? 2.11 * r : 0);
  p.block(m.stone, 0, -.094, 0, 2.65 * r, .094 + .31 * base, 2.65 * r);
  p.profile(m.pale, 0, 0, 0, [[1.292 * r, .306 * base], [1.263 * r, .537 * base],
    [r, .656 * base], [1.103 * r, .861 * base], [.985 * r, base]], 12);
  const n = fluted ? 48 : h > 5 ? 18 : 12;
  const drum = new THREE.CylinderGeometry(r * (1 - .117 * Math.min(1, h / (r * 15))), r, cap - base, n, 1, complete);
  const a = drum.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), z = a.getZ(i);
    if (!complete && a.getY(i) > 0) a.setY(i, a.getY(i) +
      r * (.124 * Math.sin(3.4 * x + z) + .117 * Math.cos(7 * z) + .174 * x));
    if (fluted && i % (n + 1) % 2) a.setXYZ(i, .945 * x, a.getY(i), .945 * z);
  }
  const stone = fluted ? drum.toNonIndexed() : drum;
  stone.computeVertexNormals();
  p.mesh(t, stone, 0, (base + cap) / 2, 0, .853 + .247 * p.random());
  if (complete) {
    p.profile(m.white, 0, cap, 0, [[.87 * r, 0], [1.036 * r, .206 * r], [1.052 * r, 1.147 * r],
      [1.44 * r, 1.797 * r]], 12);
    for (let i = 0; i < 8; i++) {
      const f = p.at(0, 0, turn * i / 8);
      f.mesh(m.pale, new THREE.IcosahedronGeometry(1, 0).scale(.372 * r, .717 * r, .262 * r)
        .rotateX(.296), 0, cap + .875 * r, 1.081 * r);
    }
    p.block(m.white, 0, h - .336 * r, 0, 2.86 * r, .336 * r, 2.86 * r);
  }
  p.solid(0, -.094, 0, 2.25 * r, h + .092, 2.25 * r);
}

export function fallen(p: Site, t: Tone, r: number, length: number) {
  const g = new THREE.CylinderGeometry(.916 * r, r, length, 12), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const cut = .106 * Math.sin(7.7 * a.getX(i) + .13 * length) + .143 * Math.sin(4.4 * a.getZ(i));
    a.setY(i, a.getY(i) + cut * r);
  }
  g.computeVertexNormals();
  p.mesh(t, g.rotateZ(half), 0, .88 * r, 0);
  p.solid(0, 0, 0, length, 1.811 * r, 1.91 * r);
  for (let i = 0; i < 4; i++) {
    const x = length * (.52 + .109 * Math.sin(i * 1.74)), z = r * Math.cos(i * 1.16);
    const chip = new THREE.IcosahedronGeometry(1, 0).scale(r * .413, .143, r * .28).rotateY(i * 2.474);
    p.mesh(i % 2 ? t : p.m.stone, chip, x, p.ground(x, z) + .041, z);
  }
}

export function flags(p: Site, x: number, z: number, nx: number, nz: number, tile: number) {
  const { m } = p;
  for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) {
    if (p.random() < .16) continue;
    const u = x + j * tile, v = z + i * tile;
    const slab = p.at(u, v, .03 * p.random());
    slab.bed(p.random() < .72 ? m.stone : m.pale, .023, tile - .027, .027, tile - .033,
      .027, tile - .033, .083 + p.random() * .021);
  }
}

function railing(p: Site, x: number, z: number, u: number, v: number) {
  const { m } = p, n = Math.ceil(Math.hypot(x - u, z - v) / 3.16);
  const w = Math.hypot(x - u, z - v) / n, yaw = Math.atan2(z - v, u - x);
  for (let i = 0; i < n; i++) {
    const f = p.on(x + (u - x) * (i + .5) / n, z + (v - z) * (i + .5) / n, yaw);
    f.block(m.stone, 0, -.157, 0, w, .488, .572);
    f.block(m.pale, 0, .312, 0, w - .023, .139, .629);
    f.block(m.iron, 0, .994, 0, w + .037, .063, .089);
    for (let j = 0; j < 5; j++) f.block(m.iron, w * (j / 5 - .5), .449, 0, .044, .556, .042);
    f.solid(0, -.16, 0, w, 1.205, .54);
  }
}

function ulpia(p: Site) {
  const { m } = p;
  p.bed(m.earth, -13, 10, -21, 14, -22, 21);
  p.bed(m.gravel, -10, 10, -11.6, 11.6, -11.6, 11.6, .066);
  p.bed(m.grass, -14, 9, -38, -23, -39.2, -23);
  p.bed(m.earth, 10, 67.4, -23.2, 22.3);
  p.bed(m.moss, 10, 70, -40, -24, -39, -24);
  p.bed(m.gravel, 27.4, 48.5, -21, 21, -21, 21, .066);
  flags(p, -8.16, -8.16, 8, 8, 2.04);
  flags(p, -8.4, 28.43, 7, 8, 2.387);
  for (const side of sides) {
    remnant(p.on(side * 15.37, .17, half), m.rubble, 12.29, 1.836, 2.823);
    remnant(p.on(side * 16.17, 8.556), m.tuff, 7.89, 1.337, 1.354);
    if (side === -1) remnant(p.on(-16.17, -8.761), m.tuff, 7.89, 1.337, 1.354);
    for (const z of [-3.82, 1.188, 6.27]) shaft(p.on(side * 12.32, z), m.pale, .513, 1 + 1.417 * p.random());
  }
  railing(p, -20.27, -14.96, -3.176, -14.96);
  railing(p, 3.62, -14.96, 12.17, -14.96);

  // Four surveyed rows, with the broad central aisle between the inner two:
  // https://www.trajans-column.org/?page_id=36 (plan, scale bar 30 m).
  const remains = [
    [1.73, 6.55, 1.3, 2.32, 0, .822, 6.76, 2.05, 1.74],
    [7.16, 10.34, 11.16, 9.82, 0, 10.78, 5.144, 8.51, 10.03],
    [4.47, 9.47, 10.547, 1.97, 0, 12.19, 12.19, 12.19, 12.19],
    [1.117, .852, 8.412, 2.066, 0, 2.56, 4.161, 1.12, 2.79],
  ];
  for (const [i, z] of [16.74, 25.833, 50.49, 59.27].entries()) {
    p.bed(m.stone, z - 1.313, z + 1.313, -22.342, 22.342, -22.342, 22.342, .079);
    for (const [j, h] of remains[i].entries()) {
      if (!h) continue;
      shaft(p.on((j - 4) * 5.204, z), m.granite, i === 1 || i === 2 ? .741 : .621, h, h === 12.19);
    }
  }
  // Reassembled anastylosis: four granite supports and three green marble
  // shafts above the architrave, not an imaginary intact two-storey nave.
  const beam = p.on(13.01, 50.49);
  for (const [y, w, h, d] of [[12.18, 17.709, .386, 1.978], [12.566, 17.338, 1.244, 1.786],
    [13.81, 17.883, .365, 2.223], [14.175, 18.147, .261, 2.535]])
    beam.block(m.white, 0, y, 0, w, h, d);
  for (let i = -7; i <= 7; i++) {
    beam.block(m.pale, i * 1.154, 13.55, 0, .561, .266, 2.174);
    beam.mesh(m.stone, new THREE.IcosahedronGeometry(1, 0).scale(.47, .384, 1.109), i * 1.154, 13.115, 0);
  }
  for (const x of [-7.806, -2.602, 2.602]) shaft(beam.at(x, 0, 0, 14.436), m.cipollino, .531, 8.579, true);
  for (const x of [-15.621, -8.13, 7.983, 15.551]) remnant(p.on(x, 66.945), m.rubble, 5.52, 1.134, 2.15);
  for (const [x, z, a] of [[-16, 32, -.124], [-18.41, 43.2, 1.384], [17.412, 21.572, .44], [14.3, 55.12, .126]])
    fallen(p.on(x, z, a), m.granite, .612, 4.427);
  p.finish();
}

function exedra(p: Site) {
  const { m } = p;
  for (let i = -8; i <= 8; i++) {
    if (i === 0 || i === -6 || i === 5) continue;
    const a = i * Math.PI / 17, r = 17.991;
    const f = p.on(Math.cos(a) * r, Math.sin(a) * r, -half - a);
    remnant(f, i % 3 ? m.brick : m.tuff, 3.239, .364 + .794 * p.random(), 1.393);
    if (i % 2) remnant(f.on(1.654, 2.422, half), m.rubble, 3.776, .539, .912);
  }
}

function piazza(p: Site) {
  const { m } = p;
  p.bed(m.gravel, 69, 184, -25.883, 21.388, -13, 24.117);
  p.bed(m.grass, 71, 180, -41.124, -26.117, -19.475, -13.642);
  p.bed(m.earth, 101, 174, 22.4, 59.6);
  p.bed(m.grass, 102.21, 169, 26.721, 41.17, 27.463, 42.11, .066);
  p.bed(m.gravel, 94.6, 153.42, 59.6, 65.24);
  p.bed(m.earth, 98.132, 149.166, 65.24, 74.94);
  p.bed(m.earth, 104, 145, 74.94, 81.671);
  p.bed(m.gravel, 109.53, 139, 81.671, 85.749);
  p.bed(m.earth, 184, 242, -18.172, 17, -5.577, 11.28);
  p.bed(m.earth, 242, 287, -5.577, 11.28, 2.345, 6.912);
  p.bed(m.grass, 245, 277, -4.641, 9.382, .34, 7.358, .067);
  remnant(p.on(3.433, 250.51), m.rubble, 10.768, .839, 1.275);
  remnant(p.on(8.231, 243.41, half), m.brick, 14.018, 1.451, .976);
  fallen(p.on(2.948, 263.447, 1.31), m.granite, .689, 4.83);
  remnant(p.on(5.891, 275.156, half), m.rubble, 10.637, .744, 1.368);
  flags(p, -21.61, 72.568, 7, 5, 2.437);
  flags(p, 4.673, 102.416, 6, 9, 2.72);
  flags(p, 43.381, 111.855, 6, 7, 2.286);
  flags(p, -8.13, 152.411, 6, 8, 2.41);
  exedra(p.on(63.52, 124.3));
  for (let i = 0; i < 15; i++) {
    const z = 103.85 + i * 5.134;
    if (i === 4 || i === 9) continue;
    shaft(p.on(44.442, z), i % 4 ? m.pale : m.cipollino, .716, .864 + p.random() * 3.063);
    if (i % 3 === 1) fallen(p.on(49.31, z + .74, -.11 + .23 * p.random()), m.pale, .578, 3.645);
  }
  remnant(p.on(1.081, 133.52), m.rubble, 6.414, .717, 4.402);
  for (const [x, z, w, height] of [[-32.1, 85.1, 9.34, 1.47], [-29.97, 107.497, 8.894, 2.134],
    [-22.34, 136.654, 9.621, .99], [-14.873, 167.145, 10.632, 1.629],
    [-9.26, 193, 9.853, 1.961], [8.515, 194.65, 13.02, 2.803], [1.439, 219.992, 9.81, 1.44],
    [32.876, 108.157, 9.08, .986], [31.47, 142.88, 13.041, 1.922], [50.273, 167.33, 8.34, 2.4],
    [24.42, 176.318, 8.119, 1.38], [41.3, 186.18, 8.46, 2.878]]) {
    const f = p.on(x, z, .11 * Math.sin(z));
    remnant(f, m.brick, w, height, 1.357);
    for (const side of sides) {
      if ((side < 0 && z < 130) || (side > 0 && z > 180)) continue;
      const length = 4.413 + p.random() * 3.417;
      remnant(f.on(side * (w / 2 - .64), -length / 2, half), side === 1 ? m.rubble : m.red,
        length, height * (.548 + .458 * p.random()), 1.241);
    }
    if (height > 2.2) {
      f.arch(m.brick, 0, height - .261, 0, 1.838, height + 2.173, 1.238);
      for (const side of sides) f.pier(m.brick, side * (w / 4 + .919), height * .56, 0,
        w / 2 - 1.838, height * .44 + 2.173, 1.258);
      f.rim(m.red, 0, height - .261, .631, 1.838, .358, .166);
    } else fallen(f.on(0, -3.411, .216 * p.random()), m.stone, .464, w * .462);
  }
  for (const [start, end] of [[-12, 14], [28, 37], [48, 53], [68, 97], [104, 142], [154, 172],
    [184, 211], [216, 241], [251, 267], [273, 281]]) {
    const inset = start < 56 ? -48.7 : -55.2;
    railing(p, inset + start * .2036, start, inset + end * .2036, end);
  }
  p.finish();
}

export async function traiano(p: Site, pause?: () => Promise<void>) {
  ulpia(p.on(0, 0, 0, 'Basilica Ulpia'));
  await pause?.();
  piazza(p.on(0, 0, 0, 'Foro di Traiano'));
}
