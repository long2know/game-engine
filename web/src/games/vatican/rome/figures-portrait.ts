import { face } from './figures-face';
import { hair } from './figures-hair-flow';
import { head, Pattern, type Point, turn } from './figures-mesh';

export const cuts = ['waves', 'bob', 'beard', 'bun', 'straw', 'curls', 'loose', 'helmet'] as const;
export type Cut = typeof cuts[number];
const { sin, cos, PI } = Math;

function helmet(b: Pattern) {
  const n = b.n(32, 20, 10), m = b.n(9, 6, 4);
  function crown(angle: number, t: number, radius = 1): Point {
    const c = cos(angle), edge = -.081 + .135 * Math.min(1, 2.5 * Math.max(0, c));
    const p = Math.asin((edge - .012) / .148) * (1 - t) + PI * .5 * t, r = cos(p) * radius;
    return [.111 * r * sin(angle), .012 + .148 * sin(p) * Math.max(.99, radius),
      .006 - .139 * Math.sign(c) * Math.abs(c) ** .84 * r];
  }
  b.grid(0xe4d9bb, n, m, (u, _, j) => {
    const a = (u - .5) * turn, t = Math.max(0, (j - 1) / (m - 1));
    return [...crown(a, t, j ? 1 : .68), j ? 1 : .38, [.099 * a, .18 * t]];
  }, 'seam');
  b.grid('trim', 4, b.n(16, 10, 6), (u, v) => {
    const [x, y, z] = crown(v < .5 ? 0 : PI, 1 - Math.abs(v * 2 - 1));
    const inset = u === .5 ? .003 : .0011;
    return [x + (u - .5) * .036, y + (y - .012) * inset / .148, z + (z - .006) * inset / .139,
      u === 0 || u === 1 ? .1 : u === .5 ? .51 : .98, [u * .036, v * .39]];
  }, false);
  if (!b.detail) return;
  b.grid(0x4c423a, n, 2, (u, _, j) => {
    const [x, y, z] = crown(u * turn, 0, [.965, 1.035, 1.016][j]);
    return [x, y + [-.003, -.002, .005][j], z, [.32, 1.15, .69][j]];
  });
  b.grid(0x513f33, b.n(14, 9, 0), 2, (u, v, j) => {
    const [x, y, z] = crown((u - .5) * 2.06, 0);
    const reach = .002 + .022 * sin(PI * u);
    return [x * (1 + .052 * v), y + .003 - .006 * v ** 2, z - v * reach, [.51, 1.17, .42][j]];
  }, false);
  for (const s of [-1, 1]) {
    b.line(0x312824, .007, [[.097 * s, -.025, -.016], [.062 * s, -.085, -.046], [0, -.111, -.054]]);
    b.grid(0xb8a992, b.n(8, 6, 0), 3, (u, _, j) => {
      const a = turn * u, r = [.015, .014, .009, 0][j];
      return [s * [.105, .113, .116, .117][j], -.012 + r * cos(a), -.02 + r * sin(a),
        [.12, .36, 1.16, .41][j] + .08 * cos(a)];
    });
    b.grid(0x393630, 5, 1, (u, v) => {
      const [x, y, z] = crown(s * (.29 + .35 * u), .29 + .086 * u + v * (.008 + .033 * sin(PI * u)), 1.014);
      return [x, y + .0015, z, .46 + .78 * v];
    }, false);
  }
}

function strawHat(b: Pattern) {
  const n = b.n(32, 20, 10);
  const brim = b.detail === 2 ? [0, .43, .8, .958, 1, .998] : [0, .66, 1, .996];
  b.grid(0xcda36a, n, brim.length - 1, (u, v, j) => {
    const a = u * turn, r = brim[j], drop = .014 * (sin(3 * a) - .88) - .003 * cos(a + .7);
    const roll = .006 * r ** 4 - (v === 1 ? .0036 : 0);
    return [(.096 + .076 * r) * sin(a), .068 + drop * r + roll,
      .004 - (.11 + .079 * r) * cos(a), (v === 1 ? .47 : .7 + .45 * r) + .065 * cos(13 * a + j)];
  });
  // Two front pinches run into the recessed oval, not through the band.
  const crown = [[.06, .109, .127, .72], [.126, .101, .116, .96],
    [.145, .089, .096, 1.04], [.149, .067, .077, 1], [.137, .047, .056, .73], [.134, .001, .001, .78]];
  if (b.detail === 2) {
    crown.splice(1, 0, [.098, .105, .121, .83]);
    crown.splice(4, 0, [.15, .079, .087, 1.1]);
  }
  b.grid(0xd0aa73, n, crown.length - 1, (u, v, j) => {
    const a = u * turn, s = sin(a), c = cos(a), [y, w, d, shade] = crown[j];
    const pinch = Math.max(0, c) * Math.exp(-(((Math.abs(s) - .46) / .28) ** 2)) * sin(PI * v) ** 2;
    const reed = .065 * cos(11 * a + j * 1.8) + .041 * sin(7 * a - j * 2.3);
    return [s * w * (1 - .16 * pinch), y + .031 * s * w - .006 * pinch, .004 - d * c * (1 - .1 * pinch),
      shade - .19 * pinch + reed * w / .1];
  });
  function ribbon(a: number, v: number, fold: number): Point {
    return [(.112 - .003 * v + fold) * sin(a), .069 + .025 * v + .0016 * cos(2 * a),
      .004 - (.129 - .003 * v + fold) * cos(a)];
  }
  b.grid('trim', n, b.n(3, 2, 1), (u, v) => {
    const a = u * turn, ridge = sin(PI * v);
    return [...ribbon(a, v, .001 * ridge), .113 + .164 * ridge + .023 * sin(11 * a), [.68 * u, .024 * v]];
  }, b.detail ? 'seam' : true);
  if (b.detail !== 2) return;
  for (const s of [-1, 1]) b.grid('trim', 4, 2, (u, v) => {
    const fold = sin(PI * u), angle = -1.08 + .27 * s * u;
    return [...ribbon(angle, .5 + (v - .5) * (.68 + .46 * u), .002 + .007 * fold),
      .13 + .23 * fold - .065 * sin(PI * v)];
  }, false);
  b.grid(0xa07b4b, 2, 2, (u, v) => {
    const ridge = sin(PI * u);
    return [...ribbon(-1.08 + .08 * (u - .5), v, .005 + .002 * ridge), .59 + .41 * ridge];
  }, false);
}

export function portrait(cut: Cut, detail: number) {
  const b = new Pattern(detail);
  b.bind(head);
  face(b, cut);
  b.bind(head);
  if (cut === 'helmet') helmet(b);
  else hair(b, cut);
  if (cut === 'straw') strawHat(b);
  return b.geometry();
}

/** Painted carnival shell, worn over the existing face, glasses and hair. */
export function zombieMask(detail: number) {
  const b = new Pattern(detail);
  b.bind(head);
  const rim = [[-.115, .024], [-.097, .054], [-.064, .068], [-.019, .085],
    [.018, .088], [.051, .069], [.063, .035]];
  const clay = (x: number, y: number) => -.134 + 9.3 * x * x + 1.8 * (y + .024) ** 2;
  const ink = 0x272235;
  b.grid(0x93c868, b.n(20, 14, 8), rim.length - 1, (u, _, j) => {
    const [y, w] = rim[j], t = 2 * u - 1, x = w * t;
    return [x, y, clay(x, y), .96 + 2.6 * y - .31 * t * t];
  }, false);
  for (const s of [-1, 1]) {
    const eye = (color: number, w: number, h: number, inset: number) => {
      b.grid(color, b.n(16, 10, 7), 1, (u, v) => {
        const dx = w * v * sin(turn * u), x = .035 * s + dx;
        const y = .001 - .005 * s + h * v * cos(turn * u) + .19 * s * dx;
        return [x, y, clay(x, y) - inset];
      });
    };
    eye(ink, .031, s > 0 ? .022 : .027, .002);
    eye(0xffdb50, .016, s > 0 ? .011 : .017, .005);
    if (detail) {
      eye(ink, .006, .008, .007);
      b.line(0x455632, .003, [[.005 * s, .023, -.134], [.037 * s, .037, -.118], [.061 * s, .036, -.094]]);
      b.line(ink, .007, [[.081 * s, -.01, -.069], [.093 * s, .006, -.024], [.089 * s, .01, .027]]);
      b.oval(0xf2bb53, [.078 * s, -.008, -.079], .006, .007, .006);
    }
  }
  const grin = (x: number) => -.072 + 5 * x * x - .14 * x;
  b.grid(ink, b.n(14, 10, 6), 1, (u, v) => {
    const x = .102 * (u - .5), y = grin(x) + (v - .5) * (.027 - 4 * x * x);
    return [x, y, clay(x, y) - .003];
  }, false);
  for (const tooth of [-.032, -.011, .025]) b.grid(0xffefba, 1, 1, (u, v) => {
    const x = tooth + .013 * (u - .5), y = grin(x) + .012 * v - .002;
    return [x, y, clay(x, y) - .005];
  }, false);
  return b.geometry();
}
