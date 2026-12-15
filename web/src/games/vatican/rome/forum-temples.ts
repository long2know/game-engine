import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { column, half, ruin, tau, type Plot } from './forum-yard';

function lintel(p: Plot, span: number, y: number, height: number, text?: string[]) {
  const { m } = p;
  p.block(m.ivory, 0, y, 0, span, height * .22, 2.13);
  p.block(m.pale, 0, y + .22 * height, 0, span + .062, height * .57, 2.198);
  p.block(m.ivory, 0, y + .79 * height, 0, span + .38, height * .08, 2.49);
  p.block(m.ashlar, 0, y + .87 * height, 0, span + .536, height * .04, 2.585);
  p.block(m.ivory, 0, y + .91 * height, 0, span + .738, height * .09, 2.811);
  if (text) p.inscription(text, 0, y + height * .51, 1.114, span - .77, .48 * height);
  const n = Math.ceil(span / 4.8);
  for (let i = 0; i < n; i++) {
    const x = span * ((i + .5) / n - .5);
    p.panel('eggs', x, y + height * .113, 1.077, span / n, height * .21);
    if (!text) p.panel('frieze', x, y + height * .492, 1.116, span / n, height * .53);
  }
}

function saturn(p: Plot) {
  const { m } = p;
  p.pier(m.tuff, 0, 0, -1.37, 21.67, 4.916, 34.76);
  p.block(m.ashlar, 0, 4.916, 9.69, 22.19, .531, 13.2);
  for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) {
    if ((i >= 3 && i <= 5 && row < 3) || p.rand() < .13) continue;
    p.block(p.rand() < .24 ? m.pale : m.ashlar, (i - 4) * 2.38, row * .968, 16.09,
      2.36, .955, .17 + p.rand() * .5, .82 + .34 * p.rand());
  }
  for (const side of sides) {
    const flank = p.at(10.738 * side, -.977, side * half);
    for (let i = 0; i < 15; i++) {
      const h = 1.15 + 3.47 * p.rand();
      flank.block(i % 3 ? m.ashlar : m.chalk, 2.209 * (i - 7), 0, .146, 2.192, h, .35 + p.rand() * .487);
    }
    ruin(p, m.rubble, 8.76 * side, 19.53, 3.55, 3.61, 6.92);
    column(p, side * 9.03, 5.447, 10.59, 11.67, .704, m.rose, 'ionic');
    lintel(p.at(side * 9.03, 11.24, side * half), 3.706, 17.117, 2.25);
  }
  for (let i = 0; i < 6; i++) column(p, (i - 2.5) * 3.612, 5.447, 14.21, 11.67, .698, m.grey, 'ionic');
  lintel(p.at(0, 14.21), 20.18, 17.117, 2.25, ['SENATVS · POPVLVSQVE · ROMANVS', 'INCENDIO · CONSVMPTVM · RESTITVIT']);
  p.block(m.recess, 0, 0, 16.028, 4.84, 2.677, .051);
  p.block(m.ashlar, 0, 2.66, 16.229, 5.118, .348, .489);
  ruin(p, m.tuff, 0, 19.149, 6.31, 1.36, 3.281);
}

function vespasian(p: Plot) {
  const { m } = p;
  p.pier(m.rubble, 0, 0, 0, 20.77, 3.14, 23.78);
  ruin(p, m.tuff, 0, -9.52, 16.26, 3.49, 3.143, 3.14);
  p.block(m.chalk, -6.374, 3.141, 7.74, 7.56, .528, 7.303);
  for (const [x, z] of [[-8.48, 9.86], [-8.48, 5.65], [-4.152, 9.86]])
    column(p, x, 3.669, z, 14.27, .756, m.ivory);
  lintel(p.at(-6.39, 9.86), 6.87, 17.939, 2.74, ['ESTITVER']);
  lintel(p.at(-8.48, 6.681, -half), 4.38, 17.939, 2.74);
  p.extrusion(m.ashlar, [[-3.45, 0], [-3.45, .31], [.92, 1.29], [1.17, .98], [3.36, .73], [3.36, 0]],
    -6.399, 20.655, 9.86, 2.3);
  for (let i = 0; i < 4; i++) ruin(p, m.chalk, i * 3.6 - 2.63, 13.39, 3.57, 1 + p.rand() * 1.93, 3.145);
}

function castors(p: Plot) {
  const { m } = p;
  p.pier(m.rubble, -10.984, 0, 0, 5.91, 5.984, 17.93);
  p.block(m.chalk, -11.385, 5.984, .32, 4.89, .724, 14.92);
  for (const z of [-4.27, 0, 4.27]) column(p, -12.17, 6.708, z, 12.617, .778, m.ivory);
  const edge = p.at(-13.941, 0, -half);
  for (let i = -4; i <= 4; i++) {
    const x = i * 1.969;
    for (let row = 0; row <= 4; row++) {
      if (Math.cos(i * 2.16 + row * 1.23) > .448 && row > 0) continue;
      edge.block((i + row) % 4 ? m.tuff : m.ashlar, x, row * 1.179, .073, 1.936, 1.149,
        .252 + .185 * Math.cos(i + row * 2.196));
    }
  }
  const cornice = p.at(-12.17, 0, -half);
  lintel(cornice, 11.129, 19.325, 2.731);
  cornice.extrusion(m.ivory, [[-5.43, 0], [-5.42, .48], [-2.2, .21], [-1.64, .51], [1.78, .72],
    [2.36, .35], [5.18, .22], [5.358, 0]], 0, 22.056, 0, 2.81);
  p.pier(m.tuff, 2.1, 0, -4.7, 19.86, 2.518, 29.648);
  for (const side of sides) {
    for (let i = 0; i < 5; i++) {
      const h = 1.13 + p.rand() * 3.75, z = side * (12.35 + 1.79 * p.rand());
      ruin(p, i % 2 ? m.tuff : m.rubble, 5.493 * (i - 2), z, 5.39, h, 7.61);
    }
    for (let i = 0; i < 4; i++) ruin(p, m.rubble, (i - 1.5) * 6.45, 19.5 * side, 4.85, 1 + 2.17 * p.rand(), 3.72);
  }
  ruin(p.at(12.35, -.07, half), m.chalk, 0, 0, 28.32, 2.74, 2.83);
}

function antoninus(p: Plot) {
  const { m } = p, deck = 4.21;
  p.pier(m.tuff, 0, 0, -2.66, 23.34, deck, 35.84, true);
  p.steps(m.russet, 0, 15.26, 13.17, deck, 9.934);
  for (const side of sides) {
    for (let i = 0; i < 3; i++) {
      const x = side * (7.32 + 1.53 * i);
      ruin(p, m.rubble, x, 17.58, 1.49, 3.88 + p.rand() * .38, 4.65);
      p.block(m.ashlar, x, 3.87, 15.224, 1.49, .334, .657);
    }
    p.block(m.pale, 9.79 * side, deck, 13, 3.198, .233, 3.118);
    for (const z of [4.6, 8.78]) column(p, 9.817 * side, deck, z, 17, .897, m.grey, 'cipollino');
    lintel(p.at(9.817 * side, 6.156, side * half), 11.53, deck + 17, 2.283);
    p.at(9.817 * side, 6.14, side * half).block(m.pale, 0, deck + 19.33, 0, 13.94, .24, 2.962);
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 3.927;
    column(p, x, deck, 13, 17, .884, m.grey, 'cipollino');
    // The rope grooves stop short of the back of the cipollino shafts.
    if (i !== 5) for (const h of [15.84, 16.13]) p.mesh(m.umber,
      new THREE.CylinderGeometry(.806, .809, .087, 18, 1, true, -.966, 1.8).rotateZ(.181), x, deck + h - 2.33, 13);
  }
  lintel(p.at(0, 13), 21.51, deck + 17, 2.283, ['DIVO · ANTONINO · ET', 'DIVAE · FAVSTINAE · EX · S · C']);

  // San Lorenzo in Miranda retains an entrance at the old pre-excavation street level.
  p.pier(m.tuff, 0, deck, -9.547, 22.54, 5.48, 21.605);
  p.pier(m.brick, 0, deck + 5.48, -9.55, 22.54, 13.824, 21.61);
  p.block(m.ochre, 0, 9.69, 1.417, 21.98, 13.783, .422);
  p.block(m.recess, 0, 9.79, 1.641, 3.9, 6.56, .211);
  p.block(m.bronze, 0, 9.942, 1.781, 3.544, 6.154, .222);
  for (const side of sides) {
    p.block(m.ivory, 2.088 * side, 9.743, 1.78, .326, 6.855, .463);
    const flank = p.at(11.32 * side, -9.547, half * side);
    flank.block(m.chalk, 0, 20.624, .073, 21.738, .387, .537);
    flank.block(m.ivory, 0, 21.056, .089, 21.746, .267, .619);
    for (let i = -2; i <= 2; i++) {
      const x = 4.02 * i;
      flank.block(m.ashlar, x - 1.862, 4.25, .077, .41, 16.35, .391);
      flank.block(m.recess, x, 15.228, .074, 1.313, 3.276, .229);
      flank.block(m.rubble, x, 4.237, .044, 3.391, 4.748 + .728 * Math.sin(x), .127);
    }
    for (const x of [3.63, 7.09, 9.318]) p.block(m.plaster, side * x, 9.821, 1.75, .72, 13.58, .67);
  }
  p.block(m.ivory, 0, 16.57, 1.874, 4.819, .441, .538);
  p.rim(m.pale, 0, 17.114, 1.783, 1.986, .28, .542);
  p.block(m.ochre, 0, 23.46, -8.67, 14.292, 9.98, 19.76);
  p.panel('lorenzo', 0, 28.398, 1.257, 14.16, 9.918);
  p.block(m.pale, 0, 23.267, -8.746, 22.885, .47, 21.721);
  p.block(m.pale, 0, 33.34, -8.715, 15.08, .352, 20.186);
  for (const side of sides) {
    const wing = [[6.841, 0], [7.05, 4.24], [7.54, 2.792], [8.18, 1.533],
      [9.22, .96], [9.43, .418], [9.42, 0]].map(([x, y]) => new THREE.Vector2(x * side, y));
    const fin = new THREE.ExtrudeGeometry(new THREE.Shape(wing), { bevelEnabled: false, depth: 1.627 });
    p.mesh(m.ochre, fin, 0, 23.58, -.378);
    p.extrusion(m.ashlar, [[side * 6.97, 0], [side * 6.15, 1.528], [side * 5.217, 2.354], [side * 3.59, 2.891],
      [side * 4.203, 1.558], [side * 3.99, .963], [side * 2.771, .478], [side * .756, .64], [0, 0]],
      0, 33.59, .279, 2.126);
  }
  p.profile(m.pale, 0, 33.628, .353, [[1.5, 0], [.77, .41], [.661, 1.984], [1.017, 2.16], [0, 2.716]], 9);
  p.block(m.bronze, 0, 35.92, .337, .138, 2.97, .138);
  p.block(m.bronze, 0, 37.9, .337, 1.917, .114, .136);
}

function romulus(p: Plot) {
  const { m } = p;
  p.profile(m.brick, 0, 0, 0, [[8.16, 0], [8.121, 10.1], [8.517, 10.37], [8.31, 10.74]], 32);
  p.profile(m.terra, 0, 10.67, 0, [[8.412, 0], [6.3, .945], [1.79, 2.1], [0, 2.1]], 32);
  p.profile(m.ochre, 0, 12.71, 0, [[2.119, 0], [1.792, .32], [1.79, 2.72], [2.04, 2.716]], 10);
  p.profile(m.grey, 0, 15.41, 0, [[2.08, 0], [1.691, 1.193], [.704, 1.86], [0, 2.138]], 12);
  p.block(m.bronze, 0, 17.417, 0, .162, 1.55, .162);
  p.block(m.bronze, 0, 18.324, 0, 1.1, .091, .113);
  for (let i = 0; i < 10; i++) {
    const side = p.at(0, 0, (i + .5) * tau / 10);
    side.solid(0, 0, 5.414, 5.115, 10.4, 5.287);
    side.block(m.recess, 0, 13.36, 1.678, .72, 1.643, .126);
  }
  p.block(m.ashlar, 0, 0, 8.04, 5.57, 6.116, .738);
  p.block(m.recess, 0, 0, 8.362, 3.92, 5.84, .305);
  for (const side of sides) {
    column(p, side * 2.571, 0, 8.927, 5.946, .416, m.porphyry, 'plain');
    p.panel('door', .921 * side, 1.697, 8.541, 1.812, 3.276, .756, side < 0);
    p.panel('door', .921 * side, 4.517, 8.541, 1.812, 2.273, .716, side < 0);
    const flank = p.at(side * 5.617, 8.31, -.28 * side);
    flank.pier(m.brick, 0, 0, -.98, 5.339, 7.86, 2.087);
    for (const x of [-1.288, 1.281]) {
      flank.block(m.rubble, x, .716, .128, 1.668, 4.317, .173);
      flank.block(m.umber, x, .915, .245, 1.27, 3.916, .128);
      flank.block(m.ashlar, x, .521, .26, 1.86, .276, .438);
    }
  }
  lintel(p.at(0, 8.95), 6.109, 5.946, 1.197);
  column(p, 9.126, 0, 7.84, 10.154, .677, m.pale, 'cipollino');
  p.block(m.ivory, 9.126, 10.154, 7.84, 2.341, .44, 2.548);
  p.pier(m.russet, 0, 0, -14.863, 24.67, 14.576, 20.16);
  p.extrusion(m.terra, [[-13.024, 0], [0, 4.03], [13.024, 0]], 0, 14.563, -14.85, 20.844);
  for (const side of sides) {
    const aisle = p.at(0, -14.61, half * side);
    for (let i = -1; i <= 1; i++) aisle.block(m.recess, 5.46 * i, 10.208, 12.344, 1.77, 3.093, .156);
  }
}

export function temples(p: Plot) {
  saturn(p.at(-71, -13, half + .18, 'Tempio di Saturno'));
  vespasian(p.at(-40.182, -44.38, .038, 'Tempio di Vespasiano'));
  castors(p.at(-66.58, 133.15, half + .104, 'Tempio dei Dioscuri'));
  antoninus(p.at(34, 175.6, -half + .014, 'Antonino e Faustina'));
  romulus(p.at(23.04, 234.63, -half + .14, 'Tempio di Romolo'));
}
