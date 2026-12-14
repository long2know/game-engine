import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, Vector3, Vector4 } from 'three';
import type { SceneFile, Vec3 } from './scene';

export function basinLevelAtFill(basin: SceneFile['basin'], fill: number) {
  const idle = basin.idleLevel ?? basin.level - Math.min(.11, (basin.level - basin.floor) * .5);
  const progress = Math.min(1, Math.max(0, fill));
  return basin.level - (basin.level - idle) * (1 - progress);
}

const waves = [
  // Amplitude (m), wave vector (rad/m), angular frequency and phase offset.
  [.0126, 16.26, .65, 2.13, 5.40],
  [.0082, .52, 12.53, 2.40, 4.675],
  [.0028, 5.60, -4.93, 1.34, .62],
  [.0013, -5.42, 17.75, .93, 2.24],
] as const;
const maxHeight = waves.reduce((sum, [a]) => sum + a, 0);

export function surfaceHeight(x: number, z: number, time: number) {
  let height = 0;
  for (const [a, kx, kz, rate, seed] of waves) height += a * Math.sin(kx * x + kz * z - rate * time + seed);
  return height;
}

export const surfaceGLSL = /* glsl */`
  // Height and its two world-space derivatives.
  vec3 waterField(vec2 p, float time) {
    vec3 field = vec3(0.0);
    ${waves.map(([a, x, z, rate, seed], i) => `
      float theta${i} = dot(p, vec2(${x.toFixed(5)}, ${z.toFixed(5)})) - time * ${rate.toFixed(5)} + ${seed.toFixed(5)};
      float slope${i} = ${a.toFixed(5)} * cos(theta${i});
      field += vec3(${a.toFixed(5)} * sin(theta${i}), slope${i} * vec2(${x.toFixed(5)}, ${z.toFixed(5)}));
    `).join('')}
    return field;
  }
`;

function makeSunTest(scene: SceneFile, sun: Vector3) {
  const level = scene.basin.level + 1e-5;
  const boxes = scene.objects.filter(o => o.visible !== false && o.at[1] + o.size[1] / 2 > level).map(o => {
    const cos = Math.cos(o.yaw ?? 0), sin = Math.sin(o.yaw ?? 0);
    const [x, y, z] = o.at;
    const half = o.size.map(v => v / 2) as Vec3;
    const centerX = x - (y - level) * sun.x / sun.y, centerZ = z - (y - level) * sun.z / sun.y;
    const extentX = Math.abs(cos) * half[0] + Math.abs(sin) * half[2] + half[1] * Math.abs(sun.x / sun.y);
    const extentZ = Math.abs(sin) * half[0] + Math.abs(cos) * half[2] + half[1] * Math.abs(sun.z / sun.y);
    return {
      x, dy: level - y, z, half, cos, sin, centerX, centerZ, extentX, extentZ,
      direction: [cos * sun.x - sin * sun.z, sun.y, sin * sun.x + cos * sun.z],
    };
  });
  const origin = [0, 0, 0];
  return (x: number, z: number) => {
    for (const b of boxes) {
      if (Math.abs(x - b.centerX) > b.extentX || Math.abs(z - b.centerZ) > b.extentZ) continue;
      const dx = x - b.x, dz = z - b.z;
      origin[0] = b.cos * dx - b.sin * dz;
      origin[1] = b.dy;
      origin[2] = b.sin * dx + b.cos * dz;
      let near = .00001, far = Infinity;
      for (let axis = 0; axis < 3; axis++) {
        const d = b.direction[axis], p = origin[axis], h = b.half[axis];
        if (Math.abs(d) < 1e-8) {
          if (Math.abs(p) > h) { far = -1; break; }
        } else {
          const a = (-h - p) / d, c = (h - p) / d;
          near = Math.max(near, Math.min(a, c));
          far = Math.min(far, Math.max(a, c));
          if (far < near) break;
        }
      }
      if (far >= near) return 0;
    }
    return 1;
  };
}

function densityTexture(width: number, height: number, name: string) {
  const data = new Uint16Array(width * height);
  const texture = new DataTexture(data, width, height, RedFormat, HalfFloatType);
  texture.name = name;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return { data, texture };
}

function visibilityTexture(data: Uint8Array<ArrayBuffer>, width: number, height: number, name: string) {
  const texture = new DataTexture(data, width, height, RedFormat);
  texture.name = name;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createCaustics(scene: SceneFile) {
  const { basin } = scene;
  const [minX, minZ] = basin.min, [maxX, maxZ] = basin.max;
  const spanX = maxX - minX, spanZ = maxZ - minZ;
  const width = 96, height = Math.round(width * spanZ / spanX), supersample = 2;
  const nx = width * supersample, nz = height * supersample;
  const stepX = spanX / nx, stepZ = spanZ / nz;
  const idleLevel = basinLevelAtFill(basin, 0), drawdown = basin.level - idleLevel;
  const sun = new Vector3(...scene.sun.toSun).normalize();
  if (sun.y <= 0) throw new Error('W1 sun must be above the basin');
  const eta = 1 / basin.ior;
  const transmission = (cosine: number, refractionCosine: number) => {
    const s = (eta * cosine - refractionCosine) / (eta * cosine + refractionCosine);
    const p = (cosine - eta * refractionCosine) / (cosine + eta * refractionCosine);
    return 1 - .5 * (s * s + p * p);
  };
  const sunTransmission = transmission(sun.y, Math.sqrt(1 - eta * eta * (1 - sun.y * sun.y)));
  const sx = sun.x / sun.y / stepX, sz = sun.z / sun.y / stepZ;
  const wavePadX = Math.ceil(maxHeight * Math.abs(sx)) + 1, wavePadZ = Math.ceil(maxHeight * Math.abs(sz)) + 1;
  const levelPadX = Math.ceil(drawdown * Math.abs(sx)), levelPadZ = Math.ceil(drawdown * Math.abs(sz));
  const padX = wavePadX + levelPadX, padZ = wavePadZ + levelPadZ;
  const maskWidth = nx + 2 * padX, maskHeight = nz + 2 * padZ;
  const mask = new Uint8Array(maskWidth * maskHeight);
  const sunTest = makeSunTest(scene, sun);
  for (let j = 0; j < maskHeight; j++) for (let i = 0; i < maskWidth; i++) {
    mask[j * maskWidth + i] = sunTest(minX + (i - padX + .5) * stepX, minZ + (j - padZ + .5) * stepZ);
  }
  const visibility = new Uint8Array(nx * nz);
  for (let row = 0; row < nz; row++) for (let col = 0; col < nx; col++) {
    visibility[row * nx + col] = 255 * mask[(row + padZ) * maskWidth + col + padX];
  }
  const surfaceSun = visibilityTexture(visibility, nx, nz, 'lock-nine/sun visibility on the water surface');
  const sunMask = visibilityTexture(Uint8Array.from(mask, v => 255 * v), maskWidth, maskHeight,
    'lock-nine/sun visibility across basin levels');
  const sunMaskRect = new Vector4(minX - padX * stepX, minZ - padZ * stepZ,
    1 / (maskWidth * stepX), 1 / (maskHeight * stepZ));

  const points: number[] = [];
  const left = wavePadX + (sx < 0 ? levelPadX : 0), right = wavePadX + (sx > 0 ? levelPadX : 0);
  const top = wavePadZ + (sz < 0 ? levelPadZ : 0), bottom = wavePadZ + (sz > 0 ? levelPadZ : 0);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let potentiallyLit = false;
    for (let y = -top; y <= bottom && !potentiallyLit; y++) for (let x = -left; x <= right; x++) {
      if (mask[(j + padZ + y) * maskWidth + i + padX + x]) { potentiallyLit = true; break; }
    }
    if (!potentiallyLit) continue;
    const x = minX + (i + .5) * stepX, z = minZ + (j + .5) * stepZ;
    points.push(x, z, i + padX, j + padZ);
    for (const [, kx, kz, , seed] of waves) {
      const theta = kx * x + kz * z + seed;
      points.push(Math.sin(theta), Math.cos(theta));
    }
  }

  const stride = 4 + waves.length * 2;
  const samples = new Float32Array(points);
  const accum = new Float32Array(width * height);
  const phaseShift = new Float64Array(waves.length * 2);
  const flat = densityTexture(width, height, 'lock-nine/flat sunlight landings');
  const focused = densityTexture(width, height, 'lock-nine/focused sunlight landings');
  function splat(phase: number, strength: number, level: number, packed: Uint16Array) {
    const depth = level - basin.floor, levelOffset = level - basin.level;
    const waveCount = strength === 0 ? 0 : waves.length;
    accum.fill(0);
    for (let w = 0; w < waveCount; w++) {
      phaseShift[w * 2] = Math.sin(-phase * waves[w][3]);
      phaseShift[w * 2 + 1] = Math.cos(-phase * waves[w][3]);
    }
    for (let i = 0; i < samples.length; i += stride) {
      let h = 0, dx = 0, dz = 0;
      for (let w = 0; w < waveCount; w++) {
        const [a, kx, kz] = waves[w];
        const s = samples[i + 4 + w * 2], c = samples[i + 5 + w * 2];
        const ps = phaseShift[w * 2], pc = phaseShift[w * 2 + 1];
        h += a * (s * pc + c * ps);
        const slope = a * (c * pc - s * ps);
        dx += kx * slope;
        dz += kz * slope;
      }
      h *= strength; dx *= strength; dz *= strength;

      // Reproject to the full-level shadow mask along the sun ray, including drawdown and waves.
      const patchOffset = levelOffset + h;
      const ux = samples[i + 2] - sx * patchOffset, uz = samples[i + 3] - sz * patchOffset;
      const ix = Math.floor(ux), iz = Math.floor(uz);
      const fu = ux - ix, fv = uz - iz;
      const offset = iz * maskWidth + ix;
      const visibility = (1 - fv) * ((1 - fu) * mask[offset] + fu * mask[offset + 1])
        + fv * ((1 - fu) * mask[offset + maskWidth] + fu * mask[offset + maskWidth + 1]);
      if (visibility <= 0) continue;

      const normalY = 1 / Math.sqrt(1 + dx * dx + dz * dz), normalX = -dx * normalY, normalZ = -dz * normalY;
      const cosine = sun.x * normalX + sun.y * normalY + sun.z * normalZ;
      if (cosine <= 0) continue;
      const refractionCosine = Math.sqrt(1 - eta * eta * (1 - cosine * cosine));
      const k = eta * cosine - refractionCosine;
      const rayY = -eta * sun.y + k * normalY;
      const travel = -(depth + h) / rayY;
      const x = samples[i] + travel * (-eta * sun.x + k * normalX);
      const z = samples[i + 1] + travel * (-eta * sun.z + k * normalZ);
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;

      // Incident flux through this patch, divided by flat unoccluded flux per floor texel.
      const flux = visibility * cosine * transmission(cosine, refractionCosine) /
        (normalY * sun.y * sunTransmission * supersample * supersample);
      const tx = (x - minX) * width / spanX - .5, tz = (z - minZ) * height / spanZ - .5;
      const c = Math.floor(tx), r = Math.floor(tz);
      const fx = tx - c, fz = tz - r;
      if (r >= 0) {
        if (c >= 0) accum[r * width + c] += flux * (1 - fx) * (1 - fz);
        if (c + 1 < width) accum[r * width + c + 1] += flux * fx * (1 - fz);
      }
      if (r + 1 < height) {
        if (c >= 0) accum[(r + 1) * width + c] += flux * (1 - fx) * fz;
        if (c + 1 < width) accum[(r + 1) * width + c + 1] += flux * fx * fz;
      }
    }
    for (let i = 0; i < accum.length; i++) packed[i] = DataUtils.toHalfFloat(accum[i]);
  }

  splat(0, 0, basin.level, flat.data);
  let lastPhase = NaN, lastStrength = NaN, lastLevel = NaN;
  return {
    sun,
    sunTransmission,
    surfaceSun,
    sunMask,
    sunMaskRect,
    update(phase: number, strength: number, level = basin.level) {
      level = Math.max(idleLevel, Math.min(basin.level, level));
      if (strength === 0) {
        if (level === basin.level) return flat.texture;
        phase = 0;
      }
      if (phase !== lastPhase || strength !== lastStrength || level !== lastLevel) {
        splat(phase, strength, level, focused.data);
        focused.texture.needsUpdate = true;
        lastPhase = phase;
        lastStrength = strength;
        lastLevel = level;
      }
      return focused.texture;
    },
  };
}
