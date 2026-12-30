import * as THREE from 'three';
import { athleteBank, travelCurvature } from '../football/athlete-motion.ts';
import type { UniformStyle } from '../football/players';

export type Track = {
  x: number; z: number; vx: number; vz: number; stride: number; yaw: number;
  home: boolean; number: number; pose?: string;
};
type Play = { tick: number; hz: number; phase: string; players: readonly Track[] };

// Keep the filters on the immutable tick samples, not on a rendered player.
// A replay (even one starting mid-cut) then gets the same settle and recovery.
const motion = new WeakMap<Track, { distance: number; exertion: number; bank: number; pivot: number; brake?: number }>();
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const bursts = new Set(['jump', 'contest', 'dunk', 'layup', 'runner', 'rebound', 'tackle', 'dive', 'spike', 'check', 'dodge']);

export function recordMotion<T extends Play>(before: T, after: T, sport: UniformStyle): T {
  if (before === after || after.tick < before.tick) return after;
  const dt = (after.tick - before.tick) / after.hz;
  const metres = sport === 'football' ? .9144 : 1;
  for (let i = 0; i < after.players.length; i++) {
    const prev = before.players[i], p = after.players[i];
    if (p.number !== prev.number || p.home !== prev.home) continue;
    const last = motion.get(prev);
    if (!dt) {
      if (last) motion.set(p, last);
      continue;
    }
    // Play formations can reset the stride odometer without resting the team.
    const reset = p.stride < prev.stride;
    const distance = (last?.distance ?? prev.stride) + (reset ? p.stride : p.stride - prev.stride);
    const exertion = last?.exertion ?? 0;
    const pace = Math.hypot(p.vx, p.vz) * metres;
    const work = after.phase === 'live' ? Math.max(smoothstep(pace, .3, 7),
      p.pose && bursts.has(p.pose) ? .86 : 0) : 0;
    const continuous = !reset && before.phase === 'live' && after.phase === 'live';
    const target = continuous ? athleteBank({ vx: p.vx, vz: p.vz, curvature: travelCurvature(prev, p) }, sport) : 0;
    // Let the torso follow the play over a stationary base. A change of
    // direction while running is a cut, not a stepping half-turn.
    const angle = p.yaw - prev.yaw;
    const pivot = continuous && pace < 1 && prev.pose === p.pose
      ? clamp((last?.pivot ?? 0) + Math.atan2(Math.sin(angle), Math.cos(angle)), -.92, .92)
        * (1 - smoothstep(pace, .12, 1)) : 0;
    let brake: number | undefined;
    if (continuous && sport === 'basketball' && pace < 2.8 && (p.pose === 'move' || p.pose === 'ready')) {
      if (prev.pose === 'move' && prev.vx * Math.cos(prev.yaw) + prev.vz * Math.sin(prev.yaw) >= 2.8) brake = prev.stride;
      else brake = last?.brake;
    }
    motion.set(p, {
      distance, pivot, brake,
      exertion: lerp(exertion, work, 1 - Math.exp(-dt * (work > exertion ? 3 : .34))),
      bank: continuous ? lerp(last?.bank ?? 0, target, 1 - Math.exp(-dt * 9)) * smoothstep(pace, .4, 1.3) : 0,
    });
  }
  return after;
}

export function between(a: Play, b: Play, id: number, blend: number) {
  const prev = a.players[id], p = b.players[id];
  const from = motion.get(prev), to = motion.get(p);
  const turn = p.yaw - prev.yaw;
  const vx = lerp(prev.vx, p.vx, blend), vz = lerp(prev.vz, p.vz, blend);
  return {
    x: lerp(prev.x, p.x, blend), z: lerp(prev.z, p.z, blend), stride: lerp(prev.stride, p.stride, blend),
    vx, vz, speed: Math.hypot(vx, vz),
    yaw: prev.yaw + blend * Math.atan2(Math.sin(turn), Math.cos(turn)),
    seconds: lerp(a.tick, b.tick, blend) / b.hz,
    distance: lerp(from?.distance ?? prev.stride, to?.distance ?? p.stride, blend),
    exertion: lerp(from?.exertion ?? 0, to?.exertion ?? 0, blend),
    bank: lerp(from?.bank ?? 0, to?.bank ?? 0, blend),
    pivot: lerp(from?.pivot ?? 0, to?.pivot ?? 0, blend),
    brake: to?.brake,
  };
}

export function ink(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({ color, opacity, toneMapped: false, transparent: true, depthWrite: false });
}

export function ring(radius: number, width: number, color: number) {
  return new THREE.Mesh(new THREE.RingGeometry(radius - width, radius, 48).rotateX(-Math.PI / 2), ink(color, .97));
}
