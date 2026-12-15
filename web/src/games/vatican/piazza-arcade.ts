import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { squareScale } from './route';
import { silhouette } from './piazza-facade-art';
import { arms, plaque, point, relief, sides, up, type Yard } from './piazza-stone';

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

function parapet({ b, m }: Yard, map: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ name: 'Colonnato / travertine figures', map, alphaTest: .41 });
  const carve = silhouette(map);
  const statues = [.48, .48, .39, .36, .6, .51, .43, .56, .44, .65].map((aspect, i) =>
    carve(6 + i % 5 * 96, 6 + Math.floor(i / 5) * 156, aspect * 1.46, 1.46));
  let count = 0;
  function saint(at: Vec3, yaw: number) {
    const i = (count * 7 + Math.floor(count / 10)) % statues.length;
    count++;
    const p = point(at, yaw);
    b.box(m.pale, p(0, -.384), [.814, .752, .805], 0, yaw);
    b.box(m.white, p(0, -.026), [.955, .113, .922], 0, yaw);
    b.add(material, statues[i].clone().rotateY(yaw), at);
  }
  const dedication = plaque('Alexander VII / Chigi', 1024, 84, c => {
    c.fillStyle = '#584634';
    c.textAlign = 'center';
    c.font = '64px Georgia, serif';
    c.fillText('ALEXANDER VII PONT MAX', 512, 66, 1000);
  });
  function crest(at: Vec3, yaw: number) {
    const p = point(at, yaw);
    const coat = new THREE.PlaneGeometry(2.08, 2.56, 10, 8);
    const uv = coat.getAttribute('uv'), pos = coat.getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      pos.setZ(i, .269 * Math.sin(Math.PI * uv.getX(i)) * Math.sin(Math.PI * uv.getY(i)));
      uv.setXY(i, (490 + 211 * uv.getX(i)) / 712, 1 - (267 - 258 * uv.getY(i)) / 328);
    }
    coat.computeVertexNormals();
    b.add(material, coat.rotateY(yaw), p(0, 10.146, 1.147));
    b.plane(dedication, p(0, 7.581, 1.056), [8.27, .719], yaw);
  }
  return { saint, crest };
}

type Parapet = ReturnType<typeof parapet>;

function wing({ b, m, s }: Yard, side: number, topwork: Parapet) {
  const top = 57 / squareScale;
  const dx = top - (focus + Math.cos(start) * radii[0]), dz = z + Math.sin(start) * radii[0];
  const length = Math.hypot(dx, dz);
  const yaw = -side * (Math.PI / 2 + Math.atan2(dx, dz));
  const p = point([side * (top - dx / 2), 0, dz / 2], yaw);
  b.box(m.limestone, p(0, 3.476, -.636), [length, 6.952, 1.36], 0, yaw, [12, 3.5]);
  s.solid(`Gallery ${side}`, p(0, 3.45, -.415), [length, 6.9, 1.877], yaw);
  for (const [y, h, d, stone] of [
    [.234, .468, .427, m.grey], [.546, .162, .448, m.pale],
    [5.44, .182, .312, m.white], [6.803, .37, .625, m.pale],
    [7.425, 1.052, .454, m.limestone], [8.034, .22, .781, m.white],
  ] as const) b.box(stone, p(0, y, d - .817), [length + .146, h, 1.634], 0, yaw, [9, 1]);
  const spacing = (length - 1.1) / 25;
  for (let j = 0; j <= 25; j++) {
    const u = (j - 12.5) * spacing;
    topwork.saint(p(u, 8.912, -.19), yaw);
    if (j === 25) break;
    const mid = u + spacing / 2;
    for (let k = -1; k <= 1; k++) b.turned(m.pale, p(mid + k * .254, 8.13, -.163), up,
      [[.084, 0], [.1, .11], [.049, .4], [.092, .558]], 6);
    b.box(m.white, p(mid, 8.743, -.163), [spacing, .148, .51], 0, yaw);
    if (j % 2 === 0) {
      b.box(m.pale, p(mid, 3.341, .218), [.736, 6.61, .443], 0, yaw);
      for (const y of [.858, 6.42]) b.box(m.white, p(mid, y, .267), [1.025, .414, .571], 0, yaw);
    } else {
      b.box(m.recess, p(mid, 2.98, .061), [1.26, 2.394, .131], 0, yaw);
      for (let k = -3; k <= 3; k++) b.box(m.iron, p(mid + k * .172, 2.98, .181), [.025, 2.346, .033], 0, yaw);
      for (let k = -2; k <= 2; k++) b.box(m.bronze, p(mid, 2.98 + k * .401, .187), [1.263, .031, .041], 0, yaw);
      for (const sign of sides) {
        b.box(m.pale, p(mid + sign * .718, 2.985, .124), [.19, 2.627, .271], 0, yaw);
        b.box(m.white, p(mid, 2.985 + sign * 1.283, .129), [1.641, .172, .286], 0, yaw);
      }
      b.box(m.pale, p(mid, 4.464, .178), [1.968, .144, .365], 0, yaw);
      b.box(m.pale, p(mid, 1.56, .179), [1.843, .156, .389], 0, yaw);
    }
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

function colonnade(w: Yard, side: number, ceiling: THREE.Material, topwork: Parapet) {
  const { b, m, s } = w;
  const p = (r: number, a: number, y: number): Vec3 =>
    [side * (focus + r * Math.cos(a)), y, z + r * Math.sin(a)];
  const origin: Vec3 = [side * focus, 0, z];
  const sweep = (mat: THREE.Material, section: Vec2[], from = 0, to = bays) => {
    const phi = side > 0 ? Math.PI / 2 - start - to * step : 1.5 * Math.PI + start + from * step;
    const profile = section.concat([section[0]]).map(([r, h]) => new THREE.Vector2(r, h));
    const g = new THREE.LatheGeometry(profile, to - from, phi, (to - from) * step).toNonIndexed();
    g.computeVertexNormals();
    b.add(mat, g, origin);
  };
  sweep(m.limestone, [[33.47, 6.834], [43.56, 6.834], [43.56, 8.183], [33.47, 8.183]]);
  sweep(m.pale, [[33.28, 6.792], [33.85, 6.792], [33.85, 7.223], [33.429, 7.223], [33.28, 7.054]]);
  sweep(m.white, [[33.39, 7.849], [43.737, 7.849], [43.737, 8.256], [33.064, 8.256], [33.064, 8.087]]);
  sweep(m.pale, [[33.41, 8.256], [33.969, 8.256], [33.969, 8.489], [33.41, 8.489]]);
  sweep(m.white, [[33.32, 8.957], [34.024, 8.957], [34.024, 9.121], [33.32, 9.121]]);
  const spans = side > 0 ? [[0, arms.exit], [arms.exit + 2, bays]] : [[0, bays]];
  for (const [a, c] of spans) {
    sweep(m.sand, [[edge - .244, 0], [edge + .244, 0], [edge + .244, .31], [edge - .244, .31]], a, c);
    sweep(m.pale, [[edge - .284, .31], [edge + .284, .31], [edge + .284, .387], [edge - .284, .387]], a, c);
    sweep(m.iron, [[edge - .021, .529], [edge + .021, .529], [edge + .021, .564], [edge - .021, .564]], a, c);
  }
  const vault = new THREE.RingGeometry(33.73, 43.558, bays, 1, side > 0 ? start : Math.PI - end, end - start);
  const uv = vault.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, i % (bays + 1), i > bays ? 3 : 0);
  b.add(ceiling, vault.rotateX(Math.PI / 2), [origin[0], 6.816, z]);
  const back = p(39, start, 3.45);
  b.box(m.limestone, back, [10.72, 6.9, .897], 0, -side * start);
  s.solid(`Gallery return ${side}`, back, [10.72, 6.9, .897], -side * start);
  function column(i: number, j: number, r: number) {
    const a = start + i * step, yaw = -side * a, foot = p(r, a, 0);
    const segments = s.high ? 22 : 12;
    const mat = (j * 2 + i) % 5 ? m.pale : m.limestone;
    b.box(m.sand, p(r, a, .113), [1.281, .226, 1.281], 0, yaw);
    b.turned(m.pale, foot, up, [[.614, .222], [.622, .272], [.539, .317], [.524, .386], [.541, .417]], segments);
    b.turned(mat, foot, up, [[.527, .415], [.521, 2.2], [.49, 4.36], [.434, 6.27]], segments);
    b.turned(m.pale, foot, up, [[.431, 6.246], [.479, 6.267], [.466, 6.389], [.514, 6.414],
      [.577, 6.526], [.58, 6.566]], segments);
    b.box(m.white, p(r, a, 6.693), [1.267, .269, 1.267], 0, yaw);
    s.solid(`Bernini ${side}/${i}/${j}`, p(r, a, 3.412), [1.281, 6.824, 1.281], yaw);
  }
  const middle = start + 16 * step;
  for (const sign of sides) {
    const i = 16 + sign * 1.5, a = start + i * step;
    column(i, 0, 33.74);
    topwork.saint(p(33.74, a, 9.314), -side * (a + Math.PI / 2));
    const angle = sign < 0 ? start : end;
    for (const r of [35.38, 37.53, 39.68, 41.83]) {
      b.box(m.white, p(r, angle, 8.48), [2.17, .77, .83], 0, -side * angle);
      topwork.saint(p(r, angle, 9.316), -side * angle + (sign < 0 ? Math.PI : 0));
    }
  }
  for (let i = 0; i <= bays; i++) {
    const a = start + i * step, yaw = -side * a;
    for (const [j, r] of radii.entries()) column(i, j, r);
    b.box(m.pale, p(38.451, a, 6.734), [9.842, .193, .465], 0, yaw);
    if (i !== 16) topwork.saint(p(33.74, a, 9.314), yaw - side * Math.PI / 2);
    if (side < 0 || i !== arms.exit + 1) b.box(m.pale, p(edge, a, .299), [.578, .598, .385], 0, yaw);
    if (i === bays) break;
    const mid = a + step / 2;
    if (i % 4 === 0) {
      const at = p(38.4, mid, 0);
      b.cylinder(m.iron, p(38.4, mid, 5.41), .026, 2.84, up, 5);
      b.turned(m.iron, at, up, [[0, 3.63], [.178, 3.82], [.297, 4.33], [.076, 4.45]], 6);
      b.turned(m.white, at, up, [[.161, 3.88], [.27, 4.253]], 6);
    }
    for (let k = 1; k <= 4; k++)
      b.turned(m.pale, p(33.673, a + step * k / 5, 8.47), up,
        [[.108, 0], [.13, .117], [.06, .401], [.113, .538]], 6);
    b.box(m.white, p(33.34, mid, 7.735), [.291, .209, .26], 0, yaw);
    // Each collider is the actual chord of the low outer parapet, not a
    // wall across the arcade. All three longitudinal walks remain open.
    if (side < 0 || i < arms.exit || i >= arms.exit + 2)
      s.solid(`Parapet ${side}/${i}`, p(edge * Math.cos(step / 2), mid, .282),
        [.568, .564, 2 * edge * Math.sin(step / 2) + .13], -side * mid);
  }
  const front = p(33.173, middle, 0), face = -side * (Math.PI / 2 + middle);
  const lintel = point(front, face);
  b.box(m.limestone, lintel(0, 7.608, .377), [10.68, 1.63, 1.33], 0, face);
  for (const y of [6.957, 7.082, 8.09, 8.31])
    b.box(m.pale, lintel(0, y, .559), [11.02, .156, 1.225], 0, face);
  b.box(m.pale, lintel(0, 8.671, .621), [3.288, .874, .823], 0, face);
  topwork.crest(front, face);
  portico(w, p(38.45, end, 0), -side * end);
}

export function arcade(w: Yard, map: THREE.Texture) {
  const ceiling = soffit(), topwork = parapet(w, map);
  for (const side of sides) {
    wing(w, side, topwork);
    colonnade(w, side, ceiling, topwork);
  }
  const rear = z + edge * Math.sin(end);
  const span = (focus + edge * Math.cos(end)) * 2;
  const { b, m, s } = w;
  for (const side of sides) {
    const length = span / 4, x = side * (span / 2 - length / 2);
    for (const h of [.143, .387]) b.box(m.iron, [x, h, rear], [length, .033, .034]);
    for (let i = 8; i <= 16; i++)
      b.turned(m.pale, [side * span * i / 32, 0, rear], up, [[.19, 0], [.181, .311], [.135, .42], [0, .463]], 12);
    s.solid(`Piazza Pio XII rail ${side}`, [x, .22, rear], [length + .34, .44, .37]);
  }
}
