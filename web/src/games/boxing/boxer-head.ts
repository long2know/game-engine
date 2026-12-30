import { MathUtils } from 'three';
import { bell, profile, round, turn, type Ink, type Joint, type Kit, type Point, type Ring, type Tailor } from './boxer-mesh.ts';

const { sin, cos, abs, max, PI } = Math;
const { smoothstep, lerp } = MathUtils;

export function portrait(build: Tailor, kit: Kit, head: Joint, eyes: Joint, jaw: Joint) {
  const { grid, cord, oval, low } = build;
  const { home, skin, lip, hair, dark } = kit;
  const face: Ring[] = [
    [-.121, .002, .01, .051], [-.115, .034, .04, .05], [-.102, .055, .058, .035],
    [-.086, .074, home ? .071 : .067, .016], [-.072, .086, .073, .008],
    [-.055, .094, .075, .002], [-.038, .098, .081, -.004], [-.019, .1, .085, -.007],
    [.003, .101, .084, -.008], [.018, .104, .083, -.006], [.047, .102, .082, -.008],
    [.073, .092, .078, -.011], [.094, .071, .065, -.013], [.111, .038, .038, -.015],
    [.118, 0, 0, -.016],
  ];
  function relief(y: number, z: number) {
    const w = abs(z), socket = bell((w - .034) / .021);
    const bridge = bell(z / (home ? .014 : .012)) * (.011 * bell((y + .014) / .029) + .022 * bell((y + .034) / .011));
    const wing = .014 * bell((w - .013) / .007) * bell((y + .039) / .007);
    const brow = socket * (.006 * bell((y - .014 - .11 * w) / .009) - .005 * bell(y / .009));
    const cheek = .007 * bell((w - .05) / .018) * bell((y + .022) / .017);
    const chin = .007 * bell(w / .031) * (bell((y + .101) / .014) - .4 * bell((y + .084) / .006));
    return bridge + wing + brow + cheek + chin + .002 * bell((w - .004) / .003) * bell((y + .053) / .011);
  }
  function front(y: number, z: number) {
    const [d, w, x] = profile(face, y);
    return x + d * max(0, 1 - (z / w) ** 2) ** .31 + relief(y, z);
  }
  function patch(y: number, z: number, lift: number): Point {
    return [front(y, z) + lift, y, z];
  }
  grid(head, skin, low ? 46 : 84, low ? 36 : 66, (u, v) => {
    const y = lerp(-.121, .118, v), [d, w, x] = profile(face, y);
    const angle = turn * (u - .5), a = angle - .53 * sin(angle), c = cos(a), z = w * sin(a);
    const cheek = abs(z), side = bell((cheek - .032) / .022);
    const socket = side * bell((y - .002) / .014), temple = bell((cheek - .071) / .013);
    const shadow = c > 0 ? .37 * socket + .1 * temple + .26 * bell(z / .021) * bell((y + .045) / .005) : 0;
    const beard = smoothstep(-y, .078 - .1 * cheek, .094 - .2 * cheek);
    const shade = (1 - shadow) * (1 - beard * (home ? .19 : .5)) * (1 - .4 * smoothstep(-y, .101, .12));
    const tone = y > .012 || (cheek < .016 && c > 0) ? kit.damp : y > -.044 && y < -.016 ? kit.blush : skin;
    const warmth = c > 0 ? bell((cheek - .043) / .026) * bell((y + .029) / .019) : 0;
    const sheen = c > 0 ? bell(z / .054) * bell((y - .041) / .025) : 0;
    return [x + d * (c > 0 ? c ** .62 : c) + (c > 0 ? relief(y, z) : 0), y, z, shade, tone, warmth, sheen];
  });

  const iris: Ink = [home ? 0x503022 : 0x5e4b29, .31];
  const light: Ink = [0xfff8e7, .21], sweat: Ink = [home ? 0xd89977 : 0xf7c599, .19];
  for (const s of [-1, 1]) {
    const center = .033 * s;
    // The four edges taper into the canthi instead of drawing a whole
    // eyeball above the skin. Lids, iris and catchlight blink as a unit.
    grid(eyes, [0xe7d7bc, .38], 14, 4, (u, v) => {
      const t = 2 * u - 1, z = center + t * .015, span = (1 - t * t) ** .73;
      const y = .0017 * t * s + span * (.0085 * v - .0037);
      return [...patch(y, z, .0016 + .0024 * span), .97 - .33 * v];
    }, false);
    const gaze = .031 * s, depth = front(0, gaze);
    oval(eyes, iris, [depth + .0042, .0005, gaze], .0019, .0043, .0054);
    oval(eyes, dark, [depth + .0057, .0006, gaze], .001, .0032, .0031);
    oval(eyes, light, [depth + .0065, .0017, gaze - .0014], .0006, .00086, .00089, 6);
    const upper: Point[] = [], lower: Point[] = [], brow: Point[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 5 - 1, span = (1 - t * t) ** .73, z = center + s * t * .016;
      upper.push(patch(.0016 * t + .0047 * span, z, .002 + .0026 * span));
      lower.push(patch(.0016 * t - .004 * span, z, .002 + .0021 * span));
      brow.push(patch(.013 + .006 * t + .004 * span - .003 * t ** 4, center + s * (.003 + t * .023), .0023));
    }
    cord(eyes, dark, .00145, upper, .53);
    cord(eyes, skin, .00165, lower, .55);
    cord(head, hair, .0044, brow, .62);
    if (!low) cord(head, hair, .0021, brow.slice(0, 6).map(([x, y, z]) => [x, y - .002, z]), .14);
    oval(head, [0x3e1e1b, .65], patch(-.042, s * .011, .0012), .0022, .00175, .0047);

    oval(head, kit.blush, [-.006, -.015, s * .084], .017, .032, .012);
    oval(head, lip, [-.004, -.016, s * .095], .01, .018, .0026);
    cord(head, kit.blush, .004, [[.006, -.033, s * .092], [-.012, -.034, s * .096],
      [-.021, -.014, s * .094], [-.02, .003, s * .093], [-.012, .011, s * .092],
      [.001, .01, s * .092], [.007, .003, s * .093]], .42);
    cord(head, skin, .003, [[-.002, -.028, s * .096], [-.01, -.011, s * .098], [.001, -.003, s * .095]], .6);
    if (!low) for (const [y, z] of [[.031, .044], [.042, .019], [-.019, .053], [.001, .066]]) {
      oval(head, sweat, patch(y + .004 * s, z * s, .0005), .001, .00165, .001, 6);
    }
  }

  const mouth = home ? .027 : .025;
  function line(t: number) { return -.067 - .002 * t * t - .001 * bell(t / .2); }
  grid(head, dark, 20, 4, (u, v) => {
    const t = 2 * u - 1;
    return patch(line(t) + (v - .5) * .005 * (1 - t * t), t * mouth, .002);
  }, false, y => [jaw, 1 - smoothstep(y, -.0698, -.0655)]);
  grid(head, [0xebe4d4, .39], 12, 1, (u, v) => {
    const t = 2 * u - 1;
    return patch(line(t) + (v - .2) * .0022 * (1 - t * t), t * mouth * .75, .0026);
  }, false);
  for (const s of [-1, 1]) grid(s > 0 ? head : jaw, lip, 22, 5, (u, v) => {
    const t = 2 * u - 1, span = 1 - t * t, f = s > 0 ? v : 1 - v;
    const h = s > 0 ? .0056 + .002 * bell((abs(t) - .25) / .17) : .007;
    const y = line(t) + s * (.0012 + h * f) * span;
    return [...patch(y, t * mouth, .0006 + (.0026 + .0024 * sin(PI * f)) * span), s > 0 ? .78 : 1];
  }, false);
  if (!home) {
    // A short beard follows the underside of the jaw, not a second chin.
    grid(head, hair, low ? 30 : 58, 12, (u, v) => {
      const a = (u - .5) * 3.4, c = cos(a), side = abs(a);
      const y = lerp(-.12, -.084 + .052 * smoothstep(side, .24, 1.26) + .035 * smoothstep(side, 1.08, 1.38), v);
      const [d, w, x] = profile(face, y), z = w * sin(a), fuzz = sin(61 * a + 3 * sin(v * 15));
      const r = (.0028 + fuzz * .0006) * (.54 + sin(PI * v));
      return [x + (d + r) * round(c, .62) + relief(y, z), y, z + r * sin(a), .86 + .24 * fuzz];
    }, false);
    for (const s of [-1, 1]) cord(head, hair, .0047, [
      patch(-.055, .001 * s, .002), patch(-.055, .009 * s, .002), patch(-.058, .018 * s, .002),
      patch(-.064, .026 * s, .002), patch(-.076, .029 * s, .0017),
    ], .4);
  }

  // Brooks: tight coils over a temple taper. Reyes: a swept, ridged wave.
  const fade: Ink = [0x482e27, .77];
  grid(head, hair, low ? 38 : 84, low ? 14 : 28, (u, v) => {
    const a = u * turn, c = cos(a), s = sin(a);
    const edge = -.072 + .093 * smoothstep(c, -.97, .08) + .044 * smoothstep(c, .36, .69)
      - .026 * bell((c - .24) / .076) + .002 * sin(9 * a);
    const y = lerp(edge, .118, sin(PI * v / 2)), [d, w, x] = profile(face, y);
    const top = smoothstep(y, .038, .111), wave = home ? cos(31 * a + 1.3 * sin(v * 43)) * sin(32 * v)
      : sin(22 * a + 9 * v) + .5 * cos(36 * a + 12 * v);
    const r = (.0029 + .0048 * top + .0014 * wave) * (1 - v ** 5) * smoothstep(v, -.05, .09);
    return [x + (d + r) * round(c, c > 0 ? .62 : 1), y + top * (home ? .012 : .019 + .004 * s * (1 - v)),
      (w + r) * s, .71 + .57 * v + .19 * wave, home && v < .106 && c < .51 ? fade : hair];
  });
  if (home) {
    for (const [row, count] of [[.074, 29], [.091, 23], [.104, 17], [.113, 11], [.117, 5]]) {
      for (let i = 0; i < count; i++) {
        const y = Math.min(.117, row + .005 * sin(i * 9 + count)), [d, w, x] = profile(face, y);
        const a = turn * i / count + 13 * row, radius = .013 + .002 * cos(13 * i + count);
        oval(head, hair, [x + d * round(cos(a), .69), y + .007 + .002 * sin(19 * i), w * sin(a)],
          radius, radius * .91, radius, low ? 5 : 8);
      }
    }
  } else {
    for (let i = -6; i <= 6; i++) {
      const z = .011 * i, k = 1 - .23 * (i / 6) ** 2;
      cord(head, hair, .009, [[.087 * k, .061, z], [.082 * k, .087, z + .004],
        [.063 * k, .114 * k, z + .011], [.027 * k, .133 * k, z + .016],
        [-.023 * k, .135 * k, z + .012], [-.073 * k, .103 * k, z + .005],
        [-.097 * k, .078 * k, z]], .91);
    }
  }
}
