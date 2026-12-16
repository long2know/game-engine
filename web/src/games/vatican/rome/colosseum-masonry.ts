import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { line, oval, seed, type Brush } from '../museums-paint';
import type { CommonSurfaces } from '../surfaces';

function paint(name: string, size: number, high: boolean, draw: (c: Brush) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = high ? size : size / 2;
  const c = brush(canvas);
  c.scale(canvas.width / 512, canvas.width / 512);
  draw(c);
  const map = new THREE.CanvasTexture(canvas);
  map.name = `Colosseo / ${name}`;
  map.wrapT = map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = high ? 4 : 2;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Large travertine blocks, long thin Roman bricks, and the exposed aggregate of
// the stripped vaults. The dark, gouged-out cramp sockets belong to the stone.
function courses(c: Brush, rows: number, sockets = false) {
  const random = seed(2392 + rows), brick = rows > 10;
  c.fillStyle = brick ? '#c8b69d' : '#807266';
  c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < rows; j++) {
    const h = 512 / rows, y = j * h;
    for (let x = -random() * 100; x < 512;) {
      const w = (.65 + random() * .71) * (brick ? 42 : 119);
      const v = random();
      c.fillStyle = brick ? `rgb(${196 + v * 50},${171 + v * 62},${149 + v * 68})`
        : `rgb(${214 + v * 40},${204 + v * 45},${193 + v * 48})`;
      c.fillRect(x, y, w - .95, h - 1.1);
      c.fillStyle = '#fff6d977';
      c.fillRect(x + 1, y, w - 1.5, 1.35);
      c.fillStyle = '#61382047';
      c.fillRect(x, y + h - 1.9, w - .75, 1.2);
      x += w;
    }
  }
  for (let i = 0; i < (rows ? 5800 : 10600); i++) {
    const x = random() * 512, y = random() * 512, r = 1 + random() ** 5 * (rows ? 6 : 8.4);
    const color = rows ? (random() < .55 ? '#4c382921' : '#fff4c32e')
      : ['#d9c5a9', '#b3a590', '#d3b59e', '#927c64', '#ebdbbc'][i % 5];
    oval(c, x, y, r, r * (.22 + .65 * random()), color, (random() - .5) * 2.5);
  }
  // Combine broad washes of water damage with sharper pockmarks. Stamp the
  // edges into the neighbouring tile as well to avoid a visible grid.
  for (let i = 0; i < (rows === 8 && !sockets ? 140 : 340); i++) {
    const x = random() * 512, y = random() * 512;
    const rw = 2 + 26 * random() ** 2, rh = 2 + 70 * random(), color = i % 3 ? '#42392917' : '#fff4ce28';
    oval(c, x, y, rw, rh, color);
    if (x < rw || x + rw > 512) oval(c, x < rw ? x + 512 : x - 512, y, rw, rh, color);
    if (y < rh || y + rh > 512) oval(c, x, y < rh ? y + 512 : y - 512, rw, rh, color);
  }
  if (sockets) for (let i = 0; i < 47; i++) {
    const x = 12 + 488 * random(), y = i % 3 ? 5 + 64 * (i % 8) : 8 + random() * 494;
    const r = 1.8 + random() ** 2 * 6.4;
    for (let k = 0; k < 15; k++) {
      const d = random() - .5;
      oval(c, x + d * 3.6 * r, y + 1.7 * r * (random() - .3), r * random(),
        r * random() * 2.4, '#59483920', d * 1.61);
    }
    line(c, [[x - r, y], [x - .76 * r, y - r], [x + r, y - .2 * r], [x + r * .6, y + r * .58],
      [x - .7 * r, y + r * .47]], '#6e5540', 1.1, '#3c3026');
    line(c, [[x + r * .6, y + r * .67], [x - .72 * r, y + r * .61]], '#f8e5bd', 1.24);
  }
}

// The small ochre mural seen on the return walk: a bird's-eye walled city,
// nested courts, three crosses, and patches of exposed masonry in the lunette.
function jerusalem(c: Brush) {
  const random = seed(1675);
  c.beginPath();
  c.arc(256, 212, 209, Math.PI, Math.PI * 2);
  c.lineTo(465, 504);
  c.quadraticCurveTo(256, 452, 47, 504);
  c.clip();
  c.fillStyle = '#b59d82';
  c.fillRect(0, 0, 512, 512);
  c.save();
  c.transform(1, -.04, -.087, 1, 6, 10);
  c.strokeStyle = '#80583c';
  c.lineWidth = 2;
  for (const margin of [0, 6]) c.strokeRect(107 + margin, 141 + margin, 285 - 2 * margin, 218 - 2 * margin);
  for (let j = 0; j < 10; j++) for (let i = 0; i < 14; i++) {
    if ((i > 6 && j < 5) || i === 4 || j === 5 || random() > .89) continue;
    const x = 122 + 18.5 * i + 4 * random(), y = 153 + j * 19 + 6 * random();
    const w = 7 + 11 * random(), h = 6 + random() * 15;
    c.fillStyle = '#d6c49b';
    c.fillRect(x, y, w, h);
    c.strokeRect(x, y, w, h);
    line(c, [[x - 1, y], [x + w * .3, y - 5], [x + w, y]], '#805938', 1, '#9b734a');
    c.fillStyle = '#61442e';
    c.fillRect(x + w / 2 - 2, y + h - 5, 3, 5);
  }
  for (let k = 0; k < 28; k += 7) c.strokeRect(259 + k, 154 + k, 115 - 2 * k, 83 - 2 * k);
  for (let i = 0; i < 24; i++) {
    c.fillStyle = '#b08b50';
    c.fillRect(259 + i * 5, 149, 3, 12);
    c.fillRect(108 + i * 12, 352, 4, 11);
  }
  c.restore();
  c.fillStyle = '#513625';
  for (const x of [64, 81, 98]) {
    c.fillRect(x - 1.7, 317, 3.5, 40);
    c.fillRect(x - 7, 327, 14, 3.5);
  }
  for (let j = 1; j < 15; j++) for (let i = 0; i < 16; i++) {
    const x = 110 + i * 17 + j % 2 * 8;
    if ((x - 257) ** 2 + (7 * j - 56) ** 2 * 4 < 17500 + random() * 2300) {
      c.fillStyle = random() < .75 ? '#916e58' : '#ac8567';
      c.fillRect(x, 32 + 7 * j, 16, 5.7);
    }
  }
  for (let i = 0; i < 4700; i++)
    oval(c, random() * 512, random() * 512, random() ** 3 * 19, random() * 12, i % 3 ? '#dac9ab43' : '#39291c26');
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 180; i++) {
    const t = Math.PI + i * Math.PI / 180;
    oval(c, 256 + 216 * Math.cos(t), 212 + 219 * Math.sin(t), random() * 21, 19 * random(), '#000a');
    oval(c, 465 - (i % 2) * 418, 215 + i * 1.6, 18 * random(), 19 * random(), '#000a');
  }
  c.globalCompositeOperation = 'source-over';
}

async function palette(high: boolean, art: CommonSurfaces, pause?: () => Promise<void>) {
  function surface(name: string, length: number, map?: THREE.Texture, relief = .035, masked = false) {
    const material = new THREE.MeshStandardMaterial({
      name: `Colosseo / ${name}`, vertexColors: true, roughness: .93, side: THREE.DoubleSide,
      map: map ?? null, bumpMap: high && !masked ? map ?? art.plaster : null, bumpScale: relief, alphaTest: masked ? .47 : 0,
    });
    material.userData.finish = masked ? 'paint' : 'plaster';
    return (color: string) => ({ material, length, color: new THREE.Color(color) });
  }
  const stone = surface('Travertino', 7.2, paint('Travertino', 1024, high, c => courses(c, 8, true)), .065);
  await pause?.();
  const flags = surface('Lastre', 6.4, paint('Lastre', 512, high, c => courses(c, 8)), .03);
  await pause?.();
  const brick = surface('Laterizio', 4, paint('Laterizio', 512, high, c => courses(c, 40)));
  await pause?.();
  const rubble = surface('Cementizio', 3.5, paint('Cementizio', 512, high, c => courses(c, 0)), .09);
  await pause?.();
  const plain = surface('Finiture', 2.1, undefined, .008);
  const grille = surface('Cancellate', 1, paint('Cancellate', 512, high, c => {
    for (let x = 8; x < 512; x += 16) {
      c.fillStyle = '#343d39';
      c.fillRect(x - 2.7, 8, 5.4, 504);
      c.fillStyle = '#828170';
      c.fillRect(x - 2.7, 9, 1.5, 503);
      line(c, [[x - 4.3, 15], [x, 0], [x + 4.3, 15]], '#364033', 1, '#51574a');
    }
    for (const y of [33, 204, 411, 487]) {
      c.fillStyle = '#292f2a';
      c.fillRect(0, y, 512, 7);
      c.fillStyle = '#776857';
      c.fillRect(0, y, 512, 1.3);
    }
  }), 0, true);
  const lettering = surface('Fornici', 1, paint('Fornici', 512, high, c => {
    c.font = 'bold 26px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let n = 23; n <= 54; n++) {
      const tens = ['', 'X', 'XX', 'XXX', 'XL', 'L'][Math.floor(n / 10)];
      const number = tens + ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][n % 10];
      const x = n % 2 * 256 + 128, y = Math.floor((n - 23) / 2) * 32 + 16;
      c.fillStyle = '#f9e7c4';
      c.fillText(number, x, y + 1.35);
      c.fillStyle = '#63422e';
      c.fillText(number, x, y);
    }
  }), 0, true);
  const tablets = surface('Speroni', 1, paint('Speroni', 512, high, c => {
    c.fillStyle = '#e5d7bf';
    c.fillRect(0, 0, 512, 512);
    c.textAlign = 'center';
    c.fillStyle = '#725944';
    for (const [y, text, size] of [[38, 'AMPHITHEATRVM · FLAVIVM', 21], [77, 'PORTA · TRIVMPHALIS', 17],
      [142, 'LEO · XII · PONT · MAX', 34], [213, 'MDCCCXXVI', 19],
      [373, 'PIVS · VII · P · M', 46], [438, 'ANNO · VII', 34]] as const) {
      c.font = `bold ${size}px Georgia, serif`;
      c.fillText(text, 256, y, 474);
    }
  }));
  const mural = surface('Gerusalemme', 1, paint('Gerusalemme', 512, high, jerusalem), 0, true);
  return {
    stone: stone('#edddc5'), umber: stone('#bc9c84'), pale: stone('#ffefd7'),
    brick: brick('#d6b297'), repair: brick('#e3c6a9'), russet: brick('#b39a85'),
    core: rubble('#b8a589'), tuff: rubble('#948471'), moss: rubble('#788047'),
    trim: plain('#ddc8aa'), marble: plain('#e8ddcd'), iron: plain('#494846'), oak: plain('#886245'),
    grille: grille('#faf8fc'), lettering: lettering('#ffffff'), tablets: tablets('#ffffff'),
    flags: flags('#e6dbc9'), mural: mural('#fff3dd'),
  };
}

type Palette = Awaited<ReturnType<typeof palette>>;
export type Tone = Palette['stone'];
type Quad = [Vec3, Vec3, Vec3, Vec3];
type Batch = { coords: number[]; colors: number[]; uv: number[]; indices: number[] };

// Bay zero is the Porta Triumphalis. The second harmonic evens out the bay
// widths around the 188 x 156 m ellipse. Depth increases towards the arena.
export function rim(i: number, depth: number, y = 0): Vec3 {
  const u = Math.PI * i / 40, t = u + .046 * Math.sin(2 * u);
  return [(78 - depth) * Math.sin(t), y, -(94 - depth) * Math.cos(t)];
}

export function span(a: Vec3, b: Vec3) {
  const x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
  const w = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const c = (b[0] - a[0]) / w, s = (a[2] - b[2]) / w;
  return { w, yaw: Math.atan2(s, c), p: (u: number, y: number, d = 0): Vec3 =>
    [x + c * u + s * d, y, z - s * u + c * d] };
}

export type Frame = ReturnType<typeof span>;
export const bay = (i: number, d = 0) => span(rim(i - .5, d), rim(i + .5, d));
export const axis = span([-1, 0, 0], [1, 0, 0]);
export const sides = [-1, 1];

// Emit indexed, hard-edged faces directly: one draw per finish in a section,
// without allocating a BufferGeometry and normals for every stone or voussoir.
export class Masonry {
  readonly random = seed(80);
  private readonly sheets = new Map<THREE.Material, Batch>();
  private serial = 0;

  private constructor(readonly studio: Studio, readonly m: Palette) {}

  static async create(studio: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
    return new Masonry(studio, await palette(studio.high, art, pause));
  }

  quad(t: Tone, a: Vec3, b: Vec3, c: Vec3, d: Vec3, light = 1, foot = 1,
    crop?: [number, number, number, number]) {
    let sheet = this.sheets.get(t.material);
    if (!sheet) {
      sheet = { coords: [], colors: [], uv: [], indices: [] };
      this.sheets.set(t.material, sheet);
    }
    const { coords, colors, uv, indices } = sheet, start = coords.length / 3;
    const dx = b[0] - a[0], dz = b[2] - a[2], length = Math.hypot(dx, dz);
    const flat = !length || Math.abs(dx * (d[2] - a[2]) - dz * (d[0] - a[0])) >
      length * Math.abs(d[1] - a[1]);
    const pts = [a, b, c, d];
    for (let j = 0; j < 4; j++) {
      const [x, y, z] = pts[j];
      const weather = .92 + .087 * Math.sin(.51 * x + .54 * z + .12 * y) + .064 * Math.sin(.91 * z - x - .35 * y);
      const k = (j < 2 ? foot : 1) * light * weather * 255;
      coords.push(x, y, z);
      colors.push(Math.min(255, t.color.r * k), Math.min(255, t.color.g * k), Math.min(255, t.color.b * k));
      if (crop) uv.push(crop[j === 1 || j === 2 ? 2 : 0], crop[j < 2 ? 1 : 3]);
      else if (flat) uv.push(x / t.length, z / t.length);
      else uv.push((x * dx + z * dz) / (length * t.length), y / t.length);
    }
    indices.push(start, start + 1, start + 2, start + 2, start + 3, start);
  }

  prism(t: Tone, base: Quad, cap: Quad, light = 1, foot = .84) {
    this.quad(t, ...base, light * .53);
    this.quad(t, cap[3], cap[2], cap[1], cap[0], light);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      this.quad(t, base[k], base[j], cap[j], cap[k], light, foot);
    }
  }

  block(t: Tone, { p }: Frame, x: number, y: number, d: number, w: number, h: number, depth: number,
    light = 1, foot = .85) {
    const ring = (v: number): Quad => [p(x - w / 2, v, d - depth / 2), p(x + w / 2, v, d - depth / 2),
      p(x + w / 2, v, d + depth / 2), p(x - w / 2, v, d + depth / 2)];
    this.prism(t, ring(y - h / 2), ring(y + h / 2), light, foot);
  }

  course(t: Tone, i: number, outer: number, inner: number, bottom: number, top: number, light = 1) {
    const edge = (y: number): Quad => [rim(i - .5, outer, y), rim(i + .5, outer, y),
      rim(i + .5, inner, y), rim(i - .5, inner, y)];
    this.prism(t, edge(bottom), edge(top), light);
  }

  solid(name: string, f: Frame, x: number, y: number, d: number, w: number, h: number, depth: number, step = false) {
    this.studio.solid(`Colosseo / ${name} ${++this.serial}`, f.p(x, y, d), [w, h, depth], f.yaw, step);
  }

  arch(t: Tone, f: Frame, base: number, spring: number, top: number, r: number, depth: number,
    ring?: Tone, light = 1) {
    const { p, w } = f, n = (this.studio.high ? 9 : 6) + (ring ? 5 : 0);
    for (const sign of sides)
      this.block(t, f, sign * (w / 2 + r) / 2, (top + base) / 2, depth / 2,
        w / 2 - r + .032, top - base, depth, light, .65);
    const arc = (k: number, d: number, extra = 0) => {
      const a = k * Math.PI / n;
      return p(-(r + extra) * Math.cos(a), spring + (r + extra) * Math.sin(a), d);
    };
    for (let j = 0; j < n; j++) {
      const l = -r * Math.cos(j * Math.PI / n), u = -r * Math.cos((j + 1) * Math.PI / n);
      this.quad(t, arc(j + 1, 0), arc(j, 0), p(l, top), p(u, top), light);
      this.quad(t, arc(j, depth), arc(j + 1, depth), p(u, top, depth), p(l, top, depth), light * .9);
      this.quad(t, arc(j, 0), arc(j + 1, 0), arc(j + 1, depth), arc(j, depth), light * .42, 1.5);
      if (!ring) continue;
      const z = -.135 - .09 * this.random(), extra = .36 + .07 * this.random();
      this.quad(ring, arc(j + 1, z), arc(j, z), arc(j, z, extra), arc(j + 1, z, extra),
        light * (.71 + this.random() * .44));
      this.quad(ring, arc(j, z), arc(j + 1, z), arc(j + 1, .015), arc(j, .015), light * .72);
      this.quad(ring, arc(j, z, extra), arc(j + 1, z, extra), arc(j + 1, 0, extra), arc(j, 0, extra), light);
    }
    this.quad(t, p(-r, top, depth), p(r, top, depth), p(r, top), p(-r, top), light);
  }

  finish(name: string) {
    for (const [mat, { coords, colors, uv, indices }] of this.sheets) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
      geometry.setAttribute('color', new THREE.Uint8BufferAttribute(colors, 3, true));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.name = `${mat.name} / ${name}`;
      mesh.castShadow = mesh.receiveShadow = true;
      this.studio.root.add(mesh);
    }
    this.sheets.clear();
  }
}
