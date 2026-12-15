import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { arms, plaque, point, relief, saint, sides, up, type Yard } from './piazza-stone';

const { focus, z, radii, edge, start, end, bays } = arms;
const step = (end - start) / bays;

function soffit() {
  const stone = plaque('Colonnade / coffered soffit', 256, 256, c => {
    for (const [inset, colour] of [[0, '#d9c6a3'], [8, '#907660'], [13, '#b8a387'],
      [25, '#eddbb4'], [31, '#836e5a'], [35, '#b39b7d'], [45, '#c6af8e']] as const) {
      c.fillStyle = colour;
      c.fillRect(inset, inset, 256 - 2 * inset, 256 - 2 * inset);
    }
    c.translate(128, 128);
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.beginPath();
      c.ellipse(0, -18, 7, 18, 0, 0, 2 * Math.PI);
      c.fillStyle = '#dfceae';
      c.fill();
      c.strokeStyle = '#80694f';
      c.stroke();
    }
  });
  stone.map!.wrapS = stone.map!.wrapT = THREE.RepeatWrapping;
  return stone;
}

function wing({ b, m, s }: Yard, side: number) {
  const dx = 4.343, dz = 23.07, length = Math.hypot(dx, dz);
  const yaw = -side * (Math.PI / 2 + Math.atan2(dx, dz));
  const p = point([side * (29.52 - dx / 2), 0, dz / 2 + .252], yaw);
  b.box(m.limestone, p(0, 3.476, -.636), [length, 6.952, 1.36], 0, yaw, [12, 3.5]);
  s.solid(`Gallery ${side}`, p(0, 3.45, -.415), [length, 6.9, 1.877], yaw);
  for (const [y, h, d, stone] of [
    [.234, .468, .427, m.grey], [.546, .162, .448, m.pale],
    [5.44, .182, .312, m.white], [6.803, .37, .625, m.pale],
    [7.425, 1.052, .454, m.limestone], [8.034, .22, .781, m.white],
  ] as const) b.box(stone, p(0, y, d - .817), [length + .146, h, 1.634], 0, yaw, [9, 1]);
  for (let j = -3; j <= 3; j++) {
    const u = j * 3.676;
    b.box(m.pale, p(u, 3.341, .218), [.715, 6.61, .443], 0, yaw);
    for (const y of [.878, 6.336]) b.box(m.white, p(u, y, .267), [1.025, .459, .571], 0, yaw);
    if (j === 3) break;
    const mid = u + 1.838;
    b.box(m.recess, p(mid, 2.105, .081), [2.073, 3.045, .167], 0, yaw);
    const crown: Vec2[] = Array.from({ length: 13 }, (_, i) =>
      [1.036 * Math.cos(Math.PI * i / 12), 1.014 * Math.sin(Math.PI * i / 12)]);
    relief(b, m.recess, p(mid, 3.609, .044), crown, .124, yaw);
    relief(b, m.white, p(mid, 3.609, .095),
      crown.concat(crown.slice().reverse().map(([x, y]) => [x * 1.222, y * 1.222])), .185, yaw);
    for (let k = -2; k <= 2; k++) b.box(m.iron, p(mid + k * .367, 2.117, .202), [.057, 3.082, .057], 0, yaw);
    b.box(m.bronze, p(mid, 2.29, .19), [2.028, .112, .122], 0, yaw);
    for (const sign of sides)
      b.box(m.pale, p(mid + sign * 1.147, 2.089, .154), [.226, 3.035, .219], 0, yaw);
    b.box(m.white, p(mid, 3.608, .177), [2.687, .191, .305], 0, yaw);
  }
}

function portico(w: Yard, at: Vec3, yaw: number) {
  const { b, m } = w;
  const p = point(at, yaw);
  b.box(m.pale, p(0, 7.494), [10.674, 1.441, 1.721], 0, yaw);
  b.box(m.white, p(0, 6.987, .543), [10.845, .237, 1.014], 0, yaw);
  b.box(m.white, p(0, 8.147, .543), [11.056, .246, 1.135], 0, yaw);
  relief(b, m.sand, p(0, 8.19, .315), [[-5.362, 0], [0, 1.768], [5.362, 0]], .56, yaw);
  for (const side of sides) {
    b.add(m.white, new THREE.BoxGeometry(5.899, .263, 1.247).rotateZ(-side * .318).rotateY(yaw),
      p(side * 2.696, 9.105, .592));
    b.add(m.pale, new THREE.TorusGeometry(.311, .114, 5, 12).rotateY(yaw), p(side * .969, 8.723, 1.021));
  }
  b.add(m.white, new THREE.IcosahedronGeometry(1, 1).scale(.648, .825, .267).rotateY(yaw), p(0, 8.969, 1.013));
  b.box(m.gold, p(0, 8.921, 1.274), [.511, .091, .087], 0, yaw);
  b.box(m.gold, p(0, 8.813, 1.277), [.09, .688, .087], 0, yaw);
}

function colonnade(w: Yard, side: number, ceiling: THREE.Material) {
  const { b, m, s } = w;
  const p = (r: number, a: number, y: number): Vec3 =>
    [side * (focus + r * Math.cos(a)), y, z + r * Math.sin(a)];
  const origin: Vec3 = [side * focus, 0, z];
  const sweep = (mat: THREE.Material, section: Vec2[]) => {
    const phi = side > 0 ? Math.PI / 2 - end : 1.5 * Math.PI + start;
    const profile = section.concat([section[0]]).map(([r, h]) => new THREE.Vector2(r, h));
    const g = new THREE.LatheGeometry(profile, bays, phi, end - start).toNonIndexed();
    g.computeVertexNormals();
    b.add(mat, g, origin);
  };
  sweep(m.limestone, [[33.47, 6.834], [43.56, 6.834], [43.56, 8.183], [33.47, 8.183]]);
  sweep(m.pale, [[33.28, 6.792], [33.85, 6.792], [33.85, 7.223], [33.429, 7.223], [33.28, 7.054]]);
  sweep(m.white, [[33.39, 7.849], [43.737, 7.849], [43.737, 8.256], [33.064, 8.256], [33.064, 8.087]]);
  sweep(m.pale, [[33.41, 8.256], [33.969, 8.256], [33.969, 8.489], [33.41, 8.489]]);
  sweep(m.white, [[33.32, 8.957], [34.024, 8.957], [34.024, 9.121], [33.32, 9.121]]);
  sweep(m.sand, [[edge - .244, 0], [edge + .244, 0], [edge + .244, .803], [edge - .244, .803]]);
  sweep(m.pale, [[edge - .359, .801], [edge + .357, .801], [edge + .357, .957], [edge - .359, .957]]);
  sweep(m.iron, [[edge - .051, 1.211], [edge + .051, 1.211], [edge + .051, 1.28], [edge - .051, 1.28]]);
  const vault = new THREE.RingGeometry(33.73, 43.558, bays, 1, side > 0 ? start : Math.PI - end, end - start);
  const uv = vault.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, i % (bays + 1), i > bays ? 3 : 0);
  b.add(ceiling, vault.rotateX(Math.PI / 2), [origin[0], 6.816, z]);
  const back = p(39, start, 3.45);
  b.box(m.limestone, back, [10.72, 6.9, .897], 0, -side * start);
  s.solid(`Gallery return ${side}`, back, [10.72, 6.9, .897], -side * start);
  for (let i = 0; i <= bays; i++) {
    const a = start + i * step, yaw = -side * a;
    for (const [j, r] of radii.entries()) {
      const foot = p(r, a, 0);
      const segments = s.high ? j === 0 ? 12 : 10 : 8;
      const mat = (j * 2 + i) % 5 ? m.pale : m.limestone;
      b.box(m.sand, p(r, a, .113), [1.281, .226, 1.281], 0, yaw);
      b.turned(m.pale, foot, up, [[.614, .222], [.6, .32], [.506, .417]], segments);
      b.add(mat, new THREE.CylinderGeometry(.415, .511, 5.895, segments, 1, true), p(r, a, 3.342));
      b.turned(m.pale, foot, up, [[.414, 6.246], [.462, 6.325], [.58, 6.565]], segments);
      b.box(m.white, p(r, a, 6.693), [1.267, .269, 1.267], 0, yaw);
      s.solid(`Bernini ${side}/${i}/${j}`, p(r, a, 3.412), [1.281, 6.824, 1.281], yaw);
    }
    b.box(m.pale, p(38.451, a, 6.734), [9.842, .193, .465], 0, yaw);
    b.box(m.pale, p(33.74, a, 8.776), [.887, 1.063, .871], 0, yaw);
    b.box(m.white, p(33.74, a, 9.294), [.983, .129, .955], 0, yaw);
    const inside = yaw - side * Math.PI / 2;
    if (Math.abs(i - 16) > 1)
      saint(w, p(33.74, a, 9.314), 1.705 + .104 * Math.cos(i), inside, i + (side > 0 ? 1 : 5));
    b.box(m.pale, p(edge, a, .655), [.693, 1.31, .621], 0, yaw);
    if (i === bays) break;
    const mid = a + step / 2;
    for (let k = 1; k <= 4; k++)
      b.box(m.pale, p(33.673, a + step * k / 5, 8.731), [.225, .517, .17], 0, yaw);
    b.box(m.white, p(33.34, mid, 7.735), [.291, .209, .26], 0, yaw);
    // Each collider is the actual chord of the low outer parapet, not a
    // wall across the arcade. All three longitudinal walks remain open.
    s.solid(`Parapet ${side}/${i}`, p(edge * Math.cos(step / 2), mid, .64),
      [.614, 1.28, 2 * edge * Math.sin(step / 2) + .13], -side * mid);
  }
  const middle = start + 16 * step;
  portico(w, p(33.173, middle, 0), -side * (Math.PI / 2 + middle));
  portico(w, p(38.45, end, 0), -side * end);
}

export function arcade(w: Yard) {
  const ceiling = soffit();
  for (const side of sides) {
    wing(w, side);
    colonnade(w, side, ceiling);
  }
  const rear = z + edge * Math.sin(end);
  const span = (focus + edge * Math.cos(end)) * 2;
  const { b, m, s } = w;
  b.box(m.sand, [0, .35, rear], [span, .7, .55]);
  b.box(m.pale, [0, .788, rear], [span, .176, .708]);
  b.box(m.iron, [0, 1.254, rear], [span, .076, .092]);
  for (let i = -10; i <= 10; i++) b.box(m.pale, [span * i / 20, .642, rear], [.418, 1.284, .654]);
  s.solid('Via della Conciliazione parapet', [0, .651, rear], [span + .21, 1.302, .657]);
}
