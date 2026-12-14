import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import { buildVault, frameOpening, heritagePlaque } from './heritage-architecture';
import {
  bathDoor, bathWindows, baths, gallery, galleryWindows, pool, showers,
  southWindows, wash, washDoor, washWindows, worksDoor, type HeritageRoom,
} from './heritage-layout';
import type { HeritageMaterials } from './heritage-materials';

function plaque(batch: DressingBatch, m: HeritageMaterials, room: HeritageRoom, at: Vec3, size: Vec2, yaw: number,
  heading: string, label: string) {
  batch.box(m.make(room, 'limestone'), at, [size[0] + .082, size[1] + .071, .049], .016, yaw);
  batch.plane(heritagePlaque(m, room, heading, label),
    [at[0] + .028 * Math.sin(yaw), at[1], at[2] + .028 * Math.cos(yaw)], size, yaw);
}

function opalLamp(batch: DressingBatch, m: HeritageMaterials, room: HeritageRoom, x: number, y: number, z: number) {
  const brass = m.make(room, 'bronze'), metal = m.make(room, 'enamel');
  const glass = m.make(room, 'porcelain', '#f9daad');
  glass.emissive.set('#ffbf73');
  glass.emissiveIntensity = room === 'wash' ? .74 : 1.33;
  batch.cylinder(metal, [x, y + .14, z], .102, .042, [1, 0, 0]);
  batch.pipe(brass, [[x, y + .14, z], [x + .235, y + .14, z], [x + .315, y + .02, z]], .026, .085, 10);
  const center: Vec3 = [x + .316, y, z];
  batch.turned(brass, center, [0, 1, 0], [[0, .084], [.061, .082], [.078, .049], [.128, .006],
    [.164, -.024], [.166, -.052], [.132, -.057]], 20);
  batch.turned(glass, center, [0, 1, 0], [[.120, -.046], [.125, -.081], [.113, -.129], [.084, -.158],
    [.046, -.173], [0, -.182]], 24);
  for (const [dy, r] of [[-.065, .130], [-.137, .108]]) {
    const trim = new THREE.TorusGeometry(r, .006, 6, 24).rotateX(Math.PI / 2);
    batch.add(brass, trim, [center[0], y + dy, z]);
  }
}

function pilaster(batch: DressingBatch, m: HeritageMaterials, room: 'gallery' | 'baths', x: number, z: number,
  spring: number) {
  const stone = m.make(room, 'limestone'), lighter = m.make(room, 'limestone', '#dcc9a7');
  const width = room === 'baths' ? .52 : .425;
  batch.box(stone, [x, spring / 2, z], [.27, spring - .26, width]);
  for (const [y, w, height, d] of [
    [.10, width + .21, .19, .45], [.275, width + .10, .145, .36],
    [spring - .33, width + .08, .125, .35], [spring - .175, width + .18, .19, .49],
  ])
    batch.box(lighter, [x, y, z], [d, height, w], .017);
  const inner = x - Math.sign(x) * .14;
  for (const dz of [-.26, -.13, 0, .13, .26]) {
    batch.cylinder(lighter, [inner, spring / 2 - .01, z + width * dz], .026, spring - .64, [0, 1, 0], 10);
  }
}

function keeper(batch: DressingBatch, m: HeritageMaterials) {
  const x = -2.57, z = 16.9;
  const dressed = m.make('gallery', 'pedestal', '#c4b391');
  const polished = m.make('gallery', 'pedestal', '#d2c2a8');
  const bronze = m.make('gallery', 'bronze', '#826238');
  batch.box(polished, [x, .993, z], [1.40, .106, 1.46], .031);
  batch.turned(dressed, [x, 1.048, z], [0, 1, 0], [[0, 0], [.45, 0], [.46, .06], [.38, .097], [.35, .126]], 40);

  const profile: Vec2[] = [[.333, 0], [.322, .11], [.297, .23], [.292, .42], [.245, .62], [.195, .81],
    [.179, .97], [.203, 1.13], [.237, 1.27], [.188, 1.35], [.098, 1.395], [.084, 1.47]];
  const robe = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 56);
  const verts = robe.getAttribute('position');
  for (let i = 0; i < verts.count; i++) {
    const px = verts.getX(i), py = verts.getY(i), pz = verts.getZ(i);
    const a = Math.atan2(pz, px);
    const folds = (.040 * Math.sin(10 * a + py * 1.8) + .022 * Math.sin(17 * a - py * 3.2))
      * THREE.MathUtils.smoothstep(1.33 - py, .045, 1.18);
    verts.setXYZ(i, px * (1 + folds) - .08 * Math.sin(3.0 * py), py,
      pz * (1 + 1.34 * folds) + .07 * Math.sin(py * 2.3));
  }
  robe.computeVertexNormals();
  batch.add(dressed, robe, [x, 1.163, z]);

  const head = new THREE.SphereGeometry(1, 56, 42);
  const features = head.getAttribute('position');
  for (let i = 0; i < features.count; i++) {
    const u = features.getX(i), y = features.getY(i), w = features.getZ(i);
    const forward = Math.max(0, u);
    const orbital = Math.exp(-((y - .145) ** 2 * 90 + (Math.abs(w) - .408) ** 2 * 22));
    const bridge = Math.exp(-((y + .070) ** 2 * 10 + w * w * 68));
    const mouth = Math.exp(-((y + .405) ** 2 * 620 + w * w * 21));
    const jaw = 1 - .22 * THREE.MathUtils.smoothstep(-y, .38, .98);
    const hair = THREE.MathUtils.smoothstep(y - .51 * forward, .14, .32);
    const curls = .023 * hair * Math.sin(Math.atan2(w, u) * 21 + 7 * y);
    features.setXYZ(i, u * .122 + forward * (.030 * bridge - .013 * orbital - .006 * mouth + curls),
      y * .174, w * .12 * (jaw + curls));
  }
  head.computeVertexNormals();
  head.rotateZ(-.105).rotateY(.18);
  batch.add(polished, head, [x + .010, 2.718, z - .021]);
  for (const sign of [-1, 1]) {
    const span = sign > 0 ? .235 : .159;
    batch.pipe(dressed, [[x - .025, 2.445, z + sign * .147], [x + .075, 2.235, z + sign * span],
      [x + .256, 2.158, z + sign * .154], [x + .354, 2.225, z + sign * .097]], .070, .118, 14);
    batch.add(polished, new THREE.SphereGeometry(1, 14, 10).scale(.073, .045, .052),
      [x + .367, 2.224, z + sign * .096]);
  }
  batch.turned(bronze, [x + .392, 2.221, z], [0, 1, 0], [[.063, -.050], [.088, -.026], [.125, .032],
    [.160, .101], [.159, .118], [.149, .120], [.126, .07], [.053, -.015], [0, -.013]], 32);
  plaque(batch, m, 'gallery', [x + .66, .64, z], [.79, .252], Math.PI / 2, 'The Water Keeper', 'Cast study  /  River Works Collection');
}

function floorBand(batch: DressingBatch, m: HeritageMaterials, room: 'gallery' | 'baths', x: number, z: number,
  width: number, span: number) {
  const jade = m.make(room, 'teal', '#577f78'), paper = m.make(room, 'ivory', '#d1bc94');
  for (const s of [-1, 1]) {
    const cx = x + s * width / 2, cz = z + s * span / 2;
    batch.box(jade, [cx, .001, z], [.109, .004, span + .109]);
    batch.box(jade, [x, .0011, cz], [width - .110, .004, .109]);
    batch.box(paper, [cx + s * .096, .001, z], [.031, .004, span + .188]);
    batch.box(paper, [x, .001, cz + s * .096], [width + .18, .004, .031]);
  }
}

export function dressGallery(batch: DressingBatch, m: HeritageMaterials) {
  const stone = m.make('gallery', 'limestone'), enamel = m.make('gallery', 'enamel');
  const tile = m.make('gallery', 'teal', '#66807c');
  const spring = 3.94;
  const ribs = [11.77, 16.32, 21.17, 25.82];
  buildVault(batch, m, 'gallery', gallery.near, gallery.far, 3.73, spring, 2.33, ribs);
  const east = { axis: 'x', at: gallery.right, inward: -1 } as const;
  galleryWindows.forEach(opening => frameOpening(batch, m, 'gallery', east, opening, true));
  frameOpening(batch, m, 'gallery', { axis: 'z', at: gallery.near, inward: 1 }, worksDoor, false);
  frameOpening(batch, m, 'gallery', { axis: 'z', at: gallery.far, inward: -1 }, bathDoor, false);
  for (const z of ribs) {
    pilaster(batch, m, 'gallery', -3.64, z, spring);
    pilaster(batch, m, 'gallery', 3.64, z, spring);
  }
  batch.box(tile, [3.717, .425, 18.80], [.072, .85, 14.23]);
  for (const [near, far] of [[11.7, 21.59], [24.32, 25.83]]) {
    batch.box(tile, [-3.717, .425, (near + far) / 2], [.072, .85, far - near]);
    batch.box(stone, [-3.668, .889, (near + far) / 2], [.122, .078, far - near]);
  }
  batch.box(stone, [3.666, .89, 18.8], [.115, .085, 14.22]);
  for (const z of [14.2, 19.09, 24.85]) opalLamp(batch, m, 'gallery', -3.68, 2.60, z);
  floorBand(batch, m, 'gallery', 0, 18.9, 5.80, 11.86);
  for (const z of [13.77, 24.59]) {
    batch.box(enamel, [0, .004, z], [.75, .008, .75], 0, Math.PI / 4);
    batch.box(tile, [0, .010, z], [.565, .008, .565], 0, Math.PI / 4);
    batch.box(stone, [0, .016, z], [.262, .010, .262], 0, Math.PI / 4);
  }
  keeper(batch, m);
  plaque(batch, m, 'gallery', [0, 2.64, 11.853], [2.10, .64], 0, 'Pump Works', 'NORTH   /   SERVICE RELAY AND INSPECTION BASIN');
  plaque(batch, m, 'gallery', [0, 4.12, 25.776], [2.48, .72], Math.PI, 'Cypress Baths', 'TEACHING POOL   /   WASH COURT');
  plaque(batch, m, 'gallery', [-3.665, 2.99, 22.95], [1.56, .47], Math.PI / 2, 'Wash Court', 'WEST PASSAGE   /   BATHS');
}

function coping(batch: DressingBatch, m: HeritageMaterials) {
  const tile = m.make('baths', 'teal'), salt = m.make('baths', 'salt');
  const rim = m.make('baths', 'limestone', '#d7c6a9');
  const xspan = pool.right - pool.left, zspan = pool.far - pool.near;
  const z = (pool.far + pool.near) / 2;
  for (const [x, side] of [[pool.left, -1], [pool.right, 1]]) {
    batch.box(tile, [x - side * .004, -.269, z], [.013, .536, zspan]);
    batch.box(salt, [x - side * .006, -.19, z], [.014, .124, zspan]);
    batch.box(rim, [x + side * .088, .015, z], [.185, .046, zspan + .24], .013);
  }
  batch.box(tile, [0, -.267, pool.far - .007], [xspan, .54, .017]);
  batch.box(rim, [0, .014, pool.far + .086], [xspan, .044, .176], .014);
  batch.box(rim, [0, .015, pool.near - .087], [xspan, .046, .177], .016);
  for (let i = 0; i < 3; i++)
    batch.box(tile, [0, -pool.rise * (i + 1) + .009, pool.near + pool.tread * (i + 1) - .044], [xspan, .021, .088]);
}

function rail(batch: DressingBatch, m: HeritageMaterials, x: number, near: number, far: number) {
  const brass = m.make('baths', 'bronze'), iron = m.make('baths', 'enamel');
  batch.pipe(brass, [[x, .049, near], [x, .78, near], [x, .78, far], [x, -.42, far]], .029, .167);
  batch.cylinder(iron, [x, .029, near], .068, .038, [0, 1, 0], 18);
}

function cypressPanel(m: HeritageMaterials) {
  const canvas = document.createElement('canvas');
  canvas.width = 352;
  canvas.height = 568;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not draw the bath ceramic panel.');
  g.fillStyle = '#d1b886';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#416c72';
  g.fillRect(13, 13, 326, 542);
  g.fillStyle = '#bfc6ac';
  g.fillRect(29, 29, 294, 510);
  g.fillStyle = '#1f555d';
  g.beginPath();
  g.ellipse(175, 212, 100, 147, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d1b785';
  g.beginPath();
  g.ellipse(175, 212, 94, 139, 0, 0, Math.PI * 2);
  g.fill();
  for (const [j, height] of [109, 196, 146].entries()) {
    const x = 119 + 55 * j;
    const bottom = 308 - 5 * j;
    g.fillStyle = '#486e64';
    g.beginPath();
    g.moveTo(x, bottom - height);
    g.bezierCurveTo(x + 24, bottom - height * .71, x + 37, bottom + 8, x, bottom);
    g.bezierCurveTo(x - 34, bottom + 10, x - 19, bottom - height * .62, x, bottom - height);
    g.fill();
    g.fillStyle = '#75684e';
    g.fillRect(x - 2, bottom - 4, 4, 20);
  }
  g.strokeStyle = '#4f7c80';
  g.lineWidth = 5;
  for (let y = 378; y < 498; y += 14) {
    g.beginPath();
    g.moveTo(48, y);
    g.bezierCurveTo(91, y - 7, 130, y + 9, 176, y);
    g.bezierCurveTo(211, y - 7, 265, y + 9, 304, y);
    g.stroke();
  }
  g.fillStyle = '#393f36';
  g.textAlign = 'center';
  g.font = '26px Georgia, serif';
  g.fillText('C Y P R E S S', 176, 525);
  for (let y = 0; y < canvas.height; y += 44) for (let x = 0; x < canvas.width; x += 44) {
    g.fillStyle = ((x * 331 + y * 97) % 509) > 243 ? '#fcf2d613' : '#273b3610';
    g.fillRect(x, y, 44, 44);
    g.strokeStyle = '#a4a78b65';
    g.lineWidth = 2;
    g.strokeRect(x, y, 44, 44);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return m.bind('baths', new THREE.MeshStandardMaterial({ map, roughness: .48 }), 'porcelain');
}

export function dressBaths(batch: DressingBatch, m: HeritageMaterials) {
  const teal = m.make('baths', 'teal'), brass = m.make('baths', 'bronze'), stone = m.make('baths', 'limestone');
  const spring = 5.48, ribs = [26.17, 31.12, 35.30, 39.52, 43.72, 45.23];
  buildVault(batch, m, 'baths', baths.near, baths.far, 7.32, spring, 1.91, ribs);
  bathWindows.forEach(opening => frameOpening(batch, m, 'baths', { axis: 'x', at: baths.right, inward: -1 }, opening, true));
  southWindows.forEach(opening => frameOpening(batch, m, 'baths', { axis: 'z', at: baths.far, inward: -1 }, opening, true));
  frameOpening(batch, m, 'baths', { axis: 'z', at: baths.near, inward: 1 }, bathDoor, false);
  frameOpening(batch, m, 'baths', { axis: 'x', at: baths.left, inward: 1 }, washDoor, false);
  for (const z of ribs) for (const side of [-1, 1]) {
    pilaster(batch, m, 'baths', side * 7.24, z, spring);
  }
  for (const z of [28.5, 37.22, 41.56, 44.65]) opalLamp(batch, m, 'baths', -7.29, 2.93, z);
  for (const [x, near, far] of [[7.31, 26.16, 45.23], [-7.31, 26.16, 31.83], [-7.31, 34.48, 45.23]]) {
    batch.box(teal, [x, .357, (near + far) / 2], [.061, .714, far - near]);
    batch.box(stone, [x, .737, (near + far) / 2], [.125, .068, far - near]);
  }
  for (const x of [-4.47, 4.47]) {
    batch.box(teal, [x, .38, 45.20], [5.66, .76, .073]);
    batch.box(stone, [x, .756, 45.172], [5.66, .069, .112]);
  }
  const ceramic = cypressPanel(m);
  for (const x of [-2.32, 2.32]) {
    batch.box(stone, [x, 2.31, 45.18], [1.052, 1.671, .12], .028);
    batch.plane(ceramic, [x, 2.31, 45.117], [.936, 1.51], Math.PI);
  }
  floorBand(batch, m, 'baths', 0, 36.57, 8.53, 12.45);
  coping(batch, m);
  rail(batch, m, -3.38, 30.13, 31.94);
  rail(batch, m, 3.38, 30.13, 31.94);
  for (const z of [28.58, 37.31, 41.59]) {
    batch.box(stone, [-6.65, .474, z], [.75, .11, 1.83], .018);
    batch.box(teal, [-6.65, .562, z - .56], [.49, .081, .39], .031);
    batch.box(m.make('baths', 'ivory', '#ddd6b8'), [-6.65, .599, z - .56], [.476, .030, .368], .014);
  }
  for (const z of [30.74, 39.14]) {
    batch.cylinder(brass, [-7.29, 1.89, z], .211, .071, [1, 0, 0], 32);
    const ring = new THREE.TorusGeometry(.354, .065, 12, 36).rotateY(Math.PI / 2);
    batch.add(m.make('baths', 'ivory', z < 32 ? '#e5c4a0' : '#c49063'), ring, [-7.19, 1.84, z]);
    for (const dy of [-.225, .225])
      batch.box(m.make('baths', 'teal'), [-7.177, 1.84 + dy, z], [.12, .095, .137], .020);
  }
  plaque(batch, m, 'baths', [0, 4.12, 26.226], [2.46, .70], 0, 'The Water Gallery', 'PUMP WORKS   /   COLLECTIONS');
  plaque(batch, m, 'baths', [-7.29, 3.42, 33.15], [1.82, .54], Math.PI / 2, 'Wash Court', 'AUTOMATIC RINSE SHOWERS');
  plaque(batch, m, 'baths', [-7.29, 1.47, 35.48], [1.11, .355], Math.PI / 2, 'Teaching Pool', '0.66 M   /   STEPS AT NORTH END');
}

export function dressWash(washBatch: DressingBatch, linkBatch: DressingBatch, m: HeritageMaterials) {
  const batch = washBatch;
  const stone = m.make('wash', 'limestone'), steel = m.make('wash', 'enamel'), brass = m.make('wash', 'bronze');
  const tile = m.make('wash', 'teal'), milk = m.make('wash', 'porcelain', '#c7d4be');
  // The bath side fills the shared arch; the wash side adds only its own trim.
  frameOpening(batch, m, 'wash', { axis: 'x', at: wash.right, inward: -1 }, washDoor, false, false);
  for (const p of washWindows) {
    frameOpening(batch, m, 'wash', { axis: 'x', at: wash.left, inward: 1 }, p, true);
    batch.box(milk, [wash.left - .17, (p.top + p.bottom) / 2, p.center], [.035, p.top - p.bottom, p.width]);
  }
  const west = -12.37;
  batch.box(tile, [west, .55, 28.25], [.14, 1.10, 14.28]);
  batch.box(stone, [west + .072, 1.10, 28.25], [.10, .09, 14.26], .015);
  for (const z of new Set(showers.flatMap(({ near, far }) => [near, far]))) {
    batch.box(stone, [-11.68, 2.047, z], [1.56, .084, .179], .019);
    batch.box(brass, [-10.91, 1.02, z], [.085, 2.06, .16], .020);
  }
  for (const z of [22.8, 26.52, 30.24, 33.96]) opalLamp(batch, m, 'wash', -12.35, 2.62, z);
  batch.pipe(brass, [[-12.31, .12, 25.8], [-12.31, 2.91, 25.8], [-12.31, 2.91, 32.35],
    [-12.31, 1.45, 32.35]], .035, .12, 12);
  for (const [i, { head }] of showers.entries()) {
    const [x, y, z] = head;
    for (const h of [1.11, 2.02, 2.91])
      batch.cylinder(steel, [west + .088, h, z], .065, .088, [1, 0, 0], 20);
    batch.pipe(brass, [[west + .058, 1.1, z], [west + .067, y + .10, z],
      [x, y + .10, z], [x, y, z]], .031, .135, 14);
    batch.cylinder(brass, [x, y + .007, z], .132, .073, [0, 1, 0], 32, .157);
    batch.cylinder(steel, [x, y - .033, z], .139, .009, [0, 1, 0], 32);
    batch.pipe(steel, [[west + .04, 1.22, z], [west + .25, 1.22, z]], .046, .03);
    batch.cylinder(brass, [west + .258, 1.22, z], .087, .035, [1, 0, 0], 22);
    batch.box(brass, [x, .006, z], [.30, .015, .40], .012);
    for (let j = 0; j < 8; j++)
      batch.box(steel, [x, .015, z + (j - 3.5) * .043], [.248, .006, .019]);
    plaque(batch, m, 'wash', [west + .10, 1.61, z - .49], [.40, .135], Math.PI / 2,
      `0${i + 1}`, 'STEP IN TO RINSE');
  }
  for (const z of [27.96, 29.01, 30.06]) {
    batch.box(tile, [-8.11, .488, z], [.68, .065, .66], .04);
    batch.box(milk, [-8.15, .55, z - .065], [.45, .076, .38], .035);
  }
  plaque(batch, m, 'wash', [-7.72, 3.10, 33.15], [1.71, .47], -Math.PI / 2, 'Cypress Baths', 'TEACHING POOL');
  plaque(linkBatch, m, 'link', [-7.21, 2.62, 22.95], [1.22, .39], Math.PI / 2,
    'Wash Court', 'SHOWERS   /   POOL LOOP');
  opalLamp(linkBatch, m, 'link', -7.36, 2.60, 21.34);
}
