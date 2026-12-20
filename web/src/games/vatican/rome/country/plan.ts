import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import type { Pose, Vec2 } from '../../../../scene';
import { grade } from '../grade.ts';

const { sin, cos, exp, hypot, abs, max } = Math;
const { lerp, smoothstep } = MathUtils;
export const centre = 600, extent = 160, fence = 150;
export const yards = [
  { x: -16, z: 703, halfX: 9, halfZ: 8, level: 7.5 },
  { x: 35.5, z: 607.5, halfX: 14.5, halfZ: 11.5, level: 9.4 },
];
const wheat = [
  { x: 43, z: 688, halfX: 39, halfZ: 31, yaw: -.08 },
  { x: -36, z: 614, halfX: 29, halfZ: 44, yaw: .18 },
  { x: 56, z: 563, halfX: 43, halfZ: 21, yaw: -.27 },
  { x: -78, z: 482, halfX: 43, halfZ: 18, yaw: .15 },
];

// Hand-laid bridleways, not a claim about public access in the Campagna.
function loop(points: Vec2[]) {
  return new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), true)
    .getPoints(points.length * 12);
}

export const trails = [
  loop([[0, 703], [0, 687], [0, 669], [4, 650], [14, 626], [14, 599], [3, 576], [-24, 564],
    [-50, 530], [-78, 500], [-118, 511], [-128, 543], [-109, 579], [-121, 622], [-97, 659],
    [-71, 678], [-67, 699], [-46, 724], [-12, 726]]),
  loop([[4, 650], [42, 655], [85, 672], [114, 640], [106, 602], [125, 576], [114, 539],
    [83, 508], [59, 518], [44, 550], [3, 576], [14, 599], [14, 626]]),
];

// The renderer and the managed ground response use these same rotated ellipses.
export const mud = [
  { x: 0, z: 681, rx: 4.2, rz: 10, yaw: 0 },
  { x: -109, z: 578, rx: 6, rz: 13, yaw: -.17 },
  { x: 52, z: 659, rx: 13, rz: 5.2, yaw: .43 },
  { x: 110, z: 535, rx: 4.8, rz: 9.2, yaw: -.75 },
];

export function wetness(x: number, z: number) {
  let wet = 0;
  for (const patch of mud) {
    const dx = x - patch.x, dz = z - patch.z, radius = max(patch.rx, patch.rz);
    if (abs(dx) > radius || abs(dz) > radius) continue;
    const c = cos(patch.yaw), s = sin(patch.yaw);
    const d = hypot((c * dx + s * dz) / patch.rx, (c * dz - s * dx) / patch.rz);
    wet = max(wet, 1 - smoothstep(d, .65, 1));
  }
  return wet;
}

function upland(x: number, z: number) {
  const t = z - centre;
  return 4.8 + 2.6 * sin(.034 * x + .016 * t) + 2.2 * cos(.047 * t - .012 * x)
    + 1.05 * sin(.064 * x + .027 * t) * cos(.056 * t) + .14 * sin(.17 * x + .14 * t)
    + 4.3 * exp(-((x + 78) ** 2 + (t + 53) ** 2) / 1240)
    + 2.4 * exp(-((x - 23) ** 2 + (t - 121) ** 2) / 1600);
}

function yardMargin(x: number, z: number, yard: typeof yards[number]) {
  return hypot(max(0, abs(x - yard.x) - yard.halfX), max(0, abs(z - yard.z) - yard.halfZ));
}

function profile(x: number, z: number) {
  let y = upland(x, z);
  const ford = hypot(x * 1.4, z - 681);
  const rise = smoothstep(ford, 8, 23);
  if (ford < 23) y = lerp(5.67 + .061 * (z - 681), y, rise);
  for (const yard of yards) {
    const d = yardMargin(x, z, yard);
    if (d < 24) y = lerp(yard.level, y, smoothstep(d, 0, lerp(7, 24, rise)));
  }
  return Math.round(1000 * (y - .075 * wetness(x, z))) / 1000;
}

const columns = 2 * extent + 1;
export const terrain = {
  minX: -extent, minZ: centre - extent, columns, spacing: 1,
  heights: Array.from({ length: columns * columns }, (_, i) =>
    profile(i % columns - extent, centre - extent + Math.floor(i / columns))),
};

export const height = (x: number, z: number) => grade(terrain, x, z);
export const horseSpawn = { at: [0, height(0, 703), 703], yaw: 0, mud };
export const starts: Pose[] = [
  { id: 'horse', eye: [-1.9, height(-1.9, 704.2) + 1.65, 704.2], yaw: .63, pitch: -.043 },
];

// The playable grid ends beyond a visible fence. Join the first ring of
// distant hillside to the exact border vertices rather than a flat skirt.
export function hillside(x: number, z: number) {
  const t = z - centre, d = max(abs(x), abs(t)) - extent;
  if (d <= 0) return height(x, z);
  const ridge = 18 * sin(x * .017 - t * .009) + 23 * cos(t * .021 + .85 * sin(x * .023))
    + 4.1 * sin(x * .049 - .012 * t) + 1.3 * sin(x * .139 + .075 * t);
  return upland(x, z) + smoothstep(d, 0, 235) * (24 + .063 * d + ridge);
}

export const resolution = 1024;
const scale = resolution / (2 * extent), radius = 6;

// R: distance to the track centre; G: soft ground; B: yard to wheat; A: canopy shade.
// Rasterize just the narrow bands. Grass placement and the shader sample one map.
export function trailMap() {
  const data = new Uint8Array(resolution * resolution * 4);
  const offset = (x: number, z: number) => 4 * (x + resolution * z);
  const pixel = (u: number) => MathUtils.clamp(Math.floor((u + extent) * scale), 0, resolution - 1);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255;
    data[i + 2] = 128;
  }
  function paint(x: number, z: number, w: number, h: number, stamp: (i: number, dx: number, dz: number) => void) {
    const left = pixel(x - w), top = pixel(z - centre - h), right = pixel(x + w), bottom = pixel(z - centre + h);
    for (let v = top; v <= bottom; v++) for (let u = left; u <= right; u++)
      stamp(offset(u, v), (u + .5) / scale - extent - x, (v + .5) / scale - extent + centre - z);
  }
  for (const path of trails) for (let k = 1; k < path.length; k++) {
    const a = path[k - 1], b = path[k], u = b.x - a.x, v = b.z - a.z, len2 = u * u + v * v;
    paint(a.x, a.z, abs(u) + radius, abs(v) + radius, (i, x, z) => {
      const t = MathUtils.clamp((u * x + v * z) / len2, 0, 1);
      data[i] = Math.min(data[i], Math.round(255 * hypot(x - u * t, z - v * t) / radius));
    });
  }
  for (const { x, z, rx, rz } of mud) {
    const span = max(rx, rz);
    paint(x, z, span, span, (i, u, v) => {
      data[i + 1] = Math.round(255 * wetness(x + u, z + v));
    });
  }
  for (const { x, z, halfX, halfZ, yaw } of wheat) {
    const r = hypot(halfX, halfZ), c = cos(yaw), s = sin(yaw);
    paint(x, z, r, r, (i, dx, dz) => {
      const u = c * dx + s * dz, v = c * dz - s * dx;
      const border = max(abs(u) - halfX + 1.7 * sin(.19 * v), abs(v) - halfZ + 1.3 * sin(.24 * u))
        + .86 * sin(.85 * u + .47 * v) + .54 * sin(1.34 * v - .52 * u);
      const crop = (1 - smoothstep(border, -3.4, .68)) * smoothstep(data[i] * radius / 255, 2.6, 4.1);
      data[i + 2] = max(data[i + 2], 128 + Math.round(127 * crop * (1 - data[i + 1] / 255)));
    });
  }
  for (const yard of yards) paint(yard.x, yard.z, yard.halfX + 4, yard.halfZ + 4, (i, u, v) => {
    const edge = yardMargin(yard.x + u, yard.z + v, yard);
    data[i + 2] = Math.round(128 * smoothstep(edge, 0, 4));
  });
  function shade(x: number, z: number, r: number) {
    paint(x, z, r, r, (i, u, v) => {
      data[i + 3] = max(data[i + 3], Math.round(255 * (1 - smoothstep((u * u + v * v) / (r * r), 0, 1))));
    });
  }
  const index = (x: number, z: number) => offset(pixel(x), pixel(z - centre));
  function cover(x: number, z: number) {
    const i = index(x, z);
    return smoothstep(data[i] * radius / 255, 1.95, 2.83) * (1 - max(data[i + 1] / 255, 1 - data[i + 2] / 128))
      * (1 - .67 * data[i + 3] / 255);
  }
  const crop = (x: number, z: number) => max(0, (data[index(x, z) + 2] - 128) / 127);
  return { data, cover, crop, shade, pathDistance: (x: number, z: number) => radius * data[index(x, z)] / 255 };
}

export type TrailMap = ReturnType<typeof trailMap>;
