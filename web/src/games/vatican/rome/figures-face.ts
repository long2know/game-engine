import { MathUtils } from 'three';
import { eyes, head, Pattern, type Point, turn } from './figures-mesh';
import type { Cut } from './figures-portrait';

const { sin, cos, PI, abs, exp } = Math;
const { lerp, smoothstep } = MathUtils;

// Millimetres from the head joint: height, half width, projection of the
// face, back of skull, and nasal ridge. Spend the samples on the front.
const skull = [
  [-112, 9, 77, -59], [-108, 27, 87, -29], [-101, 39, 91, 1], [-92, 48, 92, 26],
  [-82, 55, 90, 42], [-75, 59, 89, 49], [-68, 62, 90, 57], [-59, 64, 91, 66],
  [-49, 66.7, 92.1, 73.4], [-42, 68.5, 92.7, 78.9, 1], [-38, 69.5, 92.9, 81.9, 7], [-35, 70.2, 93, 84.1, 15],
  [-32, 71, 93, 86.3, 19], [-28, 72, 92.8, 89, 19], [-21, 73.4, 92.2, 93.6, 16],
  [-14, 74.4, 91.3, 97, 13], [-7, 74.9, 90.4, 99, 11], [0, 75, 90, 100, 8],
  [7, 75, 91, 101, 6], [14, 75, 93, 102, 4], [21, 76, 94, 103, 1],
  [31, 77, 94, 102], [48, 77, 92, 99], [66, 71, 85, 91], [87, 54, 66, 72],
  [104, 21, 26, 34],
];
const angles = [
  [0, PI / 4, PI / 2, 3 * PI / 4, PI],
  [0, .104, .209, .323, .442, .592, .799, 1.12, 1.56, 2.31, PI],
  [0, .064, .127, .195, .269, .345, .425, .513, .605, .721, .877, 1.075, 1.34, 1.69, 2.16, 2.65, PI],
];
const bell = (x: number, y: number) => exp(-x * x - y * y);

function sculpt(b: Pattern, cut: Cut, soft: boolean) {
  const jaw = soft ? .89 : cut === 'beard' ? 1.07 : cut === 'curls' ? .96 : 1;
  const nose = cut === 'waves' ? 1.08 : soft ? .89 : 1;
  const arc = angles[b.detail], n = arc.length - 1;
  const rows = b.detail === 2 ? skull : (b.detail
    ? [0, 2, 4, 5, 7, 8, 9, 10, 12, 14, 16, 17, 18, 20, 22, 23, 24, 25]
    : [0, 5, 15, 21, 24, 25]).map(i => skull[i]);
  const widths: number[] = [], depths = rows.map(() => [] as number[]);
  b.grid('skin', 2 * n, rows.length - 1, (u, _, j) => {
    const [y, width, front, back, bridge = 0] = rows[j];
    const i = Math.round(u * 2 * n), a = i <= n ? arc[i] : -arc[2 * n - i], c = cos(a);
    const temple = soft ? .084 * smoothstep(y, 48, 86) : 0;
    const w = widths[j] = width * (1 - temple + (jaw - 1) * smoothstep(-y, 5, 89));
    const x = w * sin(a), side = abs(x);
    let z = (back - front - (back + front) * Math.sign(c) * abs(c) ** .73) * .5;
    let shade = (.91 + .09 * c) * (.67 + .33 * smoothstep(y, -111, -85));
    let flush = 0;
    if (c > 0 && b.detail) {
      const cheek = bell((side - 40) / 20, (y + 21) / 19);
      const socket = bell((side - 31) / 18, (y - 1) / 10);
      const brow = bell((side - 28) / 21, (y - 16) / 7);
      const ala = bell((side - 11) / 5.8, (y + 34) / 5);
      const ridge = bell(x / (8.3 + 2.8 * bell(0, (y + 30) / 6)), 0);
      const hollow = bell((side - 48) / 16, (y + 55) / 23);
      const crease = bell((side - 15 + .48 * (y + 38)) / 4, (y + 54) / 15);
      z += 3.1 * socket + 2.8 * hollow - 3.2 * brow - (soft ? 4.8 : 3.9) * cheek;
      z -= nose * (bridge * ridge + 7.8 * ala) - 1.8 * bell(x / 4.4, (y + 49) / 6);
      z += 1.1 * crease - 5.7 * bell(x / 25, (y + 56) / 16) - 1.4 * bell(x / 17, (y + 91) / 12);
      shade *= 1 - .26 * socket - .09 * hollow - .25 * bell(x / 16, (y + 40) / 4)
        - .12 * bell(x / 19, (y + 74) / 5) - .1 * smoothstep(y, 27, 65) - .086 * crease;
      if (!soft) shade *= 1 - .105 * smoothstep(-y, 36, 63) * smoothstep(side, 12, 37);
      flush = .19 * cheek + .16 * ala + .12 * ridge * bell(0, (y + 31) / 8) + .07 * socket;
    }
    if (i <= n) depths[j].push(z);
    return [x * .001, y * .001, z * .001,
      [shade * (1 + .22 * flush), shade * (1 - flush), shade * (1 - .85 * flush)]];
  });

  // Fit the lids, lip contours and beard to the sampled surface, including
  // the coarser Low profile. A fixed Z would bury them in some faces.
  return (x: number, y: number, angle?: number) => {
    let j = 1;
    while (j < rows.length - 1 && rows[j][0] < y) j++;
    const v = (y - rows[j - 1][0]) / (rows[j][0] - rows[j - 1][0]);
    const w = lerp(widths[j - 1], widths[j], v), t = Math.min(abs(x) / w, 1);
    let i = 1, u: number;
    if (angle === undefined) {
      while (i < n && sin(arc[i]) < t) i++;
      u = (t - sin(arc[i - 1])) / (sin(arc[i]) - sin(arc[i - 1]));
    } else {
      while (i < n && arc[i] < angle) i++;
      u = (angle - arc[i - 1]) / (arc[i] - arc[i - 1]);
      x = w * lerp(sin(arc[i - 1]), sin(arc[i]), u);
    }
    const z = lerp(lerp(depths[j - 1][i - 1], depths[j - 1][i], u),
      lerp(depths[j][i - 1], depths[j][i], u), v);
    return { x, z };
  };
}

type Surface = ReturnType<typeof sculpt>;

function eye(b: Pattern, at: Surface, s: number, soft: boolean) {
  const cols = b.n(12, 8, 0), centre = s * (soft ? 30.6 : 31.8);
  const edge = (u: number, v: number) => {
    const arch = Math.max(.025, sin(PI * u) ** .76), x = centre + s * 14.3 * (2 * u - 1);
    const y = -1 + (soft ? 2.2 : 1.45) * u + arch * (v * (8.8 - 1.35 * u) - 3.65);
    const z = at(x, y).z - 1.12 - arch * (.79 + 1.83 * sin(PI * v));
    return { x, y, z, arch };
  };
  b.bind(eyes);
  b.grid('iris', cols, 2, (u, v) => {
    const { x, y, z } = edge(u, v);
    return [x * .001, y * .001 + head.at.y - eyes.at.y, z * .001, 1, [(x - centre) * .001, y * .001]];
  }, false);
  for (const lid of [-1, 1]) {
    const upper = lid > 0;
    b.bind(head, [eyes, .012 * lid, .005 * lid]);
    const tones = upper ? [.12, .57, .91, .52, .89] : [.44, .97, .8];
    b.grid('skin', cols, tones.length - 1, (u, v, j) => {
      const { x, y, arch } = edge(u, Number(upper));
      const h = y + lid * (upper ? [0, .13, .41, .7, 1][j] : v * .78) * (4.6 + 4.3 * arch);
      const d = at(x, h).z - (1.48 + .79 * arch) * (1 - v) - (upper ? 1.3 : .54) * arch * sin(PI * v);
      const light = tones[j] * (.79 + .19 * arch);
      return [x * .001, h * .001, d * .001, [light, .91 * light, .92 * light]];
    }, false);
  }
  b.bind(head);
  b.grid('hair', b.n(10, 6, 0), 2, (u, v) => {
    const x = s * (12 + 42 * u), arch = sin(PI * u);
    const y = 14.6 + (soft ? 7.7 : 4.6) * arch - 3.8 * u + s * 1.27 * arch
      + (v - .5) * (soft ? 5.3 : 7.4) * (1 - .95 * u ** 3) * (.31 + .73 * arch ** .46);
    return [x * .001, y * .001, (at(x, y).z - .72 - .76 * sin(PI * v)) * .001,
      .49 + .41 * v, [.007 * (v - u), .042 * u]];
  }, false);
}

function mouth(b: Pattern, at: Surface, soft: boolean, beard: boolean) {
  const lip = (t: number) => -61.4 + (soft ? 3.1 : 2.2) * t * t + .81 * t - .68 * cos(2.4 * PI * t);
  const width = soft ? 23.2 : 25;
  const contour = [-1, -.6, -.13, 0, .13, .57, 1];
  const rose: Point[] = [[.88, .69, .66], [.96, .64, .69], [.74, .43, .48], [.24, .11, .12],
    [.48, .24, .29], [.73, .43, .46], [.88, .61, .61]];
  b.grid('skin', b.n(16, 10, 0), contour.length - 1, (u, _, j) => {
    const t = 2 * u - 1, x = t * width, r = Math.max(.035, 1 - t * t), h = contour[j];
    const cupid = 4.1 + 2.7 * bell((abs(x) - 6) / 4.3, 0);
    const y = lip(t) + h * r * (h < 0 ? 6.1 : cupid);
    const z = at(x, y).z - .65 - r * [0, 3.1, 2.2, 1.9, 2.4, 3.7, 0][j];
    return [x * .001, y * .001, z * .001, rose[j]];
  }, false);
  for (const s of [-1, 1]) {
    b.grid('skin', b.n(8, 6, 0), 1, (u, v) => {
      const x = s * (8.2 + 3.35 * v * sin(turn * u));
      const y = -36.9 + 1.22 * v * cos(turn * u) + .13 * (abs(x) - 8.2);
      return [x * .001, y * .001, (at(x, y).z - .79) * .001, [.21, .11, .11]];
    });
    if (beard) b.grid('hair', 9, 3, (u, v) => {
      const x = s * (.7 + 26 * u), y = -54.2 - 8.5 * u ** 3 + 9 * v * sin(PI * (.08 + .89 * u)) ** .5;
      return [x * .001, y * .001, (at(x, y).z - 3.6 - 1.6 * sin(PI * v)) * .001,
        .58 + .38 * v, [.018 * (u + v), .017 * u]];
    }, false);
  }
  if (beard) b.grid('hair', b.n(28, 16, 0), b.n(8, 5, 0), (u, v) => {
    const t = 2 * u - 1, side = abs(t);
    const edge = -77 + 52 * smoothstep(side, .18, .65) + 28 * smoothstep(side, .65, .81)
      - 39 * smoothstep(side, .81, 1);
    const y = lerp(-111, edge, Math.max(0, (v - .125) / .875));
    const a = side * (1.88 + .91 * (1 - v)), { x, z } = at(0, y, a);
    const tuft = .7 * sin(37 * t + v) + .33 * cos(19 * t - 3 * v);
    const length = 2.3 + (1 - v) * 6.4 + tuft;
    if (v === 0) return [.01 * t, -.103, -.041 + .011 * t * t, .4, [.113 * t, -.136]];
    return [Math.sign(t) * (x + sin(a) * length) * .001, (y - (1 - v) * (9 + 2 * tuft)) * .001,
      (z - cos(a) * length) * .001, .59 + .31 * v + .17 * tuft, [.113 * t, .001 * y]];
  }, false);
}

function spectacles(b: Pattern, s: number, sun: boolean) {
  const frame = (u: number, v: number): Point => {
    const x = s * (.034 + .028 * v * sin(turn * u));
    return [x, .002 + .019 * v * cos(turn * u) + .047 * s * x, -.106 + 6.9 * x * x];
  };
  const n = b.n(18, 12, 0);
  if (sun) b.grid(0x373431, n, 3, (u, v) => {
    const [x, y, z] = frame(u, v);
    return [x, y, z - .002 * (1 - v), [.86 + 19 * y, .83 + 32 * y, .78 + 42 * y]];
  });
  b.line(0x362820, sun ? .0022 : .00145, Array.from({ length: n + 1 }, (_, i) => frame(i / n, 1)));
  b.line(0x362820, .0018, [[.062 * s, .006, -.079], [.071 * s, .007, -.069],
    [.078 * s, .011, -.029], [.08 * s, .009, .008]]);
}

export function face(b: Pattern, cut: Cut) {
  const beard = cut === 'beard', glasses = cut === 'bob' || cut === 'straw';
  const soft = glasses || cut === 'bun', at = sculpt(b, cut, soft);
  if (!b.detail) {
    b.loft('skin', [[-.039, .013, .013, -.099, 0, .72], [.008, .003, .005, -.088]], 5);
    for (const s of [-1, 1]) b.grid(0x49362c, 6, 1, (u, v) => {
      const sun = cut === 'straw', x = s * (.032 + (sun ? .029 : .015) * v * sin(turn * u));
      return [x, .004 + (sun ? .019 : .005) * v * cos(turn * u), -.105 + 6 * x * x];
    });
    if (beard) b.loft('hair', [[-.116, .025, .034, -.045], [-.073, .072, .086, -.009]], 8);
    return;
  }
  mouth(b, at, soft, beard);
  for (const s of [-1, 1]) {
    if (cut !== 'straw') eye(b, at, s, soft);
    b.grid('skin', b.n(12, 8, 0), 4, (u, _, j) => {
      const r = [.03, .46, .72, .91, 1][j], y = .027 * r * cos(turn * u);
      const z = .013 * r * sin(turn * u) + .2 * y;
      const light = [.49, .76, .59, .92, .82][j];
      const x = [.075, .081, .081, .085, .071][j] - .009 * (y / .027) ** 2;
      return [s * x, y - .011, z, [light, .75 * light, .76 * light]];
    });
    if (cut === 'bun' || cut === 'bob') b.oval(0xebbd78, [s * .082, -.034, -.004], .0034, .006, .0034, 6);
    if (glasses) spectacles(b, s, cut === 'straw');
  }
  if (glasses) b.line(0x403128, .0015, [[-.007, .006, -.105], [0, .009, -.107], [.007, .006, -.105]]);
}
