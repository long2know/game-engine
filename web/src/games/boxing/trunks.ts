import { MathUtils } from 'three';
import { bell, profile, round, turn, type Joint, type Kit, type Point, type Ring, type Tailor } from './boxer-mesh.ts';

const { abs, cos, sin, PI } = Math;
const { smoothstep, lerp } = MathUtils;

const lettering: Record<string, number[][]> = {
  B: [[0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3], [3, 3, 4, 2, 4, 1, 3, 0, 0, 0]],
  R: [[0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3], [2, 3, 4, 0]],
  O: [[0, 1, 0, 5, 1, 6, 3, 6, 4, 5, 4, 1, 3, 0, 1, 0, 0, 1]],
  K: [[0, 0, 0, 6], [4, 6, 0, 3, 4, 0]],
  S: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 4, 1, 3, 3, 3, 4, 2, 4, 1, 3, 0, 1, 0, 0, 1]],
  E: [[4, 6, 0, 6, 0, 0, 4, 0], [0, 3, 3, 3]],
  Y: [[0, 6, 2, 3, 4, 6], [2, 3, 2, 0]],
};

export function trunks({ grid, loft, cord, n, low }: Tailor, kit: Kit, hip: Joint) {
  const { trim, satin, piping } = kit;
  loft(hip, satin, [[-.112, .01, .03, -.013, 0, .41], [-.097, .094, .144, -.019, 0, .65],
    [-.036, .14, .176, -.016], [.016, .145, .181, -.01], [.042, .139, .178],
    [.062, .134, .163, 0, 0, .65], [.112, .12, .144]], n * 2);
  const rows = low ? 10 : 24;
  grid(hip, trim, n * 2, rows, (u, v) => {
    const a = turn * u, rib = .0015 * cos(v * PI * (low ? 5 : 12)), r = .006 * (1 - v) + rib;
    return [(.134 + r) * cos(a), .055 + .086 * v, (.162 + r) * sin(a), .92 + 58 * rib];
  });
  loft(hip, piping, [[.049, .133, .162], [.052, .143, .172], [.06, .143, .172]], n * 2);
  loft(hip, piping, [[.134, .138, .166], [.142, .138, .166], [.145, .128, .155], [.143, .108, .13, 0, 0, .56]], n * 2);
  const name = kit.home ? 'BROOKS' : 'REYES';
  for (const offset of [0, PI]) {
    for (let j = 0; j < name.length; j++) for (const stroke of lettering[name[j]]) {
      const path: Point[] = [];
      for (let i = 0; i < stroke.length; i += 2) {
        const a = offset - (stroke[i] + 6.4 * (j - (name.length - 1) / 2) - 2) * .037;
        const y = stroke[i + 1] * .0069, taper = y * .067;
        path.push([(.142 - taper) * cos(a), .077 + y, (.17 - taper) * sin(a)]);
      }
      cord(hip, piping, .0042, path);
    }
  }
}

export function panel({ grid, low }: Tailor, kit: Kit, hip: Joint, thigh: Joint, s: number) {
  const { trim, stripe, satin, piping } = kit;
  const outside = s * PI / 2, rows = low ? 13 : 25;
  const blend = (y: number): [Joint, number] => [hip, smoothstep(y, -.154, .017)];
  function cut(a: number, v: number, lift = 0): [...Point, number] {
    const c = cos(a), t = sin(a), outer = Math.max(0, s * t);
    const hem = .033 * outer ** 24 * (1 - v) ** 5;
    const y = lerp(-.252, .05, v) + hem;
    const gather = .61 * sin(9 * a + 3 * v) + .39 * cos(14 * a - 5 * v);
    const diagonal = (y + .109 + .047 * t * s + .037 * c) * 51;
    const fold = .005 * gather + .005 * (bell(diagonal) - bell(diagonal + 1.55)) + .002 * sin(31 * v + 3 * t);
    const r = lift + fold * (1 - v ** 6) - .025 * smoothstep(v, .89, 1), seam = smoothstep(v, .45, .96);
    // Sew the two full leg openings into matching half-ovals under the
    // waistband. The rolled hems follow the thighs even in a deep slip.
    const x = lerp(.009 - .021 * v, -.006, seam) + (.128 + .018 * v + r) * round(c, .87);
    const z = lerp((.121 - .013 * v + r) * t, s * ((.181 + r) * Math.max(0, .78 * t * s + .22) - .093), seam);
    return [x, y, z,
      (1 + 19 * fold) * (1 - .52 * Math.max(0, -s * t) ** 2) * (1 - .32 * v ** 7)];
  }
  const n = low ? 24 : 44;
  grid(thigh, satin, n, rows, (u, v) => cut(u * turn, v), true, blend);
  grid(thigh, piping, n, 1, (u, v) => {
    const [x, y, z] = cut(u * turn, 0, .0025);
    return [x * (.63 + .37 * v), y + .015 * (1 - v), z * (.63 + .37 * v), .46 + .36 * v];
  }, true, blend);
  grid(thigh, trim, n, 2, (u, v) => cut(u * turn, .059 * v, .0025), true, blend);
  grid(thigh, piping, n, 1, (u, v) => cut(u * turn, .059 + .018 * v, .003), true, blend);
  grid(thigh, piping, 9, rows, (u, v) => cut(outside + (u - .5) * (1 - .56 * v), v, .004), false, blend);
  for (const d of [-1, 1]) grid(thigh, trim, 2, rows, (u, v) =>
    cut(outside + (.4 * d + (u - .5) * .11) * (1 - .56 * v), v, .006), false, blend);
  for (let j = 0; j < 3; j++) grid(thigh, j === 1 ? trim : stripe, 6, 2, (u, v) =>
    cut(outside + (u - .5) * .52, .22 + .113 * j + .048 * v + .051 * abs(2 * u - 1), .008), false, blend);
}

export const sole = .084;

export function shoe({ grid, loft, cord, n, low }: Tailor, kit: Kit, boot: Joint, shin: Joint, s: number) {
  const { outsole, trim, satin, piping, tape } = kit;
  const blend = (y: number): [Joint, number] => [shin, smoothstep(y, -.014, .104)];
  loft(boot, tape, [[.108, .049, .049], [.152, .054, .052], [.161, .053, .052], [.162, .04, .039]], n, blend);
  const base: Ring[] = [[-sole, .01, .01, .063], [-sole, .132, .052, .062],
    [-.08, .143, .06, .064], [-.065, .146, .062, .064], [-.059, .144, .06, .064]];
  grid(boot, outsole, n, base.length - 1, (u, _v, j) => {
    const [y, d, w, x = 0] = base[j], a = u * turn, c = cos(a);
    return [x + d * round(c, .8), y + .009 * Math.max(0, c) ** 8, w * round(sin(a), .76), 1,
      j > 2 ? trim : outsole];
  });
  const upper: Ring[] = [[-.064, .144, .06, .064], [-.046, .143, .059, .063], [-.027, .132, .058, .057],
    [-.016, .115, .056, .042], [.001, .093, .055, .02], [.036, .067, .055, -.002],
    [.086, .057, .055, -.006], [.125, .06, .056, -.006], [.139, .061, .057, -.006], [.142, .052, .051, -.005]];
  loft(boot, kit.boot, upper, n, blend);
  loft(boot, satin, [[.101, .06, .057, -.006], [.125, .062, .058, -.006]], n, blend);
  loft(boot, trim, [[.124, .062, .058, -.006], [.131, .063, .059, -.006]], n, blend);
  const tongue = (y: number, a: number): Point => {
    const [d, w, x] = profile(upper, y);
    return [x + (d + .005) * cos(a), y, (w + .005) * sin(a)];
  };
  grid(boot, piping, 6, 14, (u, v) => tongue(lerp(-.01, .14, v), (u - .5) * .95), false, blend);
  for (let i = 0; i < (low ? 5 : 8); i++) {
    const y = -.009 + i * (low ? .028 : .0178);
    for (const d of [-1, 1]) cord(boot, tape, .0028, [tongue(y, .48 * d),
      tongue(y + .007, 0), tongue(y + .014, -.48 * d)], 0, blend);
  }
  for (const side of [s, -s]) {
    cord(boot, kit.home ? trim : satin, .006, [[-.059, .064, side * .038], [-.031, .025, side * .054],
      [.008, -.018, side * .058], [.048, -.039, side * .059], [.128, -.044, side * .054]], .39, blend);
    cord(boot, satin, .004, [[-.042, .092, side * .048], [-.019, .042, side * .056],
      [.018, -.013, side * .056], [.049, -.026, side * .059]], .34, blend);
  }
}
