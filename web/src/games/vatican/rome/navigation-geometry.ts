import type { PlacedObject, Vec2 } from '../../../scene';
import { level } from '../route.ts';
import { grade } from './grade.ts';
import type { Town } from './plan';
import { crossings, inside } from './sites.ts';

function deck(x: number, z: number, pad = 0) {
  return crossings.some(({ west: a, east: b, halfWidth }) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], u = x - a[0], v = z - a[1];
    const t = Math.max(0, Math.min(1, (u * dx + v * dz) / (dx * dx + dz * dz)));
    return Math.hypot(u - t * dx, v - t * dz) <= halfWidth - pad;
  });
}

interface Barrier {
  x: number; z: number;
  c: number; s: number;
  w: number; d: number;
  quay?: boolean;
}

const cell = (x: number) => Math.floor(x / 16);
const key = (i: number, j: number) => i + j * 1024;

function index<T>(grid: Map<number, T[]>, item: T, x0: number, z0: number, x1: number, z1: number) {
  for (let j = cell(z0); j <= cell(z1); j++) for (let i = cell(x0); i <= cell(x1); i++) {
    const k = key(i, j), group = grid.get(k);
    if (group) group.push(item);
    else grid.set(k, [item]);
  }
}

export function roadGeometry(town: Town, objects: readonly PlacedObject[]) {
  const walls = new Map<number, Barrier[]>(), blocks = new Map<number, Vec2[][]>();
  const border = town.border.flat();
  const [west = [], east = []] = town.banks;
  const river = west.concat(east.slice().reverse());

  function outline(ring: Vec2[], quay = false) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x, z] = ring[i], [u, v] = ring[j], length = Math.hypot(u - x, v - z);
      if (length === 0) continue;
      const wall = { x: (x + u) / 2, z: (z + v) / 2, w: length / 2, d: 0,
        c: (u - x) / length, s: (v - z) / length, quay };
      index(walls, wall, Math.min(x, u), Math.min(z, v), Math.max(x, u), Math.max(z, v));
    }
  }
  outline(border);
  outline(river, true);
  for (const [, ...coords] of town.blocks) {
    const ring: Vec2[] = [];
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < coords.length; i += 2) {
      const x = coords[i], z = coords[i + 1];
      x0 = Math.min(x0, x); z0 = Math.min(z0, z);
      x1 = Math.max(x1, x); z1 = Math.max(z1, z);
      ring.push([x, z]);
    }
    index(blocks, ring, x0, z0, x1, z1);
    outline(ring);
  }
  for (const [x, z] of town.trees)
    index(walls, { x, z, c: 1, s: 0, w: .32, d: .32 }, x - .32, z - .32, x + .32, z + .32);

  // Collision placements are in world Y, while grade is relative to the
  // square. Keep street-level furniture and walls, not decks, curbs or roofs.
  for (const { at: [x, y, z], size, yaw = 0, solid, dynamicSolid, curb } of objects) {
    if (!solid || dynamicSolid || curb) continue;
    const floor = level.street + grade(town.terrain, x, z);
    if (y + size[1] / 2 <= floor + .001 || y - size[1] / 2 >= floor + 1.75) continue;
    const c = Math.cos(yaw), s = -Math.sin(yaw), w = size[0] / 2, d = size[2] / 2;
    const dx = Math.abs(w * c) + Math.abs(d * s), dz = Math.abs(w * s) + Math.abs(d * c);
    index(walls, { x, z, c, s, w, d }, x - dx, z - dz, x + dx, z + dz);
  }

  function land(p: Vec2) {
    return Number.isFinite(p[0]) && Number.isFinite(p[1]) && (!border.length || inside(border, ...p)) &&
      (!inside(river, ...p) || deck(p[0], p[1]));
  }

  function inBlock(p: Vec2) {
    return blocks.get(key(cell(p[0]), cell(p[1])))?.some(ring => inside(ring, ...p)) ?? false;
  }

  // Test the swept link, not just the sample points. In each wall's local
  // frame the separating axes are its two sides and the segment normal.
  function clear([x, z]: Vec2, [u, v]: Vec2, pad: number, departure = false) {
    const mx = (x + u) / 2, mz = (z + v) / 2, hx = (u - x) / 2, hz = (v - z) / 2;
    const margin = pad * Math.SQRT2;
    const i0 = cell(Math.min(x, u) - margin), i1 = cell(Math.max(x, u) + margin);
    const j0 = cell(Math.min(z, v) - margin), j1 = cell(Math.max(z, v) + margin);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const group = walls.get(key(i, j));
      if (group) for (const wall of group) {
        const dx = mx - wall.x, dz = mz - wall.z, { c, s } = wall;
        const a = dx * c + dz * s, b = dz * c - dx * s;
        const da = hx * c + hz * s, db = hz * c - hx * s;
        const w = wall.w + pad, d = wall.d + pad;
        if (Math.abs(a) > w + Math.abs(da) || Math.abs(b) > d + Math.abs(db) ||
            Math.abs(a * db - b * da) > w * Math.abs(db) + d * Math.abs(da)) continue;
        // A parked start can be closer to a post than the requested driving
        // margin. Allow only a move out of the margin on the same side.
        if (departure && Math.abs(a - da) <= w && Math.abs(b - db) <= d &&
          ((Math.abs(a - da) > wall.w && Math.abs(a + da) > w && (a - da) * da > 0) ||
          (Math.abs(b - db) > wall.d && Math.abs(b + db) > d && (b - db) * db > 0))) continue;
        if (wall.quay) {
          const t = db === 0 ? 0 : Math.max(-1, Math.min(1, -b / db));
          if (deck(mx + t * hx, mz + t * hz, pad)) continue;
        }
        return false;
      }
    }
    return true;
  }
  return { land, inBlock, clear };
}
