import type { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import type { Frescoes } from './fresco';
import { scribe } from './chapel-figures';
import {
  apex, band, bay, type Brush, centre, fill, half, inscription, line, moulding, north, oval, painting, sheet,
  south, spring, star, surface, tempera, wash,
} from './chapel-surfaces';

const span = south - north, rise = apex - spring, barrel = half - .02, crown = 3.04;
const takeoff = Math.acos(crown / barrel);
const gilt = '#edc16d', ivory = '#ecd8b1', umber = '#523524', sienna = '#99633e', blue = '#294256';
const families = [
  ['ABRAHAM', 'ISAAC', 'IACOB'], ['IVDAS', 'PHARES', 'ESROM'], ['ARAM', 'AMINADAB', 'NAASSON'],
  ['SALMON', 'BOOZ', 'OBETH'], ['IESSE', 'DAVID', 'SALOMON'], ['ROBOAM', 'ABIAS', 'ASA'],
  ['IOSAPHAT', 'IORAM', 'OZIAS'], ['IOATHAM', 'ACHAZ', 'EZECHIAS'], ['MANASSES', 'AMON', 'IOSIAS'],
  ['IECHONIAS', 'SALATHIEL', 'ZOROBABEL'], ['ABIVD', 'ELIACIM', 'AZOR'], ['SADOCH', 'ACHIM', 'ELIVD'],
];

function festoon(g: Brush, x: number, y: number, radius: number) {
  g.save();
  g.translate(x, y);
  g.scale(radius / 100, radius / 100);
  line(g, 'M-106 -5Q0 111 106 -5', '#594328', 23);
  for (let j = -10; j <= 10; ++j) {
    const h = 51 - .53 * j * j;
    oval(g, j * 10, h, 18, 7, j % 2 ? '#486040' : '#88905c', j % 2 ? -.7 : .7);
    oval(g, j * 10, 8 + h, 7, 8, j % 3 ? '#be7234' : '#a94428');
    oval(g, j * 10 - 2, 5 + h, 4, 3, '#fbce74');
  }
  g.restore();
}

function frieze(g: Brush, left: number, top: number, width: number) {
  band(g, left, top, width, 29, wash(g, 0, top, 0, top + 29, umber, ivory, '#a18058', sienna, umber));
  for (let i = left + 12; i < left + width; i += 24) {
    oval(g, i, top + 14, 8.4, 10.7, umber);
    oval(g, i - 1, top + 12, 7.6, 9.4, '#d7b786');
    oval(g, i - 2, top + 9, 5, 4, ivory);
  }
}

function rosette(g: Brush, x: number, y: number, r: number) {
  oval(g, x, y, r, r, umber);
  oval(g, x - 2, y - 2, r * .94, r * .94, wash(g, x, y - r, x, y + r, gilt, sienna, umber, gilt));
  oval(g, x, y, r * .8, r * .8, '#594029');
  star(g, x + 1, y + 3, r * .81, '#33231b', 12);
  star(g, x, y, r * .75, wash(g, x - r, y, x + r, y, '#96704a', '#ebc27e', '#865029'), 12);
  oval(g, x, y, r * .33, r * .33, sienna);
  oval(g, x - 1, y - 2, r * .22, r * .22, gilt);
}

function lunette(g: Brush, i: number) {
  const sail = 'M0 39Q57 176 239 467Q0 306 -239 467Q-57 176 0 39Z';
  fill(g, sail, wash(g, 0, 67, 0, 428, '#253537', '#677965', '#bec097', '#a9744f'));
  line(g, sail, '#503326', 38);
  line(g, sail, ivory, 28);
  line(g, sail, sienna, 15);
  line(g, sail, gilt, 7);
  scribe(g, 8, 169, 210, i + 5, !(i % 3));
  scribe(g, -99, 263, 128, i + 3, true);
  scribe(g, 106, 289, 103, i + 1);
  rosette(g, 0, 85, 26);
  const arch = 'M-286 677A286 286 0 0 1 286 677';
  fill(g, arch, wash(g, -260, 406, 31, 673, '#523427', '#98724d', '#d1a16e', '#955c3c'));
  line(g, arch, umber, 46);
  line(g, arch, ivory, 34);
  line(g, arch, '#917051', 17);
  line(g, arch, '#eadac3', 6);
  for (const sign of [-1, 1]) {
    oval(g, sign * 142, 639, 105, 18, '#70432d');
    scribe(g, sign * 136, 470, 175, i * 3 + sign + 7, sign === (i % 2 ? 1 : -1));
  }
  band(g, -61, 477, 122, 181, '#dab98b');
  moulding(g, -61, 477, 122, 181, 14);
  for (let j = 0; j < 3; ++j) inscription(g, families[i][j], 0, 524 + j * 34, 21, 111, umber);
  rosette(g, 0, 450, 15);
  frieze(g, -65, 627, 130);
}

function throne(g: Brush, i: number) {
  fill(g, 'M-239 0H239L143 400L57 649H-57L-143 400Z',
    wash(g, -217, 16, 72, 515, '#e1c69e', '#b99973', '#755035', '#e0c193'));
  fill(g, 'M-226 32H226L176 80H-176Z', umber);
  fill(g, 'M-161 369H161L113 462H-113Z', '#735440');
  band(g, -147, 58, 294, 315, blue);
  moulding(g, -147, 58, 294, 315, 24);
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(sign, 1);
    band(g, 146, 55, 45, 236, wash(g, 146, 0, 191, 0, umber, ivory, '#aa8365', umber));
    frieze(g, 140, 38, 60);
    scribe(g, 173, 101, 98, i + (sign < 0 ? 0 : 5), sign < 0);
    rosette(g, 165, 249, 21);
    g.restore();
  }
  frieze(g, -220, 12, 440);
  frieze(g, -160, 374, 320);
  festoon(g, 0, 400, 101);
  rosette(g, 0, 515, 42);
  rosette(g, 0, 601, 21);
}

function haunches(high: boolean) {
  const g = sheet(3360, 1120, high);
  g.scale(560 / 670, 560 / 670);
  for (let row = 0; row < 2; ++row) {
    g.save();
    g.translate(0, 670 * row);
    g.beginPath();
    g.rect(0, 0, 4020, 670);
    g.clip();
    band(g, 0, 0, 4020, 670, wash(g, 0, 20, 0, 670, '#bfa77e', '#835c42', '#d2b493', '#4e362c'));
    for (let i = 0; i <= 6; ++i) {
      g.save();
      g.translate(670 * i, 0);
      throne(g, i + 6 * row);
      if (!i || i === 6) {
        scribe(g, i === 6 ? -52 : 52, 115, 220, 5 + i + row, row === 0);
      }
      g.restore();
    }
    for (let i = 0; i < 6; ++i) {
      g.save();
      g.translate(335 + 670 * i, 0);
      lunette(g, i + 6 * row);
      g.restore();
    }
    frieze(g, 0, 0, 4020);
    g.restore();
  }
  return tempera(g, 'Lunettes, ancestors and fictive thrones', .23);
}

function pendentives(high: boolean) {
  const g = sheet(1288, 1080, high);
  for (let i = 0; i < 2; ++i) {
    g.save();
    g.translate(644, i * 540);
    band(g, -644, 0, 1288, 540, wash(g, 0, 0, 0, 540, '#443228', '#be9b6a', '#918568', '#503729'));
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      const arch = 'M170 50Q480 95 605 448Q406 333 179 429Z';
      fill(g, arch, wash(g, 333, 68, 372, 390, '#294861', '#7d948c', '#ddd1a1', '#866041'));
      line(g, arch, umber, 36);
      line(g, arch, ivory, 27);
      line(g, arch, '#a37348', 15);
      line(g, arch, gilt, 7);
      fill(g, 'M196 211Q290 148 368 206Q396 190 472 256Q358 230 234 318Z', '#788572');
      festoon(g, 277, 112, 76);
      scribe(g, 294, 155, 221, 10 + sign + 3 * i, sign < 0);
      scribe(g, 422, 243, 122, 5 + sign + i, sign > 0);
      g.restore();
    }
    throne(g, i);
    scribe(g, 0, 64, 306, i ? 10 : 6);
    g.restore();
  }
  return tempera(g, 'Pendentives · Jonah and Zechariah', .2);
}

function strip(high: boolean, panels: { z: number; w: number; h: number }[]) {
  const g = sheet(544, 3600, high);
  g.scale(544 / 608, 3600 / 4020);
  band(g, 0, 0, 608, 4020, wash(g, 0, 0, 608, 0, '#5f402d', '#dbb17a', '#cfb281', '#dab579', '#5f402d'));
  for (let i = 0; i < 2; ++i) {
    g.save();
    g.translate(304, i ? 4020 : 0);
    g.rotate(i * Math.PI);
    band(g, -280, 15, 560, 268, blue);
    moulding(g, -280, 15, 560, 267, 15);
    for (let x = -260; x <= 260; x += 40) {
      for (let y = 36; y <= 260; y += 43) star(g, x, y, 8, gilt);
    }
    rosette(g, 0, 141, 119);
    for (const sign of [-1, 1]) {
      festoon(g, sign * 186, 47, 67);
      scribe(g, sign * 195, 94, 170, 7 + i + sign, i !== 0);
    }
    frieze(g, -304, 283, 608);
    g.restore();
  }
  panels.forEach(({ z, w, h }, i) => {
    g.save();
    g.translate(304, (south - z) * 100);
    moulding(g, -50 * w, -50 * h, 100 * w, 100 * h, 15);
    for (const sign of [-1, 1]) {
      if (w < 5) {
        oval(g, sign * 251, 0, 43, 135, '#89603b');
        rosette(g, sign * 251, 0, 43);
        scribe(g, sign * 251, -147, 96, i + sign + 2, true);
        scribe(g, sign * 251, 50, 96, i + sign + 7);
      } else {
        for (let j = -4; j <= 4; ++j) rosette(g, sign * 285, j * 36, 13);
      }
    }
    g.restore();
    if (i) frieze(g, 0, (south - z) * 100 + 173, 608);
  });
  return tempera(g, 'Spine · bronze tondi, rosettes and garlands', .23);
}

export function paintedVault(b: DressingBatch, s: Studio, art: Frescoes) {
  const sides = haunches(s.high), ends = pendentives(s.high);
  const stone = s.finish('stone'), gold = s.finish('gold');
  const portraits = art.portraits.map((map, i) => painting(`Prophets and sibyls ${i + 1}`, map, .24));
  for (const side of [-1, 1]) {
    // At each window pull the spring of the barrel back out into a vertical
    // lunette. The upper half rolls smoothly back into the undisturbed crown.
    const profile = (run: number, v: number, relief = 0): Vec3 => {
      const theta = takeoff * v;
      const t = Math.min(1, Math.max(0, (.95 - v) / .51));
      const sail = Math.sin(Math.PI * run / bay) ** 4 * t * t * (3 - 2 * t);
      const x = (barrel - relief) * (Math.cos(theta) * (1 - sail) + sail);
      return [centre + side * x, spring + (rise - relief) * Math.sin(theta), side < 0 ? south - run : north + run];
    };
    b.add(sides, surface(144, 24, (u, v) => profile(u * span, v), [0, side < 0 ? .5 : 0, 1, .5]));
    for (let j = 1; j < 6; ++j) {
      const index = side < 0 ? 5 - j : 4 + j;
      b.add(portraits[index % portraits.length], surface(12, 12, (u, v) =>
        profile(bay * j + (u - .5) * 2.95, (296 + 317 * v) / 670, .042)));
    }
    b.add(ends, surface(1, 1, (u, v) => [centre + side * (u - .5) * half * 2, spring + v * rise,
      side > 0 ? north + .024 : south - .024], [0, side > 0 ? .5 : 0, 1, .5]));
    const x = centre + side * crown, y = spring + rise * Math.sin(takeoff), z = (north + south) / 2;
    b.box(stone, [x, y - .04, z], [.14, .15, span]);
    b.box(gold, [x, y - .13, z], [.07, .046, span]);
    b.box(stone, [x - side * .105, y + .01, z], [.095, .11, span]);
  }
  const panel = Array.from({ length: 9 }, (_, i) => {
    const landscape = i % 2 === 1;
    return { z: (north + south) / 2 + (i - 4) * 3.75, w: landscape ? 5.24 : 3.96, h: landscape ? 3.14 : 3.04 };
  });
  const arch = (x: number, z: number, relief = 0): Vec3 =>
    [centre + x, spring + rise * Math.sqrt(1 - (x / barrel) ** 2) - relief, z];
  b.add(strip(s.high, panel), surface(28, 1, (u, v) => arch(crown * (2 * u - 1), north + span * v)));
  const histories = art.vault.map((map, i) => painting(`Vault history ${i + 1}`, map, .25));
  panel.forEach(({ z, w, h }, i) => {
    b.add(histories[i % histories.length], surface(22, 1, (u, v) => arch((u - .5) * w, z + (v - .5) * h, .028)));
    for (const sign of [-1, 1]) {
      const end = z + sign * (h / 2 + .107);
      b.add(stone, surface(26, 2, (u, v) => arch(crown * (2 * u - 1), end + (v - .5) * .13, .074 - .13 * Math.abs(v - .5))));
      b.add(gold, surface(26, 1, (u, v) => arch(crown * (2 * u - 1), end + (v - .5) * .04, .08)));
    }
  });
}
