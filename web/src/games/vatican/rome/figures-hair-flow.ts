import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { type Guide, lock } from './figures-hair-locks';
import { type Pattern, turn } from './figures-mesh';
import type { Cut } from './figures-portrait';

type Style = Exclude<Cut, 'helmet'>;
const { sin, cos, PI, max } = Math;
const { lerp, smoothstep } = MathUtils;
const bump = (x: number, centre: number, width: number) => Math.exp(-(((x - centre) / width) ** 2));

// Head-local millimetres. Part and reach place the parting on a unit
// sphere before stretching the guides to the shape of the skull.
const styles = {
  waves: { width: 86, depth: 112, top: 129, line: 59, part: .35, reach: .57 },
  bob:   { width: 88, depth: 114, top: 124, line: 62, part: -.31, reach: .56 },
  beard: { width: 81, depth: 108, top: 121, line: 65, part: .15, reach: .35 },
  bun:   { width: 81, depth: 107, top: 121, line: 62, part: 0, reach: .04 },
  straw: { width: 89, depth: 115, top: 119, line: 61, part: .12, reach: .4 },
  curls: { width: 94, depth: 119, top: 134, line: 54, part: -.12, reach: .24 },
  loose: { width: 91, depth: 116, top: 128, line: 60, part: -.14, reach: .62 },
};

const hanging = (cut: Style) => cut === 'bob' || cut === 'straw' || cut === 'loose';

function contour(cut: Style, angle: number) {
  const { line, part } = styles[cut];
  const tied = cut === 'bun', short = cut === 'beard', long = hanging(cut);
  const front = cos(angle), side = sin(angle);
  const corners = (short ? 12 : tied ? 8 : 5) * bump(front, .79, .135);
  const parting = cut === 'loose' ? 9 * bump(side, part, .22) : -(tied ? 5 : 3) * bump(side, .08, .19);
  const brow = line + corners + parting + (cut === 'waves' ? 6 : long ? -3 : 0) * side;
  const nape = 5 - (short ? 40 : 44) * smoothstep(-front, -.04, .4) - 23 * smoothstep(-front, .35, .94);
  const temple = long ? 11 : nape - (short ? 26 : 17) * bump(front, .19, .16);
  const arch = front + .032 * sin(15 * angle - .7);
  const edge = lerp(temple, brow, smoothstep(arch, .19, .69))
    + 2.2 * sin(8 * angle + cos(3 * angle)) + (cut === 'curls' ? 4 : 1.35) * cos(13 * angle);
  const hem = (cut === 'bob' ? 89 + 25 * side : cut === 'loose' ? 142 - 27 * front : 139)
    + 6 * sin(5 * angle) + 3 * cos(9 * angle);
  const tail = long ? (edge + hem) * (1 - smoothstep(front, .16, .52)) : 0;
  return { front, side, edge, tail };
}

function growth(cut: Style, a: number) {
  const { width, depth, top, part, reach } = styles[cut];
  const tied = cut === 'bun', short = cut === 'beard', long = hanging(cut);
  const { front, side, edge, tail } = contour(cut, a + part * max(0, cos(a)) + .08 * sin(2 * a));
  // Opposite sides meet along the same part, not at a pinched pole.
  // The updo gathers behind the crown instead, at the base of the knot.
  const y = (edge - 12) / 106, r = Math.sqrt(1 - y * y);
  const end = new Vector3(side * r, y, -front * r);
  const x = part * (.55 + .45 * cos(a)) + .033 * sin(7 * cos(a)) + .012 * cos(15 * cos(a));
  const z = (tied ? .73 : .06) - reach * cos(a);
  const root = new Vector3(x, Math.sqrt(1 - x * x - z * z), z);
  const arc = Math.acos(end.dot(root)), span = 104 * arc, length = span + tail;
  const at: Guide = t => {
    const distance = length * t - tail, hang = tail ? max(0, -distance) : 0;
    const theta = (distance + hang) / 104;
    const out = end.clone().multiplyScalar(sin(arc - theta)).addScaledVector(root, sin(theta)).normalize();
    const fullness = max(smoothstep(t * length, 0, 28), .76 * smoothstep(tail, 0, 50));
    const p = new Vector3(out.x * lerp(77, width, fullness),
      12 + out.y * lerp(106, top - 12, fullness) - hang,
      4 + out.z * (1 + .18 * out.x ** 2) * lerp(102, depth, fullness));
    const contact = (1 - smoothstep(t * length, 0, 21)) * (1 - smoothstep(tail, 0, 36));
    p.addScaledVector(out, -contact * (3.5 + 1.7 * bump(front, .46, .16)));
    const arch = sin(PI * t), fold = sin(8 * a + 2 * t + cos(5 * a)) + .46 * cos(13 * a - 3 * t);
    p.addScaledVector(out, arch * fold * (cut === 'curls' ? 4 : long ? 2.6 : 1.3));
    if (cut === 'waves') {
      p.x -= 6 * arch * (.55 + .45 * front);
      p.y += 4 * arch * max(0, front - side);
    } else if (cut === 'curls' || tied) {
      const swing = arch * (tied ? 9 * side - 7 * front : 5.6 * sin(6 * a + 7 * t));
      p.x -= swing * out.z;
      p.z += swing * out.x;
    }
    if (long) {
      const fall = Math.min(1, hang / max(45, tail));
      p.x += side * (5 * sin(PI * fall) - 7 * fall ** 3);
      p.z += fall * (6 * sin(5 * a) - 4 * side);
      if (cut === 'loose') {
        p.x += side * fall * (14 + 7 * sin(9 * fall + 3 * a));
        p.z += fall * (12 * cos(6 * fall + 4 * a) - 51 * smoothstep(front, -.16, .41));
      }
    } else {
      p.z -= 14 * smoothstep(-p.y, 0, 64);
      if (tied) p.z -= 13 * max(0, out.z);
      if (short) p.z -= 6 * max(0, out.z) * smoothstep(40 - p.y, 0, 81);
    }
    return { p, out };
  };
  return { at, length, tail, front };
}

function hairline(b: Pattern, cut: Style) {
  if (cut === 'straw') return;
  const tied = cut === 'bun', count = b.n(tied ? 102 : 76, 20, 0);
  // Overlap small fans at the root but leave skin between their ends. The
  // extra samples at either temple follow the steep turn in the hairline.
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, k = 2 * (i + .5 + .33 * sin(phase)) / count - 1;
    const a = 1.51 * k + .122 * sin(PI * k);
    const { at, length, tail, front } = growth(cut, a);
    if (tail) continue;
    const temple = bump(front, .46, .19), tip = -2.4 - 2.6 * sin(phase) - 2 * temple;
    const start = at(tip / length), root = at((9 + 3 * cos(phase * 1.4)) / length);
    const across = start.out.clone().cross(root.p.clone().sub(start.p)).normalize();
    const width = 2.7 + 1.4 * cos(phase * 1.7) + 1.8 * temple;
    const slant = (tied ? -5 : -2) * sin(a) + 2 * sin(phase * 1.9);
    b.grid('hair', 1, b.detail === 2 && i % 3 === 0 ? 2 : 1, (u, v) => {
      const offset = width * (u - .5) * (.045 + .955 * v) + (1 - v) * slant;
      const p = start.p.clone().lerp(root.p, v).addScaledVector(across, offset + 1.7 * sin(phase) * sin(PI * v));
      p.addScaledVector(start.out, (1.25 + 1.3 * temple) * (1 - v) - .8 * v);
      return [p.x * .001, p.y * .001, p.z * .001, 1.16 - .42 * v + .12 * sin(phase),
        [.09 * a + .001 * width * u, .014 * v]];
    }, false);
  }
}

function temples(b: Pattern, tied: boolean) {
  for (const s of [-1, 1]) for (let i = 0; i < b.n(tied ? 5 : 3, 1, 0); i++) {
    const phase = 2.4 * i + s, w = sin(phase);
    const curve = new CatmullRomCurve3([
      new Vector3(s * (71 + w), (tied ? -18 : -12) + 8 * w, -15 - 3 * i),
      new Vector3(s * (70 + w - .6 * i), 5 + 4 * w, -25 - 3 * i),
      new Vector3(s * 67, 26 + 2 * i, -35 + 3 * w),
      new Vector3(s * 65, 50, -25 + 6 * w),
    ]);
    lock(b, v => {
      const p = curve.getPoint(v);
      return { p, out: new Vector3(p.x, p.y - 12, p.z).normalize() };
    }, phase, { width: i === 0 ? 6 : 1.1, lift: 1.3, bend: 1.6, turns: .63 });
  }
}

// The loose cut splits above the brow. One side rolls lower before the
// strands turn past the cheek; the other tucks back towards the ear.
function curtains(b: Pattern) {
  const widths = b.detail === 2 ? [1.1, 18, 6, 23, 1.3, 20] : [21, 23];
  const count = widths.length;
  for (const s of [-1, 1]) for (let i = 0; i < count; i++) {
    const band = i / (count - 1), phase = 2.4 * i + s, wave = sin(phase);
    const rise = (s < 0 ? 9 : 0) + 16 * band;
    const stray = widths[i] < 2 ? 1 : 0;
    const path = new CatmullRomCurve3([
      new Vector3(s * (80 + 12 * band - 13 * stray), -65 - 64 * band + 21 * wave + 28 * stray, -60 + 16 * band),
      new Vector3(s * (75 + 14 * band - 7 * stray), -12 - 22 * band, -56 + 17 * band + 4 * wave),
      new Vector3(s * (66 + 12 * band - 6 * stray), 25 + rise * .5, -62 + 13 * band - 8 * stray),
      new Vector3(s * (48 + 11 * band), 48 + rise - 5 * stray, -81 + 13 * band - 6 * stray),
      new Vector3(-9 + s * (31 + 6 * band), 63 + rise, -90 + 9 * band + 3 * wave),
      new Vector3(-12 + s * (7 + 5 * band), 77 + 17 * band, -83 + 8 * band),
      new Vector3(-14, 92 + 9 * band, -61 + 9 * band),
    ]);
    lock(b, v => {
      const p = path.getPoint(v);
      return { p, out: new Vector3(p.x, max(0, p.y - 12), p.z - 4).normalize() };
    }, phase, { width: widths[i], lift: 4.8 + wave, bend: 3.4, turns: 1.38 });
  }
}

// Brush the forelocks across the forehead from the side part, rather
// than pulling every guide straight down to the hairline.
function sweep(b: Pattern, cut: 'waves' | 'bob') {
  const wave = cut === 'waves', count = b.n(7, 3, 0);
  const { width, depth, top } = styles[cut];
  function strand(band: number, v: number) {
    const arch = sin(PI * v);
    const x = (wave ? -1 : 1) * lerp(71 - 10 * band, -24 - 5 * band, v);
    const y = lerp((wave ? 37 : 26) + 33 * band, 90 + 17 * band, v)
      + (wave ? 10 : 6) * arch - (wave ? 4 : 6) * sin(turn * v);
    const s = x / width, t = (y - 12) / (top - 12), z = -Math.sqrt(max(.04, 1 - s * s - t * t));
    const tuck = 23 * (1 - v) ** 3 + 10 * v ** 5;
    return { p: new Vector3(x, y, 4 + depth * z * (1 + .18 * s * s) + tuck), out: new Vector3(s, t, z) };
  }
  b.grid('hair', b.n(4, 2, 0), b.n(7, 4, 0), (u, v) => {
    const { p, out } = strand(.06 + .88 * (wave ? 1 - u : u), v);
    p.addScaledVector(out, -2);
    return [p.x * .001, p.y * .001, p.z * .001, .68 + .12 * sin(PI * u), [.034 * u, .134 * v]];
  }, false);
  for (let i = 0; i < count; i++) {
    const band = i / (count - 1), phase = i * 2.4;
    lock(b, v => strand(band, v), phase, {
      width: b.detail === 1 || i % 2 === 0 ? 21 : i % 4 === 1 ? 7 : .72,
      lift: (wave ? 10 : 7) + 2 * sin(phase), bend: wave ? 3.5 : 2, turns: .61,
    });
  }
}

function ringlets(b: Pattern) {
  const count = b.n(7, 3, 0);
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, radius = 8.5 + 1.7 * sin(phase);
    const { at, length } = growth('curls', 2.06 * ((i + .5) / count - .5));
    const { p, out } = at(0), across = out.cross(at(.25).p.sub(p)).normalize();
    lock(b, v => {
      const a = 4.1 * v - .91 + .38 * sin(phase);
      const { p, out } = at((radius * (.28 - cos(a)) + 30 * v * v) / length);
      p.addScaledVector(across, (i % 3 ? 1 : -1) * radius * sin(a));
      p.addScaledVector(out, 3.3 * sin(PI * v));
      return { p, out };
    }, phase, { width: 11 + 2.5 * cos(phase), lift: 8, bend: 1.1, turns: 1 });
  }
}

function layers(b: Pattern, cut: Style) {
  const short = cut === 'beard', tied = cut === 'bun', curls = cut === 'curls';
  const long = hanging(cut);
  const lift = curls ? 13 : short ? 5 : tied ? b.n(4, 2.5, 0) : 8;
  const bend = curls ? 9 : short || tied ? 2.3 : 4;
  const fill = curls ? b.n(7, 3, 0) : b.n(8, tied ? 0 : 4, 0);
  const counts = [b.n(18, 12, 0), fill, b.n(8, 0, 0)];
  for (const [layer, count] of counts.entries()) for (let i = 0; i < count; i++) {
    const phase = 2.4 * i + 1.9 * layer, wisp = layer === 2;
    const a = turn * ((i + .5 + .24 * sin(phase)) / count - .5);
    const { at, length, tail, front } = growth(cut, a);
    if (((long || cut === 'waves') && front > .62) || (cut === 'straw' && !tail)) continue;
    if (tied && layer === 1 && Math.abs(front) < .38) continue;
    const drop = tail > 40 ? 11 : curls ? 5 + 5 * max(0, front) : 5;
    const upper = layer && (short || curls || i % 3 === 0);
    const edge = short || tied ? 4 + 2 * sin(phase) : -drop * (.5 + .68 * sin(phase));
    const tip = upper ? .34 + .13 * cos(phase) : edge / length;
    const root = (upper ? 1 : short ? .54 : curls ? .56 : .93) + (upper ? .04 : .095) * cos(phase * 1.7);
    const start = !wisp ? tip : i % 3 === 0 ? .76 : (tied ? .33 : .27) + .27 * sin(phase);
    const end = wisp ? start + .25 + .05 * cos(phase) : root;
    const volume = wisp ? (tied ? 1.8 : Math.min(5.5, .74 * lift)) : lift;
    lock(b, v => at(lerp(start, end, v)), phase, {
      width: (wisp ? 1 : layer ? 9 : curls ? 15 : short ? 18 : 24) * (1 + .21 * sin(1.3 * phase)),
      lift: volume * (.98 + .2 * cos(2.3 * phase)),
      bend: wisp ? 3.2 : bend, turns: (wisp ? .57 : curls ? .9 : long ? 1 : tied ? .42 : .76) + .1 * sin(phase),
      coil: curls && !wisp,
    });
  }
  if (curls) ringlets(b);
  if (cut === 'loose') return curtains(b);
  if (!long) temples(b, tied);
  if (cut === 'waves' || cut === 'bob') sweep(b, cut);
  if (long) for (const s of [-1, 1]) {
    const { at } = growth(cut, s * 1.42);
    for (let i = 0; i < b.n(3, 1, 0); i++) lock(b, v => {
      const { p, out } = at(.9 * v), free = 1 - smoothstep(v, .25, .83);
      p.x -= s * free * (6 + 3 * cos(5 * v + s));
      p.z -= free * (12 + 5 * i + 8 * sin(5 * v));
      p.y -= free * (7 + 6 * i);
      out.z -= free * .36;
      return { p, out };
    }, i * 2.3 + s, { width: [19, 8, .7][i], lift: 7, bend: 5, turns: 1.1 });
  }
}

function knot(b: Pattern) {
  const coil = (a: number, v: number) => {
    const r = sin(PI * v), twist = a + 3.1 * v;
    const out = new Vector3(r * sin(twist), r * cos(twist), -cos(PI * v));
    const p = new Vector3(49 * out.x, 87 + 51 * out.y, 104 + 49 * out.z - 9 * smoothstep(v, .8, 1));
    p.addScaledVector(out, 2 * r * cos(6 * a + v));
    return { p, out };
  };
  b.grid('hair', b.n(16, 12, 6), b.n(10, 5, 3), (u, v) => {
    const a = turn * u - 3.1 * v;
    const { p, out } = coil(a, v);
    p.addScaledVector(out, 2.6 * sin(PI * v));
    return [p.x * .001, p.y * .001, p.z * .001, .72 + .16 * cos(6 * a + v), [.05 * a, .23 * v]];
  }, 'seam');
  if (!b.detail) return;
  const count = b.n(4, 3, 0);
  for (let i = 0; i < count; i++) lock(b, v => coil(i * turn / count, .06 + .91 * v),
    2.4 * i, { width: 36, lift: 6, bend: 3, turns: 1.1 });
}

function underlayer(b: Pattern, cut: Style) {
  const n = b.n(40, 24, 0);
  const guides = Array.from({ length: n + 1 }, (_, i) => growth(cut, (i / n - .5) * turn));
  b.grid('hair', n, b.n(9, cut === 'bun' || cut === 'bob' ? 7 : 6, 0), (u, v, j) => {
    const { at, length, tail } = guides[Math.round(u * n)];
    const t = v * (.61 + .39 * v) * (tail ? 1 : smoothstep(v, 0, .32));
    const { p, out } = at(t);
    if (!j) p.addScaledVector(out, tail > 40 ? -8 : -5);
    const a = (u - .5) * turn;
    const shade = .72 + .12 * sin(9 * a + cos(4 * a)) + .08 * cos(14 * a + t)
      + .14 * sin(PI * t) - .16 * t ** 8;
    return [p.x * .001, p.y * .001, p.z * .001, j ? shade : .8, [.61 * (u - .5), .001 * t * length]];
  }, 'seam');
}

// Match the ten corners and high last ring of the distant head. A sparse
// version of the parting would cut through the skull between guides.
function distant(b: Pattern, cut: Style) {
  const { width, depth, top } = styles[cut];
  const oval = (x: number) => Math.sign(x) * Math.abs(x) ** .85;
  b.grid('hair', 10, 4, (u, v, j) => {
    const a = (u - .5) * turn, { edge, tail, side, front } = contour(cut, a);
    const end = edge - tail, y = [end, max(0, end + 8), max(52, end + 16), 97, top][j];
    const h = tail > 35 ? max(0, y) : y;
    const r = Math.sqrt(1 - ((h - 12) / (top - 12)) ** 2);
    const inset = j ? 2 : -4;
    const z = 6 - 13 * smoothstep(-h, 0, 60) - (depth + inset) * (j === 4 ? .09 : r) * oval(front);
    return [(width + inset) * r * oval(side) * .001, y * .001, z * .001,
      .77 + .15 * sin(PI * v) + .09 * cos(4 * a), [.61 * (u - .5), .18 * v]];
  }, 'seam');
}

export function hair(b: Pattern, cut: Style) {
  if (b.detail) {
    underlayer(b, cut);
    layers(b, cut);
    hairline(b, cut);
  } else distant(b, cut);
  if (cut === 'bun') knot(b);
}
