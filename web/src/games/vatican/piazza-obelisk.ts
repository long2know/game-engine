import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { obeliskZ, plaque, point, sides, stem, up, type Yard } from './piazza-stone';

function candelabrum({ b, s, m }: Yard, x: number, z: number) {
  const base: Vec3 = [x, 0, z];
  const opal = s.finish('glass', '#dbba7d');
  b.box(m.limestone, [x, .236, z], [.973, .472, .973]);
  b.box(m.pale, [x, .502, z], [1.026, .139, 1.026]);
  s.solid(`Candelabrum ${x}/${z}`, [x, 2.16, z], [1.026, 4.32, 1.026]);
  b.turned(m.iron, base, up, [[.394, .531], [.408, .675], [.26, .798], [.209, 1.27],
    [.254, 1.355], [.124, 1.49], [.073, 3.108], [.237, 3.295], [.095, 3.413], [.063, 4.105]], 10);
  for (const y of [.726, 1.367, 3.29])
    b.turned(m.bronze, base, up, [[.265, y], [.265, y + .046], [.211, y + .106]], 10);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI / 3, h = i === 6 ? 4.077 : 3.521;
    const p = point(base, a), r = i === 6 ? 0 : .776;
    if (i < 6) {
      stem(b, m.iron, p(0, 3.096), p(0, 3.192, r * .816), .092, .044);
      stem(b, m.iron, p(0, 3.16, r * .783), p(0, h + .062, r), .052, .063);
    }
    const centre = p(0, h, r);
    b.turned(m.bronze, centre, up, [[.048, -.032], [.13, .063], [.14, .109]], 6);
    b.turned(opal, centre, up, [[.092, .106], [.172, .248], [.166, .381], [.084, .504]], 6);
    b.turned(m.iron, centre, up, [[.113, .468], [.113, .527], [.044, .579], [0, .686]], 6);
  }
}

function lion({ b, m }: Yard, yaw: number) {
  const p = point([0, 4.007, obeliskZ], yaw);
  const boss = (u: number, y: number, d: number, w: number, height: number, depth: number, detail = 0) =>
    b.add(m.bronze, new THREE.IcosahedronGeometry(1, detail).scale(w, height, depth).rotateY(yaw), p(u, y, d));
  for (const side of sides) {
    b.add(m.bronze, new THREE.IcosahedronGeometry(1, 1).scale(.602, .259, .287).rotateY(yaw - side * .726),
      p(side * .391, .231, .869));
    boss(.198 * side, .105, 1.498, .124, .102, .201);
    boss(.189 * side, .637, 1.406, .088, .12, .103);
  }
  boss(0, .423, 1.343, .372, .42, .331, 1);
  boss(0, .426, 1.589, .237, .287, .218, 1);
  boss(0, .367, 1.784, .153, .112, .101);
  for (const side of sides) b.add(m.gold, new THREE.OctahedronGeometry(.03), p(side * .1, .508, 1.773));
}

function lettering() {
  return plaque('Obelisk / Fontana pedestal', 512, 384, c => {
    c.textAlign = 'center';
    c.font = 'bold 41px Georgia, serif';
    const lines = ['CHRISTVS VINCIT', 'CHRISTVS REGNAT', 'CHRISTVS IMPERAT', 'CHRISTVS AB OMNI MALO', 'PLEBEM SVAM DEFENDAT'];
    for (const [i, text] of lines.entries()) {
      c.fillStyle = '#edd5aa';
      c.fillText(text, 257, 97 + i * 55, 451);
      c.fillStyle = '#634937';
      c.fillText(text, 256, 95 + i * 55, 451);
    }
  });
}

export function obelisk(w: Yard) {
  const { s, b, m } = w;
  const z = obeliskZ;
  for (const [r, low, high, mat] of [
    [2.562, 0, .178, m.grey], [2.328, .178, .372, m.sand], [2.103, .372, .578, m.limestone],
    [1.913, .578, .821, m.pale], [1.823, .821, .96, m.sand], [1.785, .96, 1.099, m.pale],
    [1.619, 1.099, 3.461, m.limestone], [1.69, 3.461, 3.575, m.pale],
    [1.781, 3.575, 3.69, m.sand], [1.948, 3.69, 3.853, m.pale], [1.837, 3.853, 4.012, m.grey],
    [1.066, 4.487, 4.617, m.rose],
  ] as const) b.box(mat, [0, (low + high) * .5, z], [2 * r, high - low, 2 * r]);
  s.solid('Obelisk / base', [0, 1.986, z], [5.124, 3.972, 5.124]);
  const letters = lettering();
  for (let i = 0; i < 4; i++) {
    const yaw = Math.PI * i / 2;
    const p = point([0, 2.283, z], yaw);
    b.box(m.sand, p(0, 0, 1.635), [2.786, 2.086, .075], 0, yaw);
    b.box(m.pale, p(0, 0, 1.667), [2.658, 1.961, .051], 0, yaw);
    b.plane(letters, p(0, 0, 1.702), [2.592, 1.888], yaw);
    lion(w, yaw + Math.PI / 4);
  }
  const taper = (low: number, high: number, top: number, foot: number) => {
    const g = new THREE.CylinderGeometry(top * Math.SQRT2, foot * Math.SQRT2, high - low, 4, 1, true,
      Math.PI / 4).toNonIndexed();
    g.computeVertexNormals();
    b.add(m.rose, g, [0, (low + high) * .5, z]);
  };
  taper(4.612, 17.71, .572, 1.031);
  taper(17.71, 18.71, .132, .572);
  b.turned(m.bronze, [0, 18.666, z], up,
    [[.31, 0], [.352, .122], [.241, .271], [.154, .583], [.211, .625], [.122, .71]], 12);
  b.add(m.gold, new THREE.IcosahedronGeometry(.292, 1), [0, 19.496, z]);
  b.box(m.bronze, [0, 20.343, z], [.137, 1.66, .135]);
  b.box(m.bronze, [0, 20.66, z], [1.147, .135, .135]);
  for (const side of sides) {
    b.add(m.gold, new THREE.OctahedronGeometry(.121), [side * .573, 20.66, z]);
    for (const sign of sides) candelabrum(w, side * 5.122, z + sign * 5.122);
  }
  b.add(m.gold, new THREE.OctahedronGeometry(.132), [0, 21.173, z]);
}
