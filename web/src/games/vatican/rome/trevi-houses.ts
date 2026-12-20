import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { sheet, strand } from '../basilica-masonry';
import type { Rect } from '../museums-paint';
import { point, sides } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { Pattern, strut } from './furnishings-mesh';
import { trevi } from './sites';
import { address, atlas, fanlight, housePaint, pane, shop, shopGlass, sign, slats, white } from './trevi-house-paint';
import { buildWindowBoxes } from './window-boxes';

type Style = 'sand' | 'arcate' | 'segatori' | 'stamperia' | 'rosa';
interface Edge {
  a: Vec2;
  b: Vec2;
  roof: number;
  tile: Rect;
  houses: [start: number, style: Style, bays: number][];
}

// Surveyed edges in streets.json order, not chords across the mouths of the
// lanes. Roof levels include the high point of each block, relative to Trevi.
const edges: Edge[] = [
  { a: [-142, 2310], b: [-167.6, 2320.8], roof: 21.254, tile: [0, 0, 800, 640],
    houses: [[0, 'sand', 2], [5.48, 'arcate', 4], [19.37, 'segatori', 2]] },
  { a: [-153.7, 2371.8], b: [-117.7, 2367.8], roof: 18.653, tile: [800, 0, 1040, 640],
    houses: [[0, 'stamperia', 8]] },
  { a: [-170.5, 2328.2], b: [-167.2, 2335.5], roof: 24.354, tile: [0, 640, 240, 704],
    houses: [[0, 'rosa', 2]] },
  { a: [-167.2, 2335.5], b: [-166.6, 2339.7], roof: 24.354, tile: [240, 640, 128, 704],
    houses: [[0, 'rosa', 1]] },
  { a: [-166.6, 2339.7], b: [-167.6, 2361.2], roof: 24.354, tile: [368, 640, 624, 704],
    houses: [[0, 'rosa', 5]] },
];

// BlockBatch still supplies the wall, roof and collision behind this dressing.
export function treviFront(x: number, z: number) {
  return edges.some(({ a, b }) => Math.abs(x * 2 - a[0] - b[0]) < .01 && Math.abs(z * 2 - a[1] - b[1]) < .01);
}

interface Elevation {
  lime: string;
  wood: number;
  width: number;
  rows: [sill: number, height: number][];
  bands: number[];
  shops: number[];
}
const styles: Record<Style, Elevation> = {
  sand: { lime: '#ddc9af', wood: 0x865548, width: 1.1, rows: [[4.7, 2.29], [9, 2.09], [13.28, 1.76], [17.4, 1.7]],
    bands: [4.43, 8.76, 16.77], shops: [1, 5] },
  arcate: { lime: '#ed935f', wood: 0x56636a, width: 1.32, rows: [[5.08, 2.57], [9.46, 2.16], [13.8, 1.52], [17.42, 2]],
    bands: [4.86, 9.27, 17.16], shops: [2, 5, 3, 4] },
  segatori: { lime: '#d99055', wood: 0x513a32, width: 1.42, rows: [[4.55, 2.24], [9.11, 2.08], [13.32, 1.99], [17.15, 2.08]],
    bands: [4.38, 8.93, 13.13, 16.89], shops: [0, 2] },
  stamperia: { lime: '#e57e4f', wood: 0x8c9699, width: 1.34, rows: [[4.64, 1.26], [7.53, 2.14], [11.39, 2.11], [15.38, 2.12]],
    bands: [6.33, 11.18, 15.09], shops: [3, 1, 0, 5, 4, 1, 2, 5] },
  rosa: { lime: '#efc8ad', wood: 0x694839, width: 1.42, rows: [[5.52, 2.64], [10.66, 2.52], [15.54, 2.3], [20.38, 1.98]],
    bands: [5.31, 10.46, 19.93], shops: [0, 3, 5, 1, 4] },
};
const cream = 0xf2e3cb, stone = 0xdac6ad, shadow = 0x947d68, iron = 0x393833;

interface Parts {
  high: boolean;
  paint: ReturnType<typeof housePaint>;
  details: Pattern;
  blocks: { at: Vec3; size: Vec3; yaw: number; color: number }[];
  sills: { at: Vec3; yaw: number; width: number }[];
}

function wall(parts: Parts, { a, b, roof }: Edge) {
  const width = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const origin = point([0, 0, 0], -trevi.turn)(b[0] - trevi.x, 0, b[1] - trevi.z);
  const yaw = Math.atan2(b[1] - a[1], a[0] - b[0]) - trevi.turn;
  const p = point(origin, yaw);
  const piece = (tile: Rect, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, color = 0xffffff) =>
    parts.details.add(tile, g.rotateY(yaw), p(x, y, z), color);
  const panel = (tile: Rect, x: number, y: number, z: number, w: number, h: number) =>
    piece(tile, new THREE.PlaneGeometry(w, h), x, y, z);
  const box = (color: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
    parts.blocks.push({ at: p(x, y, z), size: [w, h, d], yaw, color });
  const rod = (a: Vec3, b: Vec3, r: number, color = iron) => piece(white, strut(a, b, r, r, 6), 0, 0, 0, color);
  const wire = (points: Vec3[], r = .012) => piece(white, strand(points, r, 12, 4), 0, 0, 0, iron);
  return { ...parts, width, roof, piece, panel, box, rod, wire, p, yaw };
}
type Wall = ReturnType<typeof wall>;

function oculus({ piece, box }: Wall, x: number, y: number, z = 0) {
  piece(white, new THREE.CircleGeometry(.55, 24).scale(.85, 1, 1), x, y, z + .066, 0x484443);
  piece(white, new THREE.RingGeometry(.45, .62, 24).scale(.85, 1, 1), x, y, z + .098, cream);
  piece(white, new THREE.RingGeometry(.43, .48, 24).scale(.85, 1, 1), x, y, z + .114, shadow);
  box(stone, x, y, z + .1, .044, .91, .043);
}

function windowBay(f: Wall, style: Style, x: number, row: number, bay: number) {
  const { paint, piece, panel, box } = f, design = styles[style];
  const [sill, h] = design.rows[row], top = sill + h, y = sill + h / 2;
  const ornate = style === 'arcate' || style === 'rosa' || style === 'stamperia' && row === 1;
  const w = design.width - (style === 'arcate' && row > 1 ? .27 : 0);
  const k = row * 7 + bay * 5 + Math.floor(x * 3.7);
  paint.shade(x, sill - .13, w + .48, h + .32, .43);
  panel(pane(k % 6), x, y, .031, w, h);
  for (const side of sides) {
    box(stone, x + side * (w / 2 + .068), y, .071, .138, h, .118);
    if (ornate) box(cream, x + side * (w / 2 + .153), y, .093, .045, h, .123);
  }
  box(cream, x, sill - .062, .147, w + .48, .125, .28);
  if (row < 3 && k % 9 !== 2 && (k * 13 + bay) % 5 < 2) {
    f.sills.push({ at: f.p(x, sill, .072), yaw: f.yaw, width: w });
  }
  box(stone, x, top + .069, .08, w + .31, .14, .141);
  if (ornate && row < 3) {
    box(shadow, x, top + .186, .112, w + .426, .096, .22);
    box(cream, x, top + .268, .158, w + .61, .115, .298);
    if (style === 'arcate' && row === 1 || style === 'rosa' && row === 2) {
      piece(white, new THREE.RingGeometry(.68, 1, 14, 1, 0, Math.PI).scale(.94, .38, 1), x, top + .28, .19, cream);
      box(stone, x, top + .49, .137, .21, .42, .226);
    }
  }
  if (style === 'arcate' && row < 2) return;
  // Hinge each leaf at its own jamb. A closed pair meets in the middle;
  // half-open shutters stand off the wall and read edge-on down the street.
  for (const side of sides) {
    const closed = k % 9 === 2 || (k + side) % 13 === 0 || style === 'sand' && row === 1;
    const dir = closed ? -side : side, leaf = w * .496;
    const angle = row < 3 && (k + side) % 8 === 1 ? .88 : .033 + .047 * ((k + side + 7) % 5);
    const u = x + side * (w / 2 + .012) + dir * leaf * .5 * Math.cos(angle);
    const z = .179 + leaf * .5 * Math.sin(angle);
    if (!closed) paint.shade(u, sill + .01, leaf, h - .02, .17);
    piece(slats, new THREE.BoxGeometry(leaf, h - .032, .066).rotateY(-dir * angle), u, y, z, design.wood);
  }
}

function awning(f: Wall, x: number, width: number, top: number, shop: number) {
  const colours = [0x97614a, 0x445147, 0x8b4841, 0x605448, 0x586577];
  const strips = 2 * Math.floor(width / .4) + 1, w = width / strips;
  const depth = shop % 2 ? .96 : 1.18;
  const left = x - width / 2;
  f.paint.shade(x, top, width, .078, .92);
  f.box(iron, x, top, .125, width + .08, .083, .129);
  f.rod([left, top - .38, depth], [left + width, top - .38, depth], .021);
  for (const s of sides) {
    const end = x + s * (width / 2 - .059);
    f.rod([end, top - .55, .063], [end, top - .38, depth], .017, shadow);
    f.rod([end, top, .113], [end, top - .38, depth], .019, cream);
    f.box(iron, end, top - .55, .082, .074, .136, .061);
  }
  for (let i = 0; i < strips; i++) {
    const tint = i % 2 ? 0xf2e5c9 : colours[shop];
    const at = left + i * w;
    f.piece(white, sheet(3, 4, (u, v) => {
      const sag = .042 * Math.sin(Math.PI * v) + .012 * Math.sin(Math.PI * u);
      return [w * u, -.38 * v - sag, .124 + (depth - .124) * v];
    }), at, top, 0, tint);
    f.piece(white, sheet(6, 2, (u, v) => {
      const wave = Math.sin(Math.PI * u);
      return [w * (1 - u), -.38 - v * (.092 + .067 * wave), depth + .012 + .027 * wave * v];
    }), at, top, 0, tint);
  }
}

function bottega(f: Wall, style: Style, x: number, bay: number, spacing: number) {
  const { paint, piece, panel, box } = f, shops = styles[style].shops;
  // The corner spans three separate survey edges. Continue the run of
  // businesses instead of restarting the same display on each edge.
  const n = style !== 'rosa' || f.width > 10 ? shops[bay] : f.width > 5 ? [5, 7][bay] : 6;
  const arch = style === 'arcate' || style === 'segatori' || n === 5;
  const w = Math.min(spacing - .76, n === 5 ? 1.94 : 2.69), top = arch ? 2.68 : 3.04;
  // Below head height stay inside the existing 62 mm wall-collider lip.
  paint.shade(x, .035, w + .39, top, .124);
  panel(shop(n), x, (top + .105) / 2, .033, w, top - .105);
  for (const side of sides) {
    box(stone, x + (w / 2 + .113) * side, top / 2, .035, .229, top, .048);
    box(iron, x + (w / 2 - .012) * side, top / 2, .043, .049, top, .036);
  }
  box(shadow, x, .052, .031, w + .46, .104, .06);
  box(iron, x, top - .023, .048, w, .062, .054);
  if (arch) {
    const rise = style === 'segatori' ? .29 : .79;
    const g = new THREE.CircleGeometry(1, 18, 0, Math.PI), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, 2 * uv.getY(i) - 1);
    piece(fanlight, g.scale(w * .5, rise, 1), x, top, .041);
    piece(white, new THREE.RingGeometry(.98, 1 + .45 / w, 18, 1, 0, Math.PI).scale(w / 2, rise, 1),
      x, top, .094, stone);
    box(cream, x, top + rise + .049, .076, .188, .26, .126);
  } else {
    box(stone, x, top + .11, .082, w + .46, .219, .147);
    box(cream, x, top + .248, .131, w + .62, .096, .232);
  }
  if (style === 'segatori' && bay === 1) panel(sign(0), x - .1, 3.737, .08, 3.37, .575);
  else if (style === 'stamperia' && bay === 0) {
    panel(sign(1), x, 3.984, .08, 2.47, .38);
    panel(sign(2), x, 3.596, .08, 2.27, .38);
  } else if (!arch) {
    const fascia = top - .183;
    box(0x36271f, x, fascia, .084, w, .359, .128);
    panel(sign(n > 5 ? n + 2 : 3 + n), x, fascia, .15, w - .061, .338);
    for (const end of sides) box(0xb19363, x + end * (w / 2 - .026), fascia, .151, .038, .358, .027);
    for (const u of n === 3 || n % 2 === 0 ? [0] : [-.164, .164])
      box(0x312b25, x + u * w, 1.4, .046, .059, 2.52, .027);
    if (n === 3 || n === 6) for (const end of sides) {
      const u = x + end * w * .31;
      f.rod([u, top + .04, .17], [u, top + .091, .53], .019);
      piece(white, new THREE.CylinderGeometry(.041, .11, .092, 10), u, top + .046, .53, iron);
      piece(white, new THREE.CircleGeometry(.097, 10).rotateX(Math.PI / 2), u, top - .002, .53, 0xffdec0);
    }
  }
  if (!arch && (n === 0 || n === 1 || n === 4)) awning(f, x, w + .16, top - .354, n);
}

function lantern({ rod, wire, piece, box }: Wall, x: number, y: number) {
  box(iron, x, y - .117, .092, .18, .48, .122);
  rod([x, y, .093], [x, y, 1.284], .035);
  rod([x, y - .31, .093], [x, y, 1.02], .023);
  wire([[x, y - .16, .38], [x, y - .042, .28], [x, y - .126, .174], [x, y - .33, .39], [x, y, .849]], .019);
  rod([x, y, 1.17], [x, y + .31, 1.17], .061);
  const cap = (dy: number, r: number, top: number, h: number, color: number) =>
    piece(white, new THREE.CylinderGeometry(top, r, h, 4).rotateY(Math.PI / 4), x, y + dy, 1.17, color);
  cap(.26, .16, .243, .099, iron);
  cap(.519, .221, .344, .45, 0xe8dfc1);
  for (const a of sides) for (const b of sides)
    rod([x + a * .158, y + .299, 1.17 + b * .158], [x + a * .245, y + .741, 1.17 + b * .245], .022);
  cap(.767, .416, .39, .074, iron);
  cap(.872, .39, .094, .145, iron);
  rod([x, y + .941, 1.17], [x, y + 1.099, 1.17], .049);
}

function balcony({ box, high }: Wall, x: number, y: number, w: number) {
  box(stone, x, y - .162, .302, w, .178, .601);
  for (const h of [.108, .832]) {
    box(iron, x, y + h, .549, w, .036, .044);
    for (const side of sides) box(iron, x + side * (w / 2 - .02), y + h, .28, .039, .037, .54);
  }
  const n = Math.round(w / (high ? .153 : .216));
  for (let i = 0; i <= n; i++) {
    const d = i % 8 === 0 ? .044 : .021;
    box(iron, x + (i / n - .5) * (w - .04), y + .394, .547, d, .886, d);
  }
}

function house(f: Wall, style: Style, start: number, w: number, bays: number) {
  const { paint, roof, high, box, rod, wire, panel } = f;
  const design = styles[style], unit = w / bays, center = start + w / 2;
  const red = style === 'stamperia', terrace = style === 'arcate';
  paint.plaster(start, w, roof, design.lime, red ? 6.32 : .55);
  for (const y of design.bands) {
    const broad = red && y !== 11.18 || terrace && y > 17;
    paint.shade(center, y - .11, w, .123, broad ? .52 : .197);
    box(stone, center, y, .087, w, broad ? .226 : .127, broad ? .23 : .159);
    box(cream, center, y + .086, .132, w, .061, broad ? .29 : .182);
    if (broad && high) for (let u = .29; u < w - .16; u += .391)
      box(stone, start + u, y - .166, .166, .138, .154, .302);
  }
  if (red || style === 'segatori') {
    const posts = red ? [start + .4, center, start + w - .4] : [start + w - .242];
    for (const x of posts) for (let y = red ? 6.42 : 0; y < roof - .48; y += .482)
      box(stone, x, y + .232, y > 3 ? .07 : .036, red ? .796 : .482, .46, y > 3 ? .109 : .046);
  }
  for (let i = 0; i < bays; i++) {
    const x = start + (terrace ? [.106, .413, .587, .894][i] * w : unit * (i + .5));
    for (let row = 0; row < design.rows.length; row++) windowBay(f, style, x, row, i);
    if (style === 'rosa' && bays > 2 && (i === 1 || i === 4)) oculus(f, x - unit / 2, 21.63);
    const u = terrace ? start + [.109, .46, .648, .836][i] * w : x;
    bottega(f, style, u, i, terrace ? 2.64 : unit);
    if (style === 'segatori') balcony(f, x, 17.15, 2.94);
  }
  if (terrace || red) balcony(f, center, design.rows[3][0], w - .44);
  if (terrace) {
    box(stone, center, roof + .334, .135, 3.36, .91, .286);
    box(cream, center, roof + .807, .14, 3.65, .152, .358);
    f.piece(white, new THREE.CylinderGeometry(1.07, 1.07, .27, 24).rotateX(Math.PI / 2), center, roof + .63, .127, stone);
    f.piece(white, new THREE.RingGeometry(.89, 1.09, 24), center, roof + .63, .282, cream);
    oculus(f, center, roof + .841, .3);
  }
  // Overhanging tile edge, shaded soffit and stepped cornice.
  paint.shade(center, roof - .54, w, .55, .69);
  box(stone, center, roof - .407, .114, w, .23, .272);
  box(cream, center, roof - .245, .191, w, .16, .418);
  box(0x655142, center, roof - .076, .244, w, .18, .539);
  box(0x885035, center, roof + .062, .251, w, .101, .57);
  if (high) for (let u = .158; u < w - .116; u += .258)
    box(u % 1 < .5 ? 0x79462e : 0x955637, start + u, roof + .111, .358, .142, .087, .406);
  if (w < 5) return;
  const pipe = start + (red ? .841 : .19);
  rod([pipe, 0, .035], [pipe, 2.67, .035], .026, 0x635343);
  rod([pipe, 2.67, .035], [pipe, 2.99, .211], .049, 0x635343);
  rod([pipe, 2.99, .211], [pipe, roof - .27, .211], .052, 0x635343);
  for (let y = 3.27; y < roof - .43; y += 2.32) box(iron, pipe, y, .196, .141, .066, .161);
  if (style === 'segatori') panel(address, center, 5.051, .055, 1.23, .492);
  if (style === 'sand') return;
  const y = red ? 6.94 : 7.67;
  const anchors = red ? [1, 5, 7] : terrace ? [.96] : bays < 3 ? [1] : [1, 4];
  let prev = pipe;
  for (const i of anchors) {
    const u = start + unit * i;
    lantern(f, u, y);
    wire([[prev, y, .18], [(u + prev) / 2, y - .114 - .012 * (u - prev), .32], [u, y, .18]]);
    prev = u;
  }
}

export function treviHouses(s: Studio, art: CommonSurfaces, palace: THREE.Texture) {
  const paint = housePaint(s.high, art), details = new Pattern(atlas);
  const parts: Parts = { paint, details, blocks: [], sills: [], high: s.high };
  for (const edge of edges) {
    const f = wall(parts, edge);
    paint.begin(edge.tile, f.width, f.roof);
    for (const [i, [start, style, bays]] of edge.houses.entries()) {
      const end = edge.houses[i + 1]?.[0] ?? f.width;
      house(f, style, start, end - start, bays);
    }
    paint.end(f.width, f.roof);
    f.panel(edge.tile, f.width / 2, (f.roof - .16) / 2, .018, f.width, f.roof + .16);
  }
  const material = new THREE.MeshStandardMaterial({ name: 'Trevi / intonaco e persiane', map: paint.map,
    vertexColors: true, roughness: .778, alphaTest: .39 });
  material.userData.finish = 'plaster';
  material.userData.noShadow = true;
  shopGlass(material, palace);
  const walls = new THREE.Mesh(details.geometry(), material);
  walls.name = material.name;
  const trim = new THREE.InstancedMesh(new THREE.BoxGeometry(), s.finish('plaster', '#ffffff'), parts.blocks.length);
  trim.name = 'Trevi / cornici e ringhiere';
  const transform = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
  for (const [i, { at, size, yaw, color: tint }] of parts.blocks.entries()) {
    trim.setMatrixAt(i, transform.makeRotationY(yaw).scale(scale.fromArray(size)).setPosition(...at));
    trim.setColorAt(i, color.setHex(tint));
  }
  s.root.add(walls, trim);
  buildWindowBoxes(s, parts.sills);
}
