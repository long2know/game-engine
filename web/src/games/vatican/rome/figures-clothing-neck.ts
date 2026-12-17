import type { Outfit } from './figures-clothes';
import { chest, head, Pattern, type Point, turn } from './figures-mesh';

const { abs, cos, exp, max, min, PI, sin } = Math;
const bell = (d: number) => exp(-d * d);

export function neck(b: Pattern) {
  // The jaw turns above the collar. Keep the nape tucked inside even the
  // narrow head forms, with the base of the throat riding on the chest.
  b.bind(chest, (_, __, z) =>
    [head, .521 - chest.at.y, .574 + .195 * (z + .063 + Math.hypot(z + .063, .004)) - chest.at.y]);
  const profile = [
    // Height, breadth, depth and lean in mm from the pelvis.
    [477, 88, 67, -4], [503, 78, 66, -6], [517, 69, 63, -7], [529, 62, 60, -8],
    [541, 56, 57, -9], [553, 52, 55, -11], [564, 50, 54, -13], [577, 49, 53, -16],
    [590, 48, 50, -19], [604, 49, 50, -22], [622, 50, 51, -25],
    [642, 50, 51, -29], [661, 48, 49, -34], [683, 43, 45, -37],
  ];
  // Round the transition into the jaw without moving its fit stations.
  const rows = b.detail === 2 ? profile.flatMap((p, i) => {
    if (!i || i === profile.length - 1) return [p];
    const prev = profile[max(0, i - 2)], a = profile[i - 1], next = profile[i + 1];
    return [p.map((v, k) => (9 * (a[k] + v) - prev[k] - next[k]) / 16), p];
  }) : b.detail ? profile : [0, 3, 6, 9, 12].map(i => profile[i]);
  b.grid('skin', b.n(40, 24, 8), rows.length - 1, (u, _, j) => {
    const [y, w, d, z] = rows[j], a = turn * (u - .5), c = cos(a), s = sin(a);
    const t = min(1, max(0, (y - 519) / 115)), front = max(0, c);
    const muscle = bell((c - .96 + .94 * t) / (.17 + .11 * t)) * bell((y - 578) / 55);
    const hollow = bell(s / .29) * bell((y - 522) / 21) * front;
    const throat = bell(s / .25) * bell((y - 562) / 15) * front;
    const nape = bell((c + .59) / .33) * bell((y - 561) / 42);
    const roll = 2.45 * muscle + 1.5 * throat - 2.2 * hollow + 1.65 * nape;
    const jaw = bell((y - 603 + 12 * c) / 36) * (.42 + .58 * front);
    const shade = .918 - .5 * jaw + .071 * muscle - .12 * hollow - .11 * bell((y - 530 + 15 * c) / 18);
    return [.001 * (w + roll) * s, .001 * y - chest.at.y, .001 * (z - (d + roll) * c),
      [shade * 1.03, shade * (1 - .09 * jaw), shade * (1 - .105 * jaw)], [.328 * (u - .5), .001 * (y - 580)]];
  }, 'seam');
}

type Surface = (angle: number, row: number, lift: number) => [...Point, number];

export function collar(b: Pattern, style: Outfit, last: number, at: Surface) {
  if (style === 'breton') {
    b.grid('coat', b.n(28, 16, 8), 3, (u, _, j) => {
      const a = turn * u, [x, y, z] = at(a, last, .001);
      const t = [0, .43, .84, 1][j];
      return [x + t * (.057 * sin(a) - x), y + [0, .005, .006, .003][j],
        z + t * (-.011 - .058 * cos(a) - z), [.65, 1.14, .95, .58][j]];
    });
    return;
  }
  // A single turned collar: rise from the stand, round the fold and lay
  // the leaves back on the actual shirt. More samples near the open ends.
  const blazer = style === 'blazer';
  b.grid(blazer ? 'shirt' : 'coat', b.n(40, 26, 12), 9, (u, _, j) => {
    const arc = .5 - .5 * cos(PI * u), end = min(arc, 1 - arc);
    const turnOut = [0, 0, 0, 0, .18, .44, .73, .94, 1, 1.027][j];
    const gap = (blazer ? .14 : .182) * min(1, .49 + .17 * j) + (.092 + .029 * sin(turn * u)) * turnOut;
    const a = gap + arc * (turn - 2 * gap), c = cos(a), s = sin(a);
    const front = max(0, c), tip = bell(end * 21);
    const rise = .545 - .029 * front ** 2 + .003 * sin(2 * a) - .0015 * abs(s);
    const stand = min(j, 3), r = [.059, .06, .064, .069][stand];
    const x = r * s, y = rise + [-.016, -.001, .003, .001][stand], z = -.01 - (r + .003) * c;
    const shade = [.55, .76, 1.08, 1.12, 1.04, .98, .99, 1.06, .86, .51][j];
    if (j <= 3) return [x, y, z, shade];
    const row = last - .92 - .49 * front - (blazer ? 1.67 : 2.09) * tip;
    const lo = Math.floor(row), lift = j === 9 ? .0009 : .0024;
    const p = at(a, lo, lift), q = at(a, lo + 1, lift);
    const edge = (k: number) => p[k] + (q[k] - p[k]) * (row - lo);
    const roll = (.003 + .003 * tip) * sin(PI * turnOut);
    return [x + (edge(0) - x) * turnOut + roll * s, y + (edge(1) - y) * turnOut + .72 * roll,
      z + (edge(2) - z) * turnOut - roll * c, shade * (1 - .13 * tip * (1 - turnOut))];
  }, false);
}
