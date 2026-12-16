import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { sides } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { severus, titus } from './forum-arches';
import { civicForum } from './forum-civic';
import { planting, visitorPath } from './forum-garden';
import { skyline } from './forum-skyline';
import { temples } from './forum-temples';
import { maxentius, venus } from './forum-vaults';
import { vestals } from './forum-vestals';
import { forumYard, half, Plot, type Tone } from './forum-yard';

// Metres from the Severan arch. U points NE across the Forum towards Via
// dei Fori Imperiali; V parallels the road's setback line (U = 105.42).
// The visitor plan, survey dimensions and detail credits are in forum/CREDITS.txt.
const sacra: Vec2[] = [[1.76, -24], [0, 0], [-1.37, 19], [-1.68, 42], [0, 63], [0, 196],
  [3, 222], [4, 246], [.5, 268], [-2.66, 292], [-6.13, 311], [-18, 345], [-36.99, 379],
  [-33.85, 397.362], [-29.12, 425], [-17.7, 471], [-5.02, 532], [3, 579]];

function meadow(p: Plot) {
  const sections = [[-75, -81, 1], [-52, -117, 59], [-21, -154, 72], [17, -183, 75],
    [85, -185, 75], [153, -173, 75], [242, -181, 75], [318, -175, 75], [395, -159, 75],
    [453, -126, 75], [504, -105, 73], [543, -75, 55], [576, -42, 11]];
  const nx = 34, field = new THREE.PlaneGeometry(1, 1, nx, sections.length - 1);
  const v = field.getAttribute('position');
  for (const [j, [along, lo, hi]] of sections.entries()) for (let i = 0; i <= nx; i++)
    v.setXYZ(j * (nx + 1) + i, lo + (hi - lo) * i / nx, 0, along);
  field.computeVertexNormals();
  p.mesh(p.m.turf, field, 0, .015, 0);
}

function ribbon(p: Plot, path: Vec2[], t: Tone, y: number, width: number) {
  const surface = new THREE.PlaneGeometry(width, 1, 1, path.length - 1);
  const v = surface.getAttribute('position');
  for (const [i, [x, z]] of path.entries()) {
    const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)];
    const k = width / (2 * Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (const side of sides)
      v.setXYZ(2 * i + (side + 1) / 2, x + side * (b[1] - a[1]) * k, y, z - side * (b[0] - a[0]) * k);
  }
  surface.computeVertexNormals();
  p.mesh(t, surface, 0, 0, 0);
}

function paving(p: Plot) {
  const { m } = p;
  meadow(p);
  for (const [i, path] of ([
    [[75.32, 63], [0, 63]], [[75.32, 196], [-22, 196]], [[75.32, 367], [-30.4, 367]],
    [[-1, 19], [-52, 19], [-61, 27]], [[-56, 10], [-55, 102], [-43, 113], [-38, 120], [-36, 146], [-38, 159]],
    [[-1, 136], [-20, 124], [-48, 114], [-81, 113], [-128, 111]], [[0, 163], [-24, 161], [-57, 155], [-94, 157]],
    [[-96, 112], [-97, 132], [-93, 158], [-86, 212], [-86, 241], [-73, 324], [-55, 344], [-41, 380]],
    [[6, 256], [-12, 256], [-78, 244]],
    [[-32, 408], [-80, 402], [-162, 404]], [[-35.6, 387], [-8, 394], [7, 374], [9, 366]],
    [[0, 29.2], [15.63, 28.68], [28.71, 33.323]], [[-6.13, 311], [15.38, 310.582]],
    [[-22, 196], [-36, 189], [-44, 186], [-60, 186], [-64.7, 192]], [[4, 236], [13.39, 235.97]],
  ] as Vec2[][]).entries()) ribbon(p, path, m.gravel, .029 + i * .002, i < 3 ? 6.48 : 4.27);
  ribbon(p, sacra, m.gravel, .058, 10.76);
  ribbon(p, sacra, m.basalt, .074, 5.88);
  for (let i = 1; i < sacra.length; i++) {
    const [x, z] = sacra[i - 1], [u, v] = sacra[i], len = Math.hypot(x - u, z - v);
    const f = p.at(x, z, Math.atan2(u - x, v - z));
    for (const side of sides) for (let a = 0; a < len;) {
      const d = 1.05 + p.rand() * 2.031;
      a += d;
      const along = z + (v - z) * a / len;
      if (p.rand() < .28 || [0, 63, 196, 367, 397].some(center => Math.abs(along - center) < 5)) continue;
      f.block(p.rand() < .55 ? m.ashlar : m.pale, side * (3.02 + p.rand() * .14), .013, a - d / 2,
        .29 + p.rand() * .16, .08 + p.rand() * .099, d - .082, .66 + .36 * p.rand());
    }
  }
}

export async function buildForum(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const yard = await forumYard(s, art);
  const p = new Plot(yard, [476, 0, -242], -Math.atan2(466, 742), 'Foro Romano');
  paving(p);
  yard.finish('Via Sacra');
  await pause?.();
  severus(p.at(0, 0, -.073, 'Arco di Settimio Severo'));
  yard.finish('Settimio Severo');
  await pause?.();
  temples(p);
  yard.finish('Templi del Foro');
  await pause?.();
  await civicForum(p, pause);
  yard.finish('Comizio e basiliche');
  await pause?.();
  vestals(p);
  yard.finish('Vesta e Via Nova');
  await pause?.();
  skyline(p);
  yard.finish('Campidoglio e chiese');
  await pause?.();
  await maxentius(p.at(40.11, 310.18, -half + .142, 'Basilica di Massenzio'), pause);
  yard.finish('Basilica di Massenzio');
  await pause?.();
  titus(p.at(-33.85, 397.362, .17, 'Arco di Tito'));
  venus(p.at(28.32, 456.91, .235, 'Tempio di Venere e Roma'));
  yard.finish('Velia');
  await pause?.();
  await planting(p.at(0, 0, 0, 'Orti e frammenti'), pause);
  await pause?.();
  visitorPath(p.at(0, 0, 0, 'Percorso'));
  yard.finish('Pini e frammenti');
}
