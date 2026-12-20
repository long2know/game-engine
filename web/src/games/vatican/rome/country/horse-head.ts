import { MathUtils } from 'three';
import { hair } from './horse-coat.ts';
import { ear, grip, type HorseForm, type Point, type Ring, sides, tau } from './horse-mesh.ts';

const { sin, cos, PI, abs, min } = Math;
const { lerp, smoothstep } = MathUtils;
const leather = 0x301b15, piping = 0xa36838, brass = 0xe5b665;

// Distance down the face, breadth, bridge and jaw. The cheek is much
// deeper than the nasal bones; the lips flare again below the noseband.
const skull = [
  [-.075, .011, -.007, -.037], [-.064, .056, .025, -.072], [-.044, .084, .052, -.096],
  [-.018, .105, .079, -.109], [.012, .115, .098, -.119], [.049, .122, .111, -.133],
  [.085, .134, .118, -.147], [.118, .136, .115, -.154], [.151, .137, .107, -.161],
  [.178, .134, .1, -.164], [.205, .129, .091, -.163], [.236, .121, .085, -.154],
  [.268, .111, .082, -.137], [.304, .098, .081, -.111], [.336, .091, .081, -.091],
  [.371, .085, .082, -.076], [.399, .083, .084, -.073], [.422, .086, .087, -.074],
  [.443, .093, .093, -.076], [.467, .1, .099, -.08], [.491, .102, .102, -.083],
  [.508, .099, .096, -.086], [.524, .095, .087, -.088], [.545, .089, .078, -.085],
  [.564, .077, .068, -.077], [.578, .06, .054, -.066], [.588, .032, .036, -.037],
  [.592, .002, .012, .002],
];

function face(x: number, t: number, h: number): Point {
  return [x, 1.864 - .828 * t + .561 * h, -1.114 - .561 * t - .828 * h];
}

function contour(t: number, a: number, raise = 0): Point {
  let j = 1;
  while (j < skull.length - 1 && skull[j][0] < t) j++;
  const p = skull[j - 1], q = skull[j], f = (t - p[0]) / (q[0] - p[0]), c = cos(a);
  const w = lerp(p[1], q[1], f), front = lerp(p[2], q[2], f), rear = lerp(p[3], q[3], f);
  const cheek = Math.exp(-(((t - .197) / .084) ** 2));
  const width = w * (1 - .105 * cheek * c - .029 * cos(4 * a) * cheek);
  return face((width + raise) * sin(a), t, lerp(rear, front, .5 + .5 * c) + raise * c);
}

function muzzle(b: HorseForm) {
  b.grid(b.head, 'coat', 0x9e4926, b.high ? 48 : 30, skull.length - 1, (u, _, j) => {
    const a = tau * u, c = cos(a), t = skull[j][0];
    const cheek = Math.exp(-(((t - .175) / .117) ** 2 + ((c + .25) / .45) ** 2));
    const socket = Math.exp(-(((t - .124) / .038) ** 2 + ((c - .54) / .24) ** 2));
    const coat = t > .48 ? 0x513931 : t > .446 ? 0x674230 : t > .408 ? 0x854227 :
      c < -.7 ? 0x833b22 : c > .76 ? 0xad5b31 : 0xa64b27;
    return [contour(t, a), .91 + .16 * c + .17 * cheek - .46 * socket, coat, [.57 * u, t]];
  });
  // An asymmetric star tapering to a narrow broken stripe and a pale snip.
  b.grid(b.head, 'coat', 0xecdac1, 6, 49, (u, v) => {
    const t = .05 + .475 * v;
    const width = (.066 + .221 * Math.exp(-(((v - .157) / .119) ** 2))
      + .092 * v ** 6) * min(1, v * 14, (1 - v) * 23);
    const center = .031 * sin(16 * v) - .056 * cos(6 * v);
    const a = center + (u * 2 - 1) * width * (1 + .1 * cos(112 * v + u * 7));
    return [contour(t, a, .0025), !u || u === 1 ? .69 : .93, v > .87 ? 0xc69377 : 0xeddbb9];
  }, false);
  for (const s of sides) {
    const nostril = (p: number, q: number, depth: number) =>
      face(s * (.078 + .77 * p + .64 * depth), .483 + q + .19 * p, .068 - .64 * p + .77 * depth);
    const lip = [[1.29, -.008, 0x5b3629], [1.12, .001, 0x88604a], [1, .007, 0x735140],
      [.84, .006, 0x442c26], [.69, .002, 0x221618], [.37, .003, 0x190f10], [0, .003, 0x140e0f]];
    b.grid(b.head, 'hide', 0x342421, b.high ? 20 : 12, lip.length - 1, (u, _, j) => {
      const a = tau * u, [r, d, color] = lip[j], y = .034 * sin(a) * r;
      const x = r * .019 * cos(a) * (1 + .26 * sin(a)) - 5 * y * y;
      return [nostril(x, y, d - 5.4 * x * x), 1 - .14 * sin(a), color];
    });
    const line = Array.from({ length: 14 }, (_, i) => {
      const v = i / 13;
      return contour(.421 + .166 * v, s * (1.97 - .373 * v - .087 * sin(PI * v)), .0019);
    });
    b.line(b.head, 'hide', 0x2c1919, line, .0038);
    if (b.high) for (let i = 0; i < 8; i++) {
      const p = contour(.523 + .006 * i, s * (.82 + .46 * sin(2.41 * i)), .001);
      b.sweep(b.head, 'hair', 0xb3916e, [[...p, .00072],
        [p[0] + .027 * s, p[1] - .009 - .013 * sin(2 * i), p[2] - .022, 0]], 3);
    }
  }
}

function eyes(b: HorseForm, s: number) {
  const at = (p: number, q: number, depth: number) =>
    face(s * (.11 - .506 * p + .863 * depth), .119 + q - .107 * p, .056 + .863 * p + .506 * depth);
  const eye = [[.04, .023, -.009, 0x853b20], [.035, .021, 0, 0x68301c],
    [.031, .018, .004, 0x4a2619], [.029, .014, .005, 0x261917], [.026, .013, .006, 0x1a1211],
    [.02, .012, .009, 0x42261a], [.017, .006, .011, 0x703a19], [.015, .0045, .012, 0x0f0c0c],
    [.001, .001, .013, 0x0e0b0d]];
  b.grid(b.blink, 'wet', 0x291717, b.high ? 24 : 16, eye.length - 1, (u, _, j) => {
    const [w, h, depth, color] = eye[j], a = tau * u, x = w * cos(a);
    return [at(x, h * sin(a) * (1 - .27 * abs(cos(a))), depth - 3 * x * x), 1 + .24 * sin(a), color];
  });
  b.oval(b.blink, 'wet', 0xfff5db, at(.008, -.005, .012), .003, .0026, .0034, 8);
  const brow: Ring[] = [], lash: Ring[] = [];
  for (let i = -6; i <= 6; i++) {
    const v = i / 6, r = 1 - v * v;
    brow.push([...at(.044 * v, -.015 - .016 * r, -.01 + .009 * r), .014 * r, .012 * r]);
    lash.push([...at(.029 * v, -.014 * r, .005 + .003 * r), .0036 * r, .003 * r]);
  }
  b.sweep(b.head, 'coat', 0x8b4024, brow, 8);
  b.sweep(b.blink, 'hair', 0x281715, lash, 5);
}

function pinna(b: HorseForm, s: number, i: number) {
  const [x, y, z] = ear(s);
  const rows = [[-.014, .025], [.007, .029], [.032, .032], [.062, .035], [.091, .03],
    [.122, .021], [.143, .012], [.154, .0045], [.155, .0005]];
  b.grid(b.ears[i], 'coat', 0x8b4228, b.high ? 22 : 14, rows.length - 1, (u, _, j) => {
    const a = tau * u, c = cos(a), [h, w] = rows[j], v = h / .155;
    const scoop = c > 0 ? 1.16 * c ** 3 * smoothstep(v, .04, .46) : 0;
    const dye = j > 6 ? 0x502418 : c > .79 ? 0x512921 : c > .46 ? 0xc48659 : 0x884021;
    return [[x + s * (.045 * v + w * sin(a)), y + h,
      z - .039 * v ** 2 + w * (scoop - .725 * c + .18 * sin(a))], .65 + .48 * v, dye];
  });
}

function forelock(b: HorseForm) {
  const n = b.high ? 21 : 13;
  for (let i = 0; i < n; i++) {
    const f = 2 * i / (n - 1) - 1, lock: Ring[] = [];
    const length = .157 + .042 * sin(i * 3.42) - .037 * abs(f);
    for (let j = 0; j <= 9; j++) {
      const v = j / 9, t = -.072 + v * length, a = .44 * f + .146 * sin(5 * v + 2 * f) - .149 * v;
      const p = contour(t, a, .017 + .025 * sin(PI * v) + .006 * sin(i * 2.63 + 8 * v));
      const w = (.011 + .004 * sin(i * 2.13)) * (1 - v ** 3);
      lock.push([...p, w, w * .6, .7 + .4 * v]);
    }
    b.sweep(v => [b.head, b.forelock, smoothstep(v, .3, .92)], 'hair', hair[i % hair.length], lock, 5);
  }
}

function bridle(b: HorseForm) {
  const around = (t: number, arc: number, lift: number) => Array.from({ length: 41 }, (_, i) =>
    contour(t, (i / 20 - 1) * arc, lift));
  for (const [t, w, arc] of [[.043, .012, 1.953], [.369, .017, PI]]) {
    b.line(b.head, 'hide', leather, around(t, arc, .006), w, 8, [0, -.828, -.561], .006);
    for (const side of sides) b.line(b.head, 'hide', piping, around(t + side * .73 * w, arc, .011), .0014, 4);
  }
  for (let i = -5; i <= 5; i++)
    b.oval(b.head, 'metal', brass, contour(.043, .227 * i, .012), .004, .004, .004, 6);
  for (let i = 0; i < 2; i++) {
    const s = sides[i], bit = face(s * .116, .437, -.022);
    const cheek: Point[] = [[s * .039, 1.901, -1.019], [s * .084, 1.89, -1.027],
      ...[[-.023, 1.94], [.042, 1.886], [.094, 1.78], [.147, 1.665], [.196, 1.56],
        [.265, 1.54], [.319, 1.58], [.372, 1.69]].map(([t, a]) => contour(t, a * s, .009)),
      [bit[0], bit[1] + .029, bit[2]]];
    b.line(b.head, 'hide', leather, cheek, .011, 8, [0, .561, -.828], .005);
    b.line(b.head, 'hide', leather, [.03, .09, .15, .21, .28, .313].map((t, j) =>
      contour(t, s * (1.808 + j * .264), .006)), .007);
    for (const j of [3, 8]) {
      const [x, y, z] = cheek[j];
      b.oval(b.head, 'metal', brass, [x + s * .006, y, z], .005, .012, .012, 8);
      b.oval(b.head, 'hide', leather, [x + s * .01, y, z], .002, .007, .007, 8);
    }
    b.line(b.head, 'metal', brass, Array.from({ length: 21 }, (_, j): Point => {
      const a = tau * j / 20;
      return [bit[0], bit[1] + .031 * sin(a), bit[2] + .031 * cos(a)];
    }), .004, 7);
    b.line(b.head, 'metal', brass, [contour(.431, 1.92 * s), bit], .006);

    const hand = grip(s), path: Point[] = [];
    for (let j = 0; j <= 20; j++) {
      const v = j / 20, sag = sin(PI * v);
      path.push([lerp(bit[0], hand[0], v) + s * .087 * sag, lerp(bit[1], hand[1], v) - .061 * sag,
        lerp(bit[2] + .03, hand[2], v)]);
    }
    b.line(v => [b.head, b.hands[i], v], 'hide', leather, path, .01, 7, [0, 1, 0], .0036);
    b.line(v => [b.head, b.hands[i], v * .1], 'hide', 0x5c3222, path.slice(0, 3), .013, 6, [0, 1, 0], .005);
    b.oval(b.head, 'metal', brass, [path[1][0] + .005 * s, path[1][1], path[1][2]], .003, .004, .004, 6);
  }
  b.line(v => [b.hands[Number(v > .5)], b.reinLoop, sin(PI * v)], 'hide', leather, Array.from({ length: 21 }, (_, i): Point => {
    const a = i * PI / 20;
    return [-.15 * cos(a), 1.76 - .134 * sin(a), -.39 + .108 * sin(a)];
  }), .009, 6, [0, 0, 1], .0031);
}

export function buildHead(b: HorseForm) {
  muzzle(b);
  for (let i = 0; i < 2; i++) {
    eyes(b, sides[i]);
    pinna(b, sides[i], i);
  }
  forelock(b);
  bridle(b);
}
