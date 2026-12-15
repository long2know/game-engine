import * as THREE from 'three';
import { band, type Brush, fill, inscription, line, moulding, oval, sheet, star, tempera, wash } from './chapel-surfaces';

const porphyry = '#6a3932', serpentine = '#37443d', cream = '#e6d8bc', seam = '#544239';
const full = Math.PI * 2;

function tesserae(g: Brush, a: string, b: string) {
  const tile = sheet(32, 32, true);
  band(tile, 0, 0, 32, 32, seam);
  tile.translate(16, 16);
  for (let i = 0; i < 4; ++i) {
    fill(tile, 'M-15 -15H-1L-8 -8Z M-15 -14L-8 -7L-15 0Z M1 -15L8 -8L15 -15Z', a);
    fill(tile, 'M0 -14L7 -7L0 -1L-7 -7Z', b);
    star(tile, 0, -7, 5, i % 2 ? porphyry : serpentine, 4);
    tile.rotate(Math.PI / 2);
  }
  return g.createPattern(tile.canvas, 'repeat')!;
}

function wheel(g: Brush, x: number, y: number, radius: number, red: boolean) {
  const a = red ? porphyry : serpentine, b = red ? serpentine : porphyry;
  g.save();
  g.translate(x, y);
  g.scale(radius / 100, radius / 100);
  for (const [r, ink] of [[100, seam], [99, cream], [91, b], [82, cream], [73, seam],
    [64, cream], [55, a], [46, cream], [37, b], [28, cream], [17, a]] as const)
    oval(g, 0, 0, r, r, ink);
  const count = radius > 90 ? 72 : 36;
  const cut = new Path2D('M-3 68.5L0 64L3 68.5L0 73Z M-2 87H2L0 84Z');
  for (let i = 0; i < count; ++i) {
    g.fillStyle = i % 2 ? '#ded2bb' : '#c3aa83';
    g.fill(cut);
    if (!(i % 6)) line(g, 'M0 91V99 M0 55V63', '#69453566', .6);
    g.rotate(full / count);
  }
  g.restore();
}

export function pavement(high: boolean) {
  // Paint half the floor at a centimetre per texel. The outer pavement is
  // a processional chain; beyond the screen it opens into framed panels.
  const g = sheet(644, 4044, high);
  const mosaic = tesserae(g, '#987764', '#ddd1ba'), light = tesserae(g, cream, '#d2bc9b');
  band(g, 0, 0, 644, 4044, seam);
  for (let j = 0; j < 97; ++j) {
    for (let i = -1; i < 8; ++i) {
      const x = (i + (j % 2) * .5) * 89;
      band(g, x, j * 42, 88, 41, ['#e1d4ba', '#d4c2a5', '#cdbca7'][(i + 3 + j * 2) % 3]);
    }
  }
  function carpet(x: number, y: number, w: number, h: number, pattern: CanvasPattern) {
    band(g, x, y, w, h, seam);
    band(g, x + 1, y + 1, w - 2, h - 2, cream);
    g.fillStyle = pattern;
    g.fillRect(x + 12, y + 12, w - 24, h - 24);
  }
  carpet(512, 400, 88, 3570, light);
  carpet(-512, 400, 1024, 946, mosaic);
  carpet(-500, 1462, 1000, 992, mosaic);
  for (const y of [862, 1958]) {
    const diamond = `M0 ${y - 424}L424 ${y}L0 ${y + 424}`;
    line(g, diamond, cream, 46);
    line(g, diamond, serpentine, 22);
    wheel(g, 0, y, 157, false);
    for (const dy of [-238, 238]) {
      wheel(g, 253, y + dy, 149, false);
      wheel(g, 0, y + dy, 82, true);
    }
    for (const dy of [-393, 0, 393]) wheel(g, 440, y + dy, 49, true);
    for (const dy of [-403, 403]) wheel(g, 0, y + dy, 48, false);
  }
  for (const y of [428, 1350, 2462, 3944]) {
    carpet(-576, y, 1152, 80, light);
    for (let i = 0; i <= 5; ++i) wheel(g, 108 * i, y + 40, 38, i % 2 === 0);
  }
  carpet(-162, 2488, 324, 1508, mosaic);
  carpet(160, 2490, 100, 1494, light);
  carpet(258, 2490, 255, 1494, mosaic);
  for (let i = 0; i < 6; ++i) {
    const y = 2610 + 258 * i;
    wheel(g, 0, y, 133, i % 2 === 1);
    wheel(g, 386, y, 101, i % 2 === 0);
  }
  for (let i = 1; i < 431; ++i) {
    const x = i * 53 % 702, y = i * 487 % 4049;
    line(g, `M${x} ${y}q-31 25 -55 18t-39 7l-12 5`, i % 4 === 0 ? '#ffedcc29' : '#47271d1b', .5 + i % 3);
  }
  band(g, 0, 0, 644, 4044, wash(g, 0, 0, 644, 0, '#cfac7e0c', '#48312400', '#48312412', '#2c191394'));
  const material = tempera(g, 'Opus sectile · porphyry and serpentine', .03);
  material.userData.finish = 'marble';
  material.map!.wrapS = THREE.MirroredRepeatWrapping;
  material.map!.offset.x = 1;
  material.map!.repeat.x = 2;
  material.bumpMap = material.map;
  material.bumpScale = .0022;
  material.roughness = .31;
  return material;
}

function oak(g: Brush, x: number, y: number, scale: number, ink: string) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  for (const hand of [-1, 1]) {
    g.save();
    g.scale(hand, 1);
    line(g, 'M0 87Q5 30 0 -82M0 68Q46 50 72 69M0 24Q48 19 66 -14M0 -9Q22 -45 53 -40', ink, 8);
    for (const [u, v, angle] of [[51, 59, 2.3], [49, 12, .5], [63, -6, 1.3], [30, -35, .3], [32, -32, 1.4], [0, -64, .28]]) {
      g.save();
      g.translate(u, v);
      g.rotate(angle);
      fill(g, 'M0 3Q-25 -5 -8 -18Q-25 -20 -11 -31Q-9 -51 0 -45Q9 -51 11 -31Q25 -20 8 -18Q25 -5 0 3', ink);
      line(g, 'M0 0V-30', '#5a391f88', 1.8);
      g.restore();
    }
    oval(g, 37, 24, 9, 13, ink, -.65);
    g.restore();
  }
  g.restore();
}

function carved(g: Brush, name: string) {
  const material = tempera(g, name, .055);
  material.userData.finish = 'marble';
  material.bumpMap = material.map;
  material.bumpScale = .005;
  material.roughness = .42;
  return material;
}

export function pilasterRelief(high: boolean) {
  const g = sheet(156, 1320, high);
  band(g, 0, 0, 156, 1320, wash(g, 0, 0, 156, 0, '#816e54', '#f2dfc0', '#cbb494', '#eadabd', '#927959'));
  band(g, 14, 14, 128, 1292, '#a8967d');
  line(g, 'M77 29V1290', '#d9c7ac', 8);
  for (let j = 0; j < 10; ++j) {
    g.save();
    g.translate(78, 83 + j * 128);
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      const stem = 'M0 56C65 46 64 -47 27 -30Q6 -22 18 -6Q24 1 30 -8';
      line(g, stem, '#785e44', 13);
      line(g, stem, '#f4e6cd', 8);
      fill(g, 'M0 56Q17 26 6 10Q33 40 54 5Q54 43 0 56',
        wash(g, 10, 6, 45, 49, '#958062', '#f9efd7', '#b8a082'));
      g.restore();
    }
    star(g, 0, -47, 21, '#705f50', 7);
    star(g, 0, -50, 20, '#e9dabc', 7);
    oval(g, 0, -48, 7, 7, '#9f8666');
    oval(g, -1, -51, 6, 6, '#fff7d9');
    g.restore();
  }
  return carved(g, 'Acanthus on the marble piers');
}

export function pierRelief(high: boolean) {
  const g = sheet(768, 384, high);
  band(g, 0, 0, 768, 384, wash(g, 0, 0, 0, 384, '#b09c7d', '#eee3c8', '#baaa91'));
  moulding(g, 24, 24, 720, 336, 24);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(384, 192);
    g.scale(side, 1);
    const stem = 'M55 102C133 122 221 -44 273 -12C365 47 232 152 202 70C185 21 245 14 247 49M127 49C150 -7 64 -120 150 -126C217 -126 178 -47 158 -86';
    line(g, stem, '#82725d', 23);
    line(g, stem, '#dbccb0', 15);
    line(g, stem, '#f9f2dc', 5);
    for (let j = 0; j <= 8; ++j) {
      const a = j * 25;
      g.save();
      g.translate(79 + a, 94 - .55 * a);
      g.rotate(.22 + Math.sin(j * 2) * .94);
      fill(g, 'M0 0Q-36 -13 -28 -63Q6 -18 0 0', wash(g, -29, -30, 4, -46, '#9c8b6f', '#f9eed5', '#b9a789'));
      line(g, 'M-3 -5L-21 -43', '#897559', 2);
      g.restore();
    }
    g.restore();
  }
  oval(g, 384, 192, 100, 117, '#806b52');
  oval(g, 384, 189, 94, 111, '#eee4cc');
  oval(g, 384, 189, 81, 99, '#aa9376');
  oak(g, 384, 196, .79, '#f5ead1');
  return carved(g, 'Oak and acanthus reliefs');
}

export function tituli(high: boolean) {
  // The two cycles share a sequence of themes. Use abbreviated titles for
  // the incomplete inscriptions instead of reconstructing lost text.
  const lines = [
    'OBSERVATIO ANTIQVE REGENERATIONIS A MOISE PER CIRCONCISIONEM',
    'TEMPTATIO MOISI LEGIS SCRIPTAE LATORIS', '', 'PROMVLGATIO LEGIS SCRIPTE PER MOISEM',
    'CONTVRBATIO', 'REPLICATIO LEGIS SCRIPTAE',
    'INSTITVTIO NOVAE REGENERATIONIS A CHRISTO IN BAPTISMO',
    'TEMPTATIO IESV CHRISTI LATORIS EVANGELICAE LEGIS', 'CONGREGATIO', 'PROMVLGATIO LEGIS EVANGELICAE',
    'CONTVRBATIO IESV CHRISTI LEGISLATORIS', 'REPLICATIO LEGIS EVANGELICAE A CHRISTO',
    'RESVRRECTIO ET ASCENSIO', '',
  ];
  const g = sheet(1024, 72 * lines.length, high);
  lines.forEach((text, i) => {
    const y = i * 72;
    band(g, 0, y, 1024, 72, wash(g, 0, y, 0, y + 72, '#764732', '#dcbc75', '#f8f0d7', '#e7d8b8', '#936a42'));
    band(g, 0, y + 14, 1024, 40, '#eee3ca');
    inscription(g, text.replaceAll(' ', ' · '), 512, y + 36, 37, 1006, '#83603c');
    for (let j = 0; j < 85; ++j) band(g, j * 12, y + 61, 7, 7, '#f4dba3');
  });
  return tempera(g, 'Tituli · Old and New Law', .14);
}

export function leading(high: boolean) {
  const g = sheet(352, 720, high);
  band(g, 0, 0, 352, 720, '#756850');
  for (let j = 0; j <= 30; ++j) {
    for (let i = -1; i <= 12; ++i) {
      const x = 29.33 * i + (j % 2) * 14.665, y = 25.4 * j;
      oval(g, x, y, 13.9, 13.9, (i + j * 5) % 3 ? '#d9d9ca' : '#f1e2c3');
      oval(g, x - 1.4, y - 1.5, 9.8, 9.8, '#fef5df9a');
      oval(g, x, y, 3, 3, '#ffe8aa90');
    }
  }
  for (const d of ['M0 176A88 88 0 0 1 176 176A88 88 0 0 1 352 176', 'M176 134A64 64 0 1 1 177 134Z']) {
    line(g, d, '#382923', 16);
    line(g, d, '#aa8151', 5);
  }
  for (const x of [88, 264]) {
    oval(g, x, 386, 23, 31, '#a78a52');
    oval(g, x, 386, 18, 25, x < 176 ? '#486674' : '#9d5142');
    star(g, x, 386, 15.5, '#f1d385');
  }
  const glass = tempera(g, 'High windows / roundels', 1.52);
  glass.userData.noShadow = true;
  glass.side = THREE.DoubleSide;
  return glass;
}
