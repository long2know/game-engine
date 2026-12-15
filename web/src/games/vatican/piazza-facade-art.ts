import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import sculpture from './piazza-facade-7331418.webp';
import balcony from './piazza-facade-171893445.webp';
import { brush } from './art';
import { plaque, stem, type Yard } from './piazza-stone';

// Isolated details, cropped, masked, rectified and colour-adjusted:
// Jolly Janner, Façade of St. Peter’s Basilica 2 (2009), public domain
// https://commons.wikimedia.org/?curid=7331418
// Quentin Lowagie / Klow, Balcony of Saint Peter's Basilica (2014), CC BY 4.0
// https://commons.wikimedia.org/?curid=171893445 — https://creativecommons.org/licenses/by/4.0/
const fragments = {
  south: [4, 4, 300, 220], north: [324, 4, 300, 220],
  arms: [4, 232, 124, 128], garland: [144, 232, 88, 43],
  shell: [248, 232, 64, 65], corbel: [328, 232, 42, 66], swags: [386, 232, 91, 52],
};
const details = {
  keys: [6, 6, 665, 361], capital: [688, 6, 328, 270],
  red: [693, 295, 66, 454], green: [773, 295, 79, 103],
  cherub: [6, 388, 326, 101], key: [90, 510, 63, 90],
  shaft: [870, 295, 144, 456], eggs: [180, 511, 281, 68],
};

async function reliefMap(url: string, high: boolean) {
  const map = await new THREE.TextureLoader().loadAsync(url).catch(cause => {
    throw new Error(`Could not load the façade stonework: ${url.split('/').pop()}.`, { cause });
  });
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 2;
  // Keep the depth in geometry: derivatives over alpha-tested edges can
  // turn a bump-mapped cutout black on native Chrome.
  return new THREE.MeshStandardMaterial({
    name: 'Maderno / sculpted reliefs', map, roughness: .82, alphaTest: .42,
  });
}

function reliefs({ b }: Yard, stone: THREE.MeshStandardMaterial, loggia: THREE.MeshStandardMaterial) {
  const tiles = { ...fragments, ...details };
  return (name: keyof typeof tiles, at: Vec3, [w, h]: Vec2, depth = 0) => {
    const material = name in details ? loggia : stone;
    const [x, y, width, height] = tiles[name];
    const map = material.map!.image as HTMLImageElement;
    const surface = depth ? new THREE.PlaneGeometry(w, h, 10, 6) : new THREE.PlaneGeometry(w, h);
    const uv = surface.getAttribute('uv'), p = surface.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      const roll = Math.sin(u * Math.PI) * (name === 'capital' ? .79 + .21 * v : Math.sin(v * Math.PI));
      p.setZ(i, depth * roll);
      uv.setXY(i, (x + .5 + u * (width - 1)) / map.width, 1 - (y + .5 + (1 - v) * (height - 1)) / map.height);
    }
    if (depth) surface.computeVertexNormals();
    b.add(material, surface, at);
  };
}

// Use the alpha silhouette of each figure to shape its own horizontal cross
// sections, so the statues have volume when seen along the façade.
export function silhouette(texture: THREE.Texture) {
  const canvas = document.createElement('canvas');
  canvas.width = 84;
  canvas.height = 144;
  const c = brush(canvas);
  const map = texture.image;
  if (!(map instanceof HTMLImageElement)) throw new Error('Expected a loaded sculpture plate.');
  return (left: number, top: number, width: number, height: number) => {
    c.clearRect(0, 0, 84, 144);
    c.drawImage(map, left, top, 84, 144, 0, 0, 84, 144);
    const alpha = c.getImageData(0, 0, 84, 144).data;
    const body = new THREE.CylinderGeometry(1, 1, 1, 12, 24, true);
    const p = body.getAttribute('position'), uv = body.getAttribute('uv');
    for (let row = 0; row <= 24; row++) {
      const v = 2 + Math.round(row * 139 / 24);
      let l = 0, r = 83;
      while (l < 82 && alpha[4 * (v * 84 + l) + 3] < 112) l++;
      while (r > l && alpha[4 * (v * 84 + r) + 3] < 112) r--;
      for (let j = 0; j <= 12; j++) {
        const k = row * 13 + j, a = (j / 6 - 1) * Math.PI;
        const u = (l + r) * .5 + .49 * Math.sin(a) * (r - l);
        const radius = Math.min(.11 * height, (r - l) * width / 183);
        p.setXYZ(k, width * (u / 83 - .5), (1 - row / 24) * height, radius * Math.cos(a));
        uv.setXY(k, (left + .5 + u) / map.width, 1 - (top + .5 + v) / map.height);
      }
    }
    body.computeVertexNormals();
    return body;
  };
}

function statues({ b, m }: Yard, stone: THREE.MeshStandardMaterial) {
  const carve = silhouette(stone.map!);
  return (i: number, [x, y, z]: Vec3) => {
    const left = 6 + i % 7 * 96, top = i < 7 ? 376 : 532;
    const height = i === 6 ? 3.204 : 3.017;
    const width = [1.29, 1.71, 1.516, 1.49, 1.164, 1.632, 1.773, 1.479, 1.537, 1.639, 1.427, 1.526, 1.286][i];
    b.add(stone, carve(left, top, width, height), [x, y, z]);
    if (i === 6) {
      b.box(m.iron, [x + .525, y + 1.812, z + .273], [.101, 3.695, .111]);
      b.box(m.iron, [x + .525, y + 2.968, z + .273], [1.18, .101, .115]);
    } else if (i === 7) {
      stem(b, m.iron, [x - 1.07, y, z], [x + .46, y + 2.927, z], .068);
    } else if (i === 5 || i === 3) {
      stem(b, m.iron, [x - .238, y + .122, z + .217], [x + 1.047, y + 3.36, z + .187], .031);
    }
  };
}

export function shaft(w: Front, x: number, z: number) {
  const geometry = new THREE.LatheGeometry([[.731, 1.11], [.746, 4.1], [.692, 9.83], [.625, 13.42]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const uv = geometry.getAttribute('uv'), map = w.loggia.map!.image as HTMLImageElement;
  const [left, top, width, height] = details.shaft;
  for (let i = 0; i < uv.count; i++) {
    const u = .5 + .48 * Math.sin(uv.getX(i) * Math.PI * 4);
    uv.setXY(i, (left + u * width) / map.width, 1 - (top + height * (.988 - .976 * uv.getY(i))) / map.height);
  }
  w.b.add(w.loggia, geometry, [x, 0, z]);
}

function fenestration(round: boolean) {
  return plaque('Loggia / curtains behind leaded panes', 288, 576, c => {
    const start = round ? 144 : 0;
    if (round) {
      c.beginPath();
      c.arc(144, 144, 144, Math.PI, 2 * Math.PI);
      c.lineTo(288, 576);
      c.lineTo(0, 576);
      c.clip();
    }
    const glass = c.createLinearGradient(0, 0, 0, 576);
    glass.addColorStop(0, '#303338');
    glass.addColorStop(.21, '#797e89');
    glass.addColorStop(.64, '#a9afbc');
    glass.addColorStop(1, '#707780');
    c.fillStyle = glass;
    c.fillRect(0, 0, 288, 576);
    for (let x = 0; x < 288; x++) {
      const fold = .5 + .32 * Math.sin(.239 * x) + .18 * Math.sin(.605 * x);
      c.fillStyle = `rgba(226,222,221,${.32 * fold})`;
      c.fillRect(x, start * .36, 1, 576);
    }
    c.beginPath();
    if (round) {
      for (const r of [46, 102, 141]) {
        c.moveTo(144 - r, 144);
        c.arc(144, 144, r, Math.PI, Math.PI * 2);
      }
      for (let i = 1; i < 6; i++) {
        const a = Math.PI * i / 6;
        c.moveTo(144 + 46 * Math.cos(a), 144 - 46 * Math.sin(a));
        c.lineTo(144 + 144 * Math.cos(a), 144 - 144 * Math.sin(a));
      }
    }
    for (let j = 0; j <= 6; j++) {
      c.moveTo(j * 48, start);
      c.lineTo(j * 48, 576);
      const y = start + j * (576 - start) / 6;
      c.moveTo(0, y);
      c.lineTo(288, y);
    }
    c.strokeStyle = '#343237';
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = '#c3c6ca';
    c.lineWidth = 4;
    c.stroke();
  });
}

function ironwork() {
  return plaque('Portico / pierced iron transom', 512, 112, c => {
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const x = 52 + i * 102;
      c.rect(x - 49, 5, 98, 102);
      for (const r of [46, 39, 7]) {
        c.moveTo(x + r, 56);
        c.arc(x, 56, r, 0, 2 * Math.PI);
      }
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4;
        const u = x + 24 * Math.sin(a), v = 56 + 24 * Math.cos(a);
        c.moveTo(u + 7 * Math.cos(a), v - 7 * Math.sin(a));
        c.ellipse(u, v, 7, 16, -a, 0, 2 * Math.PI);
      }
    }
    c.strokeStyle = '#272725';
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#797367';
    c.lineWidth = 2;
    c.stroke();
  });
}

export function dial(italian: boolean) {
  return plaque(italian ? 'Valadier / italiano' : 'Valadier / oltremontano', 320, 320, c => {
    c.translate(160, 160);
    function disc(r: number, fill: string) {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fill();
    }
    disc(160, '#9b5347');
    disc(154, '#fff8ed');
    disc(90, '#9b5347');
    disc(85, '#343d5b');
    for (let i = 0; i < 24; i++) {
      c.fillStyle = '#fff1bb';
      c.fillRect(-3, -80, 6, 7);
      c.fillStyle = '#c4853c';
      c.fillRect(-4, -64, 8, 51);
      c.rotate(Math.PI / 12);
    }
    disc(40, '#e3b458');
    c.font = '56px "Times New Roman", serif';
    c.textAlign = 'center';
    c.fillStyle = italian ? '#293454' : '#28252a';
    for (const hour of ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']) {
      c.fillText(hour, 0, -101, 54);
      c.rotate(Math.PI / 6);
    }
    c.strokeStyle = '#323237';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(-103, italian ? 48 : -80);
    c.lineTo(0, 0);
    c.lineTo(italian ? 122 : 68, italian ? -56 : -55);
    c.stroke();
    disc(13, '#b68440');
  });
}

export async function frontYard(w: Yard) {
  const { s } = w;
  const [stone, loggia] = await Promise.all([reliefMap(sculpture, s.high), reliefMap(balcony, s.high)]);
  const m = {
    ...w.m, sand: s.finish('stone', '#d9c2a8'), limestone: s.finish('stone', '#dfcfbc'),
    pale: s.finish('stone', '#e9dfce'), white: s.finish('stone', '#f1e9dc'),
    recess: s.finish('plaster', '#211f20'), grey: s.finish('granite', '#a5a19c'),
    verde: s.finish('granite', '#9fa89f'), rose: s.finish('granite', '#b6755d'),
    sash: fenestration(false), arched: fenestration(true), grille: ironwork(),
  };
  m.grille.side = THREE.DoubleSide;
  return { ...w, m, loggia, sculpture: reliefs(w, stone, loggia), statue: statues(w, stone) };
}

export type Front = Awaited<ReturnType<typeof frontYard>>;
