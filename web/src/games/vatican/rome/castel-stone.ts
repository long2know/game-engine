import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { plaque, point, relief, sides, stem, workshop } from '../piazza-stone';

export const south = -Math.PI / 2, turn = Math.PI * 2;

// Eight-metre repeats. The brick skin stops at the two white belts; below
// them the lost facing of the mausoleum exposes a much rougher aggregate.
function courses(high: boolean, kind: 'brick' | 'aggregate' | 'travertine') {
  const brick = kind === 'brick', raw = kind === 'aggregate';
  const tints = brick ? ['#ac7958', '#b38460', '#b58a65', '#ad7f58', '#a37756', '#bc926b']
    : raw ? ['#705d4e', '#988268', '#a09079', '#807260', '#695b4e', '#ae9273']
      : ['#caba9f', '#d6c6ae', '#d4c8b2', '#c6b69d', '#d7c7ad', '#c4b7a5'];
  const size = (high ? 1024 : 512) / (raw ? 2 : 1), width = raw ? 4096 : 1024;
  const stone = plaque(`Sant’Angelo / ${kind}`, size * width / 1024, size, c => {
    let seed = 139;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    c.scale(size / 1024, size / 1024);
    c.fillStyle = brick ? '#bf9c7a' : raw ? '#534334' : '#8a7c6b';
    c.fillRect(0, 0, width, 1024);
    const rows = brick ? 64 : raw ? 19 : 16;
    const h = 1024 / rows;
    for (let j = 0; j < rows; j++) {
      const cols = (brick ? 19 : raw ? 37 : 5) + Math.floor((raw ? 32 : brick ? 10 : 5) * random());
      const w = width / cols;
      for (let i = 0; i < cols; i++) {
        const x = (i + j % 2 * .5) * w, y = j * h;
        const tint = tints[Math.floor(tints.length * random())];
        const chip = raw ? h * (.12 + .31 * random()) : (brick ? 3 : 6) * random();
        const a = raw ? 1.47 * chip : chip, b = random() * chip;
        for (const u of i === cols - 1 ? [x, x - width] : [x]) {
          c.fillStyle = tint;
          c.beginPath();
          c.moveTo(u, y + a); c.lineTo(u + chip, y + 1);
          c.lineTo(u + w - b - 1, y + 1); c.lineTo(u + w - 1, y + b + 1);
          c.lineTo(u + w - 1, y + h - a); c.lineTo(u + w - b - 1, y + h);
          c.lineTo(u + 1, y + h - b); c.fill();
          c.fillStyle = raw ? '#32261f33' : '#48312055';
          c.fillRect(u + 1, y + h - 2, w - 2, 2);
          c.fillStyle = '#fff0c638';
          c.fillRect(u + chip, y + 1, w - b - chip - 1, 1.4);
        }
      }
    }
    const noise = document.createElement('canvas');
    noise.width = noise.height = 96;
    const grain = brush(noise);
    for (let j = 0; j < 96; j++) for (let i = 0; i < 96; i++) {
      grain.fillStyle = random() < .49 ? '#4c3826' : '#e7d5b9';
      grain.fillRect(i, j, 1, 1);
    }
    c.globalAlpha = raw ? .153 : .071;
    for (const scale of [16, 48, 96]) c.drawImage(noise, 0, 0, scale, scale, 0, 0, width, 1024);
    c.globalAlpha = 1;
    if (raw) for (let i = 0; i < 730; i++) {
      const x = random() * (width - 32), y = random() * 998, r = 3 + 21 * random();
      c.fillStyle = '#e4cfad66';
      c.fillRect(x, y + r, r, 4);
      c.fillStyle = '#322d29be';
      c.fillRect(x, y, r, r);
    }
    for (let j = 0; j < (raw ? 138 : 46); j++) {
      const x = width * random(), y = random() * 762, w = 7 + 51 * random();
      const stain = c.createLinearGradient(0, y, 0, y + 224);
      stain.addColorStop(0, '#44342b00');
      stain.addColorStop(.25, raw ? '#45342549' : '#4933271f');
      stain.addColorStop(1, '#44342b00');
      c.fillStyle = stain;
      c.fillRect(x, y, w, 225);
    }
  });
  stone.map!.wrapS = stone.map!.wrapT = THREE.RepeatWrapping;
  stone.bumpMap = stone.map;
  stone.bumpScale = raw ? .17 : brick ? .034 : .052;
  stone.userData = { finish: 'plaster' };
  stone.alphaTest = 0;
  return stone;
}

function renderCoat() {
  const coat = plaque('Castel / intonaco', 1024, 256, c => {
    c.fillStyle = '#c9a87f'; c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 211; i++) {
      const x = i * 449 % 1024, h = 34 + i ** 2 % 103;
      const stain = c.createLinearGradient(x, 0, x, h);
      stain.addColorStop(0, '#5438253a'); stain.addColorStop(.38, '#7d553717');
      stain.addColorStop(1, '#704e3400');
      c.fillStyle = stain;
      c.fillRect(x, 0, 5 + i % 15, h);
      c.fillStyle = '#76513766';
      c.fillRect(x, 10 + i ** 2 % 236, 1 + i % 6, 2 + i % 3);
    }
    // Gaps in the coat expose the actual bonded brick behind it.
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#fff';
    for (let x = 0; x < 1024; x += 2) {
      const r = 4 + 14 * Math.sin(.033 * x) + 11 * Math.sin(.071 * x) + 5 * Math.cos(.37 * x);
      if (r <= 0) continue;
      c.beginPath();
      c.ellipse(x, 257, 3, r, .154 * Math.sin(.615 * x), 0, turn);
      c.fill();
    }
  });
  coat.map!.wrapS = THREE.RepeatWrapping;
  coat.userData.finish = 'plaster';
  return coat;
}

export async function masons(s: Studio, pause?: () => Promise<void>) {
  const yard = workshop(s);
  const folds = s.finish('marble', '#ddd1ba').clone();
  folds.side = THREE.DoubleSide;
  const terra = s.finish('plaster', '#b18263').clone();
  terra.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', /* glsl */`
      #include <color_fragment>
      vec3 p = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
      vec2 wall = vec2(p.x - p.z, p.y);
      vec4 rain = texture2D(strata, wall * vec2(.39, .078));
      float patches = texture2D(mineral, wall * .42).r;
      float foot = 1. - smoothstep(37.15, 37.31 + .24 * rain.g, p.y);
      float streak = smoothstep(.46, .71, rain.b + .12 * patches) * smoothstep(36.5, 38.1, p.y);
      float chip = smoothstep(.63, .83, patches + .14 * rain.a + .17 * foot);
      diffuseColor.rgb *= (1. + .4 * (patches - .5)) * (1. - .21 * streak - .51 * foot);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.18, .129, .084), chip * .68);
    `);
  };
  const coat = renderCoat(), brick = courses(s.high, 'brick');
  await pause?.();
  const core = courses(s.high, 'aggregate');
  await pause?.();
  return {
    ...yard,
    m: {
      ...yard.m, coat, brick, core,
      ashlar: courses(s.high, 'travertine'), chalk: s.finish('plaster', '#e5d5b9'),
      terra, worn: s.finish('plaster', '#99816a'),
      soffit: s.finish('plaster', '#735342'), dark: s.finish('plaster', '#3d332d'),
      void: s.finish('plaster', '#241e1a'), verdigris: s.finish('bronze', '#568478'),
      marble: s.finish('marble', '#eae1d0'), folds, patina: s.finish('bronze', '#3e675c'),
    },
  };
}
export type Masons = Awaited<ReturnType<typeof masons>>;

export function circuit(r: number, [x, z]: Vec2 = [0, 0]) {
  return (u: number, y: number, d = 0): Vec3 =>
    [x - (r + d) * Math.cos(u / r), y, z + (r + d) * Math.sin(u / r)];
}

export function drum({ b }: Masons, mat: THREE.Material, [x, z]: Vec2,
  base: number, top: number, r: number, lip = r, n = 64) {
  const wall = new THREE.CylinderGeometry(lip, r, top - base, n, 1, true);
  const uv = wall.getAttribute('uv'), count = Math.round(turn * r / 8);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * count, uv.getY(i) * (top - base) / 8);
  b.add(mat, wall, [x, (base + top) / 2, z]);
}

// Run the same projecting arcade around the round drum and straight curtain
// walls. Each tooth recedes into the wall below its arched soffit.
export function corbels({ b, m, s }: Masons, p: ReturnType<typeof point>, length: number, count: number,
  top: number, h: number, depth: number) {
  const outline = s.high ? [[0, 1], [.055, .33], [.165, .19], [.365, .135], [.565, .19], [.675, .33], [.73, 1]]
    : [[0, 1], [.055, .28], [.365, .135], [.675, .28], [.73, 1]];
  const n = count * outline.length;
  const vertex = (u: number, v: number, front: boolean) => {
    const k = Math.round(n * u), [offset, dip] = outline[k % outline.length];
    const along = (Math.floor(k / outline.length) + offset) * length / count - length / 2;
    const out = dip === 1 ? .07 : depth;
    return p(along, top - h * dip * (front ? 1 - v : 1), front ? out + v * (depth - out) : v * out);
  };
  b.add(m.terra, sheet(n, 1, (u, v) => vertex(u, v, true)));
  b.add(m.soffit, sheet(n, 1, (u, v) => vertex(u, v, false)));
  b.add(m.dark, sheet(count, 1, (u, v) => p(length * (u - .5), top - h * (1 - v), .035)));
}

export function arms({ b, m }: Masons, at: Vec3, yaw: number, size: number) {
  const face = point(at, yaw);
  const p = (x: number, y: number, d: number) => face(x * size, y * size, d * size);
  for (const sign of sides) {
    stem(b, m.limestone, p(-.29 * sign, -.32, .05), p(.39 * sign, .29, .05), size * .028);
    b.add(m.sand, new THREE.TorusGeometry(.07 * size, .025 * size, 4, 9).rotateY(yaw),
      p(-.32 * sign, -.35, .058));
    b.box(m.chalk, p(.355 * sign, .22, .06), [.13 * size, .096 * size, .09 * size], 0, yaw);
  }
  const shield: Vec2[] = [[-.22, .2], [0, .245], [.22, .2], [.19, -.085], [.11, -.21],
    [0, -.29], [-.11, -.21], [-.19, -.085]];
  relief(b, m.chalk, p(0, 0, .073), shield.map(([x, y]) => [x * size, y * size]), .069 * size, yaw);
  for (let i = 0; i < 6; i++) {
    const a = i * turn / 6;
    b.add(m.limestone, new THREE.OctahedronGeometry(.053 * size), p(.129 * Math.sin(a), .15 * Math.cos(a), .146));
  }
  for (let j = 0; j < 3; j++) b.box(m.limestone, p(0, .27 + j * .064, .11),
    [(.258 - .053 * j) * size, .061 * size, .104 * size], 0, yaw);
}
