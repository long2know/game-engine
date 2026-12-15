import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import volta from './gallery/volta.webp';
import { type Rect, type Sheet, reproduction, sheet } from './museums-paint';

export const titleRect = (i: number): Rect => [i % 2 * 520, Math.floor(i / 2) * 64, 520, 64];
export const statueRect = (i: number): Rect => [1040 + i % 4 * 124, Math.floor(i / 4) * 64, 124, 64];

export function legends(high: boolean) {
  return sheet('Musei · inscriptions', 1536, 128, high, g => {
    function legend([x, y, w, h]: Rect, text: string) {
      g.fillStyle = '#452a21';
      g.fillRect(x, y, w, h);
      g.strokeStyle = '#dcac55';
      g.lineWidth = 2;
      g.strokeRect(x + 5, y + 5, w - 10, h - 10);
      g.font = `bold ${w > 200 ? 34 : 23}px Georgia, serif`;
      g.fillStyle = '#ffe7ac';
      g.fillText(text, x + w / 2, y + h / 2 + 1, w - 28);
    }
    ['GALLERIA DELLE CARTE GEOGRAFICHE', 'CAPPELLA SISTINA', 'BASILICA DI SAN PIETRO', 'MVSEA VATICANA']
      .forEach((name, i) => legend(titleRect(i), name));
    ['CLIO', 'SOFIA', 'TALIA', 'SOLONE', 'PLINIO', 'ERATO', 'OMERO', 'SIBILLA']
      .forEach((name, i) => legend(statueRect(i), name));
  });
}

export async function vaultPaint(high: boolean) {
  const art = await reproduction(volta, 'Volta · storie edificanti e miracolose', high);
  art.material.emissive.setRGB(.56, .46, .32);
  art.material.map!.userData.caption = 'Gallery of Maps / Vault · Muziano and Nebbia workshop, 1581–83';
  return art;
}

// Garrisi's sequence: 13 triptychs, alternating with 12 single histories.
// Four of the latter have an extended register of saints and virtues.
const broad = [3, 7, 17, 21];
export const spring = 5.2;

function section(i: number) {
  if (broad.includes(i)) return { length: 8.225, left: .415, top: .37 };
  if (i % 2) return { length: 2.45, left: .405, top: .082 };
  return { length: i === 0 || i === 24 ? 4.6 : 5.3, left: .365, top: .278 };
}

function stops(count: number, edge: number, bevel: number) {
  const values = Array.from({ length: count + 1 }, (_, i) => i / count);
  for (const p of [edge - bevel, edge, edge + bevel]) values.push(p, 1 - p);
  return values.sort((a, b) => a - b);
}

export function vault(b: DressingBatch, art: Sheet, gilt: THREE.Material, start: number) {
  // The photographs were unrolled to arc length offline. Set the gilded
  // picture moulds proud of that surface instead of layering flat pictures.
  let z = start;
  for (let i = 0; i < 25; i++) {
    const { length, left, top } = section(i);
    const across = stops(40, left, .008), along = stops(1, top, .068 / length);
    const surface = new THREE.PlaneGeometry(1, 1, across.length - 1, along.length - 1);
    const p = surface.getAttribute('position'), uv = surface.getAttribute('uv');
    for (let j = 0; j < p.count; j++) {
      const u = across[j % across.length], v = along[Math.floor(j / across.length)];
      const a = (u - .5) * Math.PI;
      const edge = Math.max((left - Math.min(u, 1 - u)) * 9.42, (top - Math.min(v, 1 - v)) * length);
      const r = 2.985 - .071 * Math.max(0, 1 - Math.abs(edge) / .066);
      p.setXYZ(j, 49 + r * Math.sin(a), spring + r * Math.cos(a), z - length * v);
      uv.setXY(j, u, 1 - v);
    }
    surface.computeVertexNormals();
    b.add(art.material, art.cut(surface, [i % 5 * 720 + 4, Math.floor(i / 5) * 368 + 4, 712, 360]));
    z -= length;
    if (i === 24) break;
    const trim = new THREE.TorusGeometry(2.973, .028, 5, 40, Math.PI);
    b.add(gilt, trim, [49, spring, z]);
  }
}
