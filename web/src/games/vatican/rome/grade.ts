import type { Town } from './plan';

type Grid = Town['terrain'];

function triangle(a: number, b: number, c: number, d: number, f: number, g: number) {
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
    + settlement(grid, x, z);
}
