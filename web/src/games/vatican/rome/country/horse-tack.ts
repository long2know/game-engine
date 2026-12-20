import { back } from './horse-coat.ts';
import { type HorseForm, type Point, type Ring, seatHeight, sides, stirrup, tau } from './horse-mesh.ts';

const { abs, cos, sin, PI } = Math;
const hide = 0x52291c, edge = 0x341b15, brass = 0xdcb46e, iron = 0xc5b89d;
function trace(n: number, at: (t: number) => Point) {
  return Array.from({ length: n + 1 }, (_, j) => at(j / n));
}

function pad(b: HorseForm) {
  const at = (side: number, v: number, raise: number) => {
    const curl = .126 * (2 * v - 1) ** 8;
    const z = -.365 + .762 * v - .094 * side ** 2 + .039 * side ** 6 * (1 - 2 * v);
    return back(z, side * (1.77 - curl), raise);
  };
  b.grid(b.body, 'wool', 0x32504c, b.high ? 48 : 26, b.high ? 32 : 18, (u, v) => {
    const f = 2 * u - 1, p = at(f, v, .024);
    return [p, .78 + .24 * abs(f), undefined, [f * .59, p[2]]];
  }, false);
  const outline = [
    ...trace(30, u => at(u * 2 - 1, 0, .018)), ...trace(25, v => at(1, v, .018)).slice(1),
    ...trace(30, u => at(1 - u * 2, 1, .018)).slice(1), ...trace(25, v => at(-1, 1 - v, .018)).slice(1),
  ];
  b.line(b.body, 'hide', edge, outline, .014, 7);
  for (const s of sides) {
    b.line(b.body, 'wool', 0xe5c99a, trace(28, v => at(.953 * s, .034 + .926 * v, .026)), .0036);
    b.line(b.body, 'wool', 0xe5c99a, trace(32, u => at(1.906 * u - .953, s < 0 ? .034 : .96, .026)), .0036);
  }
  const girth = (t: number, u: number) => back(-.235 + .101 * (u - .5), 1.43 + (tau - 2.86) * t, .014);
  b.grid(b.body, 'hide', edge, 8, 32, (u, v) => [girth(v, u), .9 - .24 * cos(tau * u)], false);
  for (const u of [0, 1]) b.line(b.body, 'hide', hide, trace(32, v => girth(v, u)), .007);
}

function seat(b: HorseForm) {
  // Rolled pommel and a higher, wider cantle around the rider's seat.
  const cut = [
    [-.283, .009, 1.575, 1.54], [-.27, .074, 1.602, 1.527], [-.244, .116, 1.607, 1.499],
    [-.214, .125, 1.587, 1.49], [-.174, .122, 1.563, 1.478], [-.126, .121, 1.547, 1.469],
    [-.058, .139, 1.535, 1.449], [0, .157, seatHeight, 1.437], [.065, .173, 1.536, 1.441],
    [.12, .18, 1.554, 1.45], [.172, .182, 1.584, 1.466], [.209, .175, 1.612, 1.472],
    [.231, .152, 1.629, 1.479], [.247, .127, 1.623, 1.49], [.258, .083, 1.594, 1.51],
    [.262, .005, 1.563, 1.526],
  ];
  const at = (j: number, a: number): Point => {
    const [z, w, top, bottom] = cut[j], s = sin(a);
    return [w * s, (top + bottom + (top - bottom) * cos(a)) * .5 - .043 * s * s, z];
  };
  b.grid(b.body, 'hide', edge, b.high ? 36 : 22, cut.length - 1, (u, _, j) => {
    const a = tau * u, c = cos(a);
    return [at(j, a), .91 + .22 * c, c > .47 ? 0x5a2b1a : 0x3a1e16];
  });
  for (const s of sides) {
    b.line(b.body, 'hide', 0x945433, cut.map((_, j) => at(j, s * .936)), .004);
    b.line(b.body, 'hide', edge, cut.map((_, j) => at(j, s * 1.43)), .012);
  }
}

function flap(b: HorseForm, s: number) {
  const at = (u: number, v: number, lift: number) => {
    const z = -.04 - .112 * v + (u - .5) * (.522 - .218 * v ** 2);
    const a = .39 + 1.299 * v - (.11 + .081 * v) * (2 * u - 1) ** 6;
    return back(z, s * a, lift);
  };
  b.grid(b.body, 'hide', hide, 20, 16, (u, v) =>
    [at(u, v, .045 + .009 * sin(PI * v)), .86 + .29 * sin(PI * u) - .12 * v], false);
  for (const k of [0, 1]) {
    b.line(b.body, 'hide', edge, trace(22, u => at(u, k, .042)), .009);
    b.line(b.body, 'hide', edge, trace(22, v => at(k, v, .046)), .009);
    b.line(b.body, 'hide', 0xb57643, trace(21, v => at(.038 + .924 * k, v, .055)), .0017, 4);
  }
  const roll = trace(16, t => at(.131, .128 + .766 * t, .051));
  b.sweep(b.body, 'hide', 0x623221, roll.map((p, i): Ring => {
    const r = .047 * sin(i * PI / 16) ** .61;
    return [...p, r, .61 * r];
  }), 12, [0, 0, 1]);
  const skirt = (u: number, v: number) =>
    back(-.239 + .5 * u, s * (.244 + v * (.531 - .196 * (2 * u - 1) ** 4)), .064);
  b.grid(b.body, 'hide', 0x492419, 20, 8, (u, v) => [skirt(u, v)], false);
  b.line(b.body, 'hide', 0x8c5130, trace(24, u => skirt(u, 1)), .0041);
  for (const u of [.072, .93]) b.oval(b.body, 'metal', brass, skirt(u, .807), .009, .009, .009, 8);
}

function ironwork(b: HorseForm, s: number) {
  const [x, y, z] = stirrup(s);
  const strap: Point[] = [[.161 * s, 1.469, -.112], [.231 * s, 1.398, -.122],
    [.301 * s, 1.322, -.132], [.35 * s, 1.236, -.143], [.38 * s, 1.139, -.151],
    [.385 * s, 1.064, -.156], [x, y + .164, z], [x - s * .008, y + .152, z]];
  b.line(b.body, 'hide', 0x422218, strap, .018, 8, [0, 0, 1], .006);
  b.line(b.body, 'hide', 0x75422b, strap.slice(2).map(([a, h, d]) => [a + s * .006, h, d]),
    .014, 7, [0, 0, 1], .004);
  for (let i = 0; i < 5; i++) b.oval(b.body, 'hide', 0x20100d,
    [s * (.391 + .0006 * i), 1.135 - i * .022, -.153], .002, .003, .003, 6);
  const frame: Point[] = [[x - .069, y, z], [x - .071, y + .025, z], [x - .058, y + .092, z],
    [x - .038, y + .133, z], [x - .017, y + .148, z], [x, y + .152, z], [x + .017, y + .148, z],
    [x + .038, y + .133, z], [x + .058, y + .092, z], [x + .071, y + .025, z], [x + .069, y, z]];
  b.line(b.body, 'metal', iron, frame, .008, 8, [0, 0, 1]);
  b.line(b.body, 'metal', iron, [[x - .073, y - .007, z], [x + .073, y - .007, z]], .032, 10, [0, 0, 1], .008);
  b.line(b.body, 'metal', brass, [[x, y + .155, z - .019], [x, y + .155, z + .019]], .009, 7);
}

export function buildTack(b: HorseForm) {
  pad(b);
  seat(b);
  for (const s of sides) {
    flap(b, s);
    ironwork(b, s);
  }
}
