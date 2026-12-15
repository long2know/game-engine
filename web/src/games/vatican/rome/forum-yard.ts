import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { plaque, point, sides } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import brick from './forum/laterizio.webp';
import caementicium from './forum/tufo.webp';
import flags from './forum/basoli.webp';
import lawn from './forum/prato.webp';
import gravel from './forum/breccia.webp';
import reliefs from './forum/rilievi.webp';
import foliage from './forum/pino.webp';

export const half = Math.PI / 2;
export const tau = 2 * Math.PI;

const cuts = {
  treasure: [8, 8, 1008, 516], triumph: [1032, 8, 1008, 516],
  captives: [8, 540, 314, 516], procession: [338, 540, 314, 516],
  campaign: [668, 540, 448, 458], siege: [1132, 540, 448, 458], victory: [1596, 540, 444, 396],
  attic: [8, 1072, 1560, 210], door: [1584, 954, 456, 850], leaf: [8, 1298, 320, 235],
  cipollino: [344, 1298, 130, 720], rose: [8, 1549, 248, 248], eagle: [490, 1298, 320, 320],
  eggs: [826, 1298, 738, 125], lorenzo: [826, 1439, 732, 480], key: [490, 1634, 320, 355],
  frieze: [1584, 1820, 452, 220],
};
export type Carving = keyof typeof cuts;

async function materials(art: CommonSurfaces, high: boolean) {
  const loader = new THREE.TextureLoader();
  async function photo(url: string) {
    const texture = await loader.loadAsync(url).catch(cause => {
      throw new Error(`Could not load the Roman Forum texture ${url.split('/').pop()}.`, { cause });
    });
    texture.name = url;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = high ? 8 : 2;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }
  const [aggregate, bricks, sculptures, grass, paving, path, canopy] = await Promise.all(
    [caementicium, brick, reliefs, lawn, flags, gravel, foliage].map(photo));
  function surface(name: string, map: THREE.Texture, width: number, height = width, bump = .025) {
    const material = new THREE.MeshStandardMaterial({ name, map, vertexColors: true, roughness: .87,
      bumpMap: bump ? map : null, bumpScale: bump });
    material.userData.finish = 'plaster';
    const tile: Vec2 = [width, height];
    return (color: number, gain = 1) => ({ material, tile, color: new THREE.Color(color).multiplyScalar(gain) });
  }
  const marble = surface('Marmo e travertino', art.marble, 5.3, 4.3, .006);
  const rock = surface('Peperino e calcestruzzo', aggregate, 4.3, 3.8, .068);
  const clay = surface('Opus latericium', bricks, 4.63, 2.836, .047);
  const stone = surface('Pietra e intonaco', art.plaster, 3);
  const needles = new THREE.MeshStandardMaterial({
    name: 'Pino domestico', map: canopy, roughness: .925, alphaTest: .47, side: THREE.DoubleSide,
  });
  needles.userData.noShadow = true;
  const carving = surface('Rilievi del Foro', sculptures, 0, 0, 0)(0xfff8eb);
  carving.material.alphaTest = .45;
  carving.material.userData.noShadow = true;
  const turf = surface('Prato', grass, 6.8, 6.8, 0)(0xd6ebd0);
  const basalt = surface('Basolato', paving, 4.6, 4.6, .064)(0xc5cdd7);
  const gravelly = surface('Breccia', path, 5.2)(0xf4ddc4);
  for (const t of [turf, basalt, gravelly]) t.material.userData.noShadow = true;
  return {
    carving, needles, turf, basalt, gravel: gravelly,
    ivory: marble(0xf1e7d9, 1.84), pale: marble(0xd9c7af, 1.75), grey: marble(0x989183, 1.57),
    rose: marble(0xa77161, 1.61), porphyry: marble(0x874940, 1.77),
    ashlar: stone(0xb3a08a, 1.6), umber: stone(0x796753, 1.65), ochre: stone(0xcaac84, 1.77),
    plaster: stone(0xe7d2ba, 1.8), recess: stone(0x3e362e, 1.28), bronze: stone(0x455853, 1.44),
    bark: stone(0x69503a, 1.31), pine: stone(0x4b5d36, 1.31), pool: stone(0x547669, 1.78),
    tuff: rock(0xc4a78d), rubble: rock(0xb39077), chalk: rock(0xf1e2cf),
    brick: clay(0xd19c79), russet: clay(0xba805f), terra: clay(0xba7151),
  };
}

export type Tone = Awaited<ReturnType<typeof materials>>['ivory'];

export async function forumYard(s: Studio, art: CommonSurfaces) {
  const b = new DressingBatch(), m = await materials(art, s.high);
  let serial = 0, seed = 203;
  return {
    b, m, s,
    rand: () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
    id: (name: string) => `Foro Romano / ${name} ${++serial}`,
    finish: (name: string) => b.finish(s.root, `Foro Romano / ${name}`),
  };
}

// Local +Z faces the viewer. Blocks, piers and flights take the level of
// their foot, so their tops and their collision boxes use the same datum.
export class Plot {
  readonly p: ReturnType<typeof point>;
  readonly m: Awaited<ReturnType<typeof materials>>;
  readonly rand: () => number;
  constructor(readonly yard: Awaited<ReturnType<typeof forumYard>>, at: Vec3, readonly yaw: number, readonly name: string) {
    this.m = yard.m;
    this.p = point(at, yaw);
    this.rand = yard.rand;
  }

  at(x: number, z: number, yaw = 0, name = this.name) {
    return new Plot(this.yard, this.p(x, 0, z), this.yaw + yaw, name);
  }

  solid(x: number, base: number, z: number, w: number, h: number, d: number, step = false) {
    this.yard.s.solid(this.yard.id(this.name), this.p(x, base + h / 2, z), [w, h, d], this.yaw, step);
  }

  mesh(t: Tone, g: THREE.BufferGeometry, x: number, y: number, z: number, shade = 1, wrap?: Vec2) {
    const pos = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv');
    const colors = new Float32Array(3 * pos.count);
    const [dx, dy] = t.tile;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + x, v = pos.getY(i) + y, d = pos.getZ(i) + z;
      if (wrap) uv.setXY(i, uv.getX(i) * wrap[0], uv.getY(i) * wrap[1]);
      else if (dx) {
        const top = Math.abs(n.getY(i)) > .72;
        uv.setXY(i, (Math.abs(n.getX(i)) > .72 ? d : u) / dx, (top ? d : v) / dy);
      }
      const contact = n.getY(i) > .7 ? 1 : .77 + .23 * Math.min(1, Math.max(0, v / 2));
      const parched = t === this.m.turf ? .856 + .148 * Math.sin(.197 * u + .069 * d)
        + .129 * Math.sin(.22 * d + .077 * u) + .161 * Math.sin(.729 * u - .144 * d) : 1;
      const weather = t === this.m.brick || t === this.m.russet || t === this.m.tuff || t === this.m.rubble
        ? .937 + .084 * Math.sin(u * 1.213 + v * 4.847 - d * .461) + .109 * Math.sin(.535 * u + .668 * d + v) : 1;
      const light = shade * contact * parched * weather;
      colors[i * 3] = light * t.color.r;
      colors[i * 3 + 1] = light * t.color.g;
      colors[i * 3 + 2] = light * t.color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.yard.b.add(t.material, g.rotateY(this.yaw), this.p(x, y, z));
  }

  block(t: Tone, x: number, base: number, z: number, w: number, h: number, d: number, shade = 1) {
    this.mesh(t, new THREE.BoxGeometry(w, h, d), x, base + h / 2, z, shade);
  }

  pier(t: Tone, x: number, base: number, z: number, w: number, h: number, d: number, step = false) {
    this.block(t, x, base, z, w, h, d);
    this.solid(x, base, z, w, h, d, step);
  }

  floor(t: Tone, x: number, y: number, z: number, w: number, d: number, shade = 1) {
    this.mesh(t, new THREE.PlaneGeometry(w, d).rotateX(-half), x, y, z, shade);
  }

  profile(t: Tone, x: number, y: number, z: number, path: Vec2[], n = 14, shade = 1) {
    const lathe = new THREE.LatheGeometry(path.map(([r, h]) => new THREE.Vector2(r, h)), n);
    this.mesh(t, lathe, x, y, z, shade, [tau * Math.max(...path.map(([r]) => r)) / t.tile[0],
      path.at(-1)![1] / t.tile[1]]);
  }

  extrusion(t: Tone, path: Vec2[], x: number, base: number, z: number, depth: number, shade = 1) {
    const shape = new THREE.Shape(path.map(([u, v]) => new THREE.Vector2(u, v)));
    this.mesh(t, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), x, base, z - depth / 2, shade);
  }

  // Only the spandrel. A passage remains open all the way through the masonry.
  arch(t: Tone, x: number, spring: number, z: number, r: number, top: number, depth: number, n = 14) {
    const path: Vec2[] = [[r, top - spring], [-r, top - spring]];
    for (let i = 0; i <= n; i++) path.push([-r * Math.cos(i * Math.PI / n), r * Math.sin(i * Math.PI / n)]);
    this.extrusion(t, path, x, spring, z, depth);
  }

  rim(t: Tone, x: number, y: number, z: number, r: number, w: number, d: number, n = 18) {
    const path: Vec2[] = [];
    for (const radius of [r, r + w]) for (let i = 0; i <= n; i++) {
      const a = (radius === r ? i : n - i) * Math.PI / n;
      path.push([radius * Math.cos(a), radius * Math.sin(a)]);
    }
    this.extrusion(t, path, x, y, z, d);
  }

  carved(name: Carving, g: THREE.BufferGeometry, x: number, y: number, z: number, shade = 1, mirror = false) {
    const [l, top, w, h] = cuts[name], uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      let u = uv.getX(i);
      if (name === 'leaf' || name === 'cipollino') u = .5 - .492 * Math.cos(4 * Math.PI * u);
      uv.setXY(i, (l + 1 + (w - 2) * (mirror ? 1 - u : u)) / 2048, 1 - (top + 1 + (h - 2) * (1 - uv.getY(i))) / 2048);
    }
    this.mesh(this.m.carving, g, x, y, z, shade);
  }

  panel(name: Carving, x: number, y: number, z: number, w: number, h: number, shade = 1, mirror = false) {
    this.carved(name, new THREE.PlaneGeometry(w, h), x, y, z, shade, mirror);
  }

  inscription(lines: string[], x: number, y: number, z: number, w: number, h: number) {
    const width = 1024, height = Math.max(64, Math.round(width * h / w));
    const lettering = plaque(this.name, width, height, c => {
      const dy = height / lines.length;
      c.font = `${dy * .91}px "Times New Roman", serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (const [i, line] of lines.entries()) {
        for (const lift of [1, 0]) {
          c.fillStyle = lift ? '#fff4d5' : '#544537';
          c.fillText(line, width / 2, (i + .5) * dy + lift * 1.7, width - 8);
        }
      }
    });
    this.yard.b.plane(lettering, this.p(x, y, z), [w, h], this.yaw);
  }

  steps(t: Tone, x: number, z: number, w: number, h: number, run: number, base = 0) {
    const count = Math.ceil(h / .16), tread = run / count;
    for (let i = 0; i < count; i++)
      this.pier(t, x, base, z + tread * (i + .5), w, h * (1 - i / count), tread, true);
  }
}

export function column(p: Plot, x: number, base: number, z: number, h: number, r: number, shaft: Tone,
  order: 'fluted' | 'ionic' | 'plain' | 'cipollino' = 'fluted') {
  const { m } = p, fluted = order === 'fluted';
  p.block(m.pale, x, base, z, 2.8 * r, r * .31, 2.8 * r);
  p.profile(m.ivory, x, base, z, [[r * 1.36, .3 * r], [r * 1.29, .57 * r], [r * 1.04, .64 * r],
    [r * 1.12, .85 * r], [r * 1.08, r], [r * .93, r * 1.09]], 12);
  const foot = base + r, cap = base + h - r * (order === 'ionic' ? 1.35 : 2.3);
  const n = fluted ? p.yard.s.high ? 48 : 32 : 20;
  const cylinder = new THREE.CylinderGeometry(.874 * r, r, cap - foot, n, 1, true);
  if (fluted) {
    const a = cylinder.getAttribute('position');
    for (let i = 0; i < a.count; i++) if (i % (n + 1) % 2) a.setXYZ(i, .938 * a.getX(i), a.getY(i), .938 * a.getZ(i));
    const ridges = cylinder.toNonIndexed();
    ridges.computeVertexNormals();
    p.mesh(shaft, ridges, x, (foot + cap) / 2, z, 1, [1.3, 3]);
  } else if (order === 'cipollino') p.carved('cipollino', cylinder, x, (foot + cap) / 2, z, .83);
  else p.mesh(shaft, cylinder, x, (foot + cap) / 2, z, 1, [1.6, 3.4]);
  if (order === 'ionic') {
    p.profile(m.pale, x, cap, z, [[.84 * r, 0], [r, .21 * r], [1.12 * r, .74 * r], [1.42 * r, r]], 14);
    for (const side of sides) {
      p.mesh(m.ivory, new THREE.CylinderGeometry(.39 * r, .39 * r, 2.49 * r, 10).rotateX(half),
        x + side * r, cap + r * .75, z);
      p.mesh(m.ashlar, new THREE.CylinderGeometry(.208 * r, .208 * r, 2.54 * r, 10).rotateX(half),
        x + side * r, cap + r * .75, z);
    }
  } else {
    const body = new THREE.LatheGeometry([[.84, 0], [1, .16], [1.12, 1.14], [1.52, 1.98]]
      .map(([u, v]) => new THREE.Vector2(r * u, r * v)), 16);
    p.carved('leaf', body, x, cap, z);
  }
  p.block(m.ivory, x, base + h - .38 * r, z, 2.91 * r, .38 * r, 2.91 * r);
  p.solid(x, base, z, r * 2.12, h, r * 2.12);
}

// Tumbled wall cores expose the aggregate below ragged, discontinuous brickwork.
export function ruin(p: Plot, t: Tone, x: number, z: number, w: number, h: number, d: number, base = 0) {
  const n = Math.max(3, Math.ceil(w / 1.29)), outline: Vec2[] = [[-w / 2, 0]];
  for (let i = 0; i <= n; i++) {
    const top = h * (.71 + .27 * p.rand() + .135 * Math.sin(i * 1.2));
    outline.push([w * (i / n - .5), top]);
    if (i > 0 && i < n && p.rand() < .45) {
      const chip = Math.min(.31, h * .28);
      p.block(p.rand() < .65 ? p.m.rubble : p.m.ashlar, x + w * (i / n - .5), base + top - chip * .6,
        z + d * (.34 * p.rand() - .17), .26 + w / n * .67, chip, d * .77, .86 + .31 * p.rand());
    }
  }
  outline.push([w / 2, 0]);
  p.extrusion(t, outline, x, base, z, d, .86 + .23 * p.rand());
  if (h > .23) p.solid(x, base, z, w, .84 * h, d);
}
