import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { carFinish, contactShade, skins, type Skin } from './automobile-finish';

// Metres, including the mirrors. The model origin is on the road midway between the axles.
export const automobileSize = {
  classic: { length: 3.18, width: 1.56, height: 1.40, wheelbase: 1.96 },
  hatch: { length: 3.77, width: 1.90, height: 1.53, wheelbase: 2.39 },
  estate: { length: 4.52, width: 2.02, height: 1.49, wheelbase: 2.71 },
  van: { length: 4.41, width: 2.10, height: 1.90, wheelbase: 2.75 },
} as const;
export type AutomobileKind = keyof typeof automobileSize;

const colours = {
  classic: [0x93b9aa, 0xb83b30, 0xe7ddbd, 0x3a6177, 0xc88a37, 0x799baf, 0x5d7155, 0x892f34],
  hatch: [0xe6e3d9, 0xa72127, 0x334c6a, 0x636665, 0xa2aaa9, 0xe3e5e1, 0x272b31, 0xd8d6c9, 0xbac0c3, 0xc3c3bd],
  estate: [0x3b495a, 0xc1c1b9, 0x23252a, 0x4e2028, 0x485d59, 0x8d9195, 0x232e48, 0xdcd8cd],
  van: [0x242f42, 0x4e5657, 0xe8e6de, 0x31454d, 0x393a40, 0x869294, 0x303c50, 0x575a5e],
};

// Half-width of the pressing, tyre radius, shoulder heights, and the four longitudinal
// stations at the foot and crown of each screen, ordered from the nose (-Z) to the tail.
const models = {
  classic: { w: .683, r: .258, nose: .654, waist: .818, tail: .695, cabin: [-.81, -.453, .688, 1.19] },
  hatch: { w: .837, r: .3, nose: .748, waist: .948, tail: .951, cabin: [-1.12, -.467, 1.16, 1.575] },
  estate: { w: .895, r: .323, nose: .723, waist: .927, tail: .95, cabin: [-1.298, -.48, 1.643, 1.938] },
  van: { w: .91, r: .324, nose: .9, waist: 1.028, tail: 1.045, cabin: [-1.513, -.887, 1.867, 1.958] },
};

const sides = [-1, 1], tau = 2 * Math.PI;
const mix = THREE.MathUtils.lerp;
const { enamel, chrome, black, rubber, steel, alloy, amber, lamp, tail } = skins;
const sample = (n: number, at: (u: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
const archTop = (u: number) => 1 - .62 * u * u - .38 * u ** 8;
const rollEdge = (v: number) => v + .49 * v * (1 - v) * (2 * v - 1);

// One indexed model per silhouette and LOD. Adjacent rows of a pressing share
// normals, but panel breaks, turned lips and the glass retain hard edges.
class Press {
  private xyz: number[] = [];
  private colours: number[] = [];
  private uv: number[] = [];
  private parts: number[] = [];
  private indices: number[] = [];
  private tint = new THREE.Color();
  axleY = 0;
  axleZ = 0;
  readonly high: boolean;
  readonly distant: boolean;

  constructor(high: boolean, distant: boolean) {
    this.high = high && !distant;
    this.distant = distant;
  }

  sheet(skin: Skin, columns: number, rows: number, at: (u: number, v: number) => Vec3) {
    const colour = this.tint.setHex(skin.colour), tile = skin.tile;
    const first = this.xyz.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows, [x, y, z] = at(u, v);
      const gain = this.axleY ? 1 : .53 + .47 * THREE.MathUtils.smoothstep(y, .10, .51);
      this.xyz.push(x, y, z);
      this.colours.push(gain * colour.r, gain * colour.g, gain * colour.b);
      this.parts.push(skin.finish ?? 0, this.axleY, this.axleZ);
      if (tile) this.uv.push((tile[0] + 3 + (tile[2] - 6) * u) / 1024, (tile[1] + 3 + (tile[3] - 6) * (1 - v)) / 1024);
      else this.uv.push(.875, .875);
      if (i && j) {
        const k = first + j * (columns + 1) + i;
        this.indices.push(k - columns - 2, k - columns - 1, k, k - columns - 2, k, k - 1);
      }
    }
  }

  oval(skin: Skin, [x, y, z]: Vec3, [w, h, l]: Vec3, n = this.high ? 10 : 8) {
    this.sheet(skin, n, n / 2, (u, v) => {
      const a = Math.PI * (v - .5), cos = Math.cos(a);
      return [x + w * cos * Math.cos(tau * u), y + h * Math.sin(a), z + l * cos * Math.sin(tau * u)];
    });
  }

  trim(skin: Skin, points: Vec3[], r: number, edges = 4) {
    const axis = new THREE.Vector3(), normal = new THREE.Vector3(0, 1, 0), binormal = new THREE.Vector3();
    this.sheet(skin, edges, points.length - 1, (u, v) => {
      const j = Math.round(v * (points.length - 1)), [x, y, z] = points[j];
      if (u === 0) {
        const a = points[Math.max(0, j - 1)], b = points[Math.min(points.length - 1, j + 1)];
        axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        if (Math.abs(normal.dot(axis)) > .995) normal.set(1, 0, 0);
        binormal.crossVectors(axis, normal).normalize();
        normal.crossVectors(binormal, axis);
      }
      const p = r * Math.cos(u * tau), q = r * Math.sin(u * tau);
      return [x + p * normal.x + q * binormal.x, y + p * normal.y + q * binormal.y, z + p * normal.z + q * binormal.z];
    });
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('coach', new THREE.Float32BufferAttribute(this.parts, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
}

function pressing(b: Press, kind: AutomobileKind) {
  const { w, r, nose, waist, tail: stern, cabin: [front, , , back] } = models[kind];
  const { length, wheelbase } = automobileSize[kind];
  const old = kind === 'classic', van = kind === 'van', axle = wheelbase / 2;
  const sill = old ? .185 : van ? .21 : .157, arch = r + (old ? .035 : .042);
  const bumper = old ? .109 : van ? .073 : .061, corner = old ? .152 : van ? .111 : .18;
  const depth = length / 2 - bumper, end = depth - corner, crown = old ? .078 : van ? .042 : .059;
  function shoulder(z: number) {
    const belt = waist + z * (old ? .007 : van ? .012 : .032);
    if (z < front) return mix(belt, nose, ((front - z) / (front + end)) ** 1.5);
    if (z > back) return mix(belt, stern, ((z - back) / (end - back)) ** 1.35);
    return belt;
  }
  function width(z: number, y: number) {
    const t = THREE.MathUtils.clamp((y - sill) / (shoulder(z) - sill), 0, 1);
    const flare = Math.max(0, 1 - ((Math.abs(z) - axle) / .53) ** 2);
    const roll = (old ? .04 : .024) * t ** 4 + .024 * (1 - Math.sqrt(1 - t ** 8));
    return w + .021 * flare - (old ? .041 : .024) * (z / end) ** 4 - .069 * (1 - t) ** 3 - roll;
  }
  const side = (d: number, z: number, y: number, lift = 0): Vec3 => [d * (width(z, y) + lift), y, z];
  const top = (d: number, u: number) => shoulder(d * end) + crown * archTop(u);
  function face(d: number, u: number, y: number, lift = 0): Vec3 {
    const t = (y - sill) / (top(d, u) - sill);
    const roll = (.035 * (1 - t) ** 3 + .011 * t + (old ? .107 : .079) * t ** 7) * (1 - u ** 4);
    const turn = .55 * u ** 4 + .45 * (1 - Math.sqrt(Math.max(0, 1 - u ** 4)));
    return [u * width(d * end, mix(sill, shoulder(d * end), t)), y, d * (depth - corner * turn - roll + lift)];
  }

  const n = b.distant ? 8 : b.high ? 20 : 12;
  for (const d of sides) {
    const span = (u: number) => Math.sin((u - .5) * Math.PI);
    b.sheet(enamel, n, b.distant ? 3 : 8, (u, v) => face(d, span(u), mix(sill, top(d, span(u)), rollEdge(v))));
    function deck(q: number, v: number, lift = 0): Vec3 {
      const z = mix(d < 0 ? front : back, d * end, v);
      const y = shoulder(z), lip = face(d, q, top(d, q))[2] - d * end;
      const crease = d < 0 ? .018 * Math.exp(-115 * (Math.abs(q) - .612) ** 2) * Math.sin(Math.PI * v) : 0;
      return [q * width(z, y), y + crown * archTop(q) + crease + lift, z + lip * v];
    }
    b.sheet(enamel, n, b.distant ? 2 : d < 0 ? 7 : 4, (u, v) => deck(span(u), v));
    if (d < 0 && !b.distant) {
      for (const k of sides) b.trim(rubber, sample(7, t => deck(k * (.819 - .101 * t), .906 * t, .003)), .003);
      b.trim(rubber, sample(16, t => deck((2 * t - 1) * .718, .906, .003)), .003);
    }
  }

  // The rocker actually turns up and over each opening; the liner returns
  // inwards behind the wheel rather than painting a black disc on the flank.
  const steps = b.distant ? 6 : b.high ? 16 : 10;
  function cutout(z: number, i: number, s = arch): [number, number] {
    if (i === 0 || i === steps + 2) return [z + (i ? 1 : -1) * (s + .008), sill];
    const a = Math.PI * (i - 1) / steps;
    return [z - s * Math.cos(a), r + s * Math.sin(a)];
  }
  const rail: [number, number][] = [[-end, sill]];
  for (const z of [-axle, axle]) {
    if (z > 0) rail.push([0, sill]);
    for (let i = 0; i <= steps + 2; i++) rail.push(cutout(z, i));
  }
  rail.push([end, sill]);
  for (const z of [front, back]) {
    const i = rail.findIndex(([station]) => station >= z), [a, y] = rail[i - 1], [c, h] = rail[i];
    if (c > z) rail.splice(i, 0, [z, mix(y, h, (z - a) / (c - a))]);
  }
  for (const d of sides) {
    b.sheet(enamel, rail.length - 1, b.distant ? 2 : b.high ? 7 : 5, (u, v) => {
      const [z, base] = rail[Math.round(u * (rail.length - 1))];
      return side(d, z, mix(base, shoulder(z), rollEdge(v)));
    });
    for (const centre of [-axle, axle]) {
      b.sheet(black, steps + 2, 1, (u, v) => {
        const [z, y] = cutout(centre, Math.round(u * (steps + 2)));
        return [d * mix(width(z, y), w - .259, v), y, z];
      });
      if (!b.distant) b.sheet(van ? rubber : enamel, steps + 2, 3, (u, v) => {
        const [z, y] = cutout(centre, Math.round(u * (steps + 2)), arch + .029 * v);
        return side(d, z, y, .003 + .012 * Math.sin(v * Math.PI));
      });
    }
    b.sheet(black, 1, 1, (u, v) => [d * (w - .245), mix(sill, .69, v), mix(-end, end, u)]);
  }
  b.sheet(black, 1, 1, (u, v) => [(2 * u - 1) * (w - .06), sill + .006, (2 * v - 1) * end]);
  return { axle, sill, arch, bumper, crown, end, width, shoulder, side, face };
}

type Shell = ReturnType<typeof pressing>;

function cabin(b: Press, kind: AutomobileKind, shell: Shell) {
  const { w, cabin: [front, brow, rear, back] } = models[kind];
  const { width, height } = automobileSize[kind];
  const old = kind === 'classic', van = kind === 'van', estate = kind === 'estate';
  const ridge = height - (old ? .012 : van ? .015 : estate ? .038 : 0);
  const crown = old ? .103 : van ? .052 : .085;
  const pillar = old ? .258 : van ? -.113 : .09;
  const quarter = estate ? 1.106 : 1.187;
  const start = (t: number) => mix(front, brow, t) - (old ? .041 : .023) * Math.sin(Math.PI * t);
  const stop = (t: number) => mix(back, rear, t) + (van ? .009 : .047) * Math.sin(Math.PI * t);
  function flank(d: number, z: number, t: number, lift = 0): Vec3 {
    const u = (z - start(t)) / (stop(t) - start(t)), base = mix(front, back, u);
    const y = shell.shoulder(base), q = 2 * u - 1;
    const roof = (w - (van ? .103 : old ? .132 : .161)) * (1 - .06 * q ** 4);
    const x = mix(shell.width(base, y), roof, t) + .03 * Math.sin(Math.PI * t) + .017 * (t - t ** 8);
    return [d * (x + lift), mix(y, ridge - crown - (van ? .016 : .047) * q * q, t + .052 * (t - t ** 8)), z];
  }
  function screen(d: number, q: number, t: number, lift = 0): Vec3 {
    const [x, y, z] = flank(1, d < 0 ? start(t) : stop(t), t);
    const arch = archTop(q), bow = .035 * t + .051 * Math.sin(Math.PI * t);
    return [q * x, y + mix(shell.crown, crown, t) * arch + .5 * lift, z + d * (bow * arch + lift)];
  }
  function roof(q: number, v: number, lift = 0): Vec3 {
    const [x, y, z] = flank(1, mix(brow, rear, v), 1);
    return [q * x, y + crown * archTop(q) + lift, z + .035 * (2 * v - 1) * archTop(q)];
  }
  const n = b.distant ? 4 : b.high ? 12 : 8;
  b.sheet(enamel, n, n / 2, (u, v) => roof(2 * u - 1, v));

  // Both the seal and the curved optical surface follow the same pillar sweep.
  const rows = b.distant ? [0, .5, 1] : [0, .025, .096, .31, .56, .81, .913, .975, 1];
  function pane(skin: Skin, columns: number, at: (u: number, v: number, lift: number) => Vec3, lo = .045, hi = .94) {
    for (let layer = b.distant ? 1 : 0; layer <= 1; layer++) {
      b.sheet(layer ? skin : old ? chrome : black, columns, rows.length - 1, (u, v) => {
        const t = rows[Math.round(v * (rows.length - 1))];
        const round = Math.max(0, 1 - 11 * Math.min(t, 1 - t));
        const margin = layer * (old ? .012 : .017) + (old ? .099 : .048) * (1 - Math.sqrt(1 - round * round));
        return at(mix(margin, 1 - margin, u), mix(lo + .026 * layer, hi - .026 * layer, t),
          b.distant ? .031 : .009 + .009 * layer);
      });
    }
  }
  for (const d of sides) {
    b.sheet(enamel, n, n / 2, (u, t) => screen(d, 2 * u - 1, t));
    if (van && d > 0) {
      for (const side of sides)
        pane(skins.rear, n / 2, (u, t, h) => screen(1, side * mix(.045, .877, u), t, h), .068, .813);
      b.trim(black, sample(6, t => screen(1, 0, t, .006)), .006);
    } else {
      pane(d < 0 ? skins.front : skins.rear, n, (u, t, h) => screen(d, d * (2 * u - 1) * (old ? .891 : .928), t, h));
    }
    if (!b.distant) {
      const wipers = d < 0 ? [-.39, .405] : old || van ? [] : [0];
      for (const q of wipers) {
        const blade = (u: number) => screen(d, q + .67 * (u - .5), .122 + .065 * u, .027);
        b.trim(black, sample(5, blade), .008);
        b.trim(old ? chrome : rubber, [screen(d, q - .27, .047, .022), blade(.58)], .007);
      }
    }
    b.sheet(enamel, n / 2, n / 2, (u, t) => flank(d, mix(start(t), stop(t), u), t));
    const div = (t: number) => pillar + .042 * t;
    const m = b.distant ? 2 : b.high ? 6 : 4;
    pane(d < 0 ? skins.driver : skins.side, m, (u, t, h) => flank(d, mix(start(t) + .066, div(t) - .042, u), t, h));
    if (!van) {
      const split = (t: number) => quarter - .108 * t;
      pane(skins.side, m, (u, t, h) => flank(d, mix(div(t) + .045, estate ? split(t) : stop(t) - .114, u), t, h));
      if (estate) pane(skins.side, m, (u, t, h) => flank(d, mix(split(t) + .063, stop(t) - .12, u), t, h));
      if (!old) b.sheet(black, 1, 4, (u, t) => flank(d, div(t) + .098 * (u - .5), .04 + .91 * t, .012));
      if (kind === 'hatch' && !b.distant)
        b.trim(black, sample(8, t => flank(d, quarter - .226 * t, .92 * t, .017)), .009);
    } else {
      if (!b.distant) {
        b.sheet(rubber, 8, 5, (u, t) => flank(d, .055 + 1.468 * u, .091 + .796 * t, .009));
        b.sheet(enamel, 8, 5, (u, t) => flank(d, .064 + 1.451 * u, .1 + .777 * t, .014));
      }
      b.sheet(skins.trade, m, m, (u, t) => flank(d, mix(.186, 1.395, d < 0 ? u : 1 - u), .18 + .605 * t, .024));
      if (!b.distant) for (const z of [pillar + .06, 1.58]) b.trim(rubber, sample(6, t => flank(d, z, t, .006)), .005);
    }
    const x = width / 2 - (old ? .05 : .083), z = front + .274, y = shell.shoulder(z) + .11;
    if (!b.distant) b.trim(old ? chrome : black, [flank(d, z, .071), [d * x, y, z]], old ? .012 : .026, 6);
    b.oval(old ? chrome : black, [d * x, y, z], old ? [.05, .05, .023] : [.083, .057, .061], b.distant ? 6 : 8);
    if (b.distant) continue;
    if (!old) b.oval(van ? rubber : enamel, [d * x, y + .014, z - .009], [.083, .051, .055]);
    b.oval(skins.mirror, [d * x, y, z + (old ? .021 : .05)], old ? [.044, .044, .009] : [.071, .043, .018]);
    if (old) b.trim(chrome, sample(5, t => flank(d, -.393 + .098 * t, .065 + t * .842, .02)), .006);
    b.trim(old ? chrome : rubber, sample(12, u => flank(d, mix(brow, rear, u), 1, .005)), .009);
    if (estate) {
      for (const t of [.07, .92]) b.trim(rubber, [roof(.775 * d, t), roof(.775 * d, t, .059)], .028);
      b.trim(alloy, sample(9, t => roof(.775 * d, .048 + .9 * t, .058)), .016, 6);
    }
    doors(b, kind, d, pillar, quarter, shell);
  }
  if (old) {
    b.sheet(skins.canvas, n, n / 2, (u, v) => roof(1.59 * (u - .5), .099 + .787 * v, .012));
    if (!b.distant) for (const t of [.12, .725, .875])
      b.trim(rubber, sample(8, u => roof(1.59 * (u - .5), t, .011)), .006);
  } else {
    b.sheet(tail, 4, 1, (u, v) => screen(1, (u - .5) * .53, .915 + .045 * v, .021));
    if (van && !b.distant) for (let i = -3; i <= 3; i++)
      b.trim(enamel, sample(8, u => roof(i * .21, .3 + .66 * u, .004)), .011);
  }
}

function doors(b: Press, kind: AutomobileKind, d: number, pillar: number, quarter: number, shell: Shell) {
  const old = kind === 'classic', van = kind === 'van';
  const { side, arch, axle, sill, end, shoulder } = shell;
  const a = axle - arch - .044, base = sill + .122, front = models[kind].cabin[0];
  const seam = (z: number, y: number) => side(d, z, y, .005);
  b.trim(rubber, sample(7, v => seam(pillar, mix(base, shoulder(pillar), v))), .0045);
  b.trim(rubber, sample(8, v => {
    const z = mix(-a, front + .107, v ** 3);
    return seam(z, mix(base, shoulder(z), v));
  }), .0045);
  b.trim(rubber, sample(4, u => seam(mix(-a, old ? pillar : a, u), base)), .004);
  if (!old) {
    const z = van ? 1.58 : quarter;
    const cut = models[kind].r + Math.sqrt(arch ** 2 - (z - axle) ** 2);
    b.trim(rubber, sample(5, v => seam(z, mix(cut, shoulder(z), v))), .0045);
    b.trim(rubber, [seam(a, base), seam(a + .044, models[kind].r)], .0045);
  }
  b.trim(old ? chrome : steel, sample(20, u => {
    const z = end * (2 * u - 1);
    return side(d, z, shoulder(z) - .038, .005);
  }), old ? .009 : .006);
  if (van) {
    b.sheet(rubber, 6, 2, (u, v) => side(d, a * (2 * u - 1), .369 + v * .094, .006));
    b.trim(black, sample(8, u => seam(.168 + 1.714 * u, .879)), .021);
  } else {
    b.trim(old ? chrome : rubber, sample(6, u => side(d, a * (2 * u - 1), base - .054, .006)), .014);
  }
  const pulls = old ? [pillar - .133] : [pillar - .155, van ? pillar + .205 : quarter - .174];
  for (const z of pulls) {
    const y = shoulder(z) - .125;
    b.oval(rubber, seam(z, y), [.008, .026, .076], 8);
    b.trim(van ? rubber : old ? chrome : enamel, sample(4, u =>
      side(d, z + .169 * (u - .5), y + .009, .006 + .025 * Math.sin(u * Math.PI))), .013, 6);
  }
  b.oval(amber, seam(-a - .015, shoulder(-a) - .133), [.008, .013, .043], 8);
  const fuel = axle + (kind === 'hatch' ? .208 : .056);
  if (!van && d > 0) b.trim(rubber, sample(16, t =>
    seam(fuel + .062 * Math.cos(tau * t), shoulder(fuel) - .126 + .062 * Math.sin(tau * t))), .0035);
}

function ends(b: Press, kind: AutomobileKind, { face, bumper, sill }: Shell) {
  const { nose, tail: stern, w } = models[kind];
  const old = kind === 'classic', van = kind === 'van', estate = kind === 'estate';
  const detail = b.distant ? 4 : b.high ? 12 : 8;
  for (const d of sides) {
    const front = d < 0, peak = front ? nose : stern;
    function panel(skin: Skin, x: number, span: number, y: number, h: number, lift: number, rake = 0) {
      b.sheet(skin, span > .42 ? detail : 4, 2, (u, v) =>
        face(d, x + d * (2 * u - 1) * (span + rake * (v - .5)), y + h * (v - .5), lift));
    }
    function disc(skin: Skin, x: number, y: number, radius: number, lift: number, dome = 0) {
      b.sheet(skin, b.distant ? 8 : radius > .07 ? 18 : 10, dome ? 3 : 1, (u, v) => {
        const a = tau * u;
        return face(d, x + radius * v * Math.cos(a) / w, y + radius * v * Math.sin(a), lift + dome * (1 - v * v));
      });
    }
    const low = old ? .258 : sill + .013, height = old ? .092 : van ? .172 : .163;
    b.sheet(old ? chrome : van ? rubber : enamel, detail * 2, 4, (u, v) => {
      const q = 2 * u - 1;
      return face(d, q, low + height * v, bumper * Math.sin(Math.PI * v) ** .4 * (1 - q ** 8));
    });
    if (front && !old) {
      panel(skins.mesh, 0, .553, low + height * .49, .111, bumper, -.097);
      const y = peak - .125, span = van ? .485 : estate ? .365 : .408;
      panel(black, 0, span, y, .162, .009, .075);
      panel(skins.mesh, 0, span - .018, y, .14, .016, .075);
      if (!b.distant) for (const i of [-1, 0, 1]) panel(i === 1 ? chrome : steel, 0, span - .034 + i * .017,
        y + i * .044, .011, .026);
    }
    for (const k of sides) {
      if (old && front) {
        disc(rubber, k * .724, .55, .116, .012);
        disc(chrome, k * .724, .55, .108, .022, .014);
        disc(lamp, k * .724, .55, .089, .038, .024);
        disc(amber, k * .61, .403, .036, .019, .008);
      } else {
        const narrow = !front && (old || van), tall = !front && kind === 'hatch';
        const from = narrow ? .731 : tall ? .636 : front && van ? .517 : .431;
        const to = old ? .887 : .954;
        const h = old ? .203 : narrow ? .424 : tall ? .253 : van ? .169 : estate ? .108 : .144;
        const centre = peak - .5 * h - (old ? .062 : .043);
        const rise = narrow ? 0 : estate ? .04 : .077;
        function lens(skin: Skin, gap: number, y: number, scale: number, lift: number) {
          b.sheet(skin, b.distant ? 3 : 7, 3, (u, v) => {
            const t = y + scale * (v - .5), edge = .027 * (2 * t) ** 4;
            const q = mix(from + gap + edge + rise * (.5 - t), to - gap - edge, u);
            return face(d, k * q, centre + h * t + rise * (u - .5), lift);
          });
        }
        lens(old ? chrome : front ? black : skins.ruby, 0, 0, 1, .011);
        lens(front ? skins.lens : tail, .012, 0, .875, .019);
        if (!b.distant) {
          if (front) {
            const x = from + .151, radius = .346 * h;
            disc(steel, k * x, centre - .012, radius, .024);
            disc(lamp, k * x, centre - .012, .84 * radius, .029, .013);
            lens(lamp, .033, .31, .105, .033);
            disc(amber, k * .873, centre + .018, .021, .031);
          } else {
            lens(skins.lens, .025, -.154, .156, .025);
            lens(amber, .022, .307, .111, .025);
          }
        } else if (front) lens(lamp, .019, .02, .703, .034);
      }
      if (b.distant) continue;
      if (old) {
        panel(rubber, k * .511, .036, .31, .132, bumper);
      } else if (front) {
        panel(black, k * .767, .118, low + .087, .082, bumper * .91);
        disc(skins.lens, k * .763, low + .087, .031, bumper * .986);
      } else panel(tail, k * .756, .103, low + .094, .032, bumper * .925);
    }
    const plate = old ? .207 : .261, y = front ? (van ? .526 : .439) : old ? .454 : van ? .681 : .596;
    const centre = van && !front ? -.34 : 0, h = old ? .096 : .117;
    panel(black, centre, (plate + .017) / w, y, h + .021, .011);
    panel(old ? skins.period : skins.plate, centre, plate / w, y, h, .018);
    if (b.distant) continue;
    if (!front) {
      if (old) for (let i = 0; i < 4; i++) panel(black, 0, .393, .564 + .026 * i, .012, .013);
      else panel(van ? rubber : chrome, centre, .333, y + .098, .027, .017);
      if (van) b.trim(black, sample(7, u => face(1, 0, mix(.39, peak + .039, u), .005)), .006);
      const wing = old ? .547 : van ? .66 : estate ? .411 : .587;
      const base = low + height + .046;
      for (const k of sides) b.trim(rubber, sample(7, t => face(1, k * wing, mix(base, peak, t), .005)), .004);
      b.trim(rubber, sample(12, t => face(1, wing * (2 * t - 1), base, .005)), .004);
      const z = automobileSize[kind].length / 2 - .073;
      const pipe = (u: number, v: number, r: number): Vec3 =>
        [-w * .519 + r * Math.cos(tau * u), sill - .004 + r * Math.sin(tau * u), z + v];
      b.sheet(steel, 10, 1, (u, v) => pipe(u, -.198 * v, .034));
      b.sheet(black, 10, 1, (u, v) => pipe(u, .002, .031 * v));
    }
    if (old && front) {
      for (const k of sides) b.trim(chrome, sample(6, u => face(d, k * u * .484, .565 + .032 * u ** 2, .013)), .011);
    }
    if (!old || front) {
      const x = !front && van ? .26 : 0, y = front ? old ? .565 : peak - .11 : peak - .139;
      disc(chrome, x, y, .049, .032, .006);
      disc({ colour: 0x762922, finish: 7 }, x, y, .038, .041);
      b.trim(chrome, [face(d, x - .027, y + .01, .045), face(d, x, y - .015, .045),
        face(d, x + .027, y + .01, .045)], .003);
    }
  }
}

function wheels(b: Press, kind: AutomobileKind, axle: number) {
  const { w, r } = models[kind], old = kind === 'classic', van = kind === 'van';
  const n = b.distant ? 10 : b.high ? 24 : 16;
  for (const d of sides) for (const z of [-axle, axle]) {
    b.axleY = r; b.axleZ = z;
    const at = (a: number, radius: number, inset: number): Vec3 =>
      [d * (w - .025 - inset), r + r * radius * Math.cos(a), z + r * radius * Math.sin(a)];
    function turn(skin: Skin, profile: [radius: number, inset: number][]) {
      b.sheet(skin, n, profile.length - 1, (u, v) => {
        const [radius, inset] = profile[Math.round(v * (profile.length - 1))];
        return at(tau * u, radius, inset);
      });
    }
    if (b.distant) {
      turn(rubber, [[1, .158], [1, .026], [.628, 0]]);
      turn(old ? skins.ivory : van ? steel : alloy, [[.64, 0], [0, .015]]);
      continue;
    }
    const span = old ? .148 : .188;
    turn(skins.tread, [[.71, span], [.961, span - .008], [1, span - .038], [1, .033], [.96, .013]]);
    turn(rubber, [[.96, .013], [.857, .002], [.755, 0], [.65, .007]]);
    if (b.high) {
      turn(skins.tread, [[.814, -.002], [.792, -.002]]);
      turn(rubber, [[.994, span * .54], [1, span * .51], [.994, span * .48]]);
    }
    turn(van ? steel : chrome, [[.66, .006], [.64, -.002], [.61, 0], [.589, .018]]);
    turn(black, [[.598, .017], [.562, .047], [0, .047]]);
    const count = old ? 8 : van || kind === 'estate' ? 10 : 5;
    if (old || van) {
      turn(old ? skins.ivory : alloy, [[.608, .013], [.558, .023], [.355, .011], [.221, 0]]);
    } else turn(steel, [[.503, .043], [.461, .037], [0, .037]]);
    for (let i = 0; i < count; i++) {
      const a = tau * i / count;
      if (old || van) {
        b.sheet(black, 8, 1, (u, v) => at(a + .167 * Math.cos(u * tau) * v, .487 + .071 * Math.sin(u * tau) * v, .009));
      } else {
        b.sheet(alloy, 3, 2, (u, v) => {
          const estate = kind === 'estate';
          const spread = (estate ? .316 : .737) * (1 - .47 * v);
          const offset = estate ? (i % 2 ? -1 : 1) * (.181 - .086 * v) : .19 * v;
          return at(a + (u - .5) * spread + offset, .171 + .451 * v, .002 + .012 * v + .019 * (2 * u - 1) ** 2);
        });
      }
    }
    if (old) turn(chrome, [[.34, .013], [.336, .001], [.28, -.016], [0, -.024]]);
    else {
      turn(van ? rubber : alloy, [[.235, .023], [.219, -.003], [0, -.006]]);
      turn(black, [[.09, -.007], [0, -.008]]);
      if (b.high) for (let i = 0; i < 5; i++) b.sheet(van ? alloy : black, 6, 1, (u, v) =>
        at(i * tau / 5 + .17 * Math.cos(tau * u) * v, .151 + .031 * Math.sin(tau * u) * v, -.007));
    }
  }
}

function bodywork(kind: AutomobileKind, high: boolean, distant: boolean) {
  const b = new Press(high, distant);
  const shell = pressing(b, kind);
  cabin(b, kind, shell);
  ends(b, kind, shell);
  wheels(b, kind, shell.axle);
  return b.geometry();
}

// Submit a fresh visible set each frame. Yaw follows motorino (+ towards +X); positive
// pitch raises the nose. Omit distance for parking, otherwise pass signed travel in metres.
export async function buildAutomobiles(s: Studio, pause?: () => Promise<void>) {
  const capacity = 64;
  const finish = carFinish(s.high);
  const batches: THREE.InstancedMesh[] = [];
  function instances(name: string, g: THREE.BufferGeometry, m: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(g, m, count);
    mesh.name = `Roma / ${name}`;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    batches.push(mesh);
    s.root.add(mesh);
    return mesh;
  }
  function batch(kind: AutomobileKind, distant: boolean) {
    const g = bodywork(kind, s.high, distant);
    const motor = new THREE.InstancedBufferAttribute(new Float32Array(4 * capacity), 4);
    g.setAttribute('motor', motor.setUsage(THREE.DynamicDrawUsage));
    const mesh = instances(kind + (distant ? ' / distanza' : ''), g, finish, capacity);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    return { mesh, motor };
  }
  async function fleet(kind: AutomobileKind) {
    await pause?.();
    const { width, height, length } = automobileSize[kind];
    return { near: batch(kind, false), far: batch(kind, true), radius: Math.hypot(width, height, length) / 2 + .12 };
  }
  const cars = { classic: await fleet('classic'), hatch: await fleet('hatch'), estate: await fleet('estate'), van: await fleet('van') };
  const shades = instances('sottoscocca', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, .008, 0),
    contactShade(), capacity * 4);
  const frustum = new THREE.Frustum(), bounds = new THREE.Sphere(), eye = new THREE.Vector3();
  const matrix = new THREE.Matrix4(), angles = new THREE.Euler(0, 0, 0, 'YXZ'), scale = new THREE.Vector3();
  const colour = new THREE.Color(), detail = (s.high ? 44 : 30) ** 2;
  let reach = 0;

  function begin(camera: THREE.Camera, range = 180) {
    for (const mesh of batches) mesh.count = 0;
    reach = range * range;
    camera.getWorldPosition(eye);
    s.root.worldToLocal(eye);
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(s.root.matrixWorld);
    frustum.setFromProjectionMatrix(matrix);
  }
  function place(kind: AutomobileKind, seed: number, x: number, y: number, z: number, yaw: number,
    pitch = 0, roll = 0, distance?: number, braking = false) {
    const group = cars[kind], { height, width, length } = automobileSize[kind];
    bounds.center.set(x, y + height / 2, z);
    bounds.radius = group.radius;
    const d2 = eye.distanceToSquared(bounds.center);
    if (d2 > reach || !frustum.intersectsSphere(bounds) || group.near.mesh.count + group.far.mesh.count >= capacity) return;
    const { mesh, motor } = d2 < detail ? group.near : group.far;
    const i = mesh.count++, palette = colours[kind];
    const serial = Math.imul(Math.floor(seed * 65537), 0x9e3779b1) >>> 0;
    const spin = -(distance ?? 0) / models[kind].r + (serial & 31);
    motor.setXYZW(i, Math.cos(spin), Math.sin(spin), braking ? 2 : distance === undefined ? 0 : 1, serial >>> 16);
    mesh.setColorAt(i, colour.setHex(palette[(serial >>> 8) % palette.length]).multiplyScalar(.91 + .18 * (serial & 255) / 255));
    matrix.makeRotationFromEuler(angles.set(pitch, -yaw, roll)).setPosition(x, y, z);
    mesh.setMatrixAt(i, matrix);
    shades.setMatrixAt(shades.count++, matrix.scale(scale.set(1.29 * width, 1, 1.23 * length)));
  }
  function flush() {
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
        mesh.geometry.attributes.motor.needsUpdate = true;
      }
    }
  }
  return { begin, place, finish: flush };
}
