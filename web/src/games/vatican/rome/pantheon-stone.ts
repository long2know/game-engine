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
export const limestone = new THREE.Color(.98, 1.09, 1.23);
export const laterizio = new THREE.Color(1.02, 1.11, 1.06);
const rubbed = new THREE.Color(.94, 1.17, 1.4);
const white = new THREE.Color();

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
  // Use the two old shaft batches for all the granite and all the shaded
  // masonry. Occlusion and the individual stone colours are per vertex.
  front.vertexColors = relief.vertexColors = true;
  const granite = front.clone();
  granite.name = 'Pantheon / porch granite';
  granite.roughness = .58;
  granite.userData.finish = 'granite';
  const sheltered = new THREE.MeshStandardMaterial({
    name: 'Pantheon / sheltered masonry', vertexColors: true, roughness: .81,
  });
  sheltered.userData.finish = 'marble';
  const m = {
    front, relief, fountain, floor, granite, sheltered,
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

function colour(part: THREE.BufferGeometry, tint: THREE.Color, gain: (i: number) => number) {
  const count = part.getAttribute('position').count;
  const old = part.getAttribute('color');
  const rgb = old ?? new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  for (let i = 0; i < count; i++) {
    const k = gain(i);
    rgb.setXYZ(i, k * tint.r * (old?.getX(i) ?? 1), k * tint.g * (old?.getY(i) ?? 1), k * tint.b * (old?.getZ(i) ?? 1));
  }
  part.setAttribute('color', rgb);
}

export function detail(m: Plate, crop: Crop, geometry: THREE.BufferGeometry,
  light?: (u: number, v: number) => number, tint = white) {
  const { width, height } = m.map!.image as HTMLImageElement;
  if (m.vertexColors && !geometry.hasAttribute('color')) {
    const uv = geometry.getAttribute('uv');
    colour(geometry, tint, i => light ? light(uv.getX(i), uv.getY(i)) : 1);
  }
  return inset(geometry, ...crop, [width, height]);
}

// The slit in the upper brick plate continues into the drum. Use the same
// cut on the curved wall and on the flat sides of the intermediate block.
export function brickwork(m: Plate, upper: boolean, phase: number, point: (u: number, v: number, inset: number) => Vec3) {
  const across = upper ? [0, .2, .4, .6, .616, .625, .688, .697, .8, 1] : [0, .2, .4, .6, .8, 1];
  const rows = upper ? [0, .06, .076, .294, .307, .84, 1] : [0, .16, .62, 1];
  const recess = (u: number, v: number) => upper && u > .62 && u < .69 && v > .07 && v < .3;
  const wall = sheet(across.length - 1, rows.length - 1, (u, v) => {
    const x = across[Math.round(u * (across.length - 1))], y = rows[Math.round(v * (rows.length - 1))];
    return point(x, y, recess(x, y) ? .46 : 0);
  });
  const uv = wall.getAttribute('uv');
  const rgb = new THREE.BufferAttribute(new Float32Array(3 * uv.count), 3), tint = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    const u = across[i % across.length], v = rows[Math.floor(i / across.length)];
    const wear = Math.max(0, Math.cos(phase * 2.39 + u * 6.5 + v * 4.2)) ** 2;
    const light = recess(u, v) ? .22 : 1.05 - .38 * v ** 8 - .19 * (1 - v) ** 6;
    tint.copy(laterizio).lerp(rubbed, wear * .86).multiplyScalar(light);
    uv.setXY(i, u, v);
    rgb.setXYZ(i, tint.r, tint.g, tint.b);
  }
  return detail(m, upper ? [560, 656, 576, 368] : [0, 656, 560, 880], wall.setAttribute('color', rgb));
}

// The back and top of each bracket are buried in the wall and cornice.
export function modillion(width: number, height: number, depth: number) {
  const block = new THREE.BoxGeometry(width, height, depth);
  const p = block.getAttribute('position');
  for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) {
    p.setX(j, p.getX(j) * .76).setZ(j, p.getZ(j) - depth * .2);
  }
  block.computeVertexNormals();
  const indices = block.index!.array;
  block.setIndex([...indices.slice(0, 12), ...indices.slice(18, 30)]);
  block.clearGroups();
  return block.toNonIndexed();
}

// Each elevation has +Z towards its viewer, including the inside of the rotunda.
export function face(w: Works, at: Vec3, yaw: number, light?: (x: number, y: number, z: number) => number) {
  const toWorld = point(at, yaw);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...up), yaw);
  function add(m: THREE.Material, part: THREE.BufferGeometry, p: Vec3 = origin) {
    if (light && m instanceof THREE.MeshStandardMaterial) {
      const plain = m === w.m.stone || m === w.m.worn || m === w.m.pale ||
        m === w.m.cream || m === w.m.yellow || m === w.m.grey;
      if (plain || m.vertexColors) {
        const a = part.getAttribute('position');
        colour(part, plain ? m.color : white, i => light(...toWorld(p[0] + a.getX(i), p[1] + a.getY(i), p[2] + a.getZ(i))));
        if (plain) m = w.m.sheltered;
      }
    }
    w.b.add(m, part, toWorld(...p), rotation);
  }
  function hit(id: string, p: Vec3, size: Vec3) {
    w.solid(id, toWorld(...p), size, yaw);
  }
  function box(m: THREE.Material, p: Vec3, size: Vec3, id?: string) {
    add(m, new THREE.BoxGeometry(...size, 1, light && size[1] > 4 ? 2 : 1), p);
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

function monolith(f: Face, x: number, z: number, base: number, top: number, r: number, n: number, tint: THREE.Color) {
  const { m } = f.w, centre: Vec3 = [x, 0, z], phase = 1.123 * x + z;
  const foot = [[1.23, .232, .51], [1.27, .331, 1.14], [1.231, .428, 1.03], [1.052, .505, .57],
    [1.038, .621, .4], [1.145, .736, 1.04], [1.102, .826, 1.15], [1, .92, .74]];
  const course = (v: number) => foot[Math.round(v * (foot.length - 1))];
  const rings = sheet(n, foot.length - 1, (u, v) => {
    const [size, h] = course(v), a = turn * u - half;
    const chip = Math.max(0, Math.cos(5 * a + phase + 8 * v)) ** 8 * Math.sin(Math.PI * v);
    const radial = r * (size - .069 * chip);
    return [radial * Math.sin(a), r * (h - .027 * chip), radial * Math.cos(a)];
  });
  f.add(m.front, detail(m.front, [1024, 536, 1024, 66], rings, (_, v) => course(v)[2], limestone), centre);

  const radius = (v: number) => r * (1 - .024 * v - .1 * v * v);
  const height = (v: number) => base + (top - base) * v;
  const levels = [0, .082, .38, .81, 1];
  const body = new THREE.LatheGeometry(levels.map(v => new THREE.Vector2(radius(v), height(v))), n, -half);
  const uv = body.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 1 - Math.abs(2 * uv.getX(i) - 1), levels[i % levels.length]);
  }
  const stone = Math.sin(.7 * x + .4 * z) > 0 ? 1136 : 1248;
  f.add(m.granite, detail(m.granite, [stone, 976, 112, 560], body, (u, v) => {
    const bounce = .43 + 1.15 * Math.max(0, Math.cos(Math.PI * (u - .36)));
    const contact = .52 + .48 * Math.min(1, 11 * v, 5 * (1 - v));
    return bounce * contact * (1.02 + .085 * Math.cos(phase + 13 * v));
  }, tint), centre);

  // Old fills follow just part of a shaft, not a continuous joint between drums.
  if (z === 0 && Math.sin(phase) > .1) {
    const count = Math.round(n * .33);
    const repair = sheet(count, 1, (u, v) => {
      const a = turn * (Math.round(.09 * n) + count * u) / n - half;
      const t = .29 + .19 * Math.cos(phase) + .011 * Math.sin(phase + 6 * u) + .004 * Math.sin(17 * u)
        + .0045 * v * Math.sin(Math.PI * u);
      const size = radius(t) + .004;
      return [size * Math.sin(a), height(t), size * Math.cos(a)];
    });
    f.add(m.front, detail(m.front, [1220, 542, 576, 34], repair, u => .72 + .29 * Math.sin(u * Math.PI), limestone), centre);
  }
  f.add(m.pale, new THREE.LatheGeometry([
    new THREE.Vector2(.882 * r, top - .06 * r), new THREE.Vector2(r, top), new THREE.Vector2(r, top + .154 * r),
  ], n, -half), centre);
}

// Entasis, Pentelic marble bases, and a flared bell wrapped in the four
// acanthus faces of the order. The porch shafts are smooth, the cella fluted.
export function column(f: Face, x: number, z: number, h: number, r: number, shaft: Plate | THREE.Color) {
  const { b, m, s } = f.w, tall = h > 8;
  const at = f.toWorld(x, 0, z), base = r * .92, top = h - 2.12 * r;
  const porch = shaft instanceof THREE.Color;
  const n = !tall || (porch && !s.high && z < 0) ? 10 : s.high ? 18 : 12;
  f.box(porch ? m.pale : m.cream, [x, r * .119, z], [2.56 * r, r * .238, 2.56 * r]);
  f.hit('plinth and shaft', [x, h / 2, z], [2.49 * r, h, 2.49 * r]);
  if (!porch) {
    b.turned(m.pale, at, up, [[1.24 * r, .232 * r], [1.27 * r, .405 * r], [1.048 * r, .525 * r],
      [1.043 * r, .656 * r], [1.145 * r, .773 * r], [r, base]], n);
    b.turned(m.cream, at, up, [[.882 * r, top - r * .06], [r, top], [r, top + r * .154]], n);
  }
  if (porch) monolith(f, x, z, base, top, r, n, shaft);
  else if (tall) {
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
  const k = tall && s.high ? (porch ? 8 : 6) : 4;
  for (let j = 0; j < 4; j++) {
    const bell = sheet(k, porch && s.high ? 4 : 3, (u, v) => {
      const a = (j + u - .5) * half, lobe = (porch ? .088 : .047) * Math.cos(6 * Math.PI * u);
      const corner = Math.abs(2 * u - 1);
      const curl = porch ? .195 * corner ** 3 * Math.sin(v * Math.PI) : 0;
      const radius = r * (.965 + v * (.62 + .42 * corner) + lobe + curl);
      return [radius * Math.sin(a), top + r * (.1 + 1.83 * v), radius * Math.cos(a)];
    });
    f.add(m.front, detail(m.front, [1136, 656, 384, 320], bell,
      porch ? (_, v) => .61 + .68 * Math.sin(Math.PI * v) : undefined), [x, 0, z]);
    if (tall && !porch) {
      const a = (j + .5) * half;
      const at: Vec3 = [x + r * 1.783 * Math.sin(a), h - .425 * r, z + r * 1.783 * Math.cos(a)];
      f.add(m.cream, new THREE.IcosahedronGeometry(1).scale(.225 * r, .241 * r, .261 * r), at);
      if (s.high) f.add(m.cream, new THREE.TorusGeometry(.247 * r, .063 * r, 4, 9).rotateY(a), at);
    }
    if (s.high && porch) for (const side of sides) {
      const a = (j + side * .227) * half;
      const leaf = sheet(4, 3, (u, v) => {
        const lobe = Math.sin(Math.PI * u), angle = a + (u - .5) * (.478 - .047 * v);
        const size = r * (.987 + .462 * v + .075 * lobe);
        return [size * Math.sin(angle), top + r * (.104 + v * (.537 + .343 * lobe)), size * Math.cos(angle)];
      });
      f.add(m.front, detail(m.front, [1275, 794, 84, 140], leaf), [x, 0, z]);
    }
  }
  f.box(porch ? m.pale : m.cream, [x, h - .112 * r, z], [2.99 * r, .224 * r, 2.99 * r]);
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
