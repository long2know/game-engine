import { Matrix4, Quaternion, Vector3 } from 'three';
import { Pattern, type Point, sides, turn } from './figures-mesh';
import grip from './wheel-hand.json';

const { abs, cos, exp, max, sin } = Math;
type Section = [x: number, y: number, z: number, radius: number];
const relief = (distance: number, width: number) => exp(-((distance / width) ** 2));
export const phoneAngle = -.72;
export const phoneCentre: Point = [-.0276, -.1279, -.0195];
export const shutterButton = { y: .059, z: -.039, half: .012 };
export const guideEdge = .147;
export const caseRail = { width: .037, height: .03, radius: .012 };
export const ticketSize = { width: .158, height: .069 };
export const wheelWrist = grip.wrist.map(mm => mm * .001);
// Express the palm in the resting forearm's frame when computing normals.
// Undo this rotation only on the hand joint when turning the wheel.
export const wheelFrame = sides.map(({ s }) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
  new Vector3(.754, .021 * s, -.657 * s), new Vector3(-.383 * s, -.799, -.464),
  new Vector3(-.534 * s, .601, -.594))).normalize().invert());
export const knuckles = sides.map(({ hand, s }, i) => {
  const joint = (p: number[]) => new Vector3().fromArray(p).multiply(new Vector3(s, 1, 1)).multiplyScalar(.001)
    .applyQuaternion(wheelFrame[i].clone().invert()).add(hand.at);
  const phalanx = (x: number, y: number, z: number) =>
    joint([x - grip.wrist[0], y - grip.wrist[1], z - grip.wrist[2]]);
  return { index: joint(grip.knuckle), thumb: joint(grip.thumb),
    indexTip: phalanx(194, 27, -2), thumbTip: phalanx(144, 25, 15) };
});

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

export function drivingHand(b: Pattern, side: typeof sides[number]) {
  const { s, hand } = side;
  b.bind(hand);
  b.grip(side, grip, wheelFrame[s < 0 ? 0 : 1].clone().invert());
  if (s < 0) {
    const ring = b.n(32, 18, 10), steel = 0xaaa697;
    const band = (a: number, y: number, h: number): Point =>
      [(.026 + h) * sin(a), .005 - y, (.031 + h) * cos(a)];
    b.grid(0x402d24, ring, 4, (u, _, j) => [
      ...band(turn * u, [-.019, -.018, -.016, .001, .002][j], [0, .002, .0024, .002, 0][j]), [.51, 1.42, .91, 1.14, .5][j],
    ]);
    for (const y of [-.016, -.001]) for (let i = 0; i < 29; i++) {
      b.line(0xc2a27b, .00036, [band(turn * i / 29, y, .00255), band(turn * (i + .68) / 29, y, .00255)]);
    }
    const face = (r: number, a: number, depth: number): Point =>
      [.001 * r * sin(a), .012 + .001 * r * cos(a), -.035 - .001 * depth];
    b.grid(steel, ring, 4, (u, _, j) =>
      [...face([17, 18, 18, 16, 15.3][j], turn * u, [-7, -5, 1, 2, 1][j]), [.46, .75, 1.45, 1.8, .69][j]]);
    b.grid(0x172e39, ring, 1, (u, v) => face(15.5 * v, turn * u, 1));
    for (let k = 0; k < 60; k++) if (k % 5)
      b.line(0xb1b2a9, .00019, [face(13.2, k * turn / 60, 1.5), face(14.4, k * turn / 60, 1.5)]);
    for (let k = 0; k < 12; k++)
      b.line(0xe7d8b3, .00065, [face(11.7, k * turn / 12, 1.6), face(14.3, k * turn / 12, 1.6)]);
    b.line(0xfdf2d7, .001, [face(10, .98, 1.87), face(0, 0, 2), face(12, -1.63, 1.87)]);
    b.line(0xcc6232, .00037, [face(3, .46, 2.3), face(13, .46 + Math.PI, 2.3)]);
    b.oval(steel, face(0, 0, 2.4), .00147, .00147, .00062);
    b.oval(steel, [.019, .012, -.034], .002, .0026, .0028);
  }
}

// Both reading props share the same two-hand frame. The paper folds
// toward its reader, with a flat margin under each thumb.
function readingPoint(x: number, y: number, z: number): Point {
  const [cx, cy, cz] = phoneCentre, c = cos(phoneAngle), s = sin(phoneAngle);
  return [cx + x, cy + c * y - s * z, cz + s * y + c * z];
}

export function foldout(detail: number) {
  const b = new Pattern(detail);
  b.bind(sides[1].hand);
  const page = (u: number, v: number, relief: number): Point => {
    const width = 2 * u - 1;
    const curl = .021 * (1 - Math.min(1, abs(width) * 1.55)) + .005 * sin(6.28 * u) * (1 - v);
    return readingPoint(curl + relief, guideEdge * width, .204 * (v - .51) + width * .008);
  };
  const print = (ink: number, u: number, v: number, w: number, h: number, depth: number) =>
    b.grid(ink, Math.max(1, Math.ceil(16 * w)), 1, (a, t) => page(u + w * a, v + h * t, depth), false);
  for (const s of [-1, 1]) {
    print(0xeee4cd, 0, 0, 1, 1, .0009 * s);
    print(0xbc4c32, .011, .021, .978, .134, .0016 * s);
    for (const start of [.033, .534]) {
      print(0x375668, start, .19, .43, .216, .0016 * s);
      for (let k = 0; k < 9; k++)
        print(0xe7d8b7, start + k * .047, .229, .024, .162, .0024 * s);
      for (let i = 0; i < (detail === 2 ? 12 : 7); i++) for (const offset of [0, .221])
        print(0x645b4e, start + offset, .46 + .039 * i, .139 + .057 * cos(i * 9 + offset * 31), .012, .0017 * s);
      for (let i = 0; i < 4; i++) print(0xffebce, start + .108 * i, .066, .084, .04, .0025 * s);
    }
    print(0xa69373, .495, 0, .01, 1, .0027 * s);
  }
  return b.geometry();
}

export function ticket(detail: number) {
  const b = new Pattern(detail);
  b.bind(sides[0].hand);
  const { width, height } = ticketSize;
  const print = (ink: number, x: number, y: number, w: number, h: number, relief: number) =>
    b.grid(ink, Math.max(1, Math.ceil(16 * w)), Math.ceil(5 * h), (u, v) => {
      const s = x + w * u, t = y + h * v;
      return [(s - .5) * width, (t - .5) * height, relief + .011 * (1 - s) ** 2 * (t + .28)];
    }, false);
  print(0xf6edda, 0, 0, 1, 1, 0);
  for (const s of [-1, 1]) {
    const h = s * .00027;
    print(0x246f68, 0, .78, 1, .22, h);
    print(0xba492d, .219, 0, .026, 1, h);
    print(0x27303c, .31, .54, .319, .093, h);
    for (let j = 0; j < 3; j++) print(0x675c57, .31, .12 + j * .107, .21 + .078 * j, .029, h);
    for (let j = 0; j < 11; j++) print(0x283031, .031 + j * .015, .18, j % 3 ? .005 : .011, .42, h);
  }
  return b.geometry();
}

export function phone(detail: number, landscape = false) {
  const b = new Pattern(detail), at = readingPoint;
  b.bind(sides[1].hand);
  const edge = detail === 2 ? 19 : 13;
  const shape = (x: number, w: number, h: number, i: number, inset: number): Point => {
    const corner = Math.floor(i / edge), step = i % edge;
    const angle = (corner + Math.min(1, step / 3)) * Math.PI / 2;
    const along = 1 - 2 * Math.max(0, step - 3) / (edge - 3);
    const y = (corner === 0 || corner === 3 ? 1 : -1) * (corner % 2 ? 1 : along);
    const z = (corner < 2 ? 1 : -1) * (corner % 2 ? along : 1);
    return at(x, inset * (y * (w - .009) + .009 * cos(angle)), inset * (z * (h - .009) + .009 * sin(angle)));
  };
  // Subdivide the satin back under the finger pads. The bevel and
  // viewfinder stay on the same outline and lens axis.
  const columns = 4 * edge, rings = detail === 2 ? 10 : 7;
  b.grid(0x515861, columns, rings + 6, (u, _, j) => {
    const k = Math.max(0, j - rings), t = Math.min(1, j / rings);
    const p = shape([.005, .005, .004, -.003, -.004, -.005, -.005][k], .038, .077,
      Math.round(u * columns), [.925 * t, .964, 1, 1, .993, .959, 0][k]);
    return [...p, [1.23 - .24 * t, .66, 1.54, 1.18, .67, .46, .38][k]];
  });
  b.grid(0x233342, columns, rings, (u, v) => shape(-.0054, .035, .073, Math.round(columns * u), v));
  for (const [z, r] of [[-.031, .011], [-.011, .006], [.004, .006]])
    b.line(0x929799, .0013, [at(.0007, -.038, z - r), at(.0007, -.038, z + r)], 6);
  if (landscape) {
    const { y, z, half } = shutterButton;
    b.line(0x96989a, .0018, [at(.001, -z, y - half), at(.001, -z, y + half)], 8);
  }
  for (const z of [-.063, -.045]) {
    b.grid(0x858d92, 16, 3, (u, _, j) => {
      const r = [.0089, .0089, .0083, .0073][j];
      return [...at([.0049, .0074, .0086, .0086][j], .023 + r * cos(turn * u), z + r * sin(turn * u)),
        [.41, .71, 1.63, .83][j]];
    });
    b.oval(0x10141b, at(.0067, .023, z), .0021, .0078, .0078, 12);
    b.oval(0x354e6c, at(.0086, .023, z), .0006, .0047, .0047, 12);
    b.oval(0x131722, at(.009, .023, z), .0004, .0029, .0029, 10);
    b.oval(0xdfede8, at(.0095, .0245, z - .002), .0005, .0011, .001);
  }
  b.oval(0xe0d9bc, at(.0056, .01, -.054), .001, .0033, .0033);
  for (let j = 0; j < 7; j++) {
    const z = -.061 + .017 * j, start = j % 2 ? -.03 : -.015;
    b.grid(j % 2 ? 0x8cb0b7 : 0x5988ad, 1, 1, (u, v) =>
      at(-.0056, start + u * .044, z + v * .014), false);
    for (const t of [0, .005]) b.grid(0xefece2, 1, 1, (u, v) =>
      at(-.0058, start + .003 + u * (t ? .026 : .037), z + .003 + t + v * .002), false);
  }
  const g = b.geometry();
  if (landscape) {
    const pivot = handPoint();
    g.translate(-pivot.x, -pivot.y, -pivot.z).rotateX(-Math.PI / 2).translate(pivot.x, pivot.y, pivot.z);
  }
  return g;
}

export function handPoint() {
  return sides[1].hand.at.clone().add(new Vector3(...phoneCentre));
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
