import * as THREE from 'three';
import { canvas, print, randomStream } from '../football/stadium-art';

function leather(low: boolean) {
  const h = low ? 128 : 256, w = h * 2, ctx = canvas(w, h);
  const image = ctx.createImageData(w, h), noise = randomStream(7021);
  // Measure channels on the sphere, not in UVs, to keep their width at the poles.
  for (let j = 0; j < h; j++) {
    const angle = (j + .5) * Math.PI / h, y = Math.cos(angle), ring = Math.sin(angle);
    for (let i = 0; i < w; i++) {
      const x = ring * Math.cos((i + .5) * Math.PI / h);
      const curve = Math.abs(Math.abs(x) - .48 - .75 * y * y) / Math.hypot(1, 1.5 * y);
      const d = Math.min(Math.abs(y), Math.abs(x), curve);
      const panel = THREE.MathUtils.smoothstep(d, .022, .04);
      const pebble = .93 + .13 * noise() + .11 * Math.exp(-45000 * (d - .047) ** 2);
      const k = (j * w + i) * 4;
      image.data[k] = 25 + 227 * panel * pebble;
      image.data[k + 1] = 15 + 76 * panel * pebble;
      image.data[k + 2] = 11 + 7 * panel * pebble;
      image.data[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.scale(h / 256, h / 256);
  ctx.fillStyle = '#3d1c0f';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 14px sans-serif';
  for (const x of [0, 256, 512]) {
    ctx.fillText('SIDELINE', x, 102, 61);
    ctx.fillRect(x - 29, 105, 56, 1.5);
  }
  const map = print(ctx, 2);
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

export function basketball(low: boolean) {
  const map = leather(low);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, low ? 20 : 36, low ? 14 : 24),
    new THREE.MeshStandardMaterial({
      map, roughness: .59, bumpMap: low ? null : map, bumpScale: .002, toneMapped: false,
    }));
  ball.castShadow = ball.receiveShadow = !low;
  return ball;
}
