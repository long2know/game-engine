import { MathUtils } from 'three';
import type { Frame } from './match';

const { clamp, lerp, smoothstep } = MathUtils;

// Keep one clock through the change of possession at release and the change
// of phase at the rim. In particular, a replay can start in midair.
export function finishAt(a: Frame, b: Frame, alpha: number) {
  if (b.finish === 'none') return;
  const { takeoff, finishRelease: release, finishDuration: duration } = b;
  const same = a.finisher === b.finisher && a.finish === b.finish;
  const tick = lerp(same ? a.finishTick : 0, b.finishTick, alpha);
  const ground = lerp(release, duration, .68);
  const flight = clamp((tick - takeoff) / (ground - takeoff), 0, 1);
  const gather = clamp(tick / takeoff, 0, 1);
  const rise = clamp((tick - takeoff) / (release - takeoff), 0, 1);
  const follow = clamp((tick - release) / (ground - release), 0, 1);
  const land = smoothstep(tick, ground - 1, lerp(ground, duration, .39)) *
    (1 - smoothstep(tick, lerp(ground, duration, .39), duration));
  return {
    kind: b.finish, hand: b.finishHand, progress: tick / duration, held: tick <= release,
    gather, rise, follow, land, air: 4 * flight * (1 - flight),
    plant: smoothstep(gather, 0, .48), push: smoothstep(gather, .48, 1),
    approach: Math.max(0, takeoff - tick) / b.hz,
  };
}

export type RunningFinish = NonNullable<ReturnType<typeof finishAt>>;
