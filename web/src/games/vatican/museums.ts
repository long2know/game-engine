import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import { position, type Studio } from './art';
import { antiquity, herm } from './museums-antiquities';
import { buildCandelabra } from './museums-candelabra';
import { court } from './museums-court';
import { buildLibrary } from './museums-library';
import { cartography, type Cartography, chartRect, detail, portRect } from './museums-maps';
import type { Rect, Sheet } from './museums-paint';
import { pavement } from './museums-paving';
import { buildTapestries } from './museums-tapestries';
import { legends, spring, titleRect, vault, vaultPaint } from './museums-vault';
import { level, wing } from './route';
import type { Surfaces } from './surfaces';

// Local +Z points south on the visitor route, +X east towards the Belvedere.
const west = 46, east = 52, southEnd = -16.5, northEnd = -136.5;
const bay = 7.5, sill = .85, head = 4.45, eaves = 7.66;
const opening = 1.86, link = 3;

function palette(s: Studio) {
  const pane = s.finish('glass', '#d0e5ef').clone();
  pane.transparent = true;
  pane.opacity = .16;
  pane.depthWrite = false;
  pane.side = THREE.DoubleSide;
  pane.forceSinglePass = true;
  const fillet = s.finish('gold').clone();
  fillet.name = 'Musei · gilded cove';
  fillet.emissive.setRGB(.74, .397, .115);
  return {
    pane, fillet, gold: s.finish('gold'), ochre: s.finish('plaster', '#d4ab78'), cream: s.finish('plaster'),
    ivory: s.finish('marble'), jade: s.finish('marble', '#455b52'),
    stone: s.finish('stone'), brass: s.finish('bronze'), walnut: s.finish('wood'), roof: s.finish('roof'),
    azure: s.finish('plaster', '#47687a'), sash: s.finish('wood', '#fff9eb'), iron: s.finish('paint', '#292733'),
    braid: s.finish('cloth', '#d7b876'),
  };
}

type Wing = { s: Studio; b: DressingBatch; m: ReturnType<typeof palette>; art: Sheet; atlas: Cartography };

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

// U runs in world X or Z. Positive reveal depth always points into the building.
function elevation(wing: Wing, axis: 'x' | 'z', coord: number, inward: 1 | -1) {
  const { s, b, m, art, atlas } = wing;
  const yaw = axis === 'x' ? inward * Math.PI / 2 : inward > 0 ? 0 : Math.PI;
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const point = (u: number, y: number, d = 0): Vec3 => axis === 'x'
    ? [coord + inward * d, y, u] : [u, y, coord + inward * d];
  const size = (w: number, h: number, d: number): Vec3 => axis === 'x' ? [d, h, w] : [w, h, d];
  const box = (mat: THREE.Material, u: number, y: number, w: number, h: number, d: number, depth: number) =>
    b.box(mat, point(u, y, d), size(w, h, depth));
  const block = (id: string, u: number, w: number, top: number, bottom = 0) =>
    s.solid(`musei-${id}`, point(u, (bottom + top) / 2), size(w, top - bottom, .8));
  const fit = (mat: THREE.Material, geo: THREE.BufferGeometry, u: number, y: number, d: number) =>
    b.add(mat, geo, point(u, y, d), q);
  const image = (sheet: Sheet, rect: Rect, u: number, y: number, w: number, h: number, d = .32) =>
    fit(sheet.material, sheet.cut(new THREE.PlaneGeometry(w, h), rect), u, y, d);
  function label(i: number, u: number, y: number, w: number, d: number, h = w / 8) {
    box(m.gold, u, y, w + .12, h + .077, d, .075);
    image(art, titleRect(i), u, y, w, h, d + .045);
  }
  function masonry(u: number, w: number, top: number, bottom = 0, material = m.ochre) {
    box(material, u, (bottom + top) / 2, w, top - bottom, 0, .56);
  }
  function dado(u: number, w: number) {
    box(m.jade, u, .092, w, .184, .32, .15);
    box(m.ivory, u, .184, w, .052, .343, .122);
    image(atlas.ends, detail.dado, u, .385, w, .404);
    box(m.ivory, u, .592, w, .068, .35, .142);
    box(m.gold, u, .637, w, .023, .338, .078);
  }
  function cornice(u: number, w: number, y = spring) {
    box(m.cream, u, y - .306, w, .058, .331, .144);
    box(m.gold, u, y - .26, w, .037, .353, .096);
    const n = Math.max(1, Math.round(w / 2.5));
    for (let i = 0; i < n; i++)
      image(atlas.ends, detail.cornice, u + ((i + .5) / n - .5) * w, y - .152, w / n, .206, .372);
    box(m.ivory, u, y - .06, w, .063, .362, .182);
    box(m.fillet, u, y - .012, w, .047, .39, .141);
  }
  return { ...wing, point, box, block, fit, image, label, masonry, dado, cornice };
}

type Wall = ReturnType<typeof elevation>;

function casement(wall: Wall, u: number, width = opening, top = head, wallHeight = eaves) {
  const { m, box, fit, atlas, masonry } = wall;
  const r = width / 2, h = top - sill, y = (top + sill) / 2;
  masonry(u, width, sill);
  masonry(u, width, wallHeight, top);
  wall.dado(u, width);
  box(m.ivory, u, .756, width + .14, .187, .024, .83);
  box(m.ivory, u, top + .054, width + .11, .109, 0, .684);
  fit(atlas.ends.material, atlas.ends.cut(new THREE.PlaneGeometry(.375, width), detail.grisaille)
    .rotateZ(Math.PI / 2), u, top + .246, .32);
  fit(atlas.ends.material, atlas.ends.cut(new THREE.PlaneGeometry(.55, width), detail.soffit)
    .rotateZ(Math.PI / 2).rotateX(Math.PI / 2), u, top - .009, 0);
  for (const sign of [-1, 1]) {
    const edge = u + sign * r;
    box(m.stone, edge, y, .083, h + .09, -.168, .402);
    box(m.ivory, edge, y, .095, h + .117, .312, .102);
    box(m.gold, edge + sign * .046, y, .019, h + .104, .362, .04);
    const reveal = new THREE.PlaneGeometry(.519, h).rotateY(-sign * Math.PI / 2)
      .translate(sign * (r - .048), 0, 0);
    fit(atlas.ends.material, atlas.ends.cut(reveal, detail.jamb), u, y, .044);
  }
  // The two light-painted leaves open into the deep reveals. The actual
  // courtyard, not an opaque photograph, remains visible through the panes.
  for (const side of [-1, 1]) {
    const angle = side * .56, w = r - .066;
    function leaf(mat: THREE.Material, geometry: THREE.BufferGeometry, x: number, level: number) {
      geometry.translate(-side * x, 0, 0).rotateY(angle).translate(side * w, 0, 0);
      fit(mat, geometry, u, level, -.237);
    }
    leaf(m.pane, new THREE.PlaneGeometry(w, h), w / 2, y);
    for (const x of [0, w]) leaf(m.sash, new THREE.BoxGeometry(.054, h, .069), x, y);
    for (let j = 0; j <= 5; j++)
      leaf(m.sash, new THREE.BoxGeometry(w, j === 0 || j === 5 ? .112 : .036, .062), w / 2, sill + j * h / 5);
    leaf(m.brass, new THREE.BoxGeometry(.045, .16, .077), w, y - .15);
  }
}

function portico(wall: Wall, u: number, w: number, h: number, title: number, d: number) {
  const { m, box } = wall;
  const band = h === 6 ? .446 : .188;
  for (const side of [-1, 1]) {
    const c = u + side * (w + band) / 2;
    box(m.ivory, c, h / 2, band, h, d, .181);
    box(m.walnut, c, h / 2, band * .63, h - .147, d + .089, .038);
    box(m.gold, c + side * .38 * band, h / 2, .024, h - .111, d + .091, .045);
    for (const y of [.136, h - .136]) {
      box(m.stone, c, y, band + .089, .272, d, .282);
      box(m.gold, c, y, band + .096, .029, d, .287);
    }
  }
  box(m.stone, u, h + .081, w + 2 * band + .168, .162, d, .379);
  box(m.gold, u, h + .174, w + 2 * band + .12, .042, d, .347);
  wall.label(title, u, h + .398, w + .088, d + .119, Math.min(.372, w / 8));
}

// Face the other side of the reducing jambs, where the adjoining room has a
// considerably larger opening. The inner dimensions match the solid boxes.
function returns(wall: Wall, u: number, w: number, h: number, outer: number, top: number) {
  const { box, m, atlas } = wall;
  const pier = (outer - w) / 2;
  for (const side of [-1, 1]) {
    const x = u + side * (w + pier) / 2;
    box(m.ivory, x, h / 2, pier, h, .308, .043);
    box(m.stone, x, h / 2, pier * .72, h - .45, .337, .042);
    box(m.gold, x, h / 2, pier * .58, h - .51, .363, .021);
    wall.image(atlas.ends, detail.grisaille, x, h / 2, pier * .526, h - .564, .382);
    for (const y of [.133, h - .133]) box(m.jade, x, y, pier + .02, .258, .324, .114);
  }
  box(m.ivory, u, (h + top) / 2, outer, top - h, .308, .043);
  box(m.stone, u, h + .117, outer, .21, .366, .137);
  wall.image(atlas.ends, detail.cornice, u, h + .37, outer, .32, .357);
  box(m.gold, u, h + .536, outer, .037, .369, .064);
}

function port(wall: Wall, i: number, u: number, w: number) {
  const { box, m, atlas } = wall;
  wall.masonry(u, w, eaves);
  wall.dado(u, w);
  wall.image(atlas.ends, portRect(i), u, 2.759, w, 4.256);
  for (const sign of [-1, 1]) box(m.gold, u + sign * (w - .033) / 2, 2.76, .034, 4.25, .333, .05);
}

function guards(wall: Wall, u: number, width: number, side: number, i: number) {
  const { s, b, m, box, point } = wall;
  const r = width * .5 - .24;
  for (const d of [-1, 1]) {
    const pos = u + d * r;
    box(m.iron, pos, .018, .121, .036, .854, .336);
    box(m.iron, pos, .44, .028, .852, .854, .029);
    box(m.iron, pos, .861, .047, .054, .854, .052);
    const [x, , z] = point(pos, 0, .51);
    herm(s, b, wall.atlas.ends, 2 * i + Number(d > 0), x, z, side);
  }
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(...point(u - r, .844, .854)), new THREE.Vector3(...point(u, .281, .854)),
    new THREE.Vector3(...point(u + r, .844, .854)));
  b.add(m.braid, new THREE.TubeGeometry(curve, 16, .013, 5));
  s.solid(`musei-cord-${side}-${i}`, point(u, .425, .854), [.036, .85, 2 * r]);
}

function maps(w: Wing, side: 1 | -1) {
  const wall = elevation(w, 'x', side < 0 ? west - .32 : east + .32, side < 0 ? 1 : -1);
  const { atlas, box, block, m } = wall;
  const sheet = side < 0 ? atlas.west : atlas.east;
  const middle = (southEnd + northEnd) / 2, length = southEnd - northEnd;
  block(side === 1 ? 'east' : 'west', middle, length, eaves);
  const inset = 1.585;
  port(wall, side < 0 ? 3 : 2, southEnd - inset / 2, inset);
  port(wall, side < 0 ? 4 : 7, northEnd + inset / 2, inset);
  let edge = southEnd - inset;
  for (let i = 0; i < 16; i++) {
    const z = southEnd - (i + 1) * bay;
    const width = opening;
    const end = i === 15 ? northEnd + inset : z + width / 2;
    const span = edge - end, u = (edge + end) / 2;
    wall.masonry(u, span, eaves);
    wall.dado(u, span);
    wall.image(sheet, chartRect(i), u, 2.759, span, 4.256);
    for (const sign of [-1, 1]) {
      const c = u + sign * span * .405;
      box(m.gold, c, 2.39, .028, 3.51, .334, .049);
      box(m.cream, c + sign * .046, 2.39, .038, 3.51, .321, .042);
    }
    box(m.gold, u, 4.151, span * .812, .022, .33, .038);
    guards(wall, u, span, side, i);
    if (i < 15) casement(wall, z);
    edge = z - width / 2;
  }
  wall.cornice(middle, length);
  for (const y of [7.362, 7.583]) box(m.stone, middle, y, length, .156, -.301, .286);
  box(m.stone, middle, 4.675, length, .156, -.301, .286);
}

function lunette(wall: Wall) {
  const { fit, atlas, m } = wall;
  fit(m.ochre, profile([[-3.6, eaves], [3.6, eaves], [0, 9.65]], .554), 49, 0, 0);
  const surface = new THREE.PlaneGeometry(1, 1, 48, 16);
  const p = surface.getAttribute('position'), uv = surface.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const x = 2 * uv.getX(i) - 1, y = uv.getY(i) * Math.sqrt(1 - x * x);
    const relief = .111 * Math.exp(-9 * (x * x + (y - .42) ** 2));
    p.setXYZ(i, 3 * x, spring + 3 * y, relief);
    uv.setY(i, y);
  }
  surface.computeVertexNormals();
  fit(atlas.ends.material, atlas.ends.cut(surface, detail.arms), 49, 0, .333);
  fit(m.gold, new THREE.TorusGeometry(2.914, .044, 6, 40, Math.PI), 49, spring, .37);
  wall.cornice(49, 6);
}

function ends(w: Wing) {
  for (const [z, sign, name, titles] of [
    [northEnd, 1, 'tapestries', [6, 5]], [southEnd, -1, 'stair', [0, 1]],
  ] as const) {
    const inside = elevation(w, 'z', z, sign), outside = elevation(w, 'z', z, sign > 0 ? -1 : 1);
    for (const [i, dir] of [-1, 1].entries()) {
      port(inside, titles[i], 49 + dir * 2.075, 1.85);
      inside.masonry(49 + dir * 3.31, .62, eaves);
      inside.block(`${name}-jamb-${dir}`, 49 + dir * 2.375, 2.45, eaves);
    }
    inside.masonry(49, 2.3, eaves, 3.4);
    inside.block(`${name}-lintel`, 49, 2.3, eaves, 3.4);
    portico(inside, 49, 2.3, 3.4, sign > 0 ? 2 : 1, .387);
    inside.image(w.atlas.ends, detail.dado, 49, 4.471, 2.3, .796);
    returns(outside, 49, 2.3, 3.4, 6.4, eaves);
    outside.label(0, 49, 4.391, 3.14, .39);
    lunette(inside);
  }
  const south = elevation(w, 'z', southEnd, -1);
  south.fit(w.atlas.ends.material, w.atlas.ends.cut(new THREE.PlaneGeometry(.85, 1.62), detail.urban)
    .rotateZ(-Math.PI / 2), 49, 4.48, .365);
}

function roof({ b, m }: Wing, passage = false) {
  const r = passage ? 4.59 : 3.96, h = passage ? 1.69 : 2.095;
  const span = passage ? 23.53 : 120.93, peak = passage ? 8.8 : 9.65;
  const center = (southEnd + northEnd) / 2;
  for (const side of [-1, 1]) {
    const a = side * Math.atan2(h, r), run = Math.hypot(h, r);
    if (passage) b.add(m.roof, new THREE.BoxGeometry(span, .216, run).rotateX(a), [33.75, peak - h / 2, -24 + side * r / 2]);
    else b.add(m.roof, new THREE.BoxGeometry(run, .216, span).rotateZ(-a), [49 + side * r / 2, peak - h / 2, center]);
  }
  b.cylinder(m.roof, passage ? [33.75, peak, -24] : [49, peak, center], .153, span, passage ? [1, 0, 0] : [0, 0, 1], 10);
}

function niche(wall: Wall, x: number) {
  const { m, fit, box } = wall;
  fit(m.azure, profile([[-1.05, .66], [1.05, .66], ...arc(1.05, 1.24, 4.07)], .085), x, 0, .327);
  const rim = arc(1.05, 1.24, 4.07).concat(arc(1.206, 1.396, 4.07).reverse());
  fit(m.ivory, profile(rim, .14), x, 0, .369);
  const shell = new THREE.PlaneGeometry(1, 1, 45, 3);
  const p = shell.getAttribute('position'), uv = shell.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const a = Math.PI * (1 - uv.getX(i)), r = .08 + .9 * uv.getY(i);
    const flute = .037 * Math.cos(a * 30);
    p.setXYZ(i, r * Math.cos(a), r * (1.14 + flute) * Math.sin(a), r * (.053 + flute));
  }
  shell.computeVertexNormals();
  fit(m.cream, shell, x, 4.07, .389);
  fit(m.gold, new THREE.CircleGeometry(.177, 14), x, 4.07, .442);
  for (const dir of [-1, 1]) {
    box(m.ivory, x + dir * 1.128, 2.36, .157, 3.42, .369, .14);
    box(m.gold, x + dir * 1.23, 2.36, .046, 3.42, .357, .14);
  }
}

function vestibule(w: Wing) {
  const { m, b, s, atlas } = w;
  s.solid('Sculpture passage pavement', [34, -.2, -24], [24.03, .4, 8]);
  pavement(s, b, 0, true);
  roof(w, true);
  for (const sign of [-1, 1] as const) {
    const wall = elevation(w, 'z', -24 - sign * 4, sign);
    wall.block(`statues-${sign}`, 33.7, 23.4, 7.3);
    wall.cornice(33.7, 23.4, 6.766);
    for (const y of [.41, 6.38, 7.12]) wall.box(m.stone, 33.7, y, 23.4, y < 1 ? .82 : .227, -.306, .44);
    for (const x of [27, 34, 41]) casement(wall, x, 2.26, 5.862, 7.3);
    let start = 22;
    for (let i = 0; i < 4; i++) {
      const end = i === 3 ? 45.4 : 27 + i * 7 - 1.13;
      const x = (start + end) / 2, width = end - start;
      wall.masonry(x, width, 7.3);
      wall.dado(x, width);
      niche(wall, x);
      antiquity(s, b, w.art, i + (sign > 0 ? 0 : 4), x, -24 - sign * 2.668, sign);
      start = end + 2.26;
    }
  }
  const entry = elevation(w, 'x', 22.29, 1);
  for (const side of [-1, 1]) {
    entry.masonry(-24 + side * 3.75, 2.5, 6, 0, m.stone);
    entry.block(`entry-${side}`, -24 + side * 3.75, 2.5, 6);
  }
  entry.masonry(-24, 8, 7.3, 6, m.stone);
  entry.block('entry-lintel', -24, 5, 7.3, 6);
  returns(elevation(w, 'x', 22.29, -1), -24, 5, 6, 8, 7.3);
  const exit = elevation(w, 'x', west - .32, -1);
  portico(exit, -24, link, 4.2, 3, .377);
  exit.masonry(-24, 8, 7.3, 4.2);
  exit.block('court-lintel', -24, 8, 7.3, 4.2);
  for (const side of [-1, 1]) {
    exit.masonry(-24 + side * 2.75, 2.5, 4.2);
    exit.block(`court-jamb-${side}`, -24 + side * 2.75, 2.5, 4.2);
    exit.image(atlas.ends, detail.figures, -24 + side * 2.689, 2.59, 1.827, 4.345);
    exit.dado(-24 + side * 2.689, 2.03);
  }
  exit.cornice(-24, 7.44, 6.766);
  b.box(m.cream, [33.7, 6.882, -24], [23.4, .248, 7.44]);
  for (let i = 0; i < 8; i++) {
    const x = 22 + (i + .5) * 23.4 / 8;
    for (const z of [-26.32, -24, -21.68]) {
      const coffer = atlas.ends.cut(new THREE.PlaneGeometry(2.14, 2.78), z === -24 ? detail.history : detail.figures);
      b.add(atlas.ends.material, coffer.rotateZ(Math.PI / 2).rotateX(Math.PI / 2), [x, 6.73, z]);
    }
    b.box(m.gold, [x + 1.41, 6.681, -24], [.082, .148, 7.44]);
  }
  for (const z of [-25.155, -22.845]) {
    b.box(m.cream, [33.7, 6.701, z], [23.4, .297, .212]);
    b.box(m.gold, [33.7, 6.549, z], [23.4, .086, .096]);
  }
}

export async function buildMuseums(site: Studio, surfaces: Surfaces) {
  const along = (x: number) => position(site, [x, level.second, wing.axis], 1, 1, -Math.PI / 2);
  const s = position(along(wing.maps), [-49, 0, -northEnd]);
  const [atlas, ceiling] = await Promise.all([
    cartography(s.high), vaultPaint(s.high), buildTapestries(along(wing.tapestries)),
  ]);
  const w: Wing = { s, b: new DressingBatch(), m: palette(s), art: legends(s.high), atlas };
  s.solid('Gallery of Maps pavement', [49, -.2, (southEnd + northEnd) / 2], [6, .4, 120.03]);
  pavement(s, w.b, southEnd);
  vault(w.b, ceiling, w.m.gold, southEnd);
  roof(w);
  maps(w, 1);
  maps(w, -1);
  ends(w);
  w.b.finish(s.root, 'Musei • Galleria delle Carte Geografiche');
  const passage = position(site, [383, level.first, 6]);
  vestibule({ ...w, s: passage });
  w.b.finish(passage.root, 'Musei • Sculpture passage');
  buildCandelabra(along(wing.candelabra), w.art);
  buildLibrary(position(site, [wing.south, level.first, wing.axis], 1, 1, Math.PI / 2), surfaces);
  court(position(site, [0, level.street, 0]));
}
