import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import type { Sheet } from './museums-paint';
import { statueRect } from './museums-vault';

function carving(sides: number, rows: number, point: (t: number, a: number) => Vec3) {
  const stone = new THREE.PlaneGeometry(1, 1, sides, rows);
  const uv = stone.getAttribute('uv'), p = stone.getAttribute('position');
  for (let i = 0; i < uv.count; i++)
    p.setXYZ(i, ...point(uv.getY(i), (uv.getX(i) - .5) * Math.PI * 2));
  stone.computeVertexNormals();
  return stone;
}

type Knot = [x: number, y: number, z: number, radius: number];

function fold(points: Knot[], flutes = 0) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const count = (points.length - 1) * 3;
  const { normals, binormals } = path.computeFrenetFrames(count, false);
  const centers = path.getSpacedPoints(count);
  return carving(flutes ? 16 : 8, count, (t, a) => {
    const u = t * (points.length - 1), lo = Math.min(points.length - 2, Math.floor(u));
    let r = THREE.MathUtils.lerp(points[lo][3], points[lo + 1][3], u - lo);
    if (flutes) r *= 1 + .147 * Math.sin(a * flutes + t * 3);
    const i = Math.round(t * count);
    return centers[i].clone().addScaledVector(normals[i], r * Math.cos(a))
      .addScaledVector(binormals[i], r * Math.sin(a)).toArray();
  });
}

function oval(x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
  return new THREE.SphereGeometry(1, 8, 6).scale(w, h, d).rotateZ(angle).translate(x, y, z);
}

function section(rows: number[][]) {
  const curve = new THREE.CubicInterpolant(rows.map(p => p[0]), rows.flatMap(p => p.slice(1)), rows[0].length - 1);
  return (y: number) => curve.evaluate(y);
}

const ridge = (x: number, width: number) => Math.exp(-((x / width) ** 2));

function portrait(index: number, high: boolean, add: (g: THREE.BufferGeometry, recess?: boolean) => void) {
  const beard = index === 3 || index === 6;
  const roman = index === 4;
  const contour = section([
    [-.153, .014, .014, .059], [-.142, .051, .068, .049], [-.109, .077, .102, .019],
    [-.069, .096, .112, .006], [-.028, .104, .119, .002], [.018, .106, .121, .001],
    [.082, .106, .119, -.009], [.131, .079, .089, -.015], [.164, 0, 0, -.019],
  ]);
  const lid = (x: number) => -.004 + .011 * ridge(Math.abs(x) - .044, .017);
  const lips = (x: number) => -.087 + .003 * ridge(Math.abs(x) - .01, .009)
    + (index === 2 ? .008 : -.002) * (x / .031) ** 2;
  function face(x: number, y: number, c: number) {
    const [_, d, z] = contour(y), w = Math.abs(x);
    const nose = .041 * ridge(w, .014) * ridge(y + .028, .052)
      + .021 * ridge(w, .014) * ridge(y + .048, .014) + .021 * ridge(w - .014, .01) * ridge(y + .054, .01);
    const orbit = ridge(w - .044, .026) * (.018 * ridge(y - lid(w) + .006, .01) - .024 * ridge(y, .021));
    const brow = .015 * ridge(w - .045, .043) * ridge(y - .019 - .006 * ridge(w - .047, .027), .012);
    const cheek = .017 * ridge(w - .059, .032) * ridge(y + .034, .026);
    const mouth = ridge(x, .031) * (.014 * ridge(y - lips(w), .011) - .007 * ridge(y - lips(w), .003));
    return z + d * c + Math.max(0, c) * (nose + orbit + brow + cheek + mouth);
  }
  add(carving(high ? 40 : 32, high ? 38 : 28, (t, angle) => {
    const a = angle - .57 * Math.sin(angle), y = -.153 + .317 * t;
    const x = contour(y)[0] * Math.sin(a);
    return [x, y, face(x, y, Math.cos(a))];
  }));
  function surface(x: number, y: number) {
    const c = Math.sqrt(1 - (x / contour(y)[0]) ** 2);
    return face(x, y, c);
  }
  function groove(x: number, y: number, r: number): Knot {
    return [x, y, surface(x, y) + .0018, r];
  }
  for (const sign of [-1, 1]) {
    add(oval(sign * .101, -.029, -.018, .022, .041, .018, -.227 * sign));
    add(fold([.019, .033, .045, .057, .067].map(u => groove(sign * u, lid(u), .0016))), true);
    add(carving(12, 3, (t, a) => {
      const x = sign * .043 + .022 * (1 - t) * Math.sin(a), y = -.002 - .008 * (1 - t) * Math.cos(a);
      return [x, y, surface(x, y) + .006 * t];
    }));
    if (index !== 6) add(oval(sign * .043, -.002, surface(sign * .043, -.002) + .0048,
      .004, .0046, .0026), true);
  }
  add(fold([-.029, -.014, 0, .014, .029].map(x => groove(x, lips(x), .0019))), true);
  const hairline = (a: number) => Math.max(-.123, -.049 + (roman ? .18 : index === 3 ? .196 : .139) * Math.cos(a)
    - .016 * Math.sin(4 * a + index) - .022 * ridge(Math.abs(a) - 1.16, .22));
  function locks(t: number, a: number, band: number): Vec3 {
    const y = THREE.MathUtils.lerp(hairline(a), .164, t);
    const [w, d, center] = contour(y);
    const wave = .008 * Math.sin(13 * a + 8 * t + index) + .006 * Math.sin(9 * a - 4 * t);
    const crest = roman ? .012 : index === 7 ? .047 : .031;
    const r = t <= 0 ? -.008 : (crest + wave + band) * Math.sin(Math.PI * t ** .56) ** .53;
    return [(w + r) * Math.sin(a), y + crest * t, center + (d + r) * Math.cos(a)];
  }
  add(carving(36, 10, (t, a) => locks(t, a, 0)));
  if (!roman && index !== 3)
    add(carving(30, 4, (t, a) => locks(.26 + .18 * t, a, .024 * Math.sin(Math.PI * t) - .005)));
  if (beard) {
    const length = index === 6 ? .154 : .113;
    add(carving(28, 11, (t, a) => {
      const r = Math.sin(Math.PI * .871 * t) ** .64 * (1 + .113 * Math.sin(11 * a - 6 * t));
      const side = Math.sin(a), depth = Math.cos(a);
      return [.091 * r * side, -.094 - length * (1 - t) + .042 * side * side * t, .079 + .065 * r * depth];
    }));
    for (const s of [-1, 1]) add(fold([[0, -.069, .123, .009], [s * .029, -.075, .126, .012],
      [s * .047, -.095, .108, .012], [s * .051, -.126, .093, .006]]));
  } else if (!roman) {
    add(oval(0, .076, -.142, .093, .093, .083));
    if (index === 5 || index === 7) for (const s of [-1, 1])
      add(fold([[s * .109, .043, -.062, .026], [s * .106, -.079, -.056, .026],
        [s * .126, -.187, -.046, .022], [s * .132, -.257, .064, .007]], 5));
  }
}

// Width, depth and forward offset from chin to crown, in the photographs'
// vertical coordinates. Keep the eyes and mouth registered to the stone.
const hermContour = section([
  [0, 0, 0, .063], [.09, .062, .071, .045], [.21, .084, .098, .016],
  [.39, .1, .116, .003], [.58, .108, .123, -.004], [.77, .103, .115, -.011],
  [.93, .064, .077, -.015], [1, 0, 0, -.014],
]);

function hermPortrait(slot: number, high: boolean, art: Sheet) {
  const beard = [.043, .052, .013, .036, .008, 0, 0, 0][slot];
  const width = 1 + .065 * Math.cos(slot * 1.4);
  const rows = high
    ? [0, .116, .215, .302, .329, .352, .392, .437, .49, .531, .557, .585, .631, .702, .805, .915, 1]
    : [0, .135, .252, .326, .392, .442, .51, .568, .636, .728, .845, .94, 1];
  const level = (t: number) => rows[Math.round(t * (rows.length - 1))];
  const head = carving(high ? 22 : 16, rows.length - 1, (v, angle) => {
    const t = level(v);
    const [w, d, center] = hermContour(t);
    const a = angle - .5 * Math.sin(angle), c = Math.cos(a), u = Math.abs(a);
    const nose = ridge(a, .155) * (.033 * ridge(t - .5, .139) + .027 * ridge(t - .432, .043));
    const eyes = ridge(u - .43, .26) * (.017 * ridge(t - .633, .047) - .024 * ridge(t - .568, .046)
      + .013 * ridge(t - .557, .015));
    const cheek = .014 * ridge(u - .66, .31) * ridge(t - .45, .087);
    const mouth = ridge(a, .33) * (.014 * ridge(t - .33, .048) - .009 * ridge(t - .329, .012));
    const ear = .018 * ridge(u - 1.53, .19) * ridge(t - .475, .114);
    const chin = beard * ridge(t - .075, .175);
    return [(width * w + ear) * Math.sin(a), (t - .5) * .31 - chin,
      center + .46 * chin + d * c + Math.max(0, c) * (nose + eyes + cheek + mouth)];
  });
  const uv = head.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    uv.setXY(i, u + .052 * Math.sin(2 * Math.PI * u), level(uv.getY(i)));
  }
  const hair = carving(high ? 18 : 12, high ? 5 : 4, (t, a) => {
    const edge = -.011 + .097 * Math.cos(a) - .018 * Math.cos(2 * a) + .021 * Math.sin(3 * a + slot)
      - .042 * ridge(Math.abs(a) - 1.12, .229);
    const y = THREE.MathUtils.lerp(edge, .177, t);
    const [w, d, center] = hermContour(.5 + y / (y > 0 ? .354 : .31));
    const wave = .01 * Math.sin(7 * a + 5 * t + slot) + .004 * Math.cos(4 * a - 6 * t);
    const r = t === 0 ? -.008 : (.024 + wave) * (1 - t * t);
    return [width * (w + r) * Math.sin(a), y, center + (d + r) * Math.cos(a)];
  });
  return [art.cut(head, [4 + slot * 256, 1412, 248, 120]), art.cut(hair, [74 + slot * 256, 1413, 108, 27])];
}

// The reveal figures in Sackton's gallery photograph narrow from square
// shafts to the neck, with small projecting blocks at the shoulders.
const shoulderRings = [
  [.151, .169, 1.406, 1], [.143, .166, 1.49, .74], [.117, .14, 1.534, .25],
  [.091, .096, 1.569, 0], [.081, .085, 1.713, 0],
];
const shoulders = carving(8, 4, (t, a) => {
  const [w, d, y, square] = shoulderRings[Math.round(t * 4)];
  const u = Math.sin(a), v = Math.cos(a);
  const r = THREE.MathUtils.lerp(1, 1 / Math.max(Math.abs(u), Math.abs(v)), square);
  return [w * u * r, y, d * v * r];
});

// Eight portrait crops supply all 64 herms. Keep the prototypes only as long
// as the construction sheet; DressingBatch takes ownership of each copy.
const hermPrototypes = new WeakMap<Sheet, THREE.BufferGeometry[][]>();

export function herm(s: Studio, b: DressingBatch, art: Sheet, index: number, x: number, z: number, side: number) {
  const marble = s.finish('marble'), stone = s.finish('stone');
  s.solid(`musei-herm-${side}-${index}`, [x, .9, z], [.32, 1.8, .36]);
  b.box(marble, [x, .703, z], [.302, 1.406, .338]);
  b.box(stone, [x, .067, z], [.326, .134, .36]);
  b.add(marble, shoulders.clone(), [x, 0, z]);
  for (const dir of [-1, 1]) b.box(stone, [x, 1.445, z + dir * .165], [.068, .095, .026]);

  const slot = (index + (side > 0 ? 3 : 0)) % 8;
  const templates = hermPrototypes.get(art) ?? [];
  const parts = templates[slot + (s.high ? 8 : 0)] ??= hermPortrait(slot, s.high, art);
  hermPrototypes.set(art, templates);
  const facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(.063 * Math.sin(slot + 1), -side * Math.PI / 2
    + .21 * Math.sin(index * 3.71), .044 * Math.cos(index), 'YXZ'));
  for (const part of parts) b.add(art.material, part.clone(), [x, 1.795, z], facing);
}

function drapery(bust: boolean, lean: number, index: number, high: boolean, hem = bust ? 1.029 : .028) {
  const taper = section([
    [.028, .322, .266], [.146, .287, .242], [.617, .229, .191], [.963, .234, .181],
    [1.088, bust ? .218 : .178, .158], [1.216, .217, .165], [1.37, .26, .169], [1.444, .285, .142],
    [1.486, .198, .121], [1.53, .076, .076],
  ]);
  function garment(a: number, y: number, r: number): Vec3 {
    const [w, d] = taper(y);
    const x = Math.sin(a), z = Math.cos(a);
    const knee = .117 * ridge(y - .559, .192) * ridge(x - .43 * lean, .36) * Math.max(0, z);
    return [lean * .038 * Math.sin(y * 3.64) + x * (w + r), y, z * (d + r) + knee];
  }
  const tunic = carving(high ? 40 : 32, bust ? 15 : 29, (t, a) => {
    const y = THREE.MathUtils.lerp(hem, 1.53, t);
    const x = Math.sin(a), z = Math.cos(a);
    const flow = a + .17 * x + .108 * Math.sin(2 * a + 3 * y + index) - lean * .32 * y;
    const drape = .022 * Math.cos(10 * flow) + .011 * Math.cos(15 * flow + .8);
    const collar = .009 * Math.cos(39 * (y + .102 * x * lean + .091 * z));
    return garment(a, y, THREE.MathUtils.lerp(drape, collar, THREE.MathUtils.smoothstep(y, .934, 1.129)));
  });
  // The mantle gathers at one shoulder and sags between the two arms.
  const mantle = carving(high ? 32 : 24, 11, (t, a) => {
    const across = lean * Math.sin(a), sag = Math.cos(a) ** 2;
    const top = 1.409 - .079 * across - (.107 + .071 * Math.cos(index * 1.27)) * sag;
    const hem = (bust ? 1.119 : 1.046) - .059 * across - .035 * sag;
    const fold = .014 * Math.cos(5.6 * Math.PI * t + across * 1.7 + .7 * index);
    const roll = t === 0 || t === 1 ? -.014 : (.023 + fold + .011 * t ** 3) * (.46 + .54 * sag);
    return garment(a, THREE.MathUtils.lerp(hem, top, t), roll);
  });
  return [tunic, mantle];
}

export function gateFigure(s: Studio, b: DressingBatch, at: Vec3, yaw: number, side: number) {
  const marble = s.finish('marble'), shade = s.finish('stone', '#a68b6b');
  const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const add = (g: THREE.BufferGeometry) => b.add(marble, g, at, facing);
  const pose = side < 0 ? 4 : 3;
  for (const g of drapery(false, side, pose, s.high, .664)) add(g);
  add(fold([[0, 1.448, 0, .121], [0, 1.539, 0, .091], [0, 1.661, .011, .081]]));
  portrait(pose, s.high, (g, recess) => b.add(recess ? shade : marble,
    g.rotateX(.11).rotateY(side * .51).translate(0, 1.727, .034), at, facing));
  for (const dir of [-1, 1]) {
    const forward = dir === side, step = forward ? .106 : -.063;
    const x = dir * (forward ? .118 : .151);
    add(fold([[dir * .109, .73, 0, .113], [x, .533, step + .04, .081], [x, .444, step + .057, .077],
      [x, .309, step, .087], [x, .141, step, .044], [x, .048, step, .045]]));
    add(oval(x, .039, step + .057, .062, .052, .132));
    const u = dir * (forward ? .407 : .298), h = forward ? .896 : .767;
    add(fold([[dir * .185, 1.391, .013, .071], [dir * .254, 1.363, .041, .087],
      [dir * .302, 1.162, .066, .067], [dir * .31, 1.071, .1, .059],
      [u, h, forward ? .306 : .15, .038]]));
    add(oval(u, h - .036, forward ? .341 : .156, .044, .083, .039, dir * .49));
    if (!forward) add(fold([[u, 1.053, .067, .074], [u, .861, .089, .112],
      [u, .693, .045, .107], [u, .512, .094, .081]], 7));
  }
}

// In inscription order. Full figures give their hand positions left to right
// as seen from the aisle; the other four are portrait busts.
const figures: { scale: number; hands?: [Vec3, Vec3] }[] = [
  { scale: 1.44, hands: [[-.095, 1.051, .317], [.301, .846, .139]] },
  { scale: 1.91 },
  { scale: 1.389, hands: [[-.271, .911, .158], [.294, 1.277, .278]] },
  { scale: 2.015 },
  { scale: 1.919 },
  { scale: 1.454, hands: [[-.153, 1.097, .315], [.094, 1.208, .331]] },
  { scale: 1.967 },
  { scale: 1.419, hands: [[-.142, 1.173, .296], [.142, 1.173, .296]] },
];

function attribute(index: number, stone: THREE.Material, shade: THREE.Material,
  add: (g: THREE.BufferGeometry, mat?: THREE.Material) => void) {
  if (index === 0) { // Clio's scroll
    add(new THREE.CylinderGeometry(.034, .034, .374, 12).rotateZ(.74).translate(-.095, 1.051, .315));
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.037, .037, .012, 12)
      .translate(0, s * .156, 0).rotateZ(.74).translate(-.095, 1.051, .315), stone);
  } else if (index === 2) { // Thalia's comic mask
    add(carving(22, 15, (t, a) => {
      const r = Math.sin(Math.PI * t) ** .49;
      const nose = .041 * ridge(a, .21) * ridge(t - .449, .147);
      const brow = .013 * ridge(Math.abs(a) - .52, .48) * ridge(t - .681, .071);
      return [.294 + .1 * r * Math.sin(a), 1.291 + .254 * t, .278 + .071 * r * Math.cos(a) + nose + brow];
    }));
    for (const s of [-1, 1]) {
      add(oval(.294 + s * .041, 1.437, .341, .021, .011, .009, .23 * s), shade);
      add(fold([[.294 + s * .012, 1.457, .35, .005], [.294 + s * .042, 1.474, .34, .012],
        [.294 + s * .067, 1.451, .324, .004]]));
      add(fold([[.294, 1.528, .304, .018], [.294 + s * .067, 1.504, .304, .026],
        [.294 + s * .098, 1.427, .274, .021], [.294 + s * .08, 1.359, .262, .015]], 4));
    }
    add(fold([[.244, 1.387, .334, .003], [.27, 1.367, .343, .012], [.294, 1.361, .343, .017],
      [.318, 1.367, .343, .012], [.344, 1.387, .334, .003]]), shade);
  } else if (index === 5) { // Erato's lyre
    add(oval(-.032, 1.098, .306, .148, .062, .043));
    for (const s of [-1, 1]) {
      add(fold([[-.032 + s * .103, 1.087, .306, .027], [-.032 + s * .148, 1.186, .306, .022],
        [-.032 + s * .114, 1.347, .306, .014], [-.032 + s * .138, 1.436, .306, .009]]));
      add(oval(-.032 + s * .138, 1.436, .306, .018, .018, .017));
    }
    add(new THREE.CylinderGeometry(.012, .012, .297, 8).rotateZ(Math.PI / 2).translate(-.032, 1.392, .306));
    for (let j = -3; j <= 3; j++)
      add(new THREE.CylinderGeometry(.003, .003, .269, 5).translate(-.032 + .025 * j, 1.26, .306), stone);
  } else { // The Sibyl reads an open codex.
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(.169, .223, .039).translate(s * .085, 0, -.023)
        .rotateY(s * .416).translate(0, 1.252, .349));
      add(new THREE.BoxGeometry(.185, .241, .012).translate(s * .092, 0, 0)
        .rotateY(s * .416).translate(0, 1.252, .349), stone);
    }
    add(new THREE.CylinderGeometry(.022, .022, .242, 10).translate(0, 1.252, .337), stone);
  }
}

export function antiquity(s: Studio, b: DressingBatch, art: Sheet, index: number, x: number, z: number, sign: number) {
  const { scale, hands } = figures[index];
  const bust = !hands;
  const stone = s.finish('stone'), gold = s.finish('gold'), ivory = s.finish('marble'), jasper = s.finish('granite');
  const lean = index % 3 ? 1 : -1;
  const yaw = sign > 0 ? 0 : Math.PI;
  const orientation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const twist = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + .213 * Math.cos(index * 3.3));
  const base: Vec3 = [x, bust ? 1.381 - 1.029 * scale : .986, z];
  function add(g: THREE.BufferGeometry, mat: THREE.Material = ivory) {
    b.add(mat, g.scale(scale, scale, scale), base, twist);
  }
  s.solid(`musei-plinth-${index}`, [x, 1.9, z], [1.43, 3.8, 1.4]);
  b.box(stone, [x, .108, z], [1.431, .216, 1.39]);
  b.box(jasper, [x, .536, z], [1.183, .673, 1.155]);
  for (const y of [.219, .824]) b.box(gold, [x, y, z], [1.24, .051, 1.209]);
  b.box(ivory, [x, .925, z], [1.37, .197, 1.34]);
  b.add(art.material, art.cut(new THREE.PlaneGeometry(.68, .344), statueRect(index)),
    [x, .523, z + sign * .583], orientation);
  if (bust) b.turned(stone, [x, 1.017, z], [0, 1, 0],
    [[.534, 0], [.53, .08], [.472, .091], [.471, .13], [.31, .182], [.291, .301], [.459, .373],
      [.462, .397], [0, .397]], 18);
  for (const g of drapery(bust, lean, index, s.high)) add(g);
  add(fold([[0, 1.448, 0, .125], [0, 1.541, 0, .09], [0, 1.659, .015, .082]]));
  const shade = s.finish('stone', '#a68b6b');
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(index === 7 ? .383 : .108 + .127 * Math.sin(index),
    .374 * Math.sin(index * 3.71 + .6), .122 * Math.sin(index * 2.34), 'YXZ'));
  portrait(index, s.high, (g, recess) => add(g.scale(1 + .078 * Math.sin(index), 1, 1).applyQuaternion(turn)
    .translate(0, 1.727, .039), recess ? shade : ivory));
  if (bust) return;
  for (const side of [-1, 1]) {
    const [u, v, d] = hands[side < 0 ? 0 : 1];
    const elbow = side * (v > 1.24 ? .362 : .3), lift = v > 1 ? 1.091 : 1.122;
    add(oval(side * .135, .046, .159 + .052 * side * lean, .073, .055, .152));
    add(fold([[side * .14, 1.368, 0, .065], [side * .244, 1.4, .014, .095],
      [side * .297, 1.285, .046, .092], [elbow, lift + .057, .076, .101],
      [elbow, lift + .08, .076, .06]], 5));
    add(fold([[elbow, lift + .1, .073, .073], [elbow, lift, .113, .072],
      [elbow * .59 + u * .41, lift * .65 + v * .35, .066 + .51 * d, .059], [u, v, d, .034]]));
    const angle = -side * (v > 1 ? 1.157 : .124);
    add(oval(u, v, d, .043, .069, .042, angle));
    for (let j = 0; j < 4; j++) {
      const gap = (j - 1.5) * .016;
      add(new THREE.SphereGeometry(1, 6, 4).scale(.01, .046 - .31 * Math.abs(gap), .013).translate(gap, -.034, .031)
        .rotateZ(angle).translate(u, v, d));
    }
  }
  attribute(index, stone, shade, add);
}
