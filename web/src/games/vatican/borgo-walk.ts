import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import type { Studio } from './art';
import { angelica, district, palazzi, print, wall, type District } from './borgo-walls';
import { plaque, point, sides, stem, up } from './piazza-stone';
import { street, wing } from './route';
import type { Surfaces } from './surfaces';

const bearing = (a: Vec2, b: Vec2) => Math.atan2(a[1] - b[1], b[0] - a[0]);
const distance = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const along = ([x, z]: Vec2, yaw: number, u: number): Vec2 => [x + Math.cos(yaw) * u, z - Math.sin(yaw) * u];

// A cut is ordered from the Vatican wall to the Roman houses. Miter the
// gutters and building lines together, including on the two sharp bends.
type Cut = [Vec2, Vec2, Vec2, Vec2];
function cut([x, z]: Vec2, incoming: number, outgoing = incoming, right = 10): Cut {
  const yaw = (incoming + outgoing) / 2, scale = 1 / Math.cos((outgoing - incoming) / 2);
  const at = (d: number): Vec2 => [x + Math.sin(yaw) * scale * d, z + Math.cos(yaw) * scale * d];
  return [at(-10), at(-5.3), at(5.3), at(right)];
}

function pavement(art: Surfaces) {
  // The piazza sets its own repeat on the same two scans.
  const map = art.paving.clone(), bumpMap = art.depth.clone();
  map.repeat.set(1, 1);
  bumpMap.repeat.set(1, 1);
  const basalt = new THREE.MeshStandardMaterial({ name: 'Borgo / sampietrini', map, bumpMap, bumpScale: .018, roughness: .68 });
  const flags = plaque('Borgo / marciapiede', 512, 512, c => {
    c.fillStyle = '#675b51';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) for (let j = -1; j < 4; j++) {
      const x = (j + i % 2 * .5) * 128, y = i * 64;
      c.fillStyle = ['#a89d8d', '#aba094', '#a49888', '#a2978c', '#b0a599'][((j + 4) % 4 * 3 + i * 7) % 5];
      c.fillRect(x, y, 126, 62);
      c.fillStyle = '#d2cabb';
      c.fillRect(x, y, 126, 1);
    }
  });
  flags.map!.wrapS = flags.map!.wrapT = THREE.RepeatWrapping;
  flags.alphaTest = 0;
  flags.vertexColors = true;
  flags.userData.finish = 'stone';
  for (const material of [basalt, flags]) {
    material.userData.noShadow = true;
    material.polygonOffset = true;
    material.polygonOffsetUnits = -1;
  }
  return { basalt, flags };
}

function paving({ b, m, guard }: District, stone: ReturnType<typeof pavement>, a: Cut, end: Cut, yaw: number, landing: boolean) {
  function edges([left, l, r, right]: Cut) {
    const direction = bearing(l, r);
    return [left, along(l, direction, -.31), l, r, along(r, direction, .31), right];
  }
  const near = edges(a), far = edges(end);
  const surfaces = [stone.flags, m.limestone, landing ? stone.flags : stone.basalt, m.limestone, stone.flags];
  for (const [j, mat] of surfaces.entries()) {
    const repeat = mat === stone.basalt ? 2.4 : 4;
    const face = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
    const pos = face.getAttribute('position'), uv = face.getAttribute('uv');
    if (mat === stone.flags) {
      const shade = [j === 0 ? .6 : 1, j === 4 ? .56 : 1];
      face.setAttribute('color', new THREE.Float32BufferAttribute(shade.flatMap(v => Array(6).fill(v)), 3));
    }
    for (const [i, [x, z]] of [near[j], far[j], near[j + 1], far[j + 1]].entries()) {
      pos.setXYZ(i, x, .005, z);
      uv.setXY(i, x / repeat, -z / repeat);
    }
    b.add(mat, face);
  }
  if (landing) {
    for (const [z, width] of [[wing.axis, 5], [wing.exit, 3.6]]) for (const side of sides)
      b.box(m.limestone, [wing.gate + 2.25, .009, z + side * width / 2], [4.5, .01, .16]);
  }

  // Enclose both cuts in a level supporting box. Overlap by a centimetre;
  // the excess at a miter is behind the solid, continuous building lines.
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const u = [...a, ...end].map(([x, z]) => x * c - z * s);
  const v = [...a, ...end].map(([x, z]) => x * s + z * c);
  const centre = point([0, -.25, 0], yaw)((Math.min(...u) + Math.max(...u)) / 2, 0, (Math.min(...v) + Math.max(...v)) / 2);
  guard('Pavement', centre, [Math.max(...u) - Math.min(...u) + .02, .5, Math.max(...v) - Math.min(...v) + .02], yaw);
}

type Turn = -1 | 0 | 1;
function lamps({ b, m, glass, guard, panel }: District, from: Vec2, to: Vec2, back: Turn, forward: Turn, firstSide = 1) {
  const yaw = bearing(from, to), span = distance(from, to), count = Math.round(span / 21);
  const p = point([from[0], 0, from[1]], yaw);
  for (let i = 0; i < count; i++) {
    const u = span * (i + .5) / count, side = i % 2 ? -firstSide : firstSide;
    const foot = p(u, 0, side * 6.13);
    b.turned(m.iron, foot, up, [[.19, 0], [.19, .25], [.13, .36], [.12, .81], [.074, .94],
      [.056, 4.25], [.161, 4.34], [.161, 4.45]], 8);
    b.turned(glass, foot, up, [[.142, 4.45], [.31, 5.03]], 6);
    b.turned(m.iron, foot, up, [[.36, 5.02], [.36, 5.09], [.072, 5.32], [0, 5.45]], 6);
    guard('Lampione', p(u, 2.67, side * 6.13), [.32, 5.34, .32], yaw);
    for (let j = 0; j < 6; j++) {
      const q = point(foot, j * Math.PI / 3);
      stem(b, m.iron, q(0, 4.38, .143), q(0, 5.05, .307), .019, .019, 4);
    }
    if (i === 0 || i === count - 1 || (count > 4 && i === 2)) {
      b.box(m.iron, p(u, 2.86, side * 6.13), [.17, .64, 2.36], 0, yaw);
      panel(print.direction + 1 + (i === count - 1 ? forward : 0),
        p(u - .1, 2.86, side * 6.13), 2.3, .58, yaw - Math.PI / 2);
      panel(print.direction + 4 + (i === 0 ? back : 0),
        p(u + .1, 2.86, side * 6.13), 2.3, .58, yaw + Math.PI / 2);
    }
    panel(print.grate, p(u, .014, side * 4.94), .71, .38, yaw, -Math.PI / 2);
  }
}

function crossing({ b, m }: District, centre: Vec2, yaw: number) {
  const p = point([centre[0], 0, centre[1]], yaw);
  for (let i = -4; i <= 4; i++) b.box(m.limestone, p(0, .009, i * 1.06), [3.13, .01, .49], 0, yaw);
}

function pine({ b, s, m, panel }: District, at: Vec3, h: number) {
  const bark = h > 16 ? m.iron : s.finish('wood', '#5f4537'), needles = s.finish('paint', '#455831');
  const fork: Vec3 = [at[0] + .42, at[1] + h * .52, at[2] - .11];
  stem(b, bark, at, fork, h * .023, h * .014, 8);
  for (let j = 0; j < 6; j++) {
    const yaw = j * 2.4 + h, f = point(fork, yaw);
    const reach = j ? h * (.18 + .039 * Math.cos(yaw)) : 0;
    const elbow = f(0, h * .21, reach * .76), crown = f(0, h * (j ? .32 : .41), reach);
    stem(b, bark, fork, elbow, .15, .096);
    stem(b, bark, elbow, crown, .098, .057);
    b.add(needles, new THREE.IcosahedronGeometry(h, 1).scale(.174, .093, .167), crown);
    for (let k = 0; k < 10; k++) {
      const turn = yaw + k * 2.4;
      panel(print.leaves, point(crown, turn)(0, .46 * Math.sin(turn), h * .114), h * .31, h * .198, turn, Math.sin(turn * 3.1));
    }
  }
}

function garden(q: District, centre: Vec2, yaw: number) {
  const { b, s, m, guard } = q, p = point([centre[0], 0, centre[1]], yaw);
  const wood = s.finish('wood', '#5f4537');
  b.box(m.sand, p(0, .22, 19), [32, .44, 12], 0, yaw);
  b.box(s.finish('paint', '#566337'), p(0, .45, 19), [31.4, .18, 11.4], 0, yaw);
  guard('Giardino', p(0, .61, 19), [32, 1.22, 12], yaw);
  for (const side of sides) {
    const d = 19 + side * 5.93;
    b.box(m.iron, p(0, 1.19, d), [32, .065, .068], 0, yaw);
    b.box(m.iron, p(side * 15.9, 1.19, 19), [.068, .065, 12], 0, yaw);
    for (let j = -20; j <= 20; j++) b.box(m.iron, p(j * .795, .82, d), [.046, .79, .046], 0, yaw);
    for (let j = -6; j <= 6; j++) b.box(m.iron, p(side * 15.9, .82, 19 + j * .85), [.046, .79, .046], 0, yaw);
    for (let j = -6; j <= 6; j++) q.panel(print.leaves, p(j * 2.31, .91, d - side * .79),
      3.26, 1.47 + .36 * Math.sin(j * 5), yaw + .22 * Math.cos(j));
    const seat = 8 * side;
    for (let i = 0; i < 4; i++) b.box(wood, p(seat, .48, 12.16 + .137 * i), [3.62, .1, .12], 0, yaw);
    for (const dx of sides) b.box(m.iron, p(seat + dx * 1.42, .22, 12.36), [.096, .44, .47], 0, yaw);
    guard('Panchina', p(seat, .265, 12.36), [3.62, .53, .53], yaw);
  }
  for (let i = -1; i <= 1; i++) {
    pine(q, p(i * 10, .51, i ? 16.4 : 21), 12.34 + 1.93 * Math.sin(centre[0] + 8 * i));
    pine(q, p(i * 10 + 1.5, .51, i ? 22.2 : 16), 10.84 + 1.13 * Math.cos(centre[1] + i * 5));
  }
}

function edicola({ b, m, guard, panel }: District, centre: Vec2, yaw: number) {
  const p = point([centre[0], 0, centre[1]], yaw);
  const size: Vec3 = [6.4, 3.36, 3.4];
  b.box(m.iron, p(0, 1.68, 19), size, 0, yaw);
  guard('Edicola', p(0, 1.68, 19), size, yaw);
  b.box(m.limestone, p(0, 3.46, 19), [7.42, .23, 4.45], 0, yaw);
  b.box(m.iron, p(0, 3.71, 19), [7.6, .33, 4.66], 0, yaw);
  for (const side of sides) {
    const face = side < 0 ? yaw + Math.PI : yaw;
    for (const dx of sides) panel(4, p(dx * 1.5, 1.42, 19 + side * 1.72), 2.78, 2.32, face);
    panel(print.edicola, p(0, 2.97, 19 + side * 1.72), 3.9, .76, face);
    panel(1, p(side * 3.22, 1.51, 19), 2.96, 2.61, yaw + side * Math.PI / 2);
  }
}

function corner({ b, m, panel, guard }: District, [x, z]: Vec2, yaw: number) {
  const p = point([x, 0, z], yaw), size: Vec3 = [4.71, 14.25, 4.12];
  b.box(m.sand, p(0, 7.125), size, 0, yaw);
  guard('Sperone', p(0, 7.125), size, yaw);
  for (const h of [1.03, 9.37, 14.16]) b.box(m.limestone, p(0, h), [4.98, .36, 4.43], 0, yaw);
  panel(print.keys, p(0, 6, 2.08), 2.41, 2.74, yaw);
  panel(print.street + 3, p(0, 2.94, 2.08), 2.61, 1.2, yaw);
}

export function buildBorgo(s: Studio, art: Surfaces) {
  const q = district(s, art), stone = pavement(art);
  const [a, b, c, d, e] = street;
  const via = bearing(a, b), piazza = bearing(b, c), leone = bearing(c, d), viale = bearing(d, e);
  const halfVia = along(a, via, 112), halfPiazza = along(b, piazza, 79);
  const start = cut(a, via), anna = cut(halfVia, via), rise = cut(b, via, piazza);
  const east = cut(along(b, piazza, 34), piazza, piazza, 39);
  const park = cut(halfPiazza, piazza, piazza, 39);
  const west = cut(along(c, piazza, -32), piazza, piazza, 39);
  const neck = cut(along(c, piazza, -22), piazza);
  const north = cut(c, piazza, leone), turn = cut(d, leone, viale);
  const avenue = cut(along(d, viale, 73), viale, viale, 13);
  const forecourt = cut(e, viale, Math.PI), doors = cut([wing.gate, wing.axis], Math.PI);
  forecourt[0] = [wing.gate + 5, wing.axis + 15]; forecourt[3] = [wing.gate + 20, wing.axis - 15];
  doors[0] = [wing.gate, wing.axis + 15]; doors[3] = [wing.gate, wing.axis - 15];

  function block(from: Cut, to: Cut, yaw: number, h: number, tablet?: number, gate?: number) {
    paving(q, stone, from, to, yaw, to === doors);
    wall(q, from[0], to[0], h, tablet, gate);
    palazzi(q, to[3], from[3]);
  }
  const finish = (name: string) => q.b.finish(s.root, `Borgo / ${name}`);

  block(start, anna, via, 10.74, 0, 84);
  pine(q, [168, 0, 205], 18.9);
  pine(q, [188, 0, 203], 20.1);
  lamps(q, along(a, via, 12), halfVia, 0, 0, -1);
  crossing(q, along(a, via, 84), via);
  finish('Porta Sant’Anna');

  block(anna, rise, via, 11.62, 0);
  pine(q, [284, 0, 206], 18.7);
  pine(q, [318, 0, 207], 21.7);
  lamps(q, halfVia, b, 0, -1);
  crossing(q, along(b, via, -16), via);
  finish('Via di Porta Angelica');

  block(rise, east, piazza, 12.57, 1);
  block(east, park, piazza, 12.57);
  angelica(q, rise[0], east[0]);
  lamps(q, b, halfPiazza, 1, 0);
  garden(q, along(b, piazza, 54), piazza);
  edicola(q, halfPiazza, piazza);
  crossing(q, halfPiazza, piazza);
  finish('Piazza del Risorgimento / levante');

  block(park, west, piazza, 12.57);
  block(west, neck, piazza, 12.57);
  block(neck, north, piazza, 12.57, 1);
  garden(q, along(c, piazza, -54), piazza);
  lamps(q, halfPiazza, c, 0, 1);
  finish('Piazza del Risorgimento / ponente');

  block(north, turn, leone, 11.81, 2);
  lamps(q, c, d, -1, -1);
  crossing(q, along(c, leone, 17), leone);
  crossing(q, along(d, leone, -22), leone);
  finish('Via Leone IV');

  block(turn, avenue, viale, 13.91);
  corner(q, turn[0], (leone + viale) / 2);
  pine(q, [492, 0, 33], 21.62);
  pine(q, [482, 0, 14], 22.03);
  // Square off the last two supports against the museum threshold. A single
  // rotated box following the avenue would jut through the museum wall.
  block(avenue, forecourt, 0, 13.91, 3);
  block(forecourt, doors, 0, 13.91);
  lamps(q, d, e, 1, -1);
  crossing(q, along(e, viale, -12), viale);
  finish('Viale Vaticano');
}
