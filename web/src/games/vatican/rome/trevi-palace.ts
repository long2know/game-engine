import * as THREE from 'three';
import { sides, up, type Yard } from '../piazza-stone';

const { smoothstep, lerp } = THREE.MathUtils;
const scale = 24.2 / 437;
const height = (py: number) => 5.42 + (540 - py) * .042 - .002 * Math.max(0, 225 - py);
const band = (p: number, a: number, b: number, r = 4) =>
  smoothstep(p, a - r, a) * (1 - smoothstep(p, b, b + r));

// The registration is in half-size source pixels on both quality settings.
// Sampling after shaping the surface also keeps a curved carving in proportion.
export function register(part: THREE.BufferGeometry,
  sample: (u: number, v: number) => [x: number, y: number, z: number, px: number, py: number, light: number]) {
  const { position, uv } = part.attributes;
  const tones = new Uint8Array(3 * position.count);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z, px, py, k] = sample(uv.getX(i), uv.getY(i));
    position.setXYZ(i, x, y, z);
    uv.setXY(i, px / 1280, 1 - py / 777);
    tones.fill(Math.round(255 * k), i * 3, i * 3 + 3);
  }
  part.setAttribute('color', new THREE.Uint8BufferAttribute(tones, 3, true));
  part.computeVertexNormals();
  return part;
}

function wing(d: number, py: number) {
  const bay = Math.min(Math.abs(d - 234), Math.abs(d - 314), Math.abs(d - 393));
  const sash = band(py, 323, 362) + band(py, 457, 497) + band(py, 245, 261);
  const reveal = (1 - smoothstep(bay, 9, 13)) * sash;
  const pilaster = smoothstep(bay, 26, 30) * band(py, 294, 538);
  const lintel = 442 - .52 * (27 - bay);
  const hood = (1 - smoothstep(bay, 25, 29)) * (band(py, lintel, 445, 3)
    + band(py, 302 + .013 * bay * bay, 314, 3) + band(py, 366, 386) + band(py, 501, 520));
  const z = .072 + .19 * pilaster + .17 * hood - .208 * reveal;
  return [lerp(z, .28, smoothstep(d, 432, 436)), 1 - .25 * reveal - .13 * hood];
}

function facade(dx: number, py: number) {
  const d = Math.abs(dx);
  const [plane, light] = wing(d, py);
  const middle = 1 - smoothstep(d, 208, 215);
  let z = lerp(plane, .84, middle), k = lerp(light, 1, middle);
  const round = (x: number, y: number, w: number, h: number) => Math.exp(-((x / w) ** 2 + (y / h) ** 2));
  const arch = Math.hypot(dx, .93 * Math.min(0, py - 395));
  const apse = (1 - smoothstep(arch, 47, 57)) * (1 - smoothstep(py, 517, 537));
  const niche = (1 - smoothstep(Math.abs(d - 141), 21, 26)) * band(py, 426, 524);
  const oceanus = smoothstep(round(dx, py - 497, 24, 51) + round(dx, py - 443, 8, 13), .22, .77);
  const figure = smoothstep(round(d - 141, py - 488, 14, 40), .21, .77);
  z += .18 * round(arch - 66, py - 372, 6, 54) - .89 * apse - .57 * niche;
  z += .94 * oceanus + .6 * figure + .57 * round(dx, py - 524, 35, 32);
  k -= .39 * apse * (1 - oceanus) + .31 * niche * (1 - figure);
  for (const axis of [90, 196]) {
    const r = 11 + .012 * (py - 330) + 5 * band(py, 298, 324);
    const drum = Math.sqrt(Math.max(0, 1 - ((d - axis) / r) ** 2));
    z += .79 * drum * band(py, 299, 540) + .44 * round(d - axis, py - 201, 21, 51);
    z += .57 * band(py, 243, 264) * (1 - smoothstep(Math.abs(d - axis), 23, 29));
    k -= .24 * round(Math.abs(dx + 16) - axis, py - 424, 6, 106);
  }
  z += .76 * round(dx, py - 110, 69, 62);
  return [z, k];
}

export function palace({ s, b }: Yard, art: THREE.MeshStandardMaterial) {
  const stone = s.finish('stone', '#c8beb0'), ivory = s.finish('plaster', '#d5ccc0');
  const roof = height(226), attic = height(166), base = height(544);
  b.box(stone, [0, roof / 2, -5.1], [47.48, roof, 9.8]);
  b.box(stone, [0, roof / 2, -9.93], [48.4, roof, .14]);
  b.box(stone, [0, base / 2, -4.975], [48.4, base, 10.05]);
  b.box(ivory, [0, (attic + roof) / 2, -3.3], [21.62, attic - roof, 7.78]);
  b.box(ivory, [0, attic + .44, .17], [10.91, .88, 1.15]);
  b.box(stone, [0, 3, -.3], [23.19, 6, 1.16]);
  s.solid('Palazzo Poli', [0, roof / 2, -4.86], [48.4, roof, 10.28]);

  // End the wall behind the reins, not below the photographed horses. The
  // outer pilasters are the last intact stone before the background foliage.
  const rows = s.high ? 106 : 71;
  b.add(art, register(new THREE.PlaneGeometry(1, 1, s.high ? 264 : 176, rows), (u, v) => {
    const dx = 874 * (u - .5);
    const py = lerp(544 - 17 * band(Math.abs(dx), 76, 174), 226, v);
    const [z, k] = facade(dx, py);
    return [scale * dx, height(py), z, 622 + dx, py, k];
  }));
  b.add(art, register(new THREE.PlaneGeometry(1, 1, s.high ? 96 : 64, s.high ? 48 : 32), (u, v) => {
    const dx = 456 * (u - .5), py = 226 - 201 * v;
    const [z, k] = facade(dx, py);
    return [scale * dx, height(py), z, 622 + dx, py, k];
  }));

  // Wrap two complete bays and all the string courses around each end.
  for (const side of sides) {
    b.add(art, register(new THREE.PlaneGeometry(1, 1, s.high ? 48 : 32, rows), (u, v) => {
      const t = side > 0 ? u : 1 - u, d = 437 - 169 * t, py = lerp(544, 226, v);
      const [z, k] = wing(d, py);
      return [side * (23.92 + z), height(py), .28 - 10.28 * t, 622 + side * d, py, k];
    }));
    for (const x of [12.87, 17.27, 21.62]) {
      b.add(art, register(new THREE.PlaneGeometry(1, 1, 12, 11), (u, v) => {
        const frame = band(u, .08, .92, .08) * band(v, .08, .92, .08);
        const inset = band(u, .21, .79, .1) * band(v, .16, .85, .08);
        return [side * x + (u - .5) * 2.01, 2.38 + 2.54 * v, .045 + .203 * frame - .173 * inset,
          290 + 37 * u, 604 - 52 * v, 1 - .35 * inset];
      }));
    }
    // A continuous rusticated dado runs behind the freestanding teams.
    b.box(stone, [side * 7.83, 4.6, .34], [5.28, 2.62, 1.12]);
    b.add(art, register(new THREE.PlaneGeometry(1, 1, 20, 14), (u, v) => {
      const py = 566 - 34 * v;
      const trim = band(py, 536, 539, 1) + band(py, 549, 555, 1);
      return [side * 7.83 + (u - .5) * 4.4, 3.91 + v * 2.03, .925 + .13 * trim,
        407 + 34 * u, py, .91 - .11 * trim];
    }));
    for (const [y, h, d] of [[4.46, .09, 1.06], [5.05, .14, 1.13], [5.2, .072, 1.18],
      [5.72, .13, 1.21], [5.904, .16, 1.3]])
      b.box(ivory, [side * 7.83, y, d / 2], [5.38, h, d]);
    for (const x of [90 * scale, 196 * scale]) {
      b.box(stone, [side * x, 3.43, .66], [1.75, 3.86, 1.55]);
      for (const [y, h, w] of [[4.24, .092, 1.81], [4.97, .085, 1.97], [5.107, .152, 2.06],
        [5.258, .089, 1.92], [5.341, .072, 2.02]])
        b.box(ivory, [side * x, y, .708], [w, h, w * .925]);
      b.turned(ivory, [side * x, 5.32, .78], up, [[.874, 0], [.874, .158], [.749, .223],
        [.772, .32], [.61, .397], [.51, 8.75], [.586, 8.81], [.69, 9.75], [.84, 10.18]], 20);
      b.box(ivory, [side * x, height(296), .884], [1.91, .17, 1.67]);
    }
    b.box(ivory, [side * 18.07, height(409), -4.87], [12.38, .09, 10.26]);
    b.box(ivory, [side * 8.12, height(146), .23], [5.67, .21, 1.04]);
    for (const x of [5.48, 10.58]) b.box(stone, [side * x, attic + .49, .19], [1.12, .98, 1.13]);
  }
  for (const [y, h, d] of [[.36, .72, .28], [2.25, .14, .223], [5.11, .17, .31],
    [base, .108, .347], [height(536), .112, .39], [height(285), .105, .324],
    [height(277), .193, .46], [height(271), .176, .65], [roof, .164, .47]])
    b.box(ivory, [0, y, (d - 10) / 2], [47.84 + 2 * d, h, 10 + d]);
  for (const [py, w, d, h] of [[296, 23.47, 1.23, .12], [267, 23.79, 1.39, .122],
    [246, 24.02, 1.55, .167], [241, 24.21, 1.73, .123], [166, 22.1, .96, .147]])
    b.box(ivory, [0, height(py), (d - 7.19) / 2], [w, h, 7.19 + d]);
}
