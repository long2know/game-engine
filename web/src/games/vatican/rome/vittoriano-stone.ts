import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { plaque, point, relief, sides } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';

export const north = Math.PI / 2;
export const altar = 10.56, seas = 13.76, doors = 16.96, king = 22.72, court = 29.12, portico = 37.12;

function inlay(art: CommonSurfaces) {
  const floor = plaque('Vittoriano / intarsia', 512, 512, c => {
    c.translate(256, 256);
    for (const [r, ink] of [[256, '#807872'], [254, '#c4b6a7'], [237, '#efe2cf'], [226, '#8c8176'],
      [221, '#d7cabc'], [185, '#aa8977'], [178, '#e7dbcd']] as const) {
      c.fillStyle = ink;
      c.fillRect(-r, -r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 8; i++) {
      c.fillStyle = '#988b7c';
      c.fillRect(-1, 0, 2, i % 2 ? 320 : 226);
      c.rotate(Math.PI / 4);
    }
    for (const [r, ink] of [[164, '#9d917e'], [158, '#f0e3d2'], [143, '#b8ab98'], [133, '#d9cbbe'],
      [101, '#908675'], [96, '#f3ebdc'], [85, '#52625c']] as const) {
      c.beginPath();
      for (let i = .5; i < 8; i++) c.lineTo(r * Math.cos(i * Math.PI / 4), r * Math.sin(i * Math.PI / 4));
      c.fillStyle = ink;
      c.fill();
    }
  });
  floor.map!.wrapS = floor.map!.wrapT = THREE.RepeatWrapping;
  floor.roughnessMap = art.marble;
  floor.roughness = .81;
  floor.userData.finish = 'marble';
  return floor;
}

function screen(iron: boolean) {
  const mat = plaque(iron ? 'Vittoriano / cancellata' : 'Vittoriano / transenna', 256, 256, c => {
    c.translate(128, 128);
    c.lineWidth = iron ? 8 : 25;
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, 196);
      c.moveTo(128, -128);
      c.lineTo(128, 128);
      if (iron) c.arc(24, 59, 24, Math.PI, 2.72 * Math.PI);
      c.strokeStyle = iron ? '#3c4039' : '#aaa393';
      c.stroke();
      if (!iron) {
        c.translate(0, -4);
        c.strokeStyle = '#eee8db';
        c.stroke();
        c.translate(0, 4);
      }
      c.rotate(Math.PI / 4);
    }
    c.fillStyle = iron ? '#6b6250' : '#c6bcad';
    c.beginPath();
    c.arc(0, 0, iron ? 19 : 32, 0, 2 * Math.PI);
    c.fill();
  });
  mat.map!.wrapS = mat.map!.wrapT = THREE.RepeatWrapping;
  mat.side = THREE.DoubleSide;
  return mat;
}

function garland() {
  const mat = plaque('Vittoriano / festoons and eagles', 512, 192, c => {
    for (const d of [5, 0]) {
      c.setTransform(1, 0, 0, 1, 0, d);
      c.fillStyle = d ? '#8d887d' : '#efeadd';
      for (const sign of sides) {
        for (let j = 0; j < 17; j++) {
          const a = (j + .5) * Math.PI / 34;
          c.beginPath();
          c.ellipse(256 + sign * 256 * Math.sin(a), 40 + 106 * Math.cos(a), 22, 14,
            -sign * (.33 + a * .47), 0, Math.PI * 2);
          c.fill();
        }
        for (let j = 0; j < 9; j++) {
          c.beginPath();
          c.ellipse(256 + sign * (58 - j * 3), 35 + j * 9, 54 - j * 4, 7, -sign * .42, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.fillRect(243, 30, 26, 78);
      c.beginPath();
      c.arc(256, 27, 18, 0, Math.PI * 2);
      c.fill();
    }
  });
  mat.map!.wrapS = THREE.RepeatWrapping;
  return mat;
}

export function site(s: Studio, art: CommonSurfaces) {
  const b = new DressingBatch();
  const m = {
    block: s.finish('stone', '#dfdbd1'), white: s.finish('marble', '#f6f2e9'), pale: s.finish('marble', '#e7e2d8'),
    grey: s.finish('stone', '#c4bcb1'), shade: s.finish('stone', '#918e87'), dark: s.finish('stone', '#474749'),
    bronze: s.finish('bronze', '#4d6961'), verdigris: s.finish('bronze', '#769585'),
    iron: s.finish('bronze', '#343e39'), brass: s.finish('bronze', '#927345'), gold: s.finish('gold', '#dbab56'),
    red: s.finish('cloth', '#a42a1b'), inlay: inlay(art), lattice: screen(false), grille: screen(true),
    festoon: garland(),
  };
  let serial = 0;
  function solid(name: string, at: Vec3, size: Vec3, yaw = 0, step = false) {
    s.solid(`Vittoriano / ${name} ${++serial}`, at, size, yaw, step);
  }
  return { s, b, m, solid };
}
export type Site = ReturnType<typeof site>;

export function panel({ b }: Site, mat: THREE.Material, at: Vec3, width: number, height: number,
  count = 1, yaw = 0, rows = 1) {
  const surface = new THREE.PlaneGeometry(width, height);
  const uv = surface.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * count, uv.getY(i) * rows);
  b.add(mat, surface.rotateY(north + yaw), at);
}

export function inscription(label: string) {
  return plaque(label, 1024, 128, c => {
    c.font = '96px "Times New Roman", serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.letterSpacing = '8px';
    c.fillStyle = '#fffcef';
    c.fillText(label, 513, 70, 982);
    c.fillStyle = '#716963';
    c.fillText(label, 512, 67, 982);
  });
}

export function deck({ b, m, solid }: Site, name: string, y: number,
  x0: number, x1: number, z0: number, z1: number, tiles = 0) {
  const at: Vec3 = [(x0 + x1) / 2, y / 2, (z0 + z1) / 2], size: Vec3 = [x1 - x0, y, z1 - z0];
  b.box(m.block, at, size);
  solid(name, at, size, 0, true);
  if (!tiles) return;
  const surface = new THREE.PlaneGeometry(size[0] - .52, size[2] - .52);
  const uv = surface.attributes.uv;
  const u = Math.max(1, Math.round(size[0] / tiles)), v = Math.max(1, Math.round(size[2] / tiles));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  b.add(m.inlay, surface.rotateX(-north), [at[0], y + .012, at[2]]);
}

export function rail(w: Site, y: number, [x, z]: Vec2, [u, v]: Vec2, iron = false) {
  const { m, b, solid } = w;
  const yaw = Math.atan2(u - x, v - z), span = Math.hypot(u - x, v - z);
  const p = point([(x + u) * .5, y, (z + v) * .5], yaw);
  const count = Math.ceil(span / 4.6), pier = iron ? .087 : .46;
  solid('Parapetto', p(0, .59), [pier + .07, 1.18, span + pier], yaw);
  panel(w, iron ? m.grille : m.lattice, p(0, .58), span, .86, Math.round(span / .83), yaw);
  for (const h of [.12, 1.06]) b.box(iron ? m.iron : m.pale, p(0, h), [pier, iron ? .077 : .23, span], 0, yaw);
  for (let i = 0; i <= count; i++) {
    const d = (i / count - .5) * span;
    b.box(iron ? m.iron : m.block, p(0, .62, d), [pier + .051, 1.24, pier], 0, yaw);
    if (!iron) b.box(m.white, p(0, 1.25, d), [.58, .16, .58], 0, yaw);
  }
}

export function flight(w: Site, from: Vec3, to: Vec3, width: number, count: number, main = false) {
  const { m, b, solid } = w;
  const dx = to[0] - from[0], dz = to[2] - from[2], rise = to[1] - from[1];
  const span = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx), run = span / count;
  const p = point(from, yaw);
  for (let i = 1; i <= count; i++) {
    const along = (i - .5) * run, h = rise * i / count, top = from[1] + h;
    const at = p(along, h - top / 2), size: Vec3 = [run, top, width];
    b.box(i % 4 === 0 ? m.pale : m.block, at, size, 0, yaw);
    solid('Gradino', at, size, yaw, true);
    if (main) {
      b.box(m.pale, p(along - run / 2 + .022, h - .035), [.067, .07, width], 0, yaw);
      b.box(m.grey, p(along - run / 2 - .003, h - .107), [.012, .047, width], 0, yaw);
    }
  }
  // The entrance's 41 m is clear width; the upper flights share their
  // footprint with the cheeks. Each sloping coping blocks along its full run.
  const wall = main ? 1.24 : .54, angle = Math.atan2(rise, span);
  for (const side of sides) {
    const d = side * (width + (main ? wall : -wall)) / 2;
    relief(b, m.block, p(0, 0, d - wall * .5), [[0, -from[1]], [span, -from[1]], [span, rise + 1], [0, 1]], wall, yaw);
    solid('Spalletta', p(span / 2, (1.23 + rise - from[1]) / 2, d), [span, to[1] + 1.23, wall + .12], yaw);
    for (const h of main ? [.21, .94, 1.13] : [1.09]) b.add(h > 1 ? m.white : m.pale,
      new THREE.BoxGeometry(Math.hypot(span, rise), h > 1 ? .2 : .12, wall + .14).rotateZ(angle).rotateY(yaw),
      p(span / 2, rise / 2 + h, d));
    if (main) for (let j = 0; j <= 5; j++) b.box(m.pale, p(j * span / 5, j * rise / 5 + .63, d),
      [.4, 1.05, wall + .1], 0, yaw);
  }
}
