import type { Vec3 } from '../../../scene';
import { axis, sides, span, type Masonry } from './colosseum-masonry';

function guard(g: Masonry, a: Vec3, b: Vec3) {
  const f = span(a, b), { p, w } = f, { iron } = g.m;
  const n = Math.ceil(w / 1.5);
  const bar = (u: number, v: number, h: number) => {
    const edge = (k: number): [Vec3, Vec3, Vec3, Vec3] => [p(-w / 2, u + k, -.032), p(w / 2, v + k, -.032),
      p(w / 2, v + k, .032), p(-w / 2, u + k, .032)];
    g.prism(iron, edge(0), edge(h));
  };
  for (let j = 0; j <= n; j++) {
    const y = a[1] + (b[1] - a[1]) * j / n, h = 1.09 + Math.min(y, .19);
    g.block(iron, f, w * (j / n - .5), y + 1.09 - h / 2, 0, .063, h, .088);
  }
  for (const y of [.19, .48, .76, 1.055]) bar(a[1] + y, b[1] + y, y > 1 ? .068 : .022);
  g.solid('Parapetto', f, 0, (a[1] + b[1] + 1.12) / 2, 0, w + .07, Math.abs(b[1] - a[1]) + 1.12, .088);
}

function passage(g: Masonry, z0: number, z1: number, y0: number, y1: number, roof: boolean) {
  const { m } = g;
  for (const s of sides) {
    const edge = (a: number, b: number): [Vec3, Vec3, Vec3, Vec3] => [
      [s * 2.67, a, z0], [s * 5.8, a, z0], [s * 5.8, b, z1], [s * 2.67, b, z1],
    ];
    g.prism(m.brick, edge(0, 0), edge(y0 + 5.2, y1 + (roof ? 5.2 : 1.14)), .79, .49);
      g.solid('Fornice', axis, s * 4.23, 5.3, (z0 + z1) / 2, 3.15, 10.6, z1 - z0);
    guard(g, [s * 2.21, y0, z0], [s * 2.21, y1, z1]);
  }
  const f = span([-5.8, 0, z0], [5.8, 0, z0]);
  g.arch(m.umber, f, y0, y0 + 3.71, y0 + 7.76, 2.45, .53, m.stone, .88);
  for (const s of sides) {
    g.block(m.stone, f, s * 2.64, y0 + 3.71, .23, .65, .21, 1.11);
    g.block(m.trim, f, s * 2.64, y0 + .43, .28, .64, .86, .9);
    if (z1 - z0 > 2) for (let j = 1; j < 7; j++) {
      const z = z0 + j, y = y0 + j / (z1 - z0) * (y1 - y0);
      g.block(m.umber, axis, s * 2.67, y + .16, z, .19, .91, 1.01, .7);
      if (j % 3 === 1) {
        g.block(m.stone, axis, s * 2.69, y + 1.48, z, .24, .56, .93, .64);
        g.block(m.tuff, axis, s * 2.57, y + 1.49, z, .03, .091, .183, .24);
      }
    }
  }
  if (!roof) {
    const z = z0 + .57;
    g.block(m.repair, f, 0, y0 + 9.14, .24, 11.58, 4.41, .61);
    g.quad(m.mural, [-3, y0 + 6, z], [3, y0 + 6, z], [3, y0 + 11.28, z], [-3, y0 + 11.28, z],
      1.1, 1, [0, 0, 1, 1]);
    for (const s of sides) {
      g.block(m.stone, f, s * 3.43, y0 + 5.5, .55, .86, 10.75, .76);
      g.block(m.pale, f, s * 3.43, y0 + 7.63, .58, 1.26, .56, .98);
      for (const x of [6.48, 10.96]) {
        const flank = span([s * x + 2.27, 0, z - 1], [s * x - 2.27, 0, z - 1]);
        g.arch(m.brick, flank, y0, y0 + 5.9, y0 + 9.83, 1.41, 2.8, m.umber);
        g.block(m.russet, flank, 0, y0 + 3.8, 3.92, 4.61, 7.64, .91, .38);
        g.block(m.stone, flank, 0, y0 + 9.76, 1, 4.5, .24, 2.64);
      }
      for (let j = 0; j < 7; j++) {
        const v = y0 + 5.04 - j * .15;
        g.block(m.core, axis, s * 3.3, v, z + j + .29, 1.19, .37 + .33 * g.random(), 1.04);
        g.block(m.umber, axis, s * 4.57, v - .16, z + j + .22, 1.59, .38 + .38 * g.random(), 1.16);
      }
    }
    return;
  }
  const shell = (k: number, z: number, y: number): Vec3 =>
    [2.675 * Math.cos(k * Math.PI / 16), y + 3.73 + 2.675 * Math.sin(k * Math.PI / 16), z];
  for (let k = 0; k < 16; k++) g.quad(m.core, shell(k, z0, y0), shell(k, z1, y1),
    shell(k + 1, z1, y1), shell(k + 1, z0, y0), .63);
}

// With continuous ground under the whole site, carry the route up over the
// hypogeum rather than cutting through the parent city's ground and collider.
export function westPassage(g: Masonry) {
  const { m } = g;
  const tread = .4, rise = .16, landing = 1.5, steps = 18;
  let z = -76, y = 0;
  function step(length: number) {
    g.block(m.flags, axis, 0, y - .08, z + length / 2, 5.36, .16, length, .81);
    g.block(m.trim, axis, 0, y - .017, z + .027, 4.39, .034, .069);
    g.solid('Gradino', axis, 0, y - .08, z + length / 2, 5.36, .16, length, true);
    z += length;
  }
  for (let j = 0; j < 3; j++) {
    const z0 = z, y0 = y;
    for (let k = 0; k < steps; k++) {
      y += rise;
      step(tread);
    }
    passage(g, z0, z, y0, y, j < 2);
    if (j < 2) {
      passage(g, z, z + landing, y, y, true);
      step(landing);
    }
  }
  const deck = (a: number, b: number, w: number) => {
    const d = b - a, centre = (a + b) / 2;
    g.block(m.russet, axis, 0, (y - .28) / 2, centre, w, y - .28, d);
    g.block(m.flags, axis, 0, y - .14, centre, w, .28, d);
    g.solid('Belvedere', axis, 0, y / 2, centre, w, y, d, true);
  };
  deck(z, -42, 14.5);
  deck(-42, -38.4, 6.55);
  for (const s of sides) {
    guard(g, [s * 2.21, y, z], [s * 7.17, y, z]);
    guard(g, [s * 7.17, y, z], [s * 7.17, y, -42.1]);
    guard(g, [s * 7.17, y, -42.1], [s * 3.2, y, -42.1]);
    guard(g, [s * 3.2, y, -42.1], [s * 3.2, y, -38.5]);
  }
  guard(g, [-3.2, y, -38.5], [3.2, y, -38.5]);
  g.finish('Porta Triumphalis');
}
