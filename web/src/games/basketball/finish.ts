import { MathUtils } from 'three';
import type { between } from '../sideline/field';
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

// The scorer can be turned back upcourt on the tick after landing. Retain
// the plant through that idle tick, never through a rebound or a new play.
const landings = new WeakMap<Frame, { id: number; x: number; z: number; yaw: number }>();

export function recordLanding(before: Frame, after: Frame) {
  const id = before.finisher;
  let at = landings.get(before);
  if (id >= 0 && before.finishTick >= before.finishDuration - 1) {
    const { x, z, yaw } = before.players[id];
    at = { id, x, z, yaw };
  }
  if (!at || after.tick < before.tick || after.finisher >= 0) return;
  const p = after.players[at.id];
  if ((p.pose === 'ready' || (after.phase === 'basket' && p.pose === 'celebrate')) &&
      Math.hypot(p.x - at.x, p.z - at.z) < .25) landings.set(after, at);
}

export function landingTurn(b: Frame, id: number, pos: ReturnType<typeof between>) {
  const at = landings.get(b);
  if (!at || at.id !== id) return;
  const p = b.players[id], turn = p.yaw - at.yaw;
  const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
  const age = p.pose === 'ready' ? 0 : Math.max(0, p.poseTick + pos.seconds * b.hz - b.tick);
  const progress = smoothstep(age / b.hz, 0, .55);
  pos.x = lerp(at.x, p.x, progress);
  pos.z = lerp(at.z, p.z, progress);
  pos.yaw = at.yaw + angle * progress;
  if (Math.abs(angle) > 2.45) return { angle, progress };
}
