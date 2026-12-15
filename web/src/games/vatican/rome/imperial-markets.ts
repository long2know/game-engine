import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { half, type Site } from './imperial-stone';

// Radial party walls meet the gallery and back wall at different radii.
// There are eleven walk-in tabernae below the much narrower arched lights.
function hemicycle(p: Site, cornice: number) {
  const { m } = p, step = Math.PI / 11;
  function radial(a: number, r: number) {
    return p.at(r * Math.cos(a), r * Math.sin(a), -half - a);
  }
  const top = cornice - p.origin[1], sill = 7.84;
  for (let i = -5; i <= 5; i++) {
    const a = step * i, f = radial(a, 23.58), base = f.ground(0, -2) - .62;
    f.pier(m.red, 0, base, -3.91, 7.929, top - base, .46);
    f.block(m.shadow, 0, base, -3.638, 7.15, 13.94 - base, .112, .42);
    f.block(m.brick, 0, base, -3.492, 5.19, 4.2, .314, .44);
    f.block(m.dark, .17, base, -3.306, 2.01, 3.8, .164);
    for (const sign of sides) {
      f.pier(m.brick, sign * 2.816, base, 0, 1.166, 7.74 - base, 1.198);
      f.block(m.stone, sign * 2.29, base, .61, .31, 4.52 - base, .327);
      f.block(m.pale, sign * 2.48, 4.206, .63, .998, .319, .42);
    }
    if (i === -5) radial(-half, 25.047).pier(m.brick, 0, base, 0, .94, sill - base, 4.979);
    radial(a + step / 2, 25.227).pier(m.red, 0, base, 0, .912, sill - base, 4.927);
    f.arch(m.brick, 0, 4.46, -.244, 2.236, 7.74, 1.677);
    f.rim(m.red, 0, 4.46, .641, 2.236, .502, .216);
    f.block(m.stone, 0, 4.236, .61, 4.85, .304, .352);
    f.block(m.red, 0, 7.466, -1.69, 7.396, .374, 5.031);
    f.block(m.clay, 0, 7.651, .941, 6.698, .264, .398);
    const r = f.ground(0, -.77);
    for (let j = 0; j < 3; j++) f.block(m.red, 0, r + .204 + .34 * j, -3.164, 2.1, .07, .108);
    f.bed(m.gravel, -3.03, .84, -2.464, 2.464, -2.24, 2.24, .068);
    for (let j = -1; j <= 1; j++) {
      const tile = f.on(1.08 * j, -1.045, half / 2);
      tile.bed(m.basalt, -.349, .349, -.349, .349, -.349, .349, .081);
    }

    // Set-back third level: fragmentary brick parapet in front of the
    // barrel-vaulted chambers of the via Biberatica.
    const h = top - .32 - p.random() * .68;
    f.block(i % 3 ? m.brick : m.red, 0, 15.12, -3.31, 7.795, h - 15.12, 1.026);
    f.block(m.clay, 0, h - .22, -3.04, 7.702, .354, 1.521);
    for (const side of sides) {
      const x = side * 1.787;
      f.block(m.dark, x, 17.29, -2.769, 1.583, 2.579, .193);
      f.mesh(m.dark, new THREE.CircleGeometry(.802, 14), x, 19.792, -2.691);
      f.rim(m.red, x, 19.793, -2.591, .821, .224, .266, 7);
      if ((i + side) % 3) f.block(m.shadow, x, 22.036, -2.756, 1.197, 1.435, .161);
      f.block(m.clay, x, 16.927, -2.634, 2.732, .364, .426);
    }
    f.block(m.red, 0, 14.834, -.758, 7.422, .56, 5.866);
    for (let j = -1; j <= 1; j++) {
      const height = .384 + p.random() * 1.456;
      f.block(j ? m.brick : m.red, 2.186 * j, 15.38, 1.64, 2.238, height, .858);
    }
  }
  for (let i = 0; i < 22; i++) {
    const a = (i - 10.5) * step / 2, f = radial(a, 23.641);
    f.block(m.brick, 0, sill, 0, 3.459, 1.048, 1.426);
    for (const side of sides) {
      const x = side * 1.349;
      f.block(m.brick, x, 8.82, 0, .736, 6.16, 1.291);
      f.block(m.clay, x * 1.129, 8.745, .687, .324, 3.162, .296);
      f.block(m.stone, x * 1.129, 11.749, .761, .467, .212, .411);
    }
    f.block(m.pale, 0, 8.583, .741, 3.316, .26, .323);
    f.arch(m.brick, 0, 11.866, .019, .987, 14.914, 1.264, 8);
    f.rim(m.red, 0, 11.866, .702, .982, .282, .273, 8);
    f.block(m.clay, 0, 13.279, .741, 3.166, .157, .345);
    if (i % 3 !== 1) {
      const peak = i % 3 ? .698 : 1.077;
      f.cut(m.clay, [[-1.462, 0], [0, peak], [1.462, 0], [1.071, 0], [0, peak - .24], [-1.071, 0]],
        0, 13.417, .789, .385);
    } else f.rim(m.clay, 0, 13.326, .769, .847, .181, .31, 8);
  }
}

function headHall(p: Site, w: number, cornice: number) {
  const { m } = p, h = cornice - p.origin[1], bay = w / 3;
  p.pier(m.red, 0, -1.12, -1.676, w, h + .37, 2.354);
  for (let i = -1; i <= 1; i++) {
    const x = bay * i, r = bay / 2 - .657;
    p.block(m.shadow, x, -.5, -.409, bay - .53, 15.31, .224, .38);
    for (const y of [0, 7.74]) {
      p.arch(m.brick, x, 3.848 + y, .786, r, 7.327 + y, 2.162);
      p.rim(m.red, x, 3.848 + y, 1.94, r, .369, .334);
      p.block(m.clay, x, 7.163 + y, .722, bay + .03, .599, 2.829);
    }
    p.block(m.brick, x, 15.452, -.327, bay - .106, h - 15.452, 1.426);
    for (const y of [16.695, 21.21]) {
      p.block(m.shadow, x, y, .406, 1.855, 2.277, .188);
      p.block(m.clay, x, y - .213, .462, 2.658, .217, .526);
      p.block(m.red, x, y + 2.265, .477, 2.269, .315, .393);
    }
  }
  for (const side of sides) for (const x of [bay / 2, w / 2 - .312])
    p.pier(m.brick, x * side, -.967, .716, x > bay ? .707 : 1.314, 16.01, 2.418);
  p.block(m.clay, 0, h - .145, -1.23, w + .58, .439, 4.061);
}

function milizie(p: Site) {
  const { m } = p, roof = p.roof();
  p.block(m.brick, 0, roof, 0, 12.62, 39.3 - roof, 12.62);
  p.block(m.red, -.31, 39.3, .11, 11.07, 9.727, 11.07);
  for (let i = 0; i < 4; i++) {
    const side = p.at(0, 0, half * i);
    side.block(m.clay, 0, 38.814, 6.23, 12.932, .479, .456);
    for (let j = 0; j < 5; j++) for (const y of [30.748, 36.326])
      side.block(m.shadow, (j - 2) * 2.334, y, 6.322, .331, .411, .076);
    side.block(m.dark, 1.44, 33, 6.342, .633, 1.917, .121);
    const crown = p.at(-.31, .11, half * i);
    crown.block(m.shadow, 0, 42.578, 5.576, 1.081, 3.633, .105);
    crown.rim(m.clay, 0, 46.134, 5.593, .61, .292, .23);
    for (let j = -2; j <= 2; j++) crown.block(m.brick, j * 2.22, 48.93, 4.903,
      2.235, .38 + p.random() * 1.34, 1.186);
  }
}

export function mercati(forum: Site) {
  const p = forum.on(67.5, 124.3, 0, 'Mercati di Traiano');
  const cornice = p.origin[1] + (p.at(30, 0).roof() || 26.8) + .36;
  hemicycle(p, cornice);
  headHall(p.on(-3.91, -37.43, -half), 15.9, cornice);
  headHall(p.on(-3.29, 41.87, -half), 20.3, cornice);
  for (const side of sides) {
    const f = p.on(-1.366, side * 27.974, -half), h = cornice - f.origin[1];
    f.pier(p.m.red, 0, -.507, 0, 7.417, h + .648, 2.336);
    f.block(p.m.clay, 0, 7.284, 1.21, 7.79, .497, .637);
    f.block(p.m.brick, 0, 15.245, 1.191, 7.641, .477, .473);
    for (const y of [4.67, 11.36, 18.61]) f.block(p.m.shadow, .772, y, 1.187, .594, 1.321, .106);
  }
  milizie(forum.on(161, 119, .158, 'Torre delle Milizie'));
  p.finish();
}
