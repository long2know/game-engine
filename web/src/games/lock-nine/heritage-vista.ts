import * as THREE from 'three';
import type { RenderContext, Vec2, Vec3 } from '../../scene';
import { addHeritageFacade } from './heritage-facade';
import {
  bank, bathGarden, bowl, bridgeDoor, bridgeLocal, crossing, fountain, frame, gardenParts, gardenPoses, quay,
  springCourt, stations, type GardenFeature, type Station,
} from './heritage-gardens';
import { baths, bathWindows, gallery, galleryWindows, southWindows } from './heritage-layout';
import { addBridgeGate, bench, bridge, gardenEdges, pavilion, stairs, urn } from './heritage-vista-architecture';
import { shoot } from './heritage-vista-foliage';
import { heritageMaterials, waterline } from './heritage-vista-materials';
import { Planting, surface, VistaMesh } from './heritage-vista-mesh';
import { gardenShade } from './heritage-vista-shade';
import { buildStarfall } from './starfall';
import { addArmillary } from './starfall-architecture';
import { at, deck, floor, starfallParts, starfallPoses } from './starfall-architecture-layout';
import { buildCascade, cascadeParts } from './starfall-water';
import { dressVale, starfallLights } from './starfall-landscape';

const terrace = 0, farTerrace = .44;
const coping = [0xc1ac8d, 0xb9a382, 0xcbb698, 0xb3a081, 0xc5b296];
const flags = [0xb3a085, 0xa9997f, 0xb8a78d, 0x9e9786, 0xc0ad90, 0xa6937a];
const flowers = {
  lavender: [0x8074c3, 0x8c7cb7, 0xa095c8, 0x7176a8],
  apricot: [0xd99166, 0xe7b175, 0xdd805f, 0xe5cc8c],
  mixed: [0xccbb88, 0xd89073, 0xa886a8],
};
const pavilions = [
  { x: 30.05, z: 17.68, angle: -Math.PI * .5 + .11, width: 5.86, depth: 3.59, cupola: true },
  { x: -7.76, z: 68.3, angle: -.16, width: 7.5, depth: 3.39, cupola: false },
];

type Side = -1 | 1;

export const falls = at(29, 1, -8.7);

export function outdoorWalk() {
  return {
    objects: [...gardenParts(), ...starfallParts(), ...cascadeParts()],
    poses: [
      ...gardenPoses, ...starfallPoses,
      { id: 'vale-falls', eye: at(23.36, floor + 1.65, -3.45), yaw: crossing.angle + .82, pitch: .245 },
      { id: 'vale-grotto', eye: at(28.14, deck + 1.65, -.28), yaw: crossing.angle + .1, pitch: .165 },
      { id: 'vale-court', eye: at(19.1, floor + 1.65, .16), yaw: crossing.angle + Math.PI / 2, pitch: .26 },
    ],
    gate: bridgeDoor,
  };
}

function channel(stations: Station[]) {
  const pos: number[] = [], uv: number[] = [], flow: number[] = [], indices: number[] = [];
  for (const [i, p] of stations.entries()) {
    for (const side of [-1, 1] as const) {
      pos.push(...bank(p, side, -.12, waterline));
      uv.push(side > 0 ? 1 : 0, p.s);
      flow.push(-p.nz, p.nx);
    }
    if (i > 0) {
      const k = 2 * (i - 1);
      indices.push(k, k + 2, k + 3, k, k + 3, k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2));
  g.setIndex(indices);
  return g;
}

function farHeight(p: Station, offset: number) {
  const width = Math.max(0, offset - 2.45);
  const saddle = THREE.MathUtils.smoothstep(Math.abs(p.z - pavilions[0].z), 1, 11);
  const rise = THREE.MathUtils.smoothstep(width, 3, 29) * (.55 + .45 * saddle);
  const [x, , z] = bank(p, 1, offset, 0);
  const [u, v] = bridgeLocal(x, z);
  // Leave a level shelf beneath the court, including the long triangles on the canal bend.
  const grade = THREE.MathUtils.smoothstep(Math.max(7 - u, u - 48, Math.abs(v) - 15), 0, 6);
  return farTerrace + grade * (.022 * width + rise * (4.88 + 1.39 * Math.sin(.104 * p.s + .46)
    + 1.32 * Math.sin(.16 * offset - .062 * p.s)));
}

function farGrade(stations: Station[], x: number, z: number) {
  let closest = stations[0], metric = Infinity;
  for (const p of stations) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < metric) { closest = p; metric = d; }
  }
  return farHeight(closest, (x - closest.x) * closest.nx + (z - closest.z) * closest.nz - closest.half);
}

function quays(mesh: VistaMesh, plants: Planting, stations: Station[], side: Side) {
  const near = side < 0, toe = waterline - .52, { lip, step, curb, edge } = quay;
  const band = (a: Station, b: Station, offset: number, outer: number, y: number, yy: number,
    tint: number, style: number, reverse = false) => {
    const points = [bank(a, side, offset, y), bank(a, side, outer, yy), bank(b, side, outer, yy), bank(b, side, offset, y)];
    mesh.face(near !== reverse ? points : points.reverse(), tint, style);
  };
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    band(a, b, -.21, 0, toe, lip,
      near ? 0x9c8b73 : 0xad9b7a, surface.courses);
    if (near) {
      band(a, b, 0, step, lip, lip, 0xa99a80, surface.stone);
      band(a, b, step, step, lip, lip / 2, 0xb19d83, surface.courses);
      band(a, b, step, curb, lip / 2, lip / 2, 0xad9a7e, surface.stone);
      band(a, b, curb, curb, lip / 2, terrace, 0xa99072, surface.courses);
      band(a, b, curb, 2.45, terrace, terrace, 0xad9a7e, surface.stone);
    } else {
      band(a, b, 0, 1.84, lip, lip + .012, 0x9d8e74, surface.stone);
      band(a, b, 1.84, 1.89, lip + .012, farTerrace, 0xc0a67e, surface.courses);
      band(a, b, 1.89, 2.45, farTerrace, farTerrace, 0xad9a7e, surface.stone);
    }

    const ahead = Math.atan2(-a.nz - b.nz, a.nx + b.nx);
    const midpoint = (offset: number, y: number): Vec3 => {
      const lo = bank(a, side, offset, y), hi = bank(b, side, offset, y);
      return [(lo[0] + hi[0]) * .5, y, (lo[2] + hi[2]) * .5];
    };
    const blockLength = (offset: number) => {
      const lo = bank(a, side, offset, 0), hi = bank(b, side, offset, 0);
      return Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) - .025;
    };
    mesh.box(midpoint(edge, lip + .035), [.42, .121, blockLength(edge)], coping[(3 * i) % coping.length], surface.stone, ahead);
    if (near) {
      const u = (step + curb) / 2, variation = .002 * Math.sin(i * 3.7);
      mesh.box(midpoint(u, lip / 2 - .039 + variation), [curb - step + .027, .096, blockLength(u)],
        coping[(i + 2) % coping.length], surface.stone, ahead);
      mesh.box(midpoint(1.08, lip - .01 + variation), [1.37, .038, blockLength(1.08)], flags[i % flags.length], surface.stone, ahead);
    } else {
      mesh.box(midpoint(1.91, farTerrace + .005), [.205, .103, blockLength(1.91)],
        coping[(i + 2) % coping.length], surface.stone, ahead);
    }
    if (!near && i % 3 === 0) {
      mesh.box(midpoint(.95, lip + .017), [1.32, .031, blockLength(.95)], flags[i % flags.length], surface.stone, ahead);
    }
    if (i % 11 === 4 || i % 23 === 15) {
      const [x, y, z] = midpoint(-.31, waterline + .015);
      mesh.clump([x, y - .06, z], [.21, .113, .39], 0x747762, i, surface.stone);
      plants.reeds(mesh, x, y, z, plants.between(.72, 1.12), 10);
    }
  }
}

function grounds(near: VistaMesh, far: VistaMesh, stations: Station[]) {
  const outside = .14;
  const bankline: Vec2[] = stations.map(p => {
    const [x, , z] = bank(p, -1, 2.45, terrace);
    return [x, z];
  });
  near.ground([[8, -11.8], [8, gallery.near], [gallery.right + outside, gallery.near],
    [gallery.right + outside, gallery.far - outside], [baths.right + outside, gallery.far - outside],
    [baths.right + outside, baths.far + outside], [-35, baths.far + outside], ...bankline.reverse()],
  terrace, 0x91846a);

  const bands = [2.45, 4.2, 7.6, 11.6, 16, 20, 25, 28, 31, 34, 37, 40, 45, 50];
  const hues = [0x72785c, 0x7f8563, 0x737f5c, 0x78805e, 0x6e7859, 0x677660];
  for (let i = 1; i < stations.length; i++) {
    for (let k = 1; k < bands.length; k++) {
      const a = stations[i - 1], b = stations[i], u = bands[k - 1], v = bands[k];
      far.face([bank(a, 1, u, farHeight(a, u)), bank(b, 1, u, farHeight(b, u)),
        bank(b, 1, v, farHeight(b, v)), bank(a, 1, v, farHeight(a, v))],
      hues[k % hues.length], surface.ground);
    }
  }
}

function paving(mesh: VistaMesh, plants: Planting, x0: number, x1: number, z0: number, z1: number,
  columns: number, rows: number) {
  const dx = (x1 - x0) / columns, dz = (z1 - z0) / rows;
  for (let r = 0; r < rows; r++) {
    const breaks = [x0];
    for (let i = 0; i < columns; i++) {
      const x = x0 + (i + (r % 2 === 0 ? 1 : .53)) * dx + plants.between(-.067, .067);
      if (x < x1 - .16) breaks.push(x);
    }
    breaks.push(x1);
    for (let i = 1; i < breaks.length; i++) {
      mesh.flag([.5 * (breaks[i - 1] + breaks[i]), terrace + plants.between(.006, .010), z0 + (r + .5) * dz],
        breaks[i] - breaks[i - 1] - .015, dz - .019, plants.pick(flags));
    }
  }
}

function planter(mesh: VistaMesh, plants: Planting, x: number, z: number, w: number, l: number, tint: readonly number[]) {
  mesh.box([x, terrace + .061, z], [w, .111, l], 0x7c6d55, surface.ground);
  for (const side of [-1, 1]) {
    mesh.box([x + side * w * .5, terrace + .086, z], [.112, .172, l + .115], coping[2], surface.stone);
    mesh.box([x, terrace + .082, z + side * l * .5], [w, .164, .105], coping[1], surface.stone);
  }
  plants.shrubs(mesh, x, terrace + .115, z, .35 * w, .38 * l, .29, 15);
  plants.flowers(mesh, x, terrace + .195, z, .43 * w, .45 * l, 41, tint, tint === flowers.lavender);
}

function furnish(mesh: VistaMesh, plants: Planting, features: GardenFeature[]) {
  for (const item of features) {
    const { x, z } = item;
    switch (item.kind) {
      case 'planter':
        planter(mesh, plants, x, z, item.w, item.l, flowers[item.flowers]);
        break;
      case 'bench':
        bench(mesh, x, terrace, z, item.angle, item.length);
        break;
      case 'urn': {
        if (item.pedestal) {
          mesh.box([x, terrace + .27, z], [.309, .54, .31], coping[0], surface.stone);
          mesh.box([x, terrace + .57, z], [.433, .106, .43], coping[2], surface.stone);
        }
        const y = terrace + (item.pedestal ? .63 : 0);
        urn(mesh, x, y, z, item.r, item.tint);
        if (item.flowers) {
          const [color, count] = item.flowers;
          plants.flowers(mesh, x, y + 1.34 * item.r, z, .62 * item.r, .61 * item.r,
            count, flowers[color], color === 'lavender');
        }
        break;
      }
      case 'tree':
        plants.tree(mesh, x, terrace, z, item.h, item.species);
        break;
      case 'cypress':
        plants.cypress(mesh, x, terrace, z, item.h, item.r);
        break;
      case 'shrubs':
        plants.shrubs(mesh, x, terrace, z, item.rx, item.rz, item.h, item.count);
        if (item.flowers) {
          const [color, count] = item.flowers;
          plants.flowers(mesh, x, terrace + .11, z, .91 * item.rx, .85 * item.rz, count, flowers[color], color === 'lavender');
        }
    }
  }
}

function gardenCourt(mesh: VistaMesh, plants: Planting) {
  const court = galleryWindows[1].center;
  paving(mesh, plants, gallery.right + .19, 7.27, gallery.near + .22, gallery.far - .22, 4, 19);
  paving(mesh, plants, 7.26, 12.1, court - 1.63, court + 1.65, 5, 4);
  furnish(mesh, plants, springCourt);

  const [x, y, z] = fountain;
  mesh.lathe(fountain, [[0, 0], [1.35, 0], [1.35, .08], [1.24, .12], [1.16, .19],
    [1.15, .41], [1.23, .42], [bowl.outer, bowl.rim], [bowl.inner, bowl.rim],
    [1, bowl.floor], [0, bowl.floor]], 0xc3ac8a, surface.stone, bowl.sides);
  mesh.lathe([x, y + .46, z], [[.21, -.11], [.22, 0], [.23, .045], [.128, .11], [.095, .30],
    [.145, .33], [.152, .39], [.096, .44], [0, .484]], 0x6d7561, surface.plain);
}

function bathCourts(mesh: VistaMesh, plants: Planting) {
  const steps = bathWindows[0].center, bend = bathWindows[3].center;
  const axis = southWindows[1].center;
  const apron = baths.far + .19;
  paving(mesh, plants, baths.right + .19, 10.36, baths.near - .17, apron - .017, 4, 26);
  paving(mesh, plants, baths.left - .17, 10.36, apron, apron + 2.06, 21, 3);
  paving(mesh, plants, axis - 1.42, axis + 1.42, apron + 2.062, apron + 5.65, 4, 7);
  paving(mesh, plants, 10.37, 14.51, steps - 1.10, steps + 1.63, 5, 4);
  paving(mesh, plants, 10.37, 15.19, bend - .83, bend + 1.36, 5, 3);
  furnish(mesh, plants, bathGarden);
}

function skiff(mesh: VistaMesh, stations: Station[]) {
  const p = stations.reduce((a, b) => Math.abs(a.z - 23.65) < Math.abs(b.z - 23.65) ? a : b);
  const [x, , z] = bank(p, -1, -1.02, waterline);
  const at = (u: number, y: number, v: number): Vec3 => [x - p.nz * u + p.nx * v, y, z + p.nx * u + p.nz * v];
  const outline: Vec2[] = [[-1.6, .04], [-1.3, .46], [-.72, .54], [.65, .51], [1.19, .38], [1.55, .02]];
  const y = waterline + .23;
  for (let i = 1; i < outline.length; i++) {
    const [a, u] = outline[i - 1], [b, v] = outline[i];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const f = .58 + .14 * k, lo = y - .34 + .108 * k, hi = lo + .111;
        const hull = [at(a, lo, side * u * f), at(b, lo, side * v * f),
          at(b, hi, side * v * (f + .14)), at(a, hi, side * u * (f + .14))];
        mesh.face(side === -1 ? hull : hull.reverse(), k === 2 ? 0x795b42 : 0x615044);
      }
      mesh.stem(at(a, y + .02, side * u), at(b, y + .02, side * v), .047, .044, 0xa48359);
    }
  }
  const yaw = Math.atan2(-p.nz, p.nx);
  mesh.box(at(0, y - .18, 0), [.72, .077, 2.4], 0x665342, surface.plain, yaw);
  for (const u of [-.65, .47]) mesh.box(at(u, y - .035, 0), [.90, .049, .244], 0xa1825e, surface.plain, yaw);
  const anchorage = bank(p, -1, quay.edge + .10, quay.lip + .068);
  mesh.stem(anchorage, [anchorage[0], .56, anchorage[2]], .063, .056, 0x686457, 8);
  mesh.stem(at(1.55, y + .023, 0), [anchorage[0], .48, anchorage[2]], .013, .013, 0xb5a076, 5);
}

function lockReach(mesh: VistaMesh, plants: Planting, p: Station, reverse = false) {
  const angle = Math.atan2(p.nz, p.nx) + (reverse ? Math.PI : 0);
  const at = frame(p.x, p.z, angle), w = p.half;
  const box = (u: number, y: number, v: number, size: Vec3, color: number, finish = surface.stone) =>
    mesh.box(at(u, y, v), size, color, finish, -angle);
  box(0, .18, 0, [2 * w + .4, 1.64, .41], 0x46554e, surface.plain);
  box(0, 1.06, 0, [2 * w + 2.6, .18, .98], coping[1]);
  box(0, 1.97, .35, [2 * w, .085, .09], 0x44534c, surface.plain);
  for (let i = -6; i <= 6; i++) box(w * i / 6, 1.53, .35, [.071, .83, .071], 0x44534c, surface.plain);
  for (const side of [-1, 1]) {
    const pier = side * (w + .47);
    box(pier, .638, .02, [1.43, 2.53, 1.84], 0xad9673, surface.courses);
    box(pier, 1.94, .02, [1.65, .186, 2.02], coping[2]);
    for (const y of [.02, .82]) box(.5 * side * w, y, .24, [w, .13, .1], 0x816749, surface.plain);
    mesh.stem(at(.1 * side, .82, .24), at(side * w, .02, .24), .094, .094, 0x836c4f, 5);
  }

  // The silhouette behind the lock must also close the view through the bridge arch.
  const crest = (u: number) => 3.1 + .77 * Math.sin(.34 * u + angle) + .51 * Math.cos(.57 * u);
  for (let u = -21; u < 21; u += 3) {
    mesh.face([at(u, -.5, -1), at(u + 3, -.5, -1), at(u + 3, crest(u + 3), -5.7), at(u, crest(u), -5.7)],
      0x657658, surface.ground);
    const [x, y, z] = at(u, crest(u) - .39, -5);
    plants.tuft(mesh, [x, y + .48, z], plants.between(2.2, 3.1), plants.between(1.25, 2.15),
      plants.pick([0x596847, 0x536345, 0x66794f, 0x38574b]), shoot.broad, 5);
    if (u % 6 === 0) plants.tree(mesh, x, y, z, plants.between(4.1, 7.3), plants.pick(['olive', 'pine', 'maple'] as const), true);
    else if (u % 9 === 0) plants.cypress(mesh, x, y, z, plants.between(5, 8), .72, true);
  }
}

function outerGardens(mesh: VistaMesh, plants: Planting, stations: Station[]) {
  const grade = (x: number, z: number) => farGrade(stations, x, z);
  for (const site of pavilions) {
    pavilion(mesh, { ...site, y: grade(site.x, site.z) + (site.cupola ? .13 : .12) });
  }
  const openGround = (x: number, z: number, radius: number) => {
    const [u, v] = bridgeLocal(x, z);
    if (u > 5 - radius && Math.abs(v) < (u > 14 - radius ? 11 : 1.5) + radius) return false;
    return pavilions.every(site => Math.hypot(site.x - x, site.z - z) > .5 * site.width + radius)
      && Math.hypot(x - 8.43, z - 71.4) > 1.5 + radius;
  };
  stairs(mesh, 27.01, 17.75, .36, .44, .10, 2.03, 1.63, 4);
  stairs(mesh, -.35, 64.53, .28, .63, Math.PI / 2, 2.83, 2.16, 5);

  const plinth = grade(8.43, 71.4);
  mesh.lathe([8.43, plinth, 71.4], [[0, 0], [1.45, 0], [1.45, .16], [1.21, .19], [1.21, .58],
    [1.04, .63], [.97, 2.96], [1.095, 3.08], [1.095, 3.34], [0, 3.34]], 0xae987a, surface.courses, 12);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * .25 * i, x = 8.43 + .94 * Math.cos(a), z = 71.4 + .94 * Math.sin(a);
    mesh.box([x, plinth + 3.47, z], [.36, .38, .29], coping[i % coping.length], surface.stone, -a);
  }
  mesh.box([8.43, plinth + 2.28, 70.40], [.229, .62, .16], 0x606353);

  for (const [x, z, h] of [[27.7, 13.1, 5.53], [27.9, 21.76, 5.16], [32.43, 23.97, 6.32],
    [28.58, 27.4, 6.7], [30.38, 39.3, 7.25], [28.7, 44.65, 5.56],
    [-2.7, 67.9, 6.8], [-.91, 70.25, 7.67], [5.65, 69.4, 5.58], [12.9, 69.7, 5.26]]) {
    plants.cypress(mesh, x, grade(x, z), z, h, h * plants.between(.098, .137));
  }
  const copses = [
    [27.79, 10.35, 4.93, 'olive'], [31.50, 11.60, 6.18, 'pine'], [35.8, 17.8, 5.81, 'maple'],
    [27.9, 23.55, 3.86, 'olive'], [32.4, 28.1, 4.28, 'maple'],
    [32.52, 37.84, 5.57, 'willow'], [35.18, 35.49, 7.4, 'pine'], [23.68, 54.45, 5.31, 'willow'],
    [18.25, 61.3, 6.26, 'olive'], [13.47, 64.37, 4.6, 'maple'],
    [3.58, 67.26, 6.24, 'pine'], [-3.45, 72.9, 5.7, 'willow'], [-13.03, 70.34, 4.91, 'maple'],
  ] as const;
  for (const [x, z, h, kind] of copses) plants.tree(mesh, x, grade(x, z), z, h, kind);

  for (let i = 5; i < stations.length - 4; i += 4) {
    const p = stations[i], offset = plants.between(14, 23);
    const [x, y, z] = bank(p, 1, offset, farHeight(p, offset));
    if (openGround(x, z, 3)) plants.tree(mesh, x, y, z, plants.between(3.9, 6.8),
      plants.pick(['maple', 'olive', 'pine'] as const), true);
    if (i % 3 !== 0) {
      const d = plants.between(26.0, 32);
      const [xx, yy, zz] = bank(p, 1, d, farHeight(p, d));
      if (openGround(xx, zz, 1)) plants.cypress(mesh, xx, yy, zz, plants.between(3.85, 6.85), plants.between(.49, .79), true);
    }
    if (plants.between(0, 1) < .82) {
      const d = plants.between(2.61, 3.45);
      const [xx, yy, zz] = bank(p, 1, d, farHeight(p, d));
      if (openGround(xx, zz, 1.5)) {
        plants.shrubs(mesh, xx, yy, zz, plants.between(.64, 1.19), .72, plants.between(.55, 1.32), 8);
      }
    }
  }

  // Two uneven shelter belts on the actual grade, behind the open canal frontage.
  for (const ridge of [10, 26]) for (const p of stations) {
    if (ridge === 10 && Math.sin(.32 * p.s) + plants.between(-1, 1) < -.62) continue;
    const offset = ridge + 1.73 * Math.sin(.21 * p.s) + plants.between(-1.58, 1.58);
    const h = plants.between(.89, 2.15) * (ridge === 10 ? .77 : 1.33);
    const at = bank(p, 1, offset, farHeight(p, offset) + .33 * h);
    if (!openGround(at[0], at[2], 2.65)) continue;
    plants.tuft(mesh, at, plants.between(1.15, 2.68), h,
      plants.pick([0x496347, 0x576a43, 0x657749, 0x365646, 0x4c644d]), shoot.broad, 6);
  }
  lockReach(mesh, plants, stations[3]);
  lockReach(mesh, plants, stations[stations.length - 4], true);
}

export function addHeritageVista(ctx: RenderContext, parent: THREE.Group) {
  const group = new THREE.Group();
  group.name = 'Heritage / canal gardens and south reach';
  const high = ctx.renderer.getPixelRatio() >= 1;
  const materials = heritageMaterials(ctx.scene, channel(stations), high);
  const plants = new Planting(ctx.scene.seed ^ 0x47307489);
  const nearBank = new VistaMesh(), farBank = new VistaMesh();
  grounds(nearBank, farBank, stations);
  quays(nearBank, plants, stations, -1);
  quays(farBank, plants, stations, 1);
  nearBank.finish(group, 'retaining steps and flags', materials.solid);
  farBank.finish(group, 'orchard hills and towing path', materials.solid);

  const galleryCourt = new VistaMesh(), bathCourt = new VistaMesh(), structures = new VistaMesh();
  gardenCourt(galleryCourt, plants);
  bathCourts(bathCourt, plants);
  outerGardens(structures, plants, stations);
  bridge(structures);
  skiff(galleryCourt, stations);
  gardenEdges(bathCourt);
  paving(galleryCourt, plants, 7.28, 10.36, 24.48, baths.near - .18, 4, 2);
  const casters = [
    addHeritageFacade(group, materials.solid),
    galleryCourt.finish(group, 'spring court, orchard and skiff', materials.solid),
    bathCourt.finish(group, 'promenades and southern parterre', materials.solid),
    structures.finish(group, 'vaulted crossing and far garden masonry', materials.solid),
  ];
  const gate = addBridgeGate(group, materials.solid);
  const armillary = addArmillary(group, materials.solid);
  const vale = new VistaMesh(), ridge = new VistaMesh();
  buildStarfall(vale, plants);
  const cascade = buildCascade(group, vale, plants, high);
  dressVale(vale, ridge, plants, high);
  casters.push(vale.finish(group, 'Starfall / terraces, hall and falls', materials.solid));
  ridge.finish(group, 'Starfall / wooded mountain passes', materials.solid);
  const lights = starfallLights(group, ctx.scene.seed, high);
  const sprays = plants.sprays.finish(group, materials.sprays);
  materials.shade.value = gardenShade(ctx.scene.sun.toSun, casters, sprays, materials.atlas);

  group.add(materials.water);
  parent.add(group);
  return (wind: number, flow: number, reflect: boolean, travel: number) => {
    gate(travel);
    armillary(wind);
    materials.update(wind, flow, reflect, travel);
    cascade(flow);
    lights(wind);
  };
}
