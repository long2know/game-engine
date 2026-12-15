import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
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
    ['GALLERIA DELLE CARTE GEOGRAFICHE', 'CAPPELLA SISTINA · SCALA', 'GALLERIA DEGLI ARAZZI', 'MVSEA VATICANA']
      .forEach((name, i) => legend(titleRect(i), name));
    ['CLIO', 'SOFIA', 'TALIA', 'SOLONE', 'PLINIO', 'ERATO', 'OMERO', 'SIBILLA']
      .forEach((name, i) => legend(statueRect(i), name));
  });
}

export async function vaultPaint(high: boolean) {
  const art = await reproduction(volta, 'Volta · storie edificanti e miracolose', high);
  art.material.emissive.setRGB(.37, .31, .225);
  art.material.roughness = .61;
  art.material.map!.userData.caption = 'Gallery of Maps / Vault · Muziano and Nebbia workshop, 1581–83';
  return art;
}

export const spring = 5.2;

// The 51 histories alternate in threes and ones. Register the centre frames
// against the individual unrolled photographs (Garrisi, gallery/CREDITS.txt).
type Frame = [cx: number, cy: number, halfWidth: number, halfHeight: number];
const triptychs: Frame[] = [
  [361, 187, 111, 85], [365, 184, 113, 85], [358, 197, 114, 80], [361, 177, 111, 82],
  [368, 205, 115, 84], [351, 186, 111, 84], [363, 187, 111, 86], [366, 188, 113, 83],
  [362, 176, 114, 77], [354, 191, 114, 79], [362, 175, 114, 74], [361, 193, 118, 80],
  [366, 171, 115, 73],
];
const broad = [3, 7, 17, 21];

function fieldLength(i: number) {
  if (broad.includes(i)) return 8.225;
  if (i % 2) return 2.45;
  return i === 0 || i === 24 ? 4.6 : 5.3;
}

function stucco(field: number, z: number, length: number) {
  const positions: number[] = [], texels: number[] = [], faces: number[] = [];
  // Lay each moulding out on the same 720 × 368 tile as the fresco. Return
  // its edges just behind the plaster; the recessed pictures remain intact.
  function patch(columns: number, rows: number, point: (i: number, j: number) => Vec3) {
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const [x, y, projection] = point(i, j);
      const u = (x - 4) / 712, v = (y - 4) / 360;
      const a = Math.PI * (u - .5), r = 2.985 - projection;
      const k = positions.length / 3;
      positions.push(49 + r * Math.sin(a), spring + r * Math.cos(a), z - length * v);
      texels.push(u, 1 - v);
      if (i && j) faces.push(k - columns - 2, k - 1, k - columns - 1, k - 1, k, k - columns - 1);
    }
  }
  patch(48, 1, (i, j) => [4 + 712 * i / 48, 4 + 360 * j, 0]);

  // Mitred outer ovolo, step and inner bevel. Subdivide across the barrel,
  // but the two sides running parallel to its axis need only one span.
  function frame([x, y, w, h]: Frame, [dx, dy]: Vec2, height: number, rake = 0) {
    const n = Math.ceil(w / 12), perimeter = 2 * (n + 1);
    const profile = [[0, -.09], [.2, .67], [.32, 1], [.53, .58], [.84, .47], [1, -.09]];
    patch(perimeter, profile.length - 1, (i, j) => {
      const [inset, lift] = profile[j], side = i % perimeter <= n ? -1 : 1;
      const t = side * (1 - 2 * (i % (n + 1)) / n);
      return [x + t * (w - inset * dx), y + side * (h - inset * dy) + t * rake, lift * height];
    });
  }

  function pediment([x, y]: Vec2, dx: number, dy: number) {
    const width = 10 / Math.hypot(dx, dy);
    patch(3, 4, (i, j) => {
      const t = [0, .09, .91, 1][i], offset = width * (j / 2 - 1);
      const h = i === 0 || i === 3 ? -.01 : [-.01, .105, .172, .118, -.01][j];
      return [x + dx * t - dy * offset, y + dy * t + dx * offset, h];
    });
  }

  if (field % 2 === 0) {
    const center = triptychs[field / 2], [x, y, , h] = center;
    frame(center, [21, 18], .126);
    for (const s of [-1, 1]) {
      frame([x + s * 241, y + 3, 71, h + 4], [19, 14], .105, s * 5);
      for (const end of [-1, 1])
        pediment([x + s * 171, y + end * (h + 23)], -s * 39, -end * 62);
      // Fluted conch between the two halves of each broken pediment.
      patch(16, 4, (i, j) => {
        const a = s * (8 - i) * .152, t = [.01, .29, .69, .91, 1][j];
        const flute = i % 2 ? .022 : -.012;
        const lift = i === 0 || i === 16 ? -.01 : [-.01, .079, .128 + flute, .087 + flute, -.01][j];
        return [x + s * (116 + 38 * t * Math.cos(a)), y + 25 * t * Math.sin(a), lift];
      });
    }
  } else if (broad.includes(field)) {
    frame([360, 184, 84, 65], [29, 27], .137);
    for (const s of [-1, 1]) {
      frame([360 + 155 * s, 184, 54, 30], [14, 13], .088);
      frame([360, 184 + 116 * s, 34, 44], [14, 12], .088);
      for (const end of [-1, 1])
        frame([360 + 161 * s, 184 + 128 * end, 49, 40], [18, 17], .096);
    }
  } else {
    frame([360, 184, 82, 154], [26, 58], .13);
    for (const s of [-1, 1]) {
      frame([360 + 240 * s, 191, 93, 89], [22, 24], .104, s * 10);
      for (const end of [-1, 1]) pediment([360 + s * 143, 191 + end * 109], -s * 16, -end * 65);
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  surface.setAttribute('uv', new THREE.Float32BufferAttribute(texels, 2));
  surface.setIndex(faces);
  surface.computeVertexNormals();
  return surface;
}

export function vault(b: DressingBatch, art: Sheet, gilt: THREE.Material, start: number) {
  let z = start;
  for (let i = 0; i < 25; i++) {
    const length = fieldLength(i);
    b.add(art.material, art.cut(stucco(i, z, length), [i % 5 * 720 + 4, Math.floor(i / 5) * 368 + 4, 712, 360]));
    z -= length;
    if (i === 24) break;
    const trim = new THREE.TorusGeometry(2.978, .021, 4, 32, Math.PI);
    b.add(gilt, trim, [49, spring, z]);
  }
}
