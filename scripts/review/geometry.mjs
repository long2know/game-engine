import { PNG } from 'pngjs';
import { writeFile } from 'node:fs/promises';
import { requireThat, viewport } from './packet.mjs';

export const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
export const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.ceil(p * values.length) - 1];
export const hypot = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const vector = (a, b, t = 1) => a.map((v, i) => v + b[i] * t);
const sub = (a, b) => vector(a, b, -1);
const dot = (a, b) => a.reduce((r, v, i) => r + v * b[i], 0);

export function camera(scene, id) {
  const pose = scene.poses.find(p => p.id === id);
  requireThat(pose, `Missing named pose ${id}`);
  const { eye, yaw, pitch } = pose;
  const [s, c, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const forward = [s * cp, sp, -c * cp];
  const right = [c, 0, s];
  const up = [-s * sp, cp, c * sp];
  const f = viewport.height / (2 * Math.tan(scene.fov * Math.PI / 360));
  const project = point => {
    const delta = sub(point, eye);
    const z = dot(delta, forward);
    return [viewport.width / 2 + f * dot(delta, right) / z, viewport.height / 2 - f * dot(delta, up) / z, z];
  };
  const ray = ([x, y]) => vector(vector(forward, right, (x - viewport.width / 2) / f),
    up, (viewport.height / 2 - y) / f);
  return { pose, project, ray };
}

export function atPlane(origin, ray, level) {
  return vector(origin, ray, (level - origin[1]) / ray[1]);
}

export function floorHit(origin, ray, basin, bend) {
  const entry = atPlane(origin, ray, basin.level);
  if (!bend) return atPlane(origin, ray, basin.floor);
  const length = Math.hypot(...ray);
  const dx = ray[0] / (length * basin.ior);
  const dz = ray[2] / (length * basin.ior);
  return atPlane(entry, [dx, -Math.sqrt(1 - dx * dx - dz * dz), dz], basin.floor);
}

export function refractedProjection(cam, point, basin) {
  const { eye } = cam.pose;
  const dx = point[0] - eye[0];
  const dz = point[2] - eye[2];
  const length = Math.hypot(dx, dz);
  let low = 0;
  let high = length;
  for (let i = 0; i < 36; i++) {
    const dist = (low + high) / 2;
    const tangent = dist / (eye[1] - basin.level);
    const sine = tangent / Math.sqrt(1 + tangent * tangent) / basin.ior;
    const travel = (basin.level - basin.floor) * sine / Math.sqrt(1 - sine * sine);
    if (dist + travel < length) low = dist;
    else high = dist;
  }
  const scale = length ? (low + high) / (2 * length) : 0;
  return cam.project([eye[0] + dx * scale, basin.level, eye[2] + dz * scale]);
}

export const inFrame = ([x, y, depth], pad = 0) => depth > 0 &&
  x >= pad && y >= pad && x < viewport.width - pad && y < viewport.height - pad;
export const inBasin = ([x, , z], basin, pad = 0) => x > basin.min[0] + pad && x < basin.max[0] - pad &&
  z > basin.min[1] + pad && z < basin.max[1] - pad;

export function placement(scene, id) {
  const box = scene.objects.find(box => box.id === id);
  requireThat(box, `Missing fixture object ${id}`);
  return box;
}

export const top = box => box.at[1] + box.size[1] / 2;
export const corners = box => [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z =>
  box.at.map((value, i) => value + [x, y, z][i] * box.size[i] / 2),
)));

export function intersects(origin, direction, box, limit = 1, lift = 0) {
  const local = sub(origin, [box.at[0], box.at[1] + lift, box.at[2]]);
  const c = Math.cos(box.yaw ?? 0), s = Math.sin(box.yaw ?? 0);
  const rotate = ([x, y, z]) => [x * c - z * s, y, x * s + z * c];
  const o = rotate(local), d = rotate(direction);
  let lo = 1e-6, hi = limit - 1e-6;
  for (let i = 0; i < 3; i++) {
    const half = box.size[i] / 2;
    if (Math.abs(d[i]) < 1e-8) {
      if (Math.abs(o[i]) >= half) return false;
      continue;
    }
    const a = (-half - o[i]) / d[i], b = (half - o[i]) / d[i];
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (lo >= hi) return false;
  }
  return true;
}

export const occluded = (eye, point, boxes) => boxes.some(box => intersects(eye, sub(point, eye), box));

export function grid(x1, x2, z1, z2, n, make) {
  return Array.from({ length: n * n }, (_, i) =>
    make(x1 + (x2 - x1) * (i % n + 0.5) / n, z1 + (z2 - z1) * (Math.floor(i / n) + 0.5) / n));
}

export function rectAround([x, y], radius) {
  const px = Math.round(x), py = Math.round(y);
  requireThat(inFrame([px, py, 1], radius + 1), `Fixture crop is off screen: ${[px, py]} ±${radius}`);
  return { x: px - radius, y: py - radius, w: 2 * radius + 1, h: 2 * radius + 1 };
}

export function pixel(image, x, y) {
  const i = 4 * (y * image.width + x);
  return [image.data[i], image.data[i + 1], image.data[i + 2]];
}

export function luminance(image, [x, y]) {
  requireThat(x >= 0 && y >= 0 && x < image.width - 1 && y < image.height - 1, `Sample off screen: ${x}, ${y}`);
  const ix = Math.floor(x), iy = Math.floor(y);
  const dx = x - ix, dy = y - iy;
  const read = (px, py) => dot(pixel(image, px, py), [0.2126, 0.7152, 0.0722]);
  return (read(ix, iy) * (1 - dx) + read(ix + 1, iy) * dx) * (1 - dy)
    + (read(ix, iy + 1) * (1 - dx) + read(ix + 1, iy + 1) * dx) * dy;
}

export function patch(image, rect) {
  const { x, y, w, h } = rect;
  return Array.from({ length: w * h }, (_, i) => pixel(image, x + i % w, y + Math.floor(i / w)));
}

export const rgb = (image, rect) => {
  const pixels = patch(image, rect);
  return [0, 1, 2].map(channel => mean(pixels.map(p => p[channel])));
};

export function difference(a, b, rect) {
  const ap = patch(a, rect), bp = patch(b, rect);
  return mean(ap.map((p, i) => mean(p.map((c, j) => Math.abs(c - bp[i][j])))));
}

export function correlation(a, b) {
  const am = mean(a), bm = mean(b);
  const aa = a.map(v => v - am), bb = b.map(v => v - bm);
  const den = Math.sqrt(dot(aa, aa) * dot(bb, bb));
  return den > 1e-9 ? dot(aa, bb) / den : 0;
}

export const variability = values => {
  const avg = mean(values);
  return Math.sqrt(mean(values.map(v => (v - avg) ** 2)));
};

export async function saveCrop(path, image, { x, y, w, h }) {
  const crop = new PNG({ width: w, height: h });
  PNG.bitblt(image, crop, x, y, w, h, 0, 0);
  await writeFile(path, PNG.sync.write(crop), { flag: 'wx' });
}
