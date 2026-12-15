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
  return carving(flutes ? 16 : 8, count, (t, a) => {
    const u = t * (points.length - 1), lo = Math.min(points.length - 2, Math.floor(u));
    let r = THREE.MathUtils.lerp(points[lo][3], points[lo + 1][3], u - lo);
    if (flutes) r *= 1 + .147 * Math.sin(a * flutes + t * 3);
    const i = Math.round(t * count);
    return path.getPointAt(t).addScaledVector(normals[i], r * Math.cos(a))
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
  const beard = index === 3 || index === 4 || index === 6;
  const contour = section([
    [-.153, .014, .014, .059], [-.142, .051, .068, .049], [-.109, .077, .102, .019],
    [-.069, .096, .112, .006], [-.028, .104, .119, .002], [.018, .106, .121, .001],
    [.082, .106, .119, -.009], [.131, .079, .089, -.015], [.164, 0, 0, -.019],
  ]);
  const lid = (x: number) => -.004 + .007 * ridge(Math.abs(x) - .044, .017);
  const lips = (x: number) => -.087 + .004 * ridge(Math.abs(x) - .01, .009);
  function face(x: number, y: number, c: number) {
    const [_, d, z] = contour(y), w = Math.abs(x);
    const nose = .041 * ridge(w, .014) * ridge(y + .028, .052)
      + .021 * ridge(w, .014) * ridge(y + .048, .014) + .021 * ridge(w - .014, .01) * ridge(y + .054, .01);
    const orbit = ridge(w - .044, .026) * (.014 * ridge(y - lid(w) + .002, .009) - .022 * ridge(y, .021));
    const brow = .015 * ridge(w - .045, .043) * ridge(y - .019 - .006 * ridge(w - .047, .027), .012);
    const cheek = .017 * ridge(w - .059, .032) * ridge(y + .034, .026);
    const mouth = ridge(x, .031) * (.014 * ridge(y - lips(w), .011) - .007 * ridge(y - lips(w), .003));
    return z + d * c + Math.max(0, c) * (nose + orbit + brow + cheek + mouth);
  }
  add(carving(high ? 44 : 32, high ? 42 : 30, (t, angle) => {
    const a = angle - .57 * Math.sin(angle), y = -.153 + .317 * t;
    const x = contour(y)[0] * Math.sin(a);
    return [x, y, face(x, y, Math.cos(a))];
  }));
  function groove(x: number, y: number, r: number): Knot {
    const c = Math.sqrt(1 - (x / contour(y)[0]) ** 2);
    return [x, y, face(x, y, c), r];
  }
  for (const sign of [-1, 1]) {
    add(oval(sign * .101, -.029, -.018, .022, .041, .018, -.227 * sign));
    add(fold([.019, .033, .045, .057, .067].map(u => groove(sign * u, lid(u), .0024))), true);
  }
  add(fold([-.029, -.014, 0, .014, .029].map(x => groove(x, lips(x), .0023))), true);
  add(carving(32, 12, (t, a) => {
    const edge = -.057 + .164 * Math.cos(a) - .036 * Math.sin(4 * a + index);
    const y = THREE.MathUtils.lerp(Math.max(-.109, edge), .19, t);
    const r = Math.sqrt(1 - ((y - .015) / .176) ** 2) * (1 + .073 * Math.sin(19 * a + t * 4));
    return [.128 * r * Math.sin(a), y, -.011 + .152 * r * Math.cos(a)];
  }));
  for (let i = -6; i <= 6; i++) {
    const a = i * .25, wave = .009 * Math.sin(i * 5.66 + index);
    add(oval(.116 * Math.sin(a), .022 + .09 * Math.cos(a) + wave, .117 * Math.cos(a) - .012,
      .026, .039 + wave, .03, .82 * Math.sin(2 * a + index)));
  }
  if (beard) {
    add(carving(28, 10, (t, a) => {
      const r = Math.sin(Math.PI * .86 * t) * (1 + .12 * Math.sin(17 * a - 4 * t));
      return [.094 * r * Math.sin(a), -.209 + .122 * t + .026 * Math.sin(a) ** 2, .074 + .062 * r * Math.cos(a)];
    }));
  } else {
    add(oval(0, .076, -.142, .093, .093, .083));
    add(fold([[-.122, .001, .02, .009], [-.106, .108, .026, .018], [0, .177, .053, .02],
      [.11, .112, .021, .018], [.122, .001, .02, .009]], 4));
  }
}

// The herms at the reveals have square marble shafts, not freestanding
// figures like the larger statues in the transverse gallery.
export function herm(s: Studio, b: DressingBatch, art: Sheet, index: number, x: number, z: number, side: number) {
  const marble = s.finish('marble'), stone = s.finish('stone');
  s.solid(`musei-herm-${side}-${index}`, [x, .9, z], [.32, 1.8, .36]);
  b.box(marble, [x, .703, z], [.302, 1.406, .338]);
  b.box(stone, [x, .067, z], [.326, .134, .36]);
  b.box(marble, [x, 1.455, z], [.303, .1, .339]);
  b.add(marble, new THREE.CylinderGeometry(.151, .151, .337, 10, 1, false, 0, Math.PI)
    .rotateX(Math.PI / 2).rotateZ(Math.PI / 2), [x, 1.504, z]);
  const slot = (index + (side > 0 ? 3 : 0)) % 8;
  const beard = slot < 4 ? .035 : 0;
  const head = carving(s.high ? 22 : 16, s.high ? 17 : 12, (t, angle) => {
    const a = angle - .45 * Math.sin(angle);
    const radius = Math.sin(Math.PI * t) ** .43;
    const jaw = ridge(t - .21, .18) * Math.max(0, Math.cos(a));
    const nose = ridge(a, .23) * ridge(t - .45, .075);
    return [.129 * Math.sin(a) * radius, (t - .5) * (.321 + beard),
      .131 * Math.cos(a) * radius + .044 * nose + (.028 + beard) * jaw];
  });
  const facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(.04, -side * Math.PI / 2
    + .21 * Math.sin(index * 3.71), .044 * Math.cos(index), 'YXZ'));
  b.add(art.material, art.cut(head, [4 + slot * 256, 1412, 248, 120]), [x, 1.786, z], facing);
}

function drapery(bust: boolean, lean: number) {
  const taper = section([
    [.028, .344, .257], [.146, .306, .242], [.617, .255, .196], [.963, .243, .171],
    [1.088, .187, .153], [1.216, .224, .165], [1.37, .252, .169], [1.444, .293, .149],
    [1.506, .188, .122], [1.53, .076, .076],
  ]);
  return carving(48, bust ? 14 : 31, (t, a) => {
    const y = THREE.MathUtils.lerp(bust ? 1.029 : .028, 1.53, t);
    const [w, d] = taper(y);
    const x = Math.sin(a), z = Math.cos(a);
    const flow = a + .24 * x + .134 * Math.sin(2 * a + 3 * y + lean) - lean * .26 * y;
    const drape = .018 * Math.cos(13 * flow) + .008 * Math.cos(22 * flow + .8);
    const shawl = y + .146 * x * lean - .087 * z;
    const roll = .016 * Math.cos(46 * shawl) + .008 * Math.sin(88 * shawl);
    const r = THREE.MathUtils.lerp(drape, roll, THREE.MathUtils.smoothstep(y, .925, 1.17));
    const knee = .104 * ridge(y - .58, .22) * ridge(x - .41 * lean, .41) * Math.max(0, z);
    return [lean * .05 * Math.sin(y * 2.4) + x * (w + r), y, z * (d + r) + knee];
  });
}

export function antiquity(s: Studio, b: DressingBatch, art: Sheet, index: number, x: number, z: number, sign: number) {
  const bust = [1, 3, 4, 6].includes(index);
  const stone = s.finish('stone'), gold = s.finish('gold'), ivory = s.finish('marble'), jasper = s.finish('granite');
  const scale = bust ? 1.95 : 1.43, lean = index % 3 ? 1 : -1;
  const yaw = sign > 0 ? 0 : Math.PI;
  const orientation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const base: Vec3 = [x, bust ? 1.381 - 1.029 * scale : .986, z];
  function add(g: THREE.BufferGeometry, mat: THREE.Material = ivory) {
    b.add(mat, g.scale(scale, scale, scale), base, orientation);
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
  add(drapery(bust, lean));
  add(fold([[0, 1.448, 0, .125], [0, 1.541, 0, .09], [0, 1.659, .015, .082]]));
  for (let j = 0; j < 3; j++) {
    const t = j * .048;
    add(fold([[-lean * .228, 1.417, .008, .033], [-lean * .18, 1.37 - t, .153, .024],
      [0, 1.268 - t, .178, .036], [lean * .202, 1.214 - t, .119, .028], [lean * .213, 1.114 - t, -.058, .02]]));
  }
  const turn = new THREE.Euler(.109, .36 * Math.sin(index * 3.71 + .6), .094 * lean, 'YXZ');
  portrait(index, s.high, (g, recess) => add(g.rotateY(turn.y).rotateX(turn.x).rotateZ(turn.z)
    .translate(0, 1.727, .039), recess ? s.finish('stone', '#a68b6b') : ivory));
  if (bust) return;
  for (const dir of [-1, 1]) {
    const side = lean * dir;
    const end = dir === 1 ? index % 2 ? 1.29 : 1.05 : .857;
    const hand = side * (dir === 1 ? .102 : .311);
    add(oval(side * .135, .046, .146 + .058 * dir, .073, .063, .16, 0));
    add(oval(side * .221, 1.408, .013, .119, .113, .132, .21 * side));
    add(fold([[side * .222, 1.403, .011, .11], [side * .313, 1.268, .016, .102],
      [side * .319, 1.123, .078, .106], [side * .319, 1.138, .078, .067]], 5));
    add(fold([[side * .315, 1.159, .056, .081], [side * .312, 1.076, .169, .069],
      [hand, end, .275, .042]]));
    add(oval(hand, end, .284, .047, .08, .051, .47));
    for (let j = 0; j < 4; j++) add(oval(hand + (j - 1.5) * .016, end - .025, .324, .011, .043, .013, .25));
    if (dir === 1) {
      if (index % 2) add(new THREE.BoxGeometry(.204, .24, .038).rotateZ(.21).translate(hand - .066, end + .061, .27));
      else add(new THREE.CylinderGeometry(.047, .053, .362, 12).rotateZ(1.09).translate(hand, end, .307));
    }
  }
}
