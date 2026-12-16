import type { Vec3 } from '../../../scene';
import { axis, bay, rim, sides, span, type Masonry, type Tone } from './colosseum-masonry';

const floor = 5.56;

function fragment(g: Masonry, t: Tone, [x, y, z]: Vec3, w: number) {
  const r = g.random;
  const edge = (s: number, d: number, h: number): Vec3 => [x + w * s * (.22 + r() * .44),
    y + w * (h + .16 * r()), z + w * d * (.19 + r() * .41)];
  g.prism(t, [edge(-1, -1, -.4), edge(1, -1, -.4), edge(1, 1, -.4), edge(-1, 1, -.4)],
    [edge(-1, -1, .19), edge(1, -1, .12), edge(1, 1, .37), edge(-1, 1, .22)], .81 + .31 * r());
}

// A section of the inclined walls exposed by the loss of the seating. Their
// upper surfaces are fractured concrete; only some bays still carry a vault.
function cuneus(g: Masonry, i: number, upper: boolean, roof: boolean) {
  const { m, random } = g;
  const outer = upper ? 18.6 : 30.34, inner = upper ? 27.2 : 43.55, bottom = upper ? 16.23 : floor;
  const high = upper ? 27.48 : 15.86, low = upper ? 21.92 : 9.52;
  const rib = span(rim(i - .5, outer), rim(i - .5, inner));
  const w = .49 + random() * .27, n = g.studio.high ? 4 : 2;
  const collapse = roof ? .32 : .67 + 2.8 * random();
  const cut = (k: number) => {
    const d = rib.w * (k / n - .5), y = high + (low - high) * k / n - collapse * random();
    return { a: rib.p(d, bottom, -w), b: rib.p(d, bottom, w),
      c: rib.p(d, y, -w + random() * .14), d: rib.p(d, y - random() * .26, w - random() * .15) };
  };
  let a = cut(0);
  for (let k = 1; k <= n; k++) {
    const b = cut(k), brick = random() < .84 ? m.russet : m.umber;
    g.quad(brick, b.a, a.a, a.c, b.c, .88, .52);
    g.quad(brick, a.b, b.b, b.d, a.d, .84, .53);
    g.quad(m.core, a.d, b.d, b.c, a.c, .82 + random() * .25);
    a = b;
  }
  g.quad(m.core, a.b, a.a, a.c, a.d, .81, .65);
  if (roof) {
    const at = (s: number, k: number, down = 0) => {
      const t = k / 5, edge = i + s;
      const rise = Math.sin(Math.PI * t) * (.29 * Math.cos(3 * k + 7 * edge) - .24 * Math.sin(4 * edge));
      return rim(edge, outer + (inner - outer) * t, high + (low - high) * t + rise - down);
    };
    for (let k = 0; k < 5; k++) {
      const socket = k === 2 && i % 3 === 0;
      const cut = socket ? .97 : 0;
      g.quad(socket ? m.tuff : m.core, at(-.5, k + 1, cut), at(.5, k + 1, cut),
        at(.5, k, cut), at(-.5, k, cut), socket ? .31 : .72 + random() * .28);
      for (const s of sides) g.quad(m.russet, at(s * .5, k, 1), at(s * .5, k + 1, 1),
        at(s * .5, k + 1), at(s * .5, k), .95, .55);
      if (socket) for (const j of [k, k + 1])
        g.quad(m.tuff, at(-.5, j, 1), at(.5, j, 1), at(.5, j), at(-.5, j), .88, .52);
      if (g.studio.high && random() < .6) fragment(g, m.tuff, at(-.47, k), .54);
    }
    const f = span(rim(i + .5, inner), rim(i - .5, inner));
    g.arch(m.russet, f, bottom, low - (upper ? 2.14 : 1.55), low, f.w * .327, 1.43, undefined, .83);
    for (let k = 0; k < 3; k++) fragment(g, m.core, f.p((k - 1) * f.w / 3, low, .12), .69);
  } else {
    for (let k = 0; k < (g.studio.high ? 5 : 2); k++)
      fragment(g, k % 3 ? m.core : m.umber, rib.p(rib.w * .47, bottom + random() * (low - bottom - 1), 0), w * 1.49);
  }
}

function cavea(g: Masonry) {
  const { m, random } = g;
  for (let i = -39; i <= 40; i++) {
    const u = Math.abs(i);
    if (u > 1) {
      const f = bay(i, 18.16);
      g.course(m.russet, i, 21.5, 30.34, 14.97, 16.23);
      g.course(m.brick, i, 29.75, 30.51, 16.23, 17.32, .89);
      g.course(m.core, i, 29.71, 30.56, 17.32, 17.43 + random() * .19);
      const rail = bay(i, 29.86);
      g.block(m.iron, rail, 0, 17.74, 0, rail.w + .12, .036, .045);
      for (const s of sides) g.block(m.iron, rail, rail.w * .25 * s, 17.5, 0, .044, .49, .046);
      if (i >= 4 && i <= 35) {
        g.arch(m.brick, f, 16.23, 22.96, 28.18, 1.59, 1.96, undefined, .76);
        g.course(m.brick, i, 10.66, 20.3, 27.91, 29.97, .92);
        for (const s of sides) g.block(m.russet, f, s * (f.w + 1.34) / 4, 31.31, 1,
          (f.w - 1.34) / 2 + .04, 2.68, 2.02);
        g.course(m.brick, i, 18.23, 20.21, 32.65, 33.34 + .33 * random());
        if (i % 3) g.block(m.brick, f, 0, 31.31, .28, 1.4, 2.69, .35, .44);
        if (i % 2 || i % 5 === 0) {
          g.block(m.umber, f, 1.73, 29.21, 2.36, 1.12, .58, .85);
          g.block(m.tuff, f, -.76, 29.13, 2.16, .29, .35, .09, .31);
        }
      }
      if (u % 9 && u !== 20) g.arch(m.russet, bay(i, 22.3), 16.23, 20.93,
        23.24 + 1.1 * random(), 1.47, 1.72, undefined, .67);
      cuneus(g, i, true, (i >= 13 && i <= 21) || (i > -26 && i < -19) || i % 11 === 2);
    }

    if (u < 4 || u > 37) continue;
    const f = bay(i, 28.51);
    g.arch(i % 5 ? m.russet : m.umber, f, floor, 10.61 + random() * 1.24,
      15.13, f.w * .337, 1.84, undefined, .78);
    g.block(m.tuff, bay(i, 25.1), 0, 10.23, 0, 4.9, 9.63, .83, .27);
    const cover = (i > 8 && i < 26 && i !== 15 && i !== 21) ||
      (i >= -33 && i < -16) || (i > -10 && i < -5);
    cuneus(g, i, false, cover);
    if (i >= 28 && i <= 31) {
      // Small reassembly of marble seats; not a complete bank of bleachers.
      for (let k = 0; k < 9; k++) {
        const d = 47.44 - k * .739, y = 8.19 + k * .414;
        g.course(m.brick, i, d - .77, d, floor, y);
        const f = bay(i, d - .38);
        for (const s of sides) if (random() > .21)
          g.block(m.marble, f, s * f.w * .245, y, 0, f.w * .46, .362, .76, .74 + random() * .34);
      }
    } else if (u !== 20 && i % 7 !== 2) {
      const h = .62 + 1.67 * random();
      g.course(m.russet, i, 46.07, 47.79, floor, floor + h, .92);
      g.course(m.core, i, 46.06, 47.82, floor + h, floor + h + .24);
      for (let j = 0; j < 4; j++)
        fragment(g, j === 1 ? m.tuff : m.core, rim(i + random() - .5, 46.5 + random(), floor + h + .22), .69);
    }
  }
}

function podium(g: Masonry) {
  const { m, random } = g;
  for (let i = 0; i < 80; i++) {
    const f = span(rim(i + .5, 54.19), rim(i - .5, 54.19));
    const outside = Math.min(i, 80 - i) < 2 ? 35 : 29;
    g.course(m.russet, i, outside, 52.49, .1, floor - .42, .63);
    g.course(m.core, i, outside, 54.19, floor - .43, floor, .91);
    if (i % 3) g.arch(m.russet, f, .1, 3.47, floor - .37, f.w * .334, 1.48, undefined, .89);
    else g.course(m.brick, i, 52.4, 54.19, .1, floor - .37, .74);
    if (i % 5 && i < 67) g.course(m.moss, i, 53.29, 54, floor, floor + .045 + random() * .09, .87);
    g.course(m.umber, i, 52.88, 53.23, floor, floor + .21, .88);
    if (i < 28 || i > 52) {
      g.block(m.iron, f, 0, floor + .5, .94, .044, 1.04, .047);
      g.block(m.iron, f, 0, floor + .97, .94, f.w + .21, .046, .054);
    }
  }

  const cross = bay(20, 49.78);
  g.block(m.umber, cross, 0, floor + .58, 0, 2.66, 1.16, 2.21);
  g.block(m.trim, cross, 0, floor + 1.18, 0, 2.71, .25, 2.36);
  g.block(m.iron, cross, 0, floor + 3.94, 0, .243, 5.49, .24);
  g.block(m.iron, cross, 0, floor + 5.38, 0, 2.99, .238, .24);

  const f = span([-4, 0, 52.8], [4, 0, 52.8]);
  g.arch(m.umber, f, floor, 10.54, 15.69, 2.18, 2.4, m.pale);
  g.block(m.tuff, f, 0, 9.2, 10, 13, 11.33, 2, .18);
  for (const sign of sides) {
    g.block(m.pale, f, sign * 2.84, 9.11, -.13, .68, 7.1, .82);
    for (let k = 0; k < 2; k++) {
      const x = sign * (5.83 + k * 3.67), gate = span([x - 1.84, 0, 53], [x + 1.84, 0, 53]);
      g.arch(k ? m.russet : m.brick, gate, floor, 10.1, 15.31, 1.04, 2.1);
      g.block(m.russet, gate, 0, 8.6, 2.47, 3.37, 6.5, .67, .29);
      g.block(m.tuff, gate, 0, 13.6, -.03, 1.07, 1.47, .1, .24);
    }
  }
}

// Fourteen lateral passages flank the axial one. The outer pair curve with
// the perimeter. Vary both sides of a broken wall, not just its centreline.
function hypogeum(g: Masonry) {
  const { m, random } = g;
  g.block(m.tuff, axis, 0, .054, 0, 50, .105, 82, .51);
  for (const sign of sides) {
    for (let i = 0; i < 7; i++) {
      const x = sign * (2.18 + 2.7 * i), end = -37.28 * Math.sqrt(1 - (x / 23.8) ** 2);
      const width = .62 + .33 * random();
      const at = (z: number, y: number, side: number): Vec3 =>
        [x * (i < 5 ? 1 : Math.sqrt(1 - (z / 41) ** 2)) + side * width / 2, y, z];
      const broken = (z: number) => 4.18 + .64 * Math.sin(.29 * z + 2 * i) - .9 * Math.cos(.78 * z + sign * i) ** 8;
      for (let z = end, j = 0; z < 19; j++) {
        const b = z + 1.7 + random() * 1.89;
        const collapse = j % 7 ? 0 : 1.8;
        const body = [m.russet, m.tuff, m.brick, m.core][(i + Math.floor(j / 4)) % 4];
        let base = .08;
        if (j % 5 === i % 4) {
          const f = span(at(z, 0, 1), at(b, 0, 1));
          base = 3.03;
          g.arch(body, f, .1, 2.02, base, Math.min(.72, f.w * .33), width, undefined, .78);
        }
        const h = (v: number) => Math.max(base + .27, broken(v) - collapse);
        const top = (v: number, side: number) => at(v, h(v) + .45 * random(), side * (.7 + .48 * random()));
        const n = g.studio.high ? 3 : 2;
        let l = top(z, -1), r = top(z, 1);
        for (let k = 1; k <= n; k++) {
          const a = z + (b - z) * (k - 1) / n, d = z + (b - z) * k / n;
          const u = top(d, -1), v = top(d, 1);
          const tint = .71 + random() * .31;
          g.quad(body, at(d, base, -1), at(a, base, -1), l, u, tint, .53);
          g.quad(body, at(a, base, 1), at(d, base, 1), v, r, tint, .53);
          g.quad(random() < .13 ? m.moss : m.core, l, u, v, r, .86);
          if (k === 1) g.quad(body, at(a, base, -1), at(a, base, 1), r, l, tint, .4);
          if (k === n) g.quad(body, at(d, base, 1), at(d, base, -1), u, v, tint, .4);
          if (g.studio.high && random() < .59) fragment(g, m.core, at(d, h(d) + .24, random() - .5), .53);
          l = u;
          r = v;
        }
        if (j % 3 === 1) {
          const depth = 2.12 + 2.14 * random();
          const x = at(z, 0, -sign)[0];
          g.block(m.umber, axis, x, depth / 2, z, width, depth, .74, .83);
          fragment(g, m.core, [x, depth, z], width);
        }
        if (i > 0 && j % 4 === 1 && Math.abs(z) < 12)
          g.block(m.brick, axis, x - sign * 1.29, 1.28, z, 2.6, 2.56, .64, .83);
        z = b;
      }
    }
    g.block(m.iron, axis, sign * .76, 1.49, -8, .054, .074, 53);
    for (let j = -34; j <= 18; j += 2)
      g.block(m.iron, axis, sign * .76, .94, j, .054, 1.11, .056);
  }
  g.block(m.oak, axis, 0, .327, -8, 1.57, .131, 53, .94);
  // Present partial deck over the eastern end, not an arena full of sand.
  const edge = Math.acos(-18 / 40), w = 24 * Math.sin(edge);
  const arc = (t: number, s: number): Vec3 => [s * 24 * Math.sin(t), floor + .18, -40 * Math.cos(t)];
  for (let k = 0; k < 16; k++) {
    const a = edge + k * (Math.PI - edge) / 16, b = a + (Math.PI - edge) / 16;
    g.quad(m.trim, arc(b, -1), arc(b, 1), arc(a, 1), arc(a, -1), .94);
  }
  g.block(m.oak, axis, 0, floor - .17, 18.19, 2 * w, .68, .43);
  for (const y of [.46, .79, 1.24]) g.block(m.oak, axis, 0, floor + y, 18.12, 2 * w, .08, .11);
  for (let j = -12; j <= 12; j++) g.block(m.oak, axis, j / 12 * w, floor + .54, 18.12, .11, 1.42, .17);
}

export async function arena(g: Masonry, pause?: () => Promise<void>) {
  cavea(g);
  g.finish('Cavea');
  await pause?.();
  podium(g);
  hypogeum(g);
  g.finish('Ipogei');
}
