import { seed } from '../museums-paint';
import { views } from '../route';
import type { Town } from './plan';
import { avenueAxis, castel, cityEdge, colosseum, navona, pantheon, streetSeed, trevi, venezia, type Site } from './sites';
import { court, streetCut } from './trevi-plan';

// Keep the surveyed grade under the level, individually modeled footprints,
// including the river crossings and the lift-off from the shared pavement.
export function streetSurface(x: number, z: number, pad = 0) {
  if (z < cityEdge + 7 + pad || (x < -884 + pad && z > 2270 - pad &&
    x > -1700 - pad && z < 2866 + pad)) return false;
  const near = (site: Site, w: number, d: number) => {
    const u = x - site.x, v = z - site.z, c = Math.cos(site.turn), s = Math.sin(site.turn);
    return Math.abs(u * c - v * s) < w + pad && Math.abs(u * s + v * c) < d + pad;
  };
  if (near(navona, 131, 26) || near(pantheon, 43, 34) || near(trevi, 26, 27) ||
      near(venezia, 82, 84) || near(colosseum, 94, 115) || near(castel, 92, 102)) return false;
  if (x > -133 - pad && x < 38 + pad && Math.abs(z - 939) < 14 + pad) return false;
  if (x > -175 - pad && x < -67 + pad && Math.abs(x + z - 645) < 19 + pad) return false;
  if (x > -294 - pad && x < -260 + pad && z > 633 - pad && z < 753 + pad) return false;
  return true;
}

// Sparse sub-grids are in signed millimetres. Damage follows actual lanes;
// these centimetre-scale depressions are not observations from the 10 m DEM.
export function streetTerrain({ terrain, roads }: Town): Town['terrain'] {
  const { minX, minZ, spacing, columns, heights } = terrain;
  const tiles = 4, steps = 10, span = spacing / tiles, width = (columns - 1) * tiles;
  const offsets: Record<number, number[]> = {};
  const cut = streetCut(terrain);
  function patch(x: number, z: number) {
    const u = Math.floor((x - minX) / span), v = Math.floor((z - minZ) / span);
    if (u < 0 || u >= width || v < 0 || v >= (heights.length / columns - 1) * tiles) return;
    if (u >= cut.left * tiles && u < cut.right * tiles && v >= cut.top * tiles && v < cut.bottom * tiles) return;
    const index = u + width * v;
    if (offsets[index]) return;
    const cx = minX + (u + .5) * span, cz = minZ + (v + .5) * span;
    if (!streetSurface(cx, cz, 2) || views.some(p => Math.abs(p.eye[0] - cx) < 2 && Math.abs(p.eye[2] - cz) < 2)) return;
    if (cz < 769) {
      const distance = Math.abs(cx - avenueAxis(cz));
      if (Math.abs(distance - 4.71) < 1.6 || (distance > 4 && distance < 15)) return;
    }
    const random = seed(Math.imul(index, 0x9e3779b1));
    const dx = 4 + random() * 2, dz = 4 + random() * 2, angle = random() * Math.PI;
    const radius = 1.12 + 2.43 * random(), squash = .48 + .52 * random();
    const c = Math.cos(angle) / radius, s = Math.sin(angle) / radius;
    const depth = random() < .24 ? 11 + 16 * random() : -19 - 28 * random();
    const values = [];
    for (let j = 1; j < steps; j++) for (let i = 1; i < steps; i++) {
      const a = i - dx, b = j - dz;
      const r = Math.hypot(a * c - b * s, (b * c + a * s) / squash) * (.83 + .33 * random());
      const bed = depth * Math.max(0, 1 - r * r) ** 2;
      const rim = Math.max(0, 1 - Math.abs(r - 1) * 2.2) * (3 + 9 * random());
      const loose = (random() - .5) * Math.max(0, 1.6 - r) * 7;
      values.push(Math.round(bed + rim + loose));
    }
    offsets[index] = values;
  }
  for (const [, ...points] of roads) {
    const choose = seed(streetSeed(points[0], points[1]) ^ 1371);
    let next = 3 + choose() * 13;
    for (let i = 2; i < points.length; i += 2) {
      const x = points[i - 2], z = points[i - 1], dx = points[i] - x, dz = points[i + 1] - z;
      const length = Math.hypot(dx, dz);
      while (next < length) {
        const side = (choose() - .5) * 3.6;
        patch(x + (dx * next + dz * side) / length, z + (dz * next - dx * side) / length);
        next += 5 + 17 * choose();
      }
      next -= length;
    }
  }
  // On the broad dual carriageway the mapped centreline misses the wheel tracks.
  const choose = seed(1371);
  for (let z = 305; z < 755; z += 7 + choose() * 17) {
    patch(avenueAxis(z) + (choose() - .5) * 5.5, z);
  }
  return { ...terrain, court, detail: { tiles, steps, offsets } };
}
