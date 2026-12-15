import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import type { Studio } from './art';
import { inscription, type tesserae } from './basilica-mosaic';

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

export function oval(width: number, height: number) {
  return new THREE.CircleGeometry(1, width > 3 ? 40 : 24).scale(width / 2, height / 2, 1);
}

// Source rectangles are measured from the top left; the UVs face out of the masonry.
export function inset(part: THREE.BufferGeometry, x: number, y: number, w: number, h: number, atlas: Vec2 = [1408, 1280]) {
  const uv = part.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x + 2 + uv.getX(i) * (w - 4)) / atlas[0], 1 - (y + 2 + (1 - uv.getY(i)) * (h - 4)) / atlas[1]);
  }
  return part;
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

  letters(name: Parameters<typeof inscription>[1], at: Vec3, size: Vec2) {
    this.add(this.works.m.text, inscription(new THREE.PlaneGeometry(...size), name), at);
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
  f.add(coffered ? m.vault : m.cream, barrel(r, depth, n, [6, 2]), [0, y, 0]);
  f.arch(m.marble, [0, y, .11], r, .51, .12, n);
  f.arch(m.gold, [0, y, .135], r + .05, .055, 0, n);
  f.arch(m.cream, [0, y, .14], r + .16, .2, 0, n);
  f.arch(m.marble, [0, y, .21], r + .43, .17, coffered ? .23 : 0, n);
  f.box(m.cream, [0, y + r + .29, .17], [.43, .7, .36]);
  f.boss(m.gold, [0, y + r + .31, .4], [.18, .25, .1], 6);
}

export function pilaster(f: Bay, x: number, height: number, width: number, z = 0) {
  const { m, s } = f.works;
  const depth = width * .47;
  const base = height * .128, cap = height * .108;
  const shaft = height - base - cap;
  f.box(m.marble, [x, height / 2, z + depth * .47], [width, height, depth * .94]);
  // Maderno's seven flutes are cabled low down and hollow above the third.
  f.add(m.marble, sheet(s.high ? 42 : 28, 3, (u, v) => {
    const row = Math.round(v * 3);
    const t = [0, .318, .326, 1][row], groove = Math.sin(7 * Math.PI * u) ** 2;
    return [x + (u - .5) * width * .92, base + t * shaft, z + depth + width * (.032 + groove * (row < 2 ? .017 : -.053))];
  }));
  f.box(m.marble, [x, base * .5, z + depth * .58], [width * 1.09, base, depth * 1.15]);
  f.box(m.shade, [x, base * .53, z + depth * 1.16], [.91 * width, base * .57, .02]);
  f.box(m.marble, [x, base * .53, z + depth * 1.17], [.83 * width, base * .51, .025]);
  for (const [y, h, w, mat] of [
    [base * .08, base * .16, 1.31, m.shade], [base * .19, base * .075, 1.22, m.cream],
    [base * .87, base * .09, 1.28, m.marble], [base * .936, .068, 1.13, m.shade], [base, .11, 1.18, m.cream],
    [height - cap, .085, 1.1, m.marble], [height - cap * .92, .08, 1.16, m.cream],
    [height - .15 * cap, cap * .14, 1.32, m.cream], [height - .04 * cap, cap * .1, 1.46, m.marble],
  ] as const) f.box(mat, [x, y, z + depth * .65], [width * w, h, depth * w]);
  f.add(m.panels, inset(sheet(8, 4, (u, v) => [
    x + (u - .5) * width * (1.02 + .34 * v), height - cap * (.96 - .855 * v),
    z + depth * (1.07 + .24 * v + .095 * Math.sin(7 * Math.PI * u)),
  ]), 1152, 0, 256, 256));
  for (const side of [-1, 1]) {
    f.add(m.marble, new THREE.TorusGeometry(width * .086, width * .035, 4, 8),
      [x + side * width * .53, height - .265 * cap, z + depth * 1.36]);
  }
}

export function revet(f: Bay, slot: number, width: number, height: number, at: Vec3) {
  const carved = slot < 4;
  const panel = sheet(carved ? 5 : 2, carved ? 14 : 4, (u, v) => {
    const relief = carved ? Math.sin(3 * Math.PI * v) ** 2 * .115 : Math.max(0, 5 * v - 4) * .063;
    return [(u - .5) * width, (v - .5) * height, Math.sin(Math.PI * u) * relief];
  });
  f.add(f.works.m.panels, inset(panel, slot * 192, 0, 192, 1280), at);
}

export function marbleColumn(f: Bay, x: number, z: number, y: number, h: number, r: number, shaft = f.works.m.jasper) {
  const { m } = f.works;
  f.box(m.cream, [x, y + h * .045, z], [r * 2.59, h * .09, r * 2.59]);
  f.turned(shaft, [x, y, z], [[r, .09 * h], [r * 1.01, h * .32], [r * .84, h * .88]]);
  f.turned(m.ochre, [x, y, z], [[r * 1.24, h * .081], [r * 1.24, h * .105], [r * .97, h * .13]]);
  f.turned(m.gold, [x, y, z], [[r, h * .855], [r, h * .88], [r * .89, h * .89],
    [r * 1.32, h * .96], [r * 1.32, h * .978]]);
  f.box(m.cream, [x, y + h * .98, z], [r * 2.85, h * .05, r * 2.85]);
}

export function fragment(part: THREE.BufferGeometry, slot: number) {
  return inset(part, 320 * (slot % 4) + 3, 448 * Math.floor(slot / 4) + 3, 314, 442, [1280, 2240]);
}

// The drapery projects beyond the niche. Flatten the upper profile gradually:
// a strongly rounded head would fold its far cheek under at grazing angles.
export function sculpture(f: Bay, at: Vec3, width: number, height: number, slot: number) {
  const { m, s } = f.works;
  const bent = [.15, .132, -.107, .057, .166, -.111, -.073, -.121, .011, -.084, .094, 0, -.19, .108][slot] ?? 0;
  const depth = slot < 4 ? .422 : slot >= 14 ? .179 : .21;
  const part = sheet(s.high ? 10 : 6, s.high ? 14 : 8, (u, v) => {
    const axis = u - .5 - bent * v;
    const roll = Math.exp(-axis * axis * 7) * (.72 + .16 * Math.sin(5.6 * v) + .19 * Math.cos(v * 8.1));
    const face = .648 - .14 * axis * axis;
    return [(u - .5) * width, v * height, depth * THREE.MathUtils.lerp(roll, face, THREE.MathUtils.smoothstep(v, .61, .88))];
  });
  f.add(m.figures, fragment(part, slot), at);
}

type Figure = 'founder' | 'veil' | 'doctor';

export function effigy(f: Bay, at: Vec3, height: number, pose: number, figure: Figure = 'founder') {
  const { m, s } = f.works;
  const metal = figure === 'doctor';
  const garment = metal ? m.bronze : m.marble, shawl = metal ? m.bronze : m.cream;
  const statue = new Bay(f.works, f.world(at), f.yaw + (pose % 2 ? .2 : -.19));
  const scale = height / 2.05;
  const p = (x: number, y: number, z: number): Vec3 => [x * scale, y * scale, z * scale];
  const lean = pose % 2 ? 1 : -1;
  const folds = [0, .36, .32, .3, .27, .24, .23, .22, .227, .25, .28, .24, .09, 0];
  statue.add(garment, sheet(s.high ? 14 : 10, folds.length - 1, (u, v) => {
    const a = u * turn, h = 1.86 * v;
    const r = folds[Math.round(v * (folds.length - 1))];
    const t = a + .35 * Math.sin(5 * v + a + pose) + lean * .25 * h;
    const ridge = (Math.sin(t * 8) + .7 * Math.cos(13 * t)) * (1 - .5 * v);
    const knee = Math.exp(-((v - .37) ** 2) * 60) * Math.max(0, Math.cos(a + lean * .53)) ** 8;
    return p(lean * .064 * Math.sin(h * 3) + r * Math.sin(a) * (1 + .22 * ridge),
      Math.max(0, h - .151 + v * .08 + .022 * Math.cos(4 * t)), r * Math.cos(a) * (.73 + .2 * ridge) + .14 * knee);
  }));
  statue.add(shawl, sheet(10, 7, (u, v) => {
    const a = (u - .5) * 3.37, fold = Math.sin(v * 18 + a * 1.45 + pose);
    const r = .29 + .045 * fold + .12 * (1 - v) ** 3;
    return p(r * Math.sin(a) - .022 * lean, .69 + .73 * v + .23 * lean * Math.sin(a) + .047 * a * a,
      (.24 + .05 * fold) * Math.cos(a) + .042);
  }));
  for (const side of [-1, 1]) {
    const raised = side === lean;
    const end = figure === 'veil' ? p(side * .073, 1.36 + .143 * side * lean, .363)
      : raised ? p(side * .355, 1.23 + .27 * (pose % 3), .26) : p(side * .12, 1.09, .32);
    statue.add(garment, strand([p(side * .19, 1.51, -.018), p(side * .34, 1.27, .08), end], scale * .104, 5, 6));
    statue.boss(garment, end, p(.064, .107, .067), 6);
    if (figure === 'founder' && raised && pose % 3 === 1) {
      statue.turned(m.gold, [end[0], 0, end[2]], [[.022 * scale, 0], [.022 * scale, 2.15 * scale]], 6);
      statue.box(m.gold, [end[0], 2 * scale, end[2]], p(.19, .04, .04));
    }
    if (figure === 'founder' && !raised && pose % 3) {
      statue.add(shawl, new THREE.BoxGeometry(...p(.23, .316, .08)).rotateZ(lean * .3),
        [end[0], end[1] + .14 * scale, end[2] - .065 * scale]);
    }
  }
  statue.boss(garment, p(-.043 * lean, 1.76, 0), p(.1, .16, .109), 6);
  statue.add(garment, sheet(10, 7, (u, v) => {
    const t = (u - .5) * turn, a = t - .48 * Math.sin(t);
    const h = 2 * v - 1, r = Math.sqrt(1 - h * h);
    const ridge = Math.exp(-(a * a * 20 + (h + .2) ** 2 * 6)) * .064;
    const orbit = Math.exp(-((Math.abs(a) - .38) ** 2 * 21 + (h + .04) ** 2 * 56)) * .031;
    return p(-.056 * lean + .131 * r * Math.sin(a), 1.88 + .168 * h,
      .039 + .14 * r * Math.cos(a) + ridge - orbit);
  }));
  statue.add(shawl, sheet(12, 4, (u, v) => {
    const a = turn * u, hairline = -.43 + .96 * Math.cos(a) + .12 * Math.sin(a * 5);
    const b = hairline + v * (half - hairline);
    const r = .163 * Math.cos(b) * (1 + .086 * Math.sin(7 * a + 4 * v));
    return p(-.056 * lean + r * Math.sin(a), 1.89 + .182 * Math.sin(b), .014 + r * Math.cos(a));
  }));
  if (figure === 'veil') {
    statue.add(garment, sheet(14, 6, (u, v) => {
      const a = (u - .5) * 4.3 + Math.PI;
      const r = (.198 + .047 * Math.cos(4 * a)) * (1 - .54 * v);
      return p(r * Math.sin(a) - .047 * lean, 1.38 + .64 * v, r * Math.cos(a) + .08 * v);
    }));
  } else if (figure === 'doctor' && pose < 2) {
    statue.add(m.gold, new THREE.OctahedronGeometry(.19 * scale).scale(.91, 1.64, .62), p(-.056 * lean, 2.08, 0));
  } else if (figure === 'doctor' || (figure === 'founder' && pose % 2)) {
    statue.boss(shawl, p(-.056 * lean, 1.758, .113), p(.083, .108, .072), 8);
  }
}
