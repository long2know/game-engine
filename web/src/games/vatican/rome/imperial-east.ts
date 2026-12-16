import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { fallen, flags, remnant, shaft } from './imperial-ruins';
import { half, type Site } from './imperial-stone';

function mars(p: Site) {
  const { m } = p;
  // The stepped tufa podium and just the last three columns and anta of
  // the SE flank survive. Leave the missing front order open to the steps.
  p.pier(m.tuff, 0, -.17, 0, 31.404, 3.288, 34.831);
  p.pier(m.stone, 0, 3.118, 0, 31.596, .289, 35.16, true);
  for (let i = 0; i < 21; i++) {
    const h = 3.407 * (1 - i / 21);
    p.pier(i % 4 ? m.stone : m.pale, 0, -.058, 17.58 + (i + .5) * .457, 23.84, h + .058, .457, true);
  }
  for (const sign of sides) {
    p.pier(m.rubble, sign * 13.614, -.166, 21.363, 3.27, 3.646, 7.984);
    p.block(m.pale, sign * 13.614, 3.465, 21.363, 3.394, .251, 8.217);
    remnant(p.at(sign * 9.139, -2.161, half, 3.407), m.tuff, 21.374, sign > 0 ? 5.631 : 2.337, 1.614);
    for (const x of [5.901, 9.835, 13.769]) {
      p.pier(m.pale, sign * x, 3.387, 15.289, 2.662, .388, 2.668);
      p.profile(m.stone, sign * x, 3.774, 15.289, [[1.264, 0], [1.101, .291], [0, .309]], 12);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const a = i * .265;
    remnant(p.at(Math.sin(a) * 7.602, -8.258 - Math.cos(a) * 7.602, -a, 3.407),
      m.rubble, 2.123, 4.6 - .318 * Math.abs(i), 1.884);
  }
  for (const z of [-12.418, -8.249, -4.08]) shaft(p.at(13.765, z, 0, 3.407), m.white, .902, 17.77, true, true);
  p.pier(m.pale, 13.765, 3.407, -16.686, 2.011, 17.77, 2.101);
  for (const [y, h, w] of [[21.177, .416, 2.339], [21.593, 1.276, 2.113],
    [22.869, .311, 2.373], [23.18, .583, 2.781], [23.763, .212, 3.028]])
    p.block(m.pale, 13.765, y, -10.41, w, h, 15.008);
  for (let j = 0; j < 25; j++) p.block(m.white, 13.765, 23.013, -17.53 + j * .596, 2.912, .371, .276);

  const back = p.at(0, -19.491);
  remnant(back, m.ash, 28.742, 30.276, 2.966);
  for (const y of [7.068, 14.356, 20.613]) {
    back.block(m.stone, 0, y, 1.492, 28.75, .398, .186);
    for (let i = -4; i <= 4; i++) back.block(m.shadow, 2.773 * i, y + .594, 1.505, .278, .347, .092);
  }
  back.block(m.tuff, 0, 3.292, 1.732, 18.063, 13.611, .781);
  back.rim(m.rubble, 0, 14.811, 2.027, 7.3, .967, .969, 18);
}

function augusto(p: Site) {
  const { m } = p;
  p.bed(m.earth, 211.23, 238.63, 26.15, 40, 22.621, 56.636);
  p.bed(m.gravel, 238.63, 276.8, 22.621, 72, 17.266, 70.556);
  p.bed(m.earth, 276.8, 312.7, 17.266, 70.556, 12.659, 54.866);
  p.bed(m.grass, 279, 309.4, 28.816, 59.175, 22.362, 51.744, .069);
  flags(p, 27.173, 241.055, 5, 11, 2.654);
  mars(p.on(60.27, 255.51, -half, 'Tempio di Marte Ultore'));
  const arch = p.on(70.32, 277.7, -2.173, 'Arco dei Pantani');
  for (const sign of sides) arch.pier(m.ash, sign * 4.739, -.176, 0, 4.575, 17.288, 2.364);
  arch.arch(m.ash, 0, 6.41, 0, 2.456, 17.414, 2.364);
  arch.rim(m.pale, 0, 6.41, 1.247, 2.462, .916, .496, 14);
  for (const y of [6.063, 13.977]) for (const side of sides)
    arch.block(m.stone, 4.723 * side, y, 0, 4.681, .34, 2.746);
  for (const [u, v, r, side, count] of [[36.13, 230.1, 18.81, -1, 10], [35.624, 296.23, 21.92, 1, 14]]) {
    for (let i = 0; i < count; i++) {
      const a = (i - (side < 0 ? 2 : 5)) * .183;
      const f = p.on(u + r * Math.sin(a), v + side * r * Math.cos(a), side * a);
      const h = side < 0 ? 3.18 + 5.2 * p.random() : .881 + 1.873 * p.random();
      remnant(f, i % 4 ? m.tuff : m.brick, r * .182, h, 1.46);
      if (i % 2 && side < 0) {
        f.pier(m.rubble, 0, -.11, .95, 1.148, h + .314, .73);
        f.block(m.pale, 0, h + .157, 1.117, 1.568, .377, .894);
      }
    }
  }
  for (let j = 0; j < 6; j++) {
    const x = 28 + j * 5.533;
    shaft(p.on(x, 284.948), m.cipollino, .634, [.827, 1.821, 6.142, 8.56, 2.176, 1.562][j]);
    if (j < 4) shaft(p.on(x, 231.417), m.rose, .633, j === 1 ? 8.64 : 1.572);
  }
  for (const [u, v, angle] of [[21.128, 298.438, -.548], [24.83, 309.473, .1], [36.166, 291.292, -.48],
    [51.537, 304.661, .217], [47.694, 233.712, half]]) fallen(p.on(u, v, angle), m.stone, .61, 4.386);
  remnant(p.on(61.31, 231.13, half), m.red, 8.071, 5.337, 1.331);
  remnant(p.on(69.758, 227.283), m.brick, 16.238, 4.818, 1.468);
  p.finish();
}

function nerva(p: Site) {
  const { m } = p;
  p.bed(m.earth, 315, 327, 12.413, 47.473, 13.141, 30.147);
  p.bed(m.gravel, 330, 356.64, 13.141, 57.9, 18.204, 57.9);
  flags(p, 17.812, 332.565, 7, 6, 2.291);
  const wall = p.on(26.827, 355.63, Math.PI, 'Colonnacce');
  remnant(wall, m.ash, 18.462, 17.231, 1.473);
  wall.block(m.rubble, 0, 0, .786, 11.699, 15.665, .234);
  for (const side of sides) {
    const x = side * 2.975;
    shaft(wall.at(x, 3.679), m.pale, .644, 10.572, true, true);
    wall.block(m.white, x, 10.571, 2.522, 1.969, 1.744, 4.052);
    wall.block(m.white, x, 12.866, 1.326, 1.454, 3.137, .953);
  }
  for (const [y, h, w] of [[10.571, .306, 8.156], [10.877, .782, 7.936], [11.659, .53, 8.258],
    [12.189, .306, 8.594]]) wall.block(m.pale, 0, y, 3.743, w, h, 1.981);
  for (let i = -8; i <= 8; i++) {
    wall.mesh(m.white, new THREE.IcosahedronGeometry(1, 0).scale(.214, .402, .131).rotateZ(.21 * Math.sin(i)),
      i * .444, 11.231, 4.754);
    wall.block(m.white, i * .484, 12.036, 4.797, .262, .189, .335);
  }
  wall.block(m.stone, 0, 12.494, 1.137, 4.53, 3.665, .461);
  wall.profile(m.white, 0, 12.677, 1.421, [[.738, 0], [.463, 1.067], [.362, 1.626],
    [.547, 2.298], [.198, 2.541]], 9);
  wall.mesh(m.white, new THREE.IcosahedronGeometry(.396, 1), -.041, 15.506, 1.514);
  const podio = p.on(46.4, 342.19, -half, 'Tempio di Minerva');
  podio.pier(m.tuff, 0, -.107, 0, 17.417, 2.844, 20.68);
  for (let i = -2; i <= 2; i++) remnant(podio.at(i * 3.352, 0, half, 2.732),
    i % 2 ? m.rubble : m.ash, 15.614 + p.random() * 4, .456 + p.random() * .991, 2.223);
  fallen(p.on(19.79, 323.142, .378), m.white, .696, 4.114);
  p.finish();
}

function pace(p: Site) {
  const { m } = p;
  p.bed(m.grass, 358.946, 379.42, 19, 57.122, 26.62, 57.122);
  p.bed(m.earth, 379.42, 396.941, 26.62, 57.122, 45.72, 57.122);
  p.bed(m.gravel, 359.7, 396.22, 45.31, 53.791, 45.884, 53.791, .069);
  for (const [i, h] of [8.05, 9.31, 9.817, 8.61, 9.74, 8.97, 9.312].entries()) {
    const f = p.on(48.991, 364.816 + 4.717 * i);
    shaft(f, m.rose, .692, h);
    f.profile(m.stone, 0, 0, 0, [[.687, 4.35], [.685, 4.709]], 18);
  }
  for (const z of [364.12, 373.81]) {
    for (const s of sides) remnant(p.on(33.658, z + s * 1.241), m.red, 13.318, .602, .617);
    fallen(p.on(35.17, z + 3.39, -.131), m.rose, .625, 4.341);
  }
  // The separate cut in the former garden at Largo Corrado Ricci. Keep
  // the three paths around the island, and the existing umbrella pines.
  p.bed(m.earth, 412, 424, 32.87, 47.8, 32.24, 61.61);
  p.bed(m.grass, 424, 428.73, 32.24, 61.61, 42.56, 58.54);
  remnant(p.on(42.31, 415.239, .119), m.ash, 16.718, 1.691, 1.329);
  remnant(p.on(50.218, 420.639, half + .119), m.brick, 11.981, .921, .991);
  remnant(p.on(40.944, 422.945, .119), m.rubble, 15.643, .746, 1.447);
  fallen(p.on(44.645, 418.738, .367), m.stone, .53, 3.728);
  p.finish();
}

export async function east(p: Site, pause?: () => Promise<void>) {
  augusto(p.on(0, 0, 0, 'Foro di Augusto'));
  await pause?.();
  nerva(p.on(0, 0, 0, 'Foro di Nerva'));
  pace(p.on(0, 0, 0, 'Templum Pacis'));
}
