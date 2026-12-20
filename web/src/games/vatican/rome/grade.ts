import type { Town } from './plan';

type Grid = Town['terrain'];

export interface SteppedCourt {
  x: number; z: number; yaw: number; half: number; straight: number;
  radius: number; tread: number; rise: number; steps: number;
}

export function courtDepth(court: SteppedCourt, x: number, z: number) {
  const { yaw, half, straight, radius, tread, rise, steps } = court;
  const dx = x - court.x, dz = z - court.z, reach = half + straight + radius + tread * steps;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach) return 0;
  const c = Math.cos(yaw), s = Math.sin(yaw), along = s * dx + c * dz;
  if (along < 0) return 0;
  const r = Math.hypot(Math.max(0, Math.abs(c * dx - s * dz) - half), Math.max(0, along - straight));
  return rise * (steps - Math.max(0, Math.min(steps, 1 + Math.floor((r - radius) / tread))));
}

export function triangle(a: number, b: number, c: number, d: number, f: number, g: number) {
  return f + g <= 1 ? a + f * (b - a) + g * (c - a) : d + (1 - f) * (c - d) + (1 - g) * (b - d);
}

// Both levels use the diagonal of the rendered mesh and Simulation.HeightField.
export function settlement(grid: Grid, x: number, z: number) {
  const { detail, minX, minZ, spacing, columns } = grid;
  if (!detail) return 0;
  const { tiles, steps, offsets } = detail, width = (columns - 1) * tiles;
  const u = (x - minX) / spacing * tiles, v = (z - minZ) / spacing * tiles;
  if (u < 0 || u >= width || v < 0) return 0;
  const col = Math.floor(u), row = Math.floor(v), patch = offsets[row * width + col];
  if (!patch) return 0;
  const f = (u - col) * steps, g = (v - row) * steps, i = Math.floor(f), j = Math.floor(g);
  const at = (a: number, b: number) => a > 0 && a < steps && b > 0 && b < steps
    ? patch[(b - 1) * (steps - 1) + a - 1] : 0;
  return triangle(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), f - i, g - j) / 1000;
}

export function grade(grid: Grid, x: number, z: number) {
  const { minX, minZ, spacing, columns, heights } = grid;
  const u = Math.max(0, Math.min((x - minX) / spacing, columns - 1));
  const v = Math.max(0, Math.min((z - minZ) / spacing, heights.length / columns - 1));
  const col = Math.min(Math.floor(u), columns - 2), row = Math.min(Math.floor(v), heights.length / columns - 2);
  const i = row * columns + col;
  return triangle(heights[i], heights[i + 1], heights[i + columns], heights[i + columns + 1], u - col, v - row)
    + settlement(grid, x, z) - (grid.court ? courtDepth(grid.court, x, z) : 0);
}
