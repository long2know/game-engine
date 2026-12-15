import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2, Vec3 } from '../../scene';
import { GardenSeed, shoot, Sprays } from './heritage-vista-foliage';

export const surface = {
  plain: 0, courses: 1, stone: 2, ground: 3, leaf: 4, clay: 5, flag: 6, bark: 7, petal: 8,
  lamp: 9, opal: 10, gilt: 11, slate: 12, crag: 13,
};
const upright = new THREE.Vector3(0, 1, 0);
const cores = [0, 1].map(detail => {
  const sphere = new THREE.IcosahedronGeometry(1, detail);
  const indexed = mergeVertices(sphere.deleteAttribute('uv').deleteAttribute('normal'));
  indexed.computeVertexNormals();
  return indexed;
});

export class VistaMesh {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, tint: number, material = surface.plain, variation = 0) {
    const points = geometry.getAttribute('position');
    const count = points.count;
    const ink = new THREE.Color(tint);
    const rgb = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const mottling = 1 + variation * Math.sin(17.2 * points.getX(i) + 32.7 * points.getY(i) + 21.3 * points.getZ(i));
      rgb.set([ink.r * mottling, ink.g * mottling, ink.b * mottling], i * 3);
    }
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
    geometry.deleteAttribute('uv');
    geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    geometry.setAttribute('finish', new THREE.BufferAttribute(new Float32Array(count).fill(material), 1));
    this.parts.push(geometry);
  }

  face(points: readonly Vec3[], tint: number, material = surface.plain) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    g.setIndex(points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
    g.computeVertexNormals();
    this.add(g, tint, material);
  }

  ground(outline: Vec2[], y: number, tint: number, material = surface.ground) {
    const loops = outline.map(([x, z]) => new THREE.Vector2(x, z));
    const indices = THREE.ShapeUtils.triangulateShape(loops, []);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(loops.flatMap(({ x, y: z }) => [x, y, z]), 3));
    g.setIndex(indices.flatMap(([a, b, c]) => [a, c, b]));
    g.computeVertexNormals();
    this.add(g, tint, material);
  }

  box(at: Vec3, size: Vec3, tint: number, material = surface.plain, yaw = 0) {
    this.add(new THREE.BoxGeometry(...size).rotateY(yaw).translate(...at), tint, material);
  }

  flag([x, y, z]: Vec3, width: number, depth: number, tint: number) {
    const positions: number[] = [], indices: number[] = [];
    const chip = (i: number) => .028 + .021 * Math.sin(71.62 * x + 34.1 * z + 7.94 * i);
    for (const [inset, drop] of [[.023, 0], [0, .014], [0, .055]]) {
      const w = width * .5 - inset, d = depth * .5 - inset;
      for (const [u, v] of [[-w + chip(0), -d], [-w, -d + chip(0)], [-w, d - chip(1)], [-w + chip(1), d],
        [w - chip(2), d], [w, d - chip(2)], [w, -d + chip(3)], [w - chip(3), -d]]) {
        positions.push(x + u, y - drop, z + v);
      }
    }
    for (let i = 1; i < 7; i++) indices.push(0, i, i + 1);
    for (let i = 0; i < 16; i++) {
      const j = i % 8 === 7 ? i - 7 : i + 1;
      indices.push(i, i + 8, j + 8, i, j + 8, j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    for (let i = 0; i < 8; i++) g.getAttribute('normal').setXYZ(i, 0, 1, 0);
    this.add(g, tint, surface.flag, .07);
  }

  stem(a: Vec3, b: Vec3, foot: number, head: number, tint: number, sides = 6, material = surface.plain) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start);
    const turn = new THREE.Quaternion().setFromUnitVectors(upright, axis.clone().normalize());
    this.add(new THREE.CylinderGeometry(head, foot, axis.length(), sides, 1, material === surface.bark)
      .applyQuaternion(turn).translate(...start.lerp(end, .5).toArray()), tint, material, .09);
  }

  lathe(at: Vec3, outline: Vec2[], tint: number, material = surface.stone, sides = 16) {
    this.add(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), sides).translate(...at), tint, material);
  }

  clump(at: Vec3, scale: Vec3, tint: number, seed: number, material = surface.leaf, detail = 1) {
    const g = cores[detail].clone();
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = 1 + .14 * Math.sin(7 * x + 5.3 * y + 3.1 * z + seed) * Math.cos(6.1 * z - 4.7 * y + seed);
      p.setXYZ(i, r * x + .08 * y, r * y, r * z - .048 * y);
    }
    g.scale(...scale).rotateY(seed).translate(...at);
    this.add(g, tint, material, .15);
  }

  finish(parent: THREE.Group, name: string, material: THREE.ShaderMaterial) {
    const g = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    if (!g) throw new Error(`Heritage vista: couldn't batch ${name}`);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `Heritage / ${name}`;
    parent.add(mesh);
    return g;
  }
}

export class Planting extends GardenSeed {
  readonly sprays = new Sprays();

  tuft(mesh: VistaMesh, at: Vec3, radius: number, height: number, tint: number, kind: number, count: number) {
    const phase = this.between(0, 6.283);
    mesh.clump(at, [.66 * radius, .66 * height, .61 * radius], tint, phase, surface.leaf, 0);
    for (let i = 0; i < count; i++) {
      const droop = kind !== shoot.herb && i % 3 === 0;
      const a = i * 2.39996 + phase, spread = radius * this.between(.12, .53);
      const base: Vec3 = [at[0] + spread * Math.cos(a), at[1] - this.between(-.21, .39) * height,
        at[2] + spread * Math.sin(a)];
      const rise = height * this.between(.47, 1.23) * (droop ? -.76 : 1), run = radius * this.between(.37, .81);
      this.sprays.add(base, radius * this.between(1.13, 1.84), Math.hypot(rise, run), a, Math.atan2(rise, run), tint, kind);
    }
  }

  cypress(mesh: VistaMesh, x: number, y: number, z: number, h: number, r: number, distant = false) {
    const green = this.pick([0x3e5542, 0x456148, 0x4c6341, 0x324d43]);
    const lean = this.between(-.14, .14) * h;
    const trunk: Vec3 = [x - .057 * r, y + .16 * h, z + .099 * r];
    mesh.stem([x, y - .045, z], trunk, .176 * r, .117 * r, 0x5d4a36, 7, surface.bark);
    mesh.stem(trunk, [x + .19 * r, y + .36 * h, z - .12 * r], .118 * r, .067 * r, 0x5d4a36, 6, surface.bark);
    const profile: Vec2[] = [[0, .15], [.44, .19], [.73, .26], [.96, .37], [1, .47], [.88, .61],
      [.63, .76], [.41, .87], [.23, .945], [.11, .982], [0, 1]];
    const g = new THREE.LatheGeometry(profile.map(([r0, y0]) => new THREE.Vector2(.66 * r0 * r, y0 * h)), distant ? 8 : 12);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const xf = p.getX(i), yf = p.getY(i), zf = p.getZ(i);
      const u = yf / h, a = Math.atan2(xf, zf);
      const lobe = 1 + .085 * Math.sin(13.7 * u + 3 * a) + .075 * Math.cos(27.5 * u - 5 * a);
      const tilt = .026 * h * Math.sin(3 * a + 8.1 * u) * Math.sin(Math.PI * u);
      p.setXYZ(i, x + xf * lobe + lean * u ** 2, y + yf + tilt, z + zf * lobe);
    }
    g.computeVertexNormals();
    mesh.add(g, green, surface.leaf, .19);
    const count = distant ? 34 : 146;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + lean, u = .18 + i * .75 / count + this.between(-.021, .024);
      const after = profile.findIndex(([, height]) => height > u);
      const [r0, u0] = profile[after - 1], [r1, u1] = profile[after];
      const envelope = THREE.MathUtils.lerp(r0, r1, (u - u0) / (u1 - u0));
      const w = r * envelope * this.between(.55, .84);
      const bristle = r * (.17 + .83 * envelope), length = h * this.between(.056, .134);
      this.sprays.add([x + w * Math.cos(a) + lean * u ** 2, y + u * h - .31 * length, z + w * Math.sin(a)],
        bristle * this.between(.63, 1.13), length, a, this.between(1.19, 1.69),
        this.pick([green, green, 0x52654a, 0x354e3c, 0x536d49]), shoot.needle);
    }
  }

  tree(mesh: VistaMesh, x: number, y: number, z: number, h: number, kind: 'olive' | 'pine' | 'willow' | 'maple',
    distant = false) {
    const palette = {
      olive: [0x7d8960, 0x657a56, 0x667454, 0x8e9870, 0x4f634b],
      pine: [0x485d45, 0x4e694b, 0x637b50, 0x3a5443, 0x748251],
      willow: [0x788b4d, 0x657e40, 0x586e3e, 0x879853, 0x9a9d57],
      maple: [0xb08046, 0x977342, 0xaa8e52, 0x788352, 0x987143],
    }[kind];
    const bark = kind === 'willow' ? 0x655b42 : 0x665344;
    const foliage = kind === 'maple' ? shoot.broad : kind === 'pine' ? shoot.needle : shoot.narrow;
    const center: Vec3 = [x + h * this.between(-.12, .12), y + h * this.between(.38, .52), z + h * this.between(-.12, .12)];
    const bend: Vec3 = [x + h * this.between(-.045, .045), y + h * .19, z + h * this.between(-.04, .04)];
    mesh.stem([x, y - .10, z], bend, .036 * h, .024 * h, bark, 7, surface.bark);
    mesh.stem(bend, center, .025 * h, .017 * h, bark, 7, surface.bark);
    const width = h * (kind === 'pine' ? .43 : kind === 'willow' ? .48 : .39);
    const order = distant ? 4 : 6, yaw = this.between(0, Math.PI);
    for (let i = 0; i < order; i++) {
      const a = yaw + i * 2.39996, spread = this.between(.44, .75) * width;
      const tip: Vec3 = [x + spread * Math.cos(a), y + h * this.between(.70, .91), z + spread * Math.sin(a)];
      const fork: Vec3 = [THREE.MathUtils.lerp(center[0], tip[0], .44), tip[1] - .15 * h,
        THREE.MathUtils.lerp(center[2], tip[2], .47)];
      const joint = i === 0 ? 1 : .8 + .18 * Math.sin(3.57 * i);
      mesh.stem([THREE.MathUtils.lerp(bend[0], center[0], joint), THREE.MathUtils.lerp(bend[1], center[1], joint),
        THREE.MathUtils.lerp(bend[2], center[2], joint)], fork, h * .015, h * .009, bark, 5, surface.bark);
      mesh.stem(fork, tip, h * .009, h * .003, bark, 4, surface.bark);
      const crown: Vec3 = [tip[0], tip[1] + .047 * h, tip[2]];
      const tall = kind === 'pine' ? .15 : kind === 'willow' ? .19 : .25;
      const r = width * this.between(.38, .54);
      this.tuft(mesh, crown, r, h * tall * .79, this.pick(palette), foliage, distant ? 4 : 12);
      for (let k = 0; k < (distant ? 3 : 6); k++) {
        const angle = k * 2.4 + a, rr = this.between(.61, 1) * r;
        const yy = this.between(-.105, .089) * h;
        const top: Vec3 = [crown[0] + rr * Math.cos(angle), crown[1] + yy, crown[2] + rr * Math.sin(angle)];
        if (!distant) mesh.stem(k % 2 ? fork : tip, top, h * .005, h * .0016, bark, 4, surface.bark);
        const length = h * tall * this.between(.35, .61), spread = r * this.between(.4, .68);
        this.tuft(mesh, top, spread, length, this.pick(palette), foliage, distant ? 3 : 9);
        if (kind === 'willow') {
          for (let j = 0; j < 4; j++) {
            this.sprays.add(top, spread * .94, this.between(.18, .37) * h, angle + 1.74 * j,
              this.between(-1.56, -1.21), this.pick(palette), shoot.narrow);
          }
        }
      }
    }
  }

  shrubs(mesh: VistaMesh, x: number, y: number, z: number, rx: number, rz: number, h: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, t = Math.sqrt((i + .4) / count);
      const w = this.between(.20, .39) * Math.min(rx, rz) + .11;
      const rise = h * this.between(.51, .95);
      this.tuft(mesh, [x + rx * t * Math.cos(a), y + .39 * rise, z + rz * t * Math.sin(a)],
        w, .66 * rise, this.pick([0x526640, 0x627846, 0x778452, 0x49643d]), shoot.herb, 6);
    }
  }

  private blossom(mesh: VistaMesh, [x, y, z]: Vec3, tint: number, spike: boolean) {
    const positions: number[] = [], normals: number[] = [], indices: number[] = [];
    const size = this.between(.76, 1.23), phase = this.between(0, 6.283);
    const petals = spike ? 13 : 7;
    for (let i = 0; i < petals; i++) {
      const t = i / petals, a = phase + (spike ? i * 2.39996 : t * 6.283);
      const r = size * (spike ? .029 - .015 * t : .043);
      const rise = size * (spike ? .106 * t : 0);
      const lift = this.between(.35, 1.0) + (spike ? .46 : 0);
      const first = positions.length / 3;
      for (const [angle, length, h] of [[a, 0, 0], [a - .53, .75, .47], [a, 1, lift], [a + .53, .75, .47]]) {
        const tilt = spike ? 0 : .72 * length * Math.cos(angle - phase);
        positions.push(x + r * length * Math.cos(angle) + .24 * rise * Math.cos(phase), y + rise + r * (h + tilt),
          z + r * length * Math.sin(angle) + .24 * rise * Math.sin(phase));
        normals.push(-lift * Math.cos(angle), 1, -lift * Math.sin(angle));
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3,
        first, first + 2, first + 1, first, first + 3, first + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setIndex(indices);
    mesh.add(g, tint, surface.petal, .20);
    const lean = spike ? .025 * size : 0;
    mesh.stem([x, y, z], [x + lean * Math.cos(phase), y + size * (spike ? .105 : .015), z + lean * Math.sin(phase)], spike ? .008 : .014,
      spike ? .005 : .011, spike ? tint : 0xe6ad48, 5, surface.petal);
  }

  flowers(mesh: VistaMesh, x: number, y: number, z: number, rx: number, rz: number,
    count: number, palette: readonly number[], spike = false) {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996, r = Math.sqrt(this.between(.028, 1.0));
      const bx = x + rx * Math.cos(angle) * r, bz = z + rz * Math.sin(angle) * r;
      const h = this.between(.16, .39), top: Vec3 = [bx + .08 * Math.cos(angle), y + h, bz + .076 * Math.sin(angle)];
      mesh.stem([bx, y - .085, bz], top, .006, .003, 0x69774c, 4, surface.leaf);
      for (const side of [-1, 1]) {
        this.sprays.add([bx, y - .066, bz], .21, h * .92, angle + side * 1.66,
          this.between(.61, 1.32), this.pick([0x536d46, 0x75814d, 0x425e38]), shoot.herb);
      }
      this.blossom(mesh, top, this.pick(palette), spike);
    }
  }

  reeds(mesh: VistaMesh, x: number, y: number, z: number, r: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = this.between(0, 6.283), reach = this.between(.15, .55);
      const bx = x + reach * r * Math.cos(a), bz = z + reach * r * Math.sin(a);
      const h = this.between(.26, .79) * r;
      const mid: Vec3 = [bx + .085 * Math.cos(a), y + .51 * h, bz + .085 * Math.sin(a)];
      const tip: Vec3 = [bx + .22 * Math.cos(a), y + h, bz + .19 * Math.sin(a)];
      const root: Vec3 = [bx, y, bz];
      const tint = this.pick([0x71834d, 0x79894e, 0x8f8e51, 0x617344]);
      mesh.stem(root, mid, .029, .032, tint, 3, surface.leaf);
      mesh.stem(mid, tip, .033, .002, tint, 3, surface.leaf);
      if (i % 7 === 0) mesh.stem([tip[0], tip[1] - .038, tip[2]], [tip[0], tip[1] + .055, tip[2]], .026, .019, 0x806344);
    }
  }
}
