import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { transfers } from '../borgo-walls';
import { seed } from '../museums-paint';
import { shutters } from '../piazza-rome';
import { point } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import fronts from './palazzi.webp';
import doors from './portoni.webp';
import { grade, type Town } from './terrain';

async function elevations(s: Studio, art: CommonSurfaces) {
  const image = new THREE.ImageLoader();
  const [houses, entries] = await Promise.all([image.loadAsync(fronts), image.loadAsync(doors)]);
  const canvas = document.createElement('canvas'), scale = s.high ? 1 : .5;
  canvas.width = 4096 * scale;
  canvas.height = 3072 * scale;
  const g = brush(canvas);
  g.scale(scale, scale);
  const panes = shutters(), shops = transfers(s.high);
  const windows = panes.map?.image, venues = shops.map?.image;
  if (!(windows instanceof HTMLCanvasElement && venues instanceof HTMLCanvasElement))
    throw new Error('Could not prepare the street elevations.');
  const random = seed(386);
  for (let i = 0; i < 8; i++) {
    const x = i % 4 * 1024, y = Math.floor(i / 4) * 1024;
    g.fillStyle = ['#c38f67', '#ddac79', '#c29978', '#cd8d71', '#e1bea0', '#dbbd9a', '#cc9362', '#d0a074'][i];
    g.fillRect(x, y, 1024, 1024);
    if (i < 3) g.drawImage(art.street.image, 6 + 512 * i, 8, 500, 514, x, y, 1024, 1024);
    else if (i < 5) g.drawImage(houses, i === 3 ? 0 : 768, 4, 1010, 580, x, y, 1024, 1024);
    else {
      for (let j = 0; j < 4; j++) {
        const h = y + 256 * j;
        g.fillStyle = '#6b352824'; g.fillRect(x, h, 1024, 23);
        g.fillStyle = '#ffdab488'; g.fillRect(x, h + 6, 1024, 5);
        for (let k = 0; k < 4; k++) {
          const pick = Math.floor(random() * 8);
          g.drawImage(windows, pick % 4 * 256, Math.floor(pick / 4) * 384, 256, 384,
            x + k * 256 + 40, h, 176, 256);
        }
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const size = venues.width / 4;
    g.drawImage(venues, i % 4 * size, Math.floor(i / 4) * size, size, size, i * 512, 2048, 512, 512);
    g.drawImage(entries, i % 4 * 512, 0, 512, 768, i * 512, 2560, 512, 512);
  }
  panes.map!.dispose(); panes.dispose(); shops.map!.dispose(); shops.dispose();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = s.high ? 8 : 2;
  const walls = new THREE.MeshStandardMaterial({ name: 'Roma / painted intonaco', map, vertexColors: true, roughness: .84 });
  walls.userData.finish = 'plaster';
  return walls;
}

// Draw the irregular walls in neighbourhood batches. Only cornices, sills
// and door reveals use the instanced cube; the plan itself is not a box grid.
class BlockBatch {
  private readonly xyz: number[] = [];
  private readonly colors: number[] = [];
  private readonly uv: number[] = [];
  private readonly triangles: number[] = [];
  private readonly trim: number[] = [];
  private readonly roofs: number[] = [];
  private readonly lids: number[] = [];

  panel(a: Vec3, b: Vec3, c: Vec3, d: Vec3, slot: number, color: THREE.Color) {
    const start = this.xyz.length / 3;
    this.xyz.push(...a, ...b, ...c, ...d);
    this.triangles.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
    const width = slot < 8 ? 1024 : 512;
    const u = slot % (4096 / width) * width, v = slot < 8 ? Math.floor(slot / 4) * 1024 : slot < 16 ? 2048 : 2560;
    for (let i = 0; i < 4; i++) {
      this.uv.push((u + (i % 2 ? width - 4 : 4)) / 4096, 1 - (v + (i < 2 ? width - 4 : 4)) / 3072);
      const shade = i < 2 && slot >= 8 ? .62 : 1;
      this.colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
  }

  box(at: Vec3, w: number, h: number, d: number, yaw: number, color: number) {
    this.trim.push(...at, w, h, d, yaw, color);
  }

  roof(outline: THREE.Vector2[], y: number) {
    const start = this.roofs.length / 3;
    for (const p of outline) this.roofs.push(p.x, y, p.y);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline, [])) this.lids.push(start + i, start + k, start + j);
  }

  finish(s: Studio, walls: THREE.Material, cube: THREE.BufferGeometry) {
    const mesh = (xyz: number[], indices: number[], mat: THREE.Material) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.name = mat.name;
      s.root.add(m);
      return g;
    };
    const facade = mesh(this.xyz, this.triangles, walls);
    facade.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    facade.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    mesh(this.roofs, this.lids, s.finish('roof', '#ac6945'));
    if (!this.trim.length) return;
    const trim = new THREE.InstancedMesh(cube, s.finish('plaster', '#ffffff'), this.trim.length / 8);
    const mat = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
    for (let i = 0; i < this.trim.length; i += 8) {
      mat.makeRotationY(this.trim[i + 6]).scale(scale.fromArray(this.trim, i + 3));
      mat.setPosition(this.trim[i], this.trim[i + 1], this.trim[i + 2]);
      trim.setMatrixAt(i / 8, mat);
      trim.setColorAt(i / 8, color.setHex(this.trim[i + 7]));
    }
    trim.name = 'Roma / cornici';
    s.root.add(trim);
  }
}

const colors = [0xf8eee3, 0xefcbad, 0xe4a885, 0xffedce, 0xe3dddb, 0xfce6da, 0xffddc0, 0xd4bbb0];
const shades = [0xbb8968, 0x8f5844, 0x386353, 0x6d3331, 0xa99c83];

export async function buildBlocks(s: Studio, town: Town, art: CommonSurfaces) {
  const material = await elevations(s, art);
  const batches = new Map<number, BlockBatch>(), cube = new THREE.BoxGeometry();
  const random = seed(1648), color = new THREE.Color();
  const ground = (x: number, z: number) => grade(town.terrain, x, z);
  let serial = 0;
  for (const [height, ...outline] of town.blocks) {
    const points: THREE.Vector2[] = [];
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < outline.length; i += 2) {
      const p = new THREE.Vector2(outline[i], outline[i + 1]), h = ground(p.x, p.y);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      points.push(p);
    }
    const id = Math.floor(outline[0] / 174) * 100 + Math.floor(outline[1] / 174);
    let b = batches.get(id);
    if (!b) batches.set(id, b = new BlockBatch());
    const roof = hi + Math.max(6.15, height);
    b.roof(points, roof);
    for (const [i, start] of points.entries()) {
      const end = points[(i + 1) % points.length];
      const width = end.distanceTo(start);
      if (width < .01) continue;
      const yaw = Math.atan2(end.y - start.y, start.x - end.x);
      const x = (end.x + start.x) / 2, z = (end.y + start.y) / 2;
      const p = point([x, 0, z], yaw);
      s.solid(`Rione ${++serial}`, p(0, (lo + roof - 2) / 2, -.129), [width + .107, roof - lo + 2, .382], yaw);
      b.box(p(0, roof - .12, .114), width + .38, .384, .682, yaw, 0xddc5a1);
      const count = Math.max(1, Math.round(width / 15.82));
      const span = width / count;
      for (let j = 0; j < count; j++) {
        const u = -width / 2 + span * j;
        const [mx, , mz] = p(u + span * .5, 0);
        const base = ground(mx, mz);
        const sill = Math.min(roof - 1.6, base + 4.13);
        const style = Math.floor(random() * 8);
        const front = z < 771 && Math.abs(x) < 54 ? style % 3 : style;
        color.setHex(colors[Math.floor(random() * colors.length)]);
        b.panel(p(u, sill), p(u + span, sill), p(u, roof), p(u + span, roof), front, color);
        b.box(p(u + span * .5, sill, .078), span + .04, .196, .353, yaw, 0xd9c2a7);
        b.box(p(u, (base + roof) / 2, .033), .164, roof - base + .51, .23, yaw, 0xbfa98e);
        const n = Math.max(1, Math.round(span / 4.32)), w = span / n;
        const venue = random() < .44 || (z > 1040 && z < 1440 && x > -205 && x < -177);
        const shade = shades[Math.floor(random() * shades.length)];
        for (let k = 0; k < n; k++) {
          const a = u + w * k, center = a + w / 2;
          const [px, , pz] = p(center, 0);
          const bottom = ground(px, pz) - .127;
          const shop = venue && k < n - 1 && w > 2.2;
          const door = shop ? 8 + (serial + j + k) % 6 : k === n - 1 ? 16 + (serial + j) % 2 : k % 3 === 1 ? 14 : 18;
          color.setHex(shop ? 0xfff9ed : colors[(serial + j) % colors.length]);
          b.panel(p(a, bottom), p(a + w, bottom), p(a, sill), p(a + w, sill), door, color);
          b.box(p(center, bottom - .71, -.09), w + .08, 1.92, .214, yaw, 0xb9aa91);
          if (!shop) continue;
          b.box(p(center, sill - .101, .094), w, .134, .324, yaw, shade);
          if (k % 2 === 0 && s.high) {
            b.box(p(center, sill - 1.086, .492), w - .093, .082, .984, yaw, shade);
            b.box(p(center, sill - 1.195, .949), w - .097, .195, .059, yaw, shade);
          }
        }
        if (span > 6 && random() < .19)
          b.panel(p(u + .16, 2.71 + base, .185), p(u + 1.42, 2.71 + base, .185),
            p(u + .16, 4.63 + base, .185), p(u + 1.42, 4.63 + base, .185), 19, color.setHex(0xfff4d9));
      }
    }
  }
  for (const b of batches.values()) b.finish(s, material, cube);
}
