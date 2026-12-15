import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { sheet } from './basilica-masonry';
import { gateFigure } from './museums-antiquities';
import type { Rooms } from './museums-transfers';
import { plaque, point, sides, stem, up, type Yard } from './piazza-stone';
import { level, wing } from './route';
import type { Surfaces } from './surfaces';

const halfTurn = Math.PI / 2;

function gate({ b, m, s }: Yard, { sign }: Rooms, surfaces: Surfaces) {
  const { gate: x, axis, exit } = wing;
  const base = level.street;
  const concrete = s.finish('plaster', '#a18a73').clone();
  const brick = plaque('Musei / brick and mortar', 768, 768, g => {
    let seed = 2000;
    g.fillStyle = '#9d8f86'; g.fillRect(0, 0, 768, 768);
    for (let i = 0; i < 56; i++) for (let j = -1; j < 14; j++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const v = 137 + seed % 38;
      g.fillStyle = `rgb(${v + 14}, ${v + 1}, ${v - 8})`;
      g.fillRect((j + (i % 2) * .5) * 768 / 14, i * 768 / 56, 53, 12);
    }
  }).map!;
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  concrete.map = brick;
  concrete.bumpMap = brick;
  concrete.bumpScale = .026;
  concrete.color.set('#eadacb');
  const portal = point([x, base, exit], halfTurn);
  // The rectangular Porta Nuova is the entrance. The older portal with
  // seated figures and a rusticated arch is at the foot of the exit stair.
  function section(a: number, end: number, bottom = 0) {
    const h = 13.91 - bottom;
    const at: Vec3 = [x - .47, base + bottom + h / 2, (a + end) / 2];
    b.box(concrete, at, [1.06, h, end - a], 0, 0, [(end - a) / 5, h / 5]);
    s.solid(`Viale Vaticano facade ${a}`, at, [1.06, h, end - a]);
  }
  section(-61.12, exit - 1.8);
  section(exit - 1.8, exit + 1.8, 5.11);
  section(exit + 1.8, axis - 2.5);
  section(axis - 2.5, axis + 2.5, 6.35);
  section(axis + 2.5, -30.89);
  for (const y of [9.57, 13.88]) b.box(m.pale, [x - .4, base + y, axis], [1.56, .28, 30.38]);
  for (const side of sides) {
    for (let k = 0; k < 8; k++) {
      b.box(m.white, portal(side * 2.55, .337 + k * .64, .054), [1.49, .626, .73], 0, halfTurn);
      b.box(m.limestone, portal(side * 2.94, .337 + k * .64, .31), [.52, .612, .32], 0, halfTurn);
    }
    b.box(m.white, portal(side * 2.49, .38, .16), [1.68, .76, .92], 0, halfTurn);
    b.box(m.bronze, [x - .44, base + 3.2, axis + side * 2.49], [1.49, 6.4, .19]);
    b.box(m.bronze, [x - 1.71, base + 3.13, axis + side * 2.45], [2.39, 6.27, .168]);
  }
  for (let i = 0; i < 15; i++) {
    const a = i * Math.PI / 15 + .004;
    const band = new THREE.RingGeometry(1.8, i === 7 ? 3.26 : 3.02, 3, 1, a, Math.PI / 15 - .008);
    b.add(i % 3 ? m.pale : m.white, band.rotateY(halfTurn), portal(0, 3.31, .49));
  }
  b.add(m.limestone, sheet(32, 1, (u, v) => portal(1.8 * Math.cos(u * Math.PI),
    3.31 + 1.8 * Math.sin(u * Math.PI), .48 - 1.5 * v)));
  b.box(m.pale, portal(0, 6.743, .16), [6.62, .936, .91], 0, halfTurn);
  sign(1, portal(0, 6.734, .625), halfTurn, 5.54, .821);
  for (const y of [6.24, 7.27]) b.box(m.limestone, portal(0, y, .268), [6.84, .205, 1.18], 0, halfTurn);
  const arms = new THREE.MeshStandardMaterial({
    name: 'Pius XI / Raphael and Michelangelo', map: surfaces.portal, alphaTest: .45, roughness: .74,
    emissiveMap: surfaces.portal, emissive: new THREE.Color(.24, .212, .17),
  });
  b.add(arms, sheet(88, 42, (u, v) => {
    const q = 2 * u - 1;
    const shield = Math.exp(-24 * q * q - 7 * (v - .47) ** 2);
    const carvers = Math.exp(-26 * (Math.abs(q) - .62) ** 2 - 7 * (v - .36) ** 2);
    return portal(3.32 * q, 7.34 + v * 3.23, .238 + .47 * shield + .425 * carvers);
  }));
  const bronze = s.finish('bronze', '#495450');
  b.box(bronze, [x + .074, base + 7.56, axis], [.345, 2.5, 5.25]);
  const patina = s.finish('bronze', '#a19b7b');
  for (let i = 0; i < 45; i++) {
    const z = axis + (i % 15 - 7) * .33 + .044 * Math.cos(5.9 * i), y = base + 6.41 + Math.floor(i / 15) * .768;
    const tilt = .163 * Math.sin(72 * i), h = .54 + .099 * Math.cos(2.37 * i);
    const robe = new THREE.CylinderGeometry(.095, .155, h, 5).rotateX(tilt);
    b.add(i % 3 ? patina : m.bronze, robe, [x + .247, y + h / 2, z]);
    b.add(patina, new THREE.IcosahedronGeometry(.072, 1), [x + .29, y + h + .063, z + h * tilt / 2]);
    for (const side of sides) stem(b, patina, [x + .27, y + h * .793, z + side * .062],
      [x + .35, y + h * (.65 + .46 * Math.sin(i * 1.942 + side)), z + side * .169], .048, .022, 5);
  }
  b.box(m.iron, [x - .375, base + 4.87, axis], [1.45, 1.09, 5.01]);
  sign(0, [x + .367, base + 4.87, axis], halfTurn, 4.94, .833);
}

function atrium({ b, m, s }: Yard) {
  const metal = s.finish('bronze', '#668178'), pane = s.finish('glass', '#c0d1d5');
  const light = s.finish('glass', '#fff1db');
  const height = 13.54;
  // Passarelli's glass and steel space frame: diagonal lower chords meet
  // the corners of the next roof pane, leaving the roof visually open.
  function roof(x: number, z: number, width: number, length: number, cols: number, rows: number) {
    const p = (i: number, j: number, lower = false): Vec3 =>
      [x + i * width / cols, height - Number(lower) * 1.01, z + j * length / rows];
    b.box(pane, p(cols / 2, rows / 2), [width, .128, length]);
    for (let i = 0; i <= cols; i++)
      stem(b, metal, p(i, 0), p(i, rows), .119, .119, 8);
    for (let j = 0; j <= rows; j++)
      stem(b, metal, p(0, j), p(cols, j), .115, .115, 8);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const node = p(i + .5, j + .5, true);
      for (const a of [i, i + 1]) for (const c of [j, j + 1])
        stem(b, metal, node, p(a, c), .052, .052);
      if (j) stem(b, metal, node, p(i + .5, j - .5, true), .057, .057);
      if (i) stem(b, metal, node, p(i - .5, j + .5, true), .057, .057);
    }
  }
  roof(429, -50.2, 36, 20, 12, 7);
  roof(429, -30.2, 8, 16.2, 3, 6);
  const wall = s.finish('plaster', '#c4b896');
  for (const x of [429.17, 436.812]) for (let i = 0; i < 6; i++) {
    const z = -41.72 + 3.706 * i;
    b.cylinder(metal, [x, 8.76, z], .17, 9.38, up, 10);
    b.cylinder(m.iron, [x, 12.08, z], .231, .842, up, 10);
    for (const d of sides) b.cylinder(light, [x + d * .32, 11.54, z], .124, .436, [d * -.37, 1, 0], 9);
  }
  for (let i = 0; i < 8; i++) {
    const x = 438.8 + 3.39 * i;
    b.box(wall, [x, 5.15, -50.11], [3.39, 16.84, .474]);
    b.cylinder(metal, [x, 5.18, -49.67], .137, 16.55, up, 10);
    for (const y of [1.6, 6.7, 11.2]) {
      b.box(m.dusk, [x, y, -49.82], [1.74, 3.21, .183]);
      b.box(m.limestone, [x, y - 1.672, -49.73], [2.04, .182, .331]);
    }
  }
  b.box(wall, [451, 5.15, -30.24], [28, 17, .35]);
  b.box(wall, [437, 5.15, -36.46], [.39, 17, 12.29]);
  b.box(wall, [451, -3.31, -40.02], [28, .32, 19.62]);
  b.box(m.plaster, [451, level.first - .15, -31.03], [28, .3, 1.69]);
  // The alternative ramp is seen from the stair. Leave the stair clear
  // of the return wall at the narrowest part of the light well.
  const ramp = (a: number, r: number, lift: number): Vec3 => [445.7 + 1.39 * r * Math.sin(a),
    level.street + 1.8 * a / Math.PI + lift, -36.71 + r * Math.cos(a)];
  for (let j = 0; j < 4; j++) {
    const p = (u: number, r: number, h: number) => ramp((j + u) * Math.PI, r, h);
    b.add(m.pale, sheet(36, 1, (u, v) => p(u, 5.63 - 1.92 * v, 0)));
    b.add(m.plaster, sheet(36, 1, (u, v) => p(u, 3.71 + 1.92 * v, -.27)));
    for (const r of [3.71, 5.63]) {
      const turn = (u: number) => r < 4 ? 1 - u : u;
      b.add(m.white, sheet(36, 1, (u, v) => p(turn(u), r, -.27 + 1.26 * v)));
      b.add(m.iron, sheet(36, 1, (u, v) => p(turn(u), r, .988 + .11 * v)));
    }
  }
}

function fourGates(w: Yard, { sign, barrier }: Rooms) {
  const { b, s, m } = w;
  const y = level.first, x = 433, z = -18;
  const stone = s.finish('marble', '#403935');
  const travertine = s.finish('plaster', '#e8d8c4');
  const light = s.finish('glass', '#f6f1df');
  b.box(stone, [x, y + .006, z], [8, .011, 8]);
  b.add(m.white, sheet(32, 32, (u, v) => {
    const a = 2 * u - 1, c = 2 * v - 1;
    return [x + a * 4, y + 4.24 + 3.36 * Math.sqrt(1 - Math.min(a * a, c * c)), z + c * 4];
  }));
  for (let i = 0; i < 4; i++) {
    const angle = i * halfTurn, q = point([x, y, z], angle);
    const p = point(q(0, 0, -3.81), angle);
    const arch = (radius: number, width: number, h: number, d: number, mat: THREE.Material) =>
      b.add(mat, new THREE.TorusGeometry(radius, width, 5, 32, Math.PI).rotateY(angle), p(0, h, d));
    const box = (mat: THREE.Material, u: number, h: number, d: number, width: number, height: number, depth: number) =>
      b.box(mat, p(u, h, d), [width, height, depth], 0, angle);
    const closed = i === 2 || i === 3;
    const opening = 1.455;
    box(m.pale, 0, 3.9, .036, 3.6, .141, .184);
    if (closed) {
      box(m.recess, 0, 1.97, .05, 2.9, 3.94, .1);
      box(m.shade, 0, 1.933, .104, 2.85, 3.85, .039);
    }
    b.add(m.shade, new THREE.CircleGeometry(opening, 24, 0, Math.PI).rotateY(angle), p(0, 3.95, .11));
    arch(1.56, .107, 3.95, .104, m.limestone);
    arch(1.43, .036, 3.95, .128, m.iron);
    for (let j = 0; j <= 24; j++) {
      const a = Math.PI * j / 24;
      const end = (r: number) => p(r * Math.cos(a), 3.95 + r * Math.sin(a), .15);
      stem(b, m.iron, end(.28), end(1.435), .015, .015, 4);
    }
    for (const side of sides) {
      const post = side * 2.476, u = side * 2.23;
      barrier(p(post, 2.071, .361), [1.946, 4.142, 1.196], angle);
      const pier = new THREE.Shape();
      pier.moveTo(post - .973, 0).lineTo(post + .973, 0).lineTo(post + .973, 4.142).lineTo(post - .973, 4.142).closePath();
      const niche = new THREE.Path();
      niche.moveTo(u - .478, 1.14).lineTo(u - .478, 3.078);
      niche.absarc(u, 3.078, .478, Math.PI, 0, true).lineTo(u + .478, 1.14).closePath();
      pier.holes.push(niche);
      b.add(travertine, new THREE.ExtrudeGeometry(pier, { depth: .659, bevelEnabled: false }).rotateY(angle), p(0, 0, .3));
      box(travertine, post, 2.071, .0315, 1.946, 4.142, .537);
      box(m.recess, u, 2.35, .3, .971, 2.428, .012);
      for (const [height, h, width] of [[.482, .964, 2.026], [1.05, .143, 2.093], [3.815, .122, 2.03],
        [4.057, .317, 2.143], [4.282, .118, 2.237]]) box(m.pale, post, height, .381, width, h, 1.313);
      box(m.white, u, 1.14, .681, 1.126, .163, .769);
      box(m.limestone, u, 1.273, .679, .672, .112, .658);
      box(m.bronze, u, 1.144, 1.068, .26, .059, .012);
      gateFigure(s, b, p(u, 1.329, .661), angle, side);
      for (let j = -5; j <= 5; j++) {
        b.add(m.white, new THREE.IcosahedronGeometry(.049, 1).scale(1.17, .85, .81).rotateY(angle),
          p(u + j * .072, 3.633 + j * j * .004, .989));
      }
      const a = angle + (closed ? 0 : side * halfTurn);
      const hinge = point(p(side * 1.431, 0, .152), a);
      if (!closed) s.solid(`Cancelli leaf ${i}/${side}`, hinge(-side * .715, 1.94, 0), [1.43, 3.88, .067], a);
      for (let j = 0; j < 12; j++)
        b.box(m.iron, hinge(-side * .122 * j, 1.94, 0), [.028, 3.85, .046], 0, a);
      for (const h of [.17, .83, 1.21, 3.72, 3.88])
        b.box(m.iron, hinge(-side * .715, h, 0), [1.43, .05, .063], 0, a);
      box(m.sand, side * 2.452, .012, 3.8, .183, .01, 7.67);
    }
    box(travertine, 0, 6.65, -.011, 8.02, 5.42, .212);
    arch(2.42, .177, 4.084, 1.091, m.white);
    for (let j = 0; j < 7; j++) {
      const a = Math.PI * (j + .5) / 7;
      const center = p(Math.cos(a) * 2.42, 4.084 + Math.sin(a) * 2.42, 1.274);
      b.add(m.sand, new THREE.CircleGeometry(.168, 16).rotateY(angle), center);
      const rosette = point(center, angle);
      for (let k = 0; k < 8; k++) {
        const t = k * Math.PI / 4;
        b.add(m.white, new THREE.IcosahedronGeometry(1, 0).scale(.054, .023, .032).rotateZ(t).rotateY(angle),
          rosette(.084 * Math.cos(t), .084 * Math.sin(t), .024));
      }
      b.add(m.gold, new THREE.IcosahedronGeometry(.042, 1), center);
    }
    if (i === 1) sign(3, p(0, 3.598, .192), angle, 2.73, .315);
    if (i === 0) sign(2, p(0, 3.598, .192), angle, 2.73, .315);
    if (i === 2) {
      box(m.bronze, 0, 2.32, .197, 2.74, .418, .058);
      sign(13, p(0, 2.32, .234), angle, 2.68, .366);
    }
  }
  b.cylinder(m.iron, [x, y + 6.632, z], .022, 2, up, 5);
  b.turned(light, [x, y + 5.031, z], up, [[0, 0], [.32, .25], [.289, .59], [0, .67]], 6);
}

export function reception(w: Yard, r: Rooms, surfaces: Surfaces) {
  const { b, s, m } = w;
  const y = level.first, h = 9.54;
  gate(w, r, surfaces);
  atrium(w);
  fourGates(w, r);
  r.floor(457, wing.gate, -49.2, -42.8, level.street);
  r.wall(461, -49.2, level.street, 8, 0, 16.67);
  r.wall(461, -42.8, level.street, 8, 0, 16.67);
  r.stair([457, level.street, wing.axis], -halfTurn, true);
  r.floor(429, 437, -49.2, -14, y);
  r.wall(433, -49.2, y, 8, 0, h);
  r.wall(433, -14, y, 8, 0, h);
  r.wall(429, -35.6, y, 0, 27.2, h);
  r.wall(437, -28.4, y, 0, 28.8, h);
  r.sign(2, [433, 8.12, -48.91], 0, 4.49, .61);
  r.sign(4, [405.661, 8.83, -18], halfTurn, 3.94, .578);
  for (const side of sides) b.cylinder(m.iron, [405.661, 10.242, -18 + side * 1.592], .026, 2.26, up, 6);
  const panes = plaque('Atrio / lunettes', 512, 512, g => {
    g.fillStyle = '#414640'; g.fillRect(0, 0, 512, 512);
    for (const side of sides) for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? '#cbb886' : '#eaedd8';
      g.fillRect(256 + side * 110 - 102, 11 + i * 62, 204, 52);
    }
  });
  for (const side of sides) for (let i = 0; i < 5; i++) {
    const z = -24.333 - i * 4.21, yaw = -side * halfTurn;
    const p = point([433 + side * 3.8, y, z], yaw);
    b.plane(panes, p(0, 2.81, .09), [2.38, 3.26], yaw);
    b.box(m.pale, p(0, 1.1, .11), [2.69, .176, .29], 0, yaw);
    b.box(m.iron, p(0, 2.84, .21), [.088, 3.36, .109], 0, yaw);
    b.box(m.white, p(0, 4.62, .11), [2.73, .207, .23], 0, yaw);
    for (const u of [-1.3, 1.3]) b.box(m.pale, p(u, 2.88, .086), [.204, 3.42, .254], 0, yaw);
  }
  r.floor(396, 405, -22, -14, y, 7.3);
  r.wall(396, -18, y, 0, 8, 7.3);
  r.wall(400.5, -14, y, 9, 0, 7.3);
  for (const side of sides) {
    r.wall(side < 0 ? 396.4 : 404.1, -22, y, side < 0 ? .8 : 1.8, 0, 7.3);
    r.wall(400 + side * 3.6, -42, level.second, .8, 0, 7.34);
  }
  r.stair([400, y, -22], Math.PI);
  r.floor(396, 404, -49.2, -42, level.second, 7.35);
  r.wall(400, -49.2, level.second, 8, 0, 7.35);
  r.wall(404, -45.6, level.second, 0, 7.2, 7.35);
  r.threshold(400, -22, y, 0, 6.42, 4.86, 3.46, 4, 3, 7.32);
  r.threshold(400, -42, level.second, 0, 6.42, 4.86, 3.46, 4, 3, 7.35);
  r.threshold(wing.candelabra, wing.axis, level.second, halfTurn, 6.86, 3.17, 3.69, 4, 3);
  r.threshold(wing.tapestries, wing.axis, level.second, halfTurn, 7.04, 2.94, 3.68, 5, 4);
  s.solid('Top of vestibule', [417, y + 6.92, -18], [24, .14, 8]);
}
