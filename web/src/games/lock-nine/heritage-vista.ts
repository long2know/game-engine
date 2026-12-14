import * as THREE from 'three';
import type { RenderContext, Vec2, Vec3 } from '../../scene';
import { bench, bridge, pavilion, stairs, urn } from './heritage-vista-architecture';
import { baths, bathWindows, gallery, galleryWindows, southWindows } from './heritage-layout';
import { heritageMaterials, waterline } from './heritage-vista-materials';
import { Planting, surface, VistaMesh } from './heritage-vista-mesh';

const terrace = .44;
const coping = [0xc1ac8d, 0xb9a382, 0xcbb698, 0xb3a081, 0xc5b296];
const flags = [0xb3a085, 0xa9997f, 0xb8a78d, 0xa99c85, 0xc0ad90, 0xa6937a];
const lavender = [0x8074c3, 0x8c7cb7, 0xa095c8, 0x7176a8];
const apricot = [0xd99166, 0xe7b175, 0xdd805f, 0xe5cc8c];

type Station = { x: number; z: number; nx: number; nz: number; s: number; half: number };
type Side = -1 | 1;

function canalStations(): Station[] {
  const course: Vec2[] = [[23.4, -11.8], [21.5, 1.8], [20.24, 12.6], [20.2, 18.2],
    [21.05, 25.8], [22.1, 33.4], [22.8, 39.9], [22.03, 46.5], [18.8, 52.3], [13.2, 56.44],
    [6.28, 58.35], [-1.4, 58.9], [-11.8, 60.98], [-23.8, 64.8], [-35.6, 69.3]];
  const river = new THREE.CatmullRomCurve3(course.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  river.arcLengthDivisions = 600;
  const length = river.getLength(), count = Math.ceil(length / .78);
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, p = river.getPointAt(t), dir = river.getTangentAt(t);
    return { x: p.x, z: p.z, nx: dir.z, nz: -dir.x, s: t * length,
      half: 4.39 + .27 * Math.sin(7.5 * t + .8) + .21 * Math.sin(17 * t) };
  });
}

function bank(p: Station, side: Side, offset: number, y: number): Vec3 {
  const u = side * (p.half + offset);
  return [p.x + p.nx * u, y, p.z + p.nz * u];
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
  const rise = THREE.MathUtils.smoothstep(width, 0, 40);
  return terrace + .022 * width + rise * (2.12 + 1.2 * Math.sin(.104 * p.s + .46)
    + 1.11 * Math.sin(.16 * offset - .062 * p.s));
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
  const near = side < 0, lip = .236, toe = waterline - .52;
  const band = (a: Station, b: Station, offset: number, outer: number, y: number, yy: number,
    tint: number, style: number, reverse = false) => {
    const points = [bank(a, side, offset, y), bank(a, side, outer, yy), bank(b, side, outer, yy), bank(b, side, offset, y)];
    mesh.face(near !== reverse ? points : points.reverse(), tint, style);
  };
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    band(a, b, -.21, 0, toe, lip,
      near ? 0x9c8b73 : 0xad9b7a, surface.courses);
    band(a, b, .065, 1.84, lip, lip + .012,
      near ? 0xa99a80 : 0x9d8e74, surface.stone);
    band(a, b, 1.84, 1.89, lip + .012, terrace,
      near ? 0xb19d83 : 0xc0a67e, surface.courses);
    band(a, b, 1.89, 2.45, terrace, terrace, 0xad9a7e, surface.stone);

    const ahead = Math.atan2(-a.nz - b.nz, a.nx + b.nx);
    const midpoint = (offset: number, y: number): Vec3 => {
      const lo = bank(a, side, offset, y), hi = bank(b, side, offset, y);
      return [(lo[0] + hi[0]) * .5, y, (lo[2] + hi[2]) * .5];
    };
    const blockLength = (offset: number) => {
      const lo = bank(a, side, offset, 0), hi = bank(b, side, offset, 0);
      return Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) - .025;
    };
    mesh.box(midpoint(.15, lip + .035), [.42, .121, blockLength(.15)], coping[(3 * i) % coping.length], surface.stone, ahead);
    mesh.box(midpoint(1.91, terrace + .005), [.205, .103, blockLength(1.91)], coping[(i + 2) % coping.length], surface.stone, ahead);
    if (i % 3 === 0) {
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
  const outside = .187;
  const bankline: Vec2[] = stations.map(p => {
    const [x, , z] = bank(p, -1, 2.45, terrace);
    return [x, z];
  });
  near.ground([[8, -11.8], [8, gallery.near], [gallery.right + outside, gallery.near],
    [gallery.right + outside, gallery.far - outside], [baths.right + outside, gallery.far - outside],
    [baths.right + outside, baths.far + outside], [-35, baths.far + outside], ...bankline.reverse()],
  terrace, 0xa7997c);

  const bands = [2.45, 4.2, 7.6, 11.6, 16, 23, 31, 40, 50];
  const hues = [0x878765, 0x7f8563, 0x737f5c, 0x7c8463, 0x77815f, 0x748067];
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
      mesh.box([.5 * (breaks[i - 1] + breaks[i]), terrace + plants.between(.018, .029), z0 + (r + .5) * dz],
        [breaks[i] - breaks[i - 1] - .025, .067, dz - .035], plants.pick(flags), surface.stone);
    }
  }
}

function planter(mesh: VistaMesh, plants: Planting, x: number, z: number, w: number, l: number, tint: readonly number[]) {
  mesh.box([x, terrace + .061, z], [w, .111, l], 0x7c6d55, surface.ground);
  for (const side of [-1, 1]) {
    mesh.box([x + side * w * .5, terrace + .086, z], [.112, .172, l + .115], coping[2], surface.stone);
    mesh.box([x, terrace + .082, z + side * l * .5], [w, .164, .105], coping[1], surface.stone);
  }
  plants.shrubs(mesh, x, terrace + .115, z, .35 * w, .29 * l, .29, 13);
  plants.flowers(mesh, x, terrace + .195, z, .43 * w, .45 * l, 31, tint);
}

function gardenCourt(mesh: VistaMesh, plants: Planting) {
  const [orchard, court, steps] = galleryWindows.map(opening => opening.center);
  paving(mesh, plants, gallery.right + .19, 7.27, gallery.near + .22, gallery.far - .22, 4, 19);
  paving(mesh, plants, 7.26, 12.1, court - 1.63, court + 1.65, 5, 4);
  planter(mesh, plants, 8.29, orchard + .22, 1.17, 1.8, apricot);
  planter(mesh, plants, 9.89, steps + .51, 1.25, 2.4, lavender);
  bench(mesh, 7.29, terrace, orchard + 1.69, .04);
  urn(mesh, 8.06, terrace, court - 1.79, .34, 0xa76b52);
  plants.flowers(mesh, 8.06, terrace + .45, court - 1.79, .22, .21, 10, apricot);
  urn(mesh, 7.72, terrace, steps + 1.91, .29, 0x708477);
  plants.flowers(mesh, 7.72, terrace + .39, steps + 1.91, .17, .18, 8, lavender);
  stairs(mesh, 13.42, steps + .19, .25, .199, Math.PI, 1.67, .97, 3);

  const x = 9.37, z = court - .03;
  mesh.lathe([x, terrace, z], [[0, 0], [1.35, 0], [1.35, .08], [1.24, .12], [1.16, .19],
    [1.15, .41], [1.23, .42], [1.24, .53], [1.03, .53], [1, .34]], 0xc3ac8a, surface.stone, 20);
  mesh.stem([x, terrace + .35, z], [x, terrace + .458, z], 1.035, 1.028, 0x698c7b, 24);
  mesh.lathe([x, terrace + .46, z], [[.22, 0], [.23, .045], [.128, .11], [.095, .30],
    [.145, .33], [.152, .39], [.096, .44], [.01, .484]], 0x6d7561, surface.plain);
  for (let i = 0; i < 5; i++) {
    const a = 1.2566 * i, c = Math.cos(a), s = Math.sin(a);
    const jet = (t: number): Vec3 => [x + (.098 + .44 * t) * c, terrace + .84 + .24 * t - .62 * t * t,
      z + (.098 + .44 * t) * s];
    for (let j = 0; j < 5; j++) mesh.stem(jet(j / 5), jet((j + 1) / 5), .011, .009, 0x9abdb0, 5);
  }
  plants.tree(mesh, 11.21, terrace, orchard - 1.82, 3.63, 'maple');
  plants.tree(mesh, 12.64, terrace, steps + 1.90, 4.32, 'olive');
  plants.cypress(mesh, 12.93, terrace, steps - 1.72, 4.65, .49);
}

function bathCourts(mesh: VistaMesh, plants: Planting) {
  const [steps, crossingView, willows, bend] = bathWindows.map(opening => opening.center);
  const [west, axis, east] = southWindows.map(opening => opening.center);
  const apron = baths.far + .19;
  paving(mesh, plants, baths.right + .19, 10.36, baths.near - .17, apron - .017, 4, 26);
  paving(mesh, plants, baths.left - .17, 10.36, apron, apron + 2.06, 21, 3);
  paving(mesh, plants, axis - 1.42, axis + 1.42, apron + 2.062, apron + 7.17, 4, 7);
  paving(mesh, plants, 10.37, 14.51, steps - 1.10, steps + 1.63, 5, 4);
  paving(mesh, plants, 10.37, 14.68, bend - .83, bend + 1.36, 5, 3);
  planter(mesh, plants, 10.86, crossingView + 1.60, .85, 2.61, lavender);
  planter(mesh, plants, 11.35, willows + .54, 1.28, 2.33, [0xccbb88, 0xd89073, 0xa886a8]);
  bench(mesh, 9.58, terrace, steps + 2.54, Math.PI / 2);
  bench(mesh, 11.61, terrace, bend + 1.18, -.19);
  urn(mesh, 9.46, terrace, steps - 1.82, .34, 0xa0684c);
  urn(mesh, 10.51, terrace, bend - 1.91, .31, 0xae7757);
  plants.flowers(mesh, 9.46, terrace + .45, steps - 1.82, .21, .20, 7, lavender);
  stairs(mesh, 15.71, bend + .62, .25, .199, Math.PI, 1.9, 1.04, 3);
  plants.cypress(mesh, 13.96, terrace, steps + 3.11, 5.79, .69);
  plants.cypress(mesh, 14.62, terrace, bend - 2.06, 4.33, .54);
  plants.shrubs(mesh, 14.91, terrace, bend + 2.72, .76, .93, .38, 13);

  planter(mesh, plants, west - .42, apron + 2.84, 1.38, 1.55, apricot);
  bench(mesh, west + .39, terrace, apron + 5.29, .17, 1.97);
  urn(mesh, west - 1.41, terrace, apron + 4.15, .43, 0x748a82);
  plants.flowers(mesh, west - 1.41, terrace + .58, apron + 4.15, .26, .26, 10, apricot);
  planter(mesh, plants, east + .22, apron + 3.55, 2.03, 1.19, lavender);
  plants.shrubs(mesh, axis - 2.28, terrace, apron + 3.36, .51, 1.03, .252, 11);
  plants.flowers(mesh, axis - 2.25, terrace + .11, apron + 3.33, .45, .90, 16, lavender);
  plants.shrubs(mesh, axis + 2.52, terrace, apron + 4.61, .67, .82, .31, 12);
  plants.flowers(mesh, axis + 2.54, terrace + .12, apron + 4.59, .66, .64, 12, apricot);
  bench(mesh, east + 1.23, terrace, apron + 5.87, -.37, 1.75);
  stairs(mesh, axis, apron + 8.43, .25, .199, -Math.PI * .5, 2.55, 1.22, 3);
  for (const x of [axis - 1.48, axis + 1.48]) {
    mesh.box([x, terrace + .27, apron + 6.95], [.309, .54, .31], coping[0], surface.stone);
    mesh.box([x, terrace + .57, apron + 6.95], [.433, .106, .43], coping[2], surface.stone);
    urn(mesh, x, terrace + .63, apron + 6.95, .206, 0xa87555);
  }
  for (let i = -3; i <= 3; i++) {
    mesh.box([axis + i * .306, terrace + .064, apron + 3.59], [.174, .014, .174], 0x938874, surface.stone, Math.PI * .25);
  }
  plants.shrubs(mesh, west - .77, terrace, apron + 6.69, 1.72, .56, .34, 14);
  plants.tree(mesh, west - 2.58, terrace, apron + 6.92, 3.28, 'olive');
  plants.tree(mesh, east + 3.7, terrace, apron + 6.06, 4.84, 'pine');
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
  const anchorage = bank(p, -1, .38, .36);
  mesh.stem(anchorage, [anchorage[0], .56, anchorage[2]], .063, .056, 0x686457, 8);
  mesh.stem(at(1.55, y + .023, 0), [anchorage[0], .48, anchorage[2]], .013, .013, 0xb5a076, 5);
}

function outerGardens(mesh: VistaMesh, plants: Planting, stations: Station[]) {
  const grade = (x: number, z: number) => farGrade(stations, x, z);
  pavilion(mesh, { x: 30.05, z: 17.68, y: grade(30.05, 17.68) + .13,
    angle: -Math.PI * .5 + .11, width: 5.86, depth: 3.59, cupola: true });
  pavilion(mesh, { x: -7.76, z: 68.3, y: grade(-7.76, 68.3) + .12,
    angle: -.16, width: 7.5, depth: 3.39, cupola: false });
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
    [28.77, 41.53, 5.57, 'willow'], [31.45, 46.08, 7.4, 'pine'], [23.68, 54.45, 5.31, 'willow'],
    [18.25, 61.3, 6.26, 'olive'], [13.47, 64.37, 4.6, 'maple'],
    [3.58, 67.26, 6.24, 'pine'], [-3.45, 72.9, 5.7, 'willow'], [-13.03, 70.34, 4.91, 'maple'],
  ] as const;
  for (const [x, z, h, kind] of copses) plants.tree(mesh, x, grade(x, z), z, h, kind);

  for (let i = 5; i < stations.length - 4; i += 4) {
    const p = stations[i], offset = plants.between(14, 23);
    const [x, y, z] = bank(p, 1, offset, farHeight(p, offset));
    plants.tree(mesh, x, y, z, plants.between(4.0, 7.9), plants.pick(['maple', 'olive', 'pine'] as const), true);
    if (i % 3 !== 0) {
      const d = plants.between(26.0, 32);
      const [xx, yy, zz] = bank(p, 1, d, farHeight(p, d));
      plants.cypress(mesh, xx, yy, zz, plants.between(4.68, 8.44), plants.between(.56, .9), true);
    }
    if (i % 2 === 1) {
      const d = plants.between(2.61, 3.45);
      const [xx, yy, zz] = bank(p, 1, d, farHeight(p, d));
      plants.shrubs(mesh, xx, yy, zz, .69, .72, .68, 9);
    }
  }
}

export function addHeritageVista(ctx: RenderContext, parent: THREE.Group): (seconds: number) => void {
  const group = new THREE.Group();
  group.name = 'Heritage / canal gardens and south reach';
  const materials = heritageMaterials(ctx.scene), stations = canalStations();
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
  galleryCourt.finish(group, 'spring court, orchard and skiff', materials.solid);
  bathCourt.finish(group, 'promenades and southern parterre', materials.solid);
  structures.finish(group, 'vaulted crossing and far garden masonry', materials.solid);

  const water = new THREE.Mesh(channel(stations), materials.water);
  water.name = 'Heritage / flowing canal';
  group.add(water);
  parent.add(group);
  return seconds => { materials.time.value = seconds; };
}
