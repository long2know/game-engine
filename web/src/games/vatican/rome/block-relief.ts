import type { Rect } from '../museums-paint';
import type { Town } from './plan';
import { bridgeLoop, cityGuide, corso, muratte, pilgrimage, sacra } from './route.ts';

// Spend the extra vertices on the approaches people see on foot and from
// the bus. The index is discarded after construction; no per-frame search.
export function closeFronts(town: Town, high: boolean) {
  const pitch = high ? 21 : 13, cells = new Set<number>();
  const key = (x: number, z: number) => Math.floor(x / pitch) * 1024 + Math.floor(z / pitch);
  function mark(x: number, z: number) {
    const k = key(x, z);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cells.add(k + i * 1024 + j);
  }
  const { stops, views, viewpoints } = cityGuide(0);
  for (const { eye } of [...stops, ...views, ...viewpoints]) mark(eye[0], eye[2]);
  for (const path of [pilgrimage, muratte, corso, bridgeLoop, sacra, ...town.busways.map(b => b.path)]) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1], dx = path[i][0] - x, dz = path[i][1] - z;
      const n = Math.max(1, Math.ceil(2 * Math.hypot(dx, dz) / pitch));
      for (let j = 0; j <= n; j++) mark(x + dx * j / n, z + dz * j / n);
    }
  }
  return (x: number, z: number) => cells.has(key(x, z));
}

// Whole bays and storeys, rather than squeezing four windows onto a two
// metre corner. These boundaries follow the crops of borgo and palazzi.
export const photographs = [
  { x: 6, y: 8, w: 500, h: 514, panes: [71, 199, 326, 446], sill: 505, width: 63 },
  { x: 518, y: 8, w: 500, h: 514, panes: [633, 849], sill: 505, width: 102 },
  { x: 1030, y: 8, w: 500, h: 439, panes: [1098, 1186, 1285, 1358, 1428, 1503], sill: 410, width: 44 },
  { x: 0, y: 4, w: 974, h: 580, panes: [131, 390, 623, 756, 913], sill: 536, width: 79 },
  { x: 974, y: 4, w: 850, h: 580, panes: [1033, 1150, 1234, 1388, 1493, 1636, 1767], sill: 536, width: 76 },
];
export const shuttersRow = { x: 0, y: 0, w: 1024, h: 1024, panes: [128, 384, 640, 896], sill: 969, width: 136 };

const cuts = [
  [[0, 260, 510, 770, 1024], [0, 376, 635, 1024]],
  [[0, 512, 1024], [0, 218, 504, 819, 1024]],
  [[0, 233, 417, 595, 746, 897, 1024], [0, 341, 644, 1024]],
  [[0, 268, 529, 727, 873, 1024], [0, 303, 645, 1024]],
  [[0, 141, 276, 405, 554, 701, 862, 1024], [0, 303, 645, 1024]],
];
const regular = [0, 256, 512, 768, 1024];

export function upperCrop(slot: number, width: number, height: number, address: number): Rect {
  const [x, y] = cuts[slot] ?? [regular, regular];
  const cols = Math.min(x.length - 1, Math.max(1, Math.round(width / (slot === 1 ? 6 : 3.52))));
  const rows = Math.min(y.length - 1, Math.max(1, Math.round(height / 3.71)));
  const start = address % (x.length - cols), top = y[y.length - 1 - rows];
  return [x[start] + 4, top + 4, x[start + cols] - x[start] - 8, 1016 - top];
}

// In pixels of the 512-square *destination*, including the different
// pavement crops. The arch of the palazzo portal is inside its stone frame.
export interface Opening {
  left: number; right: number; top: number; bottom: number; depth: number; spring?: number;
}
const shop = { left: 22, right: 490, top: 87, bottom: 486, depth: .127 };
const grille = { left: 176, right: 336, top: 64, bottom: 288, depth: .143 };
const cutsAtStreet: Record<number, Opening> = {
  14: { left: 19, right: 493, top: 17, bottom: 494, depth: .103 },
  16: { left: 110, right: 406, top: 124, spring: 221, bottom: 498, depth: .188 },
  17: { left: 148, right: 366, top: 165, spring: 253, bottom: 500, depth: .19 },
  18: { left: 96, right: 357, top: 145, bottom: 328, depth: .066 },
  20: grille, 21: grille,
  22: { left: 159, right: 354, top: 140, spring: 236, bottom: 508, depth: .208 },
  23: { left: 182, right: 330, top: 82, bottom: 276, depth: .111 },
};
export const openingFor = (slot: number): Opening | undefined => slot >= 8 && slot < 14 ? shop : cutsAtStreet[slot];

type Place = (x: number, y: number, depth: number, u: number, v: number, shade: number) => number;

// The wall, the returns and the recessed backing are one continuous opaque
// mesh. Split vertices at the lip so a sunlit jamb doesn't smooth into the wall.
export function reveal(o: Opening, floor: number, high: boolean, triangles: number[], place: Place) {
  const { left, right, top, bottom, spring, depth } = o;
  const points = [[left, bottom, 4, floor]];
  const steps = spring ? (high ? 10 : 6) : 1;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * i / steps;
    const x = left + (right - left) * (.5 - .5 * Math.cos(a));
    const y = spring ? spring - (spring - top) * Math.sin(a) : top;
    points.push([x, y, i === 0 ? 4 : i === steps ? 508 : x, 4]);
  }
  points.push([right, bottom, 508, floor]);
  const count = points.length;
  const rim = (x: number, y: number, du: number, dv: number) => {
    const d = Math.hypot(du, dv);
    return [
      place(x, y, 0, x + 10 * du / d, y + 10 * dv / d, .93),
      place(x, y, depth, x + 2 * du / d, y + 2 * dv / d, .57),
    ];
  };
  const ring = points.map(([x, y, u, v]) => {
    // Share the soffit along the ellipse, but keep square mitres sharp.
    const curve = spring ? rim(x, y, (x - (right + left) / 2) / ((right - left) / 2) ** 2,
      Math.min(0, y - spring) / (spring - top) ** 2) : undefined;
    return { outer: place(u, v, 0, u, v, 1), lip: place(x, y, 0, x, y, 1),
      back: place(x, y, depth, x, y, .97), curve };
  });
  for (let i = 0; i < count; i++) {
    if (i > 1) triangles.push(ring[0].back, ring[i].back, ring[i - 1].back);
    // The existing threshold stone runs right under the door leaves.
    if (i === count - 1 && floor === bottom) break;
    const j = (i + 1) % count, p = ring[i], q = ring[j];
    triangles.push(p.outer, p.lip, q.lip, p.outer, q.lip, q.outer);
    const [x, y] = points[i], [a, b] = points[j];
    const [k, l] = p.curve ?? rim(x, y, b - y, x - a);
    const [n, m] = q.curve ?? rim(a, b, b - y, x - a);
    triangles.push(k, l, m, k, m, n);
  }
}
