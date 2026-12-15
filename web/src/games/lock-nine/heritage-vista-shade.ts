import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { surface } from './heritage-vista-mesh';

// The vista is static. Project the actual garden triangles once, not the scene each frame.
const width = 1632, height = 1504, pixels = 20, left = -16, near = 7;
const levels = 19;

function project(g: THREE.BufferGeometry, map: Uint8Array, sun: Vec3, contact: boolean, atlas?: THREE.DataTexture) {
  const p = g.getAttribute('position'), finish = g.getAttribute('finish'), index = g.index!.array;
  const uv = g.getAttribute('uv'), mask = atlas?.image;
  const dx = contact ? 0 : sun[0] / sun[1], dz = contact ? 0 : sun[2] / sun[1];
  const x = new Float32Array(p.count), z = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    x[i] = (p.getX(i) - p.getY(i) * dx - left) * pixels - .5;
    z[i] = (p.getZ(i) - p.getY(i) * dz - near) * pixels - .5;
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    if (finish?.getX(a) === surface.flag) continue;
    const ya = p.getY(a), yb = p.getY(b), yc = p.getY(c);
    if (contact && (Math.min(ya, yb, yc) > 1.28 || Math.max(ya, yb, yc) < -.05)) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(x[a], x[b], x[c])));
    const x1 = Math.min(width - 1, Math.floor(Math.max(x[a], x[b], x[c])));
    const z0 = Math.max(0, Math.ceil(Math.min(z[a], z[b], z[c])));
    const z1 = Math.min(height - 1, Math.floor(Math.max(z[a], z[b], z[c])));
    if (x0 > x1 || z0 > z1) continue;
    const ux = x[b] - x[a], uz = z[b] - z[a], vx = x[c] - x[a], vz = z[c] - z[a];
    const det = ux * vz - uz * vx;
    if (Math.abs(det) < .0001) continue;
    for (let row = z0; row <= z1; row++) for (let col = x0; col <= x1; col++) {
      const s = col - x[a], t = row - z[a];
      const u = (s * vz - t * vx) / det, v = (t * ux - s * uz) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      if (mask) {
        const tx = Math.floor(((1 - u - v) * uv.getX(a) + u * uv.getX(b) + v * uv.getX(c)) * mask.width);
        const ty = Math.floor(((1 - u - v) * uv.getY(a) + u * uv.getY(b) + v * uv.getY(c)) * mask.height);
        if (!(mask.data as Uint8Array)[2 * (ty * mask.width + tx) + 1]) continue;
      }
      const y = ya + u * (yb - ya) + v * (yc - ya);
      const value = contact ? 255 * (1 - Math.max(0, y - .46, -y) / .82) : (y + .5) * levels;
      const k = 2 * (row * width + col) + Number(contact);
      map[k] = Math.max(map[k], Math.min(255, Math.round(value)));
    }
  }
}

function softenContact(map: Uint8Array, stride: number, length: number, lines: number) {
  const row = new Uint8Array(length);
  for (let i = 0; i < lines; i++) {
    const start = 1 + i * (stride === 2 ? 2 * width : 2);
    for (let j = 0; j < length; j++) row[j] = map[start + j * stride];
    for (let j = 2; j < length - 2; j++) {
      map[start + j * stride] = (row[j - 2] + 2 * row[j - 1] + 3 * row[j] + 2 * row[j + 1] + row[j + 2]) / 9;
    }
  }
}

export function gardenShade(sun: Vec3, casters: THREE.BufferGeometry[], sprays: THREE.BufferGeometry, atlas: THREE.DataTexture) {
  const data = new Uint8Array(width * height * 2);
  for (const g of casters) {
    project(g, data, sun, false);
    project(g, data, sun, true);
  }
  project(sprays, data, sun, false, atlas);
  softenContact(data, 2, width, height);
  softenContact(data, 2 * width, height, width);
  const map = new THREE.DataTexture(data, width, height, THREE.RGFormat);
  map.name = 'Heritage / sun heights and garden footprints';
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const gardenShadeGLSL = /* glsl */`
  uniform sampler2D gardenShade;
  const vec2 shadeOrigin = vec2(${left}.0, ${near}.0);
  const vec2 shadeSize = vec2(${width}.0, ${height}.0);
  const float shadePixels = ${pixels}.0;
  const float shadeLevels = ${levels}.0;

  float sunBlocked(vec3 p, vec3 n) {
    vec3 q = p + .032 * n;
    vec2 pixel = (q.xz - q.y * toSun.xz / toSun.y - shadeOrigin) * shadePixels;
    vec2 edge = min(pixel, shadeSize - pixel);
    float coverage = smoothstep(0.0, shadePixels, min(edge.x, edge.y));
    if (coverage == 0.0) return 0.0;
    // Compare before filtering, otherwise high crowns bleed into the open sky.
    vec2 f = fract(pixel - .5), base = (pixel - f) / shadeSize;
    vec2 d = 1.0 / shadeSize;
    vec4 height = 255.0 * vec4(texture2D(gardenShade, base).r,
      texture2D(gardenShade, base + vec2(d.x, 0.0)).r,
      texture2D(gardenShade, base + vec2(0.0, d.y)).r,
      texture2D(gardenShade, base + d).r);
    vec4 dark = smoothstep(vec4(.38), vec4(1.66), height - (q.y + .5) * shadeLevels);
    return coverage * mix(mix(dark.x, dark.y, f.x), mix(dark.z, dark.w, f.x), f.y);
  }

  float contactShade(vec3 p) {
    if (p.y > .88 || p.y < -.05) return 0.0;
    vec2 uv = (p.xz - shadeOrigin) * shadePixels / shadeSize;
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
    // Fade from the lower garden floor and the raised far bank, blending only over water.
    float farBank = max(smoothstep(18.8, 23.4, p.x), smoothstep(55.5, 60.0, p.z));
    return (1.0 - smoothstep(.04, .44, p.y - .44 * farBank)) * texture2D(gardenShade, uv).g;
  }
`;
