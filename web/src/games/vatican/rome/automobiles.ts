import * as THREE from 'three';
import type { DressingBatch } from '../../../dressing-geometry';
import type { Vec3 } from '../../../scene';
import type { Studio } from '../art';
import type { CommonSurfaces } from '../surfaces';
import { carFinish, contactShade, fitting, footprint, glazing, lensUV, skins, whiteUV, type Skin } from './automobile-finish';
import { beetle, beetleSeat } from './beetle';
import { bonnetWell, damageForm, damageInstances, panel } from './car-damage';
import { interior, windowFrames } from './car-interior';
import type { VehicleDamage } from './damage';
import { createFigures } from './figures';
import { microbus, microbusSeat } from './microbus';
import { parkingPlan } from './parking';
import { streetReflection } from './street-reflection';

// Metres, including the mirrors. The model origin is on the road midway between the axles.
export const automobileSize = {
  classic: { length: 3.18, width: 1.56, height: 1.40, wheelbase: 1.96 },
  hatch: { length: 3.77, width: 1.90, height: 1.53, wheelbase: 2.39 },
  estate: { length: 4.52, width: 2.02, height: 1.49, wheelbase: 2.71 },
  van: { length: 4.41, width: 2.10, height: 1.90, wheelbase: 2.75 },
  beetle: { length: 4.08, width: 1.80, height: 1.50, wheelbase: 2.40 },
  microbus: { length: 4.41, width: 2.10, height: 1.94, wheelbase: 2.40 },
} as const;
export type AutomobileKind = keyof typeof automobileSize;

export interface AutomobileState {
  /** Opening fraction of the left front door (0 closed, 1 fully open). */
  door?: number;
  /** Defaults to 'npc' when distance is supplied, 'none' when parked. */
  driver?: 'npc' | 'player' | 'none';
  /** Defaults to the car's seed. Use the same figure id during entry and exit. */
  driverId?: number;
  zombie?: boolean;
  firstPerson?: boolean;
  /** Front wheel angle in radians; positive turns right. */
  steer?: number;
  /** Metres / second for the instrument cluster. */
  speed?: number;
  damage?: VehicleDamage;
  /** Simulation clock for loose fittings. */
  seconds?: number;
  /** Optional positive XYZ scale to fit the host's collision dimensions. */
  scale?: readonly [number, number, number];
}

const colours = {
  classic: [0x93b9aa, 0xb83b30, 0xe7ddbd, 0x3a6177, 0xc88a37, 0x799baf, 0x5d7155, 0x892f34],
  hatch: [0xe6e3d9, 0xa72127, 0x334c6a, 0x636665, 0xa2aaa9, 0xe3e5e1, 0x272b31, 0xd8d6c9, 0xbac0c3, 0xc3c3bd],
  estate: [0x3b495a, 0xc1c1b9, 0x23252a, 0x4e2028, 0x485d59, 0x8d9195, 0x232e48, 0xdcd8cd],
  van: [0x242f42, 0x4e5657, 0xe8e6de, 0x31454d, 0x393a40, 0x869294, 0x303c50, 0x575a5e],
  beetle: [0xe7ac32, 0xa3382a, 0x78baba, 0xf1ddae, 0x7a9d78, 0xd16038, 0x6083a9],
  microbus: [0x288b8c, 0x46709b, 0xbc4631, 0xcf8c3c, 0x588676],
};

// Half-width of the pressing, tyre radius, shoulder heights, and the four longitudinal
// stations at the foot and crown of each screen, ordered from the nose (-Z) to the tail.
const shells = {
  classic: { w: .683, r: .258, nose: .654, waist: .818, tail: .695, pillar: .258, cabin: [-.81, -.453, .688, 1.19] },
  hatch: { w: .837, r: .3, nose: .748, waist: .948, tail: .951, pillar: .09, cabin: [-1.12, -.467, 1.16, 1.575] },
  estate: { w: .895, r: .323, nose: .723, waist: .927, tail: .95, pillar: .09, cabin: [-1.298, -.48, 1.643, 1.938] },
  van: { w: .91, r: .324, nose: .9, waist: 1.028, tail: 1.045, pillar: -.113, cabin: [-1.513, -.887, 1.867, 1.958] },
};
type ShellKind = keyof typeof shells;
const models = { ...shells, beetle: { w: .751, r: .314 }, microbus: { w: .891, r: .318 } };

/** Driver's eye in car space, facing -Z. Cushion centre is .79 below and .11 behind. */
export function automobileSeat(kind: AutomobileKind) {
  if (kind === 'beetle') return beetleSeat;
  if (kind === 'microbus') return microbusSeat;
  const { w, pillar } = models[kind];
  const clearance = kind === 'van' ? .31 : kind === 'estate' ? .28 : .255;
  return { x: -.46 * w, y: automobileSize[kind].height - clearance, z: pillar - .253 };
}

const sides = [-1, 1], tau = 2 * Math.PI;
const mix = THREE.MathUtils.lerp;
const { enamel, chrome, black, rubber, steel, alloy, amber, lamp, tail } = skins;
const sample = (n: number, at: (u: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
const archTop = (u: number) => 1 - .62 * u * u - .38 * u ** 8;
const rollEdge = (v: number) => v + .49 * v * (1 - v) * (2 * v - 1);

// One indexed model per silhouette and LOD. Adjacent rows of a pressing share
// normals, but panel breaks, turned lips and the glass retain hard edges.
export class Press {
  rearView?: Vec3;
  private xyz: number[] = [];
  private colours: number[] = [];
  private uv: number[] = [];
  private parts: number[] = [];
  private mounts: number[] = [];
  private indices: number[] = [];
  private panes: number[] = [];
  private seams: number[] = [];
  private surfaceNormals: number[] = [];
  private tint = new THREE.Color();
  private joint = 0;
  private pivot: Vec3 = [0, 0, 0];
  private readonly stamp: ReturnType<typeof damageForm>;
  readonly high: boolean;
  readonly distant: boolean;

  constructor(high: boolean, distant: boolean, kind: AutomobileKind) {
    this.high = high && !distant;
    this.distant = distant;
    const cowl = kind === 'beetle' ? .823 : kind === 'microbus' ? 1.88 : -models[kind].cabin[0];
    this.stamp = damageForm(kind, models[kind].w, automobileSize[kind], cowl);
  }

  bind(joint = 0, pivot: Vec3 = [0, 0, 0]) {
    this.joint = joint;
    this.pivot = pivot;
  }

  private matches(i: number, x: number, y: number, z: number) {
    return Math.abs(this.xyz[3 * i] - x) < 1e-5 && Math.abs(this.xyz[3 * i + 1] - y) < 1e-5 &&
      Math.abs(this.xyz[3 * i + 2] - z) < 1e-5;
  }

  sheet(skin: Skin, columns: number, rows: number, at: (u: number, v: number) => Vec3,
    layout?: (u: number, v: number) => [number, number], strip = false) {
    const colour = this.tint.setHex(skin.colour), tile = skin.tile;
    const glass = skin.finish === 3, first = this.xyz.length;
    const triangles = glass && !this.distant ? this.panes : this.indices;
    const grid: number[] = [], stride = columns + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows, [x, y, z] = at(u, v);
      const [s, t] = layout ? layout(u, v) : [u, v];
      const wrap = glass || skin === skins.walnut || skin === skins.hide || skin === skins.badge;
      const a = tile ? (tile[0] + 3 + (tile[2] - 6) * s) / 1024 : wrap ? s : whiteUV;
      const b = tile ? (tile[1] + 3 + (tile[3] - 6) * (1 - t)) / 1024 : wrap ? t : whiteUV;
      // Share the poles and wrap of each turned part, but never weld across
      // a panel break. UV seams need two vertices with the same normal.
      const p = grid.length, start = grid[p - i];
      let k = i && this.matches(start, x, y, z) ? start :
        j === rows && this.matches(grid[i], x, y, z) ? grid[i] : -1;
      if (k < 0 || Math.abs(this.uv[k * 2] - a) + Math.abs(this.uv[k * 2 + 1] - b) > 1e-6) {
        if (k >= 0) this.seams.push(k, this.xyz.length / 3);
        k = this.xyz.length / 3;
        const hub = this.joint === fitting.wheel || this.joint === fitting.caliper;
        const gain = hub ? 1 : .58 + .42 * THREE.MathUtils.smoothstep(y, .10, .51);
        this.xyz.push(x, y, z);
        this.colours.push(gain * colour.r, gain * colour.g, gain * colour.b);
        this.mounts.push(this.joint, ...this.pivot);
        this.uv.push(a, b);
      }
      grid.push(k);
      if (i && j) {
        const before = grid[p - stride - 1], above = grid[p - stride], left = grid[p - 1];
        if (before !== above && above !== k && before !== k) triangles.push(before, above, k);
        if (before !== k && k !== left && before !== left) triangles.push(before, k, left);
      }
    }
    const part = this.stamp(this.parts, this.xyz, first, skin.finish ?? 0, this.joint >= fitting.wheel, strip ? rows + 1 : 0);
    if (part === panel.bonnet && skin === enamel) bonnetWell(this, at);
    return grid;
  }

  oval(skin: Skin, [x, y, z]: Vec3, [w, h, l]: Vec3, n = this.high ? 10 : 8) {
    this.sheet(skin, n, n / 2, (u, v) => {
      const a = Math.PI * (v - .5), cos = Math.cos(a);
      return [x + w * cos * Math.cos(tau * u), y + h * Math.sin(a), z + l * cos * Math.sin(tau * u)];
    });
  }

  trim(skin: Skin, points: Vec3[], r: number, edges = 4) {
    const axis = new THREE.Vector3(), normal = new THREE.Vector3(0, 1, 0), binormal = new THREE.Vector3();
    if (!this.distant && (skin === chrome || skin === steel || skin === alloy)) edges = Math.max(8, edges);
    const grid = this.sheet(skin, edges, points.length - 1, (u, v) => {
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
    }, undefined, true);
    // A short bend beside a long straight biases area-weighted normals
    // towards the straight. Use the radius of the tube at either station.
    for (const [j, [x, y, z]] of points.entries()) for (let i = 0; i < edges; i++) {
      const k = grid[j * (edges + 1) + i];
      normal.fromArray(this.xyz, 3 * k).sub(axis.set(x, y, z)).normalize();
      this.surfaceNormals.push(k, normal.x, normal.y, normal.z);
    }
  }

  // A wheel cutout shortens just one end of a row. Get the tangent
  // from the continuous pressing instead of stretching the reflected
  // skyline along the resulting diagonal triangles.
  panel(indices: number[], hinge: number, pillar: number, threshold: number, d: number,
    width?: (z: number, y: number) => number) {
    if (this.distant) return;
    const normal = new THREE.Vector3(), h = .006;
    for (const i of indices) {
      const y = this.xyz[3 * i + 1], z = this.xyz[3 * i + 2];
      // Plain enamel has no image UVs. Negative V marks a continuous
      // door aperture in the uncrumpled, closed vehicle frame.
      this.uv[2 * i] = (z - hinge) / (pillar - hinge);
      this.uv[2 * i + 1] = y - threshold - 2;
      if (!width) continue;
      const dy = width(z, y + h) - width(z, y - h), dz = width(z + h, y) - width(z - h, y);
      normal.set(-2 * h, d * dy, d * dz).normalize();
      this.surfaceNormals.push(i, normal.x, normal.y, normal.z);
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('coach', new THREE.Int8BufferAttribute(this.parts, 4));
    g.setAttribute('mount', new THREE.Float32BufferAttribute(this.mounts, 4));
    if (this.panes.length) {
      g.addGroup(0, this.indices.length, 0);
      g.addGroup(this.indices.length, this.panes.length, 1);
    }
    g.setIndex(this.indices.concat(this.panes));
    g.computeVertexNormals();
    const normals = g.attributes.normal, n = new THREE.Vector3(), m = new THREE.Vector3();
    const fitted = this.surfaceNormals;
    for (let i = 0; i < fitted.length; i += 4) normals.setXYZ(fitted[i], fitted[i + 1], fitted[i + 2], fitted[i + 3]);
    for (let i = 0; i < this.seams.length; i += 2) {
      const a = this.seams[i], b = this.seams[i + 1];
      n.fromBufferAttribute(normals, a).add(m.fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, n.x, n.y, n.z);
      normals.setXYZ(b, n.x, n.y, n.z);
    }
    return g;
  }
}

function pressing(b: Press, kind: ShellKind) {
  const { w, r, nose, waist, tail: stern, pillar, cabin: [front, , , back] } = models[kind];
  const { length, wheelbase } = automobileSize[kind];
  const old = kind === 'classic', van = kind === 'van', axle = wheelbase / 2;
  const quarter = kind === 'estate' ? 1.106 : van ? 1.58 : 1.187;
  const sill = old ? .185 : van ? .21 : .157, arch = r + (old ? .035 : .042);
  const hinge = -axle + arch + .044, threshold = sill + .122;
  const pivot: Vec3 = [-w + .024, 0, hinge];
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
    const swell = (old ? .022 : .013) * Math.sin(Math.PI * t);
    // Dish the door below the shoulder line, fading the crease into the
    // raised wheel arches. The window sill and rocker stay at the same width.
    const fold = old ? 0 : (van ? .014 : .026) * THREE.MathUtils.smoothstep(t, .59, .758) *
      (1 - THREE.MathUtils.smoothstep(t, .758, .954)) -
      .019 * (1 - flare) * Math.sin(Math.PI * t) * (1 - THREE.MathUtils.smoothstep(t, .51, .7));
    return w + .021 * flare + swell + fold - (old ? .041 : .024) * (z / end) ** 4 - .069 * (1 - t) ** 3 - roll;
  }
  const side = (d: number, z: number, y: number, lift = 0): Vec3 => [d * (width(z, y) + lift), y, z];
  const top = (d: number, u: number) => shoulder(d * end) + crown * archTop(u);
  function face(d: number, u: number, y: number, lift = 0): Vec3 {
    const t = (y - sill) / (top(d, u) - sill);
    const roll = (.035 * (1 - t) ** 3 + .011 * t + (old ? .107 : .079) * t ** 7) * (1 - u ** 4);
    const turn = .29 * u ** 2 + .26 * u ** 4 + .45 * (1 - Math.sqrt(Math.max(0, 1 - u ** 4)));
    return [u * width(d * end, mix(sill, shoulder(d * end), t)), y, d * (depth - corner * turn - roll + lift)];
  }

  const n = b.distant ? 8 : b.high ? 24 : 18;
  const rows = b.distant ? 2 : b.high ? 16 : 12;
  for (const d of sides) {
    const span = (u: number) => Math.sin((u - .5) * Math.PI);
    // Both pressings must sample the same curved seam or the headlamp
    // corners open up when viewed along the side of the car.
    b.sheet(enamel, n, b.distant ? 3 : rows, (u, v) => face(d, span(u), mix(sill, top(d, span(u)), rollEdge(v))));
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
  const steps = b.distant ? 6 : b.high ? 28 : 22;
  const liner = { colour: 0x171619, finish: 15 };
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
  for (const z of b.distant ? [front, back] : [front, back, hinge, pillar]) {
    const i = rail.findIndex(([station]) => station >= z), [a, y] = rail[i - 1], [c, h] = rail[i];
    if (c > z) rail.splice(i, 0, [z, mix(y, h, (z - a) / (c - a))]);
  }
  for (const d of sides) {
    const press = (columns: number, n: number, at: (u: number, v: number) => Vec3, rear = false) =>
      b.panel(b.sheet(enamel, columns, n, at), rear ? pillar : hinge, rear ? quarter : pillar, threshold, d, width);
    function panel(first: number, last: number, rear = false) {
      press(last - first, rows, (u, v) => {
        const [z, base] = rail[first + Math.round(u * (last - first))];
        return side(d, z, mix(base, shoulder(z), rollEdge(v)));
      }, rear);
    }
    // Split the UVs at the centre post so the fixed rear door can use
    // the same filtered reveal as the opening front door. The wheel arch
    // clips the lower rear corner in the actual pressing.
    const split = b.distant ? rail.length - 1 : rail.findIndex(([z]) => z === pillar);
    if (b.distant || d > 0) panel(0, split);
    else {
      panel(0, rail.findIndex(([z]) => z === hinge));
      press(4, 2, (u, v) => side(d, mix(hinge, pillar, u), mix(sill, threshold, v)));
      b.sheet(steel, 4, 1, (u, v) => side(d, mix(hinge, pillar, u), threshold, -.117 * v));
      for (const z of [hinge, pillar]) b.sheet(rubber, 1, rows, (u, v) =>
        side(d, z, mix(threshold, shoulder(z), v), -.102 * u));
      b.bind(fitting.door, pivot);
      press(9, rows, (u, v) => {
        const z = mix(hinge, pillar, u);
        return side(d, z, mix(threshold, shoulder(z), rollEdge(v)));
      });
      b.bind();
    }
    if (!b.distant) panel(split, rail.length - 1, !old);
    for (const centre of [-axle, axle]) {
      b.sheet(liner, steps + 2, 1, (u, v) => {
        const [z, y] = cutout(centre, Math.round(u * (steps + 2)));
        return [d * mix(width(z, y), w - .259, v), y, z];
      });
      if (!b.distant) b.sheet(van ? rubber : enamel, steps + 2, 3, (u, v) => {
        const [z, y] = cutout(centre, Math.round(u * (steps + 2)), arch + .029 * v);
        return side(d, z, y, .003 + .012 * Math.sin(v * Math.PI));
      });
      if (!b.distant) b.sheet(liner, steps + 2, 1, (u, v) => {
        const [z, y] = cutout(centre, Math.round(u * (steps + 2)));
        return [d * (w - .259), mix(sill, y, v), z];
      });
    }
    if (b.distant) b.sheet(black, 1, 1, (u, v) => [d * (w - .245), mix(sill, .69, v), mix(-end, end, u)]);
  }
  b.sheet(black, 1, 1, (u, v) => [(2 * u - 1) * (w - .06), sill + .006, (2 * v - 1) * end]);
  return { axle, sill, bumper, crown, end, width, shoulder, side, face, hinge, threshold, pivot, quarter };
}

type Shell = ReturnType<typeof pressing>;

function wingMirror(b: Press, kind: AutomobileKind, d: number, [x, y, z]: Vec3) {
  const old = kind === 'classic', van = kind === 'van', n = b.high ? 16 : 12;
  const w = old ? .05 : .083, h = old ? .05 : van ? .111 : .053;
  if (b.distant) {
    b.oval(old ? chrome : black, [x, y, z], [w, h, .046], 6);
    return;
  }
  const edge = (a: number) => old ? a : Math.sign(a) * Math.abs(a) ** .57;
  function at(u: number, r: number, depth: number): Vec3 {
    const q = r * edge(Math.cos(tau * u)), rise = h * r * edge(Math.sin(tau * u));
    return [x + d * w * q, y + rise, z + (old ? .48 : 1) * depth + .019 * q - .19 * rise];
  }
  const cover = [[0, -.061], [.69, -.049], [.975, -.016], [1, .015]];
  b.sheet(old ? chrome : van ? rubber : enamel, n, 3, (u, v) => {
    const [r, depth] = cover[Math.round(v * 3)];
    return at(u, r, depth);
  });
  b.sheet(old ? chrome : black, n, 2, (u, v) => at(u, 1 - .135 * v * v, .015 + .029 * v));
  b.sheet(skins.mirror, n, 2, (u, v) => at(u, .865 * v, .044 + .003 * (1 - v * v)));
}

function cabin(b: Press, kind: ShellKind, shell: Shell) {
  const { w, pillar, cabin: [front, brow, rear, back] } = models[kind];
  const { width, height } = automobileSize[kind];
  const old = kind === 'classic', van = kind === 'van', estate = kind === 'estate';
  const ridge = height - (old ? .012 : van ? .015 : estate ? .038 : 0);
  const crown = old ? .103 : van ? .062 : estate ? .085 : .093;
  const { hinge, pivot, quarter } = shell;
  const start = (t: number) => mix(front, brow, t) - (old ? .041 : .023) * Math.sin(Math.PI * t);
  const stop = (t: number) => mix(back, rear, t) + (van ? .009 : .047) * Math.sin(Math.PI * t);
  function flank(d: number, z: number, t: number, lift = 0): Vec3 {
    const u = (z - start(t)) / (stop(t) - start(t)), base = mix(front, back, u);
    const y = shell.shoulder(base), q = 2 * u - 1;
    const roof = (w - (van ? .103 : old ? .132 : .161)) * (1 - .06 * q ** 4);
    const x = mix(shell.width(base, y), roof, t) + .03 * Math.sin(Math.PI * t) + .022 * (t - t ** 8);
    return [d * (x + lift), mix(y, ridge - crown - (van ? .016 : .047) * q * q, t + .078 * (t - t ** 8)), z];
  }
  function screen(d: number, q: number, t: number, lift = 0): Vec3 {
    const [x, y, z] = flank(1, d < 0 ? start(t) : stop(t), t);
    const arch = archTop(q), bow = .035 * t + .062 * Math.sin(Math.PI * t);
    return [q * x, y + mix(shell.crown, crown, t) * arch + .5 * lift, z + d * (bow * arch + lift)];
  }
  function roof(q: number, v: number, lift = 0): Vec3 {
    const [x, y, z] = flank(1, mix(brow, rear, v), 1);
    return [q * x, y + crown * archTop(q) + lift, z + .035 * (2 * v - 1) * archTop(q)];
  }
  const n = b.distant ? 4 : 18;
  b.sheet(enamel, n, n / 2, (u, v) => roof(2 * u - 1, v));
  if (!b.distant) b.sheet({ colour: old ? 0x8a8172 : 0x888888 }, n, n / 2, (u, v) => roof(2 * u - 1, v, -.02));

  const { rows, last, pane } = windowFrames(b, old);
  for (const d of sides) {
    if (van && d > 0) {
      for (const side of sides)
        pane(skins.rear, n / 2, (u, t, h) => screen(1, side * u, t, h), .045, .123, .068, .813, side < 0);
      b.trim(black, sample(6, t => screen(1, 0, t, .006)), .006);
    } else {
      const edge = old ? .053 : .035;
      pane(d < 0 ? skins.front : skins.rear, n, (u, t, h) => screen(d, d * (2 * u - 1), t, h), edge, edge);
    }
    if (!b.distant) {
      const wipers = d < 0 ? [-.39, .405] : old || van ? [] : [0];
      for (const q of wipers) {
        const blade = (u: number) => screen(d, q + .67 * (u - .5), .122 + .065 * u, .003);
        b.trim(black, sample(5, blade), .008);
        b.trim(old ? chrome : rubber, [screen(d, q - .27, .047, .009), blade(.58)], .007);
      }
    }
    const div = (t: number) => pillar + .042 * t;
    const m = b.distant ? 2 : 10;
    const lead = (t: number) => Math.max(hinge, start(t) + .033);
    const vent = b.distant ? 0 : van ? .74 : old ? .36 : .38;
    if (vent) pane(skins.side, 2, (u, t, h) => flank(d, mix(start(t * vent), hinge, u), t * vent, h),
      .153, .064, .12, .87, d > 0);
    b.sheet(enamel, 1, last, (u, v) => {
      const t = mix(vent, 1, v);
      return flank(d, mix(start(t), lead(t), u), t);
    });
    if (!b.distant && d < 0) b.bind(fitting.door, pivot);
    pane(skins.side, m, (u, t, h) => flank(d, mix(lead(t), div(t), u), t, h), .033, .039, .05, .932, d > 0);
    const x = width / 2 - (old ? .05 : .083), z = hinge + .097, y = shell.shoulder(z) + (van ? .29 : .097);
    if (!b.distant) {
      b.trim(old ? chrome : black, [flank(d, hinge + .018, van ? .25 : .049), [d * x, y, z]], old ? .012 : .026, 6);
      for (const edge of [lead, div]) {
        b.sheet(black, 1, last, (u, v) => {
          const t = rows[Math.round(v * last)];
          return flank(d, edge(t), t, -.032 * u);
        });
        b.trim(black, rows.map(t => flank(d, edge(t), t, .002)), .006);
      }
      b.sheet(rubber, m, 1, (u, v) => flank(d, mix(lead(1), div(1), u), 1, -.029 * v));
    }
    wingMirror(b, kind, d, [d * x, y, z]);
    b.bind();
    if (!van) {
      const split = (t: number) => quarter - .108 * t;
      pane(skins.rear, m, (u, t, h) => flank(d, mix(div(t), estate ? split(t) : stop(t), u), t, h),
        .041, estate ? .032 : .128, .054, .926, d > 0);
      if (estate) pane(skins.rear, m, (u, t, h) => flank(d, mix(split(t), stop(t), u), t, h),
        .048, .165, .055, .922, d > 0);
      if (!old) b.sheet(black, 1, 4, (u, t) => flank(d, div(t) + .032 * u, .04 + .91 * t, .004));
      if (kind === 'hatch' && !b.distant)
        b.trim(black, sample(8, t => flank(d, quarter - .226 * t, .92 * t, -.009)), .009);
    } else {
      b.sheet(enamel, n / 2, last, (u, v) => {
        const t = rows[Math.round(v * last)];
        return flank(d, mix(div(t), stop(t), u), t);
      });
      if (!b.distant) {
        b.sheet(rubber, 8, 5, (u, t) => flank(d, .055 + 1.468 * u, .091 + .796 * t, .009));
        b.sheet(enamel, 8, 5, (u, t) => flank(d, .064 + 1.451 * u, .1 + .777 * t, .014));
      }
      b.sheet(skins.trade, m, m, (u, t) => flank(d, mix(.186, 1.395, d < 0 ? u : 1 - u), .18 + .605 * t, .024));
      if (!b.distant) for (const z of [pillar + .06, 1.58]) b.trim(rubber, sample(6, t => flank(d, z, t, .006)), .005);
    }
    if (b.distant) continue;
    b.trim(old ? chrome : rubber, sample(24, u => flank(d, mix(brow, rear, u), 1, .003)), .007, 8);
    const visor = (u: number, v: number) => roof(d * (.235 + .527 * u), .022 + .148 * v / (rear - brow), -.034);
    b.sheet({ colour: old ? 0x756d5e : 0x686c70 }, 4, 2, visor);
    b.trim(skins.canvas, sample(4, u => visor(u, 0)), .007);
    if (estate) {
      for (const t of [.07, .92]) b.trim(rubber, [roof(.775 * d, t), roof(.775 * d, t, .059)], .028);
      b.trim(alloy, sample(9, t => roof(.775 * d, .048 + .9 * t, .058)), .016, 6);
    }
    doors(b, kind, d, pillar, shell);
  }
  if (!b.distant) interior(b, kind, automobileSeat(kind), models[kind], shell, roof(0, .027, -.017));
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

function doors(b: Press, kind: ShellKind, d: number, pillar: number, shell: Shell) {
  const old = kind === 'classic', van = kind === 'van';
  const { side, axle, hinge, threshold: base, end, shoulder, pivot, quarter } = shell;
  const a = -hinge;
  const seam = (z: number, y: number) => side(d, z, y, .005);
  function belt(from: number, to: number) {
    const radius = old ? .01 : .007;
    b.sheet(old ? chrome : steel, 20, 8, (u, v) => {
      const z = mix(from, to, u), angle = Math.PI * v;
      return side(d, z, shoulder(z) - .038 + radius * Math.cos(angle), .005 + radius * Math.sin(angle));
    }, undefined, true);
  }
  function handle(z: number) {
    const y = shoulder(z) - .125;
    b.oval(van ? rubber : { colour: 0x76787b, finish: 1 }, seam(z, y), [.008, .032, .08], 8);
    b.trim(van ? rubber : old ? chrome : enamel, sample(4, u =>
      side(d, z + .169 * (u - .5), y + .009, .006 + .025 * Math.sin(u * Math.PI))), .013, 6);
    if (b.high) b.oval(steel, side(d, z + .061, y + .009, .028), [.004, .008, .008], 6);
  }
  if (d < 0) b.bind(fitting.door, pivot);
  for (const z of [hinge, pillar]) {
    b.sheet(enamel, 1, 6, (u, v) =>
      side(d, z + (z === hinge ? 1 : -1) * .01 * u, mix(base, shoulder(z), v), -.074 * u));
  }
  for (const top of [false, true]) b.sheet(top ? rubber : enamel, 6, 1, (u, v) => {
    const z = mix(hinge, pillar, u);
    return side(d, z, top ? shoulder(z) : base + .009 * v, -.074 * v);
  });
  const card = (u: number, v: number, inset = 0) => {
    const z = mix(hinge + .009, pillar - .009, u);
    return side(d, z, mix(base + .009, shoulder(z), v), -.074 - inset);
  };
  b.sheet(old ? skins.canvas : rubber, 4, 6, (u, v) => card(u, v));
  b.sheet({ ...skins.upholstery, colour: old ? 0x975d3e : 0x47474a }, 4, 3,
    (u, v) => card(.067 + .866 * u, .24 + .521 * v, .007));
  b.trim(old ? chrome : black, [card(.25, .61), card(.34, .48, .048), card(.79, .42, .05), card(.87, .4)], .023, 6);
  b.trim(alloy, [card(.23, .721), card(.29, .722, .026), card(.376, .723, .016)], .012, 6);
  belt(hinge, pillar);
  handle(pillar - (old ? .133 : .155));
  if (van) b.sheet(rubber, 4, 2, (u, v) => side(d, mix(hinge, pillar, u), .369 + v * .094, .006));
  b.bind();
  belt(-end, hinge);
  belt(pillar, end);
  if (!old) handle(van ? pillar + .205 : quarter - .174);
  if (van) {
    b.sheet(rubber, 4, 2, (u, v) => side(d, mix(pillar, a, u), .369 + v * .094, .006));
    b.trim(black, sample(8, u => seam(.168 + 1.714 * u, .879)), .021);
  } else {
    b.trim(old ? chrome : rubber, sample(6, u => side(d, a * (2 * u - 1), base - .054, .006)), .014);
  }
  b.oval(amber, seam(hinge - .062, shoulder(hinge) - .133), [.008, .013, .043], 8);
  const fuel = axle + (kind === 'hatch' ? .208 : .056);
  if (!van && d > 0) b.trim(rubber, sample(16, t =>
    seam(fuel + .062 * Math.cos(tau * t), shoulder(fuel) - .126 + .062 * Math.sin(tau * t))), .0035);
}

function ends(b: Press, kind: ShellKind, { face, bumper, sill }: Shell) {
  const { nose, tail: stern, w } = models[kind];
  const old = kind === 'classic', van = kind === 'van', estate = kind === 'estate';
  const detail = b.distant ? 4 : b.high ? 12 : 8;
  for (const d of sides) {
    const front = d < 0, peak = front ? nose : stern;
    function panel(skin: Skin, x: number, span: number, y: number, h: number, lift: number, rake = 0) {
      const radius = skin === skins.plate || skin === skins.period ? 0 : .1 * Math.min(h, span);
      b.sheet(skin, span > .36 ? detail : 4, b.high && h > .13 ? 4 : 2, (u, v) => {
        const q = 2 * u - 1, t = 2 * v - 1, cut = radius * q ** 6 * t ** 4;
        return face(d, x + d * q * (span + .5 * rake * t - cut / w), y + t * (.5 * h - cut), lift);
      });
    }
    function disc(skin: Skin, x: number, y: number, radius: number, lift: number, dome = 0) {
      b.sheet(skin, b.distant ? 8 : radius > .035 ? 20 : 12, dome ? 4 : 1, (u, v) => {
        const a = tau * u;
        return face(d, x + radius * v * Math.cos(a) / w, y + radius * v * Math.sin(a), lift + dome * (1 - v * v));
      }, skin.tile ? lensUV : undefined);
    }
    const low = old ? .258 : sill + .013, height = old ? .092 : van ? .172 : .163;
    b.sheet(old ? chrome : van ? rubber : enamel, detail * 2, 4, (u, v) => {
      const q = 2 * u - 1;
      return face(d, q, low + height * v, bumper * Math.sin(Math.PI * v) ** .4 * (1 - q ** 8));
    });
    if (b.high && !old) b.sheet(rubber, detail * 2, 1, (u, v) => {
      const q = 1.89 * (u - .5);
      return face(d, q, low + .027 * v, (.022 + .041 * v) * (1 - q ** 8));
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
            const dome = .007 * scale * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2);
            return face(d, k * q, centre + h * t + rise * (u - .5), lift + dome);
          });
        }
        lens(old ? chrome : front ? black : skins.ruby, 0, 0, 1, .011);
        lens(front ? skins.housing : tail, .012, 0, .875, .019);
        if (!b.distant) {
          if (front) {
            const radius = .323 * h;
            for (const i of [0, 1]) {
              const x = from + (i ? .298 : .137);
              const y = centre - .019 + rise * (i ? .22 : 0);
              const r = radius * (i ? .81 : 1);
              disc(chrome, k * x, y, r, .031, .005);
              disc(lamp, k * x, y, .86 * r, .036, .011);
            }
            lens(skins.running, .032, .335, .09, .033);
            disc(amber, k * .881, centre + .018, .021, .032);
          } else {
            lens(skins.lens, .025, -.154, .156, .025);
            lens(amber, .022, .307, .111, .025);
          }
        } else if (front) lens(skins.running, .019, .02, .703, .034);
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

const tyreWidth = (kind: AutomobileKind) => kind === 'classic' || kind === 'beetle' ? .148 : .188;
const track = (kind: AutomobileKind) => 2 * (models[kind].w - .025) - tyreWidth(kind);

function wheels(b: Press, kind: AutomobileKind, axle: number) {
  const vintage = kind === 'beetle' || kind === 'microbus';
  const { w, r } = models[kind], old = kind === 'classic' || vintage, van = kind === 'van';
  const n = b.distant ? 12 : b.high ? 56 : 48;
  for (const d of sides) for (const z of [-axle, axle]) {
    const span = tyreWidth(kind);
    const hub: Vec3 = [d * track(kind) / 2, r, z];
    b.bind(fitting.wheel, hub);
    const at = (a: number, radius: number, inset: number): Vec3 =>
      [d * (w - .025 - inset), r + r * radius * Math.cos(a), z + r * radius * Math.sin(a)];
    function turn(skin: Skin, profile: [radius: number, inset: number][]) {
      const row = (v: number) => profile[Math.round(v * (profile.length - 1))];
      b.sheet(skin, n, profile.length - 1, (u, v) => {
        const [radius, inset] = row(v);
        return at(tau * u, radius, inset);
      }, skin === skins.tread ? (u, v) => [u, 1 - row(v)[1] / span] : undefined);
    }
    if (b.distant) {
      turn(rubber, [[1, .158], [1, .026], [.628, 0]]);
      turn(old ? skins.ivory : van ? steel : alloy, [[.64, 0], [0, .015]]);
      continue;
    }
    turn(skins.tread, [[.71, span], [.95, span - .008], [1, span - .035], [1, .033], [.988, .02], [.956, .012]]);
    if (vintage) {
      turn(skins.tyre, [[.956, .012], [.89, .002], [.855, -.001]]);
      turn(skins.whitewall, [[.855, -.001], [.806, -.003], [.754, -.002]]);
      turn(skins.tyre, [[.754, -.002], [.729, -.001], [.65, .007]]);
    } else turn(skins.tyre, [[.956, .012], [.89, .002], [.806, -.003], [.729, -.001], [.65, .007]]);
    turn(van ? steel : chrome, [[.66, .006], [.645, -.003], [.619, 0], [.589, .018]]);
    turn(black, [[.598, .017], [.562, .084], [0, .084]]);
    const count = old ? 8 : van || kind === 'estate' ? 10 : 5;
    if (old || van) {
      turn(old ? skins.ivory : alloy, [[.608, .013], [.558, .023], [.355, .011], [.221, 0]]);
    } else {
      // The disc turns with the spokes. The caliper turns with the
      // steering knuckle but stays put as the wheel rolls.
      turn(steel, [[.508, .079], [.505, .066], [.364, .066], [.345, .071], [.28, .071], [.269, .039], [0, .039]]);
      b.bind(fitting.caliper, hub);
      const side = z < 0 ? 1 : -1;
      const angle = (u: number) => side * (1.08 + .78 * u);
      b.sheet({ colour: 0x793329, finish: 7 }, 8, 5, (u, v) => {
        const bevel = Math.sin(Math.PI * u), t = Math.PI * v;
        return at(angle(u), .445 + (.069 + .029 * bevel) * Math.cos(t), .079 - (.024 + .01 * bevel) * Math.sin(t));
      });
      for (const u of [.27, .73]) b.oval(steel, at(angle(u), .426, .045), [.004, .009, .009], 6);
      b.bind(fitting.wheel, hub);
      turn(alloy, [[.606, .015], [.589, .009], [.574, .017], [.55, .038]]);
    }
    for (let i = 0; i < count; i++) {
      const a = tau * i / count;
      if (old || van) {
        b.sheet(black, 8, 2, (u, v) => at(a + .167 * Math.cos(u * tau) * v, .487 + .071 * Math.sin(u * tau) * v,
          .014 - .007 * v * v));
      } else if (kind === 'hatch') {
        // Paired swept ribs, with a turned edge over the brake disc.
        for (const fork of sides) b.sheet(alloy, b.high ? 5 : 3, b.high ? 4 : 2, (u, v) => {
          const spread = .146 - .065 * v;
          const bend = .151 + .161 * v * v;
          const inset = .029 * (2 * u - 1) ** 4 + .016 * (2 * v - 1) ** 2 - .006;
          return at(a + fork * (bend + spread * (2 * u - 1)) + .106 * v, .19 + .426 * v, inset);
        });
      } else {
        b.sheet(alloy, 4, 2, (u, v) => {
          const spread = .394 * (1 - .47 * v);
          const offset = (i % 2 ? -1 : 1) * (.181 - .086 * v);
          return at(a + (u - .5) * spread + offset, .171 + .451 * v, .002 + .012 * v + .024 * (2 * u - 1) ** 4);
        });
      }
    }
    if (old) turn(chrome, [[.347, .013], [.336, .001], [.28, -.015], [.153, -.022], [0, -.024]]);
    else {
      turn(van ? rubber : alloy, [[.235, .023], [.219, -.003], [0, -.006]]);
      turn(black, [[.09, -.007], [0, -.008]]);
      for (let i = 0; i < 5; i++) {
        for (const head of [false, true]) b.sheet(head ? steel : black, 6, 1, (u, v) => {
          const scale = (head ? .02 : .032) * v;
          return at(i * tau / 5 + 6 * scale * Math.cos(tau * u), .151 + scale * Math.sin(tau * u), head ? -.01 : -.007);
        });
      }
    }
  }
}

function bodywork(kind: AutomobileKind, high: boolean, distant: boolean) {
  const b = new Press(high, distant, kind);
  if (kind === 'beetle') beetle(b);
  else if (kind === 'microbus') microbus(b);
  else {
    const shell = pressing(b, kind);
    cabin(b, kind, shell);
    ends(b, kind, shell);
  }
  wheels(b, kind, automobileSize[kind].wheelbase / 2);
  return { geometry: b.geometry(), rearView: b.rearView };
}

const vehicleSerial = (seed: number) => Math.imul(Math.floor(seed * 65537), 0x9e3779b1) >>> 0;
function paintCar(color: THREE.Color, kind: AutomobileKind, serial: number) {
  const palette = colours[kind], paint = palette[(serial >>> 8) % palette.length];
  color.setHex(paint).multiplyScalar(.91 + .18 * (serial & 255) / 255);
  return paint;
}

export function distantShell(kind: AutomobileKind, tint?: THREE.Color) {
  const { geometry } = bodywork(kind, false, true);
  const { color, coach } = geometry.attributes;
  if (tint) for (let i = 0; i < color.count; i++) {
    if (coach.getX(i) === enamel.finish)
      color.setXYZ(i, tint.r * color.getX(i), tint.g * color.getY(i), tint.b * color.getZ(i));
  }
  geometry.deleteAttribute('coach');
  geometry.deleteAttribute('mount');
  return geometry;
}

// Visible across the shared apron before the street map is loaded. Bake
// only the distant shells and their footprints, not a second traffic fleet.
export function parkedVista(b: DressingBatch) {
  const shell = new THREE.MeshStandardMaterial({ name: 'Via / sosta', vertexColors: true, side: THREE.DoubleSide,
    metalness: .19, roughness: .37 });
  const shade = contactShade(), tint = new THREE.Color();
  for (const [id, { kind, x, z, yaw }] of parkingPlan().bays.entries()) {
    if (z > 420 || Math.abs(x) > 18) continue;
    paintCar(tint, kind, vehicleSerial(id));
    b.add(shell, distantShell(kind, tint).rotateY(-yaw), [x, 0, z]);
    const ground = new THREE.PlaneGeometry(track(kind) / footprint.track, automobileSize[kind].wheelbase / footprint.wheelbase);
    b.add(shade, ground.rotateX(-Math.PI / 2).rotateY(-yaw), [x, .008, z]);
  }
}

// Submit a fresh visible set each frame. Yaw follows motorino (+ towards +X); positive
// pitch raises the nose. Omit distance for parking, otherwise pass signed travel in metres.
export async function buildAutomobiles(s: Studio, art?: Pick<CommonSurfaces, 'crowd' | 'street'>, pause?: () => Promise<void>,
  street = art?.street) {
  const capacity = 64;
  const probe = streetReflection(s.high);
  const finish = carFinish(s.high, street?.image, probe), glass = glazing(finish.map!, probe);
  finish.addEventListener('dispose', probe.dispose);
  const batches: THREE.InstancedMesh[] = [];
  function instances(name: string, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], count: number) {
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
    const { geometry: g, rearView } = bodywork(kind, s.high, distant);
    const motor = new THREE.InstancedBufferAttribute(new Float32Array(4 * capacity), 4);
    const controls = new THREE.InstancedBufferAttribute(new Float32Array(4 * capacity), 4);
    g.setAttribute('motor', motor.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('controls', controls.setUsage(THREE.DynamicDrawUsage));
    const mesh = instances(kind + (distant ? ' / distanza' : ''), g, distant ? finish : [finish, glass], capacity);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    return { mesh, motor, controls, rearView, setDamage: damageInstances(g, capacity) };
  }
  async function fleet(kind: AutomobileKind) {
    await pause?.();
    const { width, height, length, wheelbase } = automobileSize[kind];
    return { seat: automobileSeat(kind), near: batch(kind, false), far: batch(kind, true),
      shadow: new THREE.Vector3(track(kind) / footprint.track, 1, wheelbase / footprint.wheelbase),
      radius: Math.hypot(width, height, length) / 2 + .12 };
  }
  const cars = {
    classic: await fleet('classic'), hatch: await fleet('hatch'), estate: await fleet('estate'), van: await fleet('van'),
    beetle: await fleet('beetle'), microbus: await fleet('microbus'),
  };
  const shade = contactShade();
  const shades = instances('sottoscocca', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, .008, 0),
    shade, capacity * 4);
  await pause?.();
  const drivers = createFigures(s.root, s.high, capacity, art?.crowd), seat = new THREE.Vector3();
  const frusta: THREE.Frustum[] = [], bounds = new THREE.Sphere(), eye = new THREE.Vector3();
  const matrix = new THREE.Matrix4(), angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const scale = new THREE.Vector3(), colour = new THREE.Color(), detail = (s.high ? 44 : 30) ** 2;
  let reach = 0, viewCount = 0;

  function addView(camera: THREE.Camera) {
    if (viewCount === frusta.length) frusta.push(new THREE.Frustum());
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(s.root.matrixWorld);
    frusta[viewCount++].setFromProjectionMatrix(matrix);
  }
  function begin(camera: THREE.Camera, range = 180, seconds = 0, rearViews?: readonly THREE.Camera[]) {
    probe.begin();
    for (const mesh of batches) mesh.count = 0;
    reach = range * range;
    camera.getWorldPosition(eye);
    s.root.worldToLocal(eye);
    drivers.begin(seconds, eye);
    // All views share the main eye's range and a single set of instances.
    viewCount = 0;
    addView(camera);
    if (rearViews) for (const view of rearViews) addView(view);
  }
  function place(kind: AutomobileKind, seed: number, x: number, y: number, z: number, yaw: number,
    pitch = 0, roll = 0, distance?: number, braking = false, state?: AutomobileState) {
    const group = cars[kind], { width, height, length } = automobileSize[kind];
    const open = THREE.MathUtils.clamp(state?.door ?? 0, 0, 1);
    const [sx, sy, sz] = state?.scale ?? [1, 1, 1];
    if (!(sx > 0 && sy > 0 && sz > 0) || !Number.isFinite(sx + sy + sz)) return;
    matrix.makeRotationFromEuler(angles.set(pitch, -yaw, roll)).setPosition(x, y, z);
    bounds.center.set(0, height * sy / 2, 0).applyMatrix4(matrix);
    bounds.radius = (group.radius + open * .59) * Math.max(sx, sy, sz);
    const d2 = eye.distanceToSquared(bounds.center);
    if (d2 > reach || group.near.mesh.count + group.far.mesh.count >= capacity) return;
    let view = 0;
    while (view < viewCount && !frusta[view].intersectsSphere(bounds)) view++;
    if (view === viewCount) return;
    // In the small mirrors only close cars need modeled cabins.
    const near = d2 < (view === 0 ? detail : 14 ** 2);
    const { mesh, motor, controls, setDamage } = near ? group.near : group.far;
    const i = mesh.count++;
    const steer = THREE.MathUtils.clamp(state?.steer ?? 0, -.7, .7);
    const driver = state?.driver ?? (distance === undefined ? 'none' : 'npc');
    const serial = vehicleSerial(seed);
    const spin = -(distance ?? 0) / models[kind].r + (serial & 31);
    motor.setXYZW(i, Math.cos(spin), Math.sin(spin), braking ? 2 : distance === undefined ? 0 : 1, serial >>> 16);
    controls.setXYZW(i, Math.cos(1.16 * open), Math.sin(1.16 * open), steer, Math.abs(state?.speed ?? 0));
    setDamage(i, state?.damage, state?.seconds, state?.speed);
    const paint = paintCar(colour, kind, serial);
    mesh.setColorAt(i, colour);
    if (!view && open === 0 && (art ? distance === undefined : s.high))
      probe.offer(seed, d2, eye, matrix, width * sx, height * sy, length * sz);
    matrix.scale(scale.set(sx, sy, sz));
    mesh.setMatrixAt(i, matrix);
    if (near && driver !== 'none') {
      const p = group.seat;
      seat.set(p.x, p.y - 1.24, p.z + .11).applyMatrix4(matrix);
      drivers.place({ id: state?.driverId ?? seed, x: seat.x, y: seat.y, z: seat.z, yaw, pitch, lean: roll,
        pose: 'drive', steer, player: driver === 'player', zombie: state?.zombie, firstPerson: state?.firstPerson });
    }
    if (shades.count < shades.instanceMatrix.count) shades.setMatrixAt(shades.count++, matrix.scale(group.shadow));
    return paint;
  }
  function flush() {
    drivers.end();
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
        mesh.geometry.attributes.motor.needsUpdate = true;
        mesh.geometry.attributes.controls.needsUpdate = true;
        mesh.geometry.attributes.zones.needsUpdate = true;
        mesh.geometry.attributes.condition.needsUpdate = true;
      }
    }
  }
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    drivers.dispose();
    for (const mesh of batches) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    finish.map!.dispose();
    finish.dispose();
    glass.dispose();
    shade.map!.dispose();
    shade.dispose();
  }
  return { begin, place, finish: flush, probe, dispose, atlas: finish.map!, rearView: (kind: AutomobileKind) => cars[kind].near.rearView };
}

/** Use the optional photographed elevations without taking on the city map or crowd pack. */
export function buildOutdoorAutomobiles(studio: Studio, pause?: () => Promise<void>, assets?: Pick<CommonSurfaces, 'street'>) {
  return buildAutomobiles(studio, undefined, pause, assets?.street);
}
