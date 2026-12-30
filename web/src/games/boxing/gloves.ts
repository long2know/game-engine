import { round, turn, type Joint, type Kit, type Point, type Ring, type Tailor } from './boxer-mesh.ts';

const { sin, cos, abs, PI } = Math;

export const knuckles = .102;

// Local +Y follows the forearm, +X is the padded back of the hand. The
// striking volume is centred at knuckles, rather than at the wrist pivot.
export function glove({ grid, loft, cord, oval, n, low }: Tailor, kit: Kit, wrist: Joint, s: number) {
  const { glove, tape, palm, piping, trim, dark } = kit;
  loft(wrist, tape, [[-.123, .042, .044, 0, 0, .65], [-.119, .051, .049], [-.105, .052, .051],
    [-.103, .05, .051, 0, 0, .74], [-.099, .054, .052], [-.077, .053, .052]]);
  loft(wrist, glove, [[-.091, .05, .05, 0, 0, .55], [-.086, .063, .06], [-.078, .066, .064],
    [-.025, .063, .064], [-.005, .059, .059, 0, 0, .62], [.009, .054, .056]]);
  loft(wrist, trim, [[-.079, .067, .065], [-.072, .067, .066], [-.067, .066, .065]]);
  loft(wrist, piping, [[-.066, .066, .066], [-.022, .065, .066]]);
  loft(wrist, trim, [[-.022, .066, .066], [-.016, .065, .065]]);
  for (const a of [0, s * PI / 2]) {
    const badge = (d: number, y: number): Point => [.067 * cos(a + d), y, .068 * sin(a + d)];
    for (const y of [-.04, -.051]) cord(wrist, trim, .0033, [
      badge(-.33, y), badge(-.09, y + .006), badge(.06, y + .001), badge(.33, y + .011),
    ], .26);
  }
  const pad: Ring[] = [
    [-.009, .045, .046, .003, 0, .54], [.001, .057, .06, .006, 0, .78],
    [.013, .06, .064, .008], [.036, .056, .069, .017], [.06, .058, .073, .02],
    [.075, .066, .078, .013], [.091, .074, .082, .005], [.119, .077, .083, .001],
    [.145, .07, .078, .002], [.163, .057, .066, .006], [.177, .038, .048, .009],
    [.184, .018, .026, .01], [.186, 0, 0, .011],
  ];
  function surface(a: number, j: number, lift = 0): Point {
    const [y, d, w, x = 0] = pad[j], c = cos(a), side = sin(a);
    const wrinkle = .002 * sin(10 * a + y * 56) * Math.max(0, 1 - abs(y - .02) * 21);
    return [x + (d + wrinkle + lift) * round(c), y - .009 * side * s * j / pad.length,
      (w + wrinkle + lift) * round(side, .86)];
  }
  grid(wrist, glove, n, pad.length - 1, (u, _v, j) => {
    const a = u * turn;
    return [...surface(a, j), pad[j][5], cos(a) < -.67 && j < 6 ? palm : glove];
  });
  for (const side of [-1, 1]) {
    const seam = pad.map((_, j) => surface(PI + side * (1.1 - .34 * j / pad.length), j, .0005));
    cord(wrist, palm, .002, seam, .6);
  }
  // Rolled fingers close across the palm; the thumb wraps over them.
  oval(wrist, palm, [-.044, .097, .004 * s], .037, .037, .067, n);
  cord(wrist, dark, .0025, [[-.052, .081, -.057], [-.073, .078, -.024],
    [-.075, .077, .011], [-.064, .08, .045]], .84);
  loft(wrist, glove, [[.009, .012, .015, -.023, -.039 * s, .6], [.025, .025, .028, -.029, -.05 * s],
    [.048, .032, .033, -.043, -.057 * s], [.071, .035, .034, -.058, -.054 * s],
    [.092, .032, .031, -.068, -.041 * s], [.105, .026, .026, -.071, -.028 * s],
    [.116, .015, .018, -.071, -.019 * s], [.121, 0, 0, -.071, -.017 * s]], low ? 10 : 16);
  if (!low) {
    cord(wrist, palm, .0018, [[-.044, .02, -.057 * s], [-.065, .047, -.08 * s], [-.087, .08, -.068 * s],
      [-.093, .097, -.047 * s], [-.081, .115, -.027 * s]], .42);
    for (let i = 0; i < 3; i++) {
      const y = .012 + .011 * i;
      cord(wrist, tape, .0024, [[-.052, y, .02 * s], [-.054, y + .002, .002 * s], [-.05, y + .006, -.019 * s]]);
    }
  }
}
