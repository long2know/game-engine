import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import type { Studio } from './art';
import type { tesserae } from './basilica-mosaic';

export interface Works {
  s: Studio;
  b: DressingBatch;
  m: ReturnType<typeof tesserae>;
  solid: Studio['solid'];
}

export const half = Math.PI / 2, turn = Math.PI * 2;
const up: Vec3 = [0, 1, 0];

// Regular UVs along both curves keep the gilding registered to the ribs even
// where an arch changes section or the vault tapers into the lantern.
export function sheet(cols: number, rows: number, point: (u: number, v: number) => Vec3,
  repeat: Vec2 = [1, 1], offset: Vec2 = [0, 0]) {
  const vertices: number[] = [], uv: number[] = [], triangles: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows;
      vertices.push(...point(u, v));
      uv.push(u * repeat[0] + offset[0], v * repeat[1] + offset[1]);
      if (j < rows && i < cols) {
        const p = j * (cols + 1) + i, q = p + cols + 1;
        triangles.push(p, p + 1, q, q, p + 1, q + 1);
      }
    }
  }
  const patch = new THREE.BufferGeometry();
  patch.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  patch.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  patch.setIndex(triangles);
  patch.computeVertexNormals();
  return patch;
}

export function oval(width: number, height: number, portrait?: number) {
  const geometry = new THREE.CircleGeometry(1, width > 3 ? 36 : 24).scale(width / 2, height / 2, 1);
  if (portrait !== undefined) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (portrait + uv.getX(i)) / 4, .38 + .62 * uv.getY(i));
    }
  }
  return geometry;
}

export function strand(points: Vec3[], radius: number, segments = 12, sides = 6) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(path, segments, radius, sides);
}

/** Local +Z is out of the masonry, towards a visitor. */
export class Bay {
  private readonly rotation: THREE.Quaternion;

  constructor(readonly works: Works, readonly origin: Vec3, readonly yaw = 0) {
    this.rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...up), yaw);
  }

  world([x, y, z]: Vec3): Vec3 {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return [this.origin[0] + c * x + s * z, this.origin[1] + y, this.origin[2] - s * x + c * z];
  }

  add(mat: THREE.Material, part: THREE.BufferGeometry, at: Vec3 = [0, 0, 0]) {
    this.works.b.add(mat, part, this.world(at), this.rotation);
  }

  solid(id: string, at: Vec3, size: Vec3) {
    this.works.solid(`basilica-${id}`, this.world(at), size, this.yaw);
  }

  box(mat: THREE.Material, at: Vec3, size: Vec3, id?: string) {
    this.works.b.box(mat, this.world(at), size, 0, this.yaw);
    if (id) this.solid(id, at, size);
  }

  plane(mat: THREE.Material, at: Vec3, size: Vec2) {
    this.works.b.plane(mat, this.world(at), size, this.yaw);
  }

  turned(mat: THREE.Material, at: Vec3, profile: Vec2[], sides = 12) {
    this.works.b.turned(mat, this.world(at), up, profile, this.works.s.high ? sides : Math.max(5, Math.ceil(sides * .7)));
  }

  boss(mat: THREE.Material, at: Vec3, [x, y, z]: Vec3, n = 8) {
    if (!this.works.s.high) n = Math.max(5, Math.round(n * .74));
    this.add(mat, new THREE.SphereGeometry(1, n, Math.ceil(n * .66)).scale(x, y, z), at);
  }

  arch(mat: THREE.Material, at: Vec3, radius: number, width: number, relief = 0, n = 20) {
    this.add(mat, sheet(n, 1, (u, v) => [
      -(radius + v * width) * Math.cos(u * Math.PI), (radius + v * width) * Math.sin(u * Math.PI), 0,
    ]), at);
    if (relief) {
      this.add(mat, barrel(radius, relief, n), at);
      this.add(mat, barrel(radius + width, -relief, n), [at[0], at[1], at[2] - relief]);
    }
  }
}

export function barrel(radius: number, length: number, n: number, tiles: Vec2 = [1, 1]) {
  return sheet(n, 1, (u, v) => [
    -radius * Math.cos(Math.PI * u), radius * Math.sin(Math.PI * u), (v - 1) * length,
  ], tiles);
}

export function archway(f: Bay, y: number, r: number, top: number, depth: number, coffered = true) {
  const { m, s } = f.works;
  const n = coffered ? (s.high ? 20 : 14) : (s.high ? 14 : 10);
  for (const side of [-1, 1]) {
    f.add(m.stone, sheet(n, 1, (u, v) => {
      const rise = y + r * Math.sin(u * Math.PI);
      return [-side * r * Math.cos(u * Math.PI), rise + v * (top - rise), side === 1 ? 0 : -depth];
    }));
  }
  f.add(coffered ? m.vault : m.cream, barrel(r, depth, n, [8, 3]), [0, y, 0]);
  f.arch(m.marble, [0, y, .11], r, .51, .12, n);
  f.arch(m.gold, [0, y, .135], r + .05, .055, 0, n);
  f.arch(m.ochre, [0, y, .14], r + .16, .2, 0, n);
  f.arch(m.marble, [0, y, .21], r + .43, .17, coffered ? .23 : 0, n);
  f.box(m.cream, [0, y + r + .29, .17], [.43, .7, .36]);
  f.boss(m.gold, [0, y + r + .31, .4], [.18, .25, .1], 6);
}

export function pilaster(f: Bay, x: number, height: number, width: number, z = 0) {
  const { m } = f.works;
  const depth = width * .47;
  const base = height * .145, cap = height * .10;
  const shaft = height - base - cap;
  f.box(m.marble, [x, height / 2, z + depth / 2], [width, height, depth]);
  f.box(m.ochre, [x, base + shaft / 2, z + depth], [.68 * width, shaft, .067]);
  f.box(m.jasper, [x, base + shaft / 2, z + depth + .04], [.3 * width, shaft, .036]);
  f.box(m.verde, [x, base * .51, z + depth], [.73 * width, base * .62, .05]);
  f.box(m.jasper, [x, base * .51, z + depth + .03], [.58 * width, base * .52, .05]);
  for (const [y, h, w, mat] of [
    [base * .08, base * .16, 1.33, m.verde], [base * .2, base * .09, 1.19, m.ochre],
    [base * .89, base * .15, 1.26, m.marble], [base, .09, 1.14, m.gold],
    [height - cap, .1, 1.14, m.gold], [height - .52 * cap, cap * .75, 1.07, m.ochre],
    [height - .18 * cap, cap * .16, 1.36, m.gold], [height - .045 * cap, cap * .12, 1.49, m.marble],
  ] as const) f.box(mat, [x, y, z + depth * .65], [width * w, h, depth * w]);
  for (const side of [-1, 1]) {
    f.plane(m.gold, [x + side * width * .315, base + shaft / 2, z + depth + .044], [.045 * width, shaft]);
    f.add(m.cream, new THREE.TorusGeometry(width * .138, width * .058, 4, 8),
      [x + side * width * .45, height - .37 * cap, z + depth * 1.21]);
  }
  for (let i = -2; i <= 2; i++) {
    const leaf = new THREE.OctahedronGeometry(1).scale(.12 * width, (.26 + .04 * Math.abs(i)) * cap, width * .16);
    f.add(i % 2 ? m.gold : m.cream, leaf.rotateZ(-.17 * i), [x + i * .19 * width, height - cap * .64, z + depth * 1.21]);
  }
}

export function marbleColumn(f: Bay, x: number, z: number, y: number, h: number, r: number) {
  const { m } = f.works;
  f.box(m.cream, [x, y + h * .045, z], [r * 2.59, h * .09, r * 2.59]);
  f.turned(m.jasper, [x, y, z], [[r, .09 * h], [r * 1.01, h * .32], [r * .84, h * .88]]);
  f.turned(m.ochre, [x, y, z], [[r * 1.24, h * .081], [r * 1.24, h * .105], [r * .97, h * .13]]);
  f.turned(m.gold, [x, y, z], [[r, h * .855], [r, h * .88], [r * .89, h * .89],
    [r * 1.32, h * .96], [r * 1.32, h * .978]]);
  f.box(m.cream, [x, y + h * .98, z], [r * 2.85, h * .05, r * 2.85]);
}

export function effigy(f: Bay, at: Vec3, height: number, pose: number, metal = false) {
  const { m, s } = f.works;
  const garment = metal ? m.bronze : m.marble, shawl = metal ? m.gold : m.cream;
  const statue = new Bay(f.works, f.world(at), f.yaw + (pose % 2 ? .28 : -.22));
  const scale = height / 2.05;
  const p = (x: number, y: number, z: number): Vec3 => [x * scale, y * scale, z * scale];
  const lean = pose % 2 ? 1 : -1;
  const detail = s.high && !metal;
  const folds = [0, .37, .31, .29, .26, .25, .23, .205, .227, .25, .28, .24, .09, 0];
  statue.add(garment, sheet(detail ? 32 : 18, folds.length - 1, (u, v) => {
    const a = u * turn, h = 1.86 * v;
    const r = folds[Math.round(v * (folds.length - 1))];
    const t = a + .4 * Math.sin(5 * v + a) + .25 * h;
    const ridge = (Math.sin(t * 8) + .7 * Math.cos(13 * t)) * (1 - .5 * v);
    const knee = Math.exp(-((v - .37) ** 2) * 60) * Math.max(0, Math.cos(a + lean * .53)) ** 8;
    return p(lean * .053 * Math.sin(h * 3) + r * Math.sin(a) * (1 + .15 * ridge),
      Math.max(0, h - .151 + v * .08 + .022 * Math.cos(4 * t)), r * Math.cos(a) * (.73 + .2 * ridge) + .108 * knee);
  }));
  statue.add(shawl, sheet(12, 5, (u, v) => {
    const a = (u - .5) * 3.19, fold = Math.sin(v * 15 + a * 1.4);
    return p(.24 * Math.sin(a) - .021 * lean, 1.06 + .41 * v + .14 * lean * Math.sin(a) + .041 * a * a,
      (.209 + .024 * fold) * Math.cos(a) + .022);
  }));
  for (const side of [-1, 1]) {
    const raised = side === lean;
    const end = raised ? p(side * .39, 1.23 + .31 * (pose % 3), .26) : p(side * .12, 1.09, .32);
    statue.add(garment, strand([p(side * .19, 1.51, -.018), p(side * .34, 1.28, .08), end], scale * .114, 6, 7));
    statue.boss(garment, end, p(.113, .113, .113), 6);
    statue.boss(garment, [end[0], end[1] + scale * .072, end[2]], p(.058, .126, .064), 6);
    if (raised && pose % 3 === 1) {
      statue.turned(m.gold, [end[0], 0, end[2]], [[.022 * scale, 0], [.022 * scale, 2.15 * scale]], 6);
      statue.box(m.gold, [end[0], 2 * scale, end[2]], p(.19, .04, .04));
    }
    if (!raised) statue.box(shawl, [end[0], end[1] + .14 * scale, end[2] - .065 * scale], p(.23, .316, .08));
  }
  statue.boss(garment, p(-.043 * lean, 1.76, 0), p(.1, .16, .109), 6);
  statue.add(garment, sheet(detail ? 20 : 12, detail ? 14 : 8, (u, v) => {
    const t = (u - .5) * turn, a = t - .48 * Math.sin(t);
    const h = 2 * v - 1, r = Math.sqrt(1 - h * h);
    const ridge = Math.exp(-(a * a * 20 + (h + .2) ** 2 * 6)) * .064;
    const orbit = Math.exp(-((Math.abs(a) - .38) ** 2 * 21 + (h + .04) ** 2 * 56)) * .031;
    return p(-.056 * lean + .131 * r * Math.sin(a), 1.88 + .168 * h,
      .039 + .14 * r * Math.cos(a) + ridge - orbit);
  }));
  statue.add(shawl, sheet(16, 5, (u, v) => {
    const a = turn * u, hairline = -.43 + .96 * Math.cos(a) + .12 * Math.sin(a * 5);
    const b = hairline + v * (half - hairline);
    const r = .163 * Math.cos(b) * (1 + .086 * Math.sin(7 * a + 4 * v));
    return p(-.056 * lean + r * Math.sin(a), 1.89 + .182 * Math.sin(b), .014 + r * Math.cos(a));
  }));
  if (pose % 2) statue.boss(shawl, p(-.056 * lean, 1.758, .113), p(.083, .108, .072), 8);
}
