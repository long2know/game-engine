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
  b.grid('trim', 4, 20, (u, v) => {
    const [x, y, z] = crown(v < .5 ? 0 : PI, 1 - Math.abs(v * 2 - 1));
    return [x + (u - .5) * .033, y + .0016, z * 1.009, u === 0 || u === 1 ? .28 : 1];
  }, false);
  if (b.detail) {
    b.line(0x43372c, .006, Array.from({ length: n + 1 }, (_, i) => crown(i * turn / n, 0)));
    for (const s of [-1, 1]) {
      b.line(0x312824, .007, [[.097 * s, -.025, -.016], [.062 * s, -.085, -.046], [0, -.111, -.054]]);
      b.oval(0xb4a992, [.106 * s, -.012, -.017], .007, .011, .011);
    }
  }
}

function strawHat(b: Pattern) {
  const n = b.n(32, 20, 10);
  b.grid(0xcba570, n, 3, (u, v) => {
    const a = u * turn;
    return [(.077 + .095 * v) * sin(a), .068 + .014 * v * (sin(3 * a) - 1),
      .012 - (.092 + .097 * v) * cos(a), .8 + .28 * v];
  });
  b.loft(0xd3b17e, [[.06, .109, .127], [.128, .1, .114], [.149, .085, .091],
    [.151, .067, .075], [.14, .045, .055, 0, 0, .81], [.137, .001, .001]], n);
  b.loft('trim', [[.069, .11, .128], [.092, .107, .124]], n);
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
