import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { brush } from './art';

export const centre = 49, north = -136.65, bay = 6.7, south = north + 6 * bay;
export const half = 6.44, spring = 13.81, apex = 20.7;

export type Brush = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;

export function sheet(width: number, height: number, high: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = high ? width : Math.round(width * .6);
  canvas.height = high ? height : Math.round(height * .6);
  const g = brush(canvas);
  g.scale(canvas.width / width, canvas.height / height);
  g.lineJoin = g.lineCap = 'round';
  return g;
}

export function wash(g: Brush, x: number, y: number, u: number, v: number, ...inks: string[]) {
  const ramp = g.createLinearGradient(x, y, u, v);
  inks.forEach((ink, i) => ramp.addColorStop(i / (inks.length - 1), ink));
  return ramp;
}

export function fill(g: Brush, d: string, ink: Ink) {
  g.fillStyle = ink;
  g.fill(new Path2D(d));
}

export function line(g: Brush, d: string, ink: Ink, weight: number) {
  g.strokeStyle = ink;
  g.lineWidth = weight;
  g.stroke(new Path2D(d));
}

export function oval(g: Brush, x: number, y: number, rx: number, ry: number, ink: Ink, angle = 0) {
  g.fillStyle = ink;
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
  g.fill();
}

export function band(g: Brush, x: number, y: number, w: number, h: number, ink: Ink) {
  g.fillStyle = ink;
  g.fillRect(x, y, w, h);
}

export function inscription(g: Brush, text: string, x: number, y: number, size: number, width: number, ink: string) {
  g.fillStyle = ink;
  g.font = `bold ${size}px 'Times New Roman', serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y, width);
}

export function star(g: Brush, x: number, y: number, r: number, ink: Ink, n = 8) {
  g.fillStyle = ink;
  g.beginPath();
  for (let i = 0; i < n * 2; ++i) {
    const a = Math.PI * i / n, d = i % 2 ? r * .47 : r;
    g.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d);
  }
  g.fill();
}

export function moulding(g: Brush, x: number, y: number, w: number, h: number, depth: number) {
  for (const [fraction, ink] of [
    [1, '#50362a'], [.94, '#ebd5a6'], [.75, '#aa8959'], [.62, '#805634'],
    [.52, '#f6dfb5'], [.36, '#d2ad75'], [.19, '#49332a'],
  ] as const) {
    const d = depth * fraction;
    g.strokeStyle = ink;
    g.lineWidth = d;
    g.strokeRect(x - d / 2, y - d / 2, w + d, h + d);
  }
}

export function painting(name: string, map: THREE.Texture, glow = .14) {
  return new THREE.MeshStandardMaterial({
    name: `Cappella / ${name}`, map, emissiveMap: map, emissive: 0xfff5e9, emissiveIntensity: glow, roughness: .89,
  });
}

function chalk() {
  const g = sheet(384, 384, true);
  let seed = 1512;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const grain = g.createImageData(384, 384);
  for (let i = 0; i < grain.data.length; i += 4) {
    const tint = 79 + random() * 96;
    grain.data.set([tint + 5, tint, tint - 4, 255], i);
  }
  g.putImageData(grain, 0, 0);
  for (let i = 0; i < 3600; ++i) {
    const r = random() ** 5 * 19 + .48;
    oval(g, random() * 384, random() * 384, r, r * .54, i % 3 ? '#f6e2bc18' : '#2c181232', random() * 3);
  }
  return g.canvas;
}

let grain: HTMLCanvasElement | undefined;

export function tempera(g: Brush, name: string, glow?: number) {
  g.save();
  g.resetTransform();
  g.globalCompositeOperation = 'overlay';
  g.globalAlpha = .38;
  g.fillStyle = g.createPattern(grain ??= chalk(), 'repeat')!;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  const map = new THREE.CanvasTexture(g.canvas);
  map.name = `Cappella / ${name}`;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return painting(name, map, glow);
}

// Sample the barrel, ribs and hanging cloth in their own continuous paint coordinates.
export function surface(across: number, up: number, point: (u: number, v: number) => Vec3,
  [left, bottom, width, height] = [0, 0, 1, 1]) {
  const geo = new THREE.PlaneGeometry(1, 1, across, up);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; ++i) {
    const u = uv.getX(i), v = uv.getY(i);
    position.setXYZ(i, ...point(u, v));
    uv.setXY(i, left + width * u, bottom + height * v);
  }
  geo.computeVertexNormals();
  return geo;
}
