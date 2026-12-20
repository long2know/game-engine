// Bake short-range sky visibility in bind space. Ignore the transparent
// hair cards and distant limbs: the street pass handles moving shadows.
export function visibility(xyz, normals, regions, indices) {
  const count = regions.length, samples = 64, size = 768;
  const xy = new Float32Array(count * 2), z = new Float32Array(count);
  const depth = new Float32Array(size * size);
  const light = new Float32Array(count), total = new Float32Array(count);
  for (let k = 0; k < samples; k++) {
    const a = k * 2.39996323, c = Math.cos(a), s = Math.sin(a);
    const up = 2 * (k + .5) / samples - 1, radius = Math.sqrt(1 - up * up);
    const x = radius * c, y = up, w = radius * s;
    depth.fill(-Infinity);
    for (let i = 0; i < count; i++) {
      const dx = xyz[3 * i], dy = xyz[3 * i + 1] - .93, dz = xyz[3 * i + 2];
      xy[2 * i] = size / 2 + (s * dx - c * dz) * 372;
      xy[2 * i + 1] = size / 2 + (radius * dy - up * (c * dx + s * dz)) * 372;
      z[i] = dx * x + dy * y + dz * w;
    }
    for (let j = 0; j < indices.length; j += 3) {
      const p = indices[j], q = indices[j + 1], r = indices[j + 2];
      if (regions[p] === 2) continue;
      const u = xy[2 * p], v = xy[2 * p + 1];
      const du = xy[2 * q] - u, dv = xy[2 * q + 1] - v;
      const eu = xy[2 * r] - u, ev = xy[2 * r + 1] - v;
      const area = du * ev - dv * eu;
      if (Math.abs(area) < .01) continue;
      const left = Math.ceil(u + Math.min(0, du, eu)), right = u + Math.max(0, du, eu);
      const top = Math.ceil(v + Math.min(0, dv, ev)), bottom = v + Math.max(0, dv, ev);
      for (let b = top; b <= bottom; b++) for (let a = left; a <= right; a++) {
        const f = ((a - u) * ev - (b - v) * eu) / area;
        const g = ((b - v) * du - (a - u) * dv) / area;
        if (f < 0 || g < 0 || f + g > 1) continue;
        const h = z[p] + f * (z[q] - z[p]) + g * (z[r] - z[p]);
        const t = a + b * size;
        depth[t] = Math.max(depth[t], h);
      }
    }
    for (let i = 0; i < count; i++) {
      const nx = normals[3 * i], ny = normals[3 * i + 1], nz = normals[3 * i + 2];
      const lambert = (x * nx + y * ny + w * nz) / 127;
      if (lambert <= 0) continue;
      const index = Math.round(xy[2 * i]) + size * Math.round(xy[2 * i + 1]);
      const gap = depth[index] - z[i];
      const range = regions[i] === 1 ? .082 : .22;
      const blocked = gap * lambert > .0021 ? Math.max(0, 1 - gap / range) : 0;
      total[i] += lambert;
      light[i] += lambert * (1 - blocked);
    }
  }
  return Array.from(light, (x, i) => Math.round(255 * (total[i] ? x / total[i] : 1)));
}
