import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { half, type Site } from './imperial-stone';

// Muñoz's granite bath within the larger marble basin on the Velia cut.
// https://www.turismoroma.it/en/places/fontana-dei-fori-imperiali
function nicchione(p: Site) {
  const { m } = p;
  p.arch(m.tuff, 0, 3.17, -2.699, 3.61, 7.039, 5.398, 16);
  p.rim(m.stone, 0, 3.17, .132, 3.61, .486, .353, 16);
  for (let i = -5; i <= 5; i++) {
    const a = Math.PI * i / 11;
    const f = p.at(3.85 * Math.sin(a), -.24 - 3.85 * Math.cos(a), -a);
    f.pier(m.ash, 0, -.107, 0, 1.159, 6.916, .518);
    f.block(m.stone, 0, 3.094, .228, 1.077, .181, .258);
  }
  for (const s of sides) p.block(m.stone, s * 3.847, 0, .087, .481, 3.231, .319);
  const basin = p.at(0, -1.749);
  for (const [r, y, size] of [[2.777, 0, .491], [1.786, .998, .617]]) {
    const lip = new THREE.LatheGeometry([[.689, 0], [.876, .2], [.94, .69], [1, .846], [1, 1],
      [.901, 1], [.839, .347], [0, .347]].map(([u, v]) => new THREE.Vector2(r * u, size * v)), 24);
    basin.mesh(y ? m.granite : m.pale, lip.scale(1, 1, .566), 0, y, 0);
    basin.mesh(m.iron, new THREE.CircleGeometry(.899 * r, 24).rotateX(-half).scale(1, 1, .566), 0, y + size * .873, 0);
    basin.solid(0, y, 0, 1.788 * r, size, .986 * r);
  }
  basin.profile(m.white, 0, .335, 0, [[.787, 0], [.493, .311], [.798, .674]], 12);
  for (const sign of sides) {
    const f = basin.at(sign * 1.563, 0);
    f.mesh(m.stone, new THREE.IcosahedronGeometry(1, 1).scale(.286, .388, .213), 0, 1.424, .052);
    f.mesh(m.ash, new THREE.IcosahedronGeometry(.094, 0), sign * .265, 1.316, .14);
  }
}

function terrace(p: Site) {
  const { m } = p;
  p.pier(m.rubble, -11.25, 7.24, -5.193, 45.5, .924, .359);
  p.block(m.pale, -11.25, 8.164, -5.193, 45.56, .149, .469);
  p.pier(m.tuff, 49.784, 0, -9.31, 76.418, 7.14, 7.826);
  p.block(m.moss, 49.784, 7.121, -9.31, 76.445, .114, 7.821);
  p.pier(m.tuff, 49.784, 7.14, -10.482, 76.418, .732, 5.175);
  p.block(m.moss, 49.784, 7.843, -10.482, 76.418, .147, 5.191);
  for (let i = 0; i < 15; i++) {
    const f = p.at(-29 + i * 8.091, -4.642, 0, 7.24);
    f.profile(m.red, 0, 0, 0, [[.296, 0], [.421, .567], [.492, .592], [.492, .708], [0, .708]], 8);
    f.solid(0, 0, 0, .838, .717, .838);
    f.profile(m.oak, 0, .701, 0, [[.094, 0], [.076, 1.47]], 6);
    for (const s of sides) f.mesh(i % 3 ? m.leaf : m.moss, new THREE.IcosahedronGeometry(1, 0)
      .scale(.718, .773 + p.random() * .519, .827), .304 * s, 2.041 + .273 * p.random(), 0);
  }
  for (let i = 0; i < 6; i++) {
    const bench = p.at(-23.437 + i * 20.236, -3.767, 0, 7.24);
    for (const sign of sides) bench.block(m.iron, .733 * sign, 0, 0, .149, .478, .564);
    bench.block(m.oak, 0, .413, 0, 2.163, .096, .644);
    for (const y of [.584, .831]) bench.block(m.oak, 0, y, -.311, 2.163, .193, .078);
    bench.solid(0, 0, 0, 2.163, .93, .669);
  }
  for (let i = 0; i < 24; i++) {
    const x = 13.28 + i * 3.153, h = .763 + p.random() * 2.265;
    p.mesh(i % 3 ? m.leaf : m.moss, new THREE.IcosahedronGeometry(1, 1).scale(2.54, h, 2.129),
      x, 7.819, -10.573 + p.random());
  }
}

export function velia(forum: Site) {
  // The 1937 walk above the Nicchione runs parallel to Via dei Fori,
  // not to the older grid of the forums. Both ends are accessible.
  const p = forum.on(60.85, 566.56, -1.37, 'Belvedere Antonio Cederna');
  const { m } = p;
  nicchione(p);
  for (const [x, width] of [[-18.805, 30.39], [46.805, 86.39]]) {
    p.pier(m.tuff, x, -.099, -2.699, width, 7.138, 5.398);
    p.block(m.rubble, x, 0, .083, width, .686, .321);
    p.block(m.ash, x, .666, .172, width, .178, .324);
  }
  p.pier(m.pale, 28, 7.039, -2.699, 124, .201, 5.398, true);
  p.pier(m.rubble, 28, 7.24, -.204, 124, .981, .492);
  p.block(m.pale, 28, 8.221, -.204, 124, .178, .671);
  p.block(m.stone, 28, 6.751, .12, 124, .369, .467);
  for (const side of sides) {
    const start = side < 0 ? -34 : 90;
    for (let i = 0; i < 46; i++) {
      const h = 7.24 * (1 - i / 46);
      p.pier(i % 4 ? m.rubble : m.stone, start + side * (i + .5) * .414, -.047, -2.699,
        .414, h + .047, 5.398, true);
    }
  }
  terrace(p);
  p.finish();
}
