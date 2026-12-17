import type { Outfit } from './figures-clothes';
import { Pattern, type Point, type sides } from './figures-mesh';

const { abs, cos, max, PI, sin } = Math;

// Heel and toe pivots match the rolling foot in figures-gait. The ends of
// the sole turn up outside those points, not through the pavement.
const last = [
  // Z, half breadth, crown, medial offset (mm)
  [-192, 6, -52, 14], [-187, 27, -43, 13], [-172, 44, -32, 10],
  [-149, 53, -27, 7], [-119, 55, -24, 3], [-101, 54, -19, 1],
  [-86, 52, -12, 0], [-72, 50, -2, -1], [-59, 48, 11, -2],
  [-46, 46, 23, -2], [-33, 45, 35, -2], [-12, 44, 32, -1],
  [18, 44, 26, 0], [43, 43, 29, 0], [56, 39, 25, 0],
  [64, 32, 16, 0], [72, 18, -12, 0], [75, 5, -57, 0],
];

export function shoe(b: Pattern, { s, knee, ankle }: typeof sides[number], style: Outfit) {
  const oxford = style === 'blazer', loafer = style === 'linen', trainer = !oxford && !loafer;
  b.bind(ankle, [knee, .001, .04]);
  b.loft(0x393738, [[-.009, .034, .038, .004], [.024, .034, .038, .004],
    [.048, .032, .036, .003], [.096, .035, .039, .002]], b.n(10, 8, 6));
  b.bind(ankle);
  const rows = (b.detail ? last : [0, 2, 4, 8, 10, 13, 15, 17].map(i => last[i]))
    .map(([z, width, top, inset], i, all) => {
      const spring = .64 * max(0, -172 - z) + .34 * max(0, z - 64);
      const waist = z <= -172 || z >= 64 ? 0 : Math.exp(-(((z + 27) / 35) ** 2));
      const base = -87 + spring + (trainer ? 2.5 : 11) * waist;
      const rim = b.detail ? (trainer ? -65 : -74) + spring + (trainer ? 1 : 6) * waist : base;
      const crown = !i || i === all.length - 1 ? rim : top - (trainer ? 0 : loafer ? 8 : 5);
      const w = width - (oxford ? 2.1 : 0) - (trainer ? 1 : 3) * waist;
      return { z, w, x: -s * inset, base, rim, crown };
    });
  const end = rows.length - 1, n = b.n(10, 6, 4);
  function upper(t: number, j: number, lift = 0): Point {
    const { x, w, z, rim, crown } = rows[j], a = PI * .5 * t;
    const span = max(0, cos(a)) ** (trainer ? .68 : .79);
    return [.001 * (x + (w + lift) * sin(a)), .001 * (rim + (crown - rim + lift) * span), .001 * z];
  }
  b.grid('leather', n, end, (u, _, j) => {
    const t = 2 * u - 1, light = .98 - .28 * t ** 4 - (j > 10 ? .14 : 0);
    return [...upper(t, j), light];
  }, false);
  const rubber = trainer ? (style === 'rucksack' ? 0xbfb6a6 : 0xded9ca) : 0x2d2724;
  b.grid(rubber, 1, end, (u, _, j) => {
    const { x, w, z, base } = rows[j];
    return [.001 * (x + w * (1 - 2 * u)), .001 * base, .001 * z, .44];
  }, false);
  if (!b.detail) return;
  // One continuous welt around both quarters, with a rolled rubber edge.
  b.grid(rubber, 2 * rows.length, 4, (u, _, j) => {
    const i = Math.round(u * 2 * rows.length), side = i <= end ? 1 : -1;
    const { x, w, z, base, rim } = rows[side > 0 ? i : 2 * end + 1 - i];
    const width = w + [0, 1.7, 1.7, 2, 0][j], y = [base, base + 2, rim - 4, rim - 1.6, rim][j];
    return [.001 * (x + width * side), .001 * y, .001 * z, [.43, .73, .96, .65, 1.06][j]];
  });
  const collar = trainer ? .032 : .024;
  b.loft('leather', [[-.027, .04, .052, .006], [.016, .039, .049, .006],
    [collar, .036, .044, .006], [collar, .033, .04, .006, 0, .73],
    [collar - .004, .031, .037, .006, 0, .51]], b.n(14, 10, 0));
  if (loafer) {
    const apron: Point[] = [[-.53, 8], [-.56, 6], [-.56, 4], [-.44, 3], [-.24, 2],
      [0, 2], [.24, 2], [.44, 3], [.56, 4], [.56, 6], [.53, 8]].map(([t, j]) => upper(t, j, 1));
    b.line('leather', .0018, apron);
    b.grid('leather', n, 2, (u, v, j) =>
      [...upper(1.65 * (u - .5), 7 + j, 2.1), v === .5 ? .97 : .58], false);
  } else {
    for (let j = 6; j <= 9; j++) {
      const skew = j % 2 ? .0028 : -.0028;
      const lace = Array.from({ length: 5 }, (_, i): Point => {
        const [x, y, z] = upper((i - 2) / 6, j, 2.6), tilt = skew * (i - 2) / 2;
        return [x, y + .79 * tilt, z + tilt];
      });
      b.line(trainer ? 0xe4dfd4 : 0x281e18, trainer ? .0019 : .0014, lace);
    }
  }
  if (b.detail !== 2) return;
  if (!loafer) b.grid('leather', n, 2, (u, v, j) => {
    const edge = oxford ? 4 : 3, t = 2 * u - 1;
    const p = upper(t, edge, 1.25), q = upper(t, edge + 1, 1.25);
    const f = .08 + .31 * v + (oxford ? 0 : .53 * t * t);
    return [p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1]),
      p[2] + f * (q[2] - p[2]), j === 1 ? 1.15 : .57];
  }, false);
  if (!loafer) for (const side of [-1, 1]) b.grid('leather', 3, 7, (u, _, j) => {
    const cut = j < 5 ? .29 + .025 * abs(j - 2) : .31 + (j - 4) * .154;
    const p = upper(side * (cut + (.96 - cut) * u), j + 5, 1.9);
    return [...p, !u || j === 7 ? .53 : u < .5 ? 1.06 : .77];
  }, false);
}
