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
  const tied = cut === 'bun', short = cut === 'beard', long = hanging(cut), curls = cut === 'curls';
  const front = cos(angle), side = sin(angle);
  const corners = (short ? 8 : 5.6) * bump(front, .73 + .04 * side, .21);
  const parting = cut === 'loose' ? 9 * bump(side, part, .26) : -(tied ? 4.1 : 2.4) * bump(side, .08, .3);
  const brow = line + corners + parting + (cut === 'waves' ? 6 : long ? -3 : 1.5) * side
    + (curls ? 4.6 * sin(4 * angle - .4) : 0);
  // The male forms' ears sit further back and higher than the updo's.
  const ear = (tied ? 4 : 9) * bump(front, tied ? .02 : -.08, .16);
  const nape = 5 - (short ? 40 : 44) * smoothstep(-front, tied ? .04 : .13, .46)
    - 23 * smoothstep(-front, .35, .94);
  const temple = long ? 10 : nape + ear - (short ? 23 : tied ? 12 : 17) * bump(front, tied ? .23 : .18, tied ? .19 : .14);
  const arch = front + .013 * sin(15 * angle - .7);
  const edge = lerp(temple, brow, smoothstep(arch, .17, .76))
    + 1.35 * sin(8 * angle + cos(3 * angle)) + (curls ? 2.4 : .74) * cos(13 * angle);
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
  const along = 2 * smoothstep(cos(a), -1, 1) - 1;
  const x = tied ? .025 + .009 * cos(a)
    : part * (.55 + .45 * along) + .017 * sin(5 * along) + .006 * cos(10 * along);
  const z = (tied ? .73 : .06) - reach * cos(a);
  const root = new Vector3(x, Math.sqrt(1 - x * x - z * z), z);
  const arc = Math.acos(end.dot(root)), span = 104 * arc, length = span + tail;
  const lift = (tied || short ? 43 : 28) + 7 * sin(5 * a) + 5 * cos(11 * a);
  const temple = bump(front, .34, .135);
  // The close crop needs room over the back of the ears, including
  // between the more widely spaced guides on Low.
  const clearance = short ? 2.8 + 2.5 * bump(front, -.3, .34) : 0;
  const groove = parted(cut) ? (2.8 + .64 * sin(9 * cos(a))) * Math.abs(sin(a)) : 0;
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
    const arch = sin(PI * t), fold = .72 * sin(8 * a + 2 * t + cos(5 * a)) + .29 * cos(13 * a - 3 * t)
      + .91 * cos(3 * a + 4 * t);
    const bulk = fold * (cut === 'curls' ? 4.2 : long ? 2.65 : tied ? 1.46 : 1.82);
    p.addScaledVector(out, arch * (bulk + clearance) - groove * smoothstep(t, .87, 1));
    if (cut === 'waves') {
      p.x -= 6 * arch * (.55 + .45 * front) * smoothstep(t * length, 0, 22);
      p.y += 4 * arch * max(0, front - side);
    } else if (cut === 'curls' || tied || short) {
      const swing = arch * (tied ? 5 * side - 8 * front + 2.8 * sin(3 * a + 5 * t)
        : short ? 8 * front + 2 * sin(4 * a + 4 * t) : 7 * front + 6 * sin(5 * a + 7 * t));
      p.x -= swing * out.z;
      p.z += swing * out.x;
      p.y += arch * max(0, front) * (tied ? 2 : short ? 3 : 5) * (1 - .48 * side);
    }
    if (cut === 'loose') {
      // Use a common wavelength even at the shorter, tucked side. A
      // full wave on each guide folds the hem back on itself at the ear.
      const fall = Math.min(1, hang / 160), swing = sin(PI * fall);
      p.x += side * (6 * fall + 4 * swing + 3 * fall * cos(5 * a + 5 * fall));
      p.z += 3 * swing * cos(3 * a + 6 * fall) - (8 + 25 * smoothstep(front, -.15, .36)) * fall ** 3;
    } else if (long) {
      const fall = Math.min(1, hang / max(45, tail));
      p.x += side * (5 * sin(PI * fall) - 6 * fall ** 3 + 4 * fall * cos(5 * a + 7 * fall));
      p.z += fall * (7 * sin(5 * a + 2 * fall) - 5 * side + 3 * cos(8 * a));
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
  const count = b.n(exposed ? 34 : 24, exposed ? 12 : 9, 0);
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, k = 2 * (i + .5 + .39 * sin(phase)) / count - 1;
    const a = 1.56 * k + .15 * sin(PI * k);
    const { at, length, tail, front } = growth(cut, a);
    if (tail) continue;
    const temple = bump(front, .4, .22), tip = .7 - 3.1 * sin(phase) - 2.5 * temple;
    const start = at(tip / length), root = at((17 + 4.6 * cos(phase * 1.4)) / length);
    const across = start.out.clone().cross(root.p.clone().sub(start.p)).normalize();
    const width = 1.24 + .54 * cos(phase * 1.7) + .56 * temple;
    const slant = (tied ? -5.3 : -2.6) * sin(a) + 3.8 * sin(phase * 1.9);
    b.grid('hair', 1, b.n(2, 1, 0), (u, v) => {
      const arch = sin(PI * v);
      const offset = width * (u - .5) * (.17 + .83 * v) + (1 - v) * slant;
      const p = start.p.clone().lerp(root.p, v).addScaledVector(across, offset + 1.9 * sin(phase) * arch);
      p.addScaledVector(start.out, (.06 + .26 * temple) * (1 - v) + .78 * arch - 1.5 * v ** 3);
      const shade = .91 + .1 * sin(phase) - .13 * v;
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

// Curl the underside of the fringe back into the forehead. Otherwise
// a profile view sees daylight between the lowest lock and the scalp.
function fringe(b: Pattern, side: number, guides: Guide[], rows: number) {
  b.grid('hair', guides.length, rows, (u, v) => {
    const band = Math.round((side > 0 ? u : 1 - u) * guides.length);
    const { p, out } = guides[max(0, band - 1)](v);
    if (band) p.addScaledVector(out, band === guides.length ? -4 : -1.6);
    else {
      const tuck = 1 - smoothstep(v, .65, 1);
      p.addScaledVector(out.setY(0).normalize(), -5 - 13 * tuck);
      p.y += 3 * tuck;
    }
    return [p.x * .001, p.y * .001, p.z * .001, band ? .68 + .14 * sin(PI * u) : .46, [.035 * u, .16 * v]];
  }, false);
}

// The loose cut splits above the brow. One side rolls lower before the
// strands turn past the cheek; the other tucks back towards the ear.
function curtains(b: Pattern) {
  const widths = b.detail === 2 ? [.83, 9.4, 2.6, 13, .97, 6.7] : [15, 18];
  const { width, depth, top, part } = styles.loose;
  function strand(s: number, band: number, wave: number, stray = 0): Guide {
    const rise = (s < 0 ? 7 : 0) + 19 * band + 2 * wave;
    const tuck = s < 0 && !stray ? 1 : 0;
    // Sweep around the same ellipsoid as the bed. Independently
    // interpolating depth pulls the middle of a lock through the brow.
    function brow(angle: number, y: number, inset = 0) {
      const t = (y - 12) / (top - 12), r = Math.sqrt(1 - t * t);
      const a = part + s * angle, x = r * sin(a), z = -r * cos(a);
      return new Vector3(x * width, y, 4 + z * depth * (1 + .18 * x * x))
        .addScaledVector(new Vector3(x, t, z), -inset);
    }
    const path = new CatmullRomCurve3([
      new Vector3(s * (78 + 12 * band - 11 * stray), -74 - 59 * band + 21 * wave + 24 * stray, -60 + 16 * band + 90 * tuck),
      new Vector3(s * (86 + 9 * band - 11 * stray), -39 - 23 * band, -43 + 9 * wave + 75 * tuck),
      new Vector3(s * (77 + 11 * band - 6 * stray), -6 - 14 * band, -56 + 14 * band + 4 * wave + 77 * tuck),
      brow(1.21 + .12 * band + .1 * tuck, 16 + .34 * rise - 4 * stray),
      brow(.86 + .13 * band, 42 + .63 * rise - 6 * stray, 2),
      brow(.51 + .11 * band, 53 + .86 * rise - 4 * stray, 4),
      brow(.22 + .07 * band, 60 + .89 * rise, 6),
      brow(.063 + .05 * band, 72 + .85 * rise, 3),
      brow(.02, 92 + 9 * band, 7),
    ]);
    return v => {
      const p = path.getPoint(v);
      return { p, out: new Vector3(p.x, max(0, p.y - 12), p.z - 4).normalize() };
    };
  }
  for (const s of [-1, 1]) {
    const columns = b.n(3, 2, 0);
    const bed = Array.from({ length: columns + 1 }, (_, i): Guide => {
      const at = strand(s, 1.45 * i / columns, 0);
      return v => at(.24 + .76 * v);
    });
    fringe(b, s, bed, b.n(8, 5, 0));
    for (const [i, width] of widths.entries()) {
      const phase = 2.4 * i + s, wave = sin(phase), band = i / (widths.length - 1);
      lock(b, strand(s, band, wave, width < 2 ? 1 : 0), phase,
        { width, lift: 2.4 + .8 * wave, bend: 3.4 + 1.3 * wave, turns: 1.55 + .21 * cos(phase) });
    }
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
    const tuck = 18 * (1 - v) ** 6 + 10 * v ** 5;
    return { p: new Vector3(x, y, 4 + depth * z * (1 + .18 * s * s) + tuck), out: new Vector3(s, t, z) };
  }
  const columns = b.n(4, 2, 0);
  const bed = Array.from({ length: columns + 1 }, (_, i): Guide => v => strand(i / columns, v));
  fringe(b, wave ? -1 : 1, bed, b.n(7, 4, 0));
  for (const [i, width] of widths.entries()) {
    const phase = i * 2.4, band = (i + .32 * sin(phase)) / (widths.length - 1);
    lock(b, v => strand(band, v), phase, {
      width, lift: (width < 8 ? 2 : wave ? 7 : 5) + 1.4 * sin(phase),
      bend: wave ? 4.2 : 3.4, turns: .61 + .14 * cos(phase),
    });
  }
}

function ringlets(b: Pattern) {
  const count = b.n(11, 5, 0);
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, radius = 5.7 + 2.7 * sin(phase);
    const { at, length } = growth('curls', 2.24 * ((i + .5 + .3 * cos(phase)) / count - .5));
    const { p, out } = at(0), across = out.cross(at(.25).p.sub(p)).normalize();
    const drop = 4 + 5 * sin(phase) + 3 * cos(1.7 * phase), reach = Math.min(.84 * length, 52 + 13 * cos(phase));
    const curl: Guide = v => {
      const a = (5.1 + 1.2 * cos(phase)) * v - .83 + .77 * sin(phase);
      const { p, out } = at(lerp(-drop, reach, v ** 1.23) / length);
      p.addScaledVector(across, (i % 3 ? 1 : -1) * radius * sin(a) - 6 * (1 - v) ** 2);
      p.addScaledVector(out, (2.7 + 1.3 * cos(phase)) * (1 - v) + 2.2 * sin(PI * v));
      return { p, out };
    };
    lock(b, curl, phase, { width: 8.2 + 2.9 * cos(phase), lift: 2.2, bend: 1.4, turns: 1 });
    if (b.detail === 2 && i % 3 === 0) {
      lock(b, curl, phase + 1.1, { width: .95, lift: 2.9, bend: 3.5, turns: 1 });
    }
  }
}

function flyaways(b: Pattern, cut: Style) {
  const count = hanging(cut) ? 16 : 13;
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i + .71;
    const a = turn * ((i + .5 + .35 * sin(phase)) / count - .5);
    const { at, length, tail } = growth(cut, a);
    if (cut === 'straw' && !tail) continue;
    const endPiece = tail > 30 && i % 3 !== 0;
    // Limit a loose arc in millimetres, not as a fraction of a guide
    // that may span the entire skull from the brow to a knot.
    const start = endPiece ? -(9 + 6 * sin(phase)) / length : .35 + .24 * cos(phase);
    const end = endPiece ? .54 * tail / length : Math.min(.98, start + (44 + 14 * sin(phase)) / length);
    lock(b, v => {
      const { p, out } = at(lerp(start, end, v));
      if (endPiece) {
        p.x += 5 * cos(phase) * (1 - v) ** 2;
        p.z -= 6 * sin(phase) * (1 - v) ** 2;
      } else p.addScaledVector(out, -.6 - 1.9 * (1 - v) ** 3);
      return { p, out };
    }, phase, {
      width: .83 + .16 * sin(1.7 * phase), lift: 4.8 + 1.35 * cos(phase),
      bend: 3.4 + 1.22 * sin(phase), turns: .55 + .12 * sin(phase),
    });
  }
}

function layers(b: Pattern, cut: Style) {
  const short = cut === 'beard', tied = cut === 'bun', curls = cut === 'curls';
  const long = hanging(cut);
  const lift = curls ? 8 : short ? 4 : tied ? 3 : 6;
  const ribbonLift = curls ? .74 : short || tied ? 1 : 1.3;
  const bend = curls ? 6.4 : short ? 3.2 : tied ? 1.9 : 4;
  const counts = [b.n(tied ? 13 : short ? 18 : long ? 22 : 21, tied ? 10 : 12, 0), b.n(short || tied ? 13 : 15, tied ? 1 : 4, 0)];
  for (const [layer, count] of counts.entries()) for (let i = 0; i < count; i++) {
    const phase = 2.4 * i + 1.9 * layer;
    const a = turn * ((i + .5 + .31 * sin(phase)) / count - .5);
    const { at, length, tail, front } = growth(cut, a);
    if (((long || cut === 'waves') && front > .62) || (cut === 'straw' && !tail)) continue;
    if (tied && layer === 1 && Math.abs(front) < .38) continue;
    const drop = tail > 40 ? 17 : curls ? 5 + 6 * max(0, front) : 5;
    const upper = layer && (short || curls || (!tail && i % 3 === 0));
    const edge = short || tied ? 13 + 5 * sin(phase) : -drop * (.19 + .74 * sin(phase));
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
      const count = tied ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const phase = 2.4 * i + .42, k = (i + .5 + .3 * sin(phase)) / count;
        const { at, length } = growth(cut, 3.3 * (k - .5));
        const offset = Math.min(.49 * length, 8 + 21 * (1 + cos(phase)));
        const reach = Math.min(.97 * length - offset, 48 + 19 * sin(phase));
        lock(b, v => at((offset + v * reach) / length), phase, {
          width: 1.48 + .68 * cos(phase * 1.6), lift: 1.87, bend: 4.3 + 1.4 * sin(phase), turns: .61,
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
  // Wind the fibres around a rounded roll. Keep the relief shallow
  // enough that the wraps, not a lumpy outline, describe the twist.
  const twist = 2.36;
  const coil = (a: number, v: number) => {
    const r = sin(PI * v), axis = -cos(PI * v), t = a + twist * v, sx = sin(t), sy = cos(t);
    const fold = 1.7 * cos(2 * t - 1.8 * v) + 1.55 * sin(3 * a + v) + .8 * sin(5 * a + 4 * v);
    const x = r * sx * (45 + fold);
    // Opposite meridians close onto a short crease in the hollow.
    // A single pinched pole would leave zero-area faces and a starburst.
    const y = sy * (r * (38 + fold) + 3 * (1 - r) ** 3);
    const z = 33 * axis + r * r * (3.5 + 1.5 * sin(3 * a + v)) - 12 * smoothstep(v, .78, 1);
    const p = new Vector3(4 + x + .17 * y, 81 + .85 * y + .54 * z - .13 * x,
      93 - .54 * y + .85 * z + .09 * x);
    const out = new Vector3(r * sx, .85 * r * sy + .54 * axis, -.54 * r * sy + .85 * axis);
    return { p, out };
  };
  b.grid('hair', b.n(24, 16, 6), b.n(10, 7, 3), (u, v) => {
    const a = turn * u - twist * v + .2 * sin(turn * v);
    const { p } = coil(a, v);
    const shade = .42 + sin(PI * v) * (.42 + .1 * cos(4 * a + v) + .061 * sin(7 * a - 3 * v));
    return [p.x * .001, p.y * .001, p.z * .001, shade, [a / (3 * turn) + .004 * sin(3 * a + 5 * v), .18 * v]];
  }, 'seam');
  if (!b.detail) return;
  const count = b.n(4, 2, 0);
  for (let i = 0; i < count; i++) {
    const phase = 2.4 * i, a = i * turn / count + .22 * sin(phase);
    lock(b, v => coil(a + .24 * sin(phase + 5 * v), .08 + .83 * v), phase,
      { width: 16 + 4 * cos(phase), lift: 4.6, bend: 1.7, turns: 1.1 });
  }
  if (b.detail === 2) {
    for (const [i, width] of [14, 2.6, .94].entries()) {
      lock(b, v => coil(-2.7 + 4.5 * v, .22 + .062 * i + .19 * v + .061 * sin(5 * v + i)), i * 2.4,
        { width, lift: i === 1 ? 1.7 : 5.1, bend: 1.5, turns: 1.1 });
    }
  }
}

function underlayer(b: Pattern, cut: Style) {
  const hat = cut === 'straw', fade = !hanging(cut), exposed = cut === 'bun' || cut === 'beard';
  const n = hat ? b.n(32, 20, 0) : b.n(cut === 'curls' ? 44 : 48, fade ? 24 : 26, 0);
  const rows = b.n(hat ? 7 : cut === 'bun' ? 12 : cut === 'beard' ? 11 : 10,
    hat ? 5 : cut === 'bun' || cut === 'bob' ? 7 : 6, 0);
  const guides = Array.from({ length: n + 1 }, (_, i) => {
    const angle = (i / n - .5) * turn, a = angle - .16 * sin(angle)
      + (exposed ? .083 * sin(3 * angle) - .034 * sin(5 * angle) : 0);
    const guide = growth(cut, a);
    return { ...guide, a, ridge: guide.at(1) };
  });
  // Where the roots meet the skin, reserve a narrow transition of fixed
  // physical width independent of the distance to the part or knot.
  b.grid('hair', n, rows, (u, v, j) => {
    const i = Math.round(u * n), { at, length, tail, front, a, ridge } = guides[i];
    const fall = smoothstep(tail, 0, 42);
    const temple = bump(front, .43, .22);
    const root = exposed ? 11 + 1.8 * sin(7 * a) + 1.2 * cos(12 * a) + 2 * temple
      : (cut === 'waves' ? 9 : 6.2) + 1.2 * cos(11 * a);
    const inset = fade ? (j ? root : 0)
      : lerp(3.4 + 1.8 * cos(13 * a), 17 + 6 * sin(11 * a), fall);
    const q = fade ? max(0, j - 1) / (rows - 1) : v;
    const row = q * (.72 + .28 * q) + .016 * sin(11 * a + 3 * q) * sin(PI * q);
    const t = lerp(inset / length, 1, row);
    const { p, out } = j === rows ? ridge : at(t);
    if (!j) {
      const contact = -.81 + (exposed ? .15 + .78 * temple : 0);
      p.addScaledVector(out, fade ? lerp(-5, contact, smoothstep(front, -.12, .3)) : tail > 40 ? -8 : -5);
    } else if (j === rows - 1) {
      // At each end of the part a swirled guide can overshoot the
      // centreline and turn the final triangle inside out.
      const edge = ridge.p.clone().sub(guides[(i + n - 1) % n].ridge.p);
      const across = ridge.out.clone().cross(edge).normalize();
      p.addScaledVector(across, max(0, .34 - p.clone().sub(ridge.p).dot(across)));
    }
    const shade = .76 + .098 * sin(9 * a + cos(4 * a) + 1.8 * t) + .07 * cos(14 * a - 2 * t)
      + .12 * sin(PI * t) - .16 * t ** 13 + .054 * sin(18 * a + 5 * t);
    const grain = (2 / 3) * a / turn + .006 * sin(3 * a - 5 * t) + .0034 * sin(9 * a + 8 * t);
    const scalp = !j && !tail && (fade || front > .51);
    return [p.x * .001, p.y * .001, p.z * .001, j ? shade : .66, [grain, scalp ? scalpV : .001 * t * length]];
  }, 'seam');
  if (b.detail === 2 && parted(cut)) {
    // Reuse the meeting edge, letting glimpses of shadowed scalp through
    // only where the two sides part. The neighbouring strands cross it.
    b.grid('skin', 1, n / 2 - 5, (u, v, j) => {
      const { ridge } = guides[n / 2 + j + 2];
      const p = ridge.p.clone().addScaledVector(ridge.out, .07 + .48 * sin(2.4 * j));
      p.x += (u - .5) * (.14 + 1.16 * sin(PI * v));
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
