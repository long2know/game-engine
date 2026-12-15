import * as THREE from 'three';
import type { Studio } from './art';
import { sheet } from './basilica-masonry';
import { plaque, sides, stem, up, workshop } from './piazza-stone';
import { level, spiral } from './route';
import type { Vec3 } from '../../scene';

const tau = 2 * Math.PI;
const count = 96, step = tau / count;
const inner = spiral.radius - spiral.width / 2, outer = inner + spiral.width;
const rise = (level.first - level.street) / count;

function relief() {
  const bronze = plaque('Momo / bronze scrollwork', 1024, 256, g => {
    const patina = g.createLinearGradient(0, 0, 0, 256);
    for (const [t, color] of [[0, '#b1a37c'], [.07, '#46493d'], [.5, '#262b2b'], [.94, '#48483d'], [1, '#b49a69']] as const)
      patina.addColorStop(t, color);
    g.fillStyle = patina;
    g.fillRect(0, 0, 1024, 256);
    g.translate(512, 126);
    g.lineCap = 'round';
    function chase(d: string, width: number) {
      const path = new Path2D(d);
      for (const [shift, tone, scale] of [[5, '#0f1919', 1.35], [-3, '#d6caa5', 1], [0, '#77715b', .85],
        [2, '#3c4944', .56], [-1, '#b4a180', .16]] as const) {
        g.save();
        g.translate(0, shift);
        g.strokeStyle = tone; g.lineWidth = width * scale;
        g.stroke(path);
        g.restore();
      }
    }
    for (const sign of sides) {
      g.save(); g.scale(sign, 1);
      for (const y of [-104, 106]) chase(`M0 ${y}H512`, 7);
      chase('M0 -69 Q60 -39 64 -75 Q73 52 0 85 M3 -40 L34 -29 L24 21 L0 44', 14);
      chase('M68 59 C125 90 117 -66 225 -75 C373 -88 353 94 244 71 C155 55 201 -45 256 -10 Q283 3 259 25', 15);
      chase('M329 -7 C386 107 492 76 482 -2 C477 -73 383 -78 401 -26 Q416 9 439 -18', 12);
      for (let k = 0; k < 5; k++) {
        g.save(); g.translate(125 + k * 38, 76 - k * 2); g.rotate(-.8 + .33 * k);
        chase('M0 0 Q-18 -21 6 -39 Q22 -21 0 0', 6);
        g.restore();
      }
      g.restore();
    }
  });
  bronze.alphaTest = 0;
  bronze.map!.wrapS = THREE.RepeatWrapping;
  bronze.metalness = .36;
  bronze.roughness = .49;
  bronze.bumpMap = bronze.map;
  bronze.bumpScale = .035;
  return bronze;
}

export function buildSpiral(s: Studio) {
  const { b, m } = workshop(s);
  const rail = relief(), lining = s.finish('stone', '#77726b'), stepStone = s.finish('marble', '#8d7d6d');
  const lamp = s.finish('glass', '#ffe5a1'), sky = s.finish('glass', '#f8f5e8');
  const at = (a: number, r: number, y: number): Vec3 =>
    [spiral.x + Math.sin(a) * r, y, spiral.z + Math.cos(a) * r];

  // The visitor strand meets the entry bridge above the exit, not a second
  // landing in the same plane. The intertwined return strand is exhibit-only.
  for (const offset of [0, Math.PI]) {
    for (let i = 0; i < count; i++) {
      const a = offset + i * step, mid = a + step / 2, h = level.first - i * rise;
      const point = (u: number, v: number, y: number) => at(a + step * u, outer - v * spiral.width, y);
      b.add(stepStone, sheet(2, 1, (u, v) => point(u, v, h)));
      b.add(m.limestone, sheet(1, 1, (u, v) => point(1, u, h - rise + rise * v)));
      b.add(m.white, sheet(2, 1, (u, v) => point(.89 + .11 * u, v, h + .004)));
      b.add(m.pale, sheet(2, 1, (u, v) => point(1 - u, v, h - .26 + rise * u)));
      if (!offset) s.solid(`Momo tread ${i}`, at(mid, spiral.radius, h - .101),
        [2 * outer * Math.tan(step / 2) + .01, .202, spiral.width + .03], mid, true);
      for (const r of [inner, outer]) {
        const sign = r === inner ? -1 : 1;
        const p = (u: number, y: number) => at(a + u * step, r, h + y - rise * u);
        if (!offset) s.solid(`Momo guard ${i}/${r}`, p(.5, .476), [r * step + .13, 1.29, .18], mid);
        for (const [top, bottom, thickness, material] of [
          [1.13, 1.002, .217, m.bronze], [1.155, 1.1, .162, m.gold],
          [.133, -.265, .202, m.pale], [.153, .086, .248, m.limestone],
        ] as const) {
          const chord = 2 * r * Math.sin(step / 2);
          const slope = -Math.atan2(rise, chord);
          b.add(material, new THREE.BoxGeometry(Math.hypot(chord, rise) + .014, top - bottom, thickness)
            .rotateZ(slope).rotateY(mid), p(.5, (top + bottom) / 2));
        }
        if (i % 8 === 0) b.cylinder(m.bronze, p(0, .47), .115, 1.31, up, 8);
        for (const face of sides) {
          const d = r + sign * face * .072;
          b.add(rail, sheet(2, 1, (u, v) =>
            at(a + step * u, d, h + .053 + 1.007 * (sign === face ? v : 1 - v) - rise * u),
          [.125, 1], [(i % 8) / 8, 0]));
        }
      }
    }
  }
  for (const [x, h] of [[435, level.street], [447, level.first]]) {
    b.box(m.pale, [x, h - .17, spiral.z - spiral.radius], [12, .34, spiral.width]);
    for (const side of sides) {
      const z = spiral.z - spiral.radius + side * 1.98;
      b.box(m.pale, [x, h - .033, z], [12, .34, .2]);
      b.box(m.gold, [x, h + 1.085, z], [12, .083, .18]);
      for (const facing of sides) {
        const panel = new THREE.PlaneGeometry(12, .945).rotateY(facing > 0 ? 0 : Math.PI);
        const uv = panel.getAttribute('uv');
        for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * 3);
        b.add(rail, panel, [x, h + .607, z + facing * .064]);
      }
    }
  }
  b.cylinder(lining, at(0, 0, level.street - .213), 13.41, .36, up, 64);
  b.turned(m.pale, at(0, 0, level.street), up, [[1.09, 0], [1.09, .16], [.56, .23], [.515, 1.2],
    [.67, 1.27], [.67, 1.39], [0, 1.39]], 24);
  b.cylinder(m.bronze, at(0, 0, level.street + 1.62), .41, .47, up, 28);
  for (let i = 0; i < 32; i++) {
    const a = tau * (i + .5) / 32;
    const bottom = i < 6 ? .7 : i >= 26 ? 6.89 : level.street - .3;
    const top = 12.94;
    b.box(lining, at(a, 12.9, (top + bottom) / 2), [2.608, top - bottom, .359], 0, a);
    if (i % 2) {
      b.box(m.bronze, at(a, 12.518, 8.87), [.41, 1.06, .45], 0, a);
      b.cylinder(lamp, at(a, 12.46, 9.61), .269, .56, up, 8, .143);
    }
    stem(b, m.bronze, at(a, 10.6, 12.56), at(a, 12.8, 11.54), .23, .162);
  }
  b.turned(m.plaster, at(0, 0, 0), up, [[7.91, 12.97], [7.93, 12.64], [10.32, 12.59], [10.48, 12.24],
    [12, 12.14], [12.04, 11.96], [12.27, 11.53], [12.96, 11.53]], 64);
  b.add(m.white, new THREE.RingGeometry(7.91, 13.52, 64).rotateX(Math.PI / 2), at(0, 0, 12.94));
  b.add(sky, new THREE.CircleGeometry(8.7, 8).rotateX(Math.PI / 2), at(0, 0, 12.83));
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8, b1 = a + tau / 8;
    for (const r of [1.18, 2.48, 7.92, 8.46]) stem(b, m.iron, at(a, r, 12.63), at(b1, r, 12.63), .063, .063);
    stem(b, m.iron, at(a, .12, 12.61), at(a, 8.53, 12.61), .062, .062);
    for (const sign of sides)
      stem(b, m.bronze, at(a + Math.PI / 8 + sign * .15, 3.15, 12.655),
        at(a + Math.PI / 8 + sign * .24, 7.64, 12.655), .044, .044);
  }
  b.finish(s.root, 'Musei / Scala di Giuseppe Momo');
}
