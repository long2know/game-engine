import type { Vec2 } from '../../../scene';
import type { SteppedCourt } from './grade';
import { offset, trevi } from './sites.ts';

// Piazza di Trevi: the straight run faces the centre of Palazzo Poli.
// The corners sweep back into the two narrow streets alongside it.
export const court: SteppedCourt = {
  x: trevi.x, z: trevi.z, yaw: trevi.turn, half: 8.8, straight: 13.55,
  radius: 9.02, tread: .36, rise: .15, steps: 10,
};
export const drop = court.steps * court.rise;
export const poolLevel = .484;
export const copingRadius = 6.73;
export const copingWidth = .67;
export const streetRadius = court.radius + (court.steps - 1) * court.tread;
export const sections = 72;
export const ledges = [1, 4, 7] as const;

// Traverse the left flank, curved corners, front straight and right flank,
// in that order. The same sections define the coping, water and steps.
export function station(radius: number, index: number): Vec2 {
  const { half, straight } = court;
  const i = Math.min(index, sections - index), side = index < sections / 2 ? -1 : 1;
  if (i <= 12) return [side * (half + radius), straight * i / 12];
  if (i >= 28) return [side * half * (36 - i) / 8, straight + radius];
  const a = (i - 12) * Math.PI / 32;
  return [side * (half + radius * Math.cos(a)), straight + radius * Math.sin(a)];
}

export function contour(radius: number) {
  return Array.from({ length: 2 * sections + 1 }, (_, i) => station(radius, i / 2));
}

// Replace only the DEM cells touched by the opening, at both detail levels.
export function streetCut({ minX, minZ, spacing }: { minX: number; minZ: number; spacing: number }) {
  const rim = contour(streetRadius + .18).map(([x, z]) => offset(trevi, x, z));
  const xs = rim.map(([x]) => (x - minX) / spacing), zs = rim.map(([, z]) => (z - minZ) / spacing);
  const left = Math.floor(Math.min(...xs)), right = Math.ceil(Math.max(...xs));
  const top = Math.floor(Math.min(...zs)), bottom = Math.ceil(Math.max(...zs));
  return { left, right, top, bottom, rim };
}
