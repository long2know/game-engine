import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { half, ruin, tau, type Plot } from './forum-yard';

// Later buildings on the edges of the excavation are as conspicuous from
// the Sacred Way as the surviving ancient orders.
function tabularium(p: Plot) {
  const { m } = p;
  p.pier(m.tuff, 0, 0, -7.54, 86.76, 18.51, 15.08);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 9.216;
    p.block(m.recess, x, 7.1, .099, 7.89, 10.285, .376, .52);
    p.arch(m.ashlar, x, 13.146, 1.16, 3.391, 18.51, 1.682);
    p.rim(m.chalk, x, 13.146, 2.021, 3.391, .668, .229);
    for (const s of sides) p.pier(m.ashlar, x + s * 3.999, 0, 1.18, 1.218, 18.51, 1.71);
  }
  p.pier(m.rubble, 0, 0, 1.04, 46.1, 7.41, 2.08);
  p.block(m.chalk, 0, 7.36, 1.186, 46.676, .424, 2.66);
  p.block(m.ashlar, 0, 18.326, -6.415, 87.292, .792, 17.993);
  p.block(m.ochre, 0, 19.118, -7.399, 86.812, 14.962, 15.281);
  p.block(m.pale, 0, 33.731, -7.119, 87.872, .744, 16.345);
  p.block(m.terra, 0, 34.476, -7.134, 88.189, .527, 16.399);
  for (const side of sides) {
    p.pier(m.tuff, side * 38.56, 0, 1.428, 10.307, 20.634, 5.817);
    p.block(m.brick, side * 38.56, 20.634, 1.428, 10.258, 15.916, 5.803);
    p.block(m.chalk, side * 38.56, 36.55, 1.418, 11.135, .703, 6.459);
    for (let j = 0; j < 3; j++) p.block(m.recess, side * 38.56, 21.761 + j * 4.756, 4.36, 1.488, 2.901, .271);
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 5.764;
    for (const y of [20.746, 27.22]) {
      p.block(m.pale, x, y, .437, 2.71, 4.144, .469);
      p.block(m.recess, x, y + .207, .694, 2.128, 3.645, .178);
      p.block(m.pale, x, y + 4.139, .618, 3.331, .269, .768);
    }
    p.block(m.plaster, x - 2.869, 19.189, .368, .523, 14.581, .682);
  }
  p.block(m.brick, 5, 34.94, -8.665, 9.24, 14.274, 8.82);
  for (let i = 0; i < 4; i++) {
    const face = p.at(5, -8.665, i * half);
    face.block(m.recess, 0, 43.798, 4.57, 3.831, 4.11, .382);
    face.block(m.ashlar, 0, 42.718, 4.54, 9.778, .546, .936);
    face.mesh(m.ivory, new THREE.CylinderGeometry(2.237, 2.237, .39, 24).rotateX(half), 0, 39.238, 4.523);
    for (const angle of [.94, -.49]) face.mesh(m.recess, new THREE.BoxGeometry(.154, 1.72, .196)
      .translate(0, .811, 0).rotateZ(angle), 0, 39.239, 4.839);
  }
  p.block(m.chalk, 5, 49.214, -8.665, 10.161, .648, 9.453);
  p.profile(m.terra, 5, 49.85, -8.665, [[5.735, 0], [0, 3.647]], 8);
}

function luca(p: Plot) {
  const { m } = p;
  p.pier(m.ochre, 0, 0, 0, 23.768, 21.634, 27.53);
  p.pier(m.plaster, 0, 0, 13.45, 14.289, 22.425, 3.651);
  p.block(m.ashlar, 0, 0, 15.324, 4.617, 8.32, .385);
  p.block(m.bark, 0, .182, 15.527, 3.869, 7.795, .28);
  p.block(m.umber, 0, 13.712, 15.481, 5.571, 5.445, .434);
  for (const side of sides) {
    for (const x of [3.984, 6.314, 10.461]) {
      const f = p.at(x * side, x > 8 ? 13.946 : 15.269);
      for (const y of [.239, 11.492]) {
        f.profile(m.ivory, 0, y, 0, [[.963, 0], [.96, .491], [.673, .624], [.594, 9.424], [.874, 9.787]], 10);
        f.block(m.pale, 0, y + 9.764, 0, 1.927, .305, 1.934);
      }
    }
  }
  for (const base of [10.318, 21.48]) {
    p.block(m.ashlar, 0, base, -.03, 24.442, .891, 28.537);
    p.block(m.ivory, 0, base + .891, 14.383, 15.678, .436, 4.449);
    p.block(m.pale, 0, base + .914, -.141, 24.981, .38, 29.195);
  }
  p.extrusion(m.pale, [[-4.213, 0], [0, 2.124], [4.213, 0]], 0, 8.317, 15.948, 1.444);
  p.block(m.ivory, 0, 8.149, 15.938, 8.967, .443, 1.643);
  p.profile(m.plaster, 0, 22.77, -1.29, [[9.761, 0], [9.227, .412], [9.129, 5.743],
    [9.897, 6.123], [9.941, 6.688]], 24);
  p.profile(m.grey, 0, 29.405, -1.29, [[9.618, 0], [9.162, 3.841], [7.613, 7.729], [5.034, 10.651],
    [2.114, 12.428], [0, 12.863]], 36);
  for (let i = 0; i < 12; i++) {
    const angle = tau * i / 12;
    const f = p.at(0, -1.29, angle);
    f.block(m.recess, 0, 23.67, 9.108, 2.172, 3.473, .369);
    f.rim(m.pale, 0, 27.078, 9.255, 1.171, .284, .413, 8);
    const rib = new THREE.CatmullRomCurve3([[9.68, 0], [9.213, 3.926], [7.61, 7.943],
      [5.05, 10.775], [1.86, 12.699]].map(([r, y]) => new THREE.Vector3(0, y, r)));
    p.at(0, -1.29, angle + Math.PI / 12).mesh(m.pale, new THREE.TubeGeometry(rib, 6, .193, 5), 0, 29.401, 0);
  }
  p.profile(m.pale, 0, 41.321, -1.29, [[2.557, 0], [2.473, .564], [1.775, .783], [1.727, 3.618],
    [2.173, 3.852], [1.698, 4.59], [.716, 5.431], [0, 5.726]], 12);
  p.block(m.bronze, 0, 46.676, -1.29, .131, 2.61, .137);
  p.block(m.bronze, 0, 48.357, -1.29, 1.827, .124, .151);
}

function francesca(p: Plot) {
  const { m } = p;
  p.pier(m.brick, 0, 0, 0, 20.246, 16.19, 41.149);
  p.extrusion(m.terra, [[-10.48, 0], [0, 4.234], [10.48, 0]], 0, 16.17, 0, 41.695);
  for (const side of sides) {
    const flank = p.at(side * 10.141, 0, half * side);
    flank.block(m.chalk, 0, 15.727, .12, 41.538, .436, .432);
    flank.block(m.rubble, 0, 0, .039, 41.141, 2.389, .217);
    for (let i = -3; i <= 3; i++) {
      const x = i * 5.824;
      flank.block(m.russet, x - 2.813, 2.211, .194, .547, 13.5, .463);
      flank.block(m.umber, x, 10.341, .077, 1.768, 3.437, .244);
      flank.block(m.recess, x, 10.538, .218, 1.478, 3.186, .137);
      flank.block(m.pale, x, 10.272, .204, 2.011, .16, .379);
      flank.rim(m.russet, x, 13.734, .163, .886, .316, .318, 8);
    }
  }
  const front = p.at(0, 20.63);
  front.pier(m.plaster, 0, 0, .157, 21.02, 16.158, .73);
  front.steps(m.pale, 0, 2.123, 21.907, 1.223, 4.675);
  front.pier(m.ashlar, 0, 0, 1.35, 21.929, 1.22, 1.55);
  for (const x of [-6.655, 0, 6.655]) {
    const r = x ? 1.962 : 2.499;
    front.block(m.recess, x, 1.223, .616, 2 * r, 7.89, .19);
    front.block(m.bark, x, 1.224, .761, 2 * r - .458, 6.512, .15);
    front.rim(m.ivory, x, 8.461, .75, r, .411, .669);
    front.block(m.bronze, x, 12.291, .669, 2.411, 2.439, .329);
  }
  for (const side of sides) for (const x of [3.67, 9.515]) {
    front.pier(m.ivory, x * side, 1.22, 1.239, .966, 14.576, .914);
    for (const bottom of [1.21, 9.03, 15.40])
      front.block(m.pale, x * side, bottom, 1.282, 1.517, .401, 1.183);
  }
  front.block(m.pale, 0, 15.773, .976, 21.92, .864, 2.176);
  front.extrusion(m.ivory, [[-10.93, 0], [0, 4.414], [10.93, 0]], 0, 16.614, .784, 1.541);
  front.extrusion(m.ashlar, [[-8.81, 0], [0, 3.536], [8.81, 0]], 0, 16.913, 1.569, .172);
  front.block(m.bronze, 0, 20.734, 1.362, .181, 3.157, .166);
  front.block(m.bronze, 0, 22.751, 1.362, 2.21, .156, .168);
  const belfry = p.at(-9.064, 4.81, .074);
  belfry.pier(m.russet, 0, 0, 0, 7.82, 17.251, 7.821);
  for (let j = 0; j < 5; j++) {
    const y = 17.247 + 3.61 * j;
    belfry.block(m.pale, 0, y, 0, 8.218, .295, 8.224);
    for (let i = 0; i < 4; i++) {
      const f = belfry.at(0, 0, i * half);
      f.block(m.brick, 3.318, y + .286, 3.336, 1.219, 3.334, 1.141);
      for (const x of [-1.798, 0, 1.798]) {
        f.arch(m.brick, x, y + 2.306, 3.577, .898, y + 3.61, .668, 7);
        if (x < 1) f.profile(m.pale, x + .899, y + .284, 3.572,
          [[.243, 0], [.121, .178], [.121, 1.863], [.29, 2.09]], 7);
      }
    }
  }
  belfry.block(m.ashlar, 0, 35.292, 0, 8.333, .451, 8.324);
  belfry.at(0, 0, half / 2).profile(m.terra, 0, 35.735, 0, [[6.029, 0], [0, 2.653]], 4);
}

export function skyline(p: Plot) {
  tabularium(p.at(-18.2, -61.348, .025, 'Tabularium'));
  luca(p.at(39.681, .274, -half + .379, 'Santi Luca e Martina'));
  francesca(p.at(26.7, 405.47, Math.PI + .257, 'Santa Francesca Romana'));
  const concord = p.at(-12.694, -39.71, -.11, 'Tempio della Concordia');
  concord.pier(p.m.tuff, 0, 0, 0, 29.87, 2.314, 20.76);
  ruin(concord, p.m.rubble, 0, -5.876, 27.92, 2.998, 6.74, 2.31);
  concord.steps(p.m.ashlar, -3.724, 10.38, 15.699, 2.314, 6.11);
}
