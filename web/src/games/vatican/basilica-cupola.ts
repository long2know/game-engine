import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import {
  archway, Bay, fragment, half, inset, oval, pilaster, revet, sculpture, sheet, strand, turn, type Works,
} from './basilica-masonry';
import { inscription } from './basilica-mosaic';

const centre: Vec3 = [0, 0, -60];
const bays = 16, span = turn / bays;
const mosaic: [number, number] = [2048, 800];

function polar(a: number, r: number, y: number): Vec3 {
  return [Math.sin(a) * r, y, -60 + Math.cos(a) * r];
}

function ledge(w: Works, mat: THREE.Material, y: number, inner: number, outer: number, height: number) {
  w.b.turned(mat, centre, [0, 1, 0], [
    [inner, y], [outer, y], [outer, y + height], [inner, y + height], [inner, y],
  ], outer < 4 ? 24 : w.s.high ? 64 : 48);
}

function loggia(f: Bay, i: number) {
  const { m } = f.works;
  f.plane(m.shade, [0, 10.24, .895], [2.52, 2.92]);
  f.arch(m.marble, [0, 10.58, 1.1], .84, .15, .22);
  f.add(m.panels, inset(oval(1.29, 1.53), 192 * i + 21, 443, 150, 367), [0, 10.37, .935]);
  // The pairs of antique spiral columns frame Bernini's balconies of the relics.
  for (const sign of [-1, 1]) {
    f.add(m.marble, sheet(10, 18, (u, v) => {
      const a = turn * v * 2.5, t = turn * u + a;
      return [sign * .95 + .05 * Math.sin(a) + .138 * Math.sin(t), 9.05 + 2.25 * v,
        1.21 + .05 * Math.cos(a) + .138 * Math.cos(t)];
    }));
    for (const y of [9.16, 11.38]) f.box(m.cream, [sign * .95, y, 1.21], [.41, .18, .42]);
    f.add(m.marble, new THREE.BoxGeometry(1.44, .16, .46).rotateZ(-sign * .28), [sign * .64, 11.61, 1.25]);
  }
  f.box(m.cream, [0, 9.51, 1.61], [2.94, .121, .31]);
  for (let k = -5; k <= 5; k++) f.turned(m.marble, [k * .256, 8.94, 1.61],
    [[.086, 0], [.046, .14], [.095, .32], [.052, .51]], 6);
}

function crossing(w: Works) {
  const { m } = w;
  for (let i = 0; i < 4; i++) {
    const a = i * half, corner = a + half / 2;
    const f = new Bay(w, polar(a, 11, 0), a + Math.PI);
    // A pendentive fans out from a square pier and finishes at a true circle.
    const spandrel = (x: number, v: number): Vec3 => {
      const base = 14.25 + Math.sqrt(Math.max(0, 9.2 ** 2 - x * x));
      const t = 1 - v + v * 10.7 / Math.hypot(x, 11);
      return [x * t, base + (26.8 - base) * v, 11 - 11 * t];
    };
    f.add(m.ochre, sheet(56, 5, (u, v) => spandrel(22 * (u - .5), v)));
    for (const side of [-1, 1]) {
      const field = sheet(14, 5, (u, v) => {
        const point = spandrel(side * (1.71 + 7.41 * u), .157 + v * .788);
        point[2] += .042;
        return point;
      });
      f.add(m.figures, fragment(field, 15));
    }
    f.arch(m.marble, [0, 14.25, .25], 9.04, .92, .32, 36);
    f.arch(m.gold, [0, 14.25, .28], 9.11, .14, 0, 36);
    f.add(m.heaven, inset(sheet(48, 1, (u, v) => [
      -(9.32 + v * .39) * Math.cos(Math.PI * u), (9.32 + v * .39) * Math.sin(Math.PI * u), 0,
    ]), 128, 672, 1920, 64, mosaic), [0, 14.25, .29]);
    f.arch(m.gold, [0, 14.25, .4], 9.76, .22, .18, 36);

    const pier = new Bay(w, polar(corner, 13.45, 0), Math.PI + corner);
    pier.box(m.stone, [0, 7.13, 0], [3.95, 14.26, 1.75], `crossing-${i}`);
    pier.plane(m.shade, [0, 4.26, .89], [2.34, 5.6]);
    pier.add(m.shade, oval(2.34, 2.34), [0, 7.05, .9]);
    pier.arch(m.marble, [0, 7.05, 1], 1.15, .19, .18);
    for (const sign of [-1, 1]) {
      pilaster(pier, sign * 1.6, 12, .73, .855);
      const cheek = new Bay(w, pier.world([sign * 1.975, 0, 0]), pier.yaw + sign * half);
      cheek.box(m.marble, [0, 6.5, .041], [1.38, 10.24, .09]);
      revet(cheek, 4 + i % 2, 1.14, 9.93, [0, 6.5, .096]);
      cheek.box(m.verde, [0, .38, .041], [1.73, .76, .1]);
      for (const h of [1.21, 11.85, 13.53]) cheek.box(m.cream, [0, h, .09], [1.9, .26, .24]);
    }
    pier.box(m.marble, [0, .83, 1.15], [2.28, 1.66, 1.54], `plinth-${i}`);
    pier.box(m.marble, [0, 1.7, 1.15], [2.53, .24, 1.81]);
    pier.box(m.shade, [0, .74, 1.93], [1.97, 1, .046]);
    pier.box(m.cream, [0, .74, 1.96], [1.86, .87, .056]);
    sculpture(pier, [0, 1.79, 1.085], [3.13, 2.83, 2.56, 3.04][i], [5.43, 5.25, 5.41, 5.38][i], i);
    for (const h of [8.79, 11.95, 13.45, 14.05]) {
      pier.box(m.marble, [0, h, 1], [4.28, .31, 1.41]);
      pier.box(m.gold, [0, h + .18, 1.07], [4.32, .08, 1.42]);
    }
    loggia(pier, i);
    const tondo = new Bay(w, polar(corner, 11.91, 20.43), Math.PI + corner);
    tondo.add(m.tondi, inset(oval(5.25, 5.25), 384 * (i % 2), 384 * Math.floor(i / 2),
      384, 384, [768, 768]).rotateX(.4), [0, 0, .065]);
    tondo.add(m.gold, new THREE.TorusGeometry(2.63, .09, 5, 32).rotateX(.4));
    tondo.add(m.heaven, inset(sheet(40, 1, (u, v) => [
      (2.68 + .21 * v) * Math.sin(turn * u), (2.68 + .21 * v) * Math.cos(turn * u), 0,
    ]), 128, 672, 1920, 64, mosaic).rotateX(.4));
  }
}

function pediment(f: Bay, index: number) {
  const { m } = f.works;
  f.box(m.cream, [0, 38.47, .42], [2.55, .21, .49]);
  f.box(m.gold, [0, 38.64, .43], [2.74, .11, .55]);
  for (const sign of [-1, 1]) {
    f.box(m.shade, [sign * 1.8, 36.38, .13], [.87, 8.66, .34]);
    f.box(m.marble, [sign * 1.63, 36.45, .37], [.42, 8.9, .47]);
    f.box(m.cream, [sign * 1.21, 35.26, .21], [.17, 6.38, .43]);
    for (const y of [32.37, 39.88, 40.49]) f.box(m.gold, [sign * 1.63, y, .42], [.62, .18, .66]);
    f.add(m.panels, inset(new THREE.PlaneGeometry(.52, .52), 1152, 0, 256, 256), [sign * 1.63, 39.5, .617]);
    if (index % 2) f.add(m.marble, new THREE.BoxGeometry(1.65, .21, .39)
      .rotateZ(-sign * .51), [sign * .67, 39.17, .58]);
  }
  if (!(index % 2)) {
    f.add(m.marble, sheet(14, 1, (u, v) => {
      const a = (u - .5) * Math.PI * .68, r = 1.46 + v * .19;
      return [r * Math.sin(a), 38 + r * Math.cos(a), .73];
    }));
  }
  const bust = index % 4;
  f.add(m.panels, inset(oval(1.13, 1.13), 192 * bust + 25, index < 8 ? 204 : 912, 142, 135).rotateX(.39),
    [0, 40.03, .79]);
  f.add(m.gold, new THREE.TorusGeometry(.573, .049, 5, 16).rotateX(.39), [0, 40.03, .79]);
}

function drum(w: Works) {
  const { b, m } = w;
  const drumBase = new Bay(w, centre);
  drumBase.turned(m.stone, [0, 0, 0], [[13.1, 23.5], [13.5, 24.25], [13.5, 31.4]], 80);
  ledge(w, m.marble, 26.74, 10.35, 13.78, .64);
  ledge(w, m.gold, 27.37, 10.21, 13.71, .16);
  ledge(w, m.cream, 27.52, 10.44, 13.55, .54);
  b.add(m.text, inscription(sheet(96, 1, (u, v) => polar(-turn * (u - .25), 10.5, 28 + 1.85 * v)), 'drum'));
  ledge(w, m.gold, 29.82, 10.28, 13.62, .22);
  ledge(w, m.marble, 30.02, 10, 14.19, .44);
  ledge(w, m.stone, 30.43, 10.53, 13.85, 1.61);
  ledge(w, m.cream, 31.75, 10.24, 14.27, .29);
  ledge(w, m.bronze, 31.34, 9.96, 10.16, .079);
  ledge(w, m.gold, 31.63, 9.91, 10.23, .093);
  for (let i = 0; i < bays; i++) {
    const a = span * (i + .5);
    const f = new Bay(w, polar(a, 10.9, 0), a + Math.PI);
    const outside = new Bay(w, polar(a, 12.24, 0), a);
    f.plane(m.glass, [0, 35.87, -.82], [2.31, 7.8]);
    f.box(m.bronze, [0, 35.86, -.42], [.073, 7.7, .12]);
    for (const h of [34.61, 37.22, 38.58]) f.box(m.bronze, [0, h, -.42], [2.3, .095, .13]);
    archway(f, 38.58, 1.14, 41.08, 1.33, false);
    pediment(f, i);
    for (let j = 0; j < 7; j++) {
      const t = span * (i + j / 7);
      b.box(m.bronze, polar(t, 10.08, 31.03), [.06, 1.26, .08], 0, t);
      b.box(m.cream, polar(t, 10.24, 41.75), [.23, .43, .34], 0, t);
    }
    for (const side of [-1, 1]) {
      f.box(m.stone, [side * 1.81, 36.52, -.67], [1.34, 9.06, 1.34]);
      outside.turned(m.stone, [side * 1.81, 0, .45], [
        [.49, 32], [.49, 32.78], [.38, 32.87], [.37, 39.51], [.51, 39.92], [.53, 40.28],
      ], 10);
      outside.box(m.cream, [side * 1.81, 40.62, .42], [1.26, .81, 1.61]);
      outside.box(m.stone, [side * 1.81, 32.14, .42], [1.28, .7, 1.6]);
    }
    if (i % 2) outside.arch(m.marble, [0, 38.58, .15], 1.16, .34, .38);
    else for (const side of [-1, 1]) {
      outside.add(m.cream, new THREE.BoxGeometry(1.73, .32, .47).rotateZ(-side * .38), [side * .75, 39.64, .1]);
    }
    outside.box(m.stone, [0, 41.01, .49], [5.18, .34, 2.15]);
  }
  ledge(w, m.gold, 40.83, 10.26, 13.11, .23);
  ledge(w, m.cream, 41.04, 10, 14.26, .51);
  ledge(w, m.ochre, 41.54, 10.4, 13.77, .59);
  ledge(w, m.gold, 42.09, 10.18, 13.77, .33);
  ledge(w, m.stone, 42.42, 10.67, 14.1, .52);
}

function calotte(w: Works, outer: boolean) {
  const { b, m, s } = w;
  const r = outer ? 13.71 : 10.71, rise = outer ? 23.46 : 19.61;
  const start = outer ? 42.87 : 42.41;
  const stop = Math.acos((outer ? 2.78 : 1.86) / r);
  const radius = (v: number) => r * Math.cos(v * stop);
  const y = (v: number) => start + rise * Math.sin(v * stop);
  const steps = s.high ? (outer ? 16 : 20) : 12;
  const shell = sheet(outer ? 64 : 96, steps, (u, v) =>
    polar(turn * u * (outer ? 1 : -1), radius(v), y(v)));
  if (!outer) {
    // Rectified overhead detail: undo the radial foreshortening on the
    // ellipsoid, keeping all sixteen different figures centred between ribs.
    const uv = shell.getAttribute('uv'), top = radius(1) / y(1);
    for (let i = 0; i < uv.count; i++) {
      const v = uv.getY(i), t = (radius(v) / y(v) - top) / (r / start - top);
      uv.setXY(i, .5 + uv.getX(i), .997 - .831 * t);
    }
  }
  b.add(outer ? m.lead : m.heaven, shell);

  for (let i = 0; i < bays; i++) {
    const a = i * span;
    const rib = Array.from({ length: 11 }, (_, k) => {
      const v = k / 10 * (outer ? 1 : .92);
      return polar(a, radius(v), y(v));
    });
    b.add(outer ? m.seam : m.gold, strand(rib, outer ? .28 : .064, steps, 6));
    if (outer) {
      for (const v of [.135, .425]) {
        const width = v < .2 ? 1.29 : .91;
        const window = new Bay(w, polar(a + span / 2, radius(v) + .062, y(v)), a + span / 2);
        window.add(m.bronze, oval(width, width * 1.47).rotateX(-.99 * v));
        window.add(m.seam, new THREE.TorusGeometry(width * .52, .149, 4, 12).scale(1, 1.46, 1).rotateX(-.99 * v));
        if (v < .2) {
          window.box(m.seam, [0, -1.05, 0], [2.11, .33, .71]);
          window.box(m.seam, [0, .96, -.22], [2.11, .25, .76]);
        }
      }
    }
  }
  if (outer) for (const v of [.033, .69, .89])
    b.add(m.seam, new THREE.TorusGeometry(radius(v), .145, 5, 64).rotateX(half), [0, y(v), -60]);
}

function lantern(w: Works) {
  const { m } = w;
  const f = new Bay(w, centre);
  ledge(w, m.gold, 61.58, 1.69, 2.42, .4);
  f.add(m.text, inscription(sheet(64, 1, (u, v) => {
    const a = -turn * u, r = 2.49 - .79 * v;
    return [r * Math.sin(a), 61.405, r * Math.cos(a)];
  }), 'lantern'));
  f.turned(m.cream, [0, 0, 0], [[1.81, 66], [1.81, 61.92]], 32);
  ledge(w, m.seam, 65.62, 1.7, 3.46, .66);
  ledge(w, m.marble, 66.25, 1.67, 3.09, 1.13);
  f.turned(m.glass, [0, 0, 0], [[2.06, 67.27], [2.06, 71.58]], 24);
  f.add(m.heaven, inset(oval(4.16, 4.16), 0, 672, 128, 128, mosaic).rotateX(half), [0, 68.7, 0]);
  for (let i = 0; i < 12; i++) {
    const pier = new Bay(w, polar(i * turn / 12, 2.51, 0), i * turn / 12);
    pier.box(m.marble, [0, 69.57, 0], [.47, 4.62, 1.08]);
    pier.box(m.stone, [0, 70.98, 0], [.66, .31, 1.36]);
    pier.box(m.stone, [0, 67.67, 0], [.78, .91, 1.51]);
  }
  ledge(w, m.cream, 71.31, 1.89, 3.09, .51);
  f.turned(m.lead, [0, 0, 0], [[2.76, 71.81], [2.61, 72.36], [1.33, 73.06], [.86, 73.89], [.7, 74.31]], 32);
  f.boss(m.gold, [0, 74.66, 0], [.79, .79, .79], 20);
  f.box(m.gold, [0, 76.46, 0], [.24, 3.08, .27]);
  f.box(m.gold, [0, 77.09, 0], [1.98, .23, .25]);
}

export function buildCupola(w: Works) {
  crossing(w);
  drum(w);
  calotte(w, false);
  calotte(w, true);
  lantern(w);
}
