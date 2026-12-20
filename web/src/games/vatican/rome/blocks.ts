import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { transfers } from '../borgo-walls';
import { fountainLayer } from '../daylight';
import { seed, type Rect } from '../museums-paint';
import { shutters } from '../piazza-rome';
import { point } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { streetLamps, type FacadeLight } from './block-lamps';
import { display, entryFinishes, photoFront, shutterFront } from './block-paint';
import { closeFronts, openingFor, photographs, reveal, shuttersRow, upperCrop, type Opening } from './block-relief';
import { frontageUnits, weatherPlinths } from './block-weather';
import type { Placement } from './furnishings-mesh';
import { buildLaneDetails } from './lane-details';
import { paintPalazzo, palazzo } from './palazzo';
import fronts from './palazzi.webp';
import doors from './portoni.webp';
import { grade, type Town } from './terrain';
import { treviFront } from './trevi-houses';
import { inside, navona, streetSeed, trevi } from './sites';
import { buildWindowBoxes } from './window-boxes';

async function elevations(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const image = new THREE.ImageLoader();
  const [houses, entries] = await Promise.all([image.loadAsync(fronts), image.loadAsync(doors)]);
  await Promise.all([houses.decode(), entries.decode(), art.street.image.decode()]);
  await pause?.();
  const canvas = document.createElement('canvas'), scale = s.high ? 1 : .625;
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
    g.save();
    g.translate(x, y);
    g.fillStyle = ['#c38f67', '#ddac79', '#c29978', '#cd8d71', '#e1bea0', '#dbbd9a', '#cc9362', '#d0a074'][i];
    g.fillRect(0, 0, 1024, 1024);
    if (i < 5) photoFront(g, i, art, houses);
    else shutterFront(g, windows, houses, art, random);
    g.restore();
  }
  const size = venues.width / 4;
  for (let i = 0; i < 8; i++) {
    if (pause) await pause();
    g.save();
    g.translate(i * 512, 2048);
    if (i < 7) {
      g.drawImage(shopsImage, i % 4 * size, Math.floor(i / 4) * size, size, size, 0, 0, 512, 512);
      if (i < 6) display(g, i);
      else entryFinishes(g, 14, houses);
    } else {
      // The unused second door cell holds four striped canvas patterns.
      for (let j = 0; j < 4; j++)
        g.drawImage(shopsImage, j * size, 2 * size, size, size / 2, 0, j * 128, 512, 128);
    }
    g.restore();
    if (i < 4) g.drawImage(entries, i * 512, 0, 512, 768, i * 512, 2560, 512, 512);
  }
  shopsImage.close();
  await pause?.();
  paintPalazzo(g, art, entries, windows);
  for (let slot = 16; slot < 24; slot++) {
    g.save();
    g.translate((slot % 8) * 512, 2560);
    entryFinishes(g, slot, houses);
    g.restore();
  }
  panes.map!.dispose(); panes.dispose(); shops.map!.dispose(); shops.dispose();
  await pause?.();
  const bitmap = await createImageBitmap(canvas, { imageOrientation: 'flipY', premultiplyAlpha: 'none' });
  const map = new THREE.Texture(bitmap);
  map.addEventListener('dispose', () => bitmap.close());
  map.needsUpdate = true;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = s.high ? 8 : 6;
  const walls = new THREE.MeshStandardMaterial({ name: 'Roma / painted intonaco', map, vertexColors: true, roughness: .84 });
  walls.userData.finish = 'plaster';
  weatherPlinths(walls, s.high);
  return walls;
}

interface Footing {
  levels: [number, number, number];
  run: number;
  width: number;
  opening: number;
  inset?: Opening;
}

// Street returns and cloth share the wall draw; only solid trim uses the cube.
class BlockBatch {
  detailedFront = false;
  besideBasin = false;
  private readonly xyz: number[] = [];
  private readonly colors: number[] = [];
  private readonly uv: number[] = [];
  private readonly footing: number[] = [];
  private readonly triangles: number[] = [];
  private readonly trim: number[] = [];
  private readonly roofs: number[] = [];
  private readonly tiles: number[] = [];
  private readonly lids: number[] = [];

  constructor(private readonly high: boolean) {}

  private texel(u: number, v: number) {
    this.uv.push(Math.round(u * 65535 / 4096), Math.round((3072 - v) * 65535 / 3072));
  }

  panel(a: Vec3, b: Vec3, top: number, slot: number, color: THREE.Color, foot?: Footing, phase = 0, glow = 0) {
    const width = slot < 8 ? 1024 : 512;
    const u = slot % (4096 / width) * width, v = slot < 8 ? Math.floor(slot / 4) * 1024 : slot < 16 ? 2048 : 2560;
    // The two portoni photographs include a sliver of their original pavement.
    const crop = slot === 16 ? 14 : slot === 17 ? 12 : 4;
    const floor = width - crop, dx = b[0] - a[0], dz = b[2] - a[2], rise = top - a[1];
    const run = foot?.width ?? Math.hypot(dx, dz);
    const upper = slot < 8 ? upperCrop(slot, run, rise, Math.floor(phase * 256)) : undefined;
    const rows = foot && !foot.inset ? 3 : 2;
    const segments = foot && Math.abs(foot.levels[1] - (foot.levels[0] + foot.levels[2]) * .5) > .012 ? 2 : 1;
    const toe = slot >= palazzo.grille ? 221 : 185;
    if (foot?.inset) {
      const levels = foot.levels;
      reveal(foot.inset, floor, this.high, this.triangles, (x, y, depth, tx, ty, light) => {
        const t = (x - 4) / 504, h = (floor - y) / (floor - 4), at = a[1] + rise * h;
        const i = segments === 1 ? 0 : t < .5 ? 0 : 1;
        const ground = levels[i] + (levels[i + 2 / segments] - levels[i]) * (t * segments - i);
        const n = this.xyz.length / 3, shade = (toe + (255 - toe) * h) * light;
        this.xyz.push(a[0] + dx * t + dz / run * depth, at, a[2] + dz * t - dx / run * depth);
        this.texel(u + tx, v + ty);
        // Only the recessed backing gets a light, never the lip or returns.
        this.colors.push(Math.round(color.r * shade), Math.round(color.g * shade), Math.round(color.b * shade),
          depth && tx === x && ty === y ? glow : 0);
        this.footing.push(Math.round((foot.run + run * t) * frontageUnits),
          Math.round((at - ground) * frontageUnits), Math.round(rise * h * frontageUnits),
          Math.round((2 * t - 1) / foot.opening * frontageUnits));
        return n;
      });
    }
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, ground = foot?.levels[t * 2] ?? 0;
      const x = a[0] + dx * t, z = a[2] + dz * t;
      // Keep the photograph square to the sill; only the stone below the
      // threshold follows the street. Bury its toe past the paving relief.
      for (let row = 0; row < rows; row++) {
        const n = this.xyz.length / 3;
        const level = foot?.inset ? row + 1 : row;
        const y = level === 0 ? top : level === 1 ? a[1] : ground - .18;
        this.xyz.push(x, y, z);
        if (upper) this.texel(u + upper[0] + t * upper[2], v + upper[1] + row * upper[3]);
        else this.texel(u + 4 + t * (width - 8), v + (level ? floor : 4));
        const shade = level && !upper ? toe : 255;
        this.colors.push(Math.round(color.r * shade), Math.round(color.g * shade), Math.round(color.b * shade),
          foot?.inset ? 0 : glow);
        if (foot) this.footing.push(Math.round((foot.run + foot.width * t) * frontageUnits),
          Math.round((y - ground) * frontageUnits), Math.round((y - a[1]) * frontageUnits),
          Math.round((2 * t - 1) / foot.opening * frontageUnits));
        else if (upper) this.footing.push(Math.round((phase + t * run) * frontageUnits),
          Math.round((4.13 + y - a[1]) * frontageUnits), Math.round((top - y) * frontageUnits), 0);
        else this.footing.push(0, 10 * frontageUnits, 10 * frontageUnits, 0);
        if (i && row) this.triangles.push(n - rows, n, n - rows - 1, n - rows - 1, n, n - 1);
      }
    }
    return upper;
  }

  box(at: Vec3, w: number, h: number, d: number, yaw: number, color: number) {
    if (!this.detailedFront) this.trim.push(...at, w, h, d, yaw, color);
  }

  private sheet(corners: Vec3[], [u, v, w, h]: Rect, back = false) {
    const a = this.xyz.length / 3, b = a + (back ? 2 : 1), c = a + 3, d = a + (back ? 1 : 2);
    for (let i = 0; i < 4; i++) {
      this.xyz.push(...corners[i]);
      this.texel(u + (i < 2 ? 0 : w), v + i % 2 * h);
      this.footing.push(0, 10 * frontageUnits, 10 * frontageUnits, 0);
      this.colors.push(235, 222, 207, 0);
    }
    this.triangles.push(a, b, c, a, c, d);
  }

  awning(p: ReturnType<typeof point>, center: number, sill: number, width: number, height: number, style: number) {
    if (this.detailedFront) return;
    const l = center - width / 2, r = center + width / 2;
    const fold = (y: number, z: number, v: number, h: number, d: number, t: number) => {
      const corners = [p(l, sill - y, z), p(l, sill - h, d), p(r, sill - y, z), p(r, sill - h, d)];
      const tile: Rect = [3589, 2048 + style * 128 + v, 502, t - v];
      this.sheet(corners, tile);
      this.sheet(corners, tile, true);
    };
    fold(.156 * height, -.014, 4, 1.075, .972, 101);
    fold(1.075, .972, 101, 1.286, .964, 125);
  }

  joinery(p: ReturnType<typeof point>, u: number, w: number, sill: number, height: number,
    yaw: number, slot: number, inset: Opening) {
    // Register the fittings to the same pixels as the aperture, not to the
    // pavement grade. At head height new trim stays inside the 62 mm wall lip.
    const rail = (x: number, y: number, d: number, width: number, h: number, depth: number, tint: number) =>
      this.box(p(u + (x - 4) / 504 * w, sill - (y - 4) / 504 * height, d), width, h, depth, yaw, tint);
    if (slot < 14) {
      const frame = [0x353832, 0x553b32, 0x36434a, 0x574336][slot % 4];
      for (const x of [174, 337]) rail(x, 286, .042 - inset.depth, w * .033, .79 * height, .089, frame);
      if (!this.high) return;
      for (const y of [155, 446]) rail(256, y, .031 - inset.depth, .93 * w, .069, .067, frame);
      rail(305, 307, .066 - inset.depth, .023, .131 * height, .029, 0xbf9858);
    } else if (slot === 18) {
      rail(220, 337, .022, w * .746, .085, .076, 0xc7ae94);
      rail(216, 86, .065, w * .801, .094, .19, 0xebd1b0);
    } else if (slot === palazzo.shutter) {
      rail(256, 286, .023, w * .47, .089, .076, 0xd0bd9d);
      if (!this.high) return;
      // One leaf is folded back against the plaster, the other is ajar.
      const top = sill - 72 * height / 504, base = sill - 274 * height / 504;
      for (const x of [111, 257]) {
        const l = u + (x - 4) * w / 504, r = l + 67 * w / 504;
        const a = x === 111 ? .057 : .044, b = x === 111 ? .023 : -.011;
        this.box(p((l + r) / 2, (top + base) / 2, (a + b) / 2 - .019), Math.hypot(r - l, b - a),
          top - base, .029, yaw - Math.atan2(b - a, r - l), 0x384339);
        this.sheet([p(l, top, a), p(l, base, a), p(r, top, b), p(r, base, b)], [3584 + x, 2636, 67, 202]);
      }
    } else if (slot === palazzo.grille || slot === palazzo.grille + 1) {
      for (const x of [201, 256, 311]) rail(x, 176, -.022, .021, height * .45, .026, 0x413932);
    }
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
      if (this.besideBasin) m.layers.enable(fountainLayer);
      s.root.add(m);
      return g;
    };
    const facade = mesh(this.xyz, this.triangles, walls);
    // Fixed geometry: keep full world positions, but quantize the normals
    // and UVs. Even on High the worst atlas error is 1/32 of a pixel.
    const normals = facade.getAttribute('normal').array;
    const packed = new THREE.Int16BufferAttribute(normals.length, 3, true);
    for (let i = 0; i < normals.length; i++) packed.array[i] = Math.round(normals[i] * 32767);
    facade.setAttribute('normal', packed);
    // Opaque walls: vertex alpha identifies the room; texture alpha masks its glass.
    facade.setAttribute('color', new THREE.Uint8BufferAttribute(this.colors, 4, true));
    facade.setAttribute('uv', new THREE.Uint16BufferAttribute(this.uv, 2, true));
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

const colors = [0xf8eee3, 0xefcfb4, 0xe8b8a2, 0xffedce, 0xdcded9, 0xfce6da, 0xffe2ca, 0xd4c1b5];
const shades = [0xbb8968, 0x8f5844, 0x386353, 0x6d3331, 0xa99c83];
const thresholds = [0x98846f, 0xaa9c87, 0x887663, 0x998772];
const limewash = [0xfffbf7, 0xeee9e2, 0xfff8ed, 0xe4d8cd, 0xf6e4d1];

export async function buildBlocks(s: Studio, town: Town, art: CommonSurfaces, pause?: () => Promise<void>) {
  const material = await elevations(s, art, pause);
  const tile = s.finish('roof', '#b67854').clone();
  tile.vertexColors = true;
  const batches = new Map<number, BlockBatch>(), cube = new THREE.BoxGeometry();
  const color = new THREE.Color();
  const close = closeFronts(town, s.high);
  // Extra relief on High shouldn't move the lights to a different street.
  const litFront = s.high ? closeFronts(town, false) : close;
  const lights: FacadeLight[] = [];
  const sills: (Placement & { width: number })[] = [], piers: Placement[] = [];
  // Keep the survey order for collision IDs, but release each neighbourhood's
  // staging arrays as soon as its last mapped outline has been drawn.
  const ids = town.blocks.map(([, x, z]) => Math.floor(x / 174) * 100 + Math.floor(z / 174));
  const last = new Map<number, number>();
  ids.forEach((id, index) => last.set(id, index));
  const ground = (x: number, z: number) => grade(town.terrain, x, z);
  let serial = 0;
  for (const [index, [height, ...outline]] of town.blocks.entries()) {
    if (pause && index % 16 === 0) await pause();
    const points: THREE.Vector2[] = [];
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < outline.length; i += 2) {
      const p = new THREE.Vector2(outline[i], outline[i + 1]), h = ground(p.x, p.y);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
      points.push(p);
    }
    const id = ids[index];
    let b = batches.get(id);
    if (!b) batches.set(id, b = new BlockBatch(s.high));
    // A reflected sightline can run through the narrow gaps between
    // Trevi's dressed fronts. Include the adjoining walls and roofs on
    // the local reflection layer, not the rest of the city or its trim.
    if (!b.besideBasin && points.some(p => (p.x - trevi.x) ** 2 + (p.y - trevi.z) ** 2 < 55 ** 2))
      b.besideBasin = true;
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
      const west = (z - navona.z) * Math.cos(navona.turn) + (x - navona.x) * Math.sin(navona.turn);
      const terrace = Math.abs(x - navona.x) < 117 && west > -31 && west < -21 && Math.cos(yaw - navona.turn) > .95;
      const lane = z > 1040 && z < 1440 && x > -205 && x < -177;
      const avenue = z < 771 && Math.abs(x) < 54;
      const residence = span > 8 && z > 770 && (lane ? width > 26 || address % 3 === 0 : address % 8 === 1);
      const bays = Math.max(1, Math.round(span / (residence ? 3.84 : 4.32))), w = span / bays;
      const entrance = Math.floor(count * bays / 2);
      let lastFront = -1, nextShop = address;
      for (let j = 0; j < count; j++) {
        const u = -width / 2 + span * j;
        const offset = wear() * 37;
        const base = street(u + span * .5);
        const sill = Math.min(roof - 1.6, base + 4.13);
        const style = Math.floor(random() * 8);
        let front = residence ? 5 + address % 3 : avenue ? style % 3 : style;
        if (terrace && front === lastFront) front = (front + 3 + address % 3) % 8;
        lastFront = front;
        color.setHex(colors[Math.floor(random() * colors.length)]);
        if (residence) color.setHex(limewash[address % limewash.length]);
        const at = p(u + span * .5, sill);
        const near = !b.detailedFront && (terrace || close(at[0], at[2]));
        const pool = near && litFront(at[0], at[2]);
        // Key the occupants to the surveyed frontage without advancing either paint seed.
        const rooms = !b.detailedFront && span > 2.7 && roof - sill > 2.6 ?
          (lane ? 128 : 1) + streetSeed(at[0], at[2]) % 127 : 0;
        const crop = b.panel(p(u, sill), p(u + span, sill), roof, front, color, undefined, offset, rooms);
        if (crop && near && span > 2.7 && roof - sill > 2.6) {
          const row = photographs[front] ?? shuttersRow;
          const scale = span * 1024 / (crop[2] * row.w), width = row.width * scale;
          const y = sill + (roof - sill) * (1020 - (row.sill - row.y) * 1024 / row.h) / crop[3];
          for (const [column, pane] of row.panes.entries()) {
            const x = (pane - row.x) * scale - crop[0] * span / crop[2];
            if (x < width / 2 || x + width / 2 > span) continue;
            b.box(p(u + x, y, .106), width, .108, .29, yaw, 0xe2cfaf);
            if ((lane || terrace || avenue) && width > .92 && (address + j + column) % 5 === 3)
              sills.push({ at: p(u + x, y + .054), yaw, width });
            if ((!s.high && !avenue) || (front < 5 && front !== 0) || (address + j + column) % 5 !== 1 || width < 1.4) continue;
            b.box(p(u + x, y + .83, .24), width * .75, .047, .051, yaw, 0x433c35);
            for (let post = -3; post <= 3; post++)
              b.box(p(u + x + post * width * .117, y + .428, .24), .023, .798, .025, yaw, 0x36332d);
          }
        }
        b.box(p(u + span * .5, sill, .078), span + .04, .196, .353, yaw, 0xd9c2a7);
        let left = street(u);
        const toe = left - .18, shoe = left + .24 + .17 * wear();
        b.box(p(u, (shoe + roof + .255) / 2, .033), .164, roof + .255 - shoe, .23, yaw, 0xbfa98e);
        b.box(p(u, (toe + shoe) / 2, .031), .16, shoe - toe, .221, yaw, wear() < .5 ? 0x897564 : 0x98856f);
        const venue = random() < (lane ? .58 : .39) && !residence;
        if ((lane || residence || terrace) && span > 4.2) {
          const pipe = u + .16, baseY = street(pipe), height = roof - baseY;
          if (lane && z < 1110) piers.push({ at: p(u, 0), yaw });
          b.box(p(pipe, baseY + height * .5, .08), .087, height, .091, yaw, 0x6f5140);
          b.box(p(pipe, baseY + .634, .082), .128, 1.31, .128, yaw, 0x4a463d);
          for (const h of [.14, 1.26, 2.95, 5.7, 8.3])
            if (h < height) b.box(p(pipe, baseY + h, .077), .154, .057, .16, yaw, 0x292a24);
        }
        const fabric = Math.floor(random() * shades.length), shade = shades[fabric];
        for (let k = 0; k < bays; k++) {
          const a = u + w * k, center = a + w / 2;
          const middle = street(center), right = street(a + w);
          const shop = venue && k < bays - 1 && w > 2.2 && (!lane || (j + address + 3 * k) % 5 !== 0);
          // A single palazzo can house several businesses. Don't repeat
          // its last sign and display on the first bay of the next one.
          let door = shop ? 8 + nextShop++ % 6 : k === bays - 1 ? 16 + (address + j) % 2 : k % 3 === 1 ? 14 : 18;
          if (terrace && !shop && k < bays - 1)
            door = [palazzo.grille, palazzo.shutter, 14, palazzo.grille + 1][(address + k + j) % 4];
          if (residence) door = j * bays + k === entrance ? palazzo.portal :
            address % 5 === 0 ? palazzo.shutter : palazzo.grille + (k + j) % 2;
          const portal = door === palazzo.portal;
          const opening = portal ? .5 : residence || door >= palazzo.grille ? .31 :
            door === 16 ? .60 : door === 17 ? .44 : door === 18 ? .43 : .94;
          const threshold = Math.max(left, middle, right) +
            (residence ? .087 : door === 18 ? .14 + .105 * wear() : .074 + .05 * wear());
          if (!residence) color.setHex(shop ? 0xfff9ed : colors[(address + j) % colors.length]);
          const fitted = !b.detailedFront && w > 2.2 && sill - threshold > 2.15;
          const inset = near && fitted ? openingFor(door) : undefined;
          let glow = 0;
          if (fitted && (shop || (residence && !portal))) {
            const [px, , pz] = p(center, 0), key = streetSeed(px, pz);
            if (key % 100 < (shop ? (lane ? 86 : 56) : (lane ? 43 : 21))) {
              glow = 147 + (key >>> 8) % 109;
              if (pool) {
                const pane = center + w * (shop ? .29 : door === palazzo.shutter ? -.07 : 0);
                const y = sill - (sill - threshold) * (shop ? .5 : .34);
                lights.push({ at: p(pane, y, .38), lane, power: shop ? 8 : 5 });
              }
            }
          }
          if (pool && (portal || door === 16 || door === 17) && w > 3 && sill - threshold > 3.5) {
            // Anchor over solid masonry beside the portone, clear of awnings and corner pipes.
            const jamb = center + (k ? -.37 : .37) * w;
            lights.push({ at: p(jamb, sill - .8), lane, yaw, power: 12 });
          }
          b.panel(p(a, threshold), p(a + w, threshold), sill, door, color, {
            levels: [left, middle, right], run: offset + w * k, width: w, opening, inset,
          }, 0, glow);
          if (inset) b.joinery(p, a, w, sill, sill - threshold, yaw, door, inset);
          left = right;
          if (lane && inset && residence && !portal) {
            const [px, , pz] = p(center, 0);
            const shutter = door === palazzo.shutter;
            if (streetSeed(px, pz) % 4 === (shutter ? 3 : 1)) {
              const h = sill - threshold;
              const top = shutter ? sill - 282 / 504 * h + .0445 : sill - .598 * h + .0365;
              if (shutter) b.box(p(center, top - .052, .124), w * .43, .104, .14, yaw, 0xd0bd9d);
              sills.push({ at: p(center, top), yaw, width: w * .43 });
            }
          }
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
            const back = shop ? 0 : inset?.depth ?? 0;
            b.box(p(center, threshold - thickness / 2, .042 - back / 2),
              w * (portal ? .57 : opening), thickness, .178 + back, yaw,
              thresholds[Math.floor(wear() * thresholds.length)]);
          }
          if (!shop) continue;
          b.box(p(center, sill - .101, .094), w, .134, .324, yaw, shade);
          if (terrace ? door !== 9 && door !== 12 : k % 2 === 0 && s.high)
            b.awning(p, center, sill, w - .093, sill - threshold, (fabric + (terrace ? door : 0)) % 4);
        }
        if (span > 6 && random() < .19)
          b.panel(p(u + .16, 2.71 + base, .185), p(u + 1.42, 2.71 + base, .185), 4.63 + base, 19, color.setHex(0xfff4d9));
      }
    }
    if (index === last.get(id)) {
      if (pause) await pause();
      b.finish(s, material, tile, cube);
      batches.delete(id);
    }
  }
  buildLaneDetails(s, piers, ground);
  buildWindowBoxes(s, sills);
  return streetLamps(s, lights);
}
