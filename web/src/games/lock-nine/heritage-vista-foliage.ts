import * as THREE from 'three';
import type { Vec3 } from '../../scene';

export class GardenSeed {
  constructor(private seed: number) {}

  between(lo: number, hi: number) {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return lo + (hi - lo) * this.seed / 0x100000000;
  }

  pick<T>(palette: readonly T[]): T {
    return palette[Math.floor(this.between(0, palette.length))];
  }
}

export const shoot = { broad: 0, needle: 1, narrow: 2, herb: 3 };

// Draw tapered blades and their midribs into four small mipmapped branch masks.
export function leafAtlas(seed: number) {
  const random = new GardenSeed(seed);
  const size = 256, data = new Uint8Array(size * size * 2);
  for (const kind of Object.values(shoot)) {
    const col = (kind % 2) * 128, row = Math.floor(kind / 2) * 128;
    const blade = (x: number, y: number, dx: number, dy: number, radius: number, tone: number) => {
      const span = Math.hypot(dx, dy);
      const x0 = Math.max(1, Math.floor(x + Math.min(0, dx) - radius));
      const x1 = Math.min(126, Math.ceil(x + Math.max(0, dx) + radius));
      const y0 = Math.max(1, Math.floor(y + Math.min(0, dy) - radius));
      const y1 = Math.min(126, Math.ceil(y + Math.max(0, dy) + radius));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const t = ((i - x) * dx + (j - y) * dy) / (span * span);
        const d = Math.abs((i - x) * dy - (j - y) * dx) / span;
        if (d > radius * 4 * t * (1 - t)) continue;
        const k = 2 * ((j + row) * size + i + col);
        data[k] = Math.min(255, tone + 31 * t + (d < .55 ? 19 : 0));
        data[k + 1] = 255;
      }
    };
    const needles = kind === shoot.needle, herb = kind === shoot.herb;
    const count = needles ? 19 : herb ? 12 : 14;
    blade(64, 0, 0, 112, 1.7, 52);
    for (let i = 0; i < count; i++) {
      const u = (i + .5) / count, side = i % 2 ? 1 : -1;
      const y = 3 + u * (herb ? 33 : 92);
      const dx = side * random.between(30, 49) * (1 - .72 * u * u);
      const dy = herb ? random.between(35, 76) : random.between(11, 27);
      blade(64, y, dx, dy, 1.15, 68);
      for (let j = 0; j < (needles ? 13 : 9); j++) {
        const t = random.between(.13, 1);
        const a = random.between(-.45, 1.86) + (herb || needles ? .44 : 0);
        const length = random.between(10, kind === shoot.broad ? 18 : 25);
        const r = kind === shoot.narrow ? 2.3 : needles ? 1.35 : random.between(2.9, 5.5);
        blade(64 + t * dx, y + t * dy, side * length * Math.cos(a), length * Math.sin(a),
          r, random.between(55, 209));
      }
    }
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RGFormat);
  map.name = 'Heritage / leaf blades and twig coverage';
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Fixed in world space, so the same branch is seen through the glass and in the bath mirror.
export class Sprays {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly uv: number[] = [];
  private readonly indices: number[] = [];

  add(base: Vec3, width: number, length: number, yaw: number, pitch: number, tint: number, kind: number) {
    const [x, y, z] = base, c = Math.cos(yaw), s = Math.sin(yaw), ink = new THREE.Color(tint);
    const first = this.position.length / 3;
    const roll = .83 * Math.sin(first * 3.97), tilt = Math.sin(pitch), run = Math.cos(pitch);
    const across = Math.cos(roll), twist = Math.sin(roll);
    for (const t of [0, 1]) for (const side of [-1, 1]) {
      const span = side * width * .5, reach = t * length * run + span * tilt * twist;
      this.position.push(x + c * reach - s * span * across, y + t * length * tilt - span * run * twist,
        z + s * reach + c * span * across);
      this.normal.push(c - .39 * side * s, .16 + .76 * t * tilt, s + .39 * side * c);
      const light = .72 + .56 * t;
      this.color.push(ink.r * light, ink.g * light, ink.b * light);
      const flip = first % 8 === 0 ? side : -side;
      this.uv.push(.5 * (kind % 2 + .5 + .49 * flip), .5 * (Math.floor(kind / 2) + .01 + .98 * t));
    }
    this.indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }

  finish(parent: THREE.Group, material: THREE.ShaderMaterial) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = 'Heritage / garden sprays';
    parent.add(mesh);
    return g;
  }
}
