import { triangle } from '../grade.ts';
import type { Site } from './express-plan';

const right = [0, 3, 4, 6, 9];
for (let x = 10; x < 769; x += x < 34 ? 1.5 : x < 113 ? 4 : x < 286 ? 9 : x < 505 ? 16 : 26)
  right.push(x);
export const sections = right.slice(1).reverse().map(x => -x).concat(right);
export const rowSpacing = (high: boolean) => high ? 3 : 4;
export const tread = .31;
export const apronDepth = 1.83;
export interface Footing { top: number; bottom: number; steps: number; riser: number }

// The rail mesh's rows run in increasing Z, hence decreasing route metres.
// Sample the actual two triangles, not the smooth DEM between their vertices.
export function meshSampler(vertex: (column: number, m: number) => number, high: boolean) {
  const step = rowSpacing(high);
  return (x: number, m: number) => {
    let l = 0, r = sections.length - 1;
    while (r - l > 1) {
      const i = (l + r) >> 1;
      if (sections[i] > x) r = i;
      else l = i;
    }
    const a = sections[l], b = sections[r], start = Math.ceil(m / step) * step, end = start - step;
    return triangle(vertex(l, start), vertex(r, start), vertex(l, end), vertex(r, end),
      (x - a) / (b - a), (start - m) / step);
  };
}

export function groundSampler(height: (x: number, m: number) => number, high: boolean) {
  return meshSampler((i, m) => height(sections[i], m), high);
}

// A level doorway is not enough on a rotated footprint: a triangle from the
// neighbouring terrace can still run through the flank. Fit a masonry skirt
// to the high and low extremes on both meshes, keeping one floor elevation.
export function foundations(height: (x: number, m: number) => number, clear: (x: number, m: number) => boolean) {
  const samples = new Map<number, number>();
  function vertex(x: number, m: number) {
    const key = m * 4096 + x * 2;
    let y = samples.get(key);
    if (y === undefined) {
      y = height(x, m);
      samples.set(key, y);
    }
    return y;
  }
  const fine = groundSampler(vertex, true), coarse = groundSampler(vertex, false);
  return ({ m, x, w, d, c, s, base, kind }: Site): Footing => {
    let floor = base, bottom = base;
    function probe(u: number, v: number) {
      const a = x + c * u + s * v, b = m + s * u - c * v;
      const y = fine(a, b), z = coarse(a, b);
      floor = Math.max(floor, y, z);
      bottom = Math.min(bottom, y, z);
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= w; i++) probe(i - w / 2, sign * d / 2);
      for (let i = 1; i < d; i++) probe(sign * w / 2, i - d / 2);
    }
    const apron = d / 2 + apronDepth;
    const fall = base - fine(x + s * (apron + 6), m - c * (apron + 6));
    for (const u of [-w / 2 - 1, 0, w / 2 + 1]) {
      const a = x + c * u + s * apron, b = m + s * u - c * apron;
      bottom = Math.min(bottom, fine(a, b), coarse(a, b));
    }
    const rise = Math.max(floor - base, Math.min(1.65, .57 * Math.max(0, fall)));
    const top = base + rise + .14;
    // Only open the parapet if the flight can reach a landing on both
    // meshes. Steeper banks take their access from uphill instead.
    let steps = 0, riser = 0;
    if (top - base >= .33 && kind !== 'shed') for (let i = 1; i <= 12; i++) {
      const v = apron + tread * i, a = x + s * v, b = m - c * v;
      if (!clear(a, b)) break;
      const y = fine(a, b), z = coarse(a, b);
      const drop = top - Math.max(y, z);
      if (drop < 0) break;
      if (drop > .1 * i && top - Math.min(y, z) <= .195 * i && Math.abs(y - z) < .16) {
        steps = i;
        riser = drop / i;
        break;
      }
    }
    return { top, bottom: bottom - .57, steps, riser };
  };
}
