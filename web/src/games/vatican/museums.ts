import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import type { Studio } from './art';
import { antiquity } from './museums-antiquities';
import { court } from './museums-court';
import { cartography, chartRect } from './museums-maps';
import type { Rect, Sheet } from './museums-paint';
import { sceneRect, titleRect, vaultPaint } from './museums-vault';

function palette(s: Studio) {
  const pane = s.finish('glass', '#b1d3ed').clone();
  pane.transparent = true;
  pane.opacity = .115;
  pane.depthWrite = false;
  pane.side = THREE.DoubleSide;
  pane.forceSinglePass = true;
  return {
    pane, gold: s.finish('gold'), ochre: s.finish('plaster', '#cf995e'), cream: s.finish('plaster'),
    ivory: s.finish('marble'), jade: s.finish('marble', '#455b52'), porphyry: s.finish('granite'),
    rose: s.finish('marble', '#dba098'), stone: s.finish('stone'), shade: s.finish('stone', '#a68b6b'),
    brass: s.finish('bronze'), walnut: s.finish('wood'), roof: s.finish('roof'),
    azure: s.finish('plaster', '#47687a'), glaze: s.finish('paint', '#394447'),
  };
}

type Wing = { s: Studio; b: DressingBatch; m: ReturnType<typeof palette>; art: Sheet };

function profile(points: Vec2[], depth: number) {
  const shape = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

function arc(r: number, rise: number, y: number, segments = 16): Vec2[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const a = Math.PI * i / segments;
    return [r * Math.cos(a), y + rise * Math.sin(a)];
  });
}

function star(points: number, r: number) {
  return new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: points * 2 }, (_, i) => {
    const a = i * Math.PI / points, l = i % 2 ? r * .4 : r;
    return new THREE.Vector2(l * Math.cos(a), l * Math.sin(a));
  })));
}

// U runs in world X or Z. Positive reveal depth always points into the building.
function elevation(wing: Wing, axis: 'x' | 'z', coord: number, inward: 1 | -1) {
  const { s, b, m, art } = wing;
  const yaw = axis === 'x' ? inward * Math.PI / 2 : inward > 0 ? 0 : Math.PI;
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const point = (u: number, y: number, d = 0): Vec3 => axis === 'x'
    ? [coord + inward * d, y, u] : [u, y, coord + inward * d];
  const size = (w: number, h: number, d: number): Vec3 => axis === 'x' ? [d, h, w] : [w, h, d];
  const box = (mat: THREE.Material, u: number, y: number, w: number, h: number, d: number, depth: number) =>
    b.box(mat, point(u, y, d), size(w, h, depth));
  const block = (id: string, u: number, w: number, top: number, bottom = 0) =>
    s.solid(`musei-${id}`, point(u, (bottom + top) / 2), size(w, top - bottom, .83));
  const fit = (mat: THREE.Material, geo: THREE.BufferGeometry, u: number, y: number, d: number) =>
    b.add(mat, geo, point(u, y, d), q);
  const image = (sheet: Sheet, rect: Rect, u: number, y: number, w: number, h: number, d: number) =>
    fit(sheet.material, sheet.cut(new THREE.PlaneGeometry(w, h), rect), u, y, d);
  function surround(mat: THREE.Material, u: number, y: number, w: number, h: number, d: number, band: number) {
    for (const side of [-1, 1]) {
      box(mat, u, y + side * (h + band) / 2, w + 2 * band, band, d, .09);
      box(mat, u + side * (w + band) / 2, y, band, h, d, .09);
    }
  }
  function arch(mat: THREE.Material, u: number, y: number, r: number, rise: number, d: number, band: number) {
    const curve = arc(r, rise, y).concat(arc(r + band, rise + band, y).reverse());
    fit(mat, profile(curve, .14), u, 0, d);
  }
  function picture(sheet: Sheet, rect: Rect, u: number, y: number, w: number, h: number) {
    box(m.walnut, u, y, w + .52, h + .52, .297, .067);
    surround(m.ivory, u, y, w + .31, h + .31, .343, .078);
    surround(m.gold, u, y, w + .1, h + .1, .385, .105);
    surround(m.ochre, u, y, w, h, .351, .05);
    image(sheet, rect, u, y, w, h, .341);
  }
  function label(i: number, u: number, y: number, w: number, d: number, h = w / 8) {
    box(m.gold, u, y, w + .18, h + .1, d, .075);
    image(art, titleRect(i), u, y, w, h, d + .045);
  }
  function masonry(u: number, w: number, top: number, bottom = 0) {
    box(m.ochre, u, (bottom + top) / 2, w, top - bottom, 0, .56);
  }
  function dado(u: number, w: number) {
    box(m.stone, u, .51, w, 1.02, .297, .062);
    box(m.porphyry, u, .538, w - .15, .55, .33, .038);
    box(m.jade, u, .134, w, .268, .34, .18);
    box(m.ivory, u, .275, w, .078, .364, .147);
    box(m.jade, u, .902, w, .079, .35, .16);
    box(m.ivory, u, .985, w, .115, .383, .249);
  }
  function cornice(u: number, w: number) {
    box(m.jade, u, 6.074, w, .095, .345, .15);
    box(m.ivory, u, 6.178, w, .113, .377, .31);
    box(m.porphyry, u, 6.384, w, .314, .314, .127);
    box(m.gold, u, 6.532, w, .067, .367, .176);
    box(m.ivory, u, 6.648, w, .161, .396, .34);
    box(m.gold, u, 6.777, w, .103, .449, .325);
  }
  return { ...wing, point, box, block, fit, arch, picture, label, masonry, dado, cornice };
}

type Wall = ReturnType<typeof elevation>;

function casement(wall: Wall, u: number, top: number, width = 2.8) {
  const { m, box, masonry, arch, fit, dado } = wall;
  const r = width / 2, bottom = 1.05, spring = 4.78, rise = .82;
  masonry(u, width, bottom);
  masonry(u, width, top, spring + rise);
  fit(m.ochre, profile([...arc(r, rise, spring), [-r, 5.63], [r, 5.63]], .558), u, 0, 0);
  dado(u, width);
  fit(m.pane, new THREE.PlaneGeometry(width, 4.55), u, 3.325, -.077);
  for (let i = -2; i <= 2; i++)
    box(m.brass, u + i * width / 4, (spring + bottom) / 2, i % 2 ? .034 : .077, spring - bottom, -.036, .083);
  for (let i = 1; i <= 6; i++)
    box(m.brass, u, bottom + (spring - bottom) * i / 6, width, i % 3 ? .032 : .075, -.039, .079);
  for (let i = 1; i <= 5; i++) {
    const a = i * Math.PI / 6, x = r * Math.cos(a), y = rise * Math.sin(a);
    const bar = new THREE.BoxGeometry(.035, Math.hypot(x, y), .069);
    fit(m.brass, bar.rotateZ(-Math.atan2(x, y)).translate(x / 2, spring + y / 2, 0), u, 0, -.036);
  }
  box(m.gold, u, 1.89, .11, .26, .023, .063);
  box(m.brass, u + .084, 1.92, .22, .034, .09, .073);
  for (const sign of [-1, 1]) {
    box(m.stone, u + sign * (r + .106), 2.89, .244, 3.82, 0, .754);
    box(m.ivory, u + sign * (r + .021), 2.902, .09, 3.75, .361, .14);
    box(m.gold, u + sign * (r + .145), 2.902, .041, 3.75, .382, .058);
    box(m.ivory, u + sign * (r + .113), spring, .39, .13, 0, .884);
  }
  arch(m.ivory, u, spring, r, rise, .344, .207);
  arch(m.gold, u, spring, r + .198, rise + .198, .358, .048);
  arch(m.stone, u, spring, r, rise, -.341, .22);
  fit(m.stone, profile([[-.114, 5.514], [.114, 5.514], [.176, 5.948], [-.176, 5.948]], .94), u, 0, 0);
  box(m.stone, u, .978, width + .69, .147, 0, .969);
}

function portico(wall: Wall, u: number, w: number, h: number, label: number, d: number) {
  const { m, box } = wall;
  for (const side of [-1, 1]) {
    const c = u + side * (w / 2 + .23);
    box(m.ivory, c, h / 2, .46, h, d, .29);
    box(m.porphyry, c, h / 2, .213, h - .25, d + .141, .063);
    box(m.gold, c + side * .135, h / 2, .038, h - .15, d + .144, .053);
    for (const y of [.215, h - .215]) {
      box(m.stone, c + side * .037, y, .532, .43, d, .418);
      box(m.gold, c + side * .037, y, .536, .052, d, .423);
    }
  }
  box(m.stone, u, h + .105, w + 1.32, .21, d, .52);
  box(m.gold, u, h + .219, w + 1.19, .041, d, .46);
  if (h === 6) wall.label(label, u, h + .256, w + .09, d + .304, .39);
  else wall.label(label, u, h + .493, w + .3, d + .296);
}

function maps(w: Wing, atlas: Sheet, side: 1 | -1) {
  const wall = elevation(w, 'x', 49 + side * 7, side === 1 ? -1 : 1);
  const { box, block, m } = wall;
  const top = 10.64;
  if (side === 1) block('east', -54, 84, top);
  else {
    block('west-north', -61.25, 69.5, top);
    block('west-south', -16.75, 9.5, top);
    block('west-link', -24, 5, top, 6);
  }
  let edge = -12.28;
  for (let i = 0; i < 7; i++) {
    const z = -24 - 12 * i, link = side < 0 && i === 0;
    const width = link ? 5 : 2.8;
    const end = i === 6 ? -95.72 : z + width / 2;
    const length = edge - end, center = (edge + end) / 2;
    wall.masonry(center, length, top);
    wall.dado(center, length);
    wall.picture(atlas, chartRect(i + (side < 0 ? 7 : 0)), center, 3.525, length - 1.12, 4.34);
    for (const sign of [-1, 1]) {
      const c = center + sign * (length / 2 - .197);
      box(m.cream, c, 3.53, .296, 5.025, .308, .115);
      box(m.jade, c, 3.55, .129, 4.564, .364, .044);
      for (const y of [1.12, 5.933]) box(m.ivory, c, y, .399, .18, .364, .146);
    }
    if (i !== 6) {
      if (link) {
        wall.masonry(z, width, top, 6);
        portico(wall, z, 5, 6, 2, .399);
      } else casement(wall, z, top);
    }
    edge = z - width / 2;
  }
  wall.cornice(-54, 83.47);
  if (side > 0) box(m.stone, -54, .42, 84, .84, -.309, .315);
  else {
    box(m.stone, -61.25, .42, 69.5, .84, -.309, .315);
    box(m.stone, -16.75, .42, 9.5, .84, -.309, .315);
  }
  for (const y of [6.26, 10.31, 10.57])
    box(m.stone, -54, y, 84, .18, -.309, y > 10 ? .471 : .315);
  for (let i = 0; i < 14; i++) {
    const z = -15 - 6 * i;
    box(m.shade, z, 8.23, 1.74, 2.53, -.296, .087);
    box(m.glaze, z, 8.23, 1.45, 2.22, -.347, .07);
    box(m.stone, z, 7.04, 2, .13, -.382, .29);
    box(m.stone, z, 9.48, 1.98, .2, -.374, .252);
    box(m.cream, z, 8.25, .066, 2.21, -.385, .04);
    box(m.cream, z, 8.73, 1.45, .085, -.381, .049);
  }
}

function lunette(wall: Wall, i: number) {
  const { m, box, fit, arch } = wall;
  fit(m.ochre, profile([[-7.28, 10.6], [7.28, 10.6], [0, 13.8]], .56), 49, 0, 0);
  fit(m.azure, profile(arc(6.49, 5, 6.762, 36), .1), 49, 0, .325);
  arch(m.gold, 49, 6.77, 6.17, 4.69, .407, .155);
  box(m.stone, 49, 8.81, 5.2, 3.52, .389, .16);
  wall.fit(wall.art.material, wall.art.cut(new THREE.PlaneGeometry(4.81, 3.12), sceneRect(i)), 49, 8.81, .478);
  for (const y of [7.192, 10.43]) box(m.gold, 49, y, 5.06, .121, .501, .104);
  for (const x of [46.535, 51.465]) box(m.gold, x, 8.81, .12, 3.12, .501, .104);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4 - i; j++)
        fit(m.gold, star(8, .119), 49 + d * (3.053 + i * .836), 7.414 + .867 * j, .392);
    }
  }
  wall.cornice(49, 13.436);
}

function north(w: Wing) {
  const wall = elevation(w, 'z', -96, 1);
  const { m, b, box } = wall;
  // Join the chapel's return pavement at z = -96.21, flush with both rooms.
  b.add(m.ivory, new THREE.PlaneGeometry(3.8, .21).rotateX(-Math.PI / 2), [49, 0, -96.105]);
  for (const sign of [-1, 1]) {
    const x = 49 + sign * 4.59;
    wall.masonry(x, 5.38, 10.64);
    wall.block(`chapel-jamb-${sign}`, x, 5.38, 10.64);
    wall.dado(x, 5.38);
    wall.picture(w.art, sceneRect(sign > 0 ? 6 : 1), 49 + sign * 4.61, 3.54, 3.32, 2.51);
    const col = 49 + sign * 2.45;
    box(m.stone, col, .37, .68, .74, .637, .665);
    b.turned(m.porphyry, wall.point(col, .732, .706), [0, 1, 0],
      [[.335, 0], [.33, .08], [.24, .14], [.223, 3.72], [.32, 3.85]], 18);
    for (const y of [.847, 4.54]) b.cylinder(m.gold, wall.point(col, y, .706), .308, .089, [0, 1, 0], 18);
    box(m.ivory, col, 4.737, .712, .39, .706, .762);
  }
  wall.masonry(49, 3.8, 10.64, 5);
  wall.block('chapel-lintel', 49, 3.8, 10.64, 5);
  portico(wall, 49, 3.8, 5, 1, .371);
  box(m.ivory, 49, 5.074, 5.83, .148, .656, .904);
  lunette(wall, 7);
}

function south(w: Wing) {
  const wall = elevation(w, 'z', -12, -1);
  const { m, box } = wall;
  let edge = 41.72;
  for (const x of [44.5, 49, 53.5]) {
    const end = x - 1.4;
    wall.masonry((edge + end) / 2, end - edge, 10.64);
    wall.dado((edge + end) / 2, end - edge);
    casement(wall, x, 10.64);
    edge = x + 1.4;
  }
  wall.masonry((edge + 56.28) / 2, 56.28 - edge, 10.64);
  wall.dado((edge + 56.28) / 2, 56.28 - edge);
  wall.block('piazza', 49, 14.56, 10.64);
  lunette(wall, 1);
  wall.label(0, 49, 6.356, 5.7, .646);

  const front = elevation(w, 'z', -12, 1);
  for (const x of [42.31, 46.75, 51.25, 55.69]) {
    box(m.stone, x, 5.11, .711, 10.22, -.353, .312);
    for (const y of [.62, 5.96, 9.988]) box(m.cream, x, y, .947, .346, -.431, .361);
  }
  for (const x of [44.5, 49, 53.5]) {
    box(m.cream, x, 8.27, 2.43, 2.808, -.348, .21);
    box(m.glaze, x, 8.27, 2.038, 2.442, -.449, .072);
    for (const dx of [-.53, 0, .53]) box(m.stone, x + dx, 8.27, .073, 2.45, -.49, .09);
    for (const dy of [-.6, 0, .6]) box(m.stone, x, 8.27 + dy, 2.07, .06, -.49, .08);
    front.fit(m.stone, profile([[-1.45, 9.64], [1.45, 9.64], [0, 10.14]], .264), x, 0, .407);
  }
  for (const y of [.39, 6.288, 10.25, 10.566]) box(m.stone, 49, y, 14.96, y < 1 ? .78 : .254, -.312, .663);
  for (let i = 0; i < 24; i++) box(m.cream, 42.1 + i * .6, 10.071, .256, .24, -.489, .233);
  front.label(3, 49, 11.61, 4.96, .365);
}

const spring = 6.8;

// Counter-clockwise across the inside of the ellipse, with relief towards the floor.
function barrel(u: number, d: number): Vec2 {
  const theta = (u - .5) * Math.PI;
  return [49 + (6.56 - d) * Math.sin(theta), spring + (5.1 - d) * Math.cos(theta)];
}

function vault({ b, m, art }: Wing) {
  function skin(z: number, w: number, length: number, d: number, rect: Rect) {
    const shape = new THREE.PlaneGeometry(1, 1, Math.ceil(64 * w), 1);
    const uv = shape.getAttribute('uv'), p = shape.getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      const [x, y] = barrel(.5 + (uv.getX(i) - .5) * w, d);
      p.setXYZ(i, x, y, z + (uv.getY(i) - .5) * length);
    }
    shape.computeVertexNormals();
    b.add(art.material, art.cut(shape, rect));
  }
  function rib(mat: THREE.Material, z: number, depth: number, thick: number, width: number, span = 1) {
    const segments = Math.ceil(span * 36);
    const edge = (d: number) => Array.from({ length: segments + 1 }, (_, i) =>
      barrel(.5 + (i / segments - .5) * span, d));
    b.add(mat, profile([...edge(depth), ...edge(depth + thick).reverse()], width), [0, 0, z]);
  }
  for (let i = 0; i < 7; i++) {
    const z = -18 - 12 * i;
    skin(z, 1, 12, 0, [0, 0, 1536, 960]);
    skin(z, 448 / 1536, 4.1, .025, sceneRect(i));
    for (const sign of [-1, 1]) rib(m.gold, z + sign * 2.114, .018, .077, .117, .307);
  }
  for (let i = 0; i <= 7; i++) {
    const z = i === 0 ? -12.539 : i === 7 ? -95.461 : -12 - 12 * i;
    rib(m.cream, z, -.05, .143, .438);
    rib(m.gold, z, .089, .108, .306);
    rib(m.ivory, z, .176, .061, .144);
  }
  for (const u of [23, 71, 415, 463, 1073, 1121, 1465, 1513]) {
    const [x, y] = barrel(u / 1536, .035);
    b.add(m.gold, new THREE.BoxGeometry(.059, .115, 83.27).rotateZ((.5 - u / 1536) * Math.PI), [x, y, -54]);
  }
}

function roof({ b, m }: Wing, link = false) {
  const r = link ? 4.59 : 7.61, h = link ? 1.69 : 3.35;
  const span = link ? 20 : 84.62, peak = link ? 8.8 : 13.8;
  for (const side of [-1, 1]) {
    const a = side * Math.atan2(h, r), run = Math.hypot(h, r);
    if (link) b.add(m.roof, new THREE.BoxGeometry(span, .216, run).rotateX(a), [32, peak - h / 2, -24 + side * r / 2]);
    else b.add(m.roof, new THREE.BoxGeometry(run, .216, span).rotateZ(-a), [49 + side * r / 2, peak - h / 2, -54]);
  }
  b.cylinder(m.roof, link ? [32, peak, -24] : [49, peak, -54], .191, span, link ? [1, 0, 0] : [0, 0, 1], 12);
}

// A cut-stone pavement rather than a stretched checker texture. The two strips
// land on the same plane and run to the door axes, with no threshold geometry.
function floor({ b, m, s }: Wing, link = false) {
  const n = link ? 4 : 6, count = link ? 20 : 60, pitch = link ? 1 : 1.4;
  const half = link ? 4 : 7, run = count * pitch / 2, center = n * pitch / 2;
  const grout = s.finish('stone', '#807161');
  const parts = new Map<THREE.Material, number[]>();
  function slab(mat: THREE.Material, ...points: Vec2[]) {
    const vertices = parts.get(mat) ?? [];
    for (let i = 1; i < points.length - 1; i++) {
      for (const [u, v] of [points[0], points[i + 1], points[i]]) {
        if (link) vertices.push(32 + v, 0, -24 - u);
        else vertices.push(49 + u, 0, -54 + v);
      }
    }
    parts.set(mat, vertices);
  }
  function tiles(x: number, z: number, w: number, h: number, color: THREE.Material) {
    const l: Vec2 = [x, z + h / 2], r: Vec2 = [x + w, z + h / 2];
    const a: Vec2 = [x + w / 2, z], c: Vec2 = [x + w / 2, z + h];
    const edge = [a, r, c, l];
    const inner: Vec2[] = [[a[0], z + .008], [x + w - .008, r[1]], [c[0], z + h - .008], [x + .008, l[1]]];
    slab(color, ...inner);
    for (let i = 0; i < 4; i++) slab(grout, edge[i], edge[(i + 1) % 4], inner[(i + 1) % 4], inner[i]);
    slab(m.ivory, [x, z], a, l);
    slab(m.ivory, [x + w, z], r, a);
    slab(m.ivory, [x + w, z + h], c, r);
    slab(m.ivory, [x, z + h], l, c);
  }
  const winds = link ? [] : [12, 30, 48];
  for (const station of winds) {
    const z = station * pitch - run;
    function polar(i: number, r: number): Vec2 {
      const angle = i * Math.PI / 16, c = Math.cos(angle), s = Math.sin(angle);
      const span = r || pitch / Math.max(Math.abs(c), Math.abs(s));
      return [c * span, z + s * span];
    }
    const tip = (i: number) => polar(i, i % 2 ? .354 : i % 4 ? .793 : 1.095);
    for (let i = 0; i < 32; i++) {
      const j = i + 1;
      const ring = (mat: THREE.Material, a: number, c: number) =>
        slab(mat, polar(i, a), polar(i, c), polar(j, c), polar(j, a));
      ring(m.ivory, 1.33, 0);
      ring(m.jade, 1.247, 1.33);
      ring(i % 2 ? m.rose : m.porphyry, 1.14, 1.247);
      slab(m.ivory, tip(i), polar(i, 1.14), polar(j, 1.14), tip(j));
      slab(i % 2 ? m.porphyry : m.jade, [0, z], tip(i), tip(j));
    }
  }
  for (let j = 0; j < count; j++) {
    const z = j * pitch - run;
    for (let i = 0; i < n; i++) {
      if ((i === 2 || i === 3) && (winds.includes(j) || winds.includes(j + 1))) continue;
      tiles(i * pitch - center, z, pitch, pitch, m.rose);
    }
    for (const sign of [-1, 1]) {
      const start = sign > 0 ? center + .86 : .43 - half;
      tiles(start, z, half - center - 1.29, pitch, m.porphyry);
    }
  }
  for (const sign of [-1, 1]) {
    const border = (mat: THREE.Material, a: number, c: number) => {
      const x0 = sign > 0 ? a : -c, x1 = sign > 0 ? c : -a;
      slab(mat, [x0, -run], [x1, -run], [x1, run], [x0, run]);
    };
    border(m.jade, center, center + .088);
    border(m.ivory, center + .088, center + .26);
    border(m.porphyry, center + .26, center + .58);
    border(m.ivory, center + .58, center + .717);
    border(m.jade, center + .717, center + .86);
    border(m.jade, half - .43, half);
  }
  for (const [mat, vertices] of parts) {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(vertices.length / 3 * 2), 2));
    shape.computeVertexNormals();
    b.add(mat, shape);
  }
}

function conch(wall: Wall, x: number) {
  const shell = new THREE.PlaneGeometry(1, 1, 45, 3);
  const p = shell.getAttribute('position'), uv = shell.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const a = Math.PI * (1 - uv.getX(i)), r = .08 + .9 * uv.getY(i);
    const flute = .037 * Math.cos(a * 30);
    p.setXYZ(i, r * Math.cos(a), r * (1.14 + flute) * Math.sin(a), r * (.053 + flute));
  }
  shell.computeVertexNormals();
  wall.fit(wall.m.cream, shell, x, 4.07, .371);
  wall.fit(wall.m.gold, new THREE.CircleGeometry(.177, 14), x, 4.07, .442);
}

function vestibule(w: Wing) {
  const { m, b } = w;
  floor(w, true);
  roof(w, true);
  for (const sign of [-1, 1] as const) {
    const wall = elevation(w, 'z', -24 - sign * 4, sign);
    wall.block(`statues-${sign}`, 31.86, 19.72, 7.3);
    wall.cornice(31.86, 19.72);
    for (const y of [.41, 6.38, 7.12]) wall.box(m.stone, 31.86, y, 19.72, y < 1 ? .82 : .227, -.306, .44);
    for (const x of [26, 32, 38]) casement(wall, x, 7.3, 2.26);
    let start = 22;
    for (let i = 0; i < 4; i++) {
      const end = i === 3 ? 41.72 : 26 + i * 6 - 1.13;
      const x = (start + end) / 2, width = end - start;
      wall.masonry(x, width, 7.3);
      wall.dado(x, width);
      wall.fit(m.azure, profile([[-1.05, 1.025], [1.05, 1.025], ...arc(1.05, 1.24, 4.07)], .085), x, 0, .316);
      wall.arch(m.ivory, x, 4.07, 1.05, 1.24, .369, .157);
      wall.arch(m.gold, x, 4.07, 1.207, 1.397, .357, .046);
      conch(wall, x);
      for (const dir of [-1, 1]) {
        wall.box(m.ivory, x + dir * 1.128, 2.54, .157, 3.07, .369, .14);
        wall.box(m.gold, x + dir * 1.23, 2.54, .046, 3.07, .357, .14);
      }
      antiquity(w.s, b, w.art, i + (sign > 0 ? 0 : 4), x, -24 - sign * 2.668, sign);
      start = end + 2.26;
    }
  }
  portico(elevation(w, 'x', 22, 1), -24, 5, 6, 2, .128);
  portico(elevation(w, 'x', 42, -1), -24, 5, 6, 0, .377);
  b.box(m.azure, [31.86, 6.925, -24], [19.72, .248, 7.44]);
  for (let i = 0; i < 9; i++) {
    const x = 22.11 + i * 2.41;
    b.box(m.cream, [x, 6.701, -24], [.224, .287, 7.43]);
    b.box(m.gold, [x, 6.555, -24], [.111, .089, 7.44]);
    if (i === 8) continue;
    for (const z of [-26.31, -24, -21.69]) {
      b.cylinder(m.cream, [x + 1.205, 6.749, z], .914, .156, [0, 1, 0], 8);
      b.cylinder(m.gold, [x + 1.205, 6.657, z], .708, .109, [0, 1, 0], 8);
      b.cylinder(m.porphyry, [x + 1.205, 6.602, z], .574, .09, [0, 1, 0], 8);
      b.cylinder(m.gold, [x + 1.205, 6.528, z], .126, .119, [0, 1, 0], 8, .273);
      b.add(m.cream, star(16, .526).rotateX(Math.PI / 2), [x + 1.205, 6.55, z]);
    }
  }
  for (const z of [-25.155, -22.845]) {
    b.box(m.cream, [31.86, 6.701, z], [19.72, .297, .212]);
    b.box(m.gold, [31.86, 6.549, z], [19.72, .086, .096]);
  }
}

export function buildMuseums(s: Studio) {
  const w: Wing = { s, b: new DressingBatch(), m: palette(s), art: vaultPaint(s.high) };
  const atlas = cartography(s.high);
  floor(w);
  vault(w);
  roof(w);
  maps(w, atlas, 1);
  maps(w, atlas, -1);
  north(w);
  south(w);
  w.b.finish(s.root, 'Musei • Galleria delle Carte Geografiche');
  vestibule(w);
  w.b.finish(s.root, 'Musei • Antiquarium');
  court(s);
}
