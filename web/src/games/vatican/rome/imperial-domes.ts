import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import { sides } from '../piazza-stone';
import { half, type Site, turn } from './imperial-stone';

function portal(p: Site) {
  const { m } = p;
  p.block(m.stone, 0, 0, .085, 4.619, 7.343, .352);
  p.block(m.shadow, 0, .08, .287, 3.993, 6.882, .148);
  for (const s of sides) {
    p.block(m.oak, s * .897, .216, .365, 1.762, 6.447, .081);
    for (let j = 0; j < 3; j++) {
      p.block(m.shadow, s * .89, .424 + j * 2.137, .43, 1.403, 1.812, .084);
      p.block(m.oak, s * .89, .553 + j * 2.137, .478, 1.123, 1.526, .077);
    }
    p.block(m.white, s * 2.372, 0, .174, .455, 7.526, .619);
  }
  p.block(m.pale, 0, 7.213, .364, 5.735, .409, .829);
  p.cut(m.white, [[-2.79, 0], [0, 1.674], [2.79, 0]], 0, 7.605, .314, .751);
  p.cut(m.stone, [[-2.09, 0], [0, 1.187], [2.09, 0]], 0, 7.724, .706, .078);
  p.mesh(m.white, new THREE.IcosahedronGeometry(1, 1).scale(.476, .695, .303), 0, 8.24, .826);
  p.solid(0, 0, .25, 5.14, 7.53, .5);
}

function drum(p: Site, r: number, older: boolean) {
  const { m } = p, h = older ? 10.64 : 9.7, d = r * Math.cos(turn / 16);
  const body = p.at(0, 0, turn / 16);
  body.profile(older ? m.brick : m.shell, 0, 0, 0, [[r, 0], [r, h]], 8);
  body.profile(m.white, 0, 0, 0, [[r + .21, 0], [r + .21, .495], [r, .661]], 8);
  body.profile(m.pale, 0, 0, 0, [[r, h - .974], [r + .475, h - .66],
    [r + .58, h - .355], [r + .659, h], [r * .86, h]], 8);
  for (let i = 0; i < 8; i++) {
    const face = p.at(0, 0, turn * i / 8), y = h - 3.817;
    face.block(m.white, 0, 1.456, d + .048, 3.664, y - 1.46, .318);
    face.block(m.dark, 0, 1.936, d + .268, 2.734, y - 1.91, .103);
    face.mesh(m.dark, new THREE.CircleGeometry(1.36, 12), 0, y, d + .213);
    face.rim(m.white, 0, y, d + .267, 1.342, .441, .537);
    face.block(m.white, 0, 1.57, d + .37, .094, y - .273, .08);
    for (const a of [y, 3.46]) face.block(m.stone, 0, a, d + .364, 2.791, .137, .077);
    if (older && i % 2 === 0)
      face.cut(m.white, [[-2.64, 0], [0, 1.089], [2.64, 0]], 0, y + 1.866, d + .33, .618);
    else face.rim(m.pale, 0, y + .162, d + .356, 2.063, .284, .529);
    for (const sign of sides) {
      const x = sign * (d * .411 - .592);
      face.block(m.pale, x, .241, d + .087, .951, h - 1.334, .521);
      face.block(m.white, x, h - 1.911, d + .186, 1.115, .724, .787);
      face.block(m.white, x, .246, d + .164, 1.147, .735, .761);
    }
    if (!older) {
      face.block(m.white, 0, .986, d + 1.468, 9.543, .276, .46);
      for (let k = -4; k <= 4; k++)
        face.block(m.pale, k, 0, d + 1.466, .211, 1, .248);
      const figure = p.at(0, 0, turn * (i + .5) / 8);
      figure.block(m.white, 0, 0, r + 1.286, 1.323, 1.411, 1.329);
      figure.profile(m.white, 0, 1.405, r + 1.286, [[.558, 0], [.42, .769], [.28, 1.259],
        [.442, 1.839], [.16, 2.093]], 8);
      figure.mesh(m.white, new THREE.IcosahedronGeometry(.289, 0), -.08, 3.627, r + 1.312);
    }
  }
  return h;
}

function cupola(p: Site, r: number, older: boolean) {
  const { m } = p, h = older ? 11.53 : 10.76;
  const curve = (angle: number): Vec2 => [r * Math.cos(angle), h * Math.sin(angle)];
  const section = Array.from({ length: 10 }, (_, i) => curve(1.367 * i / 9));
  p.profile(older ? m.lead : m.slate, 0, 0, 0, section, 40);
  for (let i = 0; i < 8; i++) {
    const face = p.at(0, 0, turn * i / 8), rib = face.at(0, 0, turn / 16);
    const spline = new THREE.CatmullRomCurve3(section.map(([z, y]) => new THREE.Vector3(0, y, z)));
    rib.mesh(older ? m.stone : m.pale, new THREE.TubeGeometry(spline, 9, .233, 6), 0, 0, 0);
    for (const a of older ? [.288, .913] : [.314]) {
      const [z, y] = curve(a), radius = a < .4 ? 1.066 : .577;
      face.mesh(m.white, new THREE.CylinderGeometry(radius + .331, radius + .33, .539, 16)
        .rotateX(half - a), 0, y, z);
      face.mesh(m.shadow, new THREE.CircleGeometry(radius, 16).rotateX(-a), 0, y + .303 * Math.sin(a),
        z + .303 * Math.cos(a));
      if (!older) face.rim(m.pale, 0, y + .24, z, 1.54, .307, .69);
    }
  }
  const lantern = p.at(0, 0, 0, h - .551), rise = older ? 4.553 : 3.261;
  lantern.profile(m.white, 0, 0, 0, [[2.99, 0], [3.093, .45], [2.271, .773], [0, .773]], 16);
  for (let i = 0; i < 8; i++) {
    const bay = lantern.at(0, 0, turn * i / 8);
    bay.profile(m.pale, 0, .55, 1.857, [[.441, 0], [.262, .539], [.239, rise - .3], [.47, rise]], 7);
    if (older) bay.mesh(m.white, new THREE.BoxGeometry(.294, rise * .87, .381).rotateX(-.276),
      0, rise / 2 + .385, 2.26);
  }
  if (!older) lantern.profile(m.shadow, 0, .64, 0, [[1.53, 0], [1.53, rise]], 12);
  lantern.profile(m.white, 0, rise + .494, 0, [[2.567, 0], [2.639, .447], [2.1, .573],
    [1.508, 1.204], [.67, 1.778], [.445, 2.246], [0, 2.394]], 16);
  lantern.block(m.iron, 0, rise + 2.736, 0, .147, 2.514, .142);
  lantern.block(m.iron, 0, rise + 4.313, 0, 1.648, .147, .142);
}

function loreto(p: Site) {
  const { m } = p;
  p.pier(m.brick, 0, -.16, 0, 19.78, 15.146, 19.914);
  p.pier(m.shell, 1.912, -.26, -14.24, 10.033, 11.238, 8.78);
  p.block(m.red, 1.912, 10.978, -14.24, 10.281, .486, 9.454);
  for (let i = 0; i < 4; i++) {
    const front = p.at(0, 0, -i * half).at(0, 9.913);
    if (i !== 2) portal(front);
    for (const s of sides) for (const u of [3.52, 4.602, 8.033, 9.183]) {
      front.block(m.pale, u * s, .16, 0, .873, 13.792, .554);
      for (const y of [0, 12.852]) front.block(m.white, u * s, y, .134, 1.03, 1.053, .704);
    }
    front.mesh(m.stone, new THREE.CircleGeometry(1.307, 18), 0, 11.352, .087);
    front.mesh(m.white, new THREE.RingGeometry(1.143, 1.424, 20), 0, 11.352, .126);
  }
  for (const [y, w, h] of [[0, 20.343, .652], [13.88, 20.279, .573], [14.561, 20.778, .62]])
    p.block(m.pale, 0, y, 0, w, h, w);
  const tower = p.at(1.57, -13.041);
  tower.block(m.brick, 0, 11.35, 0, 4.813, 9.72, 4.813);
  for (let i = 0; i < 4; i++) {
    const f = tower.at(0, 0, half * i);
    f.block(m.shadow, 0, 15.697, 2.441, 2.174, 3.151, .226);
    f.rim(m.white, 0, 18.828, 2.52, 1.067, .42, .624);
  }
  tower.profile(m.pale, 0, 21, 0, [[3.47, 0], [3.54, .5], [2.05, .7], [1.858, 4.21],
    [2.236, 4.52], [1.76, 5.093], [0, 6.39]], 12);
  const h = drum(p.at(0, 0, 0, 15.182), 10.617, true);
  cupola(p.at(0, 0, 0, 15.182 + h), 9.735, true);
  p.finish();
}

function nome(forum: Site) {
  const p = forum.on(36.8, -12.8, 0, 'Santissimo Nome di Maria');
  const { m } = p, top = p.roof();
  // The existing curved block forms the body of Dérizet's church. Dress
  // its four public facets and seat the balustrade on the existing roof.
  const edge = [[23.945, -20.476], [21.653, -9.108], [27.154, -1.709], [40.417, 1.297], [49.037, -3.017]];
  for (let i = 1; i < edge.length; i++) {
    const [x, z] = edge[i - 1], [u, v] = edge[i], w = Math.hypot(u - x, v - z);
    const f = forum.on((x + u) / 2, (z + v) / 2, Math.atan2(z - v, u - x), p.name);
    f.block(m.shell, 0, -.18, .248, w - .18, top + .18, .282);
    f.solid(0, -.18, .213, w - 2.27, top + .18, .281);
    if (i === 3) portal(f.at(0, .432));
    else f.block(m.stone, 0, 2.366, .461, 3.055, 6.419, .239);
    for (const s of sides) for (const dx of [.813, 1.787]) {
      const x = s * (w / 2 - dx);
      f.profile(m.white, x, .032, .654, [[.495, 0], [.514, .842], [.371, 1.16],
        [.331, top - 2.571], [.589, top - 1.483]], 9);
      f.block(m.pale, x, top - 1.527, .68, 1.187, .419, 1.175);
    }
    f.block(m.pale, 0, 11.007, .48, 4.399, 6.029, .266);
    f.block(m.shadow, 0, 11.407, .616, 3.582, 5.397, .174);
    f.block(m.white, 0, 11.419, .717, .151, 5.331, .107);
    f.rim(m.white, 0, 16.855, .591, 1.899, .428, .623);
    f.block(m.pale, 0, top - 1.159, .71, w - .063, 1.216, 1.098);
  }
  const q = p.at(0, 0, .243, top + .056);
  q.profile(m.pale, 0, 0, 0, [[13.47, 0], [13.58, .338], [0, .338]], 24);
  const h = drum(q, 11.866, false);
  cupola(q.at(0, 0, 0, h), 10.951, false);
  p.finish();
}

export async function churches(forum: Site, pause?: () => Promise<void>) {
  loreto(forum.on(-23.58, -44.32, -.213, 'Santa Maria di Loreto'));
  await pause?.();
  nome(forum);
}
