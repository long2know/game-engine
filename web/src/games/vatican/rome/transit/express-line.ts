import * as THREE from 'three';
import { seed } from '../../museums-paint';
import { point } from '../../piazza-stone';
import type { CommonSurfaces } from '../../surfaces';
import { expressBuildings } from './express-buildings';
import { apronDepth, tread } from './express-ground';
import { landscape, type ExpressMap } from './express-land';
import { sceneryBatch } from './express-mesh';
import { waitingPassengers } from './express-passengers';
import {
  airportJunction, localRoad, motorway, railPlan, shore, span, stationZ, terminus, type RailPlan, type Site,
} from './express-plan';
import { groves, type Grove } from './express-plants';
import { sights } from './express-sights';
import { expressStructures } from './express-structures';
import { boundary, sleepers } from './express-structures-paint';
import { platforms } from './layout';

const { abs, PI } = Math;
const sides = [-1, 1];
type Box = ReturnType<typeof sceneryBatch>['add'];

function sidings(box: Box, bed: Box, side: number, center: number) {
  const behind = side < 0 ? -4.6 : 0;
  const count = side < 0 ? 7 : 5;
  for (let i = 1; i <= count; i++) {
    const x = behind + side * 5.36 * i;
    bed(0xffffff, x, -.393, 0, 3.5, .24, span);
    for (const sign of sides) box(0x9b9489, x + sign * .73, -.105, 0, .09, .22, span);
    box(0x3c3c3e, x, 5.39, 0, .025, .03, span);
    for (const z of [-24, 24]) {
      box(0x7f7b74, x, 6.14, z, .068, 1.63, .09);
      box(0x614636, x, 6.76, z, .17, .46, .18);
    }
    if (i !== count - 1 || (center < 172 || center > 1160) || (side > 0 ? center > 710 : center < 550)) continue;
    const accent = side > 0 ? 0x156971 : 0x216996;
    for (const z of [-36, -12, 12, 36]) {
      box(0x262522, x, 1.41, z, 2.47, 2.52, 24);
      box(0xe1dfd4, x, 2.2, z, 2.89, 3.18, 23.47);
      box(0x9f9c96, x, 3.86, z, 2.5, .35, 23.27);
      box(0x6f726f, x, 4.07, z - 2, 1.84, .35, 5.2);
      box(accent, x, .98, z, 2.94, .59, 23.46);
      box(0x19394d, x, 2.55, z, 2.96, 1.18, 22.83);
      box(0xe29640, x, 1.73, z, 2.95, .14, 23.4);
      for (const end of sides) {
        box(0xcc4730, x, 2.021, z + end * 9.46, 3, 2.56, 1.74);
        box(0x263039, x, 2.48, z + end * 9.46, 3.05, 1.14, 1.18);
        box(0x393c3d, x, 2.03, z + end * 9.46, 3.06, 2.51, .07);
        box(0x2d2e31, x, .32, z + end * 7.24, 2.68, .64, 3.15);
      }
      for (let j = -3; j <= 3; j++) box(0x6e858b, x, 2.55, z + 2.29 * j, 2.98, 1.2, .13);
    }
  }
}

type Kit = ReturnType<typeof sceneryBatch>;
const kerb = 4.24, fillOffset = 3.42, fillDepth = 2.7;
const onFill = (slope: number) => slope < -1.06;

function roadCut(parts: Kit, masonry: Box, center: number, plan: RailPlan) {
  if (center < 14880 || center > 19680) return;
  for (let z = -48; z < 48; z += 4) {
    const m = center - z, x = localRoad(m), end = localRoad(m - 4);
    if (m < 14930 || shore(x, m) < 24 || shore(end, m - 4) < 24) continue;
    const y = plan.carriageway(m, x), h = plan.carriageway(m - 4, end);
    for (const side of sides) {
      const u = x + side * kerb, v = end + side * kerb;
      if (plan.paved(u, m - 2, 2.1)) continue;
      parts.beam(0xc8bba4, [u, y + .03, z], [v, h + .03, z + 4], .32, .18);
      const slope = plan.ground(x + side * 8, m) - y;
      const fill = onFill(slope);
      if (!fill && slope < .52) continue;
      const high = fill ? .06 : Math.min(2.4, .42 + slope);
      const offset = fill ? fillOffset : 1.8, depth = fill ? fillDepth : .44;
      const front = (u + v) / 2 + side * offset, top = (y + h) / 2 + high;
      const yaw = Math.atan2(v - u, 4), length = Math.hypot(4, v - u);
      const height = fill ? y - plan.ground(x + side * 10, m) + 1.45 : high + 1;
      masonry(0xdfc7ac, front, top - height / 2, z + 2, depth, height, length + .035, yaw);
      parts.add(0xccbea3, front, top, z + 2, depth + .18, .17, length, yaw);
      parts.add(0x8e7e6f, u + side * offset, top - height / 2, z, depth + .17, height, .37, yaw);
      if (fill) {
        parts.add(0x6e7576, u, y + .44, z, .144, .941, .156);
        parts.beam(0x949b9c, [u, y + .79, z], [v, h + .79, z + 4], .182, .126);
        parts.add(0xe2ac5f, u, y + .81, z, .19, .109, .154);
      }
    }
  }
}

function wayside({ add, beam }: Kit, wall: Box, center: number, plan: RailPlan, side: number) {
  const urban = center < 12400 || center > 25800 && center < 27800;
  const brick = urban && Math.cos(.0071 * center + side) > .15;
  const cut = 10.5 + 1.6 * side;
  for (let z = -48; z < 48; z += 4) {
    const m = center - z;
    if (m < 1640 || m > 30300 || shore(0, m) < 14 || plan.stations.some(s => abs(s.z - stationZ(m)) < 71)) continue;
    const x = side * cut - 2.3, road = localRoad(m);
    const embankment = side > 0 && m >= 14930 && m < 19680 && abs(road - x - kerb - fillOffset) < fillDepth / 2 + .4 &&
      onFill(plan.ground(road - 8, m) - plan.carriageway(m, road));
    const y = plan.ground(x, m), y1 = plan.ground(x, m - 4);
    if (brick) {
      const top = .23 + .49 * Math.cos(center * .016);
      wall(center % 5 ? 0xffffff : 0xd4c8b5, x, top - 2.11, z + 2, .32, 4.22, 4);
      add(0xbdb19e, x, top, z + 2, .43, .18, 3.97);
      add(0x776458, x, top - 2.02, z, .44, 4.48, .37);
      for (const dy of [.15, .74]) add(0x464740, x, top + dy, z + 2, .044, .048, 4);
      for (let j = 0; j < 4; j++) add(0x393b38, x, top + .47, z + j, .036, .83, .036);
    } else if (!embankment && (urban || Math.sin(.0032 * m + side) > .16)) {
      const iron = urban ? 0x5f7470 : 0x796046, h = urban ? 1.82 : 1.28;
      add(iron, x, y + .46 * h, z, .107, h * 1.23, .114);
      for (const dy of [.32, .92]) beam(0x554d42, [x, y + h * dy, z], [x, y1 + h * dy, z + 4], urban ? .043 : .025);
    }
    if ((urban || abs(road) < 120) && m % 32 === 0) {
      const u = road * side > 0 && abs(road) < 120 ? road - side * 4.57 : side * 18;
      if (plan.paved(u, m, .5)) continue;
      const v = plan.ground(u, m);
      add(0x4f5351, u, v + 3.9, z, .134, 8, .134);
      beam(0x606567, [u, v + 7.78, z], [u + 2.36 * side, v + 8.64, z], .11);
      add(0xbcbcac, u + 2.36 * side, v + 8.58, z, 1.06, .19, .42);
    }
  }
}

function autostrada({ add, beam }: Kit, center: number, plan: RailPlan) {
  for (let z = -48; z < 48; z += 8) {
    const m = center - z, x = motorway(m);
    if (abs(x) > 291 || abs(m - airportJunction) < 169 || shore(x, m) < 10) continue;
    const u = motorway(m - 8), y = plan.carriageway(m, x), v = plan.carriageway(m - 8, u);
    for (const dx of [-9.53, 0, 9.53]) {
      add(0x747975, x + dx, y + .3, z, .18, .98, .18);
      beam(0xa6a8a6, [x + dx, y + .67, z], [u + dx, v + .67, z + 8], .19);
    }
    if (m % 48 === 0) {
      add(0x85847d, x, y + 5.52, z, .21, 11.32, .21);
      for (const side of sides) {
        beam(0x777c79, [x, y + 10.75, z], [x + 3 * side, y + 12, z], .136);
        add(0xbbbbb7, x + 3 * side, y + 12, z, 1.31, .27, .51);
      }
    }
  }
}

function equipment(parts: Kit, bed: Box, wall: Box, center: number, plan: RailPlan, high: boolean) {
  const { add: box, beam } = parts;
  const random = seed(center * 29);
  const yard = center > 95 && center < 1536;
  box(0x777065, -2.3, -.82, 0, 10.3, .846, span);
  if (center < 0 || center > terminus) return;
  if (yard) for (const z of [-24, 24]) {
    for (const y of [6.96, 8.1]) box(0x777570, -7, y, z, 75, .19, .24);
    for (let x = -44; x < 30; x += 2) {
      const h = x % 4 ? 8.1 : 6.96;
      beam(0x636763, [x, h, z], [x + 2, 15.06 - h, z], .093);
    }
    for (const x of [-44, 30]) box(0x656866, x, 3.41, z, .47, 9.4, .48);
  }
  autostrada(parts, center, plan);
  roadCut(parts, wall, center, plan);
  for (const side of sides) {
    const line = side > 0 ? 0 : -4.6;
    const pole = line + side * 3.46;
    if (yard) sidings(box, bed, side, center);
    else wayside(parts, wall, center, plan, side);
    box(0x554c41, line, 5.36, 0, .018, .022, span);
    box(0x494339, line, 6.31, 0, .025, .026, span);
    for (const z of [-24, 24]) {
      const m = center - z;
      if (m < 54 || m > terminus - 92 || plan.stations.some(s => abs(s.z - stationZ(m)) < 62)) continue;
      box(0x8d938e, pole, 3.08, z, .18, 7.4, .22);
      box(0xb5b2a5, pole, -.026, z, .58, .86, .52);
      box(0xb88a63, pole, .61, z, .19, .26, .23);
      box(0x7d817f, line + side * 1.53, 6.34, z, 3.89, .1, .114);
      box(0x4b4843, line, 5.87, z, .045, .99, .045);
      if (high) {
        box(0xf1eada, pole, 2.5, z, .2, .58, .239);
        for (let i = 0; i < 4; i++) box(0x212828, pole, 2.24 + i * .15, z, .21, .046, .25);
        for (const end of sides) box(0x4d463d, line, 5.87, z + end * 12, .019, .98, .018);
      }
    }
    if (yard || center < 110 || center > terminus - 151) continue;
    for (let z = -45; z < 48; z += 6) {
      const m = center - z;
      if (plan.stations.some(s => abs(s.z - stationZ(m)) < 65)) continue;
      const bridge = shore(0, m) < 8 || m > 30320;
      const edge = line + side * (bridge ? 2.71 : 3.94);
      if (bridge) {
        box(0xb5ab99, edge, -.334, z, .47, .84, 6);
        for (const dy of [.48, .91]) box(0x78848a, edge, dy, z, .064, .063, 6);
        for (let i = -2; i <= 2; i += 2) box(0x606b70, edge, .46, z + i, .058, .94, .058);
      } else {
        box(0x81796b, edge, -.592, z, .27, .31, 5.98);
        if (random() < .032) {
          box(0x858883, edge + side * .55, .14, z, .56, 1.51, .93);
          box(0xb4b2a3, edge + side * .55, .91, z, .61, .076, 1);
        }
      }
    }
  }
}

function plinth(parts: Kit, masonry: Box, site: Site, center: number) {
  const { x, m, w, d, base, yaw, kind, footing } = site;
  const z = center - m;
  if (!footing) {
    if (kind !== 'casale' && abs(x) <= 140) parts.add(0xaaa096, x, base - .092, z, w + 3.8, .32, d + 4.7, yaw);
    return;
  }

  const { top, bottom, riser, steps } = footing, height = top - bottom;
  const at = point([x, top, z], yaw);
  const width = w + 1.6, edge = d / 2 + apronDepth;
  const color = m % 3 ? 0xd4bda3 : 0xb6aea4;
  masonry(color, ...at(0, -height / 2, .46), width, height, d + 2.69, yaw);
  parts.add(0xc8bba5, ...at(0, -.068, .46), width + .17, .16, d + 2.87, yaw);
  if (top - base < .33 || kind === 'shed') return;

  const iron = 0x434340, opening = steps ? 1.13 : 0, half = width / 2;
  for (const sign of sides) {
    for (const dy of [.26, .89])
      parts.add(iron, ...at(sign * (half + opening) / 2, dy, edge), half - opening, .063, .076, yaw);
    const n = Math.ceil((half - opening) / 2.6);
    for (let i = steps || sign > 0 ? 0 : 1; i <= n; i++) {
      const u = sign * THREE.MathUtils.lerp(opening, half - .12, i / n);
      const pier = i === 0 || i === n || !(i % 3);
      const size = pier ? .31 : .067;
      parts.add(pier ? color : iron, ...at(u, .48, edge), size, .97, size, yaw);
    }
  }
  for (let i = 0; i < steps; i++) {
    const depth = .55 + (steps - i) * riser;
    parts.add(0xb7a893, ...at(0, -(i + 1) * riser - depth / 2, edge + tread * (i + .5)),
      2.16, depth, tread + .01, yaw);
  }
}

function frontages(plan: RailPlan, art: CommonSurfaces, high: boolean) {
  const material = new THREE.MeshStandardMaterial({ name: 'Ferrovia / linea aerea', roughness: .73 });
  const masonry = boundary(high), ballast = sleepers(high);
  const box = new THREE.BoxGeometry(), buildings = expressBuildings(art, high);
  const stationHouse = 22754;
  return (tile: THREE.Group) => {
    const houses = buildings(tile), parts = sceneryBatch(tile, box, material, 760);
    const bed = sceneryBatch(tile, box, ballast, 12), wall = sceneryBatch(tile, box, masonry, 96);
    return (center: number) => {
      houses.reset();
      for (const b of [parts, bed, wall]) b.reset();
      equipment(parts, bed.add, wall.add, center, plan, high);
      for (const site of plan.plots.get(Math.floor(center / span)) ?? []) {
        const { m, x, w, h, d, yaw, kind, base, footing } = site;
        houses.add(kind, x, footing?.top ?? base, center - m, w, h, d, yaw, m * 577 + x);
        plinth(parts, wall.add, site, center);
      }
      if (abs(center - stationHouse) < span / 2) {
        const z = center - stationHouse;
        houses.add('palazzo', -18, .78, z, 25.5, 8.37, 10, PI / 2, 3);
        parts.add(0xa89f91, -17, -.93, z, 11.3, 3.43, 28);
      }
      for (const b of [parts, bed, wall]) b.finish();
      houses.finish();
    };
  };
}

export function expressLine(art: CommonSurfaces, trees: Grove, grass: THREE.Texture, map: ExpressMap, high: boolean) {
  const root = new THREE.Group(), plan = railPlan(map.survey);
  root.position.x = platforms.termini[0];
  root.name = 'Leonardo Express / Roma - Fiumicino';
  sights(root, art, high);
  const structures = expressStructures(root, high, plan);
  const passengers = waitingPassengers(root, high, art.crowd, plan.stations);
  const land = landscape(map.cover, grass, high, plan);
  const plant = groves(trees, map.cover, high, plan);
  const streets = frontages(plan, art, high);
  const radius = high ? 6 : 5;
  const pool = Array.from({ length: radius * 2 + 1 }, () => {
    const tile = new THREE.Group();
    root.add(tile);
    const terrain = land(tile), plants = plant(tile), blocks = streets(tile);
    let index = Infinity;
    return (key: number) => {
      if (index === key) return;
      const m = (key + .5) * span;
      tile.position.z = stationZ(m);
      const surface = terrain(m);
      plants(m, surface);
      blocks(m);
      index = key;
    };
  });
  let previous = Infinity;
  function update(z: number, seconds: number, time: number, observer: THREE.Vector3) {
    structures(z, seconds);
    passengers(z, time, observer);
    const key = Math.floor((platforms.termini[2] - z) / span);
    if (key === previous) return;
    for (let i = key - radius; i <= key + radius; i++) pool[THREE.MathUtils.euclideanModulo(i, pool.length)](i);
    previous = key;
  }
  return { root, update };
}
