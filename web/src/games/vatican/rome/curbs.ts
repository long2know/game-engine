import { avenueAxis } from './sites.ts';

export const bayLength = 17.17, islandWidth = 2.68, islandHeight = .082;

// Use shared end stations rather than rotating the entire offset from the road
// centre. The latter leaves a half-metre gap on the outside of the bend.
export function islandSpan(side: number, z: number) {
  const start = z - bayLength / 2;
  const x0 = avenueAxis(start), x1 = avenueAxis(start + bayLength);
  const yaw = Math.atan2(x1 - x0, bayLength);
  const length = Math.hypot(x1 - x0, bayLength);
  // Let the two beds meet at their outside corner, even on a change of heading.
  function joint(from: number) {
    const other = Math.atan2(avenueAxis(from + bayLength) - avenueAxis(from), bayLength);
    return islandWidth / 2 * Math.tan(Math.abs(other - yaw) / 2);
  }
  const before = joint(start - bayLength), after = joint(start + bayLength);
  return { x: (x0 + x1) / 2 + side * 12.11, yaw, length, depth: length + before + after,
    offset: (after - before) / 2 };
}

interface Pavement {
  x: number; z: number; c: number; s: number; w: number; d: number; top: number;
}

// Same circular contact patch as World.Collider, including the narrow joints
// between the individually laid islands in previously generated scenery.
export function sidewalkHeight(surface: number, x: number, z: number, paving?: Pavement[]) {
  let y = surface;
  if (paving) for (const e of paving) {
    const u = x - e.x, v = z - e.z;
    const dx = Math.max(0, Math.abs(u * e.c - v * e.s) - e.w);
    const dz = Math.max(0, Math.abs(u * e.s + v * e.c) - e.d);
    if (dx * dx + dz * dz <= .015 ** 2 && e.top <= surface + .12 + 1e-6) y = Math.max(y, e.top);
  }
  return y;
}
