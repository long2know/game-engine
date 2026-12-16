import * as THREE from 'three';
import { brush } from '../art';
import { line, oval, seed, wash, type Brush, type Rect } from '../museums-paint';

export function grain(c: Brush, w: number, h: number) {
  const rand = seed(1911), tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const g = brush(tile), pixels = g.createImageData(128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const tone = rand() < .5 ? 20 : 255;
    pixels.data.set([tone, tone * .92, tone * .81, rand() ** 2 * 41], i);
  }
  g.putImageData(pixels, 0, 0);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = c.createPattern(tile, 'repeat')!;
  c.fillRect(0, 0, w, h);
  c.restore();
}

export const plank = (i: number): Rect => [0, i % 4 * 48, 512, 48];
export const iron: Rect = [0, 192, 256, 192], ribs: Rect = [256, 192, 256, 192];
export const badge: Rect = [0, 384, 160, 128], brass: Rect = [160, 384, 192, 128];
export const stone: Rect = [352, 384, 112, 128], leaf: Rect = [464, 384, 48, 128];

function timber(c: Brush, i: number, rand: () => number) {
  const brown = ['#875135', '#9c6447', '#78513f', '#975c38'][i];
  wash(c, 0, 0, 512, 48, ['#4d3325', '#d7985d', brown, brown, '#b07951', '#432c21']);
  const knot = 112 + rand() * 280;
  for (let j = 0; j < 61; j++) {
    const y = rand() * 48, start = rand() * 576 - 128;
    const vein = Array.from({ length: 17 }, (_, k): [number, number] => {
      const x = start + 13 * k;
      return [x, y + Math.sin(.035 * x + y) + 8 * Math.sign(y - 22) * Math.exp(-((x - knot) ** 2) / 700)];
    });
    line(c, vein, j % 2 ? '#f9d4983c' : '#48221863', rand() + .25);
  }
  oval(c, knot, 22, 12, 4, '#552b22bb');
  oval(c, knot, 21, 8, 2, '#aa6950bd');
  for (let j = 0; j < 49; j++) {
    const x = rand() * 488, y = rand() ** 2 * 15;
    oval(c, x, j % 2 ? y : 48 - y, 1 + rand() * 29, .6 + rand() * 2, '#d6b68864', .06 * rand());
  }
  for (const x of [71, 441]) {
    oval(c, x, 26, 8, 11, '#4b1c0e68');
    oval(c, x, 24, 5, 5, '#32241a');
    oval(c, x, 23, 4, 4, '#a89c82');
    line(c, [[x - 2, 21], [x + 2, 25]], '#594336', 2);
  }
}

export function streetPaint(high: boolean) {
  const canvas = document.createElement('canvas'), scale = high ? 1 : .5;
  canvas.width = canvas.height = 512 * scale;
  const c = brush(canvas), rand = seed(1903);
  c.scale(scale, scale);
  function tile([x, y, w, h]: Rect, draw: () => void) {
    c.save();
    c.translate(x, y);
    c.beginPath(); c.rect(0, 0, w, h); c.clip();
    draw();
    c.restore();
  }
  for (let i = 0; i < 4; i++) tile(plank(i), () => timber(c, i, rand));
  for (const part of [iron, ribs, brass, stone]) tile(part, () => {
    const [, , w, h] = part;
    wash(c, 0, 0, w, h, part === brass ? ['#6e4f29', '#edc780', '#a77b42', '#8f784a'] :
      part === stone ? ['#f2e4c9', '#d1c6ae', '#a39079'] : ['#232c28', '#4d5a4e', '#36483f', '#202923']);
    if (part === ribs) for (let x = 0; x < w; x += 16) {
      c.fillStyle = '#171f1f'; c.fillRect(x, 0, 4, h);
      c.fillStyle = '#717865'; c.fillRect(x + 4, 0, 2, h);
    }
    for (let i = 0; i < 185; i++) {
      const x = rand() * w, y = rand() * h;
      oval(c, x, y, 1 + 6 * rand(), 2 + 15 * rand(), i % 2 ? '#fff4d30e' : '#2515091a');
      if (i % 4) continue;
      const size = 1 + rand() ** 4 * 5;
      oval(c, x, y, size + .8, size, '#140e066e');
      oval(c, x, y + 1, size, size * .8, i % 8 ? '#c99158a8' : '#7e452ba3');
      c.fillStyle = '#9b542f39'; c.fillRect(x, y, 1 + rand() * 4, 31 * rand());
    }
  });
  tile(badge, () => {
    c.fillStyle = '#3f4d42'; c.fillRect(0, 0, 160, 128);
    line(c, [[20, 13], [140, 13], [135, 83], [80, 116], [25, 83]], '#ccad6a', 6, '#73302a');
    c.fillStyle = '#f0d088'; c.textAlign = 'center'; c.font = 'bold 30px Georgia, serif';
    c.fillText('ROMA', 80, 57, 100);
    c.font = 'bold 19px Georgia, serif'; c.fillText('S.P.Q.R.', 80, 84);
  });
  tile(leaf, () => {
    const stripe = c.createLinearGradient(0, 0, 48, 0);
    for (const [i, col] of ['#e4d982', '#68945b', '#8daa72', '#608a64', '#47764d', '#edd77f'].entries())
      stripe.addColorStop([0, .14, .48, .51, .87, 1][i], col);
    c.fillStyle = stripe; c.fillRect(0, 0, 48, 128);
    wash(c, 0, 0, 48, 128, ['#e6cd6b55', '#fffffc00', '#183a28ab']);
  });
  grain(c, 512, 512);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 2;
  return new THREE.MeshStandardMaterial({ name: 'Roma / ghisa e legno', map, vertexColors: true,
    roughness: .69, metalness: .12 });
}
