import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { sheet } from '../basilica-masonry';
import { plaque, point, sides, stem } from '../piazza-stone';
import type { Masons } from './castel-stone';

export function rooms(w: Masons) {
  const { b, m, s } = w;
  let serial = 0;
  function hit(name: string, at: Vec3, size: Vec3, yaw = 0, step = false) {
    s.solid(`Castel / ${name} ${++serial}`, at, size, yaw, step);
  }
  const amber = s.finish('glass', '#ffda97'), sky = s.finish('glass', '#ccdbee');
  const lights: { at: Vec3; power: number; cool: boolean }[] = [];
  function light(at: Vec3, power: number, cool = false) { lights.push({ at, power, cool }); }
  function lamp(at: Vec3, yaw: number) {
    const p = point(at, yaw);
    b.box(m.iron, p(0, 0), [.43, .16, .19], 0, yaw);
    b.box(amber, p(0, .071, .037), [.362, .046, .134], 0, yaw);
    light(p(0, .64, .48), 3.35);
  }

  // Bake the small wall lights and light wells once into the indoor batches.
  // They must neither light the river nor acquire moving outdoor sun patches.
  async function enclose(pause?: () => Promise<void>) {
    const root = new THREE.Group();
    b.finish(root, 'Castel / Mausoleo e scale');
    const meshes: THREE.Mesh[] = [];
    root.traverse(node => { if (node instanceof THREE.Mesh) meshes.push(node); });
    let lit = 0;
    for (const mesh of meshes) {
      if (!(mesh.material instanceof THREE.MeshStandardMaterial) || mesh.material.userData.finish === 'glass') continue;
      const mat = mesh.material = mesh.material.clone();
      mat.vertexColors = true;
      mat.userData.noShadow = true;
      mat.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
          outgoingLight = .84 * diffuseColor.rgb + .16 * min(outgoingLight, diffuseColor.rgb);
          #include <opaque_fragment>
        `);
      };
      const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.getAttribute('normal');
      const rgb = new THREE.BufferAttribute(new Float32Array(3 * p.count), 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
        let warm = 0, daylight = .135 + .049 * ny;
        for (const source of lights) {
          const dx = source.at[0] - x, dy = source.at[1] - y, dz = source.at[2] - z;
          const d = dx * dx + dy * dy + dz * dz;
          if (d >= 49) continue;
          const facing = (nx * dx + ny * dy + nz * dz) / Math.sqrt(.01 + d);
          const intensity = source.power * (.32 + .68 * Math.max(0, facing)) * (1 - d / 49) ** 2 / (1 + d);
          if (source.cool) daylight += intensity;
          else warm += intensity;
        }
        rgb.setXYZ(i, warm + .74 * daylight, .64 * warm + .89 * daylight, .34 * warm + 1.09 * daylight);
        if (++lit % 32768 === 0) await pause?.();
      }
      mesh.geometry.setAttribute('color', rgb);
    }
    s.root.add(root);
  }
  return { ...w, hit, light, lamp, enclose, sky };
}

export type Rooms = ReturnType<typeof rooms>;
type Location = (along: number, above: number, across: number) => Vec3;

export function plaqueAt({ b }: Rooms, at: Vec3, yaw: number, text: string) {
  const panel = plaque(`Castel / ${text}`, 512, 104, c => {
    c.fillStyle = '#3a3830'; c.fillRect(0, 0, 512, 104);
    c.strokeStyle = '#b99561'; c.strokeRect(6, 6, 500, 92);
    c.fillStyle = '#fff4dc'; c.textAlign = 'center';
    c.font = 'bold 44px Georgia, serif'; c.fillText(text, 256, 67, 460);
  });
  panel.alphaTest = 0;
  b.plane(panel, at, [1.55, .315], yaw);
}

export function landing({ b, hit, m }: Rooms, at: Vec3, w: number, d: number, roof = 0) {
  const [x, y, z] = at;
  b.add(m.ashlar, sheet(Math.ceil(w * 2), Math.ceil(d * 2),
    (u, v) => [x + w * (u - .5), y, z + d * (.5 - v)], [w / 8, d / 8]));
  hit('ripiano', [x, y - .1, z], [w, .2, d], 0, true);
  if (roof) b.box(m.worn, [x, y + roof + .12, z], [w, .24, d]);
}

// +Z faces the visitor, as on the outside. Keep the masonry and its box
// behind that face so a perpendicular flight can end flush with the portal.
export function wall(g: Rooms, at: Vec3, yaw: number, w: number, h: number, mat = g.m.ashlar) {
  const p = point(at, yaw);
  g.b.add(mat, sheet(Math.ceil(w * 2), Math.ceil(h * 1.5),
    (u, v) => p(w * (u - .5), h * v), [w / 8, h / 8]));
  g.hit('muro', p(0, h / 2, -.13), [w, h, .26], yaw);
}

export function arch(g: Rooms, at: Vec3, yaw: number, span: number, radius: number,
  spring: number, rise: number, top: number, mat = g.m.ashlar) {
  const { b, m } = g, p = point(at, yaw);
  const width = span / 2 - radius;
  const n = g.s.high ? 24 : 16;
  for (const sign of sides) {
    if (width > .001) wall(g, p(sign * (radius + width / 2), 0), yaw, width, top, mat);
    b.box(m.dusk, p(sign * (radius + .096), spring / 2, -.07), [.204, spring, .26], 0, yaw);
    b.box(m.limestone, p(sign * (radius + .096), spring, .017), [.33, .157, .213], 0, yaw);
  }
  const face = sheet(n, 4, (u, v) => {
    const x = -radius * Math.cos(Math.PI * u), y = spring + rise * Math.sin(Math.PI * u);
    return [x, y + v * (top - y), 0];
  });
  const xyz = face.getAttribute('position'), uv = face.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, xyz.getX(i) / 8, xyz.getY(i) / 8);
  b.add(mat, face.rotateY(yaw), at);
  b.add(m.dusk, sheet(n, 1, (u, v) => p(-radius * Math.cos(Math.PI * u),
    spring + rise * Math.sin(Math.PI * u), .24 * v - .18)));
  for (let i = 0; i < 13; i++) {
    b.add(i % 4 === 1 ? m.sand : m.limestone, sheet(2, 1, (u, v) => {
      const a = Math.PI * (i + .013 + .974 * u) / 13, border = v * (i === 6 ? .35 : .247);
      return p(-(radius + border) * Math.cos(a), spring + (rise + border) * Math.sin(a), .063);
    }));
  }
}

// Shared cross-section for the straight dromoi, inclined corridors and
// helical passage. Along is measured in metres on the centre line.
export function tunnel(g: Rooms, p: Location, length: number, half: number, spring: number, rise: number,
  mat: THREE.Material, wells: number[] = []) {
  const { b, m, light, lamp, s } = g;
  const density = s.high ? 2.1 : 1.42, count = Math.ceil(length * density);
  const grand = spring > 3;
  for (const sign of sides) {
    const lining = (low: number, high: number, depth: number, texture: THREE.Material) => {
      b.add(texture, sheet(count, Math.ceil((high - low) * 1.55), (u, v) =>
        p(length * u, low + (high - low) * (sign < 0 ? v : 1 - v), sign * (half - depth)),
      [length / 8, (high - low) / 8]));
    };
    lining(-.15, spring, 0, mat);
    lining(-.15, .24, .038, m.dusk);
    lining(spring - .108, spring, .026, m.sand);
    if (grand) {
      for (let i = 1; i * 1.71 < length; i++) {
        const a = i * 1.71, d = sign * (half - .009);
        const [x, , z] = p(a, 0, d), [tx, , tz] = p(a + .01, 0, d);
        const yaw = Math.atan2(z - tz, tx - x) + (sign > 0 ? Math.PI : 0);
        for (const h of [1.38, 2.97]) if ((i + sign + Math.round(h)) % 5)
          b.plane(m.dark, p(a, h + .11 * Math.sin(i * 11), d), [.094, .073], yaw);
      }
    }
    const intervals = Math.ceil(length / (grand ? 1.79 : 2.35));
    for (let i = 0; i < intervals; i++) {
      const a = length * i / intervals, d = sign * (half - .115);
      stem(b, m.iron, p(a, .94, d), p(length * (i + 1) / intervals, .94, d), .029);
      stem(b, m.iron, p(a, .94, d), p(a, .806, sign * half), .019);
    }
  }
  const lights = Math.ceil(length / 5.4);
  for (let i = 0; i < lights; i++) {
    const a = length * (i + .5) / lights, side = i % 2 ? 1 : -1;
    const [x, , z] = p(a, 0, 0), [tx, , tz] = p(a + .01, 0, 0);
    lamp(p(a, .34, side * (half - .091)), Math.atan2(z - tz, tx - x) + (side > 0 ? Math.PI : 0));
  }
  const crown = (a: number, v: number, height = 0) =>
    p(a, spring + rise * Math.sin(Math.PI * v) + height, -half * Math.cos(Math.PI * v));
  const vault = (a: number, end: number, lo = 0, hi = 1) => {
    b.add(grand ? m.core : m.brick, sheet(Math.ceil((end - a) * density), Math.round((hi - lo) * 16),
      (u, v) => crown(a + (end - a) * u, lo + (hi - lo) * v),
      [(end - a) / (grand ? 32 : 8), .63 * (hi - lo)], [a / (grand ? 32 : 8), lo * .63]));
  };
  let start = 0;
  for (const a of wells) {
    vault(start, a - 1);
    vault(a - 1, a + 1, 0, .375);
    vault(a - 1, a + 1, .625, 1);
    const shaft = (u: number, v: number, t: number) =>
      crown(a + (u - .5) * (2 - t * .74), .5 + (v - .5) * (.25 - .09 * t), 3.45 * t);
    for (const side of [0, 1]) {
      b.add(m.brick, sheet(4, 6, (u, v) => shaft(side ? 1 - u : u, side, v), [.25, .54]));
      b.add(m.brick, sheet(4, 6, (u, v) => shaft(side, side ? u : 1 - u, v), [.17, .54]));
    }
    b.add(g.sky, sheet(1, 4, (u, v) => shaft(u, v, 1)));
    light(p(a, spring + .73, 0), 12, true);
    light(p(a, 2, 0), 3.4, true);
    start = a + 1;
  }
  vault(start, length);
}

export function stairs(g: Rooms, a: Vec3, end: Vec3, count: number, half = 1.5, open = false) {
  const { b, m, hit } = g, dx = end[0] - a[0], dz = end[2] - a[2], dy = end[1] - a[1];
  const yaw = Math.atan2(-dz, dx), run = Math.hypot(dx, dz), p = point(a, yaw);
  const tread = run / count, rise = dy / count;
  for (let i = 0; i < count; i++) {
    const centre = p((i + .5) * tread, (i + 1) * rise - .115);
    b.box(i % 5 === 1 ? m.sand : m.limestone, centre, [tread, .23, 2 * half], 0, yaw);
    b.box(m.pale, p(i * tread + .018, (i + 1) * rise - .015), [.046, .035, 2 * half], 0, yaw);
    hit('gradino', centre, [tread, .23, 2 * half], yaw, true);
  }
  const height = dy + (open ? .14 : 3.2);
  for (const sign of sides)
    hit('scala', p(run / 2, height / 2 - .14, sign * (half + .062)), [run, height, .284], yaw);
  if (!open) tunnel(g, (x, y, z) => p(x, y + dy * x / run, z), run, half, 2.58, .74, m.ashlar);
}
