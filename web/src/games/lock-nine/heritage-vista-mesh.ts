import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2, Vec3 } from '../../scene';

export const surface = { plain: 0, courses: 1, stone: 2, ground: 3, leaf: 4, clay: 5 };
const upright = new THREE.Vector3(0, 1, 0);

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

  stem(a: Vec3, b: Vec3, foot: number, head: number, tint: number, sides = 6, material = surface.plain) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start);
    const turn = new THREE.Quaternion().setFromUnitVectors(upright, axis.clone().normalize());
    this.add(new THREE.CylinderGeometry(head, foot, axis.length(), sides)
      .applyQuaternion(turn).translate(...start.lerp(end, .5).toArray()), tint, material, .09);
  }

  lathe(at: Vec3, outline: Vec2[], tint: number, material = surface.stone, sides = 16) {
    this.add(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), sides).translate(...at), tint, material);
  }

  clump(at: Vec3, scale: Vec3, tint: number, seed: number, material = surface.leaf, detail = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail);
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
  }
}

export class Planting {
  constructor(private seed: number) {}

  between(lo: number, hi: number) {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return lo + (hi - lo) * this.seed / 0x100000000;
  }

  pick<T>(palette: readonly T[]): T {
    return palette[Math.floor(this.between(0, palette.length))];
  }

  cypress(mesh: VistaMesh, x: number, y: number, z: number, h: number, r: number, distant = false) {
    const green = this.pick([0x3e5542, 0x456148, 0x4c6341, 0x324d43]);
    const lean = this.between(-.14, .14) * h;
    const trunk: Vec3 = [x - .057 * r, y + .16 * h, z + .099 * r];
    mesh.stem([x, y - .045, z], trunk, .176 * r, .117 * r, 0x5d4a36, 7);
    mesh.stem(trunk, [x + .19 * r, y + .36 * h, z - .12 * r], .118 * r, .067 * r, 0x5d4a36);
    const profile: Vec2[] = [[0, .15], [.44, .19], [.73, .26], [.96, .37], [1, .47], [.88, .61],
      [.63, .76], [.41, .87], [.23, .945], [.11, .982], [0, 1]];
    const g = new THREE.LatheGeometry(profile.map(([r0, y0]) => new THREE.Vector2(r0 * r, y0 * h)), distant ? 9 : 18);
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
    const count = distant ? 7 : 20;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, u = .23 + i * .67 / count + this.between(-.035, .046);
      const after = profile.findIndex(([, height]) => height > u);
      const [r0, u0] = profile[after - 1], [r1, u1] = profile[after];
      const envelope = THREE.MathUtils.lerp(r0, r1, (u - u0) / (u1 - u0));
      const w = r * envelope * this.between(.78, .94);
      const bristle = r * this.between(.18, .32) * (.44 + .56 * envelope);
      mesh.clump([x + w * Math.cos(a) + lean * u ** 2, y + u * h, z + w * Math.sin(a)],
        [bristle, h * this.between(.073, .127), bristle * .91], this.pick([green, 0x52654a, 0x354e3c]),
        a, surface.leaf, distant ? 0 : 1);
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
    const center: Vec3 = [x + h * this.between(-.14, .14), y + h * .53, z + h * this.between(-.12, .12)];
    mesh.stem([x, y - .1, z], center, .051 * h, .028 * h, bark, 7);
    const width = h * (kind === 'pine' ? .43 : kind === 'willow' ? .48 : .39);
    const order = distant ? 4 : 6, yaw = this.between(0, Math.PI);
    for (let i = 0; i < order; i++) {
      const a = yaw + i * 2.39996, spread = this.between(.44, .75) * width;
      const tip: Vec3 = [x + spread * Math.cos(a), y + h * this.between(.70, .91), z + spread * Math.sin(a)];
      const fork: Vec3 = [THREE.MathUtils.lerp(center[0], tip[0], .44), tip[1] - .15 * h,
        THREE.MathUtils.lerp(center[2], tip[2], .47)];
      mesh.stem(center, fork, h * .022, h * .011, bark);
      mesh.stem(fork, tip, h * .013, h * .0049, bark);
      const crown: Vec3 = [tip[0], tip[1] + .047 * h, tip[2]];
      const tall = kind === 'pine' ? .15 : kind === 'willow' ? .19 : .25;
      const r = width * this.between(.36, .51);
      mesh.clump(crown, [r, h * tall * .69, r * .92], this.pick(palette), a);
      for (let k = 0; k < (distant ? 2 : 5); k++) {
        const angle = k * 2.4 + a, rr = this.between(.61, 1) * r;
        const yy = this.between(-.11, .069) * h;
        const top: Vec3 = [crown[0] + rr * Math.cos(angle), crown[1] + yy, crown[2] + rr * Math.sin(angle)];
        const length = kind === 'willow' ? h * this.between(.11, .23) : h * tall * this.between(.36, .59);
        const spread = r * (kind === 'willow' ? .28 : this.between(.37, .65));
        mesh.clump(top, [spread, length, spread * .91], this.pick(palette), angle, surface.leaf, distant ? 0 : 1);
        if (kind === 'willow' && !distant) {
          mesh.clump([top[0] + .10, top[1] - .72 * length, top[2] + .13],
            [spread * .59, length * .96, spread * .52], this.pick(palette), a + k, surface.leaf, 0);
        }
      }
    }
  }

  shrubs(mesh: VistaMesh, x: number, y: number, z: number, rx: number, rz: number, h: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, t = Math.sqrt((i + .4) / count);
      const w = this.between(.20, .39) * Math.min(rx, rz) + .11;
      const rise = h * this.between(.51, .95);
      mesh.clump([x + rx * t * Math.cos(a), y + .43 * rise, z + rz * t * Math.sin(a)],
        [w, .59 * rise, w * 1.15], this.pick([0x526640, 0x627846, 0x778452, 0x49643d]), a);
    }
  }

  flowers(mesh: VistaMesh, x: number, y: number, z: number, rx: number, rz: number,
    count: number, palette: readonly number[]) {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996, r = Math.sqrt(this.between(.028, 1.0));
      const bx = x + rx * Math.cos(angle) * r, bz = z + rz * Math.sin(angle) * r;
      const h = this.between(.12, .35), top: Vec3 = [bx + .063 * Math.cos(angle), y + h, bz + .07 * Math.sin(angle)];
      mesh.stem([bx, y, bz], top, .017, .009, 0x69774c, 4);
      mesh.clump([bx, y + .067, bz], [.094, .046, .09], this.pick([0x536d46, 0x75814d]), angle, surface.leaf, 0);
      const tint = this.pick(palette);
      mesh.clump(top, [.037, .059, .037], tint, angle, surface.plain, 0);
      if (h > .21) mesh.clump([top[0] - .041, top[1] - .053, top[2] + .028],
        [.041, .035, .043], tint, angle + 1, surface.plain, 0);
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
