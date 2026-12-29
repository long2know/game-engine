import * as THREE from 'three';

export const halfWidth = 80 / 3;
export const post = 9.25 / 3;
export const sunDirection = new THREE.Vector3(-.73, 1, .54);

export function randomStream(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function canvas(width: number, height: number) {
  const sheet = document.createElement('canvas');
  sheet.width = width;
  sheet.height = height;
  return sheet.getContext('2d')!;
}

export function print(ctx: CanvasRenderingContext2D, anisotropy = 4) {
  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

// The crest is painted from the same paths on the grass, fascia and video boards.
export function breaker(ctx: CanvasRenderingContext2D, x: number, y: number, width: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 200, width / 200);
  ctx.translate(-100, -70);
  const navy = '#08243a', foam = '#f4fff5', aqua = '#46dfcc', gold = '#ffca50';
  const wave = new Path2D(`M4 100 Q33 93 53 55 C77 4 126 -4 156 20 Q149 20 144 22
    C172 28 187 55 168 78 C173 51 130 45 120 68 Q113 89 145 92 Q172 93 196 72
    Q169 129 113 131 C71 131 50 106 17 117 L35 104 Z`);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 11;
  ctx.strokeStyle = navy;
  ctx.stroke(wave);
  ctx.lineWidth = 6;
  ctx.strokeStyle = foam;
  ctx.stroke(wave);
  ctx.fillStyle = navy;
  ctx.fill(wave);
  function paint(ink: string, path: string) {
    ctx.fillStyle = ink;
    ctx.fill(new Path2D(path));
  }
  paint('#007681', `M23 99 C62 87 55 34 119 25 Q89 47 100 76 Q108 100 144 100
    Q157 101 181 89 Q145 118 101 107 C76 102 62 89 23 99`);
  paint(aqua, `M30 97 C69 80 62 12 135 16 L122 22 Q165 21 170 55
    C150 31 110 37 91 71 Q91 59 101 45 Q83 51 67 77 L70 65 Q54 89 30 97`);
  paint(foam, `M63 56 Q82 16 126 17 L111 26 Q145 19 163 40 Q148 31 126 35
    L134 30 Q110 29 91 43 L97 32 Q78 38 63 56`);
  paint(foam, `M53 92 Q80 84 112 102 Q135 113 169 102 Q134 124 95 105 Q72 93 53 92`);
  paint(gold, 'M46 106 Q65 95 101 112 Q126 124 151 113 Q124 129 94 119 Q62 104 46 106');
  paint(navy, 'M141 47 L148 65 L166 70 L148 77 L141 95 L134 77 L116 70 L134 65 Z');
  paint(gold, 'M141 52 L146 67 L161 70 L146 74 L141 89 L136 74 L121 70 L136 67 Z');
  ctx.restore();
}

const type: Record<string, string> = {
  H: 'M0 0H24V39H56V0H80V100H56V61H24V100H0Z',
  A: 'M0 100L18 0H62L80 100H55L52 79H28L25 100ZM31 59H49L42 18H38Z',
  R: 'M0 0H64L80 15V48L66 61L82 100H55L41 65H24V100H0ZM24 20V45H52L56 41V24L52 20Z',
  B: 'M0 0H63L78 15V39L68 49L80 60V84L64 100H0ZM24 19V40H50L55 35V24L50 19ZM24 59V81H51L56 76V64L51 59Z',
  O: 'M17 0H63L80 17V83L63 100H17L0 83V17ZM29 21L24 26V74L29 79H51L56 74V26L51 21Z',
  T: 'M0 0H80V24H53V100H27V24H0Z',
  I: 'M6 0H74V21H53V79H74V100H6V79H27V21H6Z',
  D: 'M0 0H60L80 20V80L60 100H0ZM24 21V79H49L56 72V28L49 21Z',
  E: 'M0 0H80V21H24V39H68V60H24V79H80V100H0Z',
};

export function varsity(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.translate(x - w / 2, y - h / 2);
  ctx.scale(w / (94 * text.length - 14), h / 100);
  ctx.transform(1, 0, -.085, 1, 4.25, 0);
  ctx.lineJoin = 'bevel';
  for (const letter of text) {
    const glyph = new Path2D(type[letter]);
    ctx.translate(0, 5);
    ctx.strokeStyle = '#13bba9';
    ctx.lineWidth = 8;
    ctx.stroke(glyph);
    ctx.translate(0, -5);
    ctx.strokeStyle = '#ffc14c';
    ctx.stroke(glyph);
    ctx.strokeStyle = '#062032';
    ctx.lineWidth = 4.5;
    ctx.stroke(glyph);
    ctx.fillStyle = '#f8fff4';
    ctx.fill(glyph, 'evenodd');
    ctx.translate(94, 0);
  }
  ctx.restore();
}

const digits = [
  'M3 0H9L12 3V15L9 18H3L0 15V3ZM4 3L3 4V14L4 15H8L9 14V4L8 3Z',
  'M1 4L5 0H8V15H11V18H1V15H5V4L1 7Z',
  'M0 6V3L3 0H9L12 3V8L3 14V15H12V18H0V12L9 6.5V4L8 3H4L3 4V6Z',
  'M0 0H9L12 3V7L10 9L12 11V15L9 18H0V15H8L9 14V11.5L8 10.5H3V7.5H8L9 6.5V4L8 3H0Z',
  'M6 0H10V11H12V14H10V18H7V14H0V10ZM3 11H7V4Z',
  'M0 0H12V3H3V7H9L12 10V15L9 18H0V15H8L9 14V11L8 10H0Z',
  'M3 0H12V3H4L3 4V7H9L12 10V15L9 18H3L0 15V3ZM3 10V14L4 15H8L9 14V11L8 10Z',
  'M0 0H12V4L6 18H2L8 3H3V6H0Z',
  'M0 3L3 0H9L12 3V7L10 9L12 11V15L9 18H3L0 15V11L2 9L0 7ZM3 4V7L4 7.5H8L9 7V4L8 3H4ZM3 11V14L4 15H8L9 14V11L8 10.5H4Z',
  'M0 3L3 0H9L12 3V15L9 18H0V15H8L9 14V11H3L0 8ZM3 4V7L4 8H9V4L8 3H4Z',
];

export function jerseyAtlas() {
  const ctx = canvas(768, 960);
  const numbers = [17, 82, 33, 96, 58, 38, 14, 27, 84, 31, 97, 42, 53, 22, 61, 45, 99, 18,
    69, 81, 36, 85, 25, 95, 26, 76, 11, 39, 63, 57, 43, 19, 80, 93, 67, 21];
  const slot = (home: boolean, id: number) => 1 + id % numbers.length + (home ? numbers.length : 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 768, 960);
  for (const home of [true, false]) numbers.forEach((value, i) => {
    const k = slot(home, i);
    ctx.setTransform(1, 0, 0, 1, k % 8 * 96, Math.floor(k / 8) * 96);
    ctx.fillStyle = home ? '#083854' : '#fffefa';
    ctx.fillRect(0, 0, 96, 96);
    ctx.fillStyle = home ? '#f6ffff' : '#dc2c18';
    ctx.strokeStyle = home ? '#0de2cc' : '#8e1c20';
    ctx.textAlign = 'center';
    ctx.font = '900 8px sans-serif';
    ctx.fillText(home ? 'T I D E' : 'C O M E T S', 48, 19);
    ctx.translate(12, 24);
    ctx.scale(2.68, 3.12);
    ctx.lineWidth = .84;
    ctx.lineJoin = 'bevel';
    for (const digit of String(value)) {
      const glyph = new Path2D(digits[Number(digit)]);
      ctx.stroke(glyph);
      ctx.fill(glyph, 'evenodd');
      ctx.translate(15, 0);
    }
  });
  return { map: print(ctx, 2), slot };
}

function numeral(ctx: CanvasRenderingContext2D, x: number, side: number, college: boolean) {
  ctx.save();
  ctx.translate(x, side * (halfWidth - (college ? 8 : 13)));
  if (side < 0) ctx.rotate(Math.PI);
  ctx.scale(1 / 9, 1 / 9);
  ctx.translate(-14, -9);
  ctx.fill(new Path2D(digits[Math.min(x, 100 - x) / 10]), 'evenodd');
  ctx.translate(16, 0);
  ctx.fill(new Path2D(digits[0]), 'evenodd');
  if (x !== 50) {
    ctx.translate(-2, 0);
    ctx.scale(Math.sign(x - 50) * side, 1);
    ctx.fill(new Path2D('M15.5 3.75L24.214 6L15.5 8.25Z'));
  }
  ctx.restore();
}

function endZone(ctx: CanvasRenderingContext2D, side: number) {
  ctx.save();
  ctx.translate(50 + side * 55, 0);
  ctx.rotate(side * Math.PI / 2);
  ctx.beginPath();
  ctx.rect(-halfWidth, -5, halfWidth * 2, 10);
  ctx.clip();
  const ink = ctx.createLinearGradient(-halfWidth, -4, halfWidth, 6);
  ink.addColorStop(0, '#045461');
  ink.addColorStop(.45, '#09263d');
  ink.addColorStop(1, '#044950');
  ctx.fillStyle = ink;
  ctx.fillRect(-halfWidth, -5, 2 * halfWidth, 10);
  ctx.save();
  ctx.transform(1, 0, -.5, 1, 0, 0);
  for (let i = -32; i < 32; i += 2.8) {
    ctx.fillStyle = '#11abac1a';
    ctx.fillRect(i, -5, 1.35, 10);
    ctx.fillStyle = '#21d7bf23';
    ctx.fillRect(i + 1.48, -5, .1, 10);
  }
  ctx.restore();
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#29dcca';
    ctx.fillRect(-halfWidth, s * 4.50 - .085, 2 * halfWidth, .17);
    ctx.fillStyle = '#ebb04c';
    ctx.fillRect(-halfWidth, s * 4.22 - .05, 2 * halfWidth, .1);
    breaker(ctx, s * (side > 0 ? 20.3 : 22.7), 0, side > 0 ? 9 : 5.9);
  }
  varsity(ctx, side < 0 ? 'HARBOR' : 'TIDE', 0, -.13, side < 0 ? 37 : 28, 6.1);
  ctx.restore();
}

// Leave occasional blades showing through the stencil without moving its edges.
function fieldPaint(ctx: CanvasRenderingContext2D) {
  const tile = canvas(128, 128), random = randomStream(2107);
  const coat = tile.createImageData(128, 128);
  for (let i = 0; i < coat.data.length; i += 4) {
    coat.data[i] = 246;
    coat.data[i + 1] = 248;
    coat.data[i + 2] = 232;
    coat.data[i + 3] = 245 - 184 * random() ** 9;
  }
  tile.putImageData(coat, 0, 0);
  const paint = ctx.createPattern(tile.canvas, 'repeat')!;
  paint.setTransform({ a: 1 / 18, d: 1 / 18 });
  return paint;
}

function markings(ctx: CanvasRenderingContext2D, college: boolean, white: CanvasPattern) {
  const dash = college ? white : '#ffd64a', line = 1 / 9;
  const hash = college ? 20 / 3 : post;
  for (const s of [-1, 1]) {
    endZone(ctx, s);
    ctx.fillStyle = white;
    ctx.fillRect(-12, s * halfWidth, 124, s * 2);
    ctx.fillRect(50 + s * 60, -halfWidth, s * 2, halfWidth * 2);
    ctx.fillRect(50 + s * 50, -halfWidth, s * 2 * line, halfWidth * 2);
    ctx.fillRect(50 + s * (college ? 47 : 48) - line / 2, -1 / 3, line, 2 / 3);
    ctx.fillStyle = dash;
    for (let z = -31; z < 31; z++) ctx.fillRect(50 + s * 64, z, s * 2 * line, 2 / 3);
    for (const end of [-1, 1]) {
      for (let i = 0; i < 39; i++) {
        ctx.fillStyle = dash;
        ctx.fillRect(50 + end * (64 - i), s * (halfWidth + 5 + line), -end * 2 / 3, s * line * 2);
        if (i % 2) continue;
        ctx.fillStyle = white;
        ctx.fillRect(50 + end * (64 - i), s * (halfWidth + 4 + line), -end * 4 / 3, s * line);
      }
    }
    ctx.fillStyle = dash;
    ctx.fillRect(25, s * (halfWidth + 4), 50, s * line * 2);
    for (const x of [25, 75]) ctx.fillRect(x, s * (halfWidth + 4), line, s * 8);
  }
  breaker(ctx, 50, 0, 16);
  ctx.fillStyle = white;
  for (let x = 1; x < 100; x++) {
    if (x % 5 === 0) {
      ctx.fillRect(x - line / 2, -halfWidth + line, line, 2 * (halfWidth - line));
      for (const s of [-1, 1]) {
        ctx.fillRect(x - .25, s * hash, .5, s * line);
        if (x % 10 === 0) numeral(ctx, x, s, college);
      }
    } else {
      for (const s of [-1, 1]) {
        ctx.fillRect(x - line / 2, s * hash, line, s * 2 / 3);
        ctx.fillRect(x - line / 2, s * (halfWidth - line), line, -s * 2 / 3);
      }
    }
  }
}

function grass(ctx: CanvasRenderingContext2D) {
  const random = randomStream(4218);
  ctx.fillStyle = '#366e45';
  ctx.fillRect(-24, -42, 148, 84);
  for (let x = -10; x < 110; x += 5) {
    ctx.fillStyle = x % 10 ? '#508544' : '#407942';
    ctx.fillRect(x, -halfWidth, 5, 2 * halfWidth);
    // Four overlapping mower passes per band, with a darker wheel track.
    for (let i = 0; i < 4; i++) {
      const edge = x + i * 1.25;
      ctx.fillStyle = `rgba(184,202,102,${.055 * random()})`;
      ctx.fillRect(edge, -halfWidth, 1.31, 2 * halfWidth);
      ctx.fillStyle = '#17472c10';
      ctx.fillRect(edge + .08, -halfWidth, .086, 2 * halfWidth);
    }
  }
  const worn = ctx.createLinearGradient(0, -15, 0, 15);
  worn.addColorStop(0, '#c5964900');
  worn.addColorStop(.37, '#c596491c');
  worn.addColorStop(.63, '#c596491c');
  worn.addColorStop(1, '#c5964900');
  ctx.fillStyle = worn;
  ctx.fillRect(0, -15, 100, 30);
}

// Scrimmage chews up the middle; the other concentrations of foot traffic
// are the two team boxes. Keep the bruised nap visible even in distant mips.
function footTraffic(ctx: CanvasRenderingContext2D) {
  const random = randomStream(5317);
  function patch(color: string) {
    const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    wash.addColorStop(0, color + '50');
    wash.addColorStop(1, color + '00');
    return wash;
  }
  const thin = patch('#c6a15d'), pressed = patch('#17492b');
  for (let i = 0; i < 208; i++) {
    const bench = i >= 180, dry = random() < .64;
    const x = bench ? 25 + 50 * random() : -3 + 106 * random();
    const z = bench ? (i % 2 ? 1 : -1) * (28 + 8 * random())
      : i < 112 ? (random() + random() - 1) * 13 : (random() - .5) * 53;
    const spread = .58 + 1.42 * random();
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate((random() - .5) * 1.9);
    ctx.save();
    ctx.scale(1.85 * spread, spread);
    ctx.fillStyle = dry ? thin : pressed;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    for (let j = 0; j < 18; j++) {
      const u = (random() + random() - 1) * 2 * spread, v = (random() + random() - 1) * spread;
      const length = .07 + .39 * random() ** 2;
      ctx.fillStyle = dry ? '#67462058' : '#0d372849';
      ctx.fillRect(u, v, length, .042 + .049 * random());
      ctx.fillStyle = dry ? '#e8c57662' : '#c1cd7240';
      ctx.fillRect(u + .04, v - .034, length * .72, .046);
    }
    ctx.restore();
  }
}

export function grassGrain(ctx: CanvasRenderingContext2D, random: () => number) {
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'overlay';
  for (const size of [32, 112, 512]) {
    const grain = canvas(size * 2, size);
    const image = grain.createImageData(size * 2, size);
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = image.data[i + 1] = image.data[i + 2] = random() * 255;
      image.data[i + 3] = 255;
    }
    grain.putImageData(image, 0, 0);
    ctx.globalAlpha = size === 512 ? .078 : .045;
    ctx.drawImage(grain.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  ctx.restore();
}

function fibres() {
  const random = randomStream(117), pixels = new Uint8Array(512 * 512).fill(124);
  for (let i = 0; i < 87000; i++) {
    const x = 512 * random(), y = 512 * random(), lean = random() - .5;
    const length = 1 + random() * 3, ink = i % 2 ? 227 : 26;
    for (let j = 0; j < length; j++) {
      const k = ((x + lean * j) & 511) + ((y + j) & 511) * 512;
      pixels[k] = .52 * pixels[k] + .48 * ink;
    }
  }
  const tex = new THREE.DataTexture(pixels, 512, 512, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

export function grassSurface(scene: THREE.Scene, low: boolean, center = 50, depth = 84) {
  const scale = low ? 18 : 27;
  const ctx = canvas(148 * scale, depth * scale);
  ctx.setTransform(scale, 0, 0, scale, (74 - center) * scale, depth / 2 * scale);
  const map = print(ctx, low ? 4 : 8), detail = fibres();
  const material = new THREE.MeshLambertMaterial({ map });
  material.onBeforeCompile = shader => {
    shader.uniforms.fibres = { value: detail };
    shader.fragmentShader = 'uniform sampler2D fibres;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float grain = texture2D(fibres, vMapUv * vec2(21.5, 12.2)).r - .49;
      diffuseColor.rgb *= 1. + grain * vec3(1.13, .93, .83);
    `);
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(148, depth), material);
  ground.rotation.x = -Math.PI / 2;
  ground.position.x = center;
  ground.receiveShadow = !low;
  // Steep cameras can see underneath a cut-away tier, past the edge of the turf.
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(256, 208),
    new THREE.MeshBasicMaterial({ color: 0x15323e, toneMapped: false }));
  apron.rotation.x = ground.rotation.x;
  apron.position.set(center, -.12, 0);
  scene.add(ground, apron);
  return { ctx, map };
}

export function turf(scene: THREE.Scene, low: boolean, shade: (ctx: CanvasRenderingContext2D) => void) {
  const { ctx, map } = grassSurface(scene, low);
  const white = fieldPaint(ctx);
  let layout: boolean | undefined;
  function setLayout(college: boolean) {
    if (layout === college) return;
    layout = college;
    grass(ctx);
    markings(ctx, college, white);
    footTraffic(ctx);
    grassGrain(ctx, randomStream(5811));
    shade(ctx);
    map.needsUpdate = true;
  }
  setLayout(false);
  return setLayout;
}
