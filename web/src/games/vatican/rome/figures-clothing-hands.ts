import { Vector3 } from 'three';
import { Pattern, type Point, sides, turn } from './figures-mesh';

const { abs, cos, exp, max, sin } = Math;
type Section = [x: number, y: number, z: number, radius: number];
const relief = (distance: number, width: number) => exp(-((distance / width) ** 2));
export const phoneAngle = -.72;
export const phoneCentre: Point = [-.0276, -.1279, -.0195];

// Cross sections normal to the phalanges, in mm. The transverse axis keeps
// the dorsal surface (and nail) on the outside all the way round a grip.
function digit(b: Pattern, rows: Section[], axis: Point, riding = false, leverSide = 0) {
  const last = rows.length - 1, up = new Vector3(...axis);
  const path = rows.map(([x, y, z]) => new Vector3(x, y, z));
  const frame = path.map((_, i) => {
    const along = new Vector3().subVectors(path[Math.min(i + 1, last)], path[max(i - 1, 0)]).normalize();
    const dorsal = new Vector3().crossVectors(along, up).normalize();
    return { dorsal, across: new Vector3().crossVectors(dorsal, along) };
  });
  function at(j: number, a: number, lift = 0): Point {
    const { across, dorsal } = frame[j], r = rows[j][3] + lift;
    const back = max(0, cos(a)), t = j / last;
    const joint = relief(t - .34, .093) + .7 * relief(t - .65, .078);
    const p = path[j].clone().addScaledVector(across, r * sin(a))
      .addScaledVector(dorsal, r * cos(a) + 1.12 * joint * back ** 2);
    if (leverSide) {
      // Envelope of both curved levers, in the unscaled finger frame. The
      // compressed finger must clear the lever through the squeeze as well.
      const x = leverSide * p.x, y = -4.2 - .061 * x;
      const open = -84.1 + .17 * x + .002 * x * x, closed = -79.5 + .47 * x + .0025 * x * x;
      const limit = dorsal.y * y + max(dorsal.z * open + 6.5, dorsal.z * closed + 6.5 + 2.55 * abs(dorsal.z));
      const pressure = max(0, limit - path[j].dot(dorsal) + rows[j][3]);
      p.addScaledVector(dorsal, pressure * (.74 - .26 * cos(a)));
    }
    // Flatten the pads against the rubber without relocating the grip or
    // the centre lines that follow the two brake levers.
    const d = Math.hypot(p.y, p.z);
    const scale = riding && d < 22.2 ? 22.2 / d : 1;
    return [.001 * p.x, .001 * p.y * scale, .001 * p.z * scale];
  }
  b.grid('skin', riding ? b.n(10, 8, 6) : b.n(10, 6, 5), last, (u, v, j) => {
    const a = turn * u, c = cos(a), pad = max(0, -c);
    const fold = relief(v - .34, .073) + relief(v - .65, .058);
    const shade = .76 + .21 * abs(c) + .045 * v - (.06 + .09 * pad) * fold;
    if (!riding) {
      const flex = fold * (.46 + .54 * pad), web = (1 - v) ** 4;
      const tone = shade - .14 * web - .14 * flex + .09 * max(0, c) ** 4 * relief(v - .52, .21);
      return [...at(j, a), [tone + .078 + .067 * pad, tone - .11 * fold, tone - .058 * pad - .084 * fold]];
    }
    return [...at(j, a), [shade + .035 + .05 * pad, shade - .1 * fold, shade - .06 * pad - .062 * fold]];
  });
  if (b.detail === 2 || riding) b.grid('skin', riding ? 4 : 2, 2, (u, v, j) => {
    if (!riding) {
      const a = (u - .5) * [1.06, 1.41, 1.18][j], crown = sin(Math.PI * u);
      const tone = [.87, 1.21, 1.35][j] + .16 * crown;
      return [...at(last - 3 + j, a, .42 + .24 * crown), [1.17 * tone, tone, 1.09 * tone]];
    }
    const a = (u - .5) * (j === 0 ? 1.06 : 1.47);
    const light = 1.04 + .12 * v - .11 * abs(u - .5);
    return [...at(last - 3 + j, a, .32), [1.09 * light, .97 * light, 1.04 * light]];
  }, false);
}

// Both grids meet on an elbow-bound section. Share the tangent, colour and
// grain as well as the positions so the wrist stays continuous on a twist.
export function wrist(u: number, y: number, distance = 0): [...Point, Point, [number, number]] {
  const x = (.023 + .075 * distance) * sin(turn * u), z = -(.03 + .075 * distance) * cos(turn * u);
  return [x, y, z, [1, .961, .956], [x + .53 * z, .017 + distance - .29 * z]];
}

export function hand(b: Pattern, { s, hand, fingers, elbow }: typeof sides[number], rolled: boolean) {
  b.bind(hand, [fingers, -.072, -.099], [elbow, -.041, .012]);
  if (!b.detail) {
    b.loft('skin', [[-.158, .004, .02, -.008, -.024 * s], [-.125, .01, .035, -.003, -.009 * s],
      [-.068, .018, .041], [rolled ? .017 : .047, .023, .03]], 5);
    b.loft('skin', [[-.096, .006, .008, -.05, -.024 * s], [-.037, .013, .015, -.022, -.01 * s]], 5);
    return;
  }
  const palm = [
    [-100, 3, 26, -3, -3], [-92, 10, 36, -2, -2], [-83, 15, 41, -1, -1],
    [-66, 17, 41, -1, 0], [-46, 18, 37, -1, 0], [-26, 19, 32, -1, 0],
    [-6, 21, 29, 0, 0], [12, 23, 30, 0, 0], [rolled ? 17 : 56, 28, 35, 0, 0],
  ];
  b.grid('skin', b.n(24, 12, 0), palm.length - 1, (u, v, j) => {
    const [y, w, d, z, x] = palm[j], side = s * sin(turn * u), front = cos(turn * u);
    if (rolled && y >= 12) return wrist(u, .001 * y, .001 * (y - 17));
    const pad = v === 1 ? 0 : max(0, -side) * relief(y + 47, 23);
    const thenar = pad * (8.2 * relief(front - .54, .39) + 3.1 * relief(front + .69, .33));
    const arch = v === 1 ? 0 : 4.2 * relief(y + 74, 29) * front ** 2;
    const knuckles = relief(y + 83, 12), back = max(0, side) * (1 - v ** 2);
    let tendons = 0;
    for (let i = 0; i < 4; i++) tendons += relief(z - d * front - (19 * i - 28.5) * (1 - .55 * v ** 2), 6.3);
    const crown = back * (2.4 + 3.3 * knuckles) * (tendons - .39);
    const web = (1 - v) ** 3;
    const bone = relief(y + 6, 14) * relief(front + .68, .31) * back;
    const shade = .94 - .12 * pad - .22 * web + .082 * crown + .1 * bone - (rolled ? 0 : .24 * relief(y - 44, 24));
    const width = w * Math.sign(side) * abs(side) ** (.74 + .26 * v);
    return [.001 * s * (x + width - thenar - arch + crown + 2.4 * bone),
      .001 * (y + web * (8 * front ** 2 - 5 * front - 4 * tendons)), .001 * (z - d * front),
      [shade * 1.055 + .045 * knuckles, shade - .095 * knuckles, shade - .071 * knuckles]];
  });
  // Stagger the knuckles and the two bends, not the contact targets at
  // the fingertips. The hand and finger matrices still close the grip.
  const lengths = [160, 166, 160, 142], roots = [87, 90, 86, 79];
  const profile = b.detail === 2 ? [
    [-.19, 1.04], [0, 1], [.22, .85], [.37, .93], [.45, .89], [.59, .75],
    [.68, .81], [.74, .8], [.81, .74], [.92, .72], [.979, .46], [1, .06],
  ] : [[-.17, 1.01], [0, 1], [.4, .93], [.81, .79], [.95, .7], [1, .08]];
  for (let i = 0; i < 4; i++) {
    const z = -27 + 18 * i, radius = [9.9, 10.2, 9.4, 8.2][i];
    digit(b, profile.map(([t, r]) => {
      const curl = (3 * i - 1) * t + (16 - 2 * i) * max(0, t - .39) / .61
        + [10.52, 9, 6.9, 3.9][i] * max(0, t - .72) / .28;
      const arc = sin(Math.PI * max(0, t)) * (i - 1.5);
      const spread = (i - 1.5) * (1 - t) * (1 + 3.1 * t) + 1.35 * arc;
      return [-s * (1 + curl + 3.4 * arc), -roots[i] - t * (lengths[i] - roots[i]), z + spread, r * radius];
    }), [0, 0, -s]);
  }
  b.bind(hand, [fingers, -.065, -.183]);
  digit(b, [[-8 * s, -31, -18, 12], [-15 * s, -45, -30, 14], [-21 * s, -59, -42, 11.6],
    [-24 * s, -71, -48, 10.1], [-25 * s, -81, -48, 10.5], [-25 * s, -90, -45, 9.1],
    [-24 * s, -95, -43, 6.3], [-24.5 * s, -98, -41, .7]], [-1, 0, 0]);
}

// Counter the hand's roll about X, not about the wrist. In this frame the
// finger pads rest on the rear plane and the thumb catches the near edge.
export function phone(detail: number) {
  const b = new Pattern(detail), right = sides[1];
  b.bind(right.hand);
  const [cx, cy, cz] = phoneCentre, c = cos(phoneAngle), s = sin(phoneAngle);
  const at = (x: number, y: number, z: number): Point => [cx + x, cy + c * y - s * z, cz + s * y + c * z];
  const shape = (x: number, w: number, h: number, i: number, inset: number): Point => {
    const corner = Math.floor(i / 4), angle = (corner + i % 4 / 3) * Math.PI / 2;
    return at(x, inset * ((corner === 0 || corner === 3 ? 1 : -1) * (w - .009)
      + .009 * cos(angle)), inset * ((corner < 2 ? 1 : -1) * (h - .009) + .009 * sin(angle)));
  };
  b.grid(0x39414a, 16, 5, (u, _, j) => {
    const p = shape([.005, .005, .004, -.004, -.005, -.005][j], .036, .074,
      Math.round(u * 16), [0, .96, 1, 1, .96, 0][j]);
    return [...p, [1, 1, 1.58, 1.29, .66, .58][j]];
  });
  b.grid(0x8eaebe, 16, 1, (u, v) => shape(-.0054, .033, .07, Math.round(16 * u), v));
  b.oval(0x111216, at(.006, .022, -.061), .0014, .008, .008);
  if (detail === 2) {
    b.oval(0x92928d, at(.007, .022, -.046), .001, .0033, .0033);
    for (let j = 0; j < 6; j++) {
      const z = -.047 + .014 * j;
      b.grid(j % 2 ? 0x46585f : 0xe3e5d4, 1, 1, (u, v) =>
        at(-.0057, -.025 + u * (j % 3 ? .05 : .034), z + v * .005), false);
    }
  }
  return b.geometry();
}

function ridingSleeve(b: Pattern, s: number) {
  const rows = [
    [-256, 21, .35], [-262, 35, .61], [-261, 42, .89], [-258, 43, 1.08],
    [-237, 46, .98], [-234, 47, 1.12], [-231, 44, .53], [-224, 46, .89],
    [-214, 48, 1], [-202, 49, 1.04], [-191, 45, .79], [-177, 48, .97],
    [-163, 49, 1], [-144, 51, .98], [-125, 53, .95], [-115, 54, .98],
    [-95, 53, .88], [-70, 57, 1], [-28, 59, .96], [45, 61, 1], [190, 65, 1],
  ];
  const at = (a: number, j: number, lift = 0): [...Point, number] => {
    const [y, w, shade] = rows[j], side = s * sin(a);
    const fold = j < 7 ? .55 * cos(a * 3) : 1.65 * sin(4 * a + .031 * y)
      + 3.1 * relief(y + 184 + 17 * side, 13) - 2.6 * relief(y + 167 + 23 * side, 10)
      + 2.4 * relief(y + 122 - 24 * cos(a), 16);
    const r = w + fold + lift;
    return [.001 * r * sin(a), .001 * (y + 2 * side + 1.7 * fold), -.001 * (r + 2) * cos(a),
      shade * (1 + .057 * fold)];
  };
  b.grid('coat', b.n(20, 14, 10), rows.length - 1, (u, _, j) => at(turn * u, j), 'seam');
  b.grid('coat', 3, rows.length - 1, (u, _, j) => {
    const [x, y, z] = at(s * (1.46 + .125 * u), j, 1.2);
    return [x, y, z, u === 0 || u === 1 ? .55 : 1.11];
  }, false);
}

export function ridingArms(detail: number) {
  const b = new Pattern(detail);
  // Sections progress from the wrist to the web of the fingers, in the
  // local steering frame. Keep the back of the hand continuous over the MCPs.
  const palm = [
    [87, 22, 43, 17], [73, 26, 42, 21], [62, 29, 41, 23], [52, 34, 36, 24],
    [39, 39, 35, 22], [30, 42, 36, 20], [19, 43, 37, 17], [11, 43, 37, 16],
    [3, 42, 36, 14], [-4, 41, 36, 13.8], [-11, 37, 36, 7], [-14, 34, 36, .7],
  ];
  const lever = [[40, 12, 11], [39, -11, 10.5], [36, -28, 9.4], [32, -46, 10.3], [28, -56, 9.6],
    [19, -75, 9.1], [11, -86, 9.3], [2, -95, 9.5], [-2, -96, 9.4], [-6, -95, 9], [-12, -91, 8.6],
    [-16, -84, 8.4], [-18, -77, 8.2], [-20, -72, 6.3], [-20, -69, .7]];
  const grip = [[40, 12, 11], [35, -6, 10.5], [31, -14, 9.4], [26, -20, 9.5], [18, -27, 9.7],
    [9, -32, 10.2], [0, -33, 9.6], [-10, -31, 9.5], [-20, -26, 9], [-25, -20, 9.3],
    [-30, -10, 8.7], [-32, -3, 8.3], [-32, 3, 6.2], [-31, 6, .7]];
  for (const { s, elbow, hand, fingers } of sides) {
    b.bind(elbow);
    ridingSleeve(b, s);
    b.bind(hand);
    b.grid('skin', b.n(40, 24, 16), palm.length - 1, (u, v, j) => {
      const [z, w, y, h] = palm[j], x = w * sin(turn * u), c = -cos(turn * u);
      const back = max(0, c), knuckle = relief(z - 3, 16);
      let tendon = 0;
      for (let i = 0; i < 4; i++) tendon += relief(x - s * (21 * i - 31.5) * w / 43, 5.7);
      const ridge = back * ((1.95 + 3.2 * knuckle) * tendon - 2 * knuckle - .03 * s * x);
      const arch = h * Math.sign(c) * abs(c) ** .63;
      const shade = .79 + .14 * back + .044 * ridge - .15 * (1 - v) ** 4;
      return [.001 * x, .001 * (y + arch + ridge), .001 * z,
        [shade + .06 * knuckle, shade - .05 * knuckle, shade - .04 * knuckle]];
    });
    digit(b, [[-14 * s, 36, 45, 14], [-25 * s, 31, 37, 15], [-36 * s, 21, 32, 13],
      [-40 * s, 11, 31, 12], [-41 * s, 2, 29, 12], [-40 * s, -6, 26, 12], [-38 * s, -14, 22, 11.7],
      [-33 * s, -21, 12, 11], [-29 * s, -24, 4, 11], [-27 * s, -26, -3, 8.5],
      [-25 * s, -26, -7, .8]], [0, -s, .3 * s], true);
    for (let i = 0; i < 4; i++) {
      b.bind(i < 2 ? fingers : hand);
      const x = s * (21 * i - 31.5);
      digit(b, (i < 2 ? lever : grip).map(([y, z, r]) => {
        const flex = i < 2 && z > -75 ? relief(z + 36, 24) : 0;
        return [x + s * (i ? 1 : -.8) * flex, y + (i ? 2.25 : -1.5) * flex, z, r * (i === 3 ? .87 : 1)];
      }), [-1, 0, 0], true, i < 2 ? s : 0);
    }
  }
  return b.geometry();
}
