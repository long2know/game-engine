import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { half, inset, sheet, turn } from '../basilica-masonry';
import { point, sides, up } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import cella from './pantheon/cella.webp';
import fontana from './pantheon/fontana.webp';
import opus from './pantheon/opus.webp';
import pronao from './pantheon/pronao.webp';

export const radius = 21.65, eye = 4.46, portal = 27;
export const sector = Math.PI / 4, clear = 4.46;
export const chord = Math.sqrt(radius ** 2 - clear ** 2);
export const origin: Vec3 = [0, 0, 0];

export function polar(a: number, r: number, y = 0): Vec3 {
  return [r * Math.cos(a), y, r * Math.sin(a)];
}

export async function stone(s: Studio, art: CommonSurfaces) {
  const loader = new THREE.TextureLoader();
  const [front, relief, fountain, floor] = await Promise.all([pronao, cella, fontana, opus].map(async url => {
    const map = await loader.loadAsync(url);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = s.high ? 8 : 2;
    const m = new THREE.MeshStandardMaterial({ name: `Pantheon / ${url.split('/').pop()}`, map, roughness: .72 });
    if (url === cella || url === fontana) {
      m.alphaTest = .38;
      if (url === cella) m.userData.noShadow = true;
    }
    return m;
  }));
  floor.map!.wrapS = floor.map!.wrapT = THREE.RepeatWrapping;
  floor.roughnessMap = art.marble;
  floor.roughness = .61;
  floor.userData.finish = 'marble';
  floor.userData.noShadow = true;
  const m = {
    front, relief, fountain, floor,
    stone: s.finish('stone', '#cdbba7'), worn: s.finish('stone', '#9b8168'),
    pale: s.finish('marble', '#eee3d2'), cream: s.finish('marble', '#d1bc9a'),
    yellow: s.finish('marble', '#daab73'), green: s.finish('granite', '#494c41'),
    porphyry: s.finish('granite', '#754137'), grey: s.finish('granite', '#807971'),
    brick: s.finish('plaster', '#996747'), shadow: s.finish('plaster', '#322925'),
    roof: s.finish('roof', '#695344'), wood: s.finish('wood', '#523323'),
    brass: s.finish('bronze', '#b68949'), bronze: s.finish('bronze', '#49433a'),
    black: s.finish('bronze', '#211f1e'), gold: s.finish('gold', '#e6b357'),
  };
  let serial = 0;
  function solid(name: string, at: Vec3, size: Vec3, yaw = 0, step = false) {
    s.solid(`Pantheon / ${name} ${++serial}`, at, size, yaw, step);
  }
  return { s, m, solid, b: new DressingBatch() };
}

export type Works = Awaited<ReturnType<typeof stone>>;
export type Crop = [number, number, number, number];
export type Plate = THREE.MeshStandardMaterial;

export function detail(m: Plate, crop: Crop, geometry: THREE.BufferGeometry) {
  const { width, height } = m.map!.image as HTMLImageElement;
  return inset(geometry, ...crop, [width, height]);
}

// Each elevation has +Z towards its viewer, including the inside of the rotunda.
export function face(w: Works, at: Vec3, yaw: number) {
  const toWorld = point(at, yaw);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...up), yaw);
  function add(m: THREE.Material, part: THREE.BufferGeometry, p: Vec3 = origin) {
    w.b.add(m, part, toWorld(...p), rotation);
  }
  function hit(id: string, p: Vec3, size: Vec3) {
    w.solid(id, toWorld(...p), size, yaw);
  }
  function box(m: THREE.Material, p: Vec3, size: Vec3, id?: string) {
    w.b.box(m, toWorld(...p), size, 0, yaw);
    if (id) hit(id, p, size);
  }
  function panel(m: Plate, crop: Crop, p: Vec3, width: number, height: number) {
    add(m, detail(m, crop, new THREE.PlaneGeometry(width, height)), p);
  }
  return { w, toWorld, yaw, add, hit, box, panel };
}

export type Face = ReturnType<typeof face>;

export function inside(w: Works, a: number, r: number) {
  return face(w, polar(a, r), -half - a);
}

export function arch(f: Face, y: number, r: number, width: number, z: number, m: Plate) {
  f.add(m, sheet(24, 1, (u, v) => [
    -(r + v * width) * Math.cos(u * Math.PI), y + (r + v * width) * Math.sin(u * Math.PI), z,
  ]));
}

// Entasis, Pentelic marble bases, and a flared bell wrapped in the four
// acanthus faces of the order. The porch shafts are smooth, the cella fluted.
export function column(f: Face, x: number, z: number, h: number, r: number, shaft: Plate, porch = false) {
  const { b, m, s } = f.w, tall = h > 8;
  const at = f.toWorld(x, 0, z), base = r * .92, top = h - 2.12 * r;
  const n = tall ? (s.high ? 18 : 12) : 10;
  f.box(m.cream, [x, r * .119, z], [2.56 * r, r * .238, 2.56 * r]);
  f.hit('plinth and shaft', [x, h / 2, z], [2.49 * r, h, 2.49 * r]);
  b.turned(m.pale, at, up, [[1.24 * r, .232 * r], [1.27 * r, .405 * r], [1.048 * r, .525 * r],
    [1.043 * r, .656 * r], [1.145 * r, .773 * r], [r, base]], n);
  if (porch) {
    const body = sheet(n, 3, (u, v) => {
      const size = r * (1 - .024 * v - .1 * v * v);
      return [size * Math.sin(turn * u), base + (top - base) * v, size * Math.cos(turn * u)];
    });
    b.add(shaft, detail(shaft, [(x > 0) !== (z < 0) ? 1136 : 1248, 976, 112, 560], body), at);
  } else if (tall) {
    const grooves = s.high ? 20 : 14;
    for (let j = 0; j < 3; j++) {
      const strip = sheet(grooves, 1, (u, v) => {
        const a = turn * (u + j) / 3, size = r * (1 - .106 * v - .082 * Math.sin(a * grooves / 2) ** 2);
        return [size * Math.sin(a), base + (top - base) * v, size * Math.cos(a)];
      });
      if (shaft === m.yellow) b.add(m.relief, detail(m.relief, [992, 1024, 160, 512], strip), at);
      else b.add(shaft, strip, at);
    }
  } else b.turned(shaft, at, up, [[r, base], [.87 * r, top]], n);
  b.turned(m.cream, at, up, [[.882 * r, top - r * .06], [r, top], [r, top + r * .154]], n);
  const k = tall && s.high ? 6 : 4;
  for (let j = 0; j < 4; j++) {
    const bell = sheet(k, 3, (u, v) => {
      const a = (j + u - .5) * half, lobe = .047 * Math.cos(6 * Math.PI * u);
      const radius = r * (.965 + v * (.62 + .42 * Math.abs(2 * u - 1)) + lobe);
      return [radius * Math.sin(a), top + r * (.1 + 1.83 * v), radius * Math.cos(a)];
    });
    f.add(m.front, detail(m.front, [1136, 656, 384, 320], bell), [x, 0, z]);
    if (tall) {
      const a = (j + .5) * half;
      const at: Vec3 = [x + r * 1.783 * Math.sin(a), h - .425 * r, z + r * 1.783 * Math.cos(a)];
      f.add(m.cream, new THREE.IcosahedronGeometry(1).scale(.225 * r, .241 * r, .261 * r), at);
      if (s.high) f.add(m.cream, new THREE.TorusGeometry(.247 * r, .063 * r, 4, 9).rotateY(a), at);
    }
    if (s.high && porch) for (const side of sides) {
      const a = (j + side * .227) * half;
      const leaf = sheet(4, 4, (u, v) => {
        const lobe = Math.sin(Math.PI * u), angle = a + (u - .5) * (.478 - .047 * v);
        const size = r * (.987 + .462 * v + .075 * lobe);
        return [size * Math.sin(angle), top + r * (.104 + v * (.537 + .343 * lobe)), size * Math.cos(angle)];
      });
      f.add(m.front, detail(m.front, [1275, 794, 84, 140], leaf), [x, 0, z]);
    }
  }
  f.box(m.cream, [x, h - .112 * r, z], [2.99 * r, .224 * r, 2.99 * r]);
}

export function pilaster(f: Face, x: number, z: number, h: number) {
  const { m } = f.w;
  f.box(m.cream, [x, h * .5, z], [1.04, h, .26]);
  f.hit('pilaster', [x, h * .5, z + .071], [1.181, h, .373]);
  f.add(m.cream, sheet(21, 1, (u, v) => [
    x + u - .5, .73 + (h - 1.98) * v, z + .13 + .062 * Math.cos(7 * u * Math.PI) ** 2,
  ]));
  f.panel(m.front, [1136, 656, 384, 320], [x, h - .705, z + .246], 1.37, 1.2);
  for (const y of [.18, .64, h - 1.26, h - .1])
    f.box(m.pale, [x, y, z + .056], [1.28, y === .18 ? .36 : .2, .445]);
}

export function pediment(f: Face, y: number, width: number, z: number, curved = false) {
  const { m } = f.w, rise = width * .198;
  f.box(m.worn, [0, y + .04, z], [width * .95, .33, .365]);
  f.box(m.pale, [0, y + .27, z + .07], [width, .195, .61]);
  const shape = (u: number) => curved ? 4 * u * (1 - u) : 1 - Math.abs(2 * u - 1);
  const n = curved ? 14 : 2;
  f.add(m.green, sheet(n, 1, (u, v) => [width * (u - .5), y + .35 + rise * shape(u) * v, z + .2]));
  f.add(m.cream, sheet(n, 2, (u, v) => [
    width * (u - .5), y + .34 + rise * shape(u) + .16 * Math.min(1, v * 2), z + .37 - .52 * Math.max(0, 2 * v - 1),
  ]));
  f.add(m.pale, sheet(n, 1, (u, v) => [width * (u - .5),
    y + .231 + rise * shape(u) + .075 * v, z + .301]));
}

export function railing(f: Face, width: number, z: number) {
  const { m, b } = f.w;
  const n = Math.ceil(width / 2);
  for (let i = 0; i <= n; i++) {
    const x = width * (i / n - .5);
    b.turned(m.brass, f.toWorld(x, 0, z), up, [[.153, 0], [.14, .06], [.03, .147],
      [.028, .87], [.061, .93], [.018, .995]], 6);
    if (i) {
      for (const side of sides) f.add(m.wood, new THREE.BoxGeometry(width / n * .529, .042, .044)
        .rotateZ(side * .26), [x - width / n * (.5 - side * .25), .857 - width / n * .064, z]);
    }
  }
  f.hit('barrier', [0, .474, z], [width, .95, .114]);
}
