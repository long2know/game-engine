import { type BufferGeometry, MathUtils, Vector3 } from 'three';
import { type HorseForm, type Leg, type Point, type Ring, tau, type Weight } from './horse-mesh.ts';

const { sin, cos, exp, abs, max, min, PI } = Math;
const { lerp, smoothstep } = MathUtils;

// One continuous skin from the dock, over the loins and withers to the
// poll. The ventral edge follows the tuck of the flank, sternum and throat.
type Section = [backZ: number, top: number, bellyZ: number, base: number, width: number, taper: number];
const ribs: Section[] = [
  [.891, 1.166, .891, 1.165, .001, 0], [.883, 1.273, .875, 1.014, .118, .01],
  [.839, 1.367, .819, .931, .201, -.02], [.781, 1.436, .747, .881, .257, -.05],
  [.709, 1.485, .679, .858, .29, -.08], [.625, 1.511, .594, .85, .306, -.09],
  [.54, 1.517, .483, .86, .315, -.09], [.461, 1.503, .391, .855, .318, -.07],
  [.374, 1.48, .31, .826, .315, -.03], [.271, 1.459, .227, .789, .319, .04],
  [.157, 1.441, .124, .757, .333, .09], [.045, 1.434, .021, .744, .341, .12],
  [-.06, 1.448, -.079, .745, .34, .145], [-.165, 1.486, -.182, .757, .327, .19],
  [-.258, 1.525, -.278, .773, .311, .23], [-.326, 1.551, -.376, .784, .294, .27],
  [-.394, 1.558, -.499, .795, .284, .28], [-.456, 1.564, -.615, .836, .272, .26],
  [-.514, 1.589, -.718, .894, .25, .24], [-.567, 1.63, -.776, .99, .233, .21],
  [-.62, 1.681, -.813, 1.104, .219, .2], [-.675, 1.736, -.835, 1.225, .196, .2],
  [-.733, 1.793, -.855, 1.328, .179, .19], [-.793, 1.844, -.89, 1.417, .164, .17],
  [-.858, 1.883, -.932, 1.485, .15, .15], [-.925, 1.907, -.974, 1.543, .138, .13],
  [-.992, 1.917, -1.011, 1.574, .13, .1], [-1.048, 1.911, -1.055, 1.603, .12, .08],
  [-1.106, 1.888, -1.088, 1.64, .11, .04], [-1.14, 1.843, -1.124, 1.672, .082, 0],
  [-1.164, 1.776, -1.152, 1.723, .035, 0], [-1.172, 1.75, -1.172, 1.749, .001, 0],
];

function section(j: number, angle: number, lift = 0): Point {
  const [z, top, under, base, w, taper] = ribs[j];
  const c = cos(angle), s = sin(angle), h = (1 - c) / 2;
  const cleft = smoothstep(z, .3, .73) * exp(-36 * s * s);
  const crest = smoothstep(-z, .09, .42) * max(0, c) ** 9;
  const x = s * (w * (1 - taper * max(0, c)) + lift);
  return [x, lerp(top, base, h) + c * lift - .021 * cleft - .104 * crest * (1 - c),
    lerp(z, under, h) - .033 * cleft];
}

// Fit the pad and girth to the same inclined sections, not to a cylinder.
export function back(z: number, angle: number, lift: number): Point {
  let p = section(6, angle, lift);
  for (let i = 7; i < ribs.length; i++) {
    const q = section(i, angle, lift);
    if (q[2] <= z) {
      const t = (p[2] - z) / (p[2] - q[2]);
      return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), z];
    }
    p = q;
  }
  return p;
}

export function neckWeight(z: number) {
  return smoothstep(-z, .424, .952);
}

function barrel(b: HorseForm) {
  const skin = (_: number, j: number): Weight => {
    const z = ribs[j][0];
    return z < -.95 ? [b.neck, b.head, smoothstep(-z, .98, 1.16)] : [b.body, b.neck, neckWeight(z)];
  };
  b.grid(skin, 'coat', 0xa4502b, b.high ? 48 : 28, ribs.length - 1, (u, _, j) => {
    const a = u * tau, c = cos(a), s = sin(a), p = section(j, a);
    const [x, y, z] = p, rim = abs(x);
    const saddle = (1 - smoothstep(abs(z), .369, .495)) * smoothstep(y, .946, 1.14);
    const mane = smoothstep(-z, .41, .9) * smoothstep(c, .2, .97) * (x > 0 ? .48 : .21);
    const spine = smoothstep(c, .79, 1) * smoothstep(z, .31, .67);
    const fold = exp(-(((y - .78 + .84 * z) / .066) ** 2)) * smoothstep(-z, .57, .89);
    const vein = sin(7 * a - 1.7 * j) * sin(4 * a + .44 * j);
    const shade = (.91 + .17 * c + .055 * s * s + .033 * vein) * (1 - .27 * saddle - mane - .17 * spine);
    p[0] *= 1 - .043 * fold;
    return [p, shade * (1 - .17 * fold), c < -.55 ? 0x844329 : c > .69 ? 0x8c4024 : 0x994825,
      [y + .73 * rim + .13 * z, z - .42 * x]];
  });
}

// A shoulder slides under the same short coat as the rib cage. Average
// both sides of each attachment in rest space, before the joints move.
export function blendCoat(g: BufferGeometry) {
  const { position, normal, color, surface } = g.attributes;
  type Sample = { i: number; p: Vector3; n: Vector3; dye: Vector3 };
  const patches: Sample[][] = [[], [], [], []];
  for (let i = 0; i < position.count; i++) {
    if (surface.getZ(i)) continue;
    const p = new Vector3().fromBufferAttribute(position, i);
    if (p.y < .613 || p.y > 1.566 || abs(p.z) < .089 || abs(p.z) > .97) continue;
    patches[Number(p.x > 0) + 2 * Number(p.z > 0)].push({ i, p,
      n: new Vector3().fromBufferAttribute(normal, i), dye: new Vector3().fromBufferAttribute(color, i) });
  }
  const out = new Vector3(), tint = new Vector3();
  for (const patch of patches) for (const { i, p, n, dye } of patch) {
    const mix = smoothstep(abs(p.x), .034, .134) * smoothstep(abs(p.z), .118, .289)
      * smoothstep(p.y, .686, .944) * (1 - smoothstep(p.y, 1.375, 1.535)) * (1 - smoothstep(-p.z, .7, .918));
    if (!mix) continue;
    out.setScalar(0); tint.setScalar(0);
    let sum = 0;
    for (const other of patch) {
      const d = p.distanceToSquared(other.p) / (.182 * .182);
      if (d >= 1 || other.p.x * other.n.x < -.029) continue;
      const weight = (1 - d) ** 3;
      out.addScaledVector(other.n, weight);
      tint.addScaledVector(other.dye, weight);
      sum += weight;
    }
    if (!sum) continue;
    out.normalize().lerp(n, 1 - mix).normalize();
    tint.multiplyScalar(1 / sum).lerp(dye, 1 - mix);
    normal.setXYZ(i, out.x, out.y, out.z);
    color.setXYZ(i, tint.x, tint.y, tint.z);
  }
}

// Cross-sections include the scapula and haunch, down to the narrow
// cannon, flexor tendons and the flared joint above the pastern.
type Limb = [height: number, offset: number, width: number, front: number, back: number];
const fore: Limb[] = [
  [1.472, .124, .023, -.47, -.402], [1.407, .137, .062, -.56, -.336],
  [1.332, .164, .093, -.643, -.31], [1.249, .181, .115, -.728, -.323],
  [1.17, .182, .127, -.774, -.344], [1.1, .173, .137, -.775, -.338],
  [1.005, .163, .139, -.744, -.327], [.914, .155, .128, -.689, -.326],
  [.853, .149, .11, -.637, -.333], [.813, .146, .099, -.613, -.344],
  [.772, .146, .092, -.606, -.382], [.714, .145, .079, -.602, -.407],
  [.66, .145, .064, -.584, -.435], [.602, .145, .052, -.574, -.456],
  [.56, .145, .05, -.582, -.464], [.532, .145, .053, -.591, -.467],
  [.506, .145, .052, -.59, -.461], [.478, .145, .046, -.582, -.468],
  [.448, .145, .038, -.561, -.473],
];
const hind: Limb[] = [
  [1.478, .132, .035, .443, .578], [1.419, .158, .088, .345, .714],
  [1.338, .183, .116, .272, .798], [1.249, .194, .14, .23, .864],
  [1.156, .179, .158, .215, .897], [1.06, .178, .155, .213, .883],
  [.976, .178, .143, .199, .836], [.905, .176, .131, .187, .791],
  [.854, .176, .117, .185, .756], [.808, .173, .111, .217, .733],
  [.749, .166, .099, .287, .712], [.7, .161, .088, .349, .696],
  [.653, .158, .075, .411, .687], [.608, .156, .061, .485, .685],
  [.57, .155, .052, .534, .701], [.541, .154, .05, .556, .705],
  [.512, .153, .049, .566, .694], [.481, .153, .043, .575, .674],
  [.448, .153, .039, .579, .664],
];

function leg(b: HorseForm, l: Leg) {
  const { s, front, sole, upper, lower, cannon, pastern, hoof } = l;
  const x = abs(sole.x), z = sole.z, n = b.high ? 24 : 14;
  const stocking = front ? s > 0 ? .212 : 0 : s < 0 ? .326 : .115;
  const rows = (front ? fore : hind).slice();
  for (const [y, w, f, r] of [[.41, .034, .033, .108], [.355, .032, .034, .105],
    [.295, .031, .034, .106], [.252, .034, .032, .109], [.225, .042, .025, .121],
    [.201, .048, .02, .13], [.184, .048, .016, .125], [.163, .042, .011, .111],
    [.134, .039, -.003, .088], [.099, .044, -.022, .074], [.078, .053, -.034, .075],
    [.055, .042, -.029, .069]]) rows.push([y, x, w, z + f, z + r]);
  if (stocking) {
    const i = rows.findIndex(([y]) => y < stocking), a = rows[i - 1], c = rows[i];
    const t = (a[0] - stocking) / (a[0] - c[0]);
    const ring = a.map((p, k) => lerp(p, c[k], t)) as Limb;
    rows.splice(i, 0, ring, [...ring]);
  }
  function skin(_: number, j: number, u: number): Weight {
    const y = rows[j][0], rear = (1 - cos(tau * u)) * .5;
    if (y > .955) return [upper, b.body, smoothstep(y, .893 - .041 * rear, front ? 1.247 : 1.18)];
    if (y > .649) return [upper, lower, 1 - smoothstep(y, .719, .955)];
    if (y > .322) return [lower, cannon, 1 - smoothstep(y, .456, .585)];
    if (y > .124) return [cannon, pastern, 1 - smoothstep(y, .173, .226)];
    return [pastern, hoof, 1 - smoothstep(y, .069, .102)];
  }
  b.grid(skin, 'coat', 0x984420, n, rows.length - 1, (u, _, j) => {
    const [y, offset, w, f, r] = rows[j], a = tau * u, c = cos(a);
    const tendon = smoothstep(y, .203, .267) * (1 - smoothstep(y, .433, .594));
    const groove = tendon * exp(-(((c + .38) / .23) ** 2));
    const hip = smoothstep(y, .726, .968) * (1 - smoothstep(y, 1.168, 1.42));
    const hollow = hip * exp(-(((c + .51 + .21 * sin(8 * y)) / .21) ** 2));
    const side = sin(a), breadth = 1 - .18 * groove - .079 * hollow + .053 * hip * c;
    const boundary = y === stocking, white = y < stocking || (boundary && rows[j - 1][0] === stocking);
    const ragged = (.008 * sin(3 * a + 1) + .005 * cos(5 * a) + .002 * sin(9 * a)) *
      (1 - smoothstep(abs(y - stocking), 0, .064));
    const h = y + ragged + (boundary ? white ? -.0015 : .0015 : 0);
    const shade = (.93 + .082 * c - .15 * groove - .109 * hollow) * (1 - .29 * max(0, -s * side));
    const dye = white ? (y < .11 ? 0xccaf8e : 0xe3cfac) : y > .84 ? 0x984624 :
      y > .595 ? 0x914122 : y > .235 ? 0x83391f : 0x682e1b;
    return [[s * offset + side * w * breadth, h, lerp(f, r, (1 - c) / 2)], shade, dye, [u * w * tau, y]];
  });

  // The sloping horn wall ends in a flat shoe. Pale horn only grows
  // below unpigmented skin at the coronet.
  const wall = stocking ? 0x9d805f : 0x544132;
  const hoofRings = [
    [.086, .047, -.035, .068, .5], [.08, .055, -.042, .075, .8], [.068, .058, -.051, .077, 1],
    [.023, .066, -.085, .079, .86], [.014, .067, -.091, .08, .66], [.01, .065, -.09, .079, .42],
    [.009, .066, -.091, .079, .83], [.002, .066, -.091, .079, .67], [0, .063, -.087, .077, .45],
    [0, .001, -.001, .001, .28],
  ];
  b.grid(hoof, 'horn', wall, n, hoofRings.length - 1, (u, _, j) => {
    const a = tau * u, c = cos(a), [y, w, f, r, light] = hoofRings[j];
    return [[sole.x + w * sin(a) * (1 + .11 * c), y, z + lerp(f, r, (1 - c) / 2)],
      light * (1 + .052 * cos(7 * a)), j >= 6 ? 0x484340 : wall, [u * .36, y]];
  });
}

export const hair = [0x492117, 0x572414, 0x6b301b, 0x3b1b13, 0x522313, 0x79381e, 0x462019];

function crest(t: number, angle: number, lift: number): Point {
  const v = 16 + 11 * t, i = Math.floor(v);
  const a = section(i, angle, lift), b = section(i + 1, angle, lift);
  return [lerp(a[0], b[0], v - i), lerp(a[1], b[1], v - i), lerp(a[2], b[2], v - i)];
}

export function maneZ(t: number) { return crest(t, 0, 0)[2]; }

function mane(b: HorseForm) {
  const n = b.high ? 58 : 32, steps = b.high ? 10 : 7;
  const parting = b.mane.map((_, i): Ring => {
    const t = i / (b.mane.length - 1);
    return [...crest(t, 0, .002), .017 + .011 * sin(PI * t), .016, .69];
  });
  b.sweep((_, i) => b.mane[i].roots, 'hair', hair[1], parting, 10);
  // Lay the locks across the crest rather than running tubes along it.
  // Each narrows towards a different end on the shoulder or near the part.
  for (let i = 0; i < 3 * n; i++) {
    const wisp = i >= n, t = ((i % n) + .5) / n;
    const { roots, ends } = b.mane[Math.round(t * (b.mane.length - 1))];
    const length = i >= 2 * n ? -.36 - .236 * sin(i * 4.2) - .12 * cos(6 * t)
      : .73 + .84 * sin(t * 2.64) + .215 * cos(9.6 * i);
    const width = wisp ? .0032 + (i >= 2 * n && i % 4 ? .006 : 0) : (1.13 + .28 * cos(i * 3.81)) / n;
    b.grid(v => [roots, ends, smoothstep(v, .09, .98)], 'hair', hair[i % hair.length],
      wisp ? 3 : 6, steps, (u, v) => {
        const wave = sin(7.36 * i + 7.2 * v), arch = sin(PI * v ** .65), taper = (1 - v ** 1.84) ** .76;
        const a = length * (v ** 1.26 + .042 * wave);
        const along = t - (.125 + .047 * sin(8.1 * i)) * v + .013 * wave * arch;
        const rise = .002 + (.028 + (wisp ? .009 : 0)) * arch + .006 * wave;
        const shift = width * taper * cos(tau * u), roll = sin(tau * u);
        const p = crest(along + shift, a, rise + (wisp ? .002 : .007) * roll * taper);
        p[2] += .021 * v;
        return [p, .66 + .32 * v + .145 * wave + .14 * roll, undefined, [t + shift, .29 * v]];
      });
  }
}

export const dock: Point = [0, 1.398, .79];

function tail(b: HorseForm) {
  const n = b.high ? 61 : 28, rows = b.high ? 16 : 11;
  for (let i = 0; i <= n; i++) {
    const end = i ? .79 + .238 * (.5 + .5 * cos(13.52 * i)) : .817;
    const thin = i > n * .52, locks: Ring[] = [];
    for (let j = 0; j <= rows; j++) {
      const v = j / rows, t = v * end, a = i * 2.4 + 1.66 * t + .124 * sin(8.13 * i + t * 13);
      const fan = .029 + .037 * sin(PI * t) + .012 * sin(14 * t);
      const r = i ? (.74 + .34 * cos(i * 4.71) + (thin ? .24 : 0)) * fan : 0;
      const x = r * cos(a) + .013 * sin(t * 6);
      const y = dock[1] - 1.173 * t;
      const z = dock[2] + .217 * (1 - exp(-10 * t)) + .082 * t + .021 * sin(t * 6) + r * sin(a);
      const width = (i ? thin ? .0045 : .022 : fan * 1.12) * (1 - v ** 3) ** .85;
      locks.push([x, y, z, width, i ? .68 * width : width, .58 + .54 * v + .064 * sin(a * 3)]);
    }
    b.sweep(v => {
      const t = end * v * (b.tail.length - 1), k = min(Math.floor(t), b.tail.length - 2);
      return [b.tail[k], b.tail[k + 1], min(1, t - k)];
    }, 'hair', hair[i % hair.length], locks, !i ? 12 : thin ? 3 : 5);
  }
}

export function buildCoat(b: HorseForm) {
  barrel(b);
  for (const l of b.legs) leg(b, l);
  mane(b);
  tail(b);
}
