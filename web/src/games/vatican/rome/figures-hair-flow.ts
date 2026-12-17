import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { type Guide, lock, scalpV } from './figures-hair-locks';
import { type Pattern, turn } from './figures-mesh';
import type { Cut } from './figures-portrait';

type Style = Exclude<Cut, 'helmet'>;
const { sin, cos, PI, max } = Math;
const { lerp, smoothstep } = MathUtils;
const bump = (x: number, centre: number, width: number) => Math.exp(-(((x - centre) / width) ** 2));

// Head-local millimetres. Part and reach place the parting on a unit
// sphere before stretching the guides to the shape of the skull.
const styles = {
  waves: { width: 84, depth: 110, top: 126, line: 57, part: .35, reach: .57 },
  bob:   { width: 86, depth: 111, top: 122, line: 60, part: -.31, reach: .56 },
  beard: { width: 79, depth: 106, top: 118, line: 62, part: .15, reach: .35 },
  bun:   { width: 79, depth: 104, top: 118, line: 59, part: 0, reach: .04 },
  straw: { width: 87, depth: 111, top: 117, line: 60, part: .12, reach: .4 },
  curls: { width: 89, depth: 114, top: 126, line: 53, part: -.12, reach: .32 },
  loose: { width: 88, depth: 112, top: 124, line: 58, part: -.14, reach: .62 },
};

const hanging = (cut: Style) => cut === 'bob' || cut === 'straw' || cut === 'loose';
const parted = (cut: Style) => cut === 'waves' || cut === 'bob' || cut === 'loose';

function contour(cut: Style, angle: number) {
  const { line, part } = styles[cut];
  const tied = cut === 'bun', short = cut === 'beard', long = hanging(cut);
  const front = cos(angle), side = sin(angle);
  const corners = (short ? 7 : 4) * bump(front, .79, .17);
  const parting = cut === 'loose' ? 6 * bump(side, part, .23) : -(tied ? 3.5 : 2.4) * bump(side, .08, .21);
  const brow = line + corners + parting + (cut === 'waves' ? 6 : long ? -3 : 0) * side;
  // The male forms' ears sit further back and higher than the updo's.
  const ear = (tied ? 4 : 9) * bump(front, tied ? .02 : -.08, .16);
  const nape = 5 - (short ? 40 : 44) * smoothstep(-front, tied ? .04 : .13, .46)
    - 23 * smoothstep(-front, .35, .94);
  const temple = long ? 10 : nape + ear - (short ? 23 : 17) * bump(front, tied ? .235 : .18, tied ? .157 : .113);
  const arch = front + .013 * sin(15 * angle - .7);
  const edge = lerp(temple, brow, smoothstep(arch, .19, .69))
    + 1.45 * sin(8 * angle + cos(3 * angle)) + (cut === 'curls' ? 2.4 : .74) * cos(13 * angle);
  const hem = (cut === 'bob' ? 91 + 19 * side : cut === 'loose' ? 142 - 27 * front : 139)
    + 9 * sin(5 * angle) + 5 * cos(9 * angle) + 4 * sin(14 * angle);
  const tucked = cut === 'loose' && side < 0;
  const tail = long ? (edge + hem) * (1 - smoothstep(front, tucked ? -.27 : .13, tucked ? .1 : .49)) : 0;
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
  const lift = (tied || short ? 43 : 28) + 7 * sin(5 * a) + 5 * cos(11 * a);
  const temple = bump(front, .34, .135);
  const groove = parted(cut) ? (4.2 + .86 * sin(11 * cos(a))) * Math.abs(sin(a)) : 0;
  const at: Guide = t => {
    const distance = length * t - tail, hang = tail ? max(0, -distance) : 0;
    const theta = (distance + hang) / 104;
    const out = end.clone().multiplyScalar(sin(arc - theta)).addScaledVector(root, sin(theta)).normalize();
    const rise = MathUtils.clamp(t * length / lift, 0, 1);
    // Ease out from the skull. Lifting every root over the same short
    // distance made a ridge running all the way around the forehead.
    const fullness = max(tied || short ? rise * (2 - rise) : smoothstep(rise, 0, 1), .76 * smoothstep(tail, 0, 50));
    const p = new Vector3(out.x * lerp(77, width, fullness),
      12 + out.y * lerp(106, top - 12, fullness) - hang,
      4 + out.z * (1 + .18 * out.x ** 2) * lerp(102, depth, fullness));
    const contact = (1 - (tied || short ? fullness : smoothstep(t * length, 0, 21))) * (1 - smoothstep(tail, 0, 36));
    p.addScaledVector(out, -contact * (3.5 + 2.6 * temple));
    const arch = sin(PI * t), fold = sin(8 * a + 2 * t + cos(5 * a)) + .34 * cos(13 * a - 3 * t)
      + .63 * cos(3 * a + 5 * t);
    p.addScaledVector(out, arch * fold * (cut === 'curls' ? 3.6 : long ? 2.4 : tied ? 1.32 : 1.45)
      - groove * smoothstep(t, .81, 1));
    if (cut === 'waves') {
      p.x -= 6 * arch * (.55 + .45 * front);
      p.y += 4 * arch * max(0, front - side);
    } else if (cut === 'curls' || tied) {
      const swing = arch * (tied ? 10 * side - 7 * front + 5.7 * sin(4 * a + 6 * t) : 5.6 * sin(6 * a + 7 * t));
      p.x -= swing * out.z;
      p.z += swing * out.x;
    }
    if (long) {
      const fall = Math.min(1, hang / max(45, tail));
      p.x += side * (5 * sin(PI * fall) - 6 * fall ** 3 + 4 * fall * cos(5 * a + 7 * fall));
      p.z += fall * (7 * sin(5 * a + 2 * fall) - 5 * side + 3 * cos(8 * a));
      if (cut === 'loose') {
        const wave = 9 * fall + 3 * a, swing = sin(PI * fall);
        p.x += side * (fall * (9 + 6 * sin(wave)) + swing * (7 * cos(wave - .8) - 3));
        p.z += fall * (12 * cos(6 * fall + 4 * a) - 46 * smoothstep(front, -.16, .41)) + swing * 8 * sin(wave);
      }
    } else {
      p.z -= 14 * smoothstep(-p.y, 0, 64);
      if (tied) p.z -= 16 * max(0, out.z);
      if (short) p.z -= 6 * max(0, out.z) * smoothstep(40 - p.y, 0, 81);
    }
    return { p, out };
  };
  return { at, length, tail, front };
}

function hairline(b: Pattern, cut: Style) {
  if (cut === 'straw') return;
  const tied = cut === 'bun', exposed = tied || cut === 'beard';
  const count = b.n(exposed ? 53 : 27, exposed ? 14 : 10, 0);
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, k = 2 * (i + .5 + .39 * sin(phase)) / count - 1;
    const a = 1.56 * k + .15 * sin(PI * k);
    const { at, length, tail, front } = growth(cut, a);
    if (tail) continue;
    const temple = bump(front, .4, .22), tip = .26 - 2.36 * sin(phase) - 1.6 * temple;
    const start = at(tip / length), root = at((14 + 3.6 * cos(phase * 1.4)) / length);
    const across = start.out.clone().cross(root.p.clone().sub(start.p)).normalize();
    const width = 1.88 + .89 * cos(phase * 1.7) + 1.24 * temple;
    const slant = (tied ? -4.1 : -1.8) * sin(a) + 2.4 * sin(phase * 1.9);
    b.grid('hair', 1, b.n(2, 1, 0), (u, v) => {
      const arch = sin(PI * v);
      const offset = width * (u - .5) * (.12 + .88 * v) + (1 - v) * slant;
      const p = start.p.clone().lerp(root.p, v).addScaledVector(across, offset + 1.2 * sin(phase) * arch);
      p.addScaledVector(start.out, (.12 + .37 * temple) * (1 - v) + .67 * arch - 1.5 * v ** 3);
      const shade = .83 + .14 * sin(phase) - .16 * v;
      return [p.x * .001, p.y * .001, p.z * .001, shade, [.031 * sin(phase) + .001 * width * u, v ? .014 * v : scalpV]];
    }, false);
  }
}

function temples(b: Pattern, cut: Style) {
  const tied = cut === 'bun', short = cut === 'beard';
  for (const s of [-1, 1]) for (let i = 0; i < b.n(4, 1, 0); i++) {
    const phase = 2.4 * i + s, w = sin(phase);
    if (i === 2) {
      const { at, length } = growth(cut, s * (1.98 + .16 * i));
      lock(b, v => {
        const { p, out } = at((v * 53 - 11 - 5 * w) / length);
        p.z += (1 - v) * (5 + 4 * w);
        return { p, out };
      }, phase, { width: .8 + .19 * w, lift: 1.9, bend: 2, turns: .68 });
      continue;
    }
    const curve = new CatmullRomCurve3([
      new Vector3(s * (71 + 1.7 * w), (short ? -23 : -12) + 5 * w, (tied ? -16 : -8) - 2 * i),
      new Vector3(s * (72 + w - .4 * i), 1 + 5 * w, -20 - 1.7 * i),
      new Vector3(s * 70, 22 + 2 * i, -28 + 4 * w),
      new Vector3(s * 65, 50, -25 + 6 * w),
    ]);
    lock(b, v => {
      const p = curve.getPoint(v);
      return { p, out: new Vector3(p.x, p.y - 12, p.z).normalize() };
    }, phase, { width: i === 0 ? 2.35 : .66, lift: 1.1 + .5 * w, bend: 1.6, turns: .63 });
  }
}

// The loose cut splits above the brow. One side rolls lower before the
// strands turn past the cheek; the other tucks back towards the ear.
function curtains(b: Pattern) {
  const widths = b.detail === 2 ? [.63, 8.7, 2.4, 13, .97, 5.6, 9.6] : [17, 20];
  const count = widths.length;
  for (const s of [-1, 1]) for (let i = 0; i < count; i++) {
    const band = i / (count - 1), phase = 2.4 * i + s, wave = sin(phase);
    const rise = (s < 0 ? 8 : 0) + 15 * band + 2.6 * wave;
    const stray = widths[i] < 2 ? 1 : 0;
    const tuck = s < 0 && !stray ? 1 : 0;
    const path = new CatmullRomCurve3([
      new Vector3(s * (78 + 12 * band - 11 * stray), -74 - 59 * band + 21 * wave + 24 * stray, -60 + 16 * band + 90 * tuck),
      new Vector3(s * (86 + 9 * band - 11 * stray), -39 - 23 * band, -43 + 9 * wave + 75 * tuck),
      new Vector3(s * (74 + 12 * band - 6 * stray), -4 - 16 * band, -60 + 17 * band + 4 * wave + 88 * tuck),
      new Vector3(s * (66 + 12 * band - 6 * stray + 8 * tuck), 25 + rise * .5, -62 + 13 * band - 8 * stray + 41 * tuck),
      new Vector3(s * (48 + 11 * band), 46 + rise - 5 * stray, -80 + 13 * band - 6 * stray),
      new Vector3(-9 + s * (28 + 6 * band), 61 + rise, -89 + 9 * band + 3 * wave),
      new Vector3(-12 + s * (4 + 7 * band), 76 + 17 * band, -79 + 8 * band),
      new Vector3(-14 - 3 * wave, 90 + 9 * band, -53 + 11 * band),
    ]);
    lock(b, v => {
      const p = path.getPoint(v);
      return { p, out: new Vector3(p.x, max(0, p.y - 12), p.z - 4).normalize() };
    }, phase, { width: widths[i], lift: 2.8 + wave, bend: 4.8 + 1.9 * wave, turns: 1.63 + .21 * cos(phase) });
  }
}

// Brush the forelocks across the forehead from the side part, rather
// than pulling every guide straight down to the hairline.
function sweep(b: Pattern, cut: 'waves' | 'bob') {
  const wave = cut === 'waves';
  const widths = b.detail === 2 ? [1.1, 16, 5, 22, .76, 7, 17, .95, 14] : [19, 22, 18];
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
  for (const [i, width] of widths.entries()) {
    const phase = i * 2.4, band = (i + .32 * sin(phase)) / (widths.length - 1);
    lock(b, v => strand(band, v), phase, {
      width, lift: (width < 8 ? 2 : wave ? 7 : 5) + 1.4 * sin(phase),
      bend: wave ? 4.2 : 3.4, turns: .61 + .14 * cos(phase),
    });
  }
}

function ringlets(b: Pattern) {
  const count = b.n(15, 4, 0);
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, radius = 6.1 + 2.9 * sin(phase);
    const { at, length } = growth('curls', 2.34 * ((i + .5 + .27 * cos(phase)) / count - .5));
    const { p, out } = at(0), across = out.cross(at(.25).p.sub(p)).normalize();
    const curl: Guide = v => {
      const a = (3.8 + .92 * cos(phase)) * v - .74 + .88 * sin(phase);
      const { p, out } = at((radius * (.18 - cos(a)) + 4.2 * cos(1.7 * phase) + 35 * v * v) / length);
      p.addScaledVector(across, (i % 3 ? 1 : -1) * radius * sin(a));
      p.addScaledVector(out, (1.6 + cos(phase)) * (1 - v) + 1.4 * sin(PI * v));
      return { p, out };
    };
    lock(b, curl, phase, { width: 6.4 + 2.4 * cos(phase), lift: 2.3, bend: 1.3, turns: 1 });
    if (b.detail === 2 && i % 3 === 0) {
      lock(b, curl, phase + 1.1, { width: .95, lift: 2.9, bend: 3.5, turns: 1 });
    }
  }
}

function flyaways(b: Pattern, cut: Style) {
  const count = hanging(cut) ? 12 : 8;
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i + .71;
    const a = turn * ((i + .5 + .35 * sin(phase)) / count - .5);
    const { at, length, tail } = growth(cut, a);
    if (cut === 'straw' && !tail) continue;
    const endPiece = tail > 30 && i % 3 !== 0;
    // Limit a loose arc in millimetres, not as a fraction of a guide
    // that may span the entire skull from the brow to a knot.
    const start = endPiece ? -(9 + 6 * sin(phase)) / length : .39 + .24 * cos(phase);
    const end = endPiece ? .54 * tail / length : Math.min(.98, start + (24 + 8 * sin(phase)) / length);
    lock(b, v => {
      const { p, out } = at(lerp(start, end, v));
      if (endPiece) {
        p.x += 5 * cos(phase) * (1 - v) ** 2;
        p.z -= 6 * sin(phase) * (1 - v) ** 2;
      } else p.addScaledVector(out, -1.1 - 2.6 * (1 - v) ** 3);
      return { p, out };
    }, phase, {
      width: .7 + .18 * sin(1.7 * phase), lift: 2.65 + .65 * cos(phase),
      bend: 1.9 + .78 * sin(phase), turns: .55 + .12 * sin(phase),
    });
  }
}

function layers(b: Pattern, cut: Style) {
  const short = cut === 'beard', tied = cut === 'bun', curls = cut === 'curls';
  const long = hanging(cut);
  const lift = curls ? 8 : short ? 4 : tied ? 3 : 6;
  const ribbonLift = curls ? .74 : short || tied ? 1 : 1.3;
  const bend = curls ? 6.4 : short ? 3.2 : tied ? 1.9 : 4;
  const counts = [b.n(tied ? 14 : short ? 18 : long ? 23 : 21, 12, 0), b.n(short ? 13 : 15, tied ? 1 : 4, 0)];
  for (const [layer, count] of counts.entries()) for (let i = 0; i < count; i++) {
    const phase = 2.4 * i + 1.9 * layer;
    const a = turn * ((i + .5 + .31 * sin(phase)) / count - .5);
    const { at, length, tail, front } = growth(cut, a);
    if (((long || cut === 'waves') && front > .62) || (cut === 'straw' && !tail)) continue;
    if (tied && layer === 1 && Math.abs(front) < .38) continue;
    const drop = tail > 40 ? 17 : curls ? 5 + 6 * max(0, front) : 5;
    const upper = layer && (short || curls || (!tail && i % 3 === 0));
    const edge = short || tied ? 8 + 3 * sin(phase) : -drop * (.19 + .74 * sin(phase));
    const tip = upper ? .29 + .16 * cos(phase) : edge / length;
    const root = (upper ? .97 : short || curls ? .63 : .92) + (upper ? .06 : .115) * cos(phase * 1.7);
    lock(b, v => at(lerp(tip, root, v)), phase, {
      width: (layer ? 3.7 : curls ? 12 : short ? 14 : 18) * (1 + .24 * sin(1.3 * phase)),
      lift: (layer ? ribbonLift : lift) * (.96 + .23 * cos(2.3 * phase)),
      bend: layer && curls ? 3.6 : bend,
      turns: (curls ? .97 : long ? .98 : tied ? .44 : .76) + .15 * sin(phase),
      coil: curls,
    });
  }
  if (b.detail === 2) {
    flyaways(b, cut);
    if (tied || short) {
      // Lay short crossing strands over the pulled-back roots, keeping
      // each end buried. These follow a section, not a whole meridian.
      const count = tied ? 13 : 7;
      for (let i = 0; i < count; i++) {
        const phase = 2.4 * i + .42, k = (i + .5 + .3 * sin(phase)) / count;
        const { at, length } = growth(cut, 3.3 * (k - .5));
        const offset = Math.min(.49 * length, 8 + 21 * (1 + cos(phase)));
        const reach = Math.min(.97 * length - offset, 48 + 19 * sin(phase));
        lock(b, v => at((offset + v * reach) / length), phase, {
          width: 1.63 + .84 * cos(phase * 1.6), lift: 1.13, bend: 3.3 + 1.4 * sin(phase), turns: .61,
        });
      }
    }
  }
  if (curls) ringlets(b);
  if (cut === 'loose') return curtains(b);
  if (!long) temples(b, cut);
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
  // Wind the hair about a tilted axis. It swells on one side, folds
  // back into a shallow hollow and is caught under a transverse wrap.
  const coil = (a: number, v: number) => {
    const r = sin(PI * v), t = a + 3.45 * v, sx = sin(t), sy = cos(t);
    const fold = 4.1 * cos(2 * t - 1.8 * v) + 2.8 * sin(3 * t + v) + 1.9 * sin(5 * a + 4 * v);
    const x = r * sx * (47 + fold), y = r * sy * (36 + fold);
    const z = -30 * cos(PI * v) + r * (5 + 4.5 * sin(3 * t + 3 * v)) - 19 * smoothstep(v, .74, 1);
    const p = new Vector3(4 + x + .17 * y, 81 + .85 * y + .54 * z - .13 * x,
      93 - .54 * y + .85 * z + .09 * x);
    const axis = -cos(PI * v);
    const out = new Vector3(r * sx, .85 * r * sy + .54 * axis, -.54 * r * sy + .85 * axis);
    return { p, out };
  };
  b.grid('hair', b.n(22, 12, 6), b.n(8, 5, 3), (u, v) => {
    const a = turn * u - 3.45 * v;
    const { p } = coil(a, v);
    const shade = .38 + sin(PI * v) * (.43 + .13 * cos(5 * a + v) + .086 * sin(8 * a - 3 * v));
    return [p.x * .001, p.y * .001, p.z * .001, shade, [.046 * a + .004 * sin(3 * a + 7 * v), .18 * v]];
  }, 'seam');
  if (!b.detail) return;
  const count = b.n(5, 3, 0);
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, a = i * turn / count + .22 * sin(phase);
    lock(b, v => coil(a + .29 * sin(phase + 5 * v), .07 + .82 * v), phase,
      { width: 15 + 4 * cos(phase), lift: 4.8, bend: 2.1, turns: 1.1 });
  }
  if (b.detail === 2) {
    for (const [i, width] of [14, 3.4, 2.1].entries()) {
      lock(b, v => coil(-2.7 + 4.5 * v, .22 + .067 * i + .19 * v + .068 * sin(5 * v + i)), i * 2.4,
        { width, lift: i ? 1.5 : 4.8, bend: 1.3, turns: i ? 1 : 1.32 });
    }
  }
}

function underlayer(b: Pattern, cut: Style) {
  const hat = cut === 'straw', fade = !hanging(cut), exposed = cut === 'bun' || cut === 'beard';
  const n = hat ? b.n(32, 20, 0) : b.n(cut === 'curls' ? 44 : 48, 24, 0);
  const rows = b.n(hat ? 7 : cut === 'bun' ? 12 : cut === 'beard' ? 11 : 10,
    hat ? 5 : cut === 'bun' || cut === 'bob' ? 7 : 6, 0);
  const guides = Array.from({ length: n + 1 }, (_, i) => {
    const angle = (i / n - .5) * turn, a = angle - .16 * sin(angle)
      + (exposed ? .083 * sin(3 * angle) - .034 * sin(5 * angle) : 0);
    return { ...growth(cut, a), a };
  });
  // Where the roots meet the skin, reserve a narrow transition of fixed
  // physical width independent of the distance to the part or knot.
  b.grid('hair', n, rows, (u, v, j) => {
    const { at, length, tail, front, a } = guides[Math.round(u * n)];
    const fall = smoothstep(tail, 0, 42);
    const temple = bump(front, .43, .22);
    const root = exposed ? 8.2 + 2.8 * cos(13 * a) + 3.5 * temple : 5.6 + 1.2 * cos(11 * a);
    const inset = fade ? (j ? root : 0)
      : lerp(3.4 + 1.8 * cos(13 * a), 17 + 6 * sin(11 * a), fall);
    const q = fade ? max(0, j - 1) / (rows - 1) : v;
    const row = q * (.72 + .28 * q) + .016 * sin(11 * a + 3 * q) * sin(PI * q);
    const t = lerp(inset / length, 1, row);
    const { p, out } = at(t);
    if (!j) {
      const contact = -.81 + (exposed ? .15 + .78 * temple : 0);
      p.addScaledVector(out, fade ? lerp(-5, contact, smoothstep(front, -.12, .3)) : tail > 40 ? -8 : -5);
    }
    const shade = .74 + .11 * sin(9 * a + cos(4 * a) + 1.8 * t) + .087 * cos(14 * a - 2 * t)
      + .12 * sin(PI * t) - .22 * t ** 8 + .054 * sin(18 * a + 5 * t);
    const grain = .613 * a / turn + .005 * sin(3 * a - 5 * t) + .0034 * sin(9 * a + 8 * t);
    const scalp = !j && !tail && (fade || front > .51);
    return [p.x * .001, p.y * .001, p.z * .001, j ? shade : .66, [grain, scalp ? scalpV : .001 * t * length]];
  }, 'seam');
  if (b.detail === 2 && parted(cut)) {
    // Reuse the meeting edge, letting glimpses of shadowed scalp through
    // only where the two sides part. The neighbouring strands cross it.
    b.grid('skin', 1, n / 2 - 5, (u, v, j) => {
      const { p, out } = guides[n / 2 + j + 2].at(1);
      p.x += (u - .5) * (.14 + 1.16 * sin(PI * v));
      p.addScaledVector(out, .07 + .48 * sin(2.4 * j));
      return [p.x * .001, p.y * .001, p.z * .001, .2 + .05 * cos(1.3 * j)];
    }, false);
  }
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
