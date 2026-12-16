import type { Studio } from '../art';
import type { CommonSurfaces } from '../surfaces';
import { arena } from './colosseum-arena';
import { bay, Masonry, rim, sides, span, type Frame } from './colosseum-masonry';
import { westPassage } from './colosseum-visit';

// Platner & Ashby, Amphitheatrum Flavium, pp. 6–11: 80 bays, 4.20 m clear
// spans. The surviving numbered arches XXIII–LIV straddle the north entrance.
const orders = [
  { first: 0, base: 0, spring: 4.95, fascia: 8.36, cornice: 10.37, sill: 12.56 },
  { first: 2, base: 12.56, spring: 16.91, fascia: 20.11, cornice: 21.97, sill: 23.88 },
  { first: 3, base: 23.88, spring: 28.18, fascia: 31.58, cornice: 33.4, sill: 35.5 },
];

function gate(g: Masonry, f: Frame, r: number, z = .46) {
  const { p } = f;
  const h = 4.87;
  g.quad(g.m.grille, p(r, 0, z), p(-r, 0, z), p(-r, h, z), p(r, h, z), 1.1, .7, [0, 0, 1, 1]);
  g.block(g.m.iron, f, 0, h / 2, z, .074, h, .08);
  g.solid('Cancello', f, 0, h / 2, z, 2 * r + .08, h, .1);
}

function pier(g: Masonry, f: Frame, r: number, depth: number) {
  for (const sign of sides) g.solid('Pilastro', f, sign * (f.w / 2 + r) / 2, 3.88, depth / 2,
    f.w / 2 - r + .04, 7.76, depth);
}

// Ground order is Tuscan; the second has volutes, the third a flared, cut
// calathus. Only the exposed half of each engaged shaft is tessellated.
function engaged(g: Masonry, i: number, order: number) {
  const { m } = g, f = bay(i - .5), { p } = f;
  const { base, fascia, spring } = orders[order], head = fascia - .17;
  const r = .574 - order * .023, cut = i <= 4, shaft = cut ? m.repair : m.stone;
  const profile = [[base + .24, .69], [base + .39, .66], [base + .48, r], [head - .94, r * .89],
    [head - .85, .55], [head - .71, .51], [head - .27, order === 2 ? .73 : .64]];
  const count = g.studio.high ? 8 : 5;
  for (let j = 1; j < profile.length; j++) {
    const at = (k: number, row: number) => {
      const a = k * Math.PI / count, [y, radius] = profile[row];
      const width = radius + (order === 2 && row === 6 && k % 2 ? .12 : 0);
      return p(-width * Math.cos(a), y, .016 - width * Math.sin(a));
    };
    for (let a = 0; a < count; a++) g.quad(j === 3 ? shaft : m.pale,
      at(a + 1, j - 1), at(a, j - 1), at(a, j), at(a + 1, j), .85 + g.random() * .15);
  }
  g.block(m.stone, f, 0, base + .13, -.23, 1.44, .26, .96);
  g.block(m.pale, f, 0, head - .145, -.26, 1.58, .326, .96);
  g.block(m.stone, f, 0, spring, .97, 2.67, .215, 2.52);
  g.block(m.pale, f, 0, spring + .152, .95, 2.76, .115, 2.66);
  if (order === 1) for (const sign of sides) {
    const x = sign * .562, y = head - .436;
    for (let a = 0; a < 8; a++) {
      const curve = (k: number, r: number) => p(x + r * Math.sin(k * Math.PI / 4),
        y + r * Math.cos(k * Math.PI / 4), -.705 - r * .48);
      g.quad(m.pale, curve(a, .062), curve(a, .212), curve(a + 1, .212), curve(a + 1, .062), 1, .35);
    }
  }
  if (!order) g.solid('Semicolonna', f, 0, 4, -.26, 1.22, 8, .73);
}

function attic(g: Masonry, i: number) {
  const { m } = g, f = bay(i), pier = bay(i - .5);
  const repair = 42.1 + 1.26 * Math.cos(.48 * i) + 1.81 * g.random();
  if (i % 2) {
    g.course(m.stone, i, 0, 2.12, 35.5, 37.72);
    for (const s of sides) g.block(m.stone, f, s * (f.w + 1.74) / 4, 39.08, 1.06,
      (f.w - 1.74) / 2 + .04, 2.72, 2.12);
    g.course(m.pale, i, 0, 2.12, 40.44, 46.83);
    g.block(m.trim, f, 0, 40.54, -.047, 2.32, .23, .15);
    for (const s of sides) g.block(m.repair, f, s * (f.w + 1.75) / 4, 39.08, 2.12,
      (f.w - 1.75) / 2, 2.72, .24);
    g.course(m.repair, i, 2.09, 2.24, 35.5, 37.72);
    g.course(m.repair, i, 2.09, 2.24, 40.44, repair);
  } else {
    g.course(i % 6 ? m.stone : m.pale, i, 0, 2.12, 35.5, 46.83, .78 + g.random() * .26);
    g.course(m.repair, i, 2.09, 2.24, 35.5, repair);
  }
  for (let k = -2; k <= 2; k++) {
    g.block(m.umber, f, 1.296 * k, repair + .13, 2.19, 1.28, .42 + .94 * g.random(), .21);
    if (k && g.random() > .46) g.block(m.tuff, f, 1.15 * k, 37.67 + g.random(), 2.24, .22, .24, .09, .22);
  }
  g.block(m.stone, pier, 0, 40.96, -.04, .978, 10.9, .31);
  g.block(m.pale, pier, 0, 46.3, -.141, 1.47, .79, .455);
  g.block(m.pale, pier, 0, 35.64, -.17, 1.34, .32, .537);
  // The consoles for the lost awning survive in groups of three.
  for (const u of [-1.74, 0, 1.74]) {
    if (g.random() < .085) continue;
    g.block(m.stone, f, u, 43.07, -.28, .47, .6, .72, .82);
    g.block(m.pale, f, u, 43.41, -.394, .6, .23, .86);
    g.block(m.pale, f, u, 47.4, -.47, .53, .86, .97);
  }
  g.course(m.stone, i, -.24, 2.18, 46.83, 47.67);
  g.course(m.pale, i, -.93, 2.21, 47.67, 48.08);
  g.course(m.stone, i, -.59, 2.18, 48.08, 48.19 + g.random() * .32);
  for (let j = 0; j < 4; j++) if (g.random() < .7)
    g.block(m.umber, f, 1.65 * (j - 1.5), 47.93, 2.13, 1.63, .42 + g.random() * .84, .41);
}

async function outerArcade(g: Masonry, pause?: () => Promise<void>) {
  const { m } = g;
  for (const [order, { first, base, spring, fascia, cornice, sill }] of orders.entries()) {
    for (let i = first; i <= 36; i++) {
      const f = bay(i), restoration = i < 4, t = restoration ? m.repair : m.stone;
      const r = i === 0 || i === 20 ? 2.37 : 2.1, light = .88 + .17 * g.random();
      g.arch(t, f, base, spring, fascia, r, 2.7, restoration && i ? m.repair : m.pale, light);
      if (i >= 35) {
        g.block(m.repair, f, 0, (base + fascia) / 2, .58, r * 2 + .11, fascia - base, .84, .78);
        if (!order) g.solid('Tamponatura', f, 0, 4, .58, 2 * r + .11, 8, .84);
      } else if (!order && i !== 0 && i !== 20) gate(g, f, r);
      if (!order) {
        pier(g, f, r, 2.7);
        if (i >= 4 && i !== 20) {
          const n = (i > 20 ? 59 : 58) - i, u = n % 2 / 2, v = 1 - Math.floor((n - 23) / 2) / 16;
          g.quad(m.lettering, f.p(2.1, 7.58, -.016), f.p(-2.1, 7.58, -.016),
            f.p(-2.1, 8.13, -.016), f.p(2.1, 8.13, -.016), 1, 1, [u, v - 1 / 16, u + .5, v]);
        }
      }
      engaged(g, i, order);
      if (i === 36) engaged(g, i + 1, order);
      g.course(t, i, -.25, 2.77, fascia, cornice - .42, .88);
      g.course(m.stone, i, -.71, .02, fascia - .18, fascia + .22);
      g.course(m.umber, i, -.51, 2.77, cornice - .42, cornice - .22, .87);
      g.course(m.pale, i, -.85, 2.77, cornice - .22, cornice);
      g.course(t, i, .019, 2.7, cornice, sill, light);
      g.course(m.pale, i, -.23, 2.7, sill - .2, sill + .018);
      g.block(t, bay(i - .5), 0, (sill + cornice) / 2, -.16, 1.29, sill - cornice, .44);
      if (order === 2 && !(i % 2)) g.block(m.tuff, f, 0, 34.52, .004, .88, .65, .057, .28);
      if (order === 2 && g.studio.high) for (let k = -4; k <= 4; k++)
        g.block(m.trim, f, k * .74, cornice - .35, -.6, .225, .29, .39);
      if ((i >= first + 1 || !i) && i < 36) {
        const inner = bay(i, 8.43);
        g.arch(m.umber, inner, base, spring, sill, i ? 1.97 : 2.39, 2.18, undefined, .57);
        if (!order) {
          pier(g, inner, i ? 1.97 : 2.39, 2.18);
          const cross = span(rim(i + .48, 2.58), rim(i + .48, 8.57));
          g.arch(m.russet, cross, spring, 5.44, 9.51, 2.72, .77, undefined, .62);
        }
        if (i) g.course(m.russet, i, 2.7, 15.54, cornice - .91, sill, .68);
      }
    }
    await pause?.();
  }
  for (let i = 4; i <= 36; i++) attic(g, i);
}

function buttresses(g: Masonry) {
  // Valadier returned the arcades in brick, stepping back at each order.
  // Stern instead bricked up the dislocated arches and propped them with a
  // single solid wedge. Neither end mirrors the other.
  const { m } = g;
  for (const [j, { first, base, spring, sill }] of orders.entries()) {
    const edge = first - .637;
    for (const [a, b] of [[0, 8.5], [8.5, 15.6]]) {
      const f = span(rim(edge, b), rim(edge, a)), r = (f.w - 2.8) / 2;
      g.arch(m.repair, f, base, spring, sill, r, 1.22, m.repair);
      g.block(m.pale, f, 0, sill - .29, .36, f.w + .33, .334, 2.15);
      if (j === 0) {
        pier(g, f, r, 1.22);
        gate(g, f, r);
      }
    }
    g.course(m.brick, first, 2.68, 15.57, sill - 2.69, sill, .85);
    const f = bay(edge), { p } = f;
    g.prism(m.brick, [p(-2.4, base), p(.65, base), p(.65, base, 2.55), p(-2.4, base, 2.55)],
      [p(-.15, sill - .28), p(.65, sill - .28), p(.65, sill - .28, 2.55), p(-.15, sill - .28, 2.55)]);
    if (!j) g.solid('Sperone Valadier', f, -.875, 3.2, 1.27, 3.05, 6.4, 2.55);
  }
  const f = span(rim(36.39, 0), rim(38.66, 0)), { p, w } = f;
  g.prism(m.repair, [p(-w / 2, 0), p(w / 2, 0), p(w / 2, 0, 3.21), p(-w / 2, 0, 3.21)],
    [p(-w / 2, 48.18), p(1 - w / 2, 48.18), p(1 - w / 2, 48.18, 3.21), p(-w / 2, 48.18, 3.21)]);
  g.solid('Sperone Stern', f, 0, 4, 1.605, w, 8, 3.21);
  const west = bay(0);
  for (const [frame, u, y, d, v] of [[west, 0, 10.31, -.92, .5], [f, -2.48, 15.72, -.12, 0]] as const) {
    g.block(m.pale, frame, u, y, d / 2, 3.76, 2.65, -d + .09);
    g.block(m.trim, frame, u, y, d - .09, 3.99, 2.88, .12);
    g.block(m.marble, frame, u, y, d - .17, 3.67, 2.59, .09);
    const left = u + 1.77, right = u - 1.77, z = d - .233;
    g.quad(m.tablets, frame.p(left, y - 1.2, z), frame.p(right, y - 1.2, z),
      frame.p(right, y + 1.2, z), frame.p(left, y + 1.2, z), 1, 1, [0, v, 1, v + .5]);
  }
  const crown = (k: number, r: number, d: number) =>
    west.p(r * Math.cos(k * Math.PI / 14), 11.68 + r * Math.sin(k * Math.PI / 14), d);
  for (let j = 0; j < 14; j++) {
    g.quad(m.trim, crown(j, 1.12, -1.06), crown(j + 1, 1.12, -1.06),
      crown(j + 1, 1.12, -.57), crown(j, 1.12, -.57));
    g.quad(m.marble, crown(j, .96, -1.06), crown(j + 1, .96, -1.06),
      crown(j + 1, 1.12, -1.06), crown(j, 1.12, -1.06));
    g.quad(m.trim, crown(j, 1, -1.051), crown(j + 1, 1, -1.051),
      crown(j + 1, .048, -1.051), crown(j, .048, -1.051));
  }
  g.block(m.umber, west, 0, 12.19, -1.074, .098, .94, .069, .59);
  g.block(m.umber, west, 0, 12.39, -1.075, .59, .096, .071, .59);
}

function flags(g: Masonry, i: number) {
  const { m } = g;
  const loss = i >= 41 && i <= 77;
  for (const [d0, d1, light] of [[-2.3, -.82, .855], [-.82, 3.1, .79], [3.1, 8.04, .88],
    [8.04, 11.26, .79], [11.26, 16, .875]]) {
    g.quad(m.flags, rim(i - .5, d1, .032), rim(i + .5, d1, .032),
      rim(i + .5, d0, .032), rim(i - .5, d0, .032), light * (i > 0 && i < 37 && d0 > 0 ? .44 : 1));
  }
  // The 2026 southern pavement picks out both missing ambulatories with
  // raised travertine bases. A strip of the old foundation remains exposed.
  if (loss) for (const d of [1.37, 9.5]) {
    const f = bay(i - .5, d), cut = i > 68 && i < 74;
    const w = d < 5 ? 2.35 : 2.02, depth = d < 5 ? 2.67 : 2.26;
    g.block(cut ? m.tuff : m.marble, f, 0, cut ? .044 : .21, 0, w, cut ? .013 : .42, depth);
    if (!cut) g.solid('Impronta', f, 0, .21, 0, w, .42, depth);
  }
}

function exposedWall(g: Masonry) {
  const { m, random } = g;
  for (let i = 0; i < 80; i++) {
    const f = bay(i, 15.46), back = i > 0 && i <= 36, r = i ? 1.79 : 2.4;
    const t = back ? m.umber : i % 7 ? m.stone : m.umber;
    const light = back ? .47 : .85 + .21 * random();
    g.arch(t, f, 0, 5, 8.44, r, 2.39, i ? undefined : m.pale, light);
    pier(g, f, r, 2.39);
    if (i) {
      gate(g, f, r, 1.1);
      g.block(m.russet, f, 0, 4.15, 5.52, i === 1 || i === 79 ? f.w - 2.1 : f.w + .14, 8.3, 2, .19);
    }
    g.course(m.brick, i, 15.38, 21.05, 8.43, 10.16, light);
    const top = back ? 25.4 : 20.14 + .45 * random();
    g.arch(t, f, 10.16, 16.54, top, 1.72, 2.44, undefined, light);
    if (back) continue;
    for (const y of [4.98, 16.54]) {
      const pilaster = bay(i - .5, 15.46);
      g.block(m.stone, pilaster, 0, y, .89, 2.18, .37, 2.46);
      g.block(m.trim, pilaster, 0, y + .22, .92, 2.36, .18, 2.6);
    }
    if (i > 57 && i < 68) {
      g.course(m.russet, i, 15.47, 17.92, top, 20.98 + 1.37 * random(), .88);
      continue;
    }
    const high = i >= 72 || (i >= 38 && i < 52);
    const crown = (high ? 28.83 : 24.34) + .41 * Math.cos(i) + random() * .95;
    if (i % 3 === 1 || i === 0) g.arch(m.umber, f, top, 21.5, 23.8, 1.69, 2.32);
    else g.course(m.repair, i, 15.45, 17.83, top, 23.8, light);
    if (high && i % 2) {
      for (const s of sides) g.block(m.brick, f, s * (f.w + 1.72) / 4, (23.8 + crown) / 2, 1.16,
        (f.w - 1.72) / 2 + .05, crown - 23.8, 2.32, light);
      g.block(m.brick, f, 0, 24.48, 1.16, 1.74, 1.36, 2.32);
      g.block(m.brick, f, 0, crown - .44, 1.16, 1.74, .88, 2.32);
    } else g.course(m.brick, i, 15.46, 17.82, 23.8, crown, light);
    if (high && i % 4) g.block(m.stone, bay(i - .5, 15.45), 0, 21.18, .24, 1.45,
      3.13 + 2 * random(), .92);
    if (high) {
      for (const s of sides) {
        g.block(m.umber, f, s * (f.w - .86) / 2, 23.63 + .72 * random(), 0,
          .91, 1.61 + 1.64 * random(), .28, .71 + random() * .53);
        if (i % 3) g.block(m.tuff, f, s * 1.81, 26.53, -.09, .21, .24, .14, .31);
      }
      g.block(m.core, f, 0, 23.8, -.08, f.w + .08, .26 + .13 * random(), .34);
    }
    for (let k = -2; k <= 2; k++) {
      const h = .19 + .71 * random();
      g.block(random() > .57 ? m.core : m.brick, f, k * f.w / 5, crown - .13 + h / 2,
        .82, f.w / 5 + .02, h, 1.76, .92);
    }
  }
}

export async function buildColosseum(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const g = await Masonry.create(s, art, pause);
  await pause?.();
  for (let i = 0; i < 80; i++) flags(g, i);
  exposedWall(g);
  await pause?.();
  g.finish('Ambulacri');
  await pause?.();
  await outerArcade(g, pause);
  buttresses(g);
  g.finish('Prospetto nord');
  await pause?.();
  await arena(g, pause);
  await pause?.();
  westPassage(g);
}
