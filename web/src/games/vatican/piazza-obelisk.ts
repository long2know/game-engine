import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { plaque, point, sides, stem, up, type Yard } from './piazza-stone';
import { centre, squareScale } from './route';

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
  const p = point([0, 7.37, centre], yaw);
  const boss = (u: number, y: number, d: number, w: number, height: number, depth: number, detail = 0) =>
    b.add(m.bronze, new THREE.IcosahedronGeometry(1, detail).scale(w, height, depth).rotateY(yaw), p(u, y, d));
  for (const side of sides) {
    b.add(m.bronze, new THREE.IcosahedronGeometry(1, 1).scale(.602, .259, .287).rotateY(yaw - side * .726),
      p(side * .391, .231, 1.57));
    boss(.198 * side, .105, 2.242, .124, .102, .241);
    boss(.189 * side, .637, 2.02, .088, .12, .103);
    boss(.17 * side, .361, 1.92, .236, .273, .332);
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 6;
      boss(.337 * side * Math.sin(a), .46 + .368 * Math.cos(a), 2.01, .111, .145, .144);
    }
  }
  boss(0, .423, 1.982, .372, .42, .331, 1);
  boss(0, .426, 2.229, .237, .287, .218, 1);
  boss(0, .367, 2.424, .153, .112, .101);
  for (const side of sides) b.add(m.gold, new THREE.OctahedronGeometry(.03), p(side * .1, .508, 2.413));
}

// East (towards Rome), north, west and south.
const inscriptions = [
  ['ECCE CRVX DOMINI', 'FVGITE', 'PARTES ADVERSAE', 'VICIT LEO', 'DE TRIBV IVDA'],
  ['SIXTVS V PONT MAX', 'CRVCI INVICTAE', 'OBELISCVM VATICANVM', 'AB IMPVRA SVPERSTITIONE',
    'EXPIATVM IVSTIVS', 'ET FELICIVS CONSECRAVIT', 'ANNO MDLXXXVI PONT II'],
  ['CHRISTVS VINCIT', 'CHRISTVS REGNAT', 'CHRISTVS IMPERAT', 'CHRISTVS AB OMNI MALO', 'PLEBEM SVAM', 'DEFENDAT'],
  ['SIXTVS V PONT MAX', 'OBELISCVM VATICANVM', 'DIS GENTIVM', 'IMPIO CVLTV DICATVM',
    'AD APOSTOLORVM LIMINA', 'OPEROSO LABORE TRANSTVLIT', 'ANNO MDLXXXVI PONT II'],
];

function lettering(lines: string[]) {
  return plaque('Obelisk / Fontana pedestal', 768, 540, c => {
    c.textAlign = 'center';
    c.font = '46px Georgia, serif';
    for (const [i, text] of lines.entries()) {
      const y = 284 + (i - (lines.length - 1) / 2) * 69;
      c.fillStyle = '#fff0d9';
      c.fillText(text, 386, y + 3, 738);
      c.fillStyle = '#49392e';
      c.fillText(text, 384, y, 738);
    }
  });
}

export function obelisk(w: Yard, emblem: THREE.Texture) {
  const { s, b, m } = w;
  const z = centre;
  const granite = s.finish('granite', '#bb9279');
  const eagle = new THREE.MeshStandardMaterial({
    name: 'Chigi eagle and festoons', map: emblem, alphaTest: .52, roughness: .52, metalness: .18,
  });
  eagle.userData.noShadow = true;
  for (const [r, low, high, mat] of [
    [3.29, 0, .32, m.grey], [3.02, .32, .56, m.sand], [2.78, .56, .74, m.limestone],
    [2.21, .74, 1.16, m.grey], [2.04, 1.16, 1.33, granite], [2.15, 1.33, 1.51, granite],
    [1.72, 1.51, 4.66, granite], [1.79, 4.66, 4.79, granite], [1.92, 4.79, 4.98, granite],
    [2.04, 4.98, 5.19, granite], [1.84, 5.19, 5.38, m.grey], [1.68, 5.38, 7.17, granite],
    [1.794, 7.17, 7.39, granite], [1.46, 7.39, 8.25, m.bronze],
  ] as const) b.box(mat, [0, (low + high) * .5, z], [2 * r, high - low, 2 * r]);
  s.solid('Obelisk / base', [0, .37, z], [6.58, .74, 6.58]);
  s.solid('Obelisk / pedestal', [0, 4.12, z], [4.42, 8.24, 4.42]);
  for (const [i, lines] of inscriptions.entries()) {
    const yaw = Math.PI * i / 2;
    const p = point([0, 0, z], yaw);
    b.plane(lettering(lines), p(0, 3.08, 1.729), [2.844, 2.35], yaw);
    if (i % 2 === 0) b.plane(eagle, p(0, 9.01, 1.446), [2.867, 1.718], yaw);
    lion(w, yaw + Math.PI / 4);
  }
  const taper = (low: number, high: number, top: number, foot: number) => {
    const g = new THREE.CylinderGeometry(top * Math.SQRT2, foot * Math.SQRT2, high - low, 4, 1, true,
      Math.PI / 4).toNonIndexed();
    g.computeVertexNormals();
    b.add(granite, g, [0, (low + high) * .5, z]);
  };
  taper(8.25, 32.21, .903, 1.425);
  taper(32.21, 33.61, .163, .903);
  const patina = s.finish('bronze', '#57796a');
  b.turned(patina, [0, 33.51, z], up,
    [[.24, 0], [.37, .14], [.193, .28], [.162, .57], [.473, .89], [.444, 1.17],
      [.211, 2.03], [.059, 2.13], [.115, 2.23], [.054, 2.42]], 16);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4;
    b.add(patina, new THREE.OctahedronGeometry(1).scale(.094, .482, .132).rotateZ(a), [0, 35.986, z]);
  }
  b.box(patina, [0, 37.381, z], [.139, 2.517, .141]);
  b.box(patina, [0, 37.741, z], [1.761, .144, .141]);
  for (let i = 0; i < 80; i++) {
    if (i % 10 === 0) continue;
    const a = i * Math.PI / 40;
    const at: Vec3 = [17.3 * Math.cos(a), 0, z + 17.3 * Math.sin(a)];
    b.turned(i % 4 === 0 ? m.grey : m.sand, at, up, [[.35, 0], [.35, .65], [.31, .83],
      [.233, .936], [.138, .989], [0, 1.005]], 12);
    s.solid(`Cippo ${i}`, [at[0], .5, at[2]], [.67, 1, .67]);
  }
  for (const side of sides) for (const sign of sides)
    candelabrum(w, side * 5.122 * squareScale, z + sign * 5.122 * squareScale);
}
