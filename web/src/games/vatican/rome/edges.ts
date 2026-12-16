import * as THREE from 'three';
import type { PlacedObject, Vec2 } from '../../../scene';
import { brush } from '../art';
import { seed } from '../museums-paint';
import { level } from '../route';
import { sidewalkHeight } from './curbs';
import { grade } from './grade';
import type { Town } from './plan';
import { streetSurface } from './roadbed';
import { streetSeed } from './sites';
import type { WeedAnchor } from './weeds';

export function inside(ring: Vec2[], x: number, z: number) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [u, v] = ring[j];
    if ((z > b) !== (z > v) && x < a + (z - b) * (u - a) / (v - b)) within = !within;
  }
  return within;
}

interface Edge {
  x: number; z: number; c: number; s: number;
  w: number; d: number; top: number; bottom: number; curb: boolean; street: boolean;
}

const key = (x: number, z: number) => Math.floor(x / 12) + Math.floor(z / 12) * 2048;
// The bike keeps its original ground callback while the bridges stream in.
// Replace the small pavement index for that town without retaining its old walls.
const sidewalks = new WeakMap<Town, Map<number, Edge[]>>();

export function streetGround(town: Town, x: number, z: number) {
  return sidewalkHeight(grade(town.terrain, x, z), x, z, sidewalks.get(town)?.get(key(x, z)));
}

// A moving 32 m contact mask resolves the last few centimetres at the wall,
// which the city-wide land-use map cannot represent. Align updates to texels.
export function contactMask(high: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = high ? 768 : 384;
  const g = brush(canvas);
  const map = new THREE.CanvasTexture(canvas), origin = new THREE.Vector2(Infinity, Infinity);
  map.flipY = false;
  const scale = canvas.width / 32;
  function paint(x: number, z: number, group: Set<Edge>) {
    const u = Math.round(x / 4) * 4 - 16, v = Math.round(z / 4) * 4 - 16;
    if (origin.x === u && origin.y === v) return;
    origin.set(u, v);
    g.setTransform(scale, 0, 0, scale, -u * scale, -v * scale);
    g.fillStyle = 'black'; g.fillRect(u, v, 32, 32);
    g.beginPath();
    for (const e of group) {
      if (!e.street) continue;
      g.save();
      g.translate(e.x, e.z);
      g.rotate(-Math.atan2(e.s, e.c));
      g.rect(-e.w, -e.d, e.w * 2, e.d * 2);
      g.restore();
    }
    for (const [width, color] of [[1.53, '#1e0000'], [.74, '#410000'], [.37, '#780000'], [.19, '#db0000']] as const) {
      g.strokeStyle = color; g.lineWidth = width; g.stroke();
    }
    map.needsUpdate = true;
  }
  return { map, origin, paint };
}

// Debris lives in street coordinates. Index the same oriented walls, kerbs,
// bollards, parapets and furniture used by the managed walker.
export async function streetEdges(town: Town, boxes: PlacedObject[], pause?: () => Promise<void>) {
  const grid = new Map<number, Edge[]>(), paving = new Map<number, Edge[]>(), anchors: WeedAnchor[] = [];
  const border = town.border.flat(), water = town.banks[0].concat(town.banks[1].slice().reverse());
  function index(grid: Map<number, Edge[]>, k: number, edge: Edge) {
    const group = grid.get(k);
    if (group) group.push(edge);
    else grid.set(k, [edge]);
  }
  function anchor(x: number, z: number, nx: number, nz: number) {
    if (streetSurface(x, z) && inside(border, x, z)) anchors.push({ x, z, nx, nz, seed: streetSeed(x, z) });
  }
  for (const [serial, { id, at: [x, y, z], yaw = 0, size, solid, curb = false }] of boxes.entries()) {
    if (pause && serial % 512 === 0) await pause();
    if (!solid || z < 280) continue;
    const c = Math.cos(yaw), s = Math.sin(yaw), w = size[0] / 2, d = size[2] / 2;
    const dx = Math.abs(w * c) + Math.abs(d * s) + .45, dz = Math.abs(w * s) + Math.abs(d * c) + .45;
    const wall = id.startsWith('Rione '), shop = id.startsWith('Conciliazione '), island = id.startsWith('Via / marciapiede ');
    const edge = { x, z, c, s, w, d, curb, top: y + size[1] / 2 - level.street, bottom: y - size[1] / 2 - level.street,
      street: wall || shop || curb || id.startsWith('Via / lamp') || id.startsWith('Piazza Pio XII') };
    for (let j = Math.floor((z - dz) / 12); j <= Math.floor((z + dz) / 12); j++)
      for (let i = Math.floor((x - dx) / 12); i <= Math.floor((x + dx) / 12); i++) {
        const k = i + j * 2048;
        index(grid, k, edge);
        if (curb) index(paving, k, edge);
      }
    if (wall || shop) {
      const random = seed(streetSeed(x, z));
      const front = shop ? d + .17 : .129;
      for (let u = -w + .34 + random() * 2; u < w - .23; u += 1.4 + random() * (shop ? 3 : 6.5))
        anchor(x + c * u + s * front, z - s * u + c * front, s, c);
    } else if (island) {
      const random = seed(streetSeed(x, z));
      for (const side of [-1, 1]) for (let v = -d + .4 + random() * 3; v < d; v += 3 + random() * 7)
        anchor(x + s * v + side * w * c, z + c * v - side * w * s, side * c, -side * s);
    }
  }
  sidewalks.set(town, paving);
  function overlaps(e: Edge, x: number, z: number, pad: number) {
    const u = x - e.x, v = z - e.z;
    return Math.abs(u * e.c - v * e.s) < e.w + pad && Math.abs(u * e.s + v * e.c) < e.d + pad;
  }
  const ground = (x: number, z: number) => streetGround(town, x, z);
  function blocked(x: number, z: number, y: number, pad = .107, height = .071) {
    const list = grid.get(key(x, z));
    if (list) for (const e of list)
      if (!e.curb && e.top > y + .012 && e.bottom < y + height && overlaps(e, x, z, pad)) return true;
    return false;
  }
  const open = (x: number, z: number) => streetSurface(x, z) && inside(border, x, z) && !inside(water, x, z)
    && !blocked(x, z, ground(x, z));
  function shade(x: number, z: number, mask: ReturnType<typeof contactMask>) {
    if (Math.abs(x - mask.origin.x - 16) <= 2 && Math.abs(z - mask.origin.y - 16) <= 2) return;
    const nearby = new Set<Edge>();
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const list = grid.get(key(x + i * 12, z + j * 12));
      if (list) for (const e of list) nearby.add(e);
    }
    mask.paint(x, z, nearby);
  }
  return { anchors, ground, blocked, open, shade };
}

export type StreetEdges = Awaited<ReturnType<typeof streetEdges>>;
