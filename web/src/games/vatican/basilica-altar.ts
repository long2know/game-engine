import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { Bay, effigy, fragment, half, inset, oval, pilaster, sculpture, sheet, strand, turn, type Works } from './basilica-masonry';
import { inscription } from './basilica-mosaic';

export function bee(f: Bay, x: number, y: number, z: number, marble = false) {
  const { m } = f.works;
  const mat = marble ? m.cream : m.gold;
  f.add(mat, new THREE.OctahedronGeometry(.056).scale(.61, 1.28, .66), [x, y, z]);
  for (const sign of [-1, 1]) f.add(mat, new THREE.OctahedronGeometry(.059)
    .scale(.51, 1.33, .29).rotateZ(-sign * .827), [x + .059 * sign, y + .031, z]);
}

function barberini(f: Bay) {
  const { m } = f.works;
  for (const sign of [-1, 1]) {
    f.add(m.cream, new THREE.BoxGeometry(.043, .981, .042).rotateZ(-sign * 1.01), [0, 1.11, .747]);
    f.add(m.marble, new THREE.TorusGeometry(.077, .023, 4, 10), [-sign * .39, .86, .737]);
    f.box(m.marble, [sign * .369, 1.349, .765], [.088, .11, .062]);
  }
  f.boss(m.shade, [0, .881, .723], [.38, .451, .053], 10);
  f.add(m.marble, sheet(10, 8, (u, v) => {
    const edge = Math.sin(Math.PI * v) ** .55 * (.266 + .151 * v);
    return [edge * (u * 2 - 1), .409 + .942 * v,
      .767 + .056 * Math.sin(u * Math.PI) + .016 * Math.cos(4 * u * Math.PI)];
  }));
  for (const sign of [-1, 1]) bee(f, sign * .155, 1.01, .835, true);
  bee(f, 0, .752, .855, true);
  f.boss(m.marble, [0, 1.36, .769], [.135, .179, .101], 8);
  for (const y of [1.306, 1.366, 1.43]) f.box(m.cream, [0, y, .84], [.213, .021, .058]);
}

function solomonicColumn(w: Works, x: number, z: number) {
  const { m, s } = w;
  const f = new Bay(w, [x, 0, -60 + z]);
  f.box(m.shade, [0, .14, 0], [1.66, .28, 1.66]);
  f.box(m.marble, [0, .95, 0], [1.41, 1.53, 1.41]);
  f.solid(`baldacchino-${x}-${z}`, [0, 1, 0], [1.67, 2, 1.67]);
  f.box(m.cream, [0, 1.64, 0], [1.55, .13, 1.55]);
  f.box(m.marble, [0, 1.79, 0], [1.71, .19, 1.71]);
  for (const yaw of [x > 0 ? half : -half, z > 0 ? 0 : Math.PI]) barberini(new Bay(w, f.origin, yaw));
  f.turned(m.bronze, [0, 0, 0], [[.75, 1.855], [.75, 2.02], [.62, 2.09], [.57, 2.27], [.59, 2.41]], 20);
  f.turned(m.gold, [0, 0, 0], [[.65, 2.09], [.65, 2.128], [.59, 2.14]], 20);
  const sign = Math.sign(x * z);
  // The shaft's axis, its fluting and the two climbing vines turn together.
  const spiral = (u: number, v: number, extra = 0): Vec3 => {
    const a = 3 * turn * v * sign, t = u * turn + a;
    const flutes = v < .34 ? .045 * Math.cos(9 * u * turn) : .018 * Math.sin(u * turn * 6 + v * 19);
    const r = .449 - .071 * v + flutes + extra;
    const sway = .172 * Math.min(1, v * 13, (1 - v) * 13);
    return [sway * Math.sin(a) + r * Math.sin(t), 2.31 + 6.65 * v, sway * Math.cos(a) + r * Math.cos(t)];
  };
  f.add(m.bronze, sheet(s.high ? 27 : 18, s.high ? 42 : 30, spiral));
  for (const u of [.04, .54]) {
    f.add(m.gold, strand(Array.from({ length: 29 }, (_, i) => spiral(u, (14 + i) / 42, .019)), .018, 32, 4));
    for (let i = 0; i < 36; i++) {
      const v = (18 + i) / 54, t = u + .022 * (i % 2 ? 1 : -1);
      f.add(i % 3 ? m.bronze : m.gold, new THREE.OctahedronGeometry(1).scale(.063, .163, .044)
        .rotateZ(i % 2 ? .89 : -.32).rotateY((t + 3 * v * sign) * turn), spiral(t, v, .062));
    }
  }
  for (const h of [2.38, 4.53, 6.74, 8.85]) {
    const mid = h > 3 && h < 8, r = mid ? .502 : .6;
    const at: Vec3 = [0, h, mid ? .17 : 0];
    f.turned(m.bronze, at, [[r - .12, -.135], [r, -.058], [r, .076], [r - .117, .14]], 16);
    f.turned(m.gold, at, [[r + .014, -.018], [r + .014, .011]], 16);
  }
  f.turned(m.bronze, [0, 8.84, 0], [[.59, 0], [.52, .27], [.74, .65], [.83, .79]], 16);
  for (let i = 0; i < 12; i++) {
    const a = i * turn / 12;
    f.add(i % 3 ? m.bronze : m.gold, new THREE.OctahedronGeometry(1).scale(.176, .365, .143).rotateX(.41).rotateY(a),
      [.635 * Math.sin(a), 9.22, .635 * Math.cos(a)]);
  }
  f.box(m.bronze, [0, 9.66, 0], [1.61, .18, 1.61]);
  f.box(m.bronze, [0, 9.84, 0], [1.79, .24, 1.79]);
}

function soffit(f: Bay) {
  const { m } = f.works;
  for (let i = 0; i < 48; i++) {
    const ray = new THREE.OctahedronGeometry(1).scale(.072, .077, i % 3 ? .81 : 1.02).translate(0, 0, 1.31);
    f.add(m.gold, ray.rotateY(i * turn / 48), [0, 9.78, 0]);
  }
  f.boss(m.cream, [0, 9.65, 0], [.173, .163, .398], 10);
  f.boss(m.marble, [0, 9.61, -.368], [.142, .127, .146]);
  for (const sign of [-1, 1]) for (let i = 0; i < 5; i++) {
    f.add(m.cream, new THREE.SphereGeometry(1, 6, 4).scale(.57 - i * .043, .086, .139)
      .rotateY(sign * (.43 - .17 * i)), [sign * .516, 9.676, -.22 + .097 * i]);
  }
  f.add(m.gold, new THREE.TorusGeometry(2.34, .067, 5, 40).rotateX(half), [0, 9.83, 0]);
}

function canopy(w: Works) {
  const { m } = w;
  const f = new Bay(w, [0, 0, -60]);
  const drape = m.bronze.clone();
  drape.name = 'Cast bronze valance';
  drape.side = THREE.DoubleSide;
  f.box(m.bronze, [0, 10.238, 0], [6.53, .77, 6.53]);
  soffit(f);
  for (let i = 0; i < 4; i++) {
    const side = new Bay(w, f.origin, i * half);
    const swag = (u: number) => Math.sin(9 * Math.PI * u) ** 2;
    const front = (u: number) => 4.032 - .66 * Math.sin(Math.PI * u) ** 2;
    const hem = (u: number) => 9.145 - .419 * swag(u);
    side.add(drape, sheet(72, 1, (u, v) => [
      8.064 * (u - .5), hem(u) * (1 - v) + 10.29 * v, front(u) + .036 * Math.sin(36 * turn * u) + .066 * swag(u),
    ]));
    side.add(m.panels, inset(sheet(30, 1, (u, v) => [
      (u - .5) * 8.08, 9.964 + v * .27, front(u) + .127,
    ]), 1152, 1204, 256, 76));
    side.add(m.panels, inset(sheet(32, 1, (u, v) => [
      (u - .5) * 4.63, 9.161 + v * .774, front(u) + .109,
    ]), 1152, 1024, 256, 180));
    side.add(m.bronze, sheet(20, 1, (u, v) => [
      (u - .5) * 8.11, 10.59, front(u) + .21 - v * .99,
    ]));
    side.add(m.bronze, sheet(20, 1, (u, v) => [
      (u - .5) * 8.11, 10.23 + .38 * v, front(u) + .21,
    ]));
    for (const h of [0, 9.944, 10.47]) {
      side.add(m.gold, sheet(h ? 24 : 54, 1, (u, v) => [
        8.06 * (u - .5), (h || hem(u) + .049) + .053 * v, front(u) + (h ? .216 : .108),
      ]));
    }
    for (let j = -4; j <= 4; j++) {
      const x = j * .896, z = front(.5 + j / 9);
      if (Math.abs(j) > 2) bee(side, x, 9.49, z + .116);
      side.turned(m.bronze, [x, 8.74, z + .055], [[.08, -.311], [.037, -.126], [.074, -.085], [.031, .065]], 7);
      side.turned(m.gold, [x, 8.74, z + .055], [[.08, -.13], [.08, -.092]], 7);
    }
    for (const sign of [-1, 1]) {
      side.add(m.gold, new THREE.BoxGeometry(.054, .98, .062).rotateZ(sign * .71), [0, 11.07, 3.35]);
      side.add(m.gold, new THREE.TorusGeometry(.099, .027, 4, 8), [sign * .303, 10.728, 3.35]);
      side.boss(m.bronze, [sign * .67, 10.981, 3.44], [.21, .31, .157]);
      side.boss(m.bronze, [sign * .559, 11.32, 3.47], [.154, .159, .141]);
    }
    const corner = new Bay(w, f.origin, (i + .5) * half);
    solomonicColumn(w, i < 2 ? 3.15 : -3.15, i === 0 || i === 3 ? 3.15 : -3.15);
    const volute: Vec3[] = [[0, 11.42, 3.66], [0, 11.72, 3.41], [0, 12.06, 3.62], [0, 11.95, 4.08],
      [0, 11.56, 4.16], [0, 11.07, 3.81], [0, 11.15, 3.29], [0, 12.05, 2.37], [0, 13.61, 1.53],
      [0, 14.08, .93], [0, 13.89, .414]];
    corner.add(m.bronze, strand(volute, .288, 32, 8));
    for (const sign of [-1, 1]) {
      corner.add(m.gold, strand(volute.map(([, y, z]) => [sign * .286, y, z]), .036, 32, 4));
    }
    corner.boss(m.bronze, [0, 11.63, 3.72], [.34, .42, .386]);
    const angel = sheet(7, 10, (u, v) => [1.36 * (u - .5), 10.56 + v * 2.14,
      4.78 + .29 * Math.sin(Math.PI * u) - .14 * v]);
    corner.add(m.figures, fragment(angel, 14));
  }
  f.turned(m.bronze, [0, 0, 0], [[.92, 13.45], [1.07, 13.82], [.73, 14.07], [.38, 14.21]], 16);
  f.boss(m.gold, [0, 14.69, 0], [.613, .613, .613], 16);
  f.box(m.bronze, [0, 15.91, 0], [.107, 1.79, .13]);
  f.box(m.bronze, [0, 16.28, 0], [1.09, .105, .13]);
}

function mensa(w: Works) {
  const { m } = w;
  const f = new Bay(w, [0, 0, -60]);
  f.box(m.verde, [0, .13, 0], [3.78, .26, 2.08]);
  f.solid('papal-altar', [0, .8, 0], [3.78, 1.6, 2.08]);
  f.box(m.marble, [0, .71, 0], [3.28, .98, 1.65]);
  f.box(m.cream, [0, 1.26, 0], [3.71, .19, 1.92]);
  f.box(m.marble, [0, .77, .851], [3.15, .875, .064]);
  f.box(m.shade, [0, .772, .888], [2.86, .69, .026]);
  f.box(m.marble, [0, .772, .911], [2.77, .603, .032]);
  f.add(m.cream, sheet(64, 3, (u, v) => [
    (u - .5) * 3.72, 1.078 + .27 * v + .024 * (1 - v) * Math.cos(14 * turn * u), .967 + .018 * Math.sin(18 * turn * u),
  ]));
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
  back.add(m.vault, sheet(48, 16, halfDome, [9, 4]));
  for (let i = 0; i <= 9; i++) {
    back.add(m.gold, strand(Array.from({ length: 9 }, (_, k) => halfDome(i / 9, k / 8)), .123, 16, 6));
    if (i === 9) break;
    const a = ((i + .5) / 9 - .5) * Math.PI;
    const niche = new Bay(w, back.world([9.15 * Math.sin(a), 0, -9.15 * Math.cos(a)]), -a);
    niche.box(m.stone, [0, 7.12, -.33], [3.46, 14.29, .68], `apse-${i}`);
    if (i === 1 || i === 7) {
      niche.plane(m.shade, [-.16, 3.17, .068], [1.88, 4.26]);
      niche.add(m.shade, oval(1.88, 1.88), [-.16, 5.3, .069]);
      niche.arch(m.marble, [-.16, 5.3, .25], .94, .164, .18);
      niche.box(m.cream, [-.16, 1.17, .268], [1.91, 2.34, .5]);
      niche.box(m.verde, [-.16, 1.21, .55], [1.75, 1.51, .07]);
      niche.box(m.marble, [-.16, 2.42, .324], [2.03, .19, .6]);
      effigy(niche, [-.16, 2.516, .463], 2.7, i === 1 ? 0 : 1, 'doctor');
    } else {
      niche.box(m.shade, [-.14, 3.37, .071], [2.13, 6.12, .135]);
      niche.box(m.marble, [-.14, 3.37, .154], [2.04, 6.03, .092]);
      niche.box(m.cream, [-.14, 3.42, .232], [1.81, 5.68, .09]);
    }
    if (i === 1 || i === 4 || i === 7) {
      niche.box(m.marble, [-.14, 9.26, .12], [2.19, 3.89, .29]);
      niche.plane(m.glass, [-.14, 9.26, .275], [1.83, 3.48]);
      for (const h of [7.27, 11.21]) niche.box(m.cream, [-.14, h, .21], [2.5, .17, .48]);
    } else {
      niche.box(m.cream, [-.14, 9.25, .073], [1.87, 3.25, .142]);
    }
    niche.box(m.cream, [0, 13.11, .18], [3.36, 2.4, .51]);
    for (const y of [11.87, 13.63, 14.03]) niche.box(m.marble, [0, y, .39], [3.33, .19, .83]);
    pilaster(niche, 1.45, 11.85, .97, .39);
    niche.solid(`apse-shaft-${i}`, [1.45, 1.1, .75], [1.2, 2.2, 1.2]);
  }
  back.add(m.text, inscription(sheet(48, 1, (u, v) => [
    -8.54 * Math.cos(Math.PI * u), 12.19 + v * 1.26, -8.54 * Math.sin(Math.PI * u),
  ]), 'chair'));
}

function cathedra(w: Works) {
  const { m } = w;
  const f = new Bay(w, [0, 0, -87.6]);
  for (let i = 0; i < 4; i++) {
    f.box(i % 2 ? m.ochre : m.marble, [0, .13 + .218 * i, 1.14], [10.42 - .65 * i, .26, 4.51 - .56 * i]);
  }
  f.solid('tribune', [0, .51, 1.14], [10.42, 1.02, 4.51]);
  f.box(m.verde, [0, 1.43, 1.39], [8.41, 1.19, 1.96]);
  f.add(m.panels, inset(new THREE.PlaneGeometry(7.83, .86), 1152, 768, 256, 256), [0, 1.44, 2.385]);
  f.box(m.cream, [0, 2.01, 1.39], [8.62, .124, 2.17]);
  f.box(m.gold, [0, 2.86, 2.53], [.053, 1.58, .049]);
  f.box(m.gold, [0, 3.24, 2.53], [.73, .051, .049]);
  f.box(m.bronze, [0, 5.44, .91], [1.98, 3.32, .81]);
  f.box(m.bronze, [0, 4.23, 1.35], [2.34, .79, 1.04]);
  sculpture(f, [0, 3.76, 1.87], 3.07, 4.84, 18);
  for (const sign of [-1, 1]) {
    f.add(m.bronze, strand([[sign * 1.15, 6.54, 1.44], [sign * 1.37, 5.31, 1.76],
      [sign * 1.41, 4.43, 2.49], [sign * 1.83, 3.85, 2.41], [sign * 2.57, 3.72, 2.1]], .142));
    f.boss(m.gold, [sign * 1.39, 4.59, 2.43], [.11, .135, .11]);
  }
  sculpture(f, [-2.96, 2.07, 1.82], 2.34, 3.31, 16);
  sculpture(f, [3.33, 2.07, 1.82], 1.75, 3.28, 17);
  effigy(f, [2.161, 2.07, .91], 2.82, 3, 'doctor');
  const sun = new Bay(w, [0, 11.54, -87.65]);
  for (let i = 0; i < 104; i++) {
    const a = turn * i / 104;
    const reach = 3.06 + 1.59 * Math.abs(Math.cos(a)) + .97 * Math.cos(9 * a) + .314 * Math.sin(i * 8.37);
    sun.add(i % 5 ? m.gold : m.ochre, new THREE.BoxGeometry(.109, reach, .104)
      .translate(0, 2.014 + reach / 2, -.2 - .021 * (i % 4)).rotateZ(a));
  }
  sculpture(sun, [1.24, -4.12, .11], 7.39, 8.43, 19);
  sun.add(m.glory, oval(4.22, 4.97), [0, 0, .39]);
}

export function buildSanctuary(w: Works) {
  apse(w);
  cathedra(w);
  canopy(w);
  mensa(w);
}
