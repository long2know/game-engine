import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { point, sides, stem, up } from '../piazza-stone';
import { arcade, block, flight, half, leaf, path, paving, rail, sign } from './palatine-masonry';
import type { Works } from './palatine-paint';

export function pine(q: Works, at: Vec3, h: number, cypress = false) {
  const { m, b, rand } = q, turn = rand() * 2 * Math.PI, p = point(at, turn);
  const r = h * (cypress ? .013 : .022);
  const width = cypress ? .064 * h : 2 * r;
  q.s.solid('Albero', p(0, h * .31 - .25), [width, h * .62 + .5, width]);
  if (cypress) {
    stem(b, m.bark, p(0, -.31), p(0, h * .65), r, .063);
    b.turned(m.needles, at, up, [[0, h * .14], [.056 * h, h * .24], [.063 * h, h * .46],
      [.037 * h, h * .77], [.001, h]], 7);
    for (let i = 0; i < 5; i++) leaf(q, 1, p(0, h * .53), h * .18, h, turn + i * .63);
    return;
  }
  // Pinus pinea: long, nearly bare bole, radial knee-like branches and a
  // broad, continuous crown with separate, light-catching sprays at its edge.
  const fork = p(h * .037, h * .54, -.01 * h);
  stem(b, m.bark, p(0, -.36), p(0, h * .192), r * 1.24, r, 9);
  stem(b, m.bark, p(0, h * .177), fork, r, r * .68, 8);
  for (let j = 0; j < 8; j++) {
    const yaw = turn + j * 2.4, limb = point(fork, yaw), reach = j ? h * (.18 + rand() * .125) : 0;
    const elbow = limb(0, h * (.1 + .08 * rand()), reach * .7);
    const crown = limb(.03 * h * rand(), h * (j ? .231 + rand() * .094 : .365), reach);
    stem(b, m.bark, fork, elbow, r * .51, r * .32, 5);
    stem(b, m.bark, elbow, crown, r * .32, r * .18, 5);
    if (j % 2) for (const side of sides)
      stem(b, m.bark, elbow, limb(side * .1 * h, .24 * h, reach * .91), r * .21, r * .08, 4);
    const size = h * (.174 + rand() * .043);
    const core = new THREE.IcosahedronGeometry(1);
    core.setAttribute('normal', core.getAttribute('position').clone());
    b.add(m.needles, core.scale(size, .52 * size, size).rotateY(yaw), crown);
    for (let k = 0; k < 6; k++) {
      const a = yaw + 2.4 * k;
      leaf(q, 0, point(crown, a)(0, size * (.08 + .18 * Math.sin(k * 4)), .82 * size),
        size * 2.27, size * 1.56, a, -.27 + .43 * Math.cos(a));
    }
  }
}

function aviary(q: Works, at: Vec3) {
  const { m, b } = q;
  const p = point(at, 0);
  block(q, m.ochre, p(0, 4.47), [8, 8.94, 8]);
  q.s.solid('Uccelliera', p(0, 4.47), [8.79, 8.94, 8.79]);
  for (const y of [.28, 1.4, 7.83, 8.61, 8.96]) {
    const width = y === 8.96 ? 9.23 : 8.83;
    block(q, m.limestone, p(0, y), [width, y === .28 ? .56 : .22, width]);
  }
  for (let i = 0; i < 4; i++) {
    const yaw = i * half, f = point(at, yaw);
    for (const side of sides) {
      block(q, m.sand, f(side * 3.66, 4.7, 4.06), [.8, 6.45, .56], yaw);
      block(q, m.pale, f(side * 3.66, 7.56, 4.06), [1.06, .43, .77], yaw);
      block(q, m.pale, f(side * 2.35, 3.33, 4.07), [.44, 3.72, .39], yaw);
    }
    const aperture = new THREE.Shape();
    aperture.moveTo(-2.15, 1.49); aperture.lineTo(2.15, 1.49);
    aperture.absarc(0, 5.06, 2.15, 0, Math.PI, false);
    b.add(m.iron, new THREE.ShapeGeometry(aperture).rotateY(yaw), f(0, 0, 4.025));
    b.add(m.pale, new THREE.RingGeometry(2.15, 2.53, 18, 1, 0, Math.PI).rotateY(yaw), f(0, 5.06, 4.14));
    for (let j = -6; j <= 6; j++) {
      const d = j * .325, h = 3.61 + Math.sqrt(2.15 ** 2 - d * d);
      stem(b, m.bronze, f(d, 1.48, 4.12), f(d, 1.48 + h, 4.12), .029, .029, 4);
    }
    for (let j = 0; j < 6; j++) block(q, m.bronze, f(0, 1.94 + j * .63, 4.14), [4.28, .051, .048], yaw);
    block(q, m.pale, f(0, 5.06, 4.21), [5.33, .19, .25], yaw);
  }
  b.add(m.roof, new THREE.CylinderGeometry(.73, 6.63, 2.36, 4).rotateY(Math.PI / 4), p(0, 10.23));
  b.turned(m.sand, p(0, 11.34), up, [[.61, 0], [.2, .37], [.32, .56], [0, 1.26]], 8);
}

// The coupled side flights frame the Teatro del Fontanone below the twin
// aviaries. https://colosseo.it/en/marvels/horti-farnesiani/
function farnese(q: Works, y: number, low: number) {
  const { m, b } = q;
  block(q, m.brick, [98, low / 2, -106], [24, low, 42], 0, 'Teatro del Fontanone');
  arcade(q, [110.76, .07, -106], half, 5, 7.57, 2.75, 7.68, 13.46, 1.59);
  block(q, m.earth, [110.61, 13.55, -106], [2.15, .41, 40.36]);
  for (let i = -2; i <= 2; i++) {
    const z = -106 + i * 7.57;
    b.plane(m.soot, [110.027, 5.61, z], [5.63, 11.1], half);
    leaf(q, 3, [110.076, low - 1.46, z - 1.31], 4.53, 3.17, half);
  }
  paving(q, [98, low + .014, -106], 24, 42);
  rail(q, [109.8, low, -127], [109.8, low, -85]);
  rail(q, [86, y, -115.6], [86, y, -96.4]);
  for (const side of sides) {
    const z = -106 + 12 * side;
    aviary(q, [73, y, z]);
    flight(q, [86, y, z], 0, 56, 19, 4.8, y - low, low);
    rail(q, [86, y, z + 2.4 * side], [86, y, -106 + 21 * side]);
    rail(q, [86, low, -106 + 20.8 * side], [110, low, -106 + 20.8 * side]);
    pine(q, [97.1, low, -106 + 17.6 * side], 11.8, true);
    block(q, m.ochre, [90, low + 2.62, -106 + 7.6 * side], [8, 5.24, 1.2], 0, 'Fontanone');
    block(q, m.sand, [90, low + 5.29, -106 + 7.6 * side], [8.46, .25, 1.44]);
  }
  arcade(q, [87.2, low, -106], half, 3, 4.58, 1.81, 4.47, 7.83, 2.3, m.sand);
  block(q, m.limestone, [87.23, low + 8.02, -106], [2.76, .37, 15.24]);
  for (let i = -1; i <= 1; i++) {
    const z = -106 + i * 4.58;
    b.add(m.recess, new THREE.PlaneGeometry(3.76, 6.35).rotateY(half), [86.041, low + 3.18, z]);
    b.turned(m.limestone, [88.6, low, z], up,
      [[.6, 0], [.3, 1.59], [1.32, 2.23], [1.32, 2.43], [.36, 2.42], [.23, 3.55], [.71, 3.84], [0, 3.91]], 11);
    q.s.solid('Vasca', [88.6, low + 1.96, z], [1.04, 3.92, 1.04]);
  }
  for (let i = 0; i < 3; i++) {
    block(q, m.sand, [90.3 + 1.54 * i, low + .72 - i * .19, -106], [1.54, 1.45 - i * .38, 11.4 - i], 0, 'Vasca');
    paving(q, [90.3 + 1.54 * i, low + 1.46 - i * .38, -106], 1.39, 10.95 - i, 0, m.water);
  }
}

function parterre(q: Works, at: Vec3) {
  const { b, m, rand } = q;
  const p = point(at, 0);
  for (const side of sides) {
    for (const yaw of [0, half]) {
      const f = point(at, yaw);
      block(q, m.hedge, f(0, .37, side * 5.5), [11.6, .74, .62], yaw, 'Bosso');
      for (let i = -4; i <= 4; i++) leaf(q, 0, f(i * 1.24, .51, side * 5.5), 2.25, 1.1, yaw, -.63);
    }
    for (const d of sides) {
      b.add(m.hedge, new THREE.IcosahedronGeometry(.92, 1), p(side * 5.47, .88, d * 5.47));
      q.s.solid('Bosso', p(side * 5.47, .82, d * 5.47), [1.58, 1.64, 1.58]);
      for (let i = 0; i < 10; i++)
        leaf(q, 2, p(side * rand() * 5, .45, d * rand() * 5), 2.14, 1.04, rand() * Math.PI);
    }
  }
  pine(q, at, 12.6, true);
}

function seat(q: Works, at: Vec3, yaw: number) {
  const p = point(at, yaw), { m, b } = q;
  for (const d of sides) {
    b.box(m.iron, p(d * .91, .23), [.077, .46, .53], 0, yaw);
    b.box(m.iron, p(d * .91, .65, -.245), [.077, .48, .059], 0, yaw);
  }
  for (let i = 0; i < 5; i++) b.box(m.bark, p(0, .475, (i - 2) * .108), [2.38, .056, .096], 0, yaw);
  for (const h of [.665, .811]) b.box(m.bark, p(0, h, -.224), [2.38, .13, .059], 0, yaw);
  q.s.solid('Panchina', p(0, .44), [2.38, .88, .55], yaw);
}

function vines(q: Works, y: number) {
  const { b, m } = q;
  for (let i = 0; i < 5; i++) {
    const x = 64 + i * 3.53;
    for (let j = 0; j <= 6; j++) {
      const z = 32 + j * 3.4;
      block(q, m.bark, [x, y + .78, z], [.105, 1.56, .105]);
      if (j === 6) break;
      stem(b, m.bark, [x, y, z + 1.7], [x, y + 1.3, z + 1.95], .061, .027);
      leaf(q, 0, [x, y + 1.33, z + 1.57], 4.4, 1.15, half, -.19);
      leaf(q, 0, [x, y + 1.48, z + 1.86], 4.2, 1, half, .71);
    }
    stem(b, m.iron, [x, y + 1.14, 32], [x, y + 1.14, 52.4], .017);
    q.s.solid('Vigna', [x, y + .81, 42.2], [.25, 1.62, 20.5]);
  }
}

export async function gardens(q: Works, y: number, low: number, pause?: () => Promise<void>) {
  farnese(q, y, low);
  await pause?.();
  path(q, [80.9, -168], [80.9, 77], y, 6.45);
  path(q, [16, 74], [81, 74], y, 6);
  path(q, [59, -29], [59, 79], y, 6);
  path(q, [9, 16], [81, 16], y, 6.1);
  path(q, [7, 15], [7, 24], y, 5.8);
  path(q, [81, -30], [21, -30], y, 5.1);
  path(q, [63, -77], [63, -164], y, 4.8);
  path(q, [63, -106], [86, -106], y, 6);
  path(q, [77, -77], [63, -77], y, 5.3);
  path(q, [29, -143], [85, -143], y, 5);
  path(q, [48, -164], [48, -124], y, 4.7);
  paving(q, [82.8, y + .032, -145], 6.2, 21);
  paving(q, [80, y + .032, 72], 11.84, 13.6);
  for (const side of sides) for (const d of sides)
    parterre(q, [48 + 8.8 * side, y, -143 + 8.8 * d]);
  sign(q, 1, [64.7, y, 68.4]);
  sign(q, 5, [77, y, -137], half);
  sign(q, 6, [54.6, y, 68.4]);
  sign(q, 2, [53.9, y, 19.72]);
  for (const [x, z, yaw] of [[76.86, -151, half], [76.86, -53, half], [43, 69, 0],
    [54.8, 25, half], [64, -10, -half], [75, 22, half]]) seat(q, [x, y, z], yaw);
  vines(q, y);
  await pause?.();
  for (const [i, [x, z, h]] of [[76, -158, 17], [75, -132, 19], [71, -83, 18], [72, -43, 19], [69, -8, 14],
    [65, 6, 18], [75, 62, 20], [42, 67, 18], [24, 56, 16], [14, 4, 17], [40, -12, 14], [26, -25, 18],
    [32, 31, 15], [29, -146, 19], [20, -160, 15.2], [9, -151, 18], [-31, -157, 16], [-52, -130, 19],
    [-74, -155, 18], [-97, -146, 21], [-129, -160, 16], [-131, -118, 19], [-122, -84, 17], [-138, -80, 15],
    [-140, -11, 18], [-128, 19, 17], [-139, 64, 19], [-108, 48, 16], [-77, 62, 21], [-55, 50, 15],
    [-12, 68, 16]].entries()) {
    pine(q, [x, y, z], h);
    if ((i + 1) % 12 === 0) await pause?.();
  }
  for (const [x, z] of [[70, -125], [70, -87], [71, -64], [74, -25], [47, 28], [47, 33], [47, 38],
    [30, -158], [-42, -148], [-66, -137], [-121, -111], [-124, -117], [-121, 12], [-96, 66], [-90, 66]])
    pine(q, [x, y, z], 9.6 + q.rand() * 4.4, true);
  for (const side of sides) {
    const z = -144 + side * 5.7;
    block(q, q.m.sand, [85.41, y + .53, z], [1.2, 1.06, 1.2], 0, 'Belvedere');
    block(q, q.m.limestone, [85.41, y + 1.135, z], [1.29, .16, 1.29]);
    for (let j = 0; j < 6; j++)
      leaf(q, 2, [85.16, y + .25, z + side * (1.25 + j * .73)], 1.95, .61, half);
  }
  q.b.finish(q.s.root, 'Palatino / Horti Farnesiani e Vigna Barberini');
}
