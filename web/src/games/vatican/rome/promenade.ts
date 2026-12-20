import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import { point, sides, stem, up, workshop, type Yard } from '../piazza-stone';
import foliage from './forum/pino.webp';
import { grade, type Town } from './terrain';
import { nursery } from './tree-mesh';
import { needles, treeSurfaces } from './tree-surfaces';

async function embankment(w: Yard, town: Town, trees: Vec2[], pause?: () => Promise<void>) {
  const { s, b, m } = w, glass = s.finish('glass', '#f8ddb1');
  let serial = 0;
  for (const [side, bank] of town.banks.entries()) {
    for (let i = 1; i < bank.length; i++) {
      const [a, c] = bank[i - 1], [u, v] = bank[i];
      const length = Math.hypot(u - a, v - c), yaw = Math.atan2(c - v, u - a);
      const p = point([a, 0, c], yaw);
      const stations = Math.ceil(length / 14);
      for (let j = 0; j < stations; j++) {
        const [x, , z] = p(length * (j + .5) / stations, 0, (side ? -1 : 1) * 2.37);
        if (z > 1530 || x < -910 || Math.abs(z - 942) < 21 || (x < -48 && x > -202 && Math.abs(x + z - 645) < 29)
          || (x < -251 && x > -301 && z < 780)) continue;
        if (j % 2 === 0) trees.push([x, z]);
        else {
          if (pause && serial % 4 === 0) await pause();
          const y = grade(town.terrain, x, z), q = point([x, y, z], yaw);
          b.turned(m.iron, q(0, 0), up, [[.244, 0], [.21, .334], [.128, .532], [.069, 4.2], [.169, 4.356]], 8);
          s.solid(`Tevere / lamp ${++serial}`, [x, y + 2.33, z], [.392, 4.66, .392]);
          for (const d of sides) {
            stem(b, m.iron, q(0, 3.612), q(d * .562, 4.242), .052);
            b.cylinder(glass, q(d * .562, 4.523), .229, .556, up, 6, .135);
            b.cylinder(m.iron, q(d * .562, 4.886), .05, .206, up, 6, .292);
          }
        }
      }
    }
  }
  if (pause) await pause();
  b.finish(s.root, 'Roma / lampioni del Lungotevere');
}

async function grove(s: Studio, town: Town, trees: Vec2[], pause?: () => Promise<void>) {
  const random = seed(1583);
  const [map, { wood, alphaMap }] = await Promise.all([
    new THREE.TextureLoader().loadAsync(foliage), treeSurfaces(s.high, pause),
  ]);
  map.colorSpace = THREE.SRGBColorSpace;
  const leaves = needles(map, alphaMap);
  const batch = nursery(s.high, wood, leaves);
  const areas = new Map<number, Vec2[]>();
  for (const p of trees) {
    const k = Math.floor(p[0] / 270) * 100 + Math.floor(p[1] / 270);
    if (!areas.has(k)) areas.set(k, []);
    areas.get(k)!.push(p);
  }
  let serial = 0;
  for (const area of areas.values()) {
    if (pause) await pause();
    const { trunks, branches, crowns, plant } = batch(area.length);
    for (const [x, z] of area) {
      const y = grade(town.terrain, x, z), pine = z > 2000 || random() < .31;
      const h = (pine ? 12 : 9) + random() * 5, fork = h * (pine ? .64 : .37);
      const r = h * .023;
      s.solid(`Roma / tree ${++serial}`, [x, y + fork * .5, z], [r * 1.66, fork, r * 1.66]);
      // Keep the original collider stream: five widths, four offset/height
      // pairs and 25 twist/lift pairs. The new meshes use local street seeds.
      for (let i = 0; i < 5 + 4 * 2 + 25 * 2; i++) random();
      plant(x, y, z, h, fork, r, pine);
    }
    s.root.add(trunks, branches, crowns);
  }
  // Clumps on the grassy flanks of the Celio and Oppio, behind the two
  // carriageways. Keep these outside the avenue's placement random stream.
  const park = seed(4215);
  for (const [x, z, width, depth] of [
    [-1541, 2949, 31, 14], [-1550, 2987, 34, 16], [-1567, 3065, 63, 26],
    [-1538, 3110, 43, 39], [-1566, 3174, 58, 33], [-1153, 3214, 39, 26],
    [-1184, 3258, 19, 28], [-1145, 3342, 49, 26],
  ]) {
    const count = Math.round(width * depth / 65);
    const { trunks, branches, crowns, plant } = batch(count);
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + park() * .31, radius = Math.sqrt((i + .38) / count);
      const u = x + width * radius * Math.cos(a), v = z + depth * radius * Math.sin(a);
      const pine = park() < .27, h = (pine ? 13.4 : 5.6) + park() * 6.1;
      const y = grade(town.terrain, u, v), r = h * .021;
      const fork = h * (pine ? .63 : .29);
      s.solid(`Roma / tree ${++serial}`, [u, y + fork * .5, v], [r * 1.66, fork, r * 1.66]);
      plant(u, y - .14, v, h, fork, r, pine);
    }
    s.root.add(trunks, branches, crowns);
  }
  // Shorter stands grow in the open strips between the hillside roads.
  // Keep their placement stream separate from the mapped tree trunks.
  for (const [x, z, width, depth] of [
    [-1590, 3118, 34, 48], [-1501, 3149, 27, 32], [-1521, 3059, 22, 14],
    [-1495, 3098, 18, 25], [-1495, 3185, 12, 7], [-1568, 3036, 21, 9],
    [-1214, 3209, 14, 39], [-1162, 3263, 26, 9], [-1149, 3091, 7, 9],
  ]) {
    const count = Math.round(width * depth / 27);
    const { trunks, branches, crowns, plant } = batch(count);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + .42 * park(), r = Math.sqrt((i + .3) / count);
      const u = x + width * r * Math.cos(a), v = z + depth * r * Math.sin(a);
      const h = 2.63 + 5.58 * park() ** 2 + 1.63 * Math.sin(a + .38) ** 2;
      const y = grade(town.terrain, u, v), radius = .033 * h;
      s.solid(`Roma / tree ${++serial}`, [u, y + .15 * h, v], [radius * 1.66, .3 * h, radius * 1.66]);
      plant(u, y - .113, v, h, .275 * h, radius, false);
    }
    s.root.add(trunks, branches, crowns);
  }
  return { leaves, batch };
}

export async function promenade(s: Studio, town: Town, pause?: () => Promise<void>) {
  const w = workshop(s), trees = [...town.trees];
  await embankment(w, town, trees, pause);
  for (let j = 0; j < 27; j++) {
    const x = -777 - j * 15.84, z = 2365 + j * 21.037;
    if (j % 9 !== 3) trees.push([x - 12, z - 8]);
    if (j > 8) trees.push([x + 12, z + 8]);
  }
  for (let i = 0; i < 22; i++) {
    trees.push([-1404 + 2.18 * Math.sin(i), 2440 + 20.2 * i]);
    trees.push([-1467 - 2.41 * i, 3022 + 10.7 * i]);
    if (i % 2) trees.push([-1216 - 2.25 * i, 3036 + 12.47 * i]);
  }
  for (let i = 0; i < 10; i++) {
    trees.push([-1214 - i * 15.2, 2386 + 4.14 * i]);
    trees.push([-1224 - i * 14.86, 2341 + 18.05 * i]);
    trees.push([-1360 + Math.cos(i * 2.7) * 11, 2424 + i * 12.78]);
  }
  return grove(s, town, trees, pause);
}
