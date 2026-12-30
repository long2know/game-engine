import { MathUtils } from 'three';
import { sampleBlink, sampleBreath, type Breath } from '../../engine/living-body.ts';
import { footwork } from '../football/athlete-motion.ts';
import type { Frame, Punch } from './match';

const { clamp, lerp, smoothstep } = MathUtils;
const { sin, cos, atan2, hypot } = Math;
const breath: Breath = { chest: 0, shoulders: 0, exhale: 0, effort: 0 };

function pulse(t: number, peak: number, hold: number, end: number) {
  return smoothstep(t, 0, peak) * (1 - smoothstep(t, hold, end));
}

// Sample the simulation's clock, including the strike's actual contact tick.
// No animation mixer has to catch up after a pause, cut or replay seek.
export function sample(a: Frame, b: Frame, id: number, t: number, reduced: boolean) {
  const old = a.players[id], p = b.players[id], other = b.players[1 - id];
  const x = lerp(old.x, p.x, t), z = lerp(old.z, p.z, t);
  const vx = lerp(old.vx, p.vx, t), vz = lerp(old.vz, p.vz, t), stride = lerp(old.stride, p.stride, t);
  const yaw = old.yaw + t * atan2(sin(p.yaw - old.yaw), cos(p.yaw - old.yaw));
  const tick = lerp(a.tick, b.tick, t), { pose } = p;
  const local = old.pose === pose && old.poseTick <= p.poseTick ? lerp(old.poseTick, p.poseTick, t) : p.poseTick;
  const progress = clamp(local / Math.max(p.duration, 1), 0, 1);
  const distance = hypot(other.x - p.x, other.z - p.z);
  const reach = smoothstep(distance, 1.05, 1.41), close = 1 - smoothstep(distance, .74, 1.07);
  const intro = b.phase === 'ready';
  const age = b.impactTick < 0 ? Infinity : (tick - b.impactTick) / b.hz;
  const struck = b.attacker === id && age < .32;
  // A knockdown replaces the attacker's pose on the very frame of contact.
  // Keep the strike through its recovery while the standing fighter retreats.
  const finish = struck && b.phase === 'count';
  const shot: Punch = finish ? b.punch : pose === 'jab' || pose === 'cross' || pose === 'hook' || pose === 'uppercut' ? pose : 'none';
  const hook = shot === 'hook', uppercut = shot === 'uppercut', jab = shot === 'jab';
  const side = finish ? (hook || jab ? -1 : 1) : p.side;
  const body = finish ? b.body : p.body;
  const fire = finish ? 1 : local / Math.max(1, p.contact);
  const retract = finish ? age / .32 : (local - p.contact) / Math.max(1, p.duration - p.contact);
  const load = shot === 'none' ? 0 : pulse(fire, jab ? .21 : .36, .41, .88);
  const extend = shot === 'none' ? 0 : smoothstep(fire, jab ? .11 : .28, 1) * (1 - smoothstep(retract, .035, .99));
  const turn = shot === 'none' ? 0 : smoothstep(fire, .17, .92) * (1 - smoothstep(retract, .1, 1));
  const impact = struck && shot === b.punch && fire >= .98 ? b.impact : 'none';

  const guard = lerp(old.guard, p.guard, t), lowGuard = body && pose === 'guard' ? guard : 0;
  const block = b.attacker === 1 - id && b.impact === 'block' ? pulse(age, .052, .069, .24) : 0;
  const slip = pose === 'slip' ? pulse(progress, .19, .55, 1) : 0;
  const hurt = pose === 'hurt' || pose === 'down' ? pulse(progress, .19, .23, pose === 'down' ? .57 : 1) * (.46 + .54 * b.power) : 0;
  const win = pose === 'win', lose = pose === 'lose';
  const rest = b.phase === 'break' || (b.phase === 'count' && id !== b.down) || b.result === 'draw';
  const relax = lose ? 1 : rest ? .63 * (1 - turn) : 0;
  const stamina = lerp(old.stamina, p.stamina, t), tired = 1 - smoothstep(stamina, 4, 51);
  const step = footwork({ vx, vz, stride, yaw }, 1, .67, .04, true);
  const down = pose === 'down', rise = pose === 'rise';
  const drop = down ? smoothstep(progress, .08, .77) : rise ? 1 - smoothstep(progress, .36, .98) : 0;
  const flat = down ? smoothstep(progress, .27, .92) : rise ? 1 - smoothstep(progress, .04, .57) : 0;
  const legs = down ? smoothstep(progress, .15, .96) : rise ? 1 - smoothstep(progress, .08, .72) : 0;
  const sit = rise ? pulse(progress, .46, .55, .95) : 0;
  const settling = down && !reduced ? pulse(progress - .8, .11, .12, .2) : 0;

  // Keep the simulation clock even at a stoppage. Copy the channels before
  // sampling the opponent into the same scratch object.
  const seconds = tick / b.hz, seed = id ? .79 : .29;
  const activity = Math.max(.2 * guard, .65 * (step?.weight ?? 0), load, turn, slip, sit);
  const effort = lerp(1, activity, stamina / 100);
  const { chest, shoulders, exhale } = sampleBreath(seconds, seed, stride, effort, breath);
  const blink = sampleBlink(seconds, seed);
  const idle = reduced ? 0 : 1 - Math.max(extend, block, slip, hurt, drop, sit);
  const sway = step ? idle * .64 * step.weight * sin(step.phase * 2 * Math.PI) : 0;
  const bounce = step ? idle * step.weight * sin(step.phase * 4 * Math.PI) : 0;
  return { x, z, yaw, shot, jab, hook, uppercut, side, body, load, extend, turn, impact, reach, close, intro, guard,
    lowGuard, block, slip, hurt, win, lose, relax, tired, step, sway, bounce, drop, flat, legs, sit, settling,
    chest: idle * chest, shoulders: idle * shoulders, exhale: idle * exhale, effort: breath.effort, blink: idle * blink };
}
export type Pose = ReturnType<typeof sample>;
