import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { transfers } from '../borgo-walls';
import { seed } from '../museums-paint';
import { shutters } from '../piazza-rome';
import { point } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { frontageUnits, weatherPlinths } from './block-weather';
import { inside } from './edges';
import { paintPalazzo, palazzo } from './palazzo';
import fronts from './palazzi.webp';
import doors from './portoni.webp';
import { grade, type Town } from './terrain';
import { treviFront } from './trevi-houses';
import { streetSeed, trevi } from './sites';

async function elevations(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const image = new THREE.ImageLoader();
  const [houses, entries] = await Promise.all([image.loadAsync(fronts), image.loadAsync(doors)]);
  await Promise.all([houses.decode(), entries.decode(), art.street.image.decode()]);
  await pause?.();
  const canvas = document.createElement('canvas'), scale = s.high ? 1 : .5;
  canvas.width = 4096 * scale;
  canvas.height = 3072 * scale;
  const g = brush(canvas);
  g.scale(scale, scale);
  const panes = shutters();
  await pause?.();
  const shops = transfers(s.high);
  await pause?.();
  const windows = panes.map?.image, venues = shops.map?.image;
  if (!(windows instanceof HTMLCanvasElement && venues instanceof HTMLCanvasElement))
    throw new Error('Could not prepare the street elevations.');
  const shopsImage = await createImageBitmap(venues);
  const random = seed(386);
  for (let i = 0; i < 8; i++) {
    if (pause) await pause();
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
    if (pause) await pause();
    const size = venues.width / 4;
    g.drawImage(shopsImage, i % 4 * size, Math.floor(i / 4) * size, size, size, i * 512, 2048, 512, 512);
    if (i < 4) g.drawImage(entries, i * 512, 0, 512, 768, i * 512, 2560, 512, 512);
  }
  shopsImage.close();
  await pause?.();
  paintPalazzo(g, art, entries, windows);
  panes.map!.dispose(); panes.dispose(); shops.map!.dispose(); shops.dispose();
  await pause?.();
  const bitmap = await createImageBitmap(canvas, { imageOrientation: 'flipY' });
  const map = new THREE.Texture(bitmap);
  map.addEventListener('dispose', () => bitmap.close());
  map.needsUpdate = true;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = s.high ? 8 : 2;
  const walls = new THREE.MeshStandardMaterial({ name: 'Roma / painted intonaco', map, vertexColors: true, roughness: .84 });
  walls.userData.finish = 'plaster';
  weatherPlinths(walls);
  return walls;
}

interface Footing {
  levels: [number, number, number];
  run: number;
  width: number;
  opening: number;
}

// Draw the irregular walls in neighbourhood batches. Only cornices, sills
// and door reveals use the instanced cube; the plan itself is not a box grid.
class BlockBatch {
  detailedFront = false;
  private readonly xyz: number[] = [];
  private readonly colors: number[] = [];
  private readonly uv: number[] = [];
  private readonly footing: number[] = [];
  private readonly triangles: number[] = [];
  private readonly trim: number[] = [];
  private readonly roofs: number[] = [];
  private readonly tiles: number[] = [];
  private readonly lids: number[] = [];

  panel(a: Vec3, b: Vec3, top: number, slot: number, color: THREE.Color, foot?: Footing) {
    const width = slot < 8 ? 1024 : 512;
    const u = slot % (4096 / width) * width, v = slot < 8 ? Math.floor(slot / 4) * 1024 : slot < 16 ? 2048 : 2560;
    // The two portoni photographs include a sliver of their original pavement.
    const crop = slot === 16 ? 14 : slot === 17 ? 12 : 4;
    const rows = foot ? 3 : 2;
    const segments = foot && Math.abs(foot.levels[1] - (foot.levels[0] + foot.levels[2]) * .5) > .012 ? 2 : 1;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, ground = foot?.levels[t * 2] ?? 0;
      const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
      // Keep the photograph square to the sill; only the stone below the
      // threshold follows the street. Bury its toe past the paving relief.
      for (let row = 0; row < rows; row++) {
        const n = this.xyz.length / 3;
        const y = row === 0 ? top : row === 1 ? a[1] : ground - .18;
        this.xyz.push(x, y, z);
        this.uv.push((u + 4 + t * (width - 8)) / 4096, 1 - (v + (row ? width - crop : 4)) / 3072);
        const shade = row && slot >= 8 ? (slot >= palazzo.grille ? 221 : 169) : 255;
        this.colors.push(Math.round(color.r * shade), Math.round(color.g * shade), Math.round(color.b * shade));
        if (foot) this.footing.push(Math.round((foot.run + foot.width * t) * frontageUnits),
          Math.round((y - ground) * frontageUnits), Math.round((y - a[1]) * frontageUnits),
          Math.round((2 * t - 1) / foot.opening * frontageUnits));
        else this.footing.push(0, 10 * frontageUnits, 10 * frontageUnits, 0);
        if (i && row) this.triangles.push(n - rows, n, n - rows - 1, n - rows - 1, n, n - 1);
      }
    }
  }

  box(at: Vec3, w: number, h: number, d: number, yaw: number, color: number) {
    if (!this.detailedFront) this.trim.push(...at, w, h, d, yaw, color);
  }

  roof(outline: THREE.Vector2[], y: number) {
    const start = this.roofs.length / 3;
    const hue = Math.sin(outline[0].x + 17 * outline[0].y), soot = .78 + .2 * hue;
    for (const p of outline) {
      this.roofs.push(p.x, y, p.y);
      const light = soot + .09 * Math.cos(p.x - p.y);
      this.tiles.push(light, light * (.81 + .12 * hue), light * (.74 + .18 * hue));
    }
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline, [])) this.lids.push(start + i, start + k, start + j);
  }

  // Hip roofs sit behind the cornices of individual street fronts. Leave
  // the triangulated block underneath to close courts and irregular corners.
  ridge(p: ReturnType<typeof point>, height: number, width: number, depth: number, tone: number) {
    const lift = depth * .18, half = width / 2, peak = half - depth * .43;
    const left = p(-peak, height + lift, -depth / 2), right = p(peak, height + lift, -depth / 2);
    const a = p(-half, height, 0), b = p(half, height, 0), c = p(half, height, -depth), d = p(-half, height, -depth);
    for (const face of [[a, b, right, left], [b, c, right], [c, d, left, right], [d, a, left]]) {
      const k = this.roofs.length / 3;
      for (const v of face) {
        this.roofs.push(...v);
        const light = tone * (v[1] > height ? 1.19 : .67);
        this.tiles.push(light, light * .83, light * .71);
      }
      this.lids.push(k, k + 1, k + 2);
      if (face.length === 4) this.lids.push(k, k + 2, k + 3);
    }
  }

  finish(s: Studio, walls: THREE.Material, tile: THREE.Material, cube: THREE.BufferGeometry) {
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
    facade.setAttribute('color', new THREE.Uint8BufferAttribute(this.colors, 3, true));
    facade.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    facade.setAttribute('footing', new THREE.Int16BufferAttribute(this.footing, 4));
    mesh(this.roofs, this.lids, tile).setAttribute('color', new THREE.Float32BufferAttribute(this.tiles, 3));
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
const thresholds = [0x98846f, 0xaa9c87, 0x887663, 0x998772];
const limewash = [0xfffbf7, 0xeee9e2, 0xfff8ed, 0xe4d8cd, 0xf6e4d1];

export async function buildBlocks(s: Studio, town: Town, art: CommonSurfaces, pause?: () => Promise<void>) {
  const material = await elevations(s, art, pause);
  const tile = s.finish('roof', '#b67854').clone();
  tile.vertexColors = true;
  const batches = new Map<number, BlockBatch>(), cube = new THREE.BoxGeometry();
  const color = new THREE.Color();
  const ground = (x: number, z: number) => grade(town.terrain, x, z);
  let serial = 0;
  for (const [index, [height, ...outline]] of town.blocks.entries()) {
    if (pause && index % 36 === 0) await pause();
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
    // The long rear wing of Palazzo Poli climbs a hill. Taking its highest
    // ground sample as datum projected a false gable above the fountain.
    const poli = points.some(p => p.x === -112.1 && p.y === 2355.7) && points.some(p => p.x === -129.2 && p.y === 2309.1);
    const roof = poli ? trevi.height + 16.7 : hi + Math.max(6.15, height);
    b.roof(points, roof);
    const ring = points.map((p): Vec2 => [p.x, p.y]);
    for (const [i, start] of points.entries()) {
      const end = points[(i + 1) % points.length];
      const width = end.distanceTo(start);
      if (width < .01) continue;
      const yaw = Math.atan2(end.y - start.y, start.x - end.x);
      const x = (end.x + start.x) / 2, z = (end.y + start.y) / 2;
      const address = streetSeed(x, z), random = seed(address), wear = seed(address ^ 5161);
      b.detailedFront = treviFront(x, z);
      const p = point([x, 0, z], yaw);
      const street = (u: number) => {
        const [px, , pz] = p(u, 0);
        return ground(px, pz);
      };
      s.solid(`Rione ${++serial}`, p(0, (lo + roof - 2) / 2, -.129), [width + .107, roof - lo + 2, .382], yaw);
      b.box(p(0, roof - .12, .114), width + .38, .384, .682, yaw, 0xddc5a1);
      if (width > 12 && z < 1710 && x > -420) {
        const depth = Math.min(9.8, width * .52), run = Math.min(width - 1, 32);
        const covers = (u: number) => {
          const [a, , b] = p(u, 0, -depth);
          return inside(ring, a, b);
        };
        if (covers(0) && covers(-run / 2) && covers(run / 2))
          b.ridge(p, roof + .034, run, depth, .84 + .25 * Math.cos(x + 6 * z));
        const stack = p(.18 * width * Math.cos(19 * x), 0, -1.89);
        if (address % 3 !== 0 && inside(ring, stack[0], stack[2])) {
          const h = 1.67 + .74 * Math.cos(z);
          b.box([stack[0], roof + h / 2 - .08, stack[2]], 1.26, h + .16, .93, yaw, 0xb18e70);
          b.box([stack[0], roof + h, stack[2]], 1.48, .18, 1.07, yaw, 0x754c35);
          if (s.high) b.box([stack[0], roof + h - .21, stack[2]], 1.29, .16, .956, yaw, 0x50382c);
        }
        b.box(p(0, roof + .235, -.114), width, .42, .206, yaw, 0xc18c64);
      }
      const count = Math.max(1, Math.round(width / 15.82));
      const span = width / count;
      const lane = z > 1040 && z < 1440 && x > -205 && x < -177;
      const residence = span > 8 && z > 770 && (lane ? width > 26 || address % 3 === 0 : address % 8 === 1);
      const bays = Math.max(1, Math.round(span / (residence ? 3.84 : 4.32))), w = span / bays;
      const entrance = Math.floor(count * bays / 2);
      for (let j = 0; j < count; j++) {
        const u = -width / 2 + span * j;
        const offset = wear() * 37;
        const base = street(u + span * .5);
        const sill = Math.min(roof - 1.6, base + 4.13);
        const style = Math.floor(random() * 8);
        const front = residence ? 5 + address % 3 : z < 771 && Math.abs(x) < 54 ? style % 3 : style;
        color.setHex(colors[Math.floor(random() * colors.length)]);
        if (residence) color.setHex(limewash[address % limewash.length]);
        b.panel(p(u, sill), p(u + span, sill), roof, front, color);
        b.box(p(u + span * .5, sill, .078), span + .04, .196, .353, yaw, 0xd9c2a7);
        let left = street(u);
        const toe = left - .18, shoe = left + .24 + .17 * wear();
        b.box(p(u, (shoe + roof + .255) / 2, .033), .164, roof + .255 - shoe, .23, yaw, 0xbfa98e);
        b.box(p(u, (toe + shoe) / 2, .031), .16, shoe - toe, .221, yaw, wear() < .5 ? 0x897564 : 0x98856f);
        const venue = random() < (lane ? .58 : .39) && !residence;
        if ((lane || residence) && span > 4.2) {
          const pipe = u + .16, baseY = street(pipe), height = roof - baseY;
          b.box(p(pipe, baseY + height * .5, .08), .087, height, .091, yaw, 0x6f5140);
          b.box(p(pipe, baseY + .634, .082), .128, 1.31, .128, yaw, 0x4a463d);
          for (const h of [.14, 1.26, 2.95, 5.7, 8.3])
            if (h < height) b.box(p(pipe, baseY + h, .077), .154, .057, .16, yaw, 0x292a24);
        }
        const shade = shades[Math.floor(random() * shades.length)];
        for (let k = 0; k < bays; k++) {
          const a = u + w * k, center = a + w / 2;
          const middle = street(center), right = street(a + w);
          const shop = venue && k < bays - 1 && w > 2.2 && (!lane || (j + address + 3 * k) % 5 !== 0);
          let door = shop ? 8 + (address + j + k) % 6 : k === bays - 1 ? 16 + (address + j) % 2 : k % 3 === 1 ? 14 : 18;
          if (residence) door = j * bays + k === entrance ? palazzo.portal :
            address % 5 === 0 ? palazzo.shutter : palazzo.grille + (k + j) % 2;
          const portal = door === palazzo.portal;
          const opening = portal ? .5 : residence ? .31 : door === 16 ? .60 : door === 17 ? .44 : door === 18 ? .43 : .94;
          const threshold = Math.max(left, middle, right) +
            (residence ? .087 : door === 18 ? .14 + .105 * wear() : .074 + .05 * wear());
          if (!residence) color.setHex(shop ? 0xfff9ed : colors[(address + j) % colors.length]);
          b.panel(p(a, threshold), p(a + w, threshold), sill, door, color, {
            levels: [left, middle, right], run: offset + w * k, width: w, opening,
          });
          left = right;
          if (residence && door !== palazzo.shutter) {
            const h = sill - threshold;
            const reveal = portal ? .252 : .18;
            for (const side of [-1, 1]) {
              const size = h * (portal ? .94 : .49);
              b.box(p(center + side * w * reveal, sill - h * (portal ? .525 : .341), .03),
                .091, size, .11, yaw, 0xcbb599);
            }
            b.box(p(center, sill - .079 * h, .065), w * (portal ? .61 : .454), .106, .226, yaw, 0xe1cdb0);
            if (!portal) b.box(p(center, sill - .598 * h, .067), w * .439, .073, .241, yaw, 0xd9c6a9);
          }
          if (door === 16 || door === 17 || shop || portal) {
            const thickness = .052 + .026 * wear();
            b.box(p(center, threshold - thickness / 2, .042), w * (portal ? .57 : opening), thickness, .178, yaw,
              thresholds[Math.floor(wear() * thresholds.length)]);
          }
          if (!shop) continue;
          b.box(p(center, sill - .101, .094), w, .134, .324, yaw, shade);
          if (k % 2 === 0 && s.high) {
            b.box(p(center, sill - 1.086, .492), w - .093, .082, .984, yaw, shade);
            b.box(p(center, sill - 1.195, .949), w - .097, .195, .059, yaw, shade);
          }
        }
        if (span > 6 && random() < .19)
          b.panel(p(u + .16, 2.71 + base, .185), p(u + 1.42, 2.71 + base, .185), 4.63 + base, 19, color.setHex(0xfff4d9));
      }
    }
  }
  for (const b of batches.values()) {
    if (pause) await pause();
    b.finish(s, material, tile, cube);
  }
}
