import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { Bay, effigy, half, marbleColumn, oval, sheet, strand, turn, type Works } from './basilica-masonry';

function solomonicColumn(w: Works, x: number, z: number) {
  const { m, s } = w;
  const f = new Bay(w, [x, 0, -60 + z]);
  f.box(m.verde, [0, .14, 0], [1.66, .28, 1.66]);
  f.box(m.marble, [0, .95, 0], [1.41, 1.53, 1.41]);
  f.solid(`baldacchino-${x}-${z}`, [0, 1, 0], [1.67, 2, 1.67]);
  f.box(m.ochre, [0, 1.64, 0], [1.55, .13, 1.55]);
  f.box(m.marble, [0, 1.79, 0], [1.71, .19, 1.71]);
  for (const side of [-1, 1]) {
    f.boss(m.gold, [0, .95, .71 * side], [.45, .551, .105]);
    f.boss(m.bronze, [0, .95, .76 * side], [.37, .463, .114]);
    for (const k of [-1, 1]) {
      f.add(m.gold, new THREE.BoxGeometry(.038, .57, .04).rotateZ(k * .69), [0, .94, .88 * side]);
      f.add(m.gold, new THREE.TorusGeometry(.079, .021, 4, 10), [.18 * k, 1.16, .88 * side]);
    }
  }
  f.turned(m.bronze, [0, 0, 0], [[.75, 1.855], [.75, 2.02], [.62, 2.09], [.57, 2.27], [.59, 2.41]], 20);
  f.turned(m.gold, [0, 0, 0], [[.65, 2.09], [.65, 2.19], [.59, 2.22]], 20);
  const sign = Math.sign(x * z);
  // The shaft's axis, its fluting and the two climbing vines turn together.
  const spiral = (u: number, v: number, extra = 0): Vec3 => {
    const a = 3.16 * turn * v * sign, t = u * turn + a;
    const flutes = v < .3 ? .036 * Math.sin(u * turn * 9) : .022 * Math.sin(u * turn * 5);
    const r = .436 - .058 * v + flutes + extra;
    return [.131 * Math.sin(a) + r * Math.sin(t), 2.31 + 6.65 * v, .131 * Math.cos(a) + r * Math.cos(t)];
  };
  f.add(m.bronze, sheet(s.high ? 27 : 18, s.high ? 54 : 36, spiral));
  for (const u of [.2, .71]) {
    f.add(m.gold, strand(Array.from({ length: 42 }, (_, i) => spiral(u, i / 41, .014)), .031, 49, 5));
    for (let i = 8; i < 26; i++) {
      const v = i / 26;
      f.add(m.gold, new THREE.OctahedronGeometry(1).scale(.078, .164, .052)
        .rotateZ(i % 2 ? .89 : -.32).rotateY((u + 3.16 * v * sign) * turn), spiral(u, v, .026));
    }
  }
  for (const h of [2.38, 4.36, 8.85]) {
    f.turned(m.gold, [0, h, 0], [[.5, -.11], [.625, -.079], [.625, .057], [.49, .09]], 16);
  }
  f.turned(m.bronze, [0, 8.84, 0], [[.59, 0], [.52, .27], [.74, .65], [.83, .79]], 16);
  for (let i = 0; i < 12; i++) {
    const a = i * turn / 12;
    f.add(m.gold, new THREE.OctahedronGeometry(1).scale(.137, .322, .11).rotateX(.41).rotateY(a),
      [.635 * Math.sin(a), 9.22, .635 * Math.cos(a)]);
  }
  f.box(m.gold, [0, 9.66, 0], [1.61, .18, 1.61]);
  f.box(m.bronze, [0, 9.84, 0], [1.79, .24, 1.79]);
}

function canopy(w: Works) {
  const { m } = w;
  const f = new Bay(w, [0, 0, -60]);
  const drape = m.bronze.clone();
  drape.name = 'Cast bronze valance';
  drape.side = THREE.DoubleSide;
  f.box(m.bronze, [0, 10.12, 0], [7.93, .53, 7.93]);
  f.box(m.gold, [0, 10.43, 0], [8.11, .12, 8.11]);
  f.box(m.bronze, [0, 10.55, 0], [8.22, .18, 8.22]);
  f.add(m.glory, oval(3.51, 3.51).rotateX(half), [0, 9.839, 0]);
  f.add(m.gold, new THREE.TorusGeometry(1.83, .098, 6, 40).rotateX(half), [0, 9.83, 0]);
  for (let i = 0; i < 4; i++) {
    const side = new Bay(w, f.origin, i * half);
    const hem = (u: number) => 9.24 - .34 * Math.sin(9 * Math.PI * u) ** 2;
    side.add(drape, sheet(90, 4, (u, v) => [
      7.93 * (u - .5), hem(u) * (1 - v) + 9.92 * v, 3.97 + .052 * Math.sin(45 * turn * u) + .083 * Math.sin(9 * Math.PI * u) ** 2,
    ]));
    side.add(m.gold, strand(Array.from({ length: 55 }, (_, j) => [7.93 * (j / 54 - .5), hem(j / 54) + .07, 4.09]),
      .036, 72, 5));
    side.box(m.gold, [0, 9.85, 3.97], [8.05, .065, .21]);
    for (let j = -4; j <= 4; j++) {
      const x = j * .881;
      side.boss(m.gold, [x, 9.54, 4.087], [.108, .191, .064], 6);
      side.turned(m.gold, [x, 8.89, 4.014], [[.088, -.24], [.043, -.113], [.076, -.06], [.031, .05]], 7);
    }
    const corner = new Bay(w, f.origin, (i + .5) * half);
    solomonicColumn(w, i < 2 ? 3.15 : -3.15, i === 0 || i === 3 ? 3.15 : -3.15);
    const volute: Vec3[] = [[0, 11.47, 4.04], [0, 11.49, 3.57], [0, 11.94, 3.5], [0, 12.19, 3.96],
      [0, 11.84, 4.42], [0, 11.18, 4.13], [0, 11.13, 3.03], [0, 13.29, 1.68], [0, 13.84, .53]];
    corner.add(m.bronze, strand(volute, .204, 32, 8));
    for (const sign of [-1, 1]) {
      corner.add(m.gold, strand(volute.map(([, y, z]) => [sign * .187, y, z]), .042, 32, 5));
      corner.add(m.gold, new THREE.SphereGeometry(1, 6, 6).scale(.204, .68, .069).rotateZ(-sign * .44),
        [sign * .362, 11.95, 4.68]);
    }
    effigy(corner, [0, 10.64, 4.93], 1.67, i + 2, true);
  }
  f.turned(m.bronze, [0, 0, 0], [[.92, 13.45], [1.07, 13.82], [.73, 14.07], [.38, 14.21]], 16);
  f.boss(m.gold, [0, 14.57, 0], [.58, .58, .58], 16);
  f.box(m.gold, [0, 15.84, 0], [.143, 1.86, .17]);
  f.box(m.gold, [0, 16.24, 0], [1.09, .129, .17]);
}

function mensa(w: Works) {
  const { m } = w;
  const f = new Bay(w, [0, 0, -60]);
  f.box(m.verde, [0, .13, 0], [3.78, .26, 2.08]);
  f.solid('papal-altar', [0, .8, 0], [3.78, 1.6, 2.08]);
  f.box(m.marble, [0, .71, 0], [3.28, .98, 1.65]);
  f.box(m.cream, [0, 1.26, 0], [3.71, .19, 1.92]);
  f.box(m.velvet, [0, .83, .977], [2.41, 1.06, .048]);
  for (const x of [-1.14, 1.14]) f.box(m.gold, [x, .82, 1.01], [.064, 1.04, .032]);
  f.box(m.gold, [0, .82, 1.018], [.074, .74, .052]);
  f.box(m.gold, [0, .95, 1.018], [.51, .074, .052]);
  const flame = new THREE.MeshBasicMaterial({ name: 'Beeswax flames', color: 0xffdc83, toneMapped: false });
  for (const x of [-1.46, -1.05, -.64, .64, 1.05, 1.46]) {
    f.turned(m.gold, [x, 1.34, -.59], [[.117, 0], [.116, .08], [.039, .15], [.057, .33], [.15, .36], [.15, .41]], 10);
    f.turned(m.cream, [x, 1.75, -.59], [[.063, 0], [.061, .39], [0, .4]], 10);
    f.boss(flame, [x, 2.21, -.59], [.032, .093, .032]);
  }
  f.box(m.gold, [0, 2.07, -.57], [.038, 1.43, .063]);
  f.box(m.gold, [0, 2.44, -.57], [.63, .048, .061]);
}

function apse(w: Works) {
  const { m } = w;
  const back = new Bay(w, [0, 0, -81]);
  const halfDome = (u: number, v: number): Vec3 => {
    const a = Math.PI * (u - .5), r = 9.25 * Math.cos(v * half);
    return [r * Math.sin(a), 14.21 + 9.25 * Math.sin(half * v), -r * Math.cos(a)];
  };
  back.add(m.heaven, sheet(48, 16, halfDome, [2, 1]));
  for (let i = 0; i <= 9; i++) {
    back.add(m.gold, strand(Array.from({ length: 9 }, (_, k) => halfDome(i / 9, k / 8)), .123, 16, 6));
    if (i === 9) break;
    const a = ((i + .5) / 9 - .5) * Math.PI;
    const niche = new Bay(w, back.world([9.15 * Math.sin(a), 0, -9.15 * Math.cos(a)]), -a);
    niche.box(m.shade, [0, 7.12, -.33], [3.46, 14.29, .68], `apse-${i}`);
    niche.add(m.velvet, sheet(20, 6, (u, v) => [
      (u - .5) * 2.86, .14 + 11.8 * v, .14 + .093 * Math.sin(u * 5 * turn + .55 * Math.sin(3 * v)),
    ]));
    niche.add(m.gold, strand([[-1.48, 11.81, .29], [0, 10.59 + .35 * (i % 2), .28], [1.48, 11.81, .29]], .06));
    niche.box(m.cream, [0, 13.11, .18], [3.36, 2.4, .51]);
    for (const y of [11.87, 13.63, 14.03]) niche.box(m.gold, [0, y, .31], [3.33, .18, .63]);
    marbleColumn(niche, 1.45, .75, 0, 11.85, .47);
    niche.solid(`apse-shaft-${i}`, [1.45, 1.1, .75], [1.2, 2.2, 1.2]);
  }
  back.add(m.frieze, sheet(48, 1, (u, v) => [
    -8.54 * Math.cos(Math.PI * u), 12.19 + v * 1.26, -8.54 * Math.sin(Math.PI * u),
  ]));
}

function cathedra(w: Works) {
  const { m } = w;
  const f = new Bay(w, [0, 0, -87.6]);
  for (let i = 0; i < 4; i++) {
    f.box(i % 2 ? m.ochre : m.marble, [0, .13 + .218 * i, 1.14], [10.42 - .65 * i, .26, 4.51 - .56 * i]);
  }
  f.solid('tribune', [0, .51, 1.14], [10.42, 1.02, 4.51]);
  f.box(m.bronze, [0, 1.67, 1.39], [5.22, 1.62, 1.96]);
  f.box(m.gold, [0, 2.47, 1.39], [5.41, .21, 2.17]);
  f.box(m.gold, [0, 1.64, 2.39], [4.61, 1.23, .13]);
  f.box(m.verde, [0, 1.64, 2.48], [4.39, 1.02, .13]);
  f.plane(m.insignia, [0, 1.64, 2.56], [.64, .96]);
  f.box(m.ebony, [0, 4.39, .91], [2.93, 4.27, .81]);
  f.box(m.gold, [0, 4.92, 1.38], [2.75, 3.21, .14]);
  f.box(m.velvet, [0, 4.93, 1.48], [2.31, 2.72, .14]);
  f.box(m.bronze, [0, 3.4, 1.79], [3.38, .34, 1.48]);
  f.box(m.gold, [0, 5.07, 1.6], [.14, 1.72, .12]);
  f.box(m.gold, [0, 5.4, 1.6], [1.01, .14, .12]);
  f.arch(m.gold, [0, 6.02, 1.57], 1.32, .27, .33);
  for (const sign of [-1, 1]) {
    f.box(m.bronze, [sign * 1.49, 4.37, 1.84], [.33, .27, 1.61]);
    f.boss(m.gold, [sign * 1.49, 4.37, 2.64], [.23, .23, .23]);
    f.turned(m.bronze, [sign * 1.49, 0, 2.32], [[.27, 2.49], [.13, 2.87], [.22, 3.18],
      [.18, 3.65], [.103, 4.01], [.24, 4.31]]);
    f.turned(m.gold, [sign * 1.49, 0, 1.49], [[.19, 3.45], [.12, 4.16], [.14, 6.23], [.27, 6.48], [0, 6.83]]);
    f.add(m.gold, new THREE.TorusGeometry(.33, .057, 5, 18), [sign * 1.22, 1.64, 2.56]);
    effigy(f, [sign * 3.2, .93, 1.55], 3.98, 2 + sign, true);
    for (let i = 0; i < 5; i++) {
      f.add(m.gold, new THREE.SphereGeometry(1, 7, 4).scale(.18, .97, .082).rotateZ(-sign * (.34 + .22 * i)),
        [sign * (5.77 + .093 * i), 8.39 - .17 * i, -.036]);
      f.boss(m.cream, [sign * (4.06 + .4 * i), 6.07 - .14 * Math.sin(i * 2), -.032 * i], [.63, .48, .58], 7);
    }
    effigy(f, [sign * 5.16, 6.14, .13], 2.83, sign, true);
  }
  const sun = new Bay(w, [0, 10.56, -87.65]);
  for (let i = 0; i < 72; i++) {
    const a = turn * i / 72;
    const reach = 4.19 + .97 * Math.sin(i * 9.761) + .76 * Math.cos(2 * a);
    sun.add(i % 5 ? m.gold : m.ochre, new THREE.OctahedronGeometry(1)
      .scale(.176, reach / 2, .174).translate(0, 1.2 + reach / 2, 0).rotateZ(a));
  }
  sun.add(m.glory, oval(4.11, 5.18), [0, 0, .35]);
  sun.add(m.gold, new THREE.TorusGeometry(2.09, .23, 7, 40).scale(1, 1.26, 1), [0, 0, .34]);
  for (let i = 0; i < 32; i++) {
    const a = turn * i / 32, l = 4.23 + .57 * Math.sin(6.1 * i);
    const r = .48 + .17 * Math.cos(6 * a);
    sun.boss(i % 3 ? m.cream : m.ochre, [l * Math.sin(a), 3.99 * Math.cos(a), -.03 + .45 * Math.sin(i)],
      [r * 1.59, r, r * .87], 9);
    if (i % 2) sun.boss(m.marble, [(l + .45) * Math.sin(a), 4.41 * Math.cos(a), .18],
      [r * 1.13, r * 1.23, r], 6);
  }
}

export function buildSanctuary(w: Works) {
  apse(w);
  cathedra(w);
  canopy(w);
  mensa(w);
}
