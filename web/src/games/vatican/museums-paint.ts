import * as THREE from 'three';
import type { Vec2 } from '../../scene';
import { brush } from './art';

export type Brush = CanvasRenderingContext2D;
export type Rect = [x: number, y: number, width: number, height: number];

export function seed(state: number) {
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function oval(g: Brush, x: number, y: number, rx: number, ry: number, fill: string, angle = 0) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  g.fill();
}

export function line(g: Brush, points: Vec2[], color: string, width = 1, fill?: string) {
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  if (fill) {
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

export function wash(g: Brush, x: number, y: number, w: number, h: number, colors: string[]) {
  const grad = g.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => grad.addColorStop(i / (colors.length - 1), color));
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
}

function tooth(g: Brush, w: number, h: number) {
  const random = seed(524);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const c = brush(tile);
  const im = c.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) {
    const light = random() > .5;
    im.data[i] = light ? 255 : 46;
    im.data[i + 1] = light ? 240 : 29;
    im.data[i + 2] = light ? 199 : 25;
    im.data[i + 3] = 35 * random() ** 2;
  }
  c.putImageData(im, 0, 0);
  for (let i = 0; i < 1500; i++)
    oval(c, 256 * random(), 256 * random(), 1 + 11 * random(), .4 + 2 * random(),
      i % 2 ? '#ffefbb14' : '#331b1910', random() - .5);
  g.fillStyle = g.createPattern(tile, 'repeat')!;
  g.fillRect(0, 0, w, h);
}

function mount(name: string, width: number, height: number, high: boolean, map: THREE.Texture) {
  map.name = name;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 4;
  const material = new THREE.MeshStandardMaterial({
    name, map, emissiveMap: map, emissive: new THREE.Color(.24, .22, .19), roughness: .82,
  });
  function cut(geometry: THREE.BufferGeometry, [x, y, w, h]: Rect) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x + 1 + (w - 2) * uv.getX(i)) / width, 1 - (y + 1 + (h - 2) * (1 - uv.getY(i))) / height);
    }
    return geometry;
  }
  return { material, cut };
}

// All the panels on a sheet share one texture and draw. Keep the atlas coordinates
// in source pixels even when uploading a half-resolution copy on Low.
export async function reproduction(url: string, name: string, high: boolean) {
  const image = await new THREE.ImageLoader().loadAsync(url).catch(cause => {
    throw new Error(`Could not load ${name}.`, { cause });
  });
  const { width, height } = image;
  if (high) {
    const map = new THREE.Texture(image);
    map.needsUpdate = true;
    return mount(name, width, height, high, map);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width / 2;
  canvas.height = height / 2;
  brush(canvas).drawImage(image, 0, 0, canvas.width, canvas.height);
  return mount(name, width, height, high, new THREE.CanvasTexture(canvas));
}

export function sheet(name: string, width: number, height: number, high: boolean, draw: (g: Brush) => void) {
  const canvas = document.createElement('canvas');
  const scale = high ? 1 : .75;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const g = brush(canvas);
  g.scale(scale, scale);
  g.lineCap = g.lineJoin = 'round';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  draw(g);
  tooth(g, width, height);
  return mount(name, width, height, high, new THREE.CanvasTexture(canvas));
}

export type Sheet = ReturnType<typeof sheet>;
