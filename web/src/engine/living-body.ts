export interface Breath {
  /** Signed rib expansion and delayed shoulder lift, each in [-1, 1]. */
  chest: number;
  shoulders: number;
  /** Exerted out-breath, 0 to 1, for lip or jaw parting. */
  exhale: number;
  /** Clamped effort, independent of the breath cycle. */
  effort: number;
}

function expansion(cycles: number) {
  const phase = cycles - Math.floor(cycles);
  // A quick intake and a longer release, with zero velocity at both ends.
  return -Math.cos(Math.PI * (phase < .4 ? phase / .4 : (1 - phase) / .6));
}

/** Use simulation seconds, a stable seed in [0, 1), accumulated metres on
 * foot and effort in [0, 1]. Pass the same output object on each frame. */
export function sampleBreath(seconds: number, seed: number, distance: number, effort: number, out: Breath): Breath {
  // Distance, not speed * time: accelerating adds to the current cycle
  // without re-timing all the breaths since the start of the replay.
  const cycles = (.21 + .058 * seed) * seconds + .047 * distance + 4.73 * seed
    + .04 * Math.sin(.51 * seconds + 29 * seed);
  const release = Math.max(0, cycles - Math.floor(cycles) - .4) / .6;
  out.effort = Math.max(0, Math.min(1, effort));
  out.chest = (.55 + .45 * out.effort) * expansion(cycles);
  out.shoulders = (.35 + .65 * out.effort) * expansion(cycles - .037);
  out.exhale = out.effort * Math.sin(Math.PI * release) ** 2;
  return out;
}

const windowSeconds = 4;

/** Eyelid closure (0 open, 1 shut) at absolute time for a stable seed in [0, 1). */
export function sampleBlink(seconds: number, seed: number): number {
  // Jitter each onset inside a seed-shifted window. Even a double finishes
  // before the next window, so seeking never needs the previous sample.
  const time = seconds + seed * windowSeconds;
  const index = Math.floor(time / windowSeconds);
  const key = Math.imul(index, 0x9e3779b1) ^ (seed * 2 ** 32);
  const bits = Math.imul(key ^ (key >>> 16), 0x45d9f3b);
  const onset = .4 + 2.8 * (bits & 0xffff) / 0x10000;
  let age = time - index * windowSeconds - onset;
  if ((bits >>> 29) === 0 && age >= .35) age -= .35;
  if (age <= 0 || age >= .26) return 0;

  // Ease through a 70 ms close, a brief seal and a 160 ms release.
  const t = Math.min(1, age / .07, (.26 - age) / .16);
  return t * t * (3 - 2 * t);
}
