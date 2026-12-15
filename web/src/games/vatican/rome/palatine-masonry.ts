import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { inset, sheet } from '../basilica-masonry';
import { point, sides, stem, up } from '../piazza-stone';
import type { Works } from './palatine-paint';

export const half = Math.PI / 2;
export const bearing = ([x, z]: Vec2, [u, v]: Vec2) => Math.atan2(z - v, u - x);

// Project mortar courses at a constant pitch, even on chipped wall heads.
export function stone(q: Works, mat: THREE.Material, part: THREE.BufferGeometry, at: Vec3, yaw = 0) {
  const pitch = mat.userData.metres;
  if (pitch) {
    const xyz = part.getAttribute('position'), norm = part.getAttribute('normal'), uv = part.getAttribute('uv');
    for (let i = 0; i < xyz.count; i++) {
      const x = xyz.getX(i), y = xyz.getY(i), z = xyz.getZ(i);
      const u = Math.abs(norm.getX(i)) > .8 ? z : x;
      uv.setXY(i, (u + at[0]) / pitch, (Math.abs(norm.getY(i)) > .8 ? z + at[2] : y + at[1]) / pitch);
    }
  }
  q.b.add(mat, part.rotateY(yaw), at);
}

export function block(q: Works, mat: THREE.Material, at: Vec3, size: Vec3, yaw = 0, name?: string) {
  stone(q, mat, new THREE.BoxGeometry(...size), at, yaw);
  if (name) q.s.solid(name, at, size, yaw);
}

export function paving(q: Works, [x, y, z]: Vec3, width: number, depth: number, yaw = 0, mat = q.m.gravel) {
  const part = new THREE.PlaneGeometry(width, depth).rotateX(-half).rotateY(yaw);
  stone(q, mat, part, [x, y, z]);
}

export function path(q: Works, a: Vec2, b: Vec2, y: number, width: number) {
  paving(q, [(a[0] + b[0]) / 2, y + .022, (a[1] + b[1]) / 2],
    Math.hypot(b[0] - a[0], b[1] - a[1]), width, bearing(a, b));
}

export function leaf(q: Works, cell: number, at: Vec3, width: number, height: number, yaw: number, pitch = 0, slope = 0) {
  const spray = cell < 2 && height > 1.6 ? sheet(2, 1, (u, v) => [
    width * (u - .5), height * (v - .5), -width * Math.abs(u - .5) * .42,
  ]) : new THREE.PlaneGeometry(width, height);
  inset(spray, cell % 2 * 512, cell < 2 ? 0 : 512, 512, 512, [1024, 1024]);
  spray.rotateX(pitch).rotateY(yaw);
  if (slope) {
    const xyz = spray.getAttribute('position');
    for (let i = 0; i < xyz.count; i++) xyz.setY(i, xyz.getY(i) + slope * xyz.getZ(i));
  }
  q.b.add(q.m.plants, spray, at);
}

export function panel(q: Works, i: number, at: Vec3, width: number, height: number, yaw = 0) {
  const tex = inset(new THREE.PlaneGeometry(width, height), i % 2 * 512, Math.floor(i / 2) * 256,
    512, 256, [1024, 1024]);
  q.b.add(q.m.signs, tex.rotateY(yaw), at);
}

export function scar(q: Works, at: Vec3, width: number, height: number, yaw: number) {
  const cell = Math.floor(Math.abs(at[0] * 2.76 + at[2] * 1.61)) % 4;
  const part = inset(new THREE.PlaneGeometry(width, height), cell % 2 * 256, cell < 2 ? 0 : 256,
    256, 256, [512, 512]);
  q.b.add(q.m.scars, part.rotateY(yaw), at);
}

export function sign(q: Works, i: number, at: Vec3, yaw = 0) {
  const p = point(at, yaw);
  block(q, q.m.iron, p(0, .74), [.135, 1.48, .13], yaw);
  block(q, q.m.iron, p(0, 1.45), [1.82, .93, .096], yaw);
  q.s.solid('Segnaletica', p(0, .96), [1.82, 1.92, .13], yaw);
  panel(q, i, p(0, 1.45, .053), 1.78, .89, yaw);
}

export function rail(q: Works, a: Vec3, b: Vec3) {
  const [x, y, z] = a, dx = b[0] - x, dy = b[1] - y, dz = b[2] - z;
  const length = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
  const p = (t: number, h: number): Vec3 => [x + t * dx, y + t * dy + h, z + t * dz];
  const posts = Math.ceil(length / 2.35);
  for (let i = 0; i <= posts; i++) stem(q.b, q.m.iron, p(i / posts, -.14), p(i / posts, 1.06), .034, .034, 4);
  for (const h of [.49, 1.055]) stem(q.b, q.m.iron, p(0, h), p(1, h), h > 1 ? .028 : .014, undefined, 5);
  const sections = Math.max(1, Math.ceil(Math.abs(dy) / .9));
  for (let i = 0; i < sections; i++)
    q.s.solid('Parapetto', p((i + .5) / sections, .48), [length / sections + .05, 1.32 + Math.abs(dy) / sections, .092], yaw);
}

// Flights run down local +X. On the east bank, the loam and stair share the
// same tread colliders; free-standing flights need their own substructure.
export function flight(q: Works, top: Vec3, yaw: number, count: number, run: number, width: number, rise: number,
  base?: number) {
  const p = point(top, yaw), tread = run / count, h = rise / count;
  for (let i = 0; i < count; i++) {
    const u = (i + .5) * tread, y = -i * h;
    const thick = base === undefined ? h + .17 : top[1] + y - base;
    const at = p(u, y - thick / 2), size: Vec3 = [tread, thick, width];
    block(q, base === undefined ? q.m.sand : q.m.brick, at, size, yaw);
    if (base !== undefined) q.s.solid('Scalinata', at, size, yaw, true);
    q.b.box(i % 7 ? q.m.limestone : q.m.pale, p(u + .006, y - .027), [tread + .017, .06, width + .02], 0, yaw);
  }
  for (const side of sides) rail(q, p(0, h * .5, side * width / 2), p(run, -rise + h * .5, side * width / 2));
}

// The inner barrel and radial arch ring are separate from the brick courses
// of the spandrel. The openings are genuine, not textures on the piers.
export function arcade(q: Works, at: Vec3, yaw: number, bays: number, span: number, r: number,
  spring: number, height: number, depth: number, mat = q.m.brick) {
  const { b, m } = q, p = point(at, yaw), n = q.s.high ? 14 : 9, pier = span - 2 * r;
  for (let i = 0; i <= bays; i++) {
    const x = (i - bays / 2) * span;
    block(q, mat, p(x, height / 2), [pier, height, depth], yaw, 'Pilone');
    block(q, mat === m.brick ? m.earth : mat, p(x, spring - .12), [pier + .24, .23, depth + .2], yaw);
  }
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * span;
    for (const face of sides) {
      const above = sheet(n, 1, (u, v) => {
        const h = spring + r * Math.sin(u * Math.PI);
        return [-face * r * Math.cos(u * Math.PI), h + (height - h) * v, face * depth / 2];
      });
      stone(q, mat, above, p(x, 0), yaw);
      const ring = sheet(n, 1, (u, v) => {
        const radius = r + Math.min(.52, pier * .44) * v;
        return [-face * radius * Math.cos(u * Math.PI), spring + radius * Math.sin(u * Math.PI), face * (depth / 2 + .043)];
      }, [Math.PI * r / 4.8, .12]);
      const uv = ring.getAttribute('uv');
      for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getY(j), uv.getX(j));
      b.add(mat === m.brick ? m.soot : m.pale, ring.rotateY(yaw), p(x, 0));
    }
    const soffit = sheet(n, 1, (u, v) => [-r * Math.cos(u * Math.PI), spring + r * Math.sin(u * Math.PI),
      (v - .5) * (depth + .09)], [Math.PI * r / 4.8, depth / 4.8]);
    b.add(mat, soffit.rotateY(yaw), p(x, 0));
    q.s.solid('Volta', p(x, (height + spring + r) / 2), [2 * r, height - spring - r, depth], yaw);
  }
  block(q, mat, p(0, height), [span * bays + pier, .14, depth + .06], yaw);
}

export function ruin(q: Works, at: Vec3, length: number, height: number, depth: number, yaw = 0) {
  const { m, rand } = q, p = point(at, yaw);
  const n = Math.max(3, Math.ceil(length / .57)), rubble = Math.min(.91, height * .37);
  const head = Array.from({ length: n + 1 }, (_, i) =>
    height - rubble * (.58 * rand() + .44 * Math.cos(5.3 * i / n + length)
      + Math.abs(2 * i / n - 1) ** 4 * Math.min(.9, length / 7)));
  for (const side of sides) {
    stone(q, m.brick, sheet(n, 1, (u, v) => [side * (u - .5) * length,
      v * head[Math.round((side < 0 ? 1 - u : u) * n)], side * depth / 2]), at, yaw);
    const h = head[side < 0 ? 0 : n];
    stone(q, m.soot, new THREE.PlaneGeometry(depth, h), p(side * length / 2, h / 2), yaw + side * half);
  }
  q.b.add(m.earth, sheet(n, 1, (u, v) => [(u - .5) * length, head[Math.round(u * n)], (.5 - v) * depth],
    [length / 3, depth / 3]).rotateY(yaw), at);
  q.s.solid('Rudere', p(0, height / 2), [length, height, depth], yaw);
  for (let i = 1; i < n; i += 2) {
    const x = (i / n - .5) * length;
    block(q, rand() < .3 ? m.earth : m.brick, p(x, head[i] - .058, .16 * depth * (rand() - .5)),
      [.38 + .43 * rand(), .16 + rand() * .23, depth * .87], yaw + .18 * (rand() - .5));
    if (rand() < .33) leaf(q, 2, p(x, head[i] + .18), 1.3, .56, yaw);
  }
  if (height > 1.6 && length > 2) {
    for (const side of sides) {
      const size = Math.min(3, height * .67), offset = (rand() - .5) * length * .68;
      const face = side * (depth / 2 + .027), turn = side < 0 ? yaw + Math.PI : yaw;
      if (length > 3.3) scar(q, p(-offset * .8, height * .34, face), length * .56, height * .59, turn);
      if (height > 3.91 && length > 4) {
        for (let dx = -length / 2 + 1; dx < length / 2; dx += 1.84)
          q.b.plane(m.pitch, p(dx, 2.48, face + .009 * side), [.172, .193], turn);
      }
      leaf(q, 3, p(offset, head[Math.round(n * (.5 + offset / length))] - size / 2, face + .034 * side),
        Math.min(length, size), size, yaw);
    }
  }
}

export function fallen(q: Works, at: Vec3, length: number, yaw: number) {
  const p = point(at, yaw);
  q.b.turned(q.m.limestone, p(-length / 2, .48), [Math.cos(yaw), 0, -Math.sin(yaw)],
    [[0, 0], [.56, 0], [.56, .17], [.48, .21], [.53, .3], [.45, .34], [.414, length], [0, length]], 10);
  q.s.solid('Fusto', p(0, .5), [length, 1, .99], yaw);
}

export function drum(q: Works, at: Vec3, r: number, height: number, yaw: number, marble = false) {
  const { b, m } = q, p = point(at, yaw);
  block(q, m.sand, p(0, .14), [2.38 * r, .28, 2.38 * r], yaw);
  b.turned(m.limestone, at, up, [[1.13 * r, .28], [1.11 * r, .38], [.95 * r, .4],
    [1.04 * r, .46], [.94 * r, .5]], 10);
  const part = new THREE.CylinderGeometry(.89 * r, .94 * r, height, q.s.high ? 12 : 8);
  const pos = part.getAttribute('position');
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0)
    pos.setY(i, pos.getY(i) + .24 * pos.getX(i) + .08 * Math.sin(pos.getZ(i) * 13));
  part.computeVertexNormals();
  b.add(marble ? m.white : m.rose, part.rotateY(yaw), p(0, .49 + height / 2));
  q.s.solid('Colonna', p(0, .26 + height / 2), [r * 2.12, height + .52, r * 2.12], yaw);
}
