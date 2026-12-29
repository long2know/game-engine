import { MathUtils, type Matrix4, type Quaternion } from 'three';

export interface Stride {
  /** Fraction of this limb's cycle since touchdown. */
  phase: number;
  /** Zero in stance, then increases to one during the return. */
  swing: number;
  /** Rearward displacement relative to the body, in stride lengths. */
  travel: number;
}

/** Sample one foot at distance / strideLength minus its touchdown phase.
 * Duty is the fraction spent on the ground. Reuse out across limbs and frames. */
export function sampleStride(cycle: number, duty: number, out: Stride): Stride {
  if (!(duty > 0 && duty < 1)) throw new RangeError('Stride duty must be between zero and one.');
  const phase = cycle - Math.floor(cycle);
  const swing = Math.max(0, (phase - duty) / (1 - duty));
  // The cubic return matches the planted velocity at release and landing.
  out.phase = phase;
  out.swing = swing;
  out.travel = phase - .5 * duty - MathUtils.smoothstep(swing, 0, 1);
  return out;
}

/** Signed progress through a half turn (+1 turns right), right foot first
 * for a right turn. Yaw is relative to the turning root about Three's +Y. */
export function pivotFoot(turn: number, right: boolean, out: { yaw: number; lift: number }) {
  const phase = Math.min(1, Math.abs(turn)) * 4;
  const first = right === (turn > 0) ? 0 : 1;
  // Land facing the middle of the next stance. While the other foot is
  // moving, counter-rotate this foot exactly as fast as the root turns.
  const start = phase < first + 2 ? first : first + 2;
  const u = MathUtils.smoothstep(phase - start, .04, .96);
  const middle = first + 1.5;
  const facing = start === first ? middle * u : MathUtils.lerp(middle, 4, u);
  out.yaw = Math.sign(turn) * (phase - facing) * Math.PI / 4;
  out.lift = 4 * u * (1 - u);
}

export type WalkingSurface = (x: number, z: number) => number;

/** Lean into a bend by balancing lateral acceleration against gravity.
 * Positive curvature (1/metres) and bank (radians) mean a left turn. */
export function turnBank(speed: number, curvature: number) {
  return Math.atan2(speed * speed * curvature, 9.81);
}

/** Fit a support plane in a yawed, scaled actor frame (+Y up, root at ground
 * level). Return local height and write the rotation from up to the normal.
 * Half extents and maximum step are in actor units. */
export function sampleFooting(world: Matrix4, x: number, z: number, ground: WalkingSurface,
  tilt: Quaternion, width = .046, length = .098, step = .18) {
  const m = world.elements;
  const a = m[12] + m[0] * x + m[8] * z, b = m[14] + m[2] * x + m[10] * z;
  const left = ground(a - m[0] * width, b - m[2] * width);
  const right = ground(a + m[0] * width, b + m[2] * width);
  const back = ground(a - m[8] * length, b - m[10] * length);
  const front = ground(a + m[8] * length, b + m[10] * length);
  const dx = (right - left) / (2 * width * m[5]), dz = (front - back) / (2 * length * m[5]);
  const rise = (.25 * (left + right + front + back) - m[13]) / m[5];
  // A riser is not a ramp: keep the sole level on the upper tread.
  const slope = Math.hypot(dx, dz);
  if (!Number.isFinite(slope + rise)) {
    tilt.identity();
    return 0;
  }
  const edge = MathUtils.smoothstep(slope, .23, .42);
  tilt.set(-dz * (1 - edge), 0, dx * (1 - edge), 1 + Math.sqrt(1 + slope * slope)).normalize();
  const top = (Math.max(left, right, back, front) - m[13]) / m[5];
  return MathUtils.clamp(MathUtils.lerp(rise, top, edge), -step, step);
}
