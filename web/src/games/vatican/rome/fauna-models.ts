import * as THREE from 'three';
import type { Vec3 } from '../../../scene';

const turn = 2 * Math.PI, sides = [-1, 1];
type Ring = [x: number, y: number, z: number, radius: number, depth?: number, color?: number];

// Sweep elliptical sections along a spine. Each pose uses the same rings,
// including the folded primaries and the paws tucked under a resting cat.
class Figure {
  private readonly xyz: number[] = [];
  private readonly rgb: number[] = [];
  private readonly triangles: number[] = [];
  readonly n: number;

  constructor(high: boolean) { this.n = high ? 12 : 8; }

  sweep(color: number, rings: Ring[], n = this.n, across: Vec3 = [1, 0, 0]) {
    const t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), tint = new THREE.Color();
    let last = 0;
    for (let i = 0; i < rings.length; i++) {
      const [x, y, z, r, d = r, hex = color] = rings[i], start = this.xyz.length / 3;
      const a = rings[Math.max(0, i - 1)], b = rings[Math.min(i + 1, rings.length - 1)];
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      v.crossVectors(t, u.set(...across)).normalize();
      u.crossVectors(v, t);
      tint.setHex(hex);
      for (let j = 0; j < (r ? n : 1); j++) {
        const l = r * Math.cos(turn * j / n), h = d * Math.sin(turn * j / n);
        this.xyz.push(x + u.x * l + v.x * h, y + u.y * l + v.y * h, z + u.z * l + v.z * h);
        this.rgb.push(tint.r, tint.g, tint.b);
      }
      if (i) for (let j = 0; j < n; j++) {
        const k = (j + 1) % n, prev = rings[i - 1][3];
        if (prev) this.triangles.push(last + j, last + k, r ? start + j : start);
        if (r) this.triangles.push(prev ? last + k : last, start + k, start + j);
      }
      last = start;
    }
  }

  oval(color: number, x: number, y: number, z: number, w: number, h: number, d: number, n = this.n) {
    const rings: Ring[] = [[x, y - h, z, 0]];
    for (let i = 1; i < n / 2; i++) {
      const a = turn * i / n;
      rings.push([x, y - h * Math.cos(a), z, w * Math.sin(a), d * Math.sin(a)]);
    }
    rings.push([x, y + h, z, 0]);
    this.sweep(color, rings, n);
  }

  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    return g;
  }
}

const slate = 0x394353, ink = 0x252836, ash = 0x9aa3b1, leg = 0xc7635c;

function wing(f: Figure, side: number, spread: boolean, beat: number) {
  // Coverts, two black bars and the long, individually splayed primaries.
  const wingtip = (x: number, z: number, w: number, d: number, c = slate): Ring => {
    const reach = x - .041, bend = beat > 0 ? .94 - reach * .42 : .49 + reach * .58;
    const rise = beat * bend;
    return [side * (.041 + reach * Math.sqrt(1 - rise * rise)), .146 + rise * reach, z, w, d, c];
  };
  const axis: Vec3 = spread ? [0, 0, -1] : [0, 1, 0];
  const folded = (x: number, y: number, z: number, w: number, d: number, c = ash): Ring => [side * x, y, z, w, d, c];
  f.sweep(ash, spread ? [
    wingtip(.018, .038, 0, 0), wingtip(.061, .024, .075, .019, ash), wingtip(.119, .02, .093, .014, 0xc2c7ca),
    wingtip(.137, .019, .095, .013, ash), wingtip(.143, .017, .093, .013, ink),
    wingtip(.159, .011, .091, .012, ink), wingtip(.165, .007, .089, .011, ash),
    wingtip(.187, .003, .088, .01, ash), wingtip(.192, 0, .087, .01, ink),
    wingtip(.211, -.005, .083, .009, ink), wingtip(.235, -.006, .076, .008),
    wingtip(.269, -.012, .053, .006), wingtip(.319, -.028, 0, 0),
  ] : [
    folded(.035, .135, .086, 0, 0), folded(.052, .129, .064, .038, .014),
    folded(.059, .127, .023, .052, .018, 0xb7bec9), folded(.059, .126, -.016, .047, .016),
    folded(.058, .126, -.022, .046, .016, ink), folded(.056, .125, -.034, .044, .016, ink),
    folded(.055, .125, -.039, .042, .016), folded(.051, .124, -.057, .038, .014),
    folded(.049, .124, -.062, .036, .014, ink), folded(.045, .124, -.074, .032, .013, ink),
    folded(.041, .124, -.086, .028, .012, slate), folded(.034, .127, -.124, .018, .01, slate),
    folded(.019, .132, -.163, 0, 0, ink),
  ], f.n, axis);
  for (let i = -2; i <= 2; i++) {
    const z = .028 * i, tip = .351 - .01 * (i - .5) ** 2;
    f.sweep(ink, spread ? [
      wingtip(.211, z, 0, 0), wingtip(.259, z - .008, .024, .005, i % 2 ? 0x495265 : slate),
      wingtip(tip - .017, z - .041, .014, .003, ink), wingtip(tip, z - .046, 0, 0),
    ] : [
      folded(.039, .129 + .21 * z, -.085, 0, 0), folded(.036, .128 + .21 * z, -.111, .012, .007, slate),
      folded(.025, .128 + .14 * z, -.154, .007, .004, ink), folded(.02, .131 + .12 * z, -.172, 0, 0),
    ], 4, axis);
  }
}

function pigeon(high: boolean, peck = false, fly = false, beat = 0) {
  const f = new Figure(high);
  const head = peck ? .056 : fly ? .15 : .212, front = peck ? .146 : fly ? .134 : .091;
  const tail = peck ? .161 : fly ? .106 : .119;
  f.sweep(ash, [[0, .114, -.131, 0], [0, .112, -.078, .04, .032], [0, .112, -.013, .062, .057],
    [0, .115, .047, .064, .065], [0, peck ? .106 : .128, .083, .051, .05, 0x797f95], [0, .122, .118, 0]]);
  f.sweep(slate, [[0, .118, -.056, 0], [0, .118, -.083, .037, .012, ash],
    [0, tail, -.152, fly ? .069 : .033, .007, 0x777d8a], [0, tail, -.16, fly ? .07 : .033, .006, ink],
    [0, tail, -.191, fly ? .077 : .034, .005, ink], [0, tail, -.196, 0]], 8);
  const neck = (u: number, w: number, c: number): Ring =>
    [0, .127 + u * (head - .127), .061 + u * (front - .061), w, w * 1.08, c];
  f.sweep(slate, [neck(0, 0, slate), neck(.16, .048, 0x69657d), neck(.43, .043, 0x5d435f),
    neck(.56, .041, 0x326068), neck(.74, .037, 0x23584f), neck(.93, .032, slate), neck(1, 0, slate)]);
  f.oval(slate, 0, head, front, .038, .039, .043);
  const dip = peck ? .052 : .016, reach = peck ? .052 : .076;
  f.sweep(ink, [[0, head, front, 0], [0, head - dip * .49, front + reach * .49, .013, .011, 0xdad2bb],
    [0, head - dip * .68, front + reach * .68, .01, .008], [0, head - dip, front + reach, 0]], 6);
  for (const s of sides) {
    f.oval(0xe59641, s * .034, head + .005, front + .014, .005, .008, .008, 8);
    f.oval(0x171414, s * .038, head + .005, front + .014, .003, .0045, .0045, 6);
    const x = s * .019, y = fly ? .076 : .004, z = fly ? -.084 : .011 * s;
    f.sweep(leg, [[x, .091, .013, 0], [x, .059, -.005, .006], [x, y, z, .004], [x, y, z + .01, 0]], 5);
    for (const toe of [-1, 0, 1])
      f.sweep(leg, [[x, y, z - .013, 0], [x, y, z, .004], [x + toe * .017, y, z + .032, 0]], 4);
    wing(f, s, fly, beat);
  }
  return f.mesh();
}

const fur = 0xa99e91, stripe = 0x534c42, bib = 0xeee9dd;

function cat(high: boolean, stride?: number, flick = 0) {
  const f = new Figure(high), walking = stride !== undefined;
  const sway = walking ? Math.sin(stride) : flick;
  const back = walking ? .219 + .009 * Math.cos(stride * 2) : .096;
  const head = walking ? .266 : .165 + .019 * flick, nose = walking ? .216 : .194;
  f.sweep(fur, [[0, back, -.227, 0], [0, back, -.205, .054, .056], [0, back, -.181, .074, .081],
    [0, back + .003, -.126, .091, .094], [0, back + .003, -.097, .087, .09],
    [0, back, -.055, .083, .087], [0, back - .004, -.028, .082, .086],
    [0, back - .008, .032, .079, .081], [0, back - .006, .064, .078, .082],
    [0, back, .122, .08, .09], [0, back + .014, .15, .073, .081],
    [0, head - .034, nose - .022, .058, .065], [0, head, nose, 0]], high ? 20 : 12);
  f.oval(bib, 0, back, .155, .055, .076, .049);
  f.oval(fur, .014 * sway, head, nose, .072, .068, .071, high ? 18 : 12);
  for (const side of sides) {
    const x = (w: number) => .014 * sway + side * w;
    const ear = (dz: number, r: number, h: number, color: number) =>
      f.sweep(color, [[x(.045), head + .021, nose + dz, 0], [x(.046), head + .049, nose + dz, r, r * .61],
        [x(.067), head + h, nose + dz - .011, 0]], 6);
    ear(-.01, .033, .109, stripe);
    ear(.009, .022, .096, 0xc38f86);
    const eye = walking ? .012 : .004 + flick * .008;
    f.oval(0x3b312c, x(.032), head + .006, nose + .061, .014, eye + .002, .006, 10);
    f.oval(0xa1a76b, x(.032), head + .006, nose + .064, .012, eye, .005, 10);
    f.oval(0x21191a, x(.032), head + .006, nose + .068, .005, eye, .003, 8);
    f.oval(bib, x(.029), head + .009, nose + .071, .0022, .002, .0012, 6);
    f.sweep(stripe, [[x(.022), head + .066, nose + .007, 0], [x(.017), head + .054, nose + .044, .008],
      [x(.009), head + .022, nose + .069, 0]], 5);
    f.oval(bib, x(.018), head - .018, nose + .062, .027, .022, .028, 8);
    if (high) for (const row of [-1, 0, 1])
      f.sweep(bib, [[x(.022), head - .016, nose + .082, 0], [x(.046), head - .016 + .005 * row, nose + .087, .001],
        [x(.114), head - .025 + .024 * row, nose + .081, 0]], 3, [0, 1, 0]);
    for (const end of sides) {
      const x = side * .053, z = end * .135, rear = end < 0;
      const phase = (stride ?? 0) + (rear ? 2.28 : 0);
      const step = walking ? .108 * side * Math.sin(phase) : .036;
      const lift = walking ? .048 * Math.max(0, side * Math.cos(phase)) : 0;
      f.sweep(fur, [[x, back + .061, z, 0], [x, back, z, rear ? .054 : .04],
        [x, back * .68, z + (rear ? .034 : -.028) + step * .25, rear ? .044 : .03],
        [x, .043 + lift, z + step - .022, .019, .019, stripe],
        [x, .02 + lift, z + step, .018, .018, bib], [x, .014 + lift, z + step, 0]], high ? 8 : 6);
      f.oval(bib, x, .016 + lift, z + step + .012, .024, .016, .037, 8);
    }
  }
  f.oval(0x6c3932, .014 * sway, head - .008, nose + .089, .013, .009, .007, 6);
  const tail: Ring[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = i / 14, curl = Math.PI * a, r = i && i < 14 ? .024 - .008 * a : 0;
    const c = i % 3 === 1 || i > 11 ? stripe : fur;
    tail.push(walking
      ? [.081 * a * sway, back + .032 + .25 * a - .027 * Math.sin(turn * a),
        -.161 - .139 * Math.sin(curl * .81), r, r, c]
      : [.136 * (1 - Math.cos(curl * .68)), .031 + .088 * (1 - a) ** 4 + .118 * flick * a ** 3,
        -.166 - .115 * Math.sin(curl * 1.34), r, r, c]);
  }
  f.sweep(fur, tail, high ? 8 : 6, [1, .5, .15]);
  return f.mesh();
}

function poses(base: THREE.BufferGeometry, ...frames: THREE.BufferGeometry[]) {
  base.morphAttributes.position = frames.map(g => g.attributes.position);
  base.morphAttributes.normal = frames.map(g => g.attributes.normal);
  return base;
}

export function pigeons(high: boolean) {
  return poses(pigeon(high), pigeon(high, true), pigeon(high, false, true),
    pigeon(high, false, true, 1), pigeon(high, false, true, -1));
}

export function cats(high: boolean) {
  return poses(cat(high), cat(high, undefined, 1), ...[0, 1, 2, 3].map(i => cat(high, turn * i / 4)));
}
