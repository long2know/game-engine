import { face } from './figures-face';
import { head, Pattern, type Point, turn } from './figures-mesh';

export const cuts = ['waves', 'bob', 'beard', 'bun', 'straw', 'curls', 'helmet'] as const;
export type Cut = typeof cuts[number];
const { sin, cos, PI } = Math;

function coiffure(b: Pattern, cut: Cut) {
  const helmet = cut === 'helmet', long = cut === 'bob' || cut === 'straw', curls = cut === 'curls';
  const short = cut === 'beard', waves = cut === 'waves', tied = cut === 'bun';
  const n = b.n(32, 20, 10), m = b.n(9, 6, 4);
  const width = helmet ? .111 : curls ? .099 : long ? .093 : short || tied ? .085 : .089;
  const height = helmet ? .148 : curls ? .131 : short ? .113 : waves ? .124 : .117;
  function crown(angle: number, t: number, radius = 1): Point {
    const front = Math.max(0, cos(angle)), back = Math.max(0, -cos(angle));
    const fringe = (short ? .063 : .052) * Math.min(1, 1.55 * front)
      + .006 * sin(5 * angle) + (waves ? .012 * sin(angle) * front : curls ? .009 * cos(8 * angle) : 0);
    const temple = .012 * Math.exp(-((front - .22) ** 2) * 108);
    const edge = helmet ? -.081 + .135 * Math.min(1, 2.5 * front) :
      .005 - .071 * back ** .78 + fringe - temple;
    const p = Math.asin((edge - .012) / height) * (1 - t) + PI * .5 * t;
    const sweep = (waves ? .45 * front : tied ? .38 * sin(angle) : long ? .16 : 0) * sin(t * PI);
    const a = angle + sweep, c = cos(a), s = sin(a);
    const ridge = helmet ? 0 : sin(9 * angle + sin(5 * angle) + t * 3) + .43 * cos(14 * angle - t * 4);
    const r = cos(p) * radius * (1 + ridge * (curls ? .039 : .014));
    const length = (cut === 'bob' ? .096 + .028 * s : .144) + .008 * sin(8 * angle);
    const fall = t < 0 ? 1 - 2 * t : (1 - t) ** 3.5;
    const drop = long ? (edge + length) * Math.min(1, Math.max(0, (.67 - front) * 2.5)) * fall : 0;
    return [(width + .038 * drop) * r * s - (waves ? .009 * sin(t * PI) : 0),
      .012 + height * sin(p) * Math.max(.99, radius) - drop + .002 * r * ridge,
      .006 - (helmet ? .139 : curls ? .124 : .115 + .078 * drop) * Math.sign(c) * Math.abs(c) ** .84 * r];
  }
  b.grid(helmet ? 0xe4d9bb : 'hair', n, m, (u, _, j) => {
    const a = (u - .5) * turn, t = Math.max(0, (j - 1) / (m - 1));
    const shade = !j ? .38 : helmet ? 1 : .74 + .32 * t + .16 * cos(11 * a + t * 3) + .11 * sin(6 * a - t);
    return [...crown(a, t, j ? 1 : .68), shade, [.099 * a, .18 * t]];
  }, 'seam');
  if (helmet) {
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
    return;
  }
  if (tied) {
    b.grid('hair', b.n(18, 10, 6), b.n(8, 5, 3), (u, v) => {
      const a = u * turn + 2.1 * v, f = cos(6 * a - 7 * v), r = sin(PI * v) * (1 + .119 * f);
      return [.055 * r * sin(a), .087 - .056 * cos(PI * v), .104 - .055 * r * cos(a),
        .78 + .25 * f + .17 * v, [.33 * u, .159 * v]];
    }, 'seam');
    if (b.detail) b.line('trim', .005, [[-.049, .099, .086], [0, .126, .079], [.049, .099, .086]]);
  } else if (cut === 'straw') {
    b.grid(0xcba570, n, 3, (u, v) => {
      const a = u * turn;
      return [(.077 + .095 * v) * sin(a), .068 + .014 * v * (sin(3 * a) - 1),
        .012 - (.092 + .097 * v) * cos(a), .8 + .28 * v];
    });
    b.loft(0xd3b17e, [[.06, .109, .127], [.128, .1, .114], [.149, .085, .091],
      [.151, .067, .075], [.14, .045, .055, 0, 0, .81], [.137, .001, .001]], n);
    b.loft('trim', [[.069, .11, .128], [.092, .107, .124]], n);
  }
  if (!b.detail) return;

  // Tapered locks follow the parting from root to tip. Their UVs follow
  // the same path, so even short curls carry a continuous strand texture.
  function lock(i: number, angle: number, base: number, span: number, breadth: number) {
    b.grid('hair', b.n(3, 2, 0), b.n(6, 4, 0), (u, v) => {
      const f = sin(PI * v), bulge = sin(PI * u), across = breadth * (u - .5) * (.22 + .78 * f ** .5);
      const drift = curls ? .14 * sin(5.3 * v + i) : waves ? .45 * v : tied ? .39 * sin(angle) * v : .09 * sin(4 * v + i);
      const a = angle + drift + across, t = base + span * v;
      const volume = curls ? .129 : short || tied ? .043 : .074;
      const radius = .973 + bulge * (.053 + volume * f);
      return [...crown(a, t, radius), .63 + .45 * bulge + .12 * f + .12 * sin(5 * i),
        [.095 * (angle + across), .18 * t]];
    }, false);
  }
  const count = short ? 5 : curls ? b.n(15, 9, 0) : long ? b.n(13, 8, 0) : b.n(10, 7, 0);
  for (let i = 0; i < count; i++) {
    const f = (i + .5) / count - .5;
    const a = f * (short ? 1.82 : waves ? 3.28 : turn) + .068 * sin(3.4 * i);
    const tip = (short || tied ? -.02 : -.069) * (.62 + .43 * cos(2.3 * i));
    lock(i, a, tip, (short ? .41 : curls ? .59 : .82) + .098 * sin(3.7 * i),
      (curls || long ? .55 : .42) + .11 * cos(i * 1.63));
  }
  if (curls && b.detail === 2) for (let i = 0; i < 7; i++) lock(i, i * turn / 7, .4, .56, 1.13);
  if (long) for (const s of [-1, 1]) {
    const ends = cut === 'bob' ? -.091 - .028 * s : -.143;
    b.grid('hair', b.n(4, 2, 0), b.n(7, 4, 0), (u, v) => {
      const w = (u - .5) * (.007 + .037 * sin(PI * v)), puff = .004 * sin(PI * u);
      const sweep = .011 * sin(5 * v + s) - .013 * v ** 3;
      return [s * (.072 + sweep + .71 * w + puff), ends + (.084 - ends) * v + .36 * w,
        -.046 - .034 * v + .022 * v ** 4 + w - puff, .61 + .19 * v + .33 * sin(PI * u), [w, .226 * v]];
    }, false);
  }
}

export function portrait(cut: Cut, detail: number) {
  const b = new Pattern(detail);
  b.bind(head);
  face(b, cut);
  coiffure(b, cut);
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
