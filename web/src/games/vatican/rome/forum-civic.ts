import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { column, half, ruin, type Plot } from './forum-yard';

function curia(p: Plot) {
  const { m } = p, floor = .914, top = 22.18;
  p.pier(m.chalk, 0, 0, .206, 19.91, floor, 27.95, true);
  p.steps(m.pale, 0, 14.181, 9.7, floor, 3.18);
  p.pier(m.brick, 0, floor, -13.27, 19.873, top - floor, 1.331);
  for (const side of sides) {
    p.pier(m.brick, side * 9.411, floor, 0, 1.172, top - floor, 26.613);
    p.pier(m.brick, side * 6.047, floor, 13.237, 7.906, 10.122, 1.257);
    for (const z of [-12.616, 12.744]) p.pier(m.russet, side * 9.94, 0, z, 1.491, top, 2.872);
    p.block(m.tuff, side * 6.149, floor, 13.897, 7.911, 4.216, .115);
    p.block(m.ivory, side * 2.365, floor, 13.92, .581, 7.52, .54);
    const leaf = p.at(2.154 * side, 11.475, -half * side);
    leaf.pier(m.bronze, 0, floor, 0, 2.172, 7.116, .19);
    for (let j = 0; j < 3; j++) {
      leaf.block(m.recess, 0, floor + .16 + j * 2.34, .109, 1.762, 2.169, .131);
      leaf.block(m.bronze, 0, floor + .275 + j * 2.34, .184, 1.543, 1.952, .113);
    }
    p.block(m.ashlar, side * 8.783, floor, -.094, .24, 3.487, 25.369);
    p.block(m.pale, side * 8.697, 4.391, -.094, .316, .312, 25.369);
    const flank = p.at(side * 9.997, 0, half * side);
    for (let j = -5; j <= 5; j++) {
      const x = 2.053 * j;
      flank.block(j % 3 ? m.rubble : m.tuff, x, floor, .029, 2.041, 1.984 + 1.37 * Math.cos(j * 4.21), .132);
      for (let k = 1; k < 8; k++) {
        if ((k + 4 * j) % 5 === 0) continue;
        flank.block(m.recess, x, 3.389 + k * 2.243, .02, .168, .189, .08);
      }
    }
    flank.block(m.russet, 0, 10.61, .065, 23.81, .196, .213);
    flank.block(m.ashlar, 0, 20.83, .116, 23.79, .214, .265);
    for (let i = 0; i < 4; i++) p.pier(m.chalk, (6.405 + i * .549) * side, floor + .157 * i, -.864,
      4.654 - i * 1.098, .157, 18.416, true);
  }
  p.block(m.pale, 0, 8.301, 13.863, 5.713, .348, .817);
  p.block(m.brick, 0, 8.234, 13.237, 4.192, 2.802, 1.257);
  for (const side of sides) {
    p.block(m.brick, side * 8.275, 11.036, 13.24, 3.463, top - 11.036, 1.259);
    p.block(m.brick, side * 2.457, 11.036, 13.237, 1.618, top - 11.036, 1.257);
  }
  for (const x of [-4.91, 0, 4.91]) {
    p.arch(m.brick, x, 17.848, 13.237, 1.65, top, 1.257);
    p.rim(m.russet, x, 17.848, 13.923, 1.65, .369, .169);
    for (let j = -2; j <= 2; j++) p.block(m.bronze, x + j * .55, 11.036, 13.249, .046, 8.281, .096);
    for (let j = 1; j <= 6; j++) p.block(m.bronze, x, 11.037 + j * 1.126, 13.249, 3.324, .047, .086);
    p.block(m.ashlar, x, 10.79, 13.858, 3.857, .297, .565);
  }
  p.block(m.ashlar, 0, 21.97, 0, 21.44, .428, 28.221);
  p.extrusion(m.brick, [[-10.52, 0], [0, 3.743], [10.52, 0]], 0, 22.389, 0, 27.868);
  for (const side of sides) p.mesh(m.terra, new THREE.BoxGeometry(11.85, .387, 28.82).rotateZ(-side * .346),
    side * 5.464, 24.328, 0);
  for (let i = -4; i <= 4; i++) p.block(m.bark, 0, 21.22, i * 2.738, 17.889, .814, .413);
  // Narrow marble bands, squares and disks of the Diocletianic opus sectile.
  for (let i = -2; i <= 2; i++) for (let j = -6; j <= 6; j++) {
    const x = 1.51 * i, z = j * 1.51;
    p.floor((i + j) % 2 ? m.rose : m.grey, x, floor + .018, z, 1.449, 1.449, .73);
    if ((i + j) % 2) p.at(x, z, half / 2).floor(m.ivory, 0, floor + .025, 0, .874, .874, .76);
    else p.mesh(m.pale, new THREE.CircleGeometry(.568, 12).rotateX(-half), x, floor + .024, z);
  }
  p.steps(m.ivory, 0, -10.286, 8.201, .636, 1.477, floor);
  p.pier(m.pale, 0, floor, -11.407, 8.67, .636, 2.239, true);
  p.pier(m.rose, 0, floor + .636, -11.347, 2.144, 1.17, 1.117);
  p.block(m.pale, 0, floor + 1.79, -11.348, 2.422, .263, 1.41);
}

function rostra(p: Plot) {
  const { m } = p;
  p.pier(m.tuff, 0, 0, 0, 28.2, 2.935, 9.464, true);
  p.floor(m.ashlar, 0, 2.948, 0, 28.19, 9.453);
  p.at(0, -4.732, Math.PI).steps(m.ashlar, 0, 0, 13.41, 2.935, 6.847);
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 1.756;
    p.block(i % 5 ? m.pale : m.chalk, x, 0, 4.81, 1.743, 1.43 + 1.37 * p.rand(), .29);
    if (i < 7 || i > 10) p.block(m.ashlar, x, 2.612, 4.746, 1.751, .327, .687);
  }
  for (const side of sides) {
    p.pier(m.ivory, 12.498 * side, 2.935, .687, 1.968, .446, 1.978);
    p.profile(m.pale, 12.498 * side, 3.381, .687, [[.939, 0], [.914, .21], [.715, .291],
      [.58, .494], [.576, side > 0 ? .92 : 1.65], [0, side > 0 ? .92 : 1.65]], 14);
    p.solid(12.498 * side, 3.381, .687, 1.36, side > 0 ? .92 : 1.65, 1.36);
  }
  const umbilicus = p.at(16.43, -8.99);
  umbilicus.profile(m.russet, 0, 0, 0, [[2.36, 0], [2.33, 1.148], [1.87, 1.18], [1.86, 2.168],
    [1.391, 2.211], [1.39, 2.859], [0, 2.883]], 24);
  umbilicus.solid(0, 0, 0, 4.12, 2.86, 4.12);
}

function phocas(p: Plot) {
  const { m } = p;
  for (let i = 0; i < 11; i++) p.pier(i % 3 ? m.ashlar : m.chalk, 0, .153 * i, 0,
    12.634 - .813 * i, .153, 12.602 - .81 * i, true);
  p.pier(m.pale, 0, 1.683, 0, 3.235, 2.731, 3.252);
  p.block(m.ivory, 0, 4.414, 0, 3.578, .414, 3.571);
  p.inscription(['OPTIMO · CLEMENTISSIMOQVE', 'AC · PIISSIMO · PRINCIPI', 'DOMINO · NOSTRO',
    'FOCAE · IMPERATORI', 'PERPETVO · A · DEO · CORONATO'], 0, 3.279, 1.641, 2.793, .971);
  column(p, 0, 4.828, 0, 13.618, .72, m.ivory);
}

function forumSquare(p: Plot) {
  const { m } = p;
  p.floor(m.gravel, -28.49, .024, 72.52, 45.37, 106.67, .658);
  // Fractured flags give way to turf and the shallow outline of the Lacus Curtius.
  for (let i = 0; i < 24; i++) for (let j = 0; j < 40; j++) {
    const x = -47.58 + i * 1.673, z = 21.67 + j * 2.524;
    const gap = Math.sin(i * .42) + Math.sin(j * .39) + 1.1 * Math.sin(i * .54 + j * .44);
    if (gap + p.rand() < -.487) continue;
    const wear = .041 + p.rand() * (gap < .213 ? .886 : .224);
    const outline = new THREE.Shape([[-.826, -1.212], [.81 - wear, -1.236], [.81, wear - 1.236],
      [.82, 1.214], [-.81 + wear * .7, 1.229], [-.822, 1.219 - wear * 1.32]].map(([x, y]) => new THREE.Vector2(x, y)));
    p.mesh(i % 7 === 0 ? m.chalk : m.ashlar, new THREE.ShapeGeometry(outline).rotateX(-half),
      x, .038 + .018 * p.rand(), z, .709 + .378 * p.rand());
  }
  const pool = p.at(-27.7, 58.8, .114, 'Lacus Curtius');
  pool.floor(m.turf, 0, .067, 0, 11.78, 12.4);
  for (const side of sides) {
    ruin(pool, m.ashlar, 0, 6.2 * side, 12.12, .438, .64);
    ruin(pool.at(5.89 * side, 0, half), m.chalk, 0, 0, 11.577, .51, .573);
  }
  pool.profile(m.ivory, -2.63, 0, 1.35, [[1.22, 0], [1.17, .356], [1.39, .43], [1.39, .6], [.89, .6], [.89, 0]], 18);
  pool.solid(-2.63, 0, 1.35, 2.38, .6, 2.38);
  rostra(p.at(-33.51, 9.37, -.135, 'Rostri'));
  phocas(p.at(-34.36, 33.31, .143, 'Colonna di Foca'));
  for (let i = 0; i < 7; i++) {
    const base = p.at(-48.63 + i * 1.324, 36.717 + i * 11.647, .111, 'Basi onorarie');
    base.pier(m.chalk, 0, 0, 0, 5.66, .485, 5.642);
    base.pier(m.russet, 0, .485, 0, 4.625, 2.875, 4.623);
    if (i === 2 || i === 5) {
      base.block(m.pale, 0, 3.36, 0, 4.925, .466, 4.925);
      base.profile(i === 2 ? m.rose : m.grey, 0, 3.826, 0, [[1.211, 0], [1.211, .377], [.913, .529],
        [.873, .823], [.773, i === 2 ? 10.78 : 8.227], [0, i === 2 ? 10.78 : 8.227]], 18);
    } else {
      ruin(base, m.tuff, 0, 0, 4.55, 1.27, 4.54, 3.36);
      base.block(m.chalk, 0, .498, 2.32, 4.596, .591 + p.rand() * 1.54, .271);
    }
  }
}

function julia(p: Plot) {
  const { m } = p;
  for (let i = 0; i < 3; i++)
    p.pier(m.pale, 0, i * .152, 0, 101.95 - .974 * i, .152, 45.12 - 1.114 * i, true);
  p.floor(m.turf, 0, .476, 0, 76.73, 21.996, .98);
  for (const z of [-18.88, -11.86, 11.86, 18.88]) {
    for (let i = -8; i <= 8; i++) {
      const x = i * 5.765;
      if (p.rand() < .165) continue;
      const h = .289 + p.rand() * .35;
      p.pier(i % 4 ? m.chalk : m.ashlar, x, .456, z, 2.145, h, 2.044);
      if (p.rand() < .419)
        ruin(p, p.rand() < .48 ? m.brick : m.rubble, x, z, 1.872, .761 + p.rand() * (z < 0 ? 2.47 : 1.68), 1.747, .456 + h);
    }
  }
  const west = p.at(46.099, 0, half);
  for (let i = -1; i <= 1; i++) {
    west.pier(m.brick, i * 6.63, .456, 0, 2.263, 7.897, 1.85);
    if (i > -1) west.arch(m.russet, (i - .5) * 6.63, 4.766, 0, 2.184, 8.356, 1.85);
  }
  ruin(west, m.tuff, 0, 0, 15.389, .887, 1.847, 8.349);
  for (let i = 0; i < 8; i++) ruin(p, m.brick, (i - 3.5) * 12.2, -21.04, 8.26, 1.11 + p.rand() * 2.384, 1.153, .456);
}

function aemilia(p: Plot) {
  const { m } = p;
  p.floor(m.gravel, 0, .024, 0, 86.61, 46.608, .907);
  p.floor(m.turf, 0, .036, -4.735, 75.23, 18.91, .92);
  for (let i = -7; i <= 7; i++) {
    const x = i * 5.751;
    for (const z of [-14.77, 5.539, 20.932]) {
      const h = .218 + p.rand() * .490;
      p.pier(m.chalk, x, 0, z, 1.856, h, 1.874);
      if (p.rand() < .66) {
        const rise = .16 + p.rand() * 1.98;
        p.profile(z < 7 ? m.rose : m.pale, x, h, z, [[.86, 0], [.764, .24], [.513, .315], [.498, rise + .23], [0, rise + .23]], 11);
        p.solid(x, h, z, 1.131, rise + .23, 1.131);
      }
    }
    if (Math.abs(i) !== 3) {
      const taberna = p.at(x, 12.82, half);
      ruin(taberna, i % 3 ? m.tuff : m.brick, 0, 0, 9.244, 1.28 + p.rand() * 2.093, .97);
      if (i < 7) ruin(p, m.rubble, x + 2.886, 8.56, 5.795, 1.357 + p.rand() * 2.431, .899);
    }
    if (i % 2 === 0) ruin(p, m.brick, x, -19.472, 8.72, 1.791 + p.rand() * 2.6, 1.267);
  }
}

function caesar(p: Plot) {
  const { m } = p;
  p.pier(m.rubble, 0, 0, -3.12, 23.88, 3.24, 15.438);
  for (const side of sides) {
    ruin(p, m.tuff, 8.37 * side, 7.449, 7.43, 3.61, 6.049);
    ruin(p, m.ashlar, 8.19 * side, -.696, 4.598, 1.216, 8.336, 3.24);
    for (const z of [6.669, 11.961]) p.pier(m.bronze, 4.85 * side, 0, z, .149, 3.936, .163);
  }
  p.profile(m.rubble, 0, 0, 7.56, [[2.41, 0], [2.363, .705], [2.069, .912], [0, .917]], 17);
  p.solid(0, 0, 7.56, 4.428, .916, 4.438);
  p.mesh(m.bronze, new THREE.BoxGeometry(11.356, .212, 8.73).rotateX(.039), 0, 3.918, 9.284);
}

export async function civicForum(p: Plot, pause?: () => Promise<void>) {
  curia(p.at(43.89, 38.43, -half - .327, 'Curia Iulia'));
  forumSquare(p);
  await pause?.();
  julia(p.at(-83.18, 57.64, half + .104, 'Basilica Giulia'));
  aemilia(p.at(33.196, 111.83, -half, 'Basilica Emilia'));
  caesar(p.at(-21.281, 144.66, Math.PI + .123, 'Tempio del Divo Giulio'));
}
