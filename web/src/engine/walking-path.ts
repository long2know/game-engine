import { MathUtils } from 'three';

export interface WalkingLeg {
  /** Instantaneous metres per second. */
  speed?: number;
  /** Metres since leaving the last stop. */
  legDistance?: number;
  /** Total metres between the two stops. */
  legLength?: number;
}

/** Metres into a stopping leg at local time in seconds. Optionally write the
 * leg and instantaneous speed to a pose without changing its nominal pace. */
export function walkProgress(clock: number, span: number, pace: number, out?: WalkingLeg) {
  const duration = span / pace, s = Math.min(clock, duration - clock);
  let speed = 0, distance = clock > 0 ? span : 0;
  if (span > 0 && s > 0) {
    // The two smoothstep ramps together cost one ramp's worth of cruise
    // time. Integrate from the nearer stop, mirroring the braking half.
    const ramp = Math.min(.42, .18 * duration), cruise = span / (duration - ramp);
    const u = Math.min(1, s / ramp);
    speed = cruise * u * u * (3 - 2 * u);
    const tip = cruise * (s >= ramp ? s - ramp / 2 : ramp * u ** 3 * (1 - .5 * u));
    distance = clock <= duration / 2 ? tip : span - tip;
  }
  if (out) {
    out.speed = speed;
    out.legDistance = distance;
    out.legLength = span;
  }
  return distance;
}

export interface StepPlan {
  stride: number;
  cycle: number;
  /** Signed displacement from the nearer stop, in metres. */
  offset: number;
  /** The nearer stop is at cycle phase .5 rather than 0. */
  second: boolean;
  /** Weight of the stationary footprint, released during the next swing. */
  lock: number;
}

/** Fit whole steps between stops. Both ends then fall in mid-stance,
 * with a known loaded foot even if the first frame is during braking. */
export function fitSteps(path: WalkingLeg, stride: number, alternate: boolean, out: StepPlan) {
  const { legLength: span, legDistance: along } = path;
  if (!span || !(stride > 0) || span < stride || along === undefined) return;
  const steps = Math.round(2 * span / stride);
  out.stride = 2 * span / steps;
  out.cycle = along / out.stride + (alternate ? .5 : 0);
  const end = along > span / 2;
  out.offset = end ? along - span : along;
  out.second = alternate !== (end && steps % 2 === 1);
  out.lock = 1 - MathUtils.smoothstep(Math.abs(out.offset) / out.stride, .17, .32);
  return out;
}

/** Metres walked between two path times, even when starting on a return
 * leg or during a hold. Reuse the current leg's progress when available. */
export function walked(elapsed: number, initial: number, leg: number, span: number, pace: number, progress?: number) {
  if (!span) return 0;
  const first = Math.floor(initial / leg), current = Math.floor(elapsed / leg);
  const along = progress ?? walkProgress(elapsed - current * leg, span, pace);
  return (current - first) * span + along - walkProgress(initial - first * leg, span, pace);
}
