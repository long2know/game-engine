import { eyes, head, Pattern, type Point, type Ring, turn } from './figures-mesh';

export const cuts = ['waves', 'bob', 'beard', 'bun', 'straw', 'curls', 'helmet'] as const;
type Cut = typeof cuts[number];
const { sin, cos, PI } = Math;

// The depth of the muzzle, chin, brow and temples changes independently.
// Re-use the cheek profile for the beard.
const profile: Ring[] = [
  [-.113, .017, .026, -.049, 0, .58], [-.103, .037, .055, -.036, 0, .86],
  [-.084, .053, .073, -.017, 0, .95], [-.07, .061, .081, -.012],
  [-.052, .067, .089, -.005, 0, .94], [-.029, .073, .093, -.001],
  [-.012, .076, .093, .001], [.003, .076, .089, .001, 0, .83], [.017, .077, .096, .003, 0, .93],
  [.041, .078, .098, .005], [.066, .072, .088, .006], [.096, .052, .066, .008],
  [.111, .022, .034, .009], [.114, .001, .001, .009],
];

function face(b: Pattern, cut: Cut) {
  const beard = cut === 'beard', glasses = cut === 'bob' || cut === 'straw';
  const jaw = glasses || cut === 'bun' ? .88 : beard ? 1.07 : 1;
  const rows = b.detail ? profile : [profile[0], profile[3], profile[6], profile[9], profile[11], profile[13]];
  b.grid('skin', b.n(24, 16, 8), rows.length - 1, (u, _, j) => {
    const [y, w, d, z = 0, , light = 1] = rows[j], s = sin(turn * u), c = cos(turn * u);
    const taper = 1 + (jaw - 1) * Math.min(1, Math.max(0, -y * 13));
    return [s * w * taper, y, z - d * Math.sign(c) * Math.abs(c) ** .73, light * (.94 + .06 * c)];
  });
  if (!b.detail) {
    b.loft('skin', [[-.039, .013, .013, -.099, 0, .72], [.008, .003, .005, -.088]], 5);
    for (const s of [-1, 1]) b.grid(0x432f29, 6, 1, (u, v) => {
      const x = s * (.033 + (glasses ? .029 : .015) * v * sin(turn * u));
      return [x, .004 + (glasses ? .02 : .005) * v * cos(turn * u), -.107 + 5 * x * x];
    });
    if (beard) b.loft('hair', [[-.116, .025, .034, -.045], [-.073, .072, .086, -.009]], 8);
    return;
  }
  b.loft('skin', [[-.042, .007, .006, -.092, 0, .51], [-.037, .015, .012, -.096, 0, .71],
    [-.032, .016, .014, -.098, 0, .95], [-.027, .011, .015, -.098],
    [-.019, .009, .011, -.097], [.004, .008, .009, -.09], [.018, .01, .007, -.085]], 10);
  if (beard) {
    b.grid('hair', 18, 6, (u, v) => {
      const a = u * turn, s = sin(a), c = cos(a);
      const [y, w, d, z = 0] = profile[Math.round(5 * v)];
      return [(w + .008) * s, y - .012 + v ** 3 * (.013 - .052 * Math.max(0, c) ** 8),
        z - (d + .006) * Math.sign(c) * Math.abs(c) ** .74, .83 + .24 * cos(39 * a + v)];
    });
  }
  b.grid('skin', 10, 3, (u, v) => {
    const x = 2 * u - 1, arch = 1 - x * x;
    return [x * .024, -.064 + .003 * x * x + (v - .5) * .011 * arch,
      -.093 + .002 * x * x - .004 * sin(PI * v) * arch, v > .5 ? .57 : .86];
  }, false);
  b.line(0x744238, .0008, [[-.021, -.061, -.092], [0, -.063, -.097], [.021, -.061, -.092]]);
  for (const s of [-1, 1]) {
    b.oval('skin', [s * .075, -.014, .002], .011, .024, .016);
    if (cut === 'bun' || cut === 'bob') b.oval(0xebbd78, [s * .082, -.034, -.004], .004, .008, .004);
    if (beard) b.line('hair', .005, [[0, -.048, -.095], [s * .015, -.05, -.096], [s * .027, -.062, -.09]]);
    if (glasses) {
      b.grid(0x2e3032, 14, 2, (u, v) => {
        const x = s * (.035 + .029 * v * sin(turn * u));
        return [x, .001 + .02 * v * cos(turn * u), -.112 + 4.8 * x * x, .91 + .77 * v * cos(turn * u)];
      });
      b.line(0x332721, .0026, [[.061 * s, .009, -.092], [.077 * s, .009, -.047], [.081 * s, .005, .006]]);
      continue;
    }
    // Almond lids and irises lie against the curve of the eye socket.
    b.bind(eyes);
    b.grid(0xddd2bd, 8, 2, (u, v) => {
      const x = s * (.0175 + .027 * u);
      return [x, -.001 + .002 * u + (v - .43) * sin(PI * u) * .0086, -.092 + 5.3 * x * x];
    }, false);
    b.oval(0x382b24, [.031 * s, .0004, -.087], .0042, .0044, .0027);
    if (b.detail === 2) {
      b.line(0x523a2e, .0011, [[.018 * s, 0, -.091], [.03 * s, .004, -.089], [.045 * s, .001, -.083]]);
      b.oval(0xd6c3a3, [.032 * s, .002, -.0895], .00095, .00095, .0008, 5);
    }
    b.bind(head);
    b.grid('hair', 6, 1, (u, v) => {
      const x = s * (.013 + .039 * u);
      return [x, .017 + .006 * sin(PI * u) + .005 * v * (1 - u * u),
        -.099 + 5.8 * x * x, .68];
    }, false);
  }
  if (glasses) b.line(0x403128, .0026, [[-.012, .004, -.11], [0, .008, -.109], [.012, .004, -.11]]);
}

function coiffure(b: Pattern, cut: Cut) {
  const helmet = cut === 'helmet', long = cut === 'bob' || cut === 'straw', curls = cut === 'curls';
  const n = b.n(40, 24, 10), m = b.n(10, 6, 4);
  function crown(angle: number, t: number, radius = 1): Point {
    const c = cos(angle), s = sin(angle), front = Math.max(0, c);
    const fringe = (cut === 'beard' ? .087 : .068) * front ** .62 + .015 * s * front + .01 * sin(4 * angle) * front;
    const edge = helmet ? -.066 + .111 * Math.min(1, 2.5 * front) :
      -.018 + .091 * Math.min(0, c) + fringe + .004 * sin(8 * angle) + (curls ? .009 * sin(9 * angle) : 0);
    const p = edge * 6.2 * (1 - t) + PI * .5 * t;
    const lock = helmet ? 0 : sin(11 * angle + 4 * t) + .44 * cos(19 * angle - 7 * t);
    const r = radius * cos(p) * (1 + lock * (curls ? .052 : .024));
    const drop = long ? .126 * (1 - Math.min(1, front * 1.46)) * (1 - t) ** 3 : 0;
    return [(helmet ? .111 : curls ? .11 : .096 + drop * .11) * r * s + (helmet ? 0 : .005 * sin(t * PI)),
      .009 + (helmet ? .148 : curls ? .151 : .132) * sin(p) - drop + .003 * r * lock,
      .007 - (helmet ? .139 : curls ? .138 : .123 + .12 * drop) * c * r];
  }
  b.grid(helmet ? 0xe4d9bb : 'hair', n, m, (u, _, j) => {
    const angle = u * turn, t = Math.max(0, (j - 1) / (m - 1));
    return [...crown(angle, t, j ? 1 : .63), !j ? .38 : helmet ? 1 :
      .92 + .36 * cos(16 * angle + t * 5) + .13 * sin(25 * angle - t * 7)];
  });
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
  } else if (cut === 'bun') {
    b.oval('hair', [0, .093, .104], .061, .059, .062, b.n(14, 10, 6));
    if (b.detail) b.line('trim', .008, [[-.049, .107, .091], [0, .129, .079], [.049, .107, .091]]);
  } else if (cut === 'straw') {
    b.grid(0xcba570, n, 3, (u, v) => {
      const a = u * turn;
      return [(.077 + .095 * v) * sin(a), .068 + .014 * v * (sin(3 * a) - 1),
        .012 - (.092 + .097 * v) * cos(a), .8 + .28 * v];
    });
    b.loft(0xd3b17e, [[.06, .109, .127], [.128, .1, .114], [.149, .085, .091], [.152, .001, .001]], n);
    b.loft('trim', [[.069, .11, .128], [.092, .107, .124]], n);
  } else if (b.detail && (cut === 'waves' || long || curls)) {
    for (let i = 0; i < 9; i++) b.grid('hair', 3, b.n(7, 4, 0), (u, v) => {
      const a = (i - 4) * .29 + (curls ? .21 * sin(6 * v + i) : .57 * v) + .31 * (u - .5);
      const t = (.59 + .08 * cos(i)) * v - .038 * (1 + sin(2.5 * i));
      const radius = .95 + .124 * sin(PI * (v + .08)) * sin(PI * u);
      return [...crown(a, t, radius), .76 + .49 * sin(u * PI)];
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
