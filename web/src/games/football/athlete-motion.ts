import { MathUtils } from 'three';
import { sampleStride, turnBank } from '../../engine/footing.ts';
import type { PlayerPose, UniformStyle } from './players';

const { clamp, smoothstep } = MathUtils;
const { cos, sin, hypot } = Math;
type Velocity = Pick<PlayerPose, 'vx' | 'vz'>;
type Motion = Velocity & { stride: number };
type Travel = Motion & { yaw: number };
type Facing = Pick<PlayerPose, 'x' | 'z' | 'yaw'>;
export type BallPosition = { ballX: number; ballY: number; ballZ: number };

// The root faces +X with +Z to its right. Project the interpolated velocity,
// not the facing angle or a delta from the previous rendered frame.
export function athleteTravel(p: Velocity & { yaw: number }, out = { speed: 0, forward: 0, across: 0 }) {
  const speed = hypot(p.vx, p.vz);
  const c = cos(p.yaw), s = sin(p.yaw);
  out.speed = speed;
  out.forward = speed > .18 ? (p.vx * c + p.vz * s) / speed : 0;
  out.across = speed > .18 ? (p.vz * c - p.vx * s) / speed : 0;
  return out;
}

// Signed curvature in simulation units from two adjacent snapshots. Stops,
// reversals and play resets aren't arcs, even if facing changes sharply.
export function travelCurvature(prev: Motion, p: Motion) {
  const distance = p.stride - prev.stride;
  const dot = prev.vx * p.vx + prev.vz * p.vz;
  if (distance <= .0001 || distance > 1.5 || dot <= 0) return 0;
  return Math.atan2(prev.vz * p.vx - prev.vx * p.vz, dot) / distance;
}

export function athleteBank(p: Velocity & { curvature?: number; lift?: number }, sport: UniformStyle) {
  if (!p.curvature || sport === 'hockey' || (p.lift ?? 0) > 0) return 0;
  const scale = sport === 'football' ? .9144 : 1;
  const speed = hypot(p.vx, p.vz) * scale;
  // Engine curvature and bank are left-positive; the rig rolls right about +X.
  return speed < .7 ? 0 : clamp(-turnBank(speed, p.curvature / scale), -.43, .43);
}

// Each foot takes the load for one quarter of the stride; alternate with flight.
export function runningContact(phase: number, cycle: number, pitch: number,
  foot = { phase: 0, travel: 0, swing: 0, stride: 0, lateral: 0, load: 0 }, travel?: ReturnType<typeof athleteTravel>) {
  sampleStride(phase, .25, foot);
  foot.load = foot.swing || (travel && travel.speed <= .18) ? 0 : sin(foot.phase * 4 * Math.PI) ** 2;
  // An ankle rolls around the back of the heel on landing and the toe on push-off.
  const roll = (pitch < 0 ? .195 : -.09) * (1 - cos(pitch)) - .103 * sin(pitch);
  const sweep = -foot.travel * cycle;
  foot.stride = -.1 + sweep * (travel?.forward ?? 1) + roll * (1 - smoothstep(foot.swing, 0, .25));
  foot.lateral = travel?.across ? sweep * travel.across : 0;
  return foot;
}

// A planted foot travels backwards in the athlete's frame even when the
// athlete is looking downfield and moving backwards or across the court.
export function footwork(p: Travel, height: number, cadence: number, offset: number, braced: boolean,
  travel = athleteTravel(p)) {
  const { speed, forward, across } = travel;
  const amount = smoothstep(speed, .18, .76) * (braced ? 1 : 1 - smoothstep(forward, .25, .84));
  if (!amount) return;
  const cycle = (braced ? 1.1 : 1.55) * cadence;
  const phase = p.stride / (cycle * height) + offset;
  const weight = smoothstep(speed, .18, 1.18);
  return { forward, across, amount, phase, cycle, weight };
}

export function plant(step: NonNullable<ReturnType<typeof footwork>>, side: number) {
  const { travel, swing } = sampleStride(step.phase + (side < 0 ? .5 : 0), .5, shuffle);
  const sweep = -step.cycle * step.weight * travel;
  const lift = step.weight * sin(swing * Math.PI) ** 2;
  return { advance: sweep * step.forward, lateral: sweep * step.across, lift };
}

const shuffle = { phase: 0, travel: 0, swing: 0 };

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
