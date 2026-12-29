import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import { buildVault, exhibitStudies, frameOpening, galleryEnds, heritagePlaque, poolClock } from './heritage-architecture';
import {
  bathDoor, bathWindows, baths, fixtures, gallery, galleryWindows, pool, showers,
  southWindows, wash, washDoor, washWindows, worksDoor, type HeritageRoom, type Opening,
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
  batch.turned(brass, center, [0, 1, 0], [[.132, -.057], [.166, -.052], [.164, -.024],
    [.128, .006], [.078, .049], [.061, .082], [0, .084]], 20);
  batch.turned(glass, center, [0, 1, 0], [[0, -.182], [.046, -.173], [.084, -.158], [.113, -.129],
    [.125, -.081], [.120, -.046]], 24);
  for (const [dy, r] of [[-.065, .130], [-.137, .108]]) {
    const trim = new THREE.TorusGeometry(r, .006, 6, 24).rotateX(Math.PI / 2);
    batch.add(brass, trim, [center[0], y + dy, z]);
  }
}

function wallLamps(batch: DressingBatch, m: HeritageMaterials, room: HeritageRoom) {
  const { wall, height, z } = fixtures[room];
  for (const depth of z) opalLamp(batch, m, room, wall, height, depth);
}

function pilaster(batch: DressingBatch, m: HeritageMaterials, room: 'gallery' | 'baths', x: number, z: number,
  spring: number) {
  const stone = m.make(room, 'limestone'), lighter = m.make(room, 'limestone', '#dcc9a7');
  const width = room === 'baths' ? .52 : .425;
  batch.box(stone, [x, spring / 2, z], [.27, spring - .26, width]);
  for (const [y, w, height, d] of [
    [.10, width + .21, .19, .45], [.275, width + .10, .145, .36],
    [spring - .33, width + .08, .125, .35], [spring - .175, width + .18, .19, .49],
  ]) {
    const step = new THREE.Shape();
    const a = d / 2 - .017, b = w / 2 - .017;
    step.moveTo(-a, -b).lineTo(-a, b).lineTo(a, b).lineTo(a, -b).closePath();
    const block = new THREE.ExtrudeGeometry(step, {
      depth: height - .034, bevelThickness: .017, bevelSize: .017, bevelSegments: 1,
    });
    batch.add(lighter, block.rotateX(-Math.PI / 2), [x, y - height / 2 + .017, z]);
  }
  const inner = x - Math.sign(x) * .14;
  for (const dz of [-.26, -.13, 0, .13, .26]) {
    batch.cylinder(lighter, [inner, spring / 2 - .01, z + width * dz], .026, spring - .64, [0, 1, 0], 10);
  }
}

// One welded ring at each station and solid end caps, even for a non-circular or bent carving.
function carved(rows: number, sides: number, station: (t: number, i: number) => (angle: number) => Vec3) {
  const positions: number[] = [], indices: number[] = [], uv: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const ring = station(i / rows, i);
    for (let j = 0; j < sides; j++) {
      positions.push(...ring(2 * Math.PI * j / sides));
      uv.push(j / sides, i / rows);
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      if (i < rows) indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  for (const row of [0, rows]) {
    const center = positions.length / 3;
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let j = 0; j < sides; j++) {
      const a = row * sides + j, b = row * sides + (j + 1) % sides;
      p.add(q.fromArray(positions, 3 * a));
      if (row === 0) indices.push(center, a, b);
      else indices.push(center, b, a);
    }
    positions.push(...p.divideScalar(sides).toArray());
    uv.push(.5, row / rows);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

type Stroke = [x: number, y: number, z: number, radius: number];

function sweep(path: Stroke[], sides = 10, pleats = 0) {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const rows = (path.length - 1) * 3;
  const { normals, binormals } = curve.computeFrenetFrames(rows, false);
  const lengths = curve.getLengths(path.length - 1);
  const width = new THREE.CubicInterpolant(lengths, path.map(p => p[3]), 1);
  return carved(rows, sides, (t, i) => {
    const center = curve.getPointAt(t), radius = width.evaluate(t * lengths[lengths.length - 1])[0];
    return a => {
      const r = radius * (1 + (pleats ? .09 * Math.cos(pleats * a + t) : 0));
      return center.clone().addScaledVector(normals[i], r * Math.cos(a))
        .addScaledVector(binormals[i], -r * Math.sin(a)).toArray();
    };
  });
}

const relief = (p: number, width: number) => Math.exp(-((p / width) ** 2));

function mantle() {
  // Height, forward and lateral shift, then depth and breadth. The weight settles on one hip.
  const sections = [
    [1.15, -.021, .000, .34, .327], [1.22, -.027, .005, .315, .306],
    [1.34, -.036, .010, .247, .274], [1.64, -.042, .016, .208, .237],
    [1.88, -.041, .035, .186, .226], [1.97, -.023, .025, .165, .202],
    [2.06, -.002, .014, .134, .158], [2.14, .009, .010, .139, .177],
    [2.32, .037, .004, .15, .211], [2.42, .022, .002, .123, .238],
    [2.48, .019, .003, .098, .205], [2.53, .035, .005, .062, .086],
  ];
  const line = new THREE.CubicInterpolant(sections.map(p => p[0]), sections.flatMap(p => p.slice(1)), 4);
  return carved(58, 76, t => {
    const y = 1.15 + 1.38 * t, [cx, cz, depth, span] = line.evaluate(y);
    const skirt = 1 - THREE.MathUtils.smoothstep(y, 1.92, 2.11);
    return a => {
      const c = Math.cos(a), s = Math.sin(a);
      const phase = a + .21 * Math.sin(2 * a + y) + .43 * (y - 1.9);
      const flutes = Math.cos(11 * phase) + .49 * Math.sin(17 * phase + 2.1) + .26 * Math.cos(22 * phase);
      const knee = .085 * relief(y - 1.68, .24) * relief(s + .44, .45) * Math.max(0, c);
      const fall = y + .163 * s - .067 * c;
      const shawl = .016 * Math.cos(55 * fall) + .007 * Math.sin(83 * fall) + .018 * relief(fall - 2.32, .036);
      const fold = (.022 * skirt + .004) * flutes + (1 - skirt) * shawl;
      return [cx + (depth + fold) * c + knee, y, cz + (span + fold) * s];
    };
  });
}

function portrait(batch: DressingBatch, m: HeritageMaterials, at: Vec3, marble: THREE.Material) {
  const hair = m.make('gallery', 'pedestal'), gold = m.make('gallery', 'bronze', '#d9b47a');
  const bow = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -.37, -.255, 'YXZ'));
  const jaw = [
    [-.137, .066, .018, .016], [-.128, .053, .049, .038], [-.106, .022, .081, .066],
    [-.080, .003, .103, .079], [-.039, -.004, .109, .095], [.006, -.009, .113, .099],
    [.053, -.009, .116, .103], [.103, -.019, .109, .094], [.147, -.022, .044, .051],
  ];
  const contours = new THREE.CubicInterpolant(jaw.map(p => p[0]), jaw.flatMap(p => p.slice(1)), 3);
  const eyelid = (w: number) => .004 - .006 * relief(w - .042, .018);
  const lip = (w: number) => -.078 + .002 * relief(w - .009, .007) + .002 * relief(w - .025, .006);
  function face(y: number, z: number, c: number) {
    const w = Math.abs(z), orbit = relief(w - .043, .025);
    const brow = .014 * relief(y - .025 - .004 * orbit, .011) * relief(w - .038, .037);
    const eye = orbit * (.009 * relief(y - eyelid(w) - .004, .007) - .016 * relief(y - .006, .021));
    const cheek = .012 * relief(w - .057, .028) * relief(y + .027, .021);
    const nose = .025 * relief(z, .013) * relief(y + .012, .052)
      + .026 * relief(z, .014) * relief(y + .043, .013) + .013 * relief(w - .014, .008) * relief(y + .047, .008);
    const mouth = relief(z, .024) * (.010 * relief(y - lip(w), .011) - .005 * relief(y - lip(w), .003));
    const [cx, depth] = contours.evaluate(y);
    return cx + depth * c + Math.max(0, c) * (brow + eye + cheek + nose + mouth);
  }
  batch.add(marble, carved(56, 68, t => {
    const y = -.137 + .284 * t, span = contours.evaluate(y)[2];
    return angle => {
      const a = angle - .52 * Math.sin(angle), z = span * Math.sin(a);
      return [face(y, z, Math.cos(a)), y, z];
    };
  }), at, bow);
  function incision(z: number, y: number, r: number): Stroke {
    const s = z / contours.evaluate(y)[2];
    return [face(y, z, Math.sqrt(1 - s * s)) + .001, y, z, r];
  }
  batch.add(hair, sweep([-.026, -.014, 0, .014, .026].map(z =>
    incision(z, lip(Math.abs(z)), z === 0 ? .0024 : .0018)), 6), at, bow);
  batch.add(hair, carved(14, 60, t => a => {
    const c = Math.cos(a), edge = -.53 + .94 * THREE.MathUtils.smoothstep(c, -.56, .97) + .127 * c ** 8;
    const v = THREE.MathUtils.lerp(edge, 1.54, t);
    const r = Math.cos(v) * (1 + .046 * Math.cos(20 * a + 8 * t * Math.sin(a)));
    return [-.018 + .137 * r * c, .013 + .157 * Math.sin(v), .118 * r * Math.sin(a)];
  }), at, bow);
  batch.add(hair, carved(12, 36, t => a => {
    const v = (t - .5) * 3.04, r = .076 * Math.cos(v) * (1 + .074 * Math.cos(11 * a + 6 * t));
    return [-.145 + .89 * r * Math.cos(a), .022 + .081 * Math.sin(v), r * Math.sin(a)];
  }), at, bow);
  for (const s of [-1, 1]) {
    batch.add(hair, sweep([.018, .028, .044, .056, .067].map(w =>
      incision(s * w, eyelid(w), .001 + .0023 * relief(w - .043, .019))), 6), at, bow);
    for (const h of [0, .023]) batch.add(hair, sweep([
      [.093 - h / 2, .096 + h, s * .006, .009], [.084 - h / 2, .079 + h, s * .053, .018],
      [.054 - h, .046 + h, s * .092, .021], [-.005 - h, .006 + h, s * .106, .018],
      [-.077, -.025 + h, s * .084, .025], [-.141, -.007 + h, s * .026, .018],
    ], 12, 4), at, bow);
  }
  batch.add(gold, sweep([
    [-.091, .001, -.089, .006], [-.031, .086, -.105, .010], [.017, .151, -.061, .011],
    [.031, .166, 0, .012], [.017, .151, .061, .011], [-.031, .086, .105, .010], [-.091, .001, .089, .006],
  ]), at, bow);
}

function keeper(batch: DressingBatch, m: HeritageMaterials) {
  const x = -2.57, z = 16.9, base: Vec3 = [x, 0, z];
  const dressed = m.make('gallery', 'pedestal', '#cdbb9f');
  const polished = m.make('gallery', 'pedestal', '#e6dabe');
  const bronze = m.make('gallery', 'bronze'), gold = m.make('gallery', 'bronze', '#d9b47a');
  batch.box(polished, [x, .993, z], [1.40, .106, 1.46], .031);
  batch.box(dressed, [x, .915, z], [1.345, .057, 1.395]);
  batch.box(bronze, [x, .876, z], [1.31, .024, 1.36]);
  batch.box(dressed, [x, .214, z], [1.384, .085, 1.429], .021);
  batch.turned(dressed, [x, 1.041, z], [0, 1, 0], [[0, 0], [.463, 0], [.468, .032], [.458, .049],
    [.409, .068], [.403, .096], [.434, .111], [.429, .134], [.397, .142], [0, .142]], 44);
  batch.turned(bronze, [x, 1.113, z], [0, 1, 0], [[.402, -.008], [.419, 0], [.419, .009], [.399, .019]], 44);
  batch.add(dressed, mantle(), base);
  batch.add(polished, carved(5, 44, t => a => {
    const r = .009 * Math.sin(Math.PI * t);
    return [(.153 + r) * Math.cos(a), 2.027 + .048 * t + .015 * Math.sin(a), .014 + (.184 + r) * Math.sin(a)];
  }), base);
  batch.add(polished, sweep([[.026, 2.457, 0, .104], [.05, 2.541, .01, .073], [.061, 2.654, .029, .075]], 20), base);
  portrait(batch, m, [x + .098, 2.713, z + .035], polished);
  for (const s of [-1, 1]) {
    batch.add(dressed, sweep([[.013, 2.44, s * .116, .068], [.012, 2.397, s * .193, .103],
      [.042, 2.282, s * .248, .083], [.062, 2.217, s * .256, .098], [.071, 2.199, s * .258, .078]], 24, 7), base);
  }
  // The near hand steadies the vessel; the far palm takes its weight under the foot.
  batch.add(polished, sweep([[.05, 2.26, .252, .074], [.083, 2.15, .264, .068], [.143, 2.13, .25, .064],
    [.237, 2.157, .199, .05], [.324, 2.183, .144, .036], [.384, 2.203, .123, .041]], 16), base);
  batch.add(polished, sweep([[.05, 2.254, -.25, .071], [.122, 2.127, -.266, .069], [.18, 2.09, -.227, .061],
    [.317, 2.1, -.119, .036], [.377, 2.113, -.055, .042], [.42, 2.116, -.014, .039]], 16), base);
  for (let i = 0; i < 4; i++) {
    const h = 2.174 + i * .019, r = .101 + i * .013, reach = .452 + .013 * Math.sin(i);
    batch.add(polished, sweep([[.367, h, r - .012, .015], [.412, h + .005, r, .012],
      [reach, h + .01, r - .002, .011], [reach + .018, h + .012, r - .015, .005]], 7), base);
    const dx = .384 + i * .021;
    batch.add(polished, sweep([[dx, 2.115, -.029, .015], [dx + .014, 2.114, .027, .013],
      [dx + .018, 2.128, .068, .008]], 7), base);
  }
  batch.add(polished, sweep([[.345, 2.19, .126, .022], [.343, 2.231, .107, .017], [.373, 2.26, .124, .01]]), base);
  const bowl: Vec3 = [x + .422, 2.134, z];
  batch.turned(bronze, bowl, [0, 1, 0], [[0, 0], [.069, 0], [.076, .011], [.064, .022], [.095, .044],
    [.136, .095], [.158, .147], [.165, .158], [.163, .17], [.149, .168], [.134, .123], [.104, .075],
    [.049, .037], [0, .036]], 40);
  for (const [h, r] of [[.021, .069], [.112, .146], [.15, .161]])
    batch.add(gold, new THREE.TorusGeometry(r, .005, 6, 36).rotateX(Math.PI / 2).translate(0, h, 0), bowl);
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

function besideDoor(start: number, end: number, { center, width }: Opening) {
  return [[start, center - width / 2], [center + width / 2, end]];
}

export function dressGallery(batch: DressingBatch, m: HeritageMaterials) {
  const stone = m.make('gallery', 'limestone'), enamel = m.make('gallery', 'enamel');
  const tile = m.make('gallery', 'teal', '#66807c');
  // Keep the original crown, clearing both the fanlight keystones and the sides of their reveals.
  const spring = galleryWindows[0].top + .53;
  const ribs = [11.77, 16.68, 20.52, 25.82];
  buildVault(batch, m, 'gallery', gallery.near, gallery.far, 3.73, spring, gallery.height - .05 - spring, ribs);
  const east = { axis: 'x', at: gallery.right, inward: -1 } as const;
  galleryWindows.forEach(opening => frameOpening(batch, m, 'gallery', east, opening, true));
  frameOpening(batch, m, 'gallery', { axis: 'z', at: gallery.near, inward: 1 }, worksDoor, false);
  frameOpening(batch, m, 'gallery', { axis: 'z', at: gallery.far, inward: -1 }, bathDoor, false);
  for (const z of ribs) {
    pilaster(batch, m, 'gallery', -3.64, z, spring);
    pilaster(batch, m, 'gallery', 3.64, z, spring);
  }
  for (const [near, far] of besideDoor(11.685, 25.915, galleryWindows[1])) {
    batch.box(tile, [3.717, .425, (near + far) / 2], [.072, .85, far - near]);
    batch.box(stone, [3.666, .89, (near + far) / 2], [.115, .085, far - near]);
  }
  for (const [near, far] of [[11.7, 21.59], [24.32, 25.83]]) {
    batch.box(tile, [-3.717, .425, (near + far) / 2], [.072, .85, far - near]);
    batch.box(stone, [-3.668, .889, (near + far) / 2], [.122, .078, far - near]);
  }
  for (const s of [-1, 1]) batch.box(stone, [-3.676, 1.36, 22.95 + s * 1.435], [.119, 2.72, .158]);
  batch.box(stone, [-3.697, 2.79, 22.95], [.085, .139, 3.08]);
  galleryEnds(batch, m);
  exhibitStudies(batch, m, 'gallery');
  wallLamps(batch, m, 'gallery');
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
}

export const bathRail = { x: 3.38, near: 30.13, far: 31.94, radius: .029, foot: .087, bolt: .048 } as const;

function rail(batch: DressingBatch, m: HeritageMaterials, x: number) {
  const { near, far, radius, foot, bolt } = bathRail;
  const brass = m.make('baths', 'bronze'), iron = m.make('baths', 'enamel');
  const step = -pool.rise * Math.ceil((far - pool.near) / pool.tread);
  batch.pipe(brass, [[x, .041, near], [x, .78, near], [x, .78, far], [x, step + .041, far]], radius, .167, 12);
  for (const [y, z] of [[0, near], [step, far]]) {
    batch.turned(iron, [x, y, z], [0, 1, 0], [[foot, -.004], [.084, .022], [.057, .024],
      [.041, .047], [.04, .076], [.027, .077]], 20);
    for (const dx of [-bolt, bolt]) for (const dz of [-bolt, bolt])
      batch.cylinder(brass, [x + dx, y + .026, z + dz], .011, .012, [0, 1, 0], 6);
  }
}

function bathBenches(batch: DressingBatch, m: HeritageMaterials) {
  const trim = m.make('baths', 'limestone'), brass = m.make('baths', 'bronze'), iron = m.make('baths', 'enamel');
  const linen = m.make('baths', 'plaster', '#ddd6b8'), stripe = m.make('baths', 'plaster', '#567e79');
  for (const [index, z] of [28.58, 37.31, 41.59].entries()) {
    batch.box(trim, [-6.65, .474, z], [.75, .11, 1.83], .018);
    batch.box(iron, [-6.65, .403, z], [.674, .032, 1.738]);
    for (const end of [-.735, .735]) {
      batch.cylinder(iron, [-7.308, 1.685, z + end], .064, .052, [1, 0, 0], 16);
      batch.cylinder(brass, [-7.23, 1.685, z + end], .025, .148, [1, 0, 0], 10);
    }
    batch.cylinder(brass, [-7.167, 1.685, z], .018, 1.524, [0, 0, 1], 10);
    const handed = index === 1 ? -1 : 1;
    const cloth = index === 1 ? stripe : linen, edge = index === 1 ? linen : stripe;
    const length = [.81, .66, .733][index];
    function towel(lo: number, hi: number, seam: number) {
      return carved(seam ? 1 : 9, 32, t => a => {
        const u = THREE.MathUtils.lerp(lo, hi, t), s = Math.sin(a);
        const fold = .019 * Math.sin(9 * s + u + index) * (1 - u);
        return [-7.167 + fold + (.048 + seam) * Math.cos(a), 1.731 - (1 - u) * (length + .021 * Math.sin(4 * s)),
          z + .32 * handed + (.261 - .044 * u + seam) * s];
      });
    }
    batch.add(cloth, towel(0, 1, 0));
    batch.add(edge, towel(.074, .109, .004));
    batch.add(edge, towel(.14, .157, .004));
    for (let i = 0; i < (index === 1 ? 1 : 2); i++) {
      const bundle = carved(5, 24, t => a => {
        const c = Math.cos(a), s = Math.sin(a), roll = .936 + .064 * Math.sin(t * Math.PI);
        return [.222 * roll * Math.sign(c) * Math.abs(c) ** .39, .066 * t + .004 * Math.sin(3 * a + i),
          .19 * roll * Math.sign(s) * Math.abs(s) ** .39];
      });
      batch.add(i ? cloth : edge, bundle.rotateY(handed * (.11 - .17 * i)),
        [-6.655 + .016 * i, .526 + .063 * i, z - .43 * handed + .023 * i]);
    }
  }
}

function lifeRings(batch: DressingBatch, m: HeritageMaterials) {
  const brass = m.make('baths', 'bronze'), iron = m.make('baths', 'enamel');
  const canvas = m.make('baths', 'plaster', '#bd5b3c'), braid = m.make('baths', 'plaster', '#ddd6b8');
  for (const z of [30.19, 38.74]) {
    const at: Vec3 = [-7.182, 1.84, z];
    batch.box(iron, [-7.305, 2.117, z], [.07, .333, .126]);
    batch.cylinder(brass, [-7.207, 2.087, z], .022, .206, [1, 0, 0], 10);
    batch.cylinder(brass, [-7.115, 2.125, z], .022, .109, [0, 1, 0], 10);
    batch.add(canvas, new THREE.TorusGeometry(.335, .076, 10, 40).rotateY(Math.PI / 2), at);
    const rope = new THREE.CatmullRomCurve3(Array.from({ length: 32 }, (_, i) => {
      const a = i * Math.PI / 16, r = .409 + .057 * Math.sin(2 * a) ** 2;
      return new THREE.Vector3(.009, r * Math.sin(a), -r * Math.cos(a));
    }), true);
    batch.add(braid, new THREE.TubeGeometry(rope, 48, .009, 5, true), at);
    for (let i = 0; i < 4; i++) batch.add(braid, carved(5, 10, t => a => {
      const q = i * Math.PI / 2 + .412 * (t - .5), r = .335 + .081 * Math.cos(a);
      return [.081 * Math.sin(a), r * Math.sin(q), -r * Math.cos(q)];
    }), at);
  }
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
  const teal = m.make('baths', 'teal'), stone = m.make('baths', 'limestone');
  const spring = 5.48, ribs = [26.17, 31.12, 35.30, 39.52, 43.72, 45.23];
  buildVault(batch, m, 'baths', baths.near, baths.far, 7.32, spring, 1.91, ribs);
  bathWindows.forEach(opening => frameOpening(batch, m, 'baths', { axis: 'x', at: baths.right, inward: -1 }, opening, true));
  southWindows.forEach(opening => frameOpening(batch, m, 'baths', { axis: 'z', at: baths.far, inward: -1 }, opening, true));
  // The gallery already fills the shared spandrel.
  frameOpening(batch, m, 'baths', { axis: 'z', at: baths.near, inward: 1 }, bathDoor, false, false);
  frameOpening(batch, m, 'baths', { axis: 'x', at: baths.left, inward: 1 }, washDoor, false);
  for (const z of ribs) for (const side of [-1, 1]) {
    pilaster(batch, m, 'baths', side * 7.24, z, spring);
  }
  wallLamps(batch, m, 'baths');
  for (const [x, near, far] of [[7.31, 26.16, 45.23], [-7.31, 26.16, 31.83], [-7.31, 34.48, 45.23]]) {
    batch.box(teal, [x, .357, (near + far) / 2], [.061, .714, far - near]);
    batch.box(stone, [x, .737, (near + far) / 2], [.125, .068, far - near]);
  }
  for (const [left, right] of besideDoor(-7.30, 7.30, southWindows[1])) {
    batch.box(teal, [(left + right) / 2, .38, 45.20], [right - left, .76, .073]);
    batch.box(stone, [(left + right) / 2, .756, 45.172], [right - left, .069, .112]);
  }
  for (const x of [-4.47, 4.47]) {
    batch.box(teal, [x, .38, 26.20], [5.66, .76, .073]);
    batch.box(stone, [x, .756, 26.228], [5.66, .069, .112]);
  }
  exhibitStudies(batch, m, 'baths');
  poolClock(batch, m);
  const ceramic = cypressPanel(m);
  for (const x of [-2.32, 2.32]) {
    batch.box(stone, [x, 2.31, 45.18], [1.052, 1.671, .12], .028);
    batch.plane(ceramic, [x, 2.31, 45.117], [.936, 1.51], Math.PI);
  }
  floorBand(batch, m, 'baths', 0, 36.57, 8.53, 12.45);
  coping(batch, m);
  for (const x of [-bathRail.x, bathRail.x]) rail(batch, m, x);
  bathBenches(batch, m);
  lifeRings(batch, m);
  plaque(batch, m, 'baths', [0, 4.12, 26.226], [2.46, .70], 0, 'The Water Gallery', 'PUMP WORKS   /   COLLECTIONS');
  plaque(batch, m, 'baths', [-7.29, 3.42, 33.15], [1.82, .54], Math.PI / 2, 'Wash Court', 'AUTOMATIC RINSE SHOWERS');
  plaque(batch, m, 'baths', [-7.063, 1.47, 35.30], [1.11, .355], Math.PI / 2, 'Teaching Pool', '0.66 M   /   STEPS AT NORTH END');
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
    for (const h of [.087, 1.958]) batch.box(steel, [-10.91, h, z], [.104, .126, .174]);
  }
  wallLamps(batch, m, 'wash');
  const feed = west + .060;
  batch.pipe(brass, [[west - .08, .12, 25.8], [feed, .12, 25.8], [feed, 2.91, 25.8],
    [feed, 2.91, 32.35], [feed, 1.45, 32.35], [west - .08, 1.45, 32.35]], .035, .12, 10);
  for (const [i, { head }] of showers.entries()) {
    const [x, y, z] = head;
    batch.cylinder(brass, [feed, 2.005, z], .031, 1.81, [0, 1, 0], 12);
    for (const h of [1.11, 2.02, 2.91]) {
      batch.cylinder(steel, [west - .032, h, z], .079, .069, [1, 0, 0], 18);
      batch.cylinder(brass, [west + .033, h, z], .043, .098, [1, 0, 0], 12);
      batch.cylinder(steel, [feed, h, z], .051, .068, [0, 1, 0], 10);
      batch.cylinder(brass, [feed, h + .043, z], .047, .025, [0, 1, 0], 6);
    }
    batch.cylinder(brass, [feed, y + .10, z], .047, .133, [0, 1, 0], 10);
    batch.pipe(brass, [[feed, y + .10, z], [x, y + .10, z], [x, y, z]], .031, .105, 12);
    batch.cylinder(brass, [x, y + .007, z], .132, .073, [0, 1, 0], 32, .157);
    batch.cylinder(steel, [x, y - .033, z], .139, .009, [0, 1, 0], 32);
    batch.cylinder(brass, [x, y - .037, z], .122, .012, [0, 1, 0], 30);
    // Piercings follow the three actual spray rings in heritage-water-showers.
    for (const [count, r] of [[1, 0], [7, .044], [15, .091]]) for (let j = 0; j < count; j++) {
      const a = j * 2 * Math.PI / count + r * 9;
      const nozzle = new THREE.CircleGeometry(.007, 7).rotateX(Math.PI / 2);
      batch.add(steel, nozzle, [x + r * Math.cos(a), y - .045, z + r * Math.sin(a)]);
    }
    batch.cylinder(steel, [west + .145, 1.22, z], .046, .21, [1, 0, 0], 16);
    batch.turned(brass, [west + .216, 1.22, z], [1, 0, 0], [[.046, 0], [.068, .017],
      [.087, .022], [.089, .045], [.078, .06], [.052, .064], [.049, .042]], 22);
    batch.cylinder(milk, [west + .266, 1.22, z], .055, .031, [1, 0, 0], 20);
    batch.cylinder(steel, [west + .281, 1.22, z], .026, .012, [1, 0, 0], 16);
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
  wallLamps(linkBatch, m, 'link');
}
