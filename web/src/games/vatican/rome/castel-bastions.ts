import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { inset, sheet } from '../basilica-masonry';
import { plaque, point, sides, stem, up } from '../piazza-stone';
import { arms, circuit, corbels, drum, south, turn, type Masons } from './castel-stone';

const edge = 43.5;

function battlements(w: Masons, at: Vec3, yaw: number, length: number, top: number, corner = false) {
  const { b, m } = w, p = point(at, yaw), count = Math.round(length / 2.13);
  corbels(w, p, length, 2 * count, top - 1.14, 1.83, .8);
  for (const [y, h, d, mat] of [[-.646, .995, .8, m.brick], [-.112, .194, .875, m.sand],
    [-.012, .072, .84, m.terra]] as const)
    b.box(mat, p(0, top + y, d - 1), [length + (corner ? .69 : .1), h, 2], 0, yaw, [length / 8, h / 8]);
  const gap = length / count;
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * gap;
    b.box(m.brick, p(u, top + .739, .127), [1.17, 1.48, 1.319], 0, yaw, [.146, .185]);
    if (w.s.high) b.box(m.worn, p(u, top + 1.507, .127), [1.207, .096, 1.361], 0, yaw);
    if (i % 2 === 1) b.plane(m.dark, p(u, top - .734, .829), [.19, .258], yaw);
  }
}

function flags({ b, m }: Masons) {
  const silk = plaque('Castel / bandiere', 512, 672, c => {
    for (const [i, color] of ['#167449', '#f8f0dc', '#ab2b26'].entries()) {
      c.fillStyle = color;
      c.fillRect(i * 512 / 3, 0, 172, 336);
    }
    c.fillStyle = '#24488d'; c.fillRect(0, 336, 512, 336);
    c.fillStyle = '#efc551';
    for (let j = 0; j < 12; j++) {
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 6 : 15;
        c.lineTo(256 + 108 * Math.sin(j * turn / 12) + r * Math.sin(k * turn / 10),
          504 - 108 * Math.cos(j * turn / 12) - r * Math.cos(k * turn / 10));
      }
      c.fill();
    }
  });
  silk.side = THREE.DoubleSide;
  for (const sign of sides) {
    const base = sign < 0 ? 11.8 : 15.363, z = sign * 44;
    b.cylinder(m.bronze, [-44, base + 3.51, z], .054, 7.38, up, 7);
    b.add(m.gold, new THREE.IcosahedronGeometry(.111), [-44, base + 7.224, z]);
    const flag = sheet(11, 4, (u, v) => [-44 + u * (.697 + .34 * Math.sin(u * 12 + v)),
      base + 5.21 + v * 1.771 - u * .517, z + u * 2.665]);
    b.add(silk, inset(flag, 0, sign < 0 ? 0 : 336, 512, 336, [512, 672]));
  }
}

// The western bastion is angular. The lower, circular platform and taller
// round turret on the other side give the river front its asymmetric profile.
function salients(w: Masons, yaw: number, label: string) {
  const { b, m, s } = w;
  const origin = point([0, 0, 0], yaw)(0, 0, Math.SQRT2 * edge), p = point(origin, yaw);
  const outline = [[-10, -11], [-13, 3.5], [-8.6, 12.25], [0, 16.17],
    [8.6, 12.25], [13, 3.5], [10, -11]].map(([u, d]) => p(u, 0, d));
  const plan = new THREE.Shape(outline.map(([x, , z]) => new THREE.Vector2(x, -z)));
  const top = 10.928;
  b.add(m.worn, new THREE.ShapeGeometry(plan).rotateX(south), [0, top, 0]);
  s.solid(`Castel / ${label}`, p(0, top / 2), [18.4, top, 21], yaw);
  for (let i = 1; i < outline.length; i++) {
    const [x, , z] = outline[i - 1], [tx, , tz] = outline[i];
    const length = Math.hypot(tx - x, tz - z), angle = Math.atan2(z - tz, tx - x);
    const at: Vec3 = [(x + tx) / 2, 0, (z + tz) / 2];
    const side = point(at, angle);
    s.solid(`Castel / ${label} ${i}`, side(0, 4.76, -.831), [length + .12, 9.52, 1.772], angle);
    b.add(m.brick, sheet(1, 1, (u, v) => side(length * (u - .5), v * top), [length / 8, top / 8]));
    b.box(m.sand, side(0, 3.727, 0), [length + .08, .183, .233], 0, angle);
    b.box(m.worn, side(0, .229, 0), [length + .12, .463, .286], 0, angle);
    battlements(w, at, angle, length, top, true);
    if (i === 2 || i === 5) {
      b.box(m.sand, side(0, 6.395, .072), [1.404, 1.777, .198], 0, angle);
      arms(w, side(0, 6.38, .186), angle, 1.338);
    }
  }
}

function roundTower(w: Masons) {
  const { b, m, s } = w;
  const origin: Vec2 = [-44, 44], [x, z] = origin;
  const r = 12.18;
  // Twelve crossed boxes follow the 24 sides of the plinth at street level.
  for (let i = 0; i < 12; i++) s.solid(`Castel / torrione ${i}`, [x, 2.94, z],
    [2 * r * Math.sin(Math.PI / 24), 5.88, 2 * r * Math.cos(Math.PI / 24)], i * Math.PI / 12);
  for (const [radius, base, top, n, openings] of [[r, 0, 5.87, 48, 23], [5.88, 5.71, 15.36, 32, 12]]) {
    const p = circuit(radius, origin);
    drum(w, m.brick, origin, base, top - 1.21, radius, radius, n);
    for (const y of [base + .311, top - 3.446])
      b.cylinder(m.sand, [x, y, z], radius + .104, .175, up, n);
    corbels(w, p, turn * radius, Math.round(turn * radius / 1.09), top - 1.32, 1.644, .699);
    drum(w, m.brick, origin, top - 1.323, top, radius + .68, radius + .68, n);
    b.cylinder(m.sand, [x, top, z], radius + .779, .117, up, n);
    for (let j = 0; j < openings; j++) {
      const a = turn * j / openings;
      b.box(m.dark, p(radius * a, top - .79, .686), [.597, .6, .094], 0, a + south);
      if (base !== 0 && j % 3 === 0)
        b.add(m.dark, new THREE.CircleGeometry(.217, 9).rotateY(a + south), p(radius * a, 10.33, .07));
    }
  }
}

function entrance(w: Masons) {
  const { b, m, s } = w, p = point([-edge, 0, 0], south);
  const box = (mat: THREE.Material, x: number, y: number, out: number, width: number, h: number, depth: number) =>
    b.box(mat, p(x, y, out), [width, h, depth], 0, south, [width / 8, h / 8]);
  const timber = s.finish('wood', '#503627');
  const gate = (u: number) => 3.344 + .677 * (1 - (u / 1.988) ** 2);
  b.add(m.limestone, sheet(16, 1, (u, v) => {
    const x = (u - .5) * 3.976;
    return p(x, v ? 4.5 : gate(x), .507);
  }));
  b.add(m.dusk, sheet(16, 1, (u, v) => {
    const x = (u - .5) * 3.976;
    return p(x, gate(x), 2.435 * v - 1.8);
  }, [.67, .36]));
  for (const sign of sides) {
    const post = sign * 2.468;
    box(m.limestone, sign * 2.668, 2.25, -.646, 1.36, 4.5, 2.306);
    s.solid(`Castel / portone ${sign}`, p(sign * 2.53, 2.25, -.58), [1.636, 4.5, 2.44], south);
    box(m.chalk, post, 1.77, .534, .873, 3.54, .334);
    box(m.sand, sign * 1.999, 1.694, .575, .144, 3.388, .212);
    for (const y of [.28, 3.322]) box(m.pale, post, y, .596, 1.123, .358, .378);
    // Both leaves stand open against the reveals, studs facing the visitor.
    for (let i = 0; i < 10; i++) {
      const d = .317 - i * .19;
      box(timber, sign * 1.885, 1.73, d, .101, 3.17, .182);
      for (const y of [.351, 1.438, 2.81])
        b.add(m.bronze, new THREE.OctahedronGeometry(.039), p(sign * 1.767, y, d));
    }
    for (const y of [.351, 1.438, 2.81]) box(m.iron, sign * 1.8, y, -.536, .076, .115, 1.899);
    b.add(m.bronze, new THREE.TorusGeometry(.13, .026, 6, 17), p(sign * 1.736, 1.255, -1.267));
    box(m.pale, sign * 2.601, 4.489, .342, 1.63, .479, .489);
    box(m.pale, sign * 1.102, 6.169, .541, .217, 1.49, .43);
    box(m.chalk, sign * 1.131, 5.422, .622, .426, .216, .57);
  }
  for (let i = 0; i < 15; i++) {
    b.add(i === 7 ? m.chalk : i % 2 ? m.limestone : m.pale, sheet(1, 1, (u, v) => {
      const t = ((i + .013 + .974 * u) / 15 - .5) * 2;
      return p(t * (2.017 + v * .86), gate(t * 1.985) + v * .424, i === 7 ? .796 : .725);
    }));
  }
  box(m.pale, 0, 4.658, .485, 2.539, 1.218, .642);
  box(m.chalk, 0, 5.26, .669, 2.832, .167, .684);
  box(m.sand, 0, 6.195, .248, 2.098, 1.79, .568);
  arms(w, p(0, 6.18, .571), south, 1.752);
  box(m.limestone, 0, 7.111, .595, 2.881, .189, .96);
  b.add(m.grey, sheet(14, 1, (u, v) => p(-1.446 * Math.cos(u * Math.PI),
    7.196 + .893 * Math.sin(Math.PI * u), 1.065 - v)));
  b.add(m.sand, sheet(14, 1, (u, v) => p(-1.423 * Math.cos(u * Math.PI),
    7.177 + .878 * v * Math.sin(Math.PI * u), 1.056)));
  const dedication = plaque('Castel / Museo Nazionale', 512, 234, c => {
    c.fillStyle = '#ead6b6'; c.fillRect(0, 0, 512, 234);
    c.fillStyle = '#504139'; c.textAlign = 'center';
    c.font = 'bold 46px Georgia, serif';
    c.fillText('MUSEO NAZIONALE', 256, 94, 464);
    c.fillText('DI CASTEL S. ANGELO', 256, 156, 463);
  });
  dedication.alphaTest = 0;
  dedication.userData.finish = 'stone';
  b.plane(dedication, p(0, 4.691, .818), [2.372, 1.107], south);

  box(m.brick, 0, 12.206, -5.772, 13.37, 4.418, 7.358);
  for (const y of [12.454, 14.376]) box(m.sand, 0, y, -2.101, 13.62, .135, .276);
  box(m.void, 0, 12.553, -2.012, 1.482, 1.418, .12);
  b.add(m.dark, new THREE.CircleGeometry(.733, 16).rotateY(south), p(0, 13.245, -1.929));
  b.add(m.limestone, new THREE.TorusGeometry(.798, .118, 5, 14, Math.PI).rotateY(south), p(0, 13.245, -1.894));
  const tiles = s.finish('roof', '#915135');
  for (const sign of sides) {
    b.add(tiles, sheet(1, 1, (u, v) => p((u - .5) * (13.933 - v * 4.873) * sign,
      14.443 + 1.303 * v, -5.527 + sign * 3.617 * (1 - v))));
    b.add(tiles, sheet(1, 1, (u, v) => p(sign * (6.9665 - 2.4365 * v),
      14.443 + 1.303 * v, -5.527 + sign * (.5 - u) * 7.234 * (1 - v))));
  }
  for (let j = -25; j <= 25; j++) stem(b, m.soffit, p(j * .278, 14.455, -1.91),
    p(j * .181, 15.746, -5.53), .068, .062, 5);
}

export async function ramparts(w: Masons, pause?: () => Promise<void>) {
  const { b, m, s } = w;
  for (const [i, yaw] of [south, 0, -south, Math.PI].entries()) {
    const p = point(point([0, 0, 0], yaw)(0, 0, edge + .02), yaw);
    // Keep the original street footprint and texture phase, but no slab
    // through the entrance or horizontal floor cutting across the spiral.
    const ends = i ? [-43.618, 43.618] : [-43.618, -1.988, 1.988, 43.618];
    for (let j = 1; j < ends.length; j++) {
      const a = ends[j - 1], d = ends[j], low = j === 2 ? 4.45 : 0;
      s.solid(`Castel / podio ${i}/${j}`, p((a + d) / 2, (10.48 + low) / 2, -.402),
        [d - a, 10.48 - low, 1], yaw);
      for (const [mat, radius, bottom, h, repeat] of [
        [m.brick, edge, 0, 10.464, 10.875], [m.coat, 43.5445, 3.1765, 4.721, 4],
      ] as const) {
        const left = Math.max(a, -radius), right = Math.min(d, radius), base = Math.max(low, bottom);
        const vertical = mat === m.coat ? h : 8;
        b.add(mat, sheet(1, 1, (u, v) => p(u ? right : left, v ? bottom + h : base, radius - edge - .02),
          [repeat * (right - left) / (2 * radius), (bottom + h - base) / vertical],
          [repeat * (.5 + left / (2 * radius)), (base - bottom) / vertical]));
      }
      if (!low) for (const y of [.143, 3.167])
        b.box(m.sand, p((a + d) / 2, y, -.033), [d - a, .263, .257], 0, yaw);
    }
    b.add(m.brick, sheet(1, 1, (u, v) => p((u - .5) * (87 - 42.4 * v), 10.464, -.02 - v * 21.2),
      [10.875, 2.65]));
    battlements(w, p(i === 0 ? 4 : i === 1 ? -4 : 0, 0), yaw, i < 2 ? 72 : 64, 10.71);
    for (let k = -5; k <= 5; k++) {
      if (!k || i === 0 && k === 1) continue;
      const u = k * 5.26;
      if ((i + k) % 3) {
        b.box(m.dark, p(u, 6.472, .051), [.177, 1.388, .06], 0, yaw);
      } else {
        b.box(m.recess, p(u, 5.972, .044), [1.427, 1.584, .046], 0, yaw);
        for (let j = -3; j <= 3; j++)
          b.plane(m.iron, p(u + j * .207, 5.972, .115), [.061, 1.786], yaw);
        for (let j = -2; j <= 2; j++)
          b.plane(m.iron, p(u, 5.972 + j * .303, .126), [1.68, .061], yaw);
      }
    }
  }
  await pause?.();
  salients(w, -.375 * turn, 'SW');
  salients(w, .375 * turn, 'NW');
  salients(w, .125 * turn, 'NE');
  roundTower(w);
  entrance(w);
  flags(w);
}
