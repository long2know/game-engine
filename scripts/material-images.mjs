import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const source = 'art-source';
const assets = 'web/public/materials';
const previews = 'artifacts/review/materials';
mkdirSync(assets, { recursive: true });
mkdirSync(previews, { recursive: true });

const mix = (a, b, amount) => a + (b - a) * amount;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

function sample(image, x, y, channel) {
  const left = Math.floor(x), top = Math.floor(y);
  const right = Math.min(left + 1, image.width - 1), bottom = Math.min(top + 1, image.height - 1);
  const at = (col, row) => image.data[(row * image.width + col) * 4 + channel];
  return mix(mix(at(left, top), at(right, top), x - left),
    mix(at(left, bottom), at(right, bottom), x - left), y - top);
}

function wrapBlend(uv) {
  const t = clamp(Math.min(uv, 1 - uv) / .096, 0, 1);
  return .5 * (1 - t * t * (3 - 2 * t));
}

function tileable(input, side) {
  const square = Math.min(input.width, input.height) - 1;
  const x = (input.width - 1 - square) / 2, y = (input.height - 1 - square) / 2;
  const out = new PNG({ width: side, height: side });
  for (let row = 0; row < side; row++) {
    const v = row / (side - 1);
    const wy = wrapBlend(v);
    for (let col = 0; col < side; col++) {
      const u = col / (side - 1);
      const wx = wrapBlend(u);
      const pixel = (row * side + col) * 4;
      const m = x + square * u, n = y + square * v;
      const m2 = x + square * (1 - u), n2 = y + square * (1 - v);
      for (let channel = 0; channel < 3; channel++) {
        out.data[pixel + channel] = Math.round(mix(
          mix(sample(input, m, n, channel), sample(input, m2, n, channel), wx),
          mix(sample(input, m, n2, channel), sample(input, m2, n2, channel), wx), wy));
      }
      out.data[pixel + 3] = 255;
    }
  }
  return out;
}

function preview(texture, file) {
  const side = 180, size = 3 * side;
  const out = new PNG({ width: size, height: size });
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const pixel = (row * size + col) * 4;
      for (let channel = 0; channel < 3; channel++) {
        out.data[pixel + channel] = sample(texture, (texture.width - 1) * (col % side) / (side - 1),
          (texture.height - 1) * (row % side) / (side - 1), channel);
      }
      out.data[pixel + 3] = 255;
    }
  }
  writeFileSync(file, PNG.sync.write(out));
}

function makeDecal(input) {
  const transparent = input.data[3] < 24 && input.data[(input.width - 1) * 4 + 3] < 24;
  const coverage = new Float32Array(input.width * input.height);
  let xMin = input.width, xMax = -1, yMin = input.height, yMax = -1;
  for (let y = 0; y < input.height; y++) {
    for (let x = 0; x < input.width; x++) {
      const index = y * input.width + x, p = index * 4;
      const rgb = input.data;
      const bright = (.2126 * rgb[p] + .7152 * rgb[p + 1] + .0722 * rgb[p + 2]) / 255;
      const alpha = transparent ? rgb[p + 3] / 255 : clamp((.935 - bright) * 1.39, 0, 1);
      coverage[index] = alpha;
      if (alpha < .16) continue;
      xMin = Math.min(xMin, x); xMax = Math.max(xMax, x);
      yMin = Math.min(yMin, y); yMax = Math.max(yMax, y);
    }
  }
  if (xMax <= xMin || yMax <= yMin) throw new Error('No visible inspection ink in the source image.');
  const pad = 26;
  xMin = Math.max(0, xMin - pad); xMax = Math.min(input.width - 1, xMax + pad);
  yMin = Math.max(0, yMin - pad); yMax = Math.min(input.height - 1, yMax + pad);
  const out = new PNG({ width: 448, height: Math.round(448 * (yMax - yMin) / (xMax - xMin)) });
  for (let y = 0; y < out.height; y++) {
    const sy = Math.round(mix(yMin, yMax, y / (out.height - 1)));
    for (let x = 0; x < out.width; x++) {
      const sx = Math.round(mix(xMin, xMax, x / (out.width - 1)));
      const p = (y * out.width + x) * 4;
      out.data.set([30, 34, 30, Math.round(235 * coverage[sy * input.width + sx])], p);
    }
  }
  return out;
}

for (const name of ['concrete', 'paint', 'tile']) {
  const texture = tileable(PNG.sync.read(readFileSync(`${source}/${name}.png`)), name === 'tile' ? 512 : 768);
  const path = `${assets}/${name}.webp`;
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-i', 'pipe:0',
    '-frames:v', '1', '-c:v', 'libwebp', '-quality', '88', '-compression_level', '5', path],
  { input: PNG.sync.write(texture) });
  const decoded = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', path,
    '-f', 'image2pipe', '-c:v', 'png', 'pipe:1'], { maxBuffer: 8 * 1024 * 1024 });
  preview(PNG.sync.read(decoded), `${previews}/${name}-3x3.png`);
}

writeFileSync(`${assets}/inspection.png`, PNG.sync.write(makeDecal(PNG.sync.read(readFileSync(`${source}/inspection.png`)))));
