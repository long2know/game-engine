import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { seed } from '../museums-paint';
import { point } from '../piazza-stone';
import { grade, type Town } from './terrain';

export const half = Math.PI / 2;
export const turn = Math.PI * 2;

// Hand-laid bipedales with thin lime joints, and a second, unbonded aggregate
// for the excavation floors. The daylight shader supplies the larger stains.
async function surface(s: Studio, brick: boolean, pause?: () => Promise<void>) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = brick ? 256 : 512;
  const g = brush(canvas), random = seed(brick ? 113 : 97);
  g.fillStyle = brick ? '#f3e9e1' : '#eeeae6';
  g.fillRect(0, 0, 512, canvas.height);
  if (brick) for (let row = 0; row < 32; row++) {
    const n = 8 + Math.floor(6 * random()), step = 512 / n, start = -step * random();
    for (let i = 0; i <= n; i++) {
      const x = start + step * i, y = row * 8, light = 76 + 20 * random();
      g.fillStyle = `hsl(${12 + random() * 21} 30% ${light}%)`;
      g.fillRect(x, y, step - 1, 6.1 + random());
      g.fillStyle = '#4618032e';
      g.fillRect(x, y + 6, step - 1, 1);
    }
  }
  for (let i = 0; i < (brick ? 9000 : 35000); i++) {
    if (i && i % 8192 === 0) await pause?.();
    const d = 1 + 5 * random() ** 5;
    g.fillStyle = i % 3 ? '#6d574518' : '#ffffffa1';
    g.fillRect(512 * random(), canvas.height * random(), d, .61 * d);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = s.high ? 8 : 2;
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ name: brick ? 'Laterizio' : 'Scavo', map,
    roughness: .9, vertexColors: true, bumpMap: map, bumpScale: brick ? .041 : .012,
    polygonOffset: !brick, polygonOffsetUnits: -1 });
  m.userData.finish = 'plaster';
  m.userData.noShadow = !brick;
  return m;
}

export async function workshop(s: Studio, town: Town, pause?: () => Promise<void>) {
  function tones(mat: THREE.MeshStandardMaterial, tile?: Vec2) {
    mat.vertexColors = true;
    return (color: number) => ({ mat, tint: new THREE.Color(color), tile });
  }
  const clay = tones(await surface(s, true, pause), [4.38, 2.69]);
  const bed = tones(await surface(s, false, pause), [4.1, 4.1]);
  const stucco = tones(s.finish('plaster', '#ffffff').clone());
  const stone = tones(s.finish('stone', '#ffffff').clone());
  const marble = tones(s.finish('marble', '#ffffff').clone());
  const m = {
    brick: clay(0xb97154), red: clay(0x9c5540), clay: clay(0xcf926a),
    grass: bed(0x84904d), moss: bed(0x687342), earth: bed(0xb19a75), gravel: bed(0xdcc49d),
    shell: stucco(0xe1c19d), slate: stucco(0x77746d), lead: stucco(0x696661), iron: stucco(0x3e453c),
    shadow: stucco(0x382c25), dark: stucco(0x251e1c), oak: stucco(0x613d2a), leaf: stucco(0x556034),
    tuff: stone(0x917459), ash: stone(0x74675c), rubble: stone(0xb39577), basalt: stone(0x5d5952),
    stone: marble(0xc5ac8f), white: marble(0xeddec8), pale: marble(0xdec7a7), porphyry: marble(0x9c5b48),
    granite: marble(0x827d75), cipollino: marble(0x89947e), rose: marble(0xbc8570),
  };
  return { m, s, town, b: new DressingBatch(), random: seed(112), serial: 0 };
}

type Yard = Awaited<ReturnType<typeof workshop>>;
export type Tone = Yard['m']['stone'];

// The two datums are intentional: at() keeps a building level; on() seats
// another fragment on the Quirinal grade, not on its neighbour's foundation.
export class Site {
  readonly p: ReturnType<typeof point>;
  readonly m: Yard['m'];
  readonly random: () => number;

  constructor(readonly yard: Yard, readonly origin: Vec3, readonly yaw: number, readonly name: string) {
    this.m = yard.m;
    this.p = point(origin, yaw);
    this.random = yard.random;
  }

  ground(x: number, z: number) {
    const [u, , v] = this.p(x, 0, z);
    return grade(this.yard.town.terrain, u, v) - this.origin[1];
  }

  // Two landmarks share inseparable blocks with neighbouring houses. Keep
  // those houses and pick up the roof plane used by buildBlocks.
  roof() {
    const [x, y, z] = this.origin, { blocks, terrain } = this.yard.town;
    for (const b of blocks) {
      let inside = false;
      for (let i = 1, j = b.length - 2; i < b.length; j = i, i += 2) {
        if ((b[i + 1] > z) !== (b[j + 1] > z) &&
          x < b[i] + (z - b[i + 1]) * (b[j] - b[i]) / (b[j + 1] - b[i + 1])) inside = !inside;
      }
      if (!inside) continue;
      let hi = -Infinity;
      for (let i = 1; i < b.length; i += 2) hi = Math.max(hi, grade(terrain, b[i], b[i + 1]));
      return hi + Math.max(6.15, b[0]) - y;
    }
    return 0;
  }

  at(x: number, z: number, angle = 0, y = 0) {
    return new Site(this.yard, this.p(x, y, z), this.yaw + angle, this.name);
  }

  on(x: number, z: number, angle = 0, name = this.name) {
    return new Site(this.yard, this.p(x, this.ground(x, z), z), this.yaw + angle, name);
  }

  finish() {
    this.yard.b.finish(this.yard.s.root, `Fori Imperiali / ${this.name}`);
  }

  solid(x: number, y: number, z: number, w: number, h: number, d: number, step = false) {
    this.yard.s.solid(`Fori Imperiali / ${this.name} ${++this.yard.serial}`, this.p(x, y + h / 2, z),
      [w, h, d], this.yaw, step);
  }

  mesh(t: Tone, g: THREE.BufferGeometry, x: number, y: number, z: number, gain = 1) {
    const { position: a, normal, uv } = g.attributes, colors = new Float32Array(3 * a.count);
    for (let i = 0; i < a.count; i++) {
      const nx = Math.abs(normal.getX(i)), top = normal.getY(i) > .7, h = a.getY(i) + y;
      if (t.tile) uv.setXY(i, (nx > .7 ? a.getZ(i) + z : a.getX(i) + x) / t.tile[0],
        (top ? a.getZ(i) + z : h) / t.tile[1]);
      let light = gain * (top ? 1 : .73 + .27 * THREE.MathUtils.clamp(h / 2.4, 0, 1));
      if (t.mat.userData.noShadow) {
        const u = a.getX(i) + x, v = a.getZ(i) + z;
        light *= .925 + .13 * Math.sin(.29 * u - .23 * v) + .087 * Math.sin(.9 * v + .458 * u);
      }
      colors[3 * i] = t.tint.r * light;
      colors[3 * i + 1] = t.tint.g * light;
      colors[3 * i + 2] = t.tint.b * light;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.yard.b.add(t.mat, g.rotateY(this.yaw), this.p(x, y, z));
  }

  block(t: Tone, x: number, y: number, z: number, w: number, h: number, d: number, gain = 1) {
    this.mesh(t, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, gain);
  }

  pier(t: Tone, x: number, y: number, z: number, w: number, h: number, d: number, step = false) {
    this.block(t, x, y, z, w, h, d);
    this.solid(x, y, z, w, h, d, step);
  }

  profile(t: Tone, x: number, y: number, z: number, section: Vec2[], n = 16) {
    this.mesh(t, new THREE.LatheGeometry(section.map(([r, h]) => new THREE.Vector2(r, h)), n), x, y, z);
  }

  cut(t: Tone, path: Vec2[], x: number, y: number, z: number, d: number, gain = 1) {
    const shape = new THREE.Shape(path.map(([u, v]) => new THREE.Vector2(u, v)));
    this.mesh(t, new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), x, y, z - d / 2, gain);
  }

  arch(t: Tone, x: number, spring: number, z: number, r: number, top: number, d: number, n = 10) {
    const path: Vec2[] = [[r, top - spring], [-r, top - spring]];
    for (let i = 0; i <= n; i++) path.push([-r * Math.cos(i * Math.PI / n), r * Math.sin(i * Math.PI / n)]);
    this.cut(t, path, x, spring, z, d);
  }

  rim(t: Tone, x: number, spring: number, z: number, r: number, w: number, d: number, n = 10) {
    const path: Vec2[] = [];
    for (const radius of [r, r + w]) for (let i = 0; i <= n; i++) {
      const a = (radius === r ? i : n - i) * Math.PI / n;
      path.push([radius * Math.cos(a), radius * Math.sin(a)]);
    }
    this.cut(t, path, x, spring, z, d);
  }

  bed(t: Tone, start: number, end: number, left: number, right: number,
    farLeft = left, farRight = right, lift = .045) {
    const nx = Math.ceil(Math.max(right - left, farRight - farLeft) / 3.6), nz = Math.ceil((end - start) / 3.6);
    const g = new THREE.PlaneGeometry(1, 1, nx, nz), a = g.attributes.position;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = left + i / nx * (right - left), v = farLeft + i / nx * (farRight - farLeft);
      const x = u + j / nz * (v - u), z = start + j / nz * (end - start);
      a.setXYZ(j * (nx + 1) + i, x, this.ground(x, z) + lift, z);
    }
    g.computeVertexNormals();
    this.mesh(t, g, 0, 0, 0);
  }
}
