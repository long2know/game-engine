import * as THREE from 'three';
import { seed } from '../../museums-paint';

const turn = Math.PI * 2;

// Light a spray as a volume, with the outside leaves catching more sun.
function plant() {
  const xyz: number[] = [], colors: number[] = [], normals: number[] = [], indices: number[] = [];
  const tint = new THREE.Color(), normal = new THREE.Vector3();
  function vertex(x: number, y: number, z: number, hex: number, gain = 1, nx = 0, nz = 0) {
    tint.setHex(hex).multiplyScalar(gain);
    colors.push(tint.r, tint.g, tint.b);
    normal.set(nx, 1, nz).normalize();
    normals.push(normal.x, normal.y, normal.z);
    return xyz.push(x, y, z) / 3 - 1;
  }
  function strip(a: number, b: number) {
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g.setIndex(indices);
  }
  return { vertex, strip, indices, finish };
}

// Below a pixel per blade, filter a whole fan instead. Colour transparent
// texels too, so the last mips don't turn the stand black.
export function sward(high: boolean, wheat = false) {
  const size = (high ? 192 : 128) * (wheat ? 2 : 1), fans = high ? 3 : 2, width = size * fans;
  const pixels = new Uint8Array(width * size * 4), random = seed(wheat ? 5616 : 7136);
  for (let y = 0; y < size; y++) for (let x = 0; x < width; x++) {
    const k = (y * width + x) * 4, hue = y / size;
    pixels[k] = wheat ? 97 + 99 * hue : 53 + 55 * hue;
    pixels[k + 1] = wheat ? 58 + 86 * hue : 81 + 63 * hue;
    pixels[k + 2] = wheat ? 24 + 46 * hue : 32 + 27 * hue;
  }
  const g = plant(), uv: number[] = [];
  for (let j = 0; j < fans; j++) {
    let bunch = 0, tilt = 0;
    for (let i = 0; i < (wheat ? 75 : 96); i++) {
      // Leave spaces between the groups of tillers, even after mip filtering.
      if (wheat && i % 5 === 0) {
        bunch = .09 + .82 * random();
        tilt = .16 * (bunch - .5) + .15 * (random() - .5);
      }
      const ear = wheat && i % 5 !== 0;
      const root = wheat ? bunch + .079 * (random() - .5) : .17 + .66 * random();
      const lean = wheat ? tilt + .078 * (random() - .5) : .45 * (root - .5) + .23 * (random() - .5);
      const spread = THREE.MathUtils.clamp(lean, .027 - root, .973 - root);
      const length = size * (ear ? .76 + .21 * random() : .29 + .6 * random());
      const radius = size * (ear ? .0023 : .0031 + .0048 * random());
      const bend = (random() - .5) * (ear ? .079 : .23);
      const dry = wheat ? random() : random() ** 2.8;
      const red = wheat ? 146 + 32 * dry : 68 + 67 * dry;
      const green = wheat ? 99 + 36 * dry : 121 + 29 * dry;
      const blue = wheat ? 36 + 25 * dry : 43 + 22 * dry;
      for (let y = 0; y < length; y++) {
        const t = y / length, grains = ear && t > .79;
        const tooth = grains ? Math.sin(t * 131) : 0;
        const arc = ear ? t : .46 * t + .54 * (1 - Math.sqrt(1 - t * t));
        const u = size * (root + arc * (bend + arc * (spread - bend)) + .0027 * tooth);
        const w = grains ? size * (.0036 + .0052 * Math.abs(tooth)) * Math.min(1, 22 * (1 - t)) :
          radius * (ear ? 1 : 1 - t * t);
        const glint = grains ? 14 + 9 * tooth : 0;
        for (let x = Math.max(1, Math.floor(u - w)); x <= Math.min(size - 2, Math.ceil(u + w)); x++) {
          const k = (y * width + j * size + x) * 4, alpha = Math.min(1, w + .5 - Math.abs(x - u));
          if (alpha <= 0) continue;
          const light = (.49 + .58 * Math.sqrt(t)) * (x < u ? .92 : 1.05);
          pixels[k] = (red + glint) * light;
          pixels[k + 1] = (green + glint) * light;
          pixels[k + 2] = (blue + glint) * light;
          pixels[k + 3] = Math.max(pixels[k + 3], 255 * alpha);
        }
      }
    }
    const a = j * 2.24, s = Math.sin(a), c = Math.cos(a), columns = high ? 3 : 2;
    // Bow the fans out from each other so a high camera sees spreading
    // leaves instead of three straight, intersecting cutouts.
    for (const t of wheat && high ? [0, .64, 1] : [0, 1]) {
      const k = uv.length / 2;
      for (let i = 0; i < columns; i++) {
        const side = 2 * i / (columns - 1) - 1;
        const u = side * (wheat ? .754 : .37 + .126 * t);
        const arch = (1 - side * side) * (.12 + .09 * t);
        const v = (wheat ? .094 + .22 * t * t : .027 + .195 * t) + arch + .074 * side;
        const y = wheat ? (1.32 - j * .022) * t - .108 : (.632 - j * .03) * t - .071;
        g.vertex(c * u + s * v, y, c * v - s * u,
          0xffffff, .57 + .43 * t, .41 * s + .54 * u * c, .41 * c - .54 * u * s);
        uv.push((j + (side + 1) / 2) / fans, t);
        if (t && i) g.strip(k + i - 1 - columns, k + i - 1);
      }
    }
  }
  const map = new THREE.DataTexture(pixels, width, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = high ? 4 : 2;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const geometry = g.finish().setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return { geometry, map };
}

export function wheatHeads(high: boolean) {
  const g = plant(), rows = high ? 8 : 5;
  for (let i = 0; i < (high ? 3 : 2); i++) {
    const a = i * 2.4, s = Math.sin(a), c = Math.cos(a);
    const h = .816 + .052 * i, reach = .073 + .036 * i, root = .12 + .02 * i;
    function point(d: number, y: number, side: number, tone: number, gain = 1) {
      return g.vertex(s * d + c * side, y, c * d - s * side, tone, gain, .61 * s + 11 * c * side, .61 * c - 11 * s * side);
    }
    let prev = -1;
    for (const t of [0, .58, 1]) {
      const d = root + reach * t * t, y = (h + .044) * t - .044;
      const k = point(d, y, -.004, 0xb87b37, .31 + .65 * t);
      point(d, y, .004, 0xe2b468, .31 + .65 * t);
      if (t) g.strip(prev, k);
      if (t === .58) {
        const flag = point(d - .095, y + .154, -.017, 0xc98d42);
        point(d - .09, y + .169, .017, 0x997038);
        point(d - .212, y + .152, .024, 0xc49a53);
        g.indices.push(k, flag, flag + 1, flag, flag + 1, flag + 2);
      }
      prev = k;
    }

    // The rachis curls under the weight of the ear. Stagger the two rows
    // of husks and let the fine awns carry on past their tips.
    const ear = (t: number, u: number, ridge: number, tone: number) =>
      point(root + reach + t * (.043 + .086 * t) + ridge, h + t * (.215 - .072 * t), u, tone);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, d = j % 2 ? 1 : -1, w = .006 + .011 * Math.sin(Math.PI * t);
      const k = ear(t, -.88 * w + .003 * d, 0, d > 0 ? 0xba7331 : 0xe2ab59);
      ear(t + .018, 0, .012, d > 0 ? 0xf4cd80 : 0xe6ac57);
      ear(t, .88 * w + .003 * d, 0, d > 0 ? 0xda9a46 : 0xb57932);
      if (j) {
        g.strip(prev, k);
        g.strip(prev + 1, k + 1);
      }
      if (high && j > 1) g.indices.push(k + 1, k + 1 + d, ear(t + .27, .029 * d, -.012, 0xf7d788));
      prev = k;
    }
  }
  return g.finish();
}

export function blades(high: boolean) {
  const g = plant(), random = seed(8443);
  const tones = [0x67883d, 0x537f38, 0x83a643, 0x44722e, 0x9a9d4b];
  for (let i = 0; i < (high ? 9 : 7); i++) {
    const a = i * 2.4, s = Math.sin(a), c = Math.cos(a), age = random();
    const h = .46 - .28 * age, reach = .086 + .25 * age, root = .12 * random();
    const w = (.004 + .005 * random()) * (high ? 1 : 1.28), twist = .94 * (random() - .5);
    const tone = tones[i % tones.length];
    function row(t: number) {
      const r = root + reach * (.15 * t + .85 * t * t), y = -.027 + h * t + .46 * age * t * (1 - t);
      const u = t === 1 ? 0 : w * (1 - .58 * t), x = s * r + twist * t * .13, z = c * r;
      const k = g.vertex(x - c * u, y + twist * u, z + s * u, tone, .28 + 1.02 * t, s, c);
      if (u) g.vertex(x + c * u, y - twist * u, z - s * u, tone, .17 + .96 * t, .56 * s, .56 * c);
      return k;
    }
    let prev = row(0);
    for (const t of high ? [.43, .77] : [.58]) {
      const k = row(t);
      g.strip(prev, k);
      prev = k;
    }
    g.indices.push(prev, prev + 1, row(1));
  }
  return g.finish();
}

export function flower(high: boolean, poppy: boolean) {
  const g = plant(), h = poppy ? .63 : .51;
  for (const axis of [0, 1]) {
    let prev = -1;
    for (const t of [0, .63, 1]) {
      const k = g.vertex(.076 * t * t - axis * .0035, h * t - .02, .03 * t - (1 - axis) * .0035,
        0x627631, .5 + t);
      g.vertex(.076 * t * t + axis * .0035, h * t - .02, .03 * t + (1 - axis) * .0035, 0x839240);
      if (prev >= 0) g.strip(prev, k);
      prev = k;
    }
  }
  for (const d of [-1, 1]) {
    const t = .43 + .1 * d, x = .048 * t, y = h * t - .02, z = .03 * t;
    const k = g.vertex(x, y, z, 0x46532a);
    g.vertex(x + d * .067, y + .046, z + .028, 0x779045);
    g.vertex(x + d * .072, y + .056, z - .019, 0x597235);
    g.vertex(x + d * .139, y + .096, z + .008, 0x9cab56);
    g.strip(k, k + 2);
  }
  function head(a: number, r: number, lift: number, tone: number, gain = 1) {
    const x = r * Math.sin(a), z = r * Math.cos(a);
    return g.vertex(.076 + x, h - .02 + lift + .55 * x - .2 * z, .03 + z, tone, gain, -.54 - x * 7, .21 - z * 7);
  }
  const n = poppy ? 5 : high ? 12 : 8, cuts = poppy && high ? 4 : 2;
  const heart = head(0, 0, .012, poppy ? 0x433026 : 0xffd143);
  for (let i = 0; i < n; i++) {
    const a = turn * i / n, r = (poppy ? .053 : .042) * (1 + .09 * Math.sin(4 * i));
    const root = head(a, .009, .004, poppy ? 0x391625 : 0xee9e31);
    const tone = poppy ? i % 2 ? 0xe93216 : 0xca2015 : 0xfff8db;
    let prev = -1;
    for (let j = 0; j <= cuts; j++) {
      const u = 2 * j / cuts - 1, rise = poppy ? .023 + .011 * u * u + .007 * Math.sin(i) : .003 * Math.cos(i);
      const k = head(a + u * 3.56 / n, r * (1 - .26 * u * u), rise, tone, 1.28 - .31 * u);
      if (j) g.indices.push(root, prev, k);
      prev = k;
    }
    g.indices.push(heart, root, i + 1 < n ? root + cuts + 2 : heart + 1);
  }
  return g.finish();
}

export function bracken(high: boolean) {
  const g = plant(), random = seed(292), steps = high ? 7 : 5;
  for (let i = 0; i < (high ? 8 : 6); i++) {
    const a = 2.4 * i, s = Math.sin(a), c = Math.cos(a), age = random();
    const r = .17 + .31 * age, h = .58 - .41 * age, tone = i % 2 ? 0x63803d : 0x527744;
    function leaf(t: number, u: number, lift: number, light: number) {
      const d = r * t, y = h * t + .91 * age * t * (1 - t) - .046;
      return g.vertex(s * d + c * u, y + lift, c * d - s * u, tone, light, s * t + u * 3, c * t - u * 3);
    }
    let prev = -1;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, k = leaf(t, -.004, 0, .44 + t);
      leaf(t, .004, 0, .4 + t);
      if (j) g.strip(prev, k);
      prev = k;
      if (!j || j === steps) continue;
      const width = .13 * Math.sin(2.98 * t ** .74), light = .33 + t;
      for (const side of [-1, 1]) {
        const u = width * side, root = side < 0 ? k : k + 1;
        const left = leaf(t + .014, u * .52, .017, light * .75);
        const right = leaf(t + .136, u * .54, .023, light);
        const tip = leaf(t + .174, u, -.003, light * 1.33);
        g.indices.push(root, left, right, right, left, tip);
      }
    }
  }
  return g.finish();
}
