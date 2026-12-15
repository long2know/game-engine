import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import { cabinet, codex, figurePanel, frieze, globe, libraryPaint, odyssey, panes, pavement, shield, vault,
  view } from './museums-library-paint';
import type { Rect } from './museums-paint';
import type { Surfaces } from './surfaces';

// Musei Vaticani visitor map p. 1, 13 → 16. The Decorative Arts department's
// west-corridor itinerary is condensed into 7–8 m bays. The side room
// of the Nozze is represented on the left, not as another through doorway.
const route = [
  // Room, bays, painted vault, pavement
  ['Nozze', 3, 0, 0],
  ['Indirizzi', 2, 2, 1], ['Papiri', 3, 1, 1], ['Cristiano', 6, 2, 1],
  ['Urbano', 7, 3, 2], ['Sistine', 2, 4, 2], ['Paoline', 4, 5, 2], ['Alessandrina', 6, 6, 2],
  ['Clementina', 4, 6, 3], ['Profano', 2, 7, 3],
] as const;
type Room = typeof route[number][0];
const length = 280, half = 3.2, spring = 4.3;
const sides = [-1, 1], up: Vec3 = [0, 1, 0];

function workshop(s: Studio, surfaces: Surfaces) {
  const b = new DressingBatch(), art = libraryPaint(s.high, surfaces);
  const light = art.material.clone();
  light.name = 'Libreria · daylight';
  light.emissive.setRGB(1.34, 1.41, 1.52);
  light.userData.noShadow = true;
  const glass = s.finish('glass', '#c2d3d8').clone();
  glass.transparent = true;
  glass.depthWrite = false;
  glass.opacity = .086;
  const gold = s.finish('gold').clone();
  gold.emissive.setRGB(.21, .102, .026);
  const bronze = s.finish('bronze', '#926c42').clone();
  bronze.emissive.setRGB(.034, .016, .008);
  const m = {
    light, glass, gold, bronze, plaster: s.finish('plaster'), ivory: s.finish('marble'),
    fresco: new THREE.MeshStandardMaterial({ name: 'Nozze Aldobrandine', map: surfaces.wedding, roughness: .87 }),
    green: s.finish('marble', '#48635a'), porphyry: s.finish('granite', '#995749'),
    walnut: s.finish('wood', '#784831'), ebony: s.finish('wood', '#44271f'),
  };
  // The hundreds of mouldings, sash bars and cabinet parts share a unit
  // cube. Reserve the merged batch for the curved and UV-mapped surfaces.
  const blocks = new Map<THREE.Material, THREE.Matrix4[]>();
  function box(mat: THREE.Material, at: Vec3, size: Vec3) {
    if (!blocks.has(mat)) blocks.set(mat, []);
    blocks.get(mat)!.push(new THREE.Matrix4().makeScale(...size).setPosition(...at));
  }
  function finish() {
    const cube = new THREE.BoxGeometry();
    for (const [mat, parts] of blocks) {
      const mesh = new THREE.InstancedMesh(cube, mat, parts.length);
      mesh.name = `Libreria · ${mat.name}`;
      parts.forEach((part, i) => mesh.setMatrixAt(i, part));
      mesh.receiveShadow = true;
      s.root.add(mesh);
    }
    b.finish(s.root, 'Musei • Corridore di Ponente');
  }
  return { s, b, m, art, box, finish };
}
type Gallery = ReturnType<typeof workshop>;

function wall(g: Gallery, side: number) {
  const { s, b, art, m } = g;
  const point = (z: number, y: number, d: number): Vec3 => [side * (half - d), y, z];
  const block = (mat: THREE.Material, z: number, y: number, w: number, h: number, d: number, depth: number) =>
    g.box(mat, point(z, y, d), [depth, h, w]);
  const guard = (name: string, z: number, w: number, h: number, depth: number) =>
    s.solid(`libreria-${name}-${side}-${z}`, point(z, h / 2, depth / 2), [depth, h, w]);
  function picture(rect: Rect, z: number, y: number, w: number, h: number, d: number, mat = art.material) {
    const face = new THREE.PlaneGeometry(w, h).rotateY(-side * Math.PI / 2);
    b.add(mat, art.cut(face, rect), point(z, y, d));
  }
  function frame(rect: Rect, z: number, y: number, w: number, h: number, d: number) {
    block(m.ebony, z, y, w + .154, h + .154, d, .068);
    block(m.gold, z, y, w + .108, h + .108, d + .04, .041);
    picture(rect, z, y, w, h, d + .067);
  }
  return { ...g, side, point, block, guard, picture, frame };
}
type Wall = ReturnType<typeof wall>;

function casement({ m, block, picture }: Wall, z: number, width: number) {
  block(m.ivory, z, 2.23, width + .29, 3.14, .055, .132);
  block(m.green, z, 2.23, width + .11, 2.98, .128, .024);
  picture(panes, z, 2.23, width, 2.85, .147, m.light);
  block(m.ivory, z, 2.23, .061, 2.88, .164, .062);
  for (let j = -1; j < 2; j++) block(m.ivory, z, 2.23 + j * .71, width + .01, .042, .161, .056);
  for (const y of [.7, 3.77]) block(m.ivory, z, y, width + .4, .136, .122, .223);
}

function portrait(w: Wall, z: number, y: number, d: number, material: THREE.Material, cap: boolean) {
  const { b, point, s, side } = w;
  const n = s.high ? 10 : 7;
  const base = point(z, y, d);
  b.turned(material, base, up, [[.15, 0], [.15, .05], [.09, .09], [.085, .155]], n);
  const robe = new THREE.LatheGeometry([[.115, .126], [.25, .21], [.29, .32], [.18, .39], [.086, .42],
    [.078, .54]].map(([r, h]) => new THREE.Vector2(r, h)), n);
  b.add(material, robe.scale(.59, 1, 1), base);
  const head = new THREE.SphereGeometry(1, n, 6).scale(.143, .174, .118);
  b.add(material, head, point(z, y + .603, d + .022));
  b.add(material, new THREE.OctahedronGeometry(1).scale(.047, .055, .026), point(z, y + .583, d + .16));
  if (cap) b.add(material, new THREE.SphereGeometry(1, n, 3, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(.159, .089, .141).rotateZ(-side * .23), point(z, y + .711, d));
}

// PAVM's Cretoni restoration record: 5.70 × 2.40 × .52 m per unit,
// .67 × 1.94 m painted leaves. The number of units here is representative.
function bookcase({ m, block, guard, frame, picture }: Wall, z: number, i: number) {
  guard('cretoni', z, 5.7, 2.4, .52);
  block(m.walnut, z, 1.2, 5.7, 2.4, .234, .468);
  for (const y of [.095, 2.305]) {
    block(m.ebony, z, y, 5.7, .19, .25, .5);
    block(m.gold, z, y, 5.7, .034, .26, .52);
  }
  for (let j = 0; j < 8; j++) {
    const c = z + (j - 3.5) * .681;
    picture(cabinet(4), c, 1.2, .67, 1.94, .479);
    picture(j === 3 || j === 4 ? shield : view((i + j) % 4), c, 1.2, .529, .535, .487);
    if (j % 2) block(m.gold, c - .339, 1.2, .036, .154, .496, .048);
  }
  frame(frieze, z, 3.126, 5.354, .942, .047);
}

function armadio(w: Wall, z: number, room: Room, i: number) {
  const { m, block, guard, frame, picture, side } = w;
  const librarians = room === 'Cristiano', emperors = room === 'Profano';
  const painted = room === 'Paoline' || room === 'Alessandrina';
  const h = librarians || emperors ? 3.065 : 3.63;
  guard('armadio', z, 3.78, h, .724);
  block(m.ebony, z, h / 2, 3.54, h, .274, .548);
  for (const level of [.117, h - .112]) {
    block(m.walnut, z, level, 3.78, .224, .36, .72);
    block(m.gold, z, level, 3.79, .034, .36, .728);
  }
  for (const dir of sides) {
    const c = z + dir * .85;
    block(m.walnut, c, h / 2, 1.638, h - .452, .563, .082);
    if (painted) {
      // Nineteenth-century armadi: views of Rome on the closed doors.
      const index = (i + Number(dir === side)) % 4;
      frame(view(index), c, 2.606, 1.34, 1.15, .606);
      frame(view((index + 2) % 4), c, 1.021, 1.34, 1.1, .606);
      block(m.gold, c, 1.806, 1.42, .032, .616, .049);
    } else {
      const leaf = Number(side === dir);
      const slot = librarians ? leaf : room === 'Sistine' ? 3 : room === 'Clementina' ? 5 + leaf : emperors ? 7 : 0;
      frame(cabinet(slot), c, h / 2 + .213, 1.36, h - 1.141, .606);
      block(m.ebony, c, .468, 1.402, .344, .618, .052);
      block(m.gold, c, .468, .23, .045, .66, .074);
    }
    block(m.ebony, z + dir * 1.748, h / 2, .128, h - .429, .592, .19);
    block(m.gold, z + dir * 1.748, h / 2, .027, h - .45, .689, .022);
    block(m.gold, z + dir * .098, 1.569, .037, .167, .668, .098);
    if (librarians) portrait(w, c, h, .364, m.bronze, true);
  }
  if (painted) picture(shield, z, 1.81, .336, .42, .695);
  if (emperors) portrait(w, z, h, .364, m.bronze, false);
}

function instrument(w: Wall, z: number, armillary: boolean) {
  const { b, m, art, point, block, guard, side, s } = w;
  const n = s.high ? 20 : 14, center = point(z, 1.39, .855);
  guard('globo', z, 1.12, 1.94, 1.413);
  block(m.ebony, z, .077, 1.12, .154, .855, 1.116);
  for (const a of sides) for (const c of sides)
    block(m.walnut, z + a * .35, .753, .064, 1.26, .855 + c * .35, .064);
  b.turned(m.walnut, point(z, .154, .855), up,
    [[.273, 0], [.273, .066], [.104, .14], [.057, .39], [.108, .62], [.19, .697]], 10);
  b.add(m.walnut, new THREE.TorusGeometry(.492, .043, 5, n).rotateX(Math.PI / 2), center);
  b.add(m.gold, new THREE.TorusGeometry(.515, .019, 4, n).rotateY(Math.PI / 2), center);
  if (armillary) {
    for (const a of [-.61, 0, .61])
      b.add(m.gold, new THREE.TorusGeometry(.422, .017, 4, n).rotateX(a).rotateY(.79), center);
    b.add(m.bronze, new THREE.SphereGeometry(.121, 10, 6), center);
    b.cylinder(m.gold, center, .014, 1.032, [0, .93, .36], 6);
  } else {
    const ball = new THREE.SphereGeometry(.437, n, n / 2).rotateY(z * .7).rotateX(.384);
    b.add(art.material, art.cut(ball, globe(side > 0)), center);
  }
}

function vitrine(w: Wall, z: number, room: Room) {
  const { m, b, art, point, block, guard, side } = w;
  const d = .748;
  guard('vetrina', z, 1.36, 1.692, 1.159);
  block(m.walnut, z, .39, 1.24, .78, d, .74);
  block(m.ebony, z, .069, 1.36, .138, d, .82);
  block(m.ivory, z, .805, 1.36, .09, d, .82);
  block(m.glass, z, 1.255, 1.27, .81, d, .74);
  for (const a of sides) for (const c of sides)
    block(m.bronze, z + a * .632, 1.254, .026, .812, d + c * .37, .026);
  block(m.gold, z, 1.669, 1.33, .04, d, .791);
  const foot = point(z, .85, d);
  if (room === 'Papiri') portrait(w, z, .85, d, m.porphyry, false);
  else if (room === 'Sistine' || room === 'Alessandrina') {
    block(m.walnut, z, .954, .86, .208, d - .126, .247);
    const tilt = side * .49;
    b.add(m.porphyry, new THREE.BoxGeometry(.558, .074, .94).rotateZ(tilt), point(z, 1.031, d));
    const book = new THREE.PlaneGeometry(.932, .55).rotateX(-Math.PI / 2).rotateY(-side * Math.PI / 2).rotateZ(tilt);
    b.add(art.material, art.cut(book, codex), point(z, 1.069, d + .021));
  } else if (room === 'Indirizzi' || room === 'Cristiano') {
    b.turned(m.gold, foot, up, [[.177, 0], [.177, .037], [.049, .114], [.042, .274], [.084, .305],
      [.052, .382], [.139, .419], [.17, .52], [.182, .655], [.155, .649], [.123, .51]], 12);
  } else {
    b.turned(side > 0 ? m.bronze : m.porphyry, foot, up, [[.13, 0], [.14, .049], [.083, .087], [.21, .279],
      [.2, .419], [.09, .498], [.09, .602], [.154, .644], [.118, .654], [.077, .596]], 12);
    for (const dir of sides) b.add(m.bronze, new THREE.TorusGeometry(.104, .022, 4, 12)
      .scale(.83, 1.3, 1).rotateY(Math.PI / 2), point(z + dir * .182, 1.31, d));
  }
}

function collection(w: Wall, room: Room, i: number, z: number, bay: number) {
  const { side, m, block, frame, picture } = w;
  const window = z - (room === 'Urbano' ? 2.94 : 2), display = z + .942;
  if (room === 'Profano') {
    block(m.ivory, z, 2.22, bay - 1, 3.15, .018, .035);
    for (const dir of sides) block(m.porphyry, display + dir * 2.014, 2.22, .117, 3.15, .068, .062);
  }
  casement(w, window, room === 'Urbano' ? 1.18 : 1.56);
  for (const dir of sides) picture(frieze, z + dir * bay * .24, 4.006, bay * .48, .318, .079);
  if (room === 'Nozze') {
    block(m.porphyry, display, 2.213, 3.97, 3.17, .061, .114);
    if (side > 0 && i === 1) {
      block(m.ebony, display, 2.208, 3.825, 1.272, .142, .067);
      block(m.gold, display, 2.208, 3.733, 1.18, .182, .044);
      w.b.plane(m.fresco, w.point(display, 2.208, .211), [3.645, 1.074], -Math.PI / 2);
    } else if (side > 0) frame(odyssey, display, 2.208, 3.645, 1.401, .142);
    else for (let j = 0; j < 3; j++)
      frame(figurePanel(3 * i + j), display + (j - 1) * 1.162, 2.21, .788, 2.392, .14);
    return;
  }
  if (room === 'Papiri') {
    for (const dir of [-1, 0, 1]) frame(cabinet(2), display + dir * 1.27, 2.197, 1.074, 2.261, .097);
  } else if (room === 'Urbano') bookcase(w, z + .79, i);
  else armadio(w, display, room, i);
  if (room === 'Urbano' || room === 'Paoline') {
    if (room === 'Paoline' || i % 2 === 0) instrument(w, window, room === 'Urbano' && i % 4 === 0);
  } else if ((room !== 'Cristiano' && room !== 'Alessandrina') || i % 2 === Number(side > 0))
    vitrine(w, window, room);
}

function threshold(g: Gallery, z: number, major: boolean) {
  const { s, m, b, art, box } = g;
  const r = major ? 1.68 : 1.945, h = 3.045, rise = 1.43, top = 6.732;
  const trim = major ? m.porphyry : m.green;
  const shape = new THREE.Shape();
  shape.moveTo(-r, h);
  for (let j = 1; j <= 20; j++) {
    const a = j * Math.PI / 20;
    shape.lineTo(-r * Math.cos(a), h + rise * Math.sin(a));
  }
  shape.lineTo(r, top).lineTo(-r, top).closePath();
  b.add(m.ivory, new THREE.ExtrudeGeometry(shape, { depth: .492, bevelEnabled: false }), [0, 0, z - .246]);
  s.solid(`libreria-arch-${z}`, [0, (h + top) / 2, z], [2 * r, top - h, .492]);
  box(trim, [0, 5.26, z], [3.183, .721, .557]);
  box(m.gold, [0, 5.26, z], [2.954, .573, .583]);
  box(m.ivory, [0, h + rise + .154, z], [.391, .43, .846]);
  for (const side of sides) {
    const at: Vec3 = [side * (half + r) / 2, top / 2, z], size: Vec3 = [half - r, top, .492];
    box(m.ivory, at, size);
    s.solid(`libreria-jamb-${side}-${z}`, at, size);
    const x = side * (r + .239);
    box(trim, [x, h / 2, z], [.381, h, .629]);
    box(m.gold, [x, h / 2, z], [.045, h, .637]);
    for (const y of [.148, h]) box(m.ivory, [x, y, z], [.478, .296, .714]);
    const edge = z + side * .246;
    for (const [radius, width, material] of [[r + .171, .139, trim], [r + .046, .034, m.gold]] as const)
      b.add(material, new THREE.TorusGeometry(radius, width, 6, 20, Math.PI).scale(1, rise / r, 1), [0, h, edge]);
    const band = new THREE.PlaneGeometry(2.824, .483).rotateY(side > 0 ? 0 : Math.PI);
    b.add(art.material, art.cut(band, frieze), [0, 5.26, z + side * .299]);
  }
  box(trim, [0, .003, z], [2 * r, .006, .507]);
}

export function buildLibrary(s: Studio, surfaces: Surfaces) {
  const g = workshop(s, surfaces), { b, art, m, box } = g;
  s.solid('libreria-floor', [0, -.25, length / 2], [half * 2, .5, length]);
  box(m.plaster, [0, 6.82, length / 2], [2 * half + .54, .18, length]);
  const walls = sides.map(side => wall(g, side));
  for (const w of walls) {
    const mid = length / 2;
    w.block(m.plaster, mid, 3.365, length, 6.73, -.135, .27);
    s.solid(`libreria-wall-${w.side}`, w.point(mid, 3.365, -.135), [.27, 6.73, length]);
    w.block(m.green, mid, .122, length - 1, .244, .054, .108);
    w.block(m.ivory, mid, .408, length - 1, .356, .043, .085);
    w.block(m.gold, mid, .595, length - 1, .037, .076, .076);
    w.block(m.ivory, mid, 4.218, length - 1, .15, .092, .186);
    w.block(m.gold, mid, 4.301, length - 1, .046, .13, .19);
  }
  const n = s.high ? 28 : 18;
  const barrel = new THREE.PlaneGeometry(1, 1, n, 1);
  const p = barrel.getAttribute('position'), uv = barrel.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const a = (uv.getX(i) - .5) * Math.PI;
    p.setXYZ(i, half * Math.sin(a), spring + 2.33 * Math.cos(a), uv.getY(i) - .5);
  }
  barrel.computeVertexNormals();
  barrel.rotateY(Math.PI);
  let start = 0;
  for (const [room, count, ceiling, floor] of route) {
    const bay = room === 'Urbano' ? 8 : 7;
    if (start) threshold(g, start, room === 'Indirizzi' || room === 'Urbano' || room === 'Clementina');
    for (let i = 0; i < count; i++) {
      const z = start + (i + .5) * bay;
      const tile = new THREE.PlaneGeometry(2 * half, bay).rotateX(-Math.PI / 2);
      b.add(art.material, art.cut(tile, pavement(floor)), [0, 0, z]);
      b.add(art.material, art.cut(barrel.clone().scale(1, 1, bay), vault(ceiling)), [0, 0, z]);
      if (i) {
        const rib = new THREE.TorusGeometry(3.147, .067, 5, n, Math.PI).scale(1, .727, 1);
        b.add(m.gold, rib, [0, spring, z - bay / 2]);
        for (const w of walls) {
          w.block(m.ivory, z - bay / 2, 2.145, .265, 4.29, .081, .16);
          w.block(m.gold, z - bay / 2, 2.097, .032, 3.674, .174, .042);
        }
      }
      for (const w of walls) collection(w, room, i, z, bay);
    }
    start += count * bay;
  }
  barrel.dispose();
  g.finish();
}
