import { MathUtils } from 'three';
import { sampleStride } from '../../engine/footing.ts';
import type { PlayerPose } from './players';

const { clamp, smoothstep } = MathUtils;
const { cos, sin, hypot } = Math;
type Travel = Pick<PlayerPose, 'vx' | 'vz' | 'yaw' | 'stride'>;
type Facing = Pick<PlayerPose, 'x' | 'z' | 'yaw'>;
export type BallPosition = { ballX: number; ballY: number; ballZ: number };

// Each foot takes the load for one quarter of the stride; alternate with flight.
export function runningContact(phase: number, cycle: number, pitch: number,
  foot = { phase: 0, travel: 0, swing: 0, stride: 0, load: 0 }) {
  sampleStride(phase, .25, foot);
  foot.load = foot.swing ? 0 : sin(foot.phase * 4 * Math.PI) ** 2;
  // An ankle rolls around the back of the heel on landing and the toe on push-off.
  const roll = (pitch < 0 ? .195 : -.09) * (1 - cos(pitch)) - .103 * sin(pitch);
  foot.stride = -.1 - foot.travel * cycle + roll * (1 - smoothstep(foot.swing, 0, .25));
  return foot;
}

// A planted foot travels backwards in the athlete's frame even when the
// athlete is looking downfield and moving backwards or across the court.
export function footwork(p: Travel, height: number, cadence: number, offset: number, braced: boolean) {
  const speed = hypot(p.vx, p.vz);
  if (speed < .18) return;
  const forward = (p.vx * cos(p.yaw) + p.vz * sin(p.yaw)) / speed;
  const amount = smoothstep(speed, .18, .76) * (braced ? 1 : 1 - smoothstep(forward, .25, .84));
  if (!amount) return;
  const across = (p.vz * cos(p.yaw) - p.vx * sin(p.yaw)) / speed;
  const cycle = (braced ? 1.1 : 1.55) * cadence;
  const phase = p.stride / (cycle * height) + offset;
  const weight = smoothstep(speed, .18, 1.18);
  return { forward, across, amount, phase, cycle, weight };
}

export function plant(step: NonNullable<ReturnType<typeof footwork>>, side: number) {
  const u = step.phase + (side < 0 ? .5 : 0), f = u - Math.floor(u);
  const sweep = step.cycle * step.weight * (f < .5 ? .25 - f : .5 * smoothstep(f, .5, 1) - .25);
  const lift = f < .5 ? 0 : step.weight * sin((f - .5) * 2 * Math.PI) ** 2;
  return { advance: sweep * step.forward, lateral: sweep * step.across, lift };
}

// Positive model Y rotation turns the face towards local -Z. When the ball
// crosses directly behind a runner, ease back to looking ahead, not a 180 snap.
export function sightline(p: Facing, ball: BallPosition, height: number) {
  const x = ball.ballX - p.x, z = ball.ballZ - p.z, distance = hypot(x, z);
  const along = x * cos(p.yaw) + z * sin(p.yaw), side = z * cos(p.yaw) - x * sin(p.yaw);
  const attention = smoothstep(distance, .24, 1.15) * (1 - smoothstep(distance, 16, 39));
  const facing = smoothstep(along / Math.max(.01, distance), -.99, -.54);
  const yaw = clamp(-Math.atan2(side, along), -1.16, 1.16) * facing * attention;
  const pitch = clamp(Math.atan2(ball.ballY - height * 1.76, distance), -.29, .76) * attention * facing;
  return { yaw, pitch };
}
