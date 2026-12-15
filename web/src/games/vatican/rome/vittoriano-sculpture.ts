import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { point, relief, sides, stem, up } from '../piazza-stone';
import { king, north, panel, type Site } from './vittoriano-stone';

type Section = [number, number, number, number, number?];

// Local +X is the gaze. Successive, off-centre ellipses run down the figure
// (or from chest to rump), not straight down a lathe axis.
export function carving({ b }: Site, at: Vec3, size = 1, yaw = 0) {
  const place = point(at, yaw);
  const p = (x: number, y: number, z = 0) => place(size * x, size * y, size * z);
  function oval(mat: THREE.Material, x: number, y: number, z: number, a: number, c: number, d: number,
    lean = 0, detail = 0) {
    const form = detail ? new THREE.SphereGeometry(1, detail, Math.ceil(detail * .62)) : new THREE.IcosahedronGeometry();
    b.add(mat, form.scale(a * size, c * size, d * size).rotateZ(lean).rotateY(yaw), p(x, y, z));
  }
  function loft(mat: THREE.Material, rows: Section[], n = 8, pleat = 0, lengthwise = false) {
    const form = new THREE.CylinderGeometry(1, 1, 1, n, rows.length - 1, true);
    const pos = form.attributes.position;
    for (const [i, [level, mid, width, depth, z = 0]] of rows.entries()) for (let j = 0; j <= n; j++) {
      const a = j * 2 * Math.PI / n - north + pleat * Math.sin(i * 1.27);
      const r = 1 + pleat * (j % 2 ? 1 : -.72);
      const x = width * Math.sin(a) * r, side = (z + depth * Math.cos(a) * r) * size;
      const index = i * (n + 1) + j;
      if (lengthwise) pos.setXYZ(index, level * size, (mid - x) * size, side);
      else pos.setXYZ(index, (mid + x) * size, level * size, side);
    }
    const mesh = pleat > .1 ? form.toNonIndexed() : form;
    mesh.computeVertexNormals();
    b.add(mat, mesh.rotateY(yaw), at);
  }
  function link(mat: THREE.Material, from: Vec3, to: Vec3, r: number, tip = r, n = 5) {
    stem(b, mat, p(...from), p(...to), r * size, tip * size, n);
  }
  return { p, oval, loft, link };
}

function wings(w: Site, at: Vec3, size: number, yaw: number, mat: THREE.Material, spread: boolean) {
  const { link } = carving(w, at, size, yaw);
  for (const side of sides) {
    const outline: Vec2[] = spread
      ? [[.044, .61], [.097, .903], [.234, 1.032], [.383, 1.059], [.588, 1.028], [.739, .953]]
      : [[.047, .656], [.122, .898], [.254, 1.057], [.431, 1.159], [.591, 1.2]];
    for (let i = 0; i < 7; i++) {
      const u = i / 7, a = spread ? .708 - .52 * u : .574 - .395 * u;
      const y = spread ? .876 - .17 * u : 1.155 - .436 * u;
      outline.push([a, y], [a - .069, y + .009]);
      link(mat, [-.069, .898 + .101 * (1 - u), side * (.173 + .082 * (1 - u))],
        [-.071, y, side * a], .024, .006, 4);
    }
    relief(w.b, mat, point(at, yaw)(-.14 * size, 0), outline.map(([u, h]) => [-side * u * size, h * size]),
      size * .069, yaw + north);
  }
}

export function figure(w: Site, at: Vec3, h: number, yaw: number, mat: THREE.Material, pose: number,
  wing: 'high' | 'spread' | 'none' = 'none', detailed = false) {
  const { b, m } = w, { p, oval, loft, link } = carving(w, at, h, yaw);
  const lean = .027 * Math.sin(pose * 1.78), step = pose % 2 ? -1 : 1;
  const civic = !detailed && h > 3.1;
  const accent = mat === m.bronze ? m.verdigris : mat === m.white ? m.pale : mat;
  if (wing !== 'none') wings(w, at, h, yaw, mat, wing === 'spread');
  loft(mat, [[.867, .008, .044, .058, lean], [.802, .011, .102, .147, lean],
    [.681, .019, .112, .134], [.573, .002, .086, .115, -lean], [.426, -.01, .116, .141, -lean],
    [.263, .009, .126, .14, -.01], [.015, -.034, .17, .18, .021]], detailed ? 20 : civic ? 12 : 8, .133);
  if (civic || detailed) {
    loft(mat, [[.997, .008, .026, .021, lean], [.961, .008, .072, .066, lean],
      [.913, .016, .069, .067, lean], [.861, .045, .043, .038, lean], [.844, .052, .011, .018, lean]], detailed ? 10 : 6);
    oval(accent, -.022, .946, lean, .066, .077, .079);
    link(mat, [.08, .934, lean], [.097, .903, lean], .012, .016, 4);
    link(accent, [.046, .822, lean - step * .1], [.109, .606, .065 * step], .044, .022);
    if (pose % 3 === 0) b.cylinder(accent, p(.006, .972, lean), .078 * h, .042 * h, up, 7);
  } else oval(mat, .027, .915, lean, .076, .097, .069, .1);
  if (detailed) {
    for (const side of sides) {
      oval(mat, .098, .036, .066 * side, .105, .042, .049);
      oval(accent, .083, .935, lean + .026 * side, .01, .008, .026);
      oval(mat, .009, .936, lean + .064 * side, .046, .053, .024);
    }
    oval(mat, .083, .883, lean, .006, .007, .024);
    for (let j = -2; j <= 2; j++) link(accent, [.069, .565, j * .043],
      [.105, .034, .056 * j + .02], .014, .023);
  }
  for (const side of sides) {
    const raised = side === step && (wing !== 'none' ? pose % 3 !== 0 : pose % 4 === 1);
    const elbow: Vec3 = [.054, raised ? .795 : .625, side * (raised ? .254 : .163)];
    const hand: Vec3 = [.146, raised ? .959 : pose % 3 ? .48 : .67, side * (raised ? .295 : .088)];
    if (wing !== 'none' && side !== step) {
      hand[2] = side * .36;
      hand[1] = .594;
    }
    link(mat, [0, .783, lean + side * .096], elbow, .068, .049);
    link(mat, elbow, hand, .052, .029);
    if (detailed) oval(mat, ...elbow, .053, .055, .054);
    if (detailed || civic) oval(mat, ...hand, .044, .052, .038);
    if (wing !== 'none' && side !== step)
      b.add(mat, new THREE.TorusGeometry(.06 * h, .014 * h, 4, 10).rotateY(north + yaw), p(...hand));
  }
}

function rider(w: Site, at: Vec3) {
  const { m } = w, { loft, link, oval } = carving(w, at);
  const { bronze, verdigris, iron } = m;
  loft(bronze, [[9.71, -.16, .36, .4], [9.26, -.23, .69, 1.09], [8.64, -.13, .72, 1.04],
    [7.46, -.15, .56, .87], [6.66, -.38, .82, 1.14], [6.1, -.38, .92, 1.11]], 14, .035);
  loft(iron, [[9.21, -.63, .34, .92], [7.33, -1.04, .53, 1.06],
    [6.17, -1.51, .72, 1.33], [5.28, -1.98, .65, 1.39]], 16, .16);
  loft(verdigris, [[10.67, -.27, .33, .41], [10.28, -.17, .55, .52], [9.97, -.11, .52, .47],
    [9.57, .018, .389, .39], [9.39, .069, .239, .28]], 12);
  oval(bronze, .426, 10.06, .02, .224, .21, .146, .26, 8);
  oval(iron, .283, 9.7, 0, .34, .412, .394, -.12, 10);
  oval(iron, -.17, 10.57, 0, .639, .48, .622, .07, 12);
  oval(verdigris, .27, 10.42, 0, .563, .089, .566, -.117, 9);
  oval(verdigris, .428, 10.709, 0, .069, .184, .166);
  link(verdigris, [.35, 9.31, -.72], [.751, 8.71, .89], .183, .137, 8);
  link(verdigris, [.16, 9.21, .82], [.667, 7.8, -.52], .097, .081);
  for (let i = 0; i < 5; i++) {
    oval(verdigris, .59 - .042 * i, 8.723 - i * .193, .013, .055, .071, .071);
    oval(iron, .036 - .336 * i, 11.716 - i * .326, -.041, .563, .173, .183, .392 + i * .231, 7);
  }
  for (const side of sides) {
    oval(iron, .527, 9.929, side * .302, .155, .133, .426, -.119, 8);
    oval(iron, .37, 10.251, side * .207, .103, .092, .13);
    oval(verdigris, -.03, 9.16, side * .96, .589, .213, .319, 0, 9);
    const elbow: Vec3 = [-.07, 8.24, 1.38 * side];
    const hand: Vec3 = [side < 0 ? 1.26 : .54, side < 0 ? 8.22 : 7.46, side * .87];
    link(bronze, [-.16, 9.05, side * .85], elbow, .412, .312, 8);
    link(bronze, elbow, hand, .33, .205, 8);
    oval(verdigris, ...hand, .313, .31, .255, 0, 8);
    link(bronze, [-.357, 6.95, .67 * side], [1.11, 5.71, 1.28 * side], .579, .421, 9);
    oval(bronze, 1.09, 5.74, side * 1.3, .426, .464, .372, 0, 8);
    link(iron, [1.06, 5.72, 1.29 * side], [.515, 4.36, 1.57 * side], .403, .267, 8);
    oval(iron, .812, 4.28, 1.57 * side, .59, .26, .289, -.046, 8);
    link(verdigris, [.94, 5.09, 1.572 * side], [.715, 4.08, 1.827 * side], .043);
    for (let j = 0; j < 3; j++) link(verdigris, [.032, 8.624 - j * .335, side * 1.032],
      [.566, 8.717 - j * .335, side * .163], .052, .037, 4);
    for (let j = 0; j < 3; j++) oval(j === 0 ? verdigris : bronze,
      -.42 - j * .338, 11.35 - j * .264, side * .202, .884, .249, .269, .68 - j * .24, 8);
  }
}

function horse(w: Site, at: Vec3, size: number, yaw: number, leg: number, mounted = false) {
  const { bronze, verdigris, iron } = w.m;
  const { loft, link, oval } = carving(w, at, size, yaw);
  loft(bronze, [[3.48, 4.91, .05, .062], [3.21, 4.97, .87, .71], [2.31, 5.12, 1.48, 1.21],
    [.76, 4.98, 1.57, 1.23], [-.91, 4.96, 1.49, 1.29], [-2.37, 5.02, 1.52, 1.28],
    [-3.35, 5.02, 1.26, 1.02], [-3.83, 5.19, .52, .48], [-3.88, 5.3, .06, .06]], mounted ? 14 : 8, 0, true);
  loft(bronze, [[8.64, 3.23, .23, .28], [8.24, 3.12, .86, .58], [7.49, 2.87, 1.11, .69],
    [6.41, 2.17, 1.42, .93], [5.46, 2.02, 1.35, 1.04], [4.87, 2.26, 1.01, .96]], mounted ? 14 : 8);
  loft(verdigris, [[8.63, 3.15, .24, .19], [8.32, 2.69, .43, .412],
    [7.51, 2.01, .49, .53], [6.52, 1.31, .58, .74], [6.19, .82, .39, .75]], 10, .17);
  loft(bronze, [[8.72, 3.689, .19, .29], [8.39, 3.821, .6, .6], [7.93, 3.928, .677, .663],
    [7.37, 4.148, .591, .47], [6.837, 4.53, .446, .39], [6.528, 4.603, .483, .431],
    [6.211, 4.589, .308, .326], [6.139, 4.49, .079, .14]], mounted ? 14 : 7);
  loft(iron, [[5.86, -3.46, .33, .369], [4.98, -3.86, .37, .42], [3.75, -4.01, .346, .455, .11],
    [2.47, -4.39, .414, .389, .44], [1.31, -4.85, .136, .19, .76]], mounted ? 12 : 6, .137);
  for (const side of sides) {
    const a = side * .72, b = side * .91, reach = side === leg;
    link(bronze, [3.51, 8.43, side * .34], [3.46, 9.072, side * .497], .217, .017);
    oval(iron, 4.27, 7.973, side * .567, .163, .129, .099);
    oval(iron, 4.84, 6.63, side * .33, .153, .108, .084);
    const fore: Section[] = reach
      ? [[5.13, 2.46, .619, .54, a], [4.54, 2.88, .82, .432, b], [4.23, 3.56, .78, .361, b],
        [4.02, 4.23, .43, .273, b], [3.21, 4.59, .185, .17, b], [2.81, 4.67, .239, .206, b]]
      : [[5.12, 2.39, .72, .53, a], [3.82, 2.27, .538, .436, a], [2.87, 2.42, .29, .263, a],
        [2.1, 2.421, .258, .23, a], [.992, 2.42, .145, .17, a], [.505, 2.5, .226, .226, a]];
    if (mounted && reach) for (const [i, row] of fore.entries()) row[4] = b + i * .131 * side;
    const back = reach ? -2.55 : -3.61;
    const hind: Section[] = [[5.44, -2.655, .981, .581, a], [4.26, -2.497, .997, .664, a],
      [3.29, -2.438, .624, .482, a], [2.245, back - .038, .339, .282, b],
      [1.797, back - .079, .229, .197, b], [.56, back, .217, .227, b]];
    for (const rows of [fore, hind]) {
      const [y, x, , , z = 0] = rows[rows.length - 1];
      rows.push([y - .269, x + .078, .249, .239, z], [y - .471, x + .17, .338, .262, z]);
      loft(bronze, rows, mounted ? 10 : 5);
      oval(iron, x + .19, y - .427, z, .394, .186, .309, -.198);
    }
    if (!mounted) continue;
    oval(bronze, -2.49, 4.877, a, .962, 1.359, .651, .17, 10);
    oval(bronze, 2.231, 4.86, a, .854, 1.147, .57, -.32, 10);
    for (let j = 0; j < 5; j++) oval(verdigris, 1.65 + j * .291, 6.54 + j * .309,
      side * (.811 - j * .084), .52, .104, .111, .316, 7);
    link(iron, [3.47, 8.61, side * .47], [4.62, 6.944, side * .441], .063);
    link(iron, [4.62, 6.944, side * .441], [3.01, 6.051, side * 1.026], .052);
    link(iron, [3.01, 6.051, side * 1.026], [1.25, 8.22, side * .94], .054);
    link(iron, [1.61, 6.57, side * 1.06], [3.23, 4.779, side * .398], .17);
    oval(verdigris, 3.32, 4.8, side * .37, .18, .193, .223, 0, 8);
    oval(verdigris, 3.875, 7.922, side * .634, .147, .156, .047, .033, 7);
    oval(iron, -.334, 5.909, side * 1.064, 1.679, .777, .25, -.076, 9);
    link(verdigris, [-1.827, 5.513, side * 1.27], [.819, 5.136, side * 1.263], .073);
    link(iron, [-.746, 5.657, side * 1.276], [-.598, 3.842, side * .994], .145, .121);
  }
  if (mounted) {
    loft(iron, [[7.034, 4.379, .491, .464], [6.844, 4.548, .494, .447]], 12);
    rider(w, at);
  }
}

export function equestrian(w: Site) {
  const { b, m, solid } = w, x = -4.64;
  const at: Vec3 = [x, king, 0];
  solid('Chiaradia', [x, king + 4, 0], [13.54, 8, 8.34]);
  for (const [base, height, width] of [[0, .26, 8.4], [.26, .35, 8.14], [.61, 1.72, 7.89], [2.33, .3, 8]]) {
    b.box(base === .61 ? m.block : m.pale, [x, king + base + height / 2, 0], [width + 5.17, height, width]);
  }
  panel(w, m.festoon, [x + 6.55, king + 1.41, 0], 7.7, 1.62, 2);
  const cornice: Vec2[] = [[3.87, 2.63], [3.54, 2.85], [3.19, 3.43], [3.16, 3.72], [3.34, 3.82],
    [3.29, 4.07], [2.69, 4.11], [2.69, 7.25], [3.11, 7.27], [3.34, 7.81], [3.39, 8.09],
    [3.59, 8.17], [3.62, 8.59], [3.13, 8.75], [2.66, 9.22], [2.58, 9.56], [2.79, 9.78], [2.72, 10], [0, 10]];
  b.add(m.white, new THREE.LatheGeometry(cornice.map(v => new THREE.Vector2(...v)), 28).scale(1.76, 1, 1), at);
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    figure(w, [x + 4.82 * Math.cos(a), king + 4.08, 2.74 * Math.sin(a)], 3.18, -a, m.pale, i);
  }
  b.box(m.bronze, [x, king + 10.09, 0], [8.59, .18, 3.36]);
  horse(w, [x, king + 10.18, 0], 1, 0, -1, true);
}

export function quadriga(w: Site, z: number) {
  const { b, m } = w, at: Vec3 = [-56.93, 70, z];
  for (const side of sides) {
    const line = z + side * 1.61;
    b.add(m.bronze, new THREE.TorusGeometry(1.39, .119, 5, 16), [-56.93, 71.4, line]);
    for (let i = 0; i < 5; i++) {
      const dx = 1.4 * Math.cos(i * Math.PI / 5), dy = 1.4 * Math.sin(i * Math.PI / 5);
      stem(b, m.bronze, [-56.93 + dx, 71.4 + dy, line], [-56.93 - dx, 71.4 - dy, line], .054, .054, 4);
    }
    stem(b, m.bronze, [-57.6, 71.66, line], [-48.79, 72.47, z + side * 2.064], .113);
    for (let j = 0; j < 2; j++) horse(w, [-52.09 - j * .66, 70, z + side * (1.53 + j * 3.41)],
      .618, -side * (.064 + j * .33), side * (j ? 1 : -1));
  }
  b.cylinder(m.bronze, [-56.93, 71.83, z], 1.63, 1.13, up, 10, 1.251);
  b.cylinder(m.verdigris, [-56.93, 72.381, z], 1.71, .164, up, 10);
  figure(w, [at[0], 72.39, at[2]], 7.17, 0, m.bronze, 1, 'high', true);
  stem(b, m.bronze, [-55.68, 72.45, z - 2.17], [-55.68, 80.18, z - 2.17], .082);
}

export function lion(w: Site, at: Vec3) {
  const { m, b } = w, { p, oval, link } = carving(w, at);
  oval(m.white, -.39, .86, 0, 1.66, .661, .629, 0, 10);
  oval(m.pale, 1.06, 1.36, 0, .667, 1.02, .667, -.17, 12);
  oval(m.white, 1.33, 1.93, 0, .649, .601, .619, 0, 12);
  oval(m.pale, 1.77, 1.776, 0, .426, .291, .304, -.033, 9);
  for (const side of sides) {
    oval(m.white, 1.08, 2.307, side * .39, .18, .24, .175);
    oval(m.white, -1.12, .68, side * .397, .792, .663, .36, 0, 8);
    oval(m.white, 1.53, .163, side * .388, .477, .191, .191, 0, 8);
    link(m.white, [1.02, 1.12, side * .388], [1.34, .17, side * .388], .235, .169);
    for (let j = 0; j < 6; j++) {
      const y = 1.31 + j * .144;
      oval(m.pale, -.245, y, side * .556, 1.484, .164, .134, -.31 + j * .028, 7);
    }
  }
  b.box(m.pale, p(0, -.132), [4.26, .286, 1.46]);
}
