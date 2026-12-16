import { MathUtils } from 'three';
import type { Vec3 } from '../../../scene';
import { fitting, lensUV, skins, type Skin } from './automobile-finish';
import type { Press } from './automobiles';
import { interior, windowFrames } from './car-interior';

export const microbusSeat = { x: -.43, y: 1.55, z: -1.18 };

const { enamel, ivory, chrome, steel, rubber, black } = skins;
const { lerp: mix } = MathUtils;
const { sin, cos, PI } = Math;
const sides = [-1, 1], hinge = -1.78, post = -.765, rear = 1.835;
const sill = .244, threshold = .724, belt = 1.135, eave = 1.736;
const stations = [post, -.115, .535, 1.185, rear];
const sample = (n: number, at: (u: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
const toe = (y: number) => Math.max(0, 1 - (y - sill) / .405) ** 3;
const rake = (y: number) => Math.max(0, (y - belt) / (eave - belt));
const crown = (y: number) => .019 * Math.max(0, 1 - ((2 * y - sill - belt) / (belt - sill)) ** 2);
const width = (y: number) => .891 - .042 * toe(y) - .045 * rake(y) + crown(y);
const side = (s: number, z: number, y: number, h = 0): Vec3 => [s * (width(y) + h), y, z];
const end = (d: number) => d < 0 ? hinge : rear;
const span = (d: number, y: number) => width(y) - (d < 0 ? .17 : .207);
const radius = (d: number, y: number) =>
  (d < 0 ? .218 - .073 * rake(y) : .232 - .032 * rake(y)) - .043 * toe(y) + .67 * crown(y);
function skirtY(low: number, top: number, t: number) {
  const mid = Math.min(threshold, mix(low, top, .67));
  return t < .5 ? mix(low, mid, 2 * t) : mix(mid, top, 2 * t - 1);
}

// The two flat windscreens meet at a shallow prow. A quarter ellipse returns
// each end to the straight sides, including the curved rear quarter lights.
function face(d: number, q: number, y: number, h = 0): Vec3 {
  const bow = d < 0 ? .094 * (1 - Math.abs(q)) : .028 * (1 - q * q);
  return [span(d, y) * q, y, end(d) + d * (radius(d, y) + bow + h)];
}

function corner(d: number, s: number, t: number, y: number, h = 0): Vec3 {
  const x = span(d, y), a = t * PI / 2;
  return [s * (x + (width(y) - x + h) * sin(a)), y, end(d) + d * (radius(d, y) + h) * cos(a)];
}

function skirt(b: Press, n: number, s: number, z: number, from: number, to: number, top: number) {
  function arch(i: number, r = .356): [number, number] {
    if (!i || i === n + 2) return [z + (i ? 1 : -1) * (r + .009), sill];
    const a = (i - 1) * PI / n;
    return [z - r * cos(a), .318 + r * sin(a)];
  }
  const rail: [number, number][] = [[from, sill], ...Array.from({ length: n + 3 }, (_, i) => arch(i)), [to, sill]];
  const last = rail.length - 1;
  b.sheet(enamel, last, b.distant ? 2 : 6, (u, v) => {
    const [at, low] = rail[Math.round(u * last)];
    return side(s, at, skirtY(low, top, v));
  });
  b.sheet(black, last, 1, (u, v) => {
    const [at, y] = rail[Math.round(u * last)];
    return [s * mix(width(y), .614, v), y, at];
  });
  b.sheet(black, n + 2, 1, (u, v) => {
    const [at, y] = arch(Math.round(u * (n + 2)));
    return [s * .614, mix(sill, y, v), at];
  });
  if (!b.distant) b.sheet(enamel, n + 2, 3, (u, v) => {
    const [at, y] = arch(Math.round(u * (n + 2)), .356 + .028 * v);
    return side(s, at, y, .002 + .008 * sin(v * PI));
  });
}

type Pane = ReturnType<typeof windowFrames>['pane'];
const level = (t: number) => mix(belt, eave, t);

// A broad ivory surround leaves a thin line of body colour around the bright
// glazing beads. The skylights use the same reveal on the roll of the roof.
function surrounds(b: Press) {
  const { rows, last, pane: glaze } = windowFrames(b, true);
  const pane: Pane = (skin, columns, at, left, right, lo = .094, hi = .919, reverse) => {
    const inset = (u: number, v: number, h: number) => at(mix(left, 1 - right, u), mix(lo, hi, v), h);
    for (const edge of [0, 1]) {
      b.sheet(ivory, columns, 1, (u, v) => v ? inset(u, edge, 0) : at(u, edge, 0));
      b.sheet(ivory, 1, last, (u, v) => {
        const t = rows[Math.round(v * last)];
        return u ? inset(edge, t, 0) : at(edge, t, 0);
      });
    }
    if (b.distant) b.sheet(skin, columns, last, (u, v) => inset(reverse ? 1 - u : u, v, 0));
    else glaze(skin, columns, inset, .012, .012, .016, .984, reverse);
  };
  return { pane, rows, last };
}

function cab(b: Press, s: number, pane: Pane) {
  const door = (u: number, y: number, h = 0) => side(s, mix(hinge, post, u), y, h);
  if (!b.distant) {
    b.sheet(steel, 1, 1, (u, v) => door(u, threshold - .003, -.145 * v));
    for (const u of [0, 1]) b.sheet(rubber, 1, 2, (v, t) =>
      door(u + (2 * u - 1) * .005 * v, [threshold, belt, eave][2 * t], -.092 * v));
  }
  if (s < 0) b.bind(fitting.door, [-.883, 0, hinge]);
  b.sheet(enamel, 1, b.distant ? 1 : 3, (u, v) => door(u, mix(threshold, belt, v)));
  pane(skins.side, 2, (u, t, h) => door(u, level(t), h), .056, .052, .094, .919, s > 0);
  const mirror: Vec3 = [s * .987, 1.455, -1.692];
  b.trim(chrome, [door(.04, 1.102), [s * .968, 1.175, -1.754], mirror], .01);
  b.oval(chrome, mirror, [.063, .068, .024], b.distant ? 8 : 12);
  if (!b.distant) {
    b.oval(skins.mirror, [mirror[0], mirror[1], mirror[2] + .018], [.054, .057, .01], 8);
    b.trim(chrome, [door(.345, 1.195, -.009), door(.345, 1.678, -.009)], .011);
    b.trim(chrome, [door(0, belt, .004), door(1, belt, .004)], .01);
    b.trim(black, [door(0, threshold, .002), door(1, threshold, .002)], .005);
    for (const u of [0, 1]) {
      b.trim(black, [threshold, .861, .998, belt, eave].map(y => door(u, y, .003)), .004);
      b.sheet(enamel, 1, 3, (v, t) => door(u, mix(threshold, belt, t), -.069 * v));
      b.sheet(rubber, 1, 1, (v, t) => door(u, level(t), -.031 * v));
    }
    for (const y of [threshold, belt]) b.sheet(enamel, 1, 1, (u, v) => door(u, y, -.069 * v));
    b.sheet({ ...skins.upholstery, colour: 0x733f2e }, 1, 3, (u, v) => door(u, mix(threshold, belt, v), -.069));
    b.trim(chrome, [door(.38, .989, -.069), door(.42, .916, -.107), door(.72, .916, -.107),
      door(.77, .966, -.069)], .013, 6);
    b.trim(chrome, [door(.781, 1.027), door(.806, 1.027, .031), door(.926, 1.027, .031)], .013, 6);
    b.oval(steel, door(.797, 1.027, .008), [.013, .026, .023], 8);
  }
  b.bind();
}

function flank(b: Press, s: number) {
  b.trim(chrome, [side(s, post, belt, .004), side(s, rear, belt, .004)], .01);
  b.trim(ivory, [side(s, hinge, eave, .008), side(s, rear, eave, .008)], .015, 6);
  b.trim(chrome, [side(s, -.808, .315, .005), side(s, .808, .315, .005)], .012, 6);
  // Curbside double doors, with the hinges on the outer leaves.
  if (s > 0) {
    for (const z of stations.slice(0, 3)) {
      b.trim(rubber, [.33, .45, .62, .861, .998, belt, eave].map(y => side(s, z, y, .004)), .004);
      if (z !== stations[1]) for (const y of [.493, 1.039])
        b.trim(chrome, [side(s, z, y, .007), side(s, z, y + .063, .007)], .014, 6);
    }
    b.trim(rubber, [side(s, post, .33, .006), side(s, stations[2], .33, .006)], .005);
    b.trim(chrome, [side(s, -.06, 1.029), side(s, -.06, 1.029, .028), side(s, .079, 1.029, .028)], .013, 6);
  }
  for (let i = 0; i < 7; i++) {
    const y = .804 + .032 * i;
    b.sheet(black, 1, 1, (u, v) => side(s, 1.386 + .358 * u, y + .018 * v, .003));
    b.sheet(enamel, 4, 1, (u, v) => side(s, 1.378 + .374 * u, y + .011 + .016 * v, .016 * (1 - v) * sin(PI * u)));
  }
}

function roof(b: Press, n: number, { pane, rows, last }: ReturnType<typeof surrounds>) {
  const height = (q: number, bow = 0) => .166 + (.022 + .016 * bow) * (1 - q * q);
  function roll(s: number, z: number, t: number, h = 0): Vec3 {
    const a = t * PI / 2;
    return [s * (.58 + (width(eave) - .58 + h) * cos(a)), eave + (.166 + h) * sin(a), z];
  }
  b.sheet(ivory, n, b.distant ? 2 : b.high ? 6 : 4,
    (u, v) => [.58 * (2 * u - 1), eave + height(2 * u - 1, sin(PI * v)), mix(hinge, rear, v)]);
  for (const s of sides) {
    b.sheet(ivory, 1, last, (u, v) => roll(s, mix(hinge, post, u), rows[Math.round(v * last)]));
    for (let i = 1; i < stations.length; i++) {
      const z = (u: number) => mix(stations[i - 1], stations[i], u);
      pane(skins.side, 1, (u, t, h) => side(s, z(u), level(t), h), .073, .073, .094, .919, s > 0);
      pane(skins.rear, 1, (u, t, h) => roll(s, z(u), t, h), .092, .092, .191, .798, s > 0);
    }
  }
  // Fold the cap into the corners, preserving the crease above the two panes.
  for (const d of sides) {
    function cap([x, , z]: Vec3, q: number, v: number): Vec3 {
      const a = PI * rows[Math.round(v * last)] / 2;
      return [mix(.58 * q, x, cos(a)), eave + height(q) * sin(a), mix(end(d), z, cos(a))];
    }
    b.sheet(ivory, n, last, (u, v) => cap(face(d, 2 * u - 1, eave), 2 * u - 1, v));
    for (const s of sides) b.sheet(ivory, n / 2, last, (u, v) => cap(corner(d, s, u, eave), s, v));
    if (!b.distant) {
      b.trim(ivory, sample(n, t => face(d, 2 * t - 1, eave, .008)), .015, 6);
      for (const s of sides) b.trim(ivory, sample(n / 2, t => corner(d, s, t, eave, .008)), .015, 6);
    }
  }
}

function bumper(b: Press, d: number) {
  const n = b.distant ? 12 : b.high ? 32 : 20;
  function at(q: number, y: number, inset: number): Vec3 {
    const t = Math.min(1, 2 * Math.abs(q)), a = PI * Math.max(0, Math.abs(q) - .5);
    return [Math.sign(q) * (.68 * t + (.24 - inset) * sin(a)), y,
      d * (1.872 + (.333 - .043 * t * t - inset) * cos(a) - (d < 0 ? .013 : 0))];
  }
  const lip = b.distant ? [[.26, .107], [.28, 0], [.382, 0], [.4, .107]]
    : [[.261, .163], [.271, .028], [.288, 0], [.376, 0], [.397, .022], [.404, .163]];
  b.sheet(ivory, n, lip.length - 1, (u, v) => {
    const [y, inset] = lip[Math.round(v * (lip.length - 1))];
    return at(2 * u - 1, y, inset);
  });
  if (!b.distant) for (const s of sides) {
    b.oval(ivory, at(.364 * s, .355, .017), [.037, .113, .037], 10);
    b.oval(rubber, at(.364 * s, .355, -.013), [.018, .083, .008], 8);
  }
  for (const frame of [true, false]) b.sheet(frame ? black : skins.period, 2, 1, (u, v) => {
    const q = (2 * u - 1) * (frame ? .219 : .207), y = (v - .5) * (frame ? .109 : .093);
    return d < 0 ? [-q, .332 + y, frame ? -2.201 : -2.205] : face(d, q / .684, .628 + y, frame ? .012 : .019);
  });
}

function lamps(b: Press, d: number, s: number) {
  const front = d < 0, x = s * (front ? .56 : .604), y = front ? .681 : .673;
  function disc(skin: Skin, r: number, height: number, lift: number, bulge: number) {
    b.sheet(skin, b.distant ? 8 : r > .08 ? 18 : 12, b.distant ? 1 : 3, (u, v) =>
      face(d, (x + r * v * cos(2 * PI * u)) / span(d, height), height + r * v * sin(2 * PI * u),
        lift + bulge * (1 - v * v)), skin.tile ? lensUV : undefined);
  }
  if (!b.distant) disc(rubber, front ? .122 : .071, y, .007, .012);
  disc(chrome, front ? .115 : .065, y, .015, .023);
  disc(front ? skins.lamp : skins.tail, front ? .094 : .054, y, .029, .023);
  if (front) {
    if (!b.distant) disc(chrome, .049, .936, .011, .014);
    disc(skins.amber, .04, .936, .023, .019);
  }
}

function ends(b: Press, n: number, pane: Pane) {
  const m = b.distant ? 2 : 6;
  const sweep = (t: number) => mix(.49, belt, t * (1.5 - .5 * t * t));
  b.sheet(enamel, n, m, (u, v) => face(1, 2 * u - 1, skirtY(sill, belt, v)));
  pane(skins.rear, n / 2, (u, t, h) => face(1, 2 * u - 1, level(t), h), .113, .113, .16, .889);
  for (const s of sides) {
    b.sheet(enamel, n / 2, m, (u, v) => face(-1, s * u, skirtY(sill, sweep(u), v)));
    b.sheet(ivory, n / 2, b.distant ? 1 : 3, (u, v) => face(-1, s * u, mix(sweep(u), belt, v)));
    pane(skins.front, 2, (u, t, h) => face(-1, s * u, level(t), h), .036, .036, .092, .926, s > 0);
    b.sheet(ivory, n / 2, 1, (u, v) => corner(-1, s, u, level(v)));
    pane(skins.rear, n / 2, (u, t, h) => corner(1, s, u, level(t), h), .127, .127, .106, .904, s < 0);
    for (const d of sides) {
      b.sheet(enamel, n / 2, m, (u, v) => corner(d, s, u, skirtY(sill, belt, v)));
      if (!b.distant) b.trim(chrome, sample(n / 2, u => corner(d, s, u, belt, .004)), .01);
      lamps(b, d, s);
    }
    if (b.distant) continue;
    b.trim(chrome, sample(n / 2, u => face(-1, s * u, sweep(u), .006)), .01, 6);
    const blade = (u: number) => face(-1, s * (.161 + .69 * u), 1.254 + .052 * u, .009);
    b.trim(black, sample(4, blade), .008);
    b.trim(chrome, [face(-1, s * .244, 1.165, .01), blade(.58)], .006);
    const visor = (u: number, v: number) => face(-1, s * (.257 + .592 * u), 1.712 - .014 * v, -.018 - .132 * v);
    b.sheet(skins.canvas, 1, 1, visor);
    b.trim(steel, [visor(0, 0), visor(1, 0)], .007);
    b.trim(black, [.445, .62, .853].map(y => face(1, s * .72, y, .003)), .004);
    b.trim(black, [.906, belt, eave].map(y => face(1, s * .945, y, .003)), .004);
  }
  for (const d of sides) {
    b.sheet(black, 2 * n, 1, (u, v) => {
      const q = 4 * u - 2;
      const [x, , z] = Math.abs(q) > 1 ? corner(d, Math.sign(q), Math.abs(q) - 1, sill) : face(d, q, sill);
      if (Math.abs(q) === 2) return [x, sill, z];
      return [mix(x, .614 * (2 * u - 1), v), sill, mix(z, end(d), v)];
    });
    bumper(b, d);
  }
  if (b.distant) return;
  b.trim(chrome, [face(-1, 0, belt, .004), face(-1, 0, eave, .004)], .008);
  b.trim(chrome, sample(n, u => face(1, 2 * u - 1, belt, .004)), .01);
  for (const y of [.445, .853, .906]) b.trim(rubber, sample(12, t =>
    face(1, (2 * t - 1) * (y === .906 ? .945 : .72), y, .004)), .004);
  b.trim(chrome, sample(6, t => face(1, .673 * (t - .5), .718, .021)), .015, 6);
  b.oval(chrome, face(1, 0, 1.012, .011), [.089, .019, .024], 8);
}

export function microbus(b: Press): void {
  const frames = surrounds(b), n = b.distant ? 6 : b.high ? 16 : 10;
  b.sheet(black, 1, 1, (u, v) => [.614 * (2 * u - 1), sill, mix(hinge, rear, v)]);
  for (const s of sides) {
    skirt(b, n, s, -1.2, hinge, post, threshold);
    skirt(b, n, s, 1.2, post, rear, belt);
    cab(b, s, frames.pane);
    if (!b.distant) flank(b, s);
  }
  ends(b, n, frames.pane);
  roof(b, n, frames);
  if (!b.distant) interior(b, 'microbus', microbusSeat, { w: .86, pillar: post, cabin: [-1.91, -1.855, rear, 1.952] },
    { sill, threshold, hinge, shoulder: () => belt }, [0, 1.829, -1.993]);
}
