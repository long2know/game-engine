import type { Vec2 } from '../../scene';
import { type Brush, type Rect, line, oval, seed, sheet, wash } from './museums-paint';

const umber = '#613717', honey = '#d99023', gilt = '#fbd267', light = '#fff0af';

function gild(g: Brush, p: Path2D, field: string, size = 1) {
  g.fillStyle = field;
  g.fill(p);
  for (const [width, color] of [[27, '#492419'], [24, '#96551a'], [20, light], [17, '#c47b19'],
    [13, umber], [11, gilt], [7, honey], [5, '#ffdb72'], [2, light]] as const) {
    g.strokeStyle = color;
    g.lineWidth = size * width;
    g.stroke(p);
  }
}

function panel(g: Brush, x: number, y: number, w: number, h: number, cut: number, color: string) {
  const p = new Path2D();
  p.moveTo(x + cut, y);
  p.lineTo(x + w - cut, y);
  p.lineTo(x + w, y + cut);
  p.lineTo(x + w, y + h - cut);
  p.lineTo(x + w - cut, y + h);
  p.lineTo(x + cut, y + h);
  p.lineTo(x, y + h - cut);
  p.lineTo(x, y + cut);
  p.closePath();
  gild(g, p, color, cut ? 1 : .6);
}

function flower(g: Brush, x: number, y: number, size: number) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  oval(g, 0, 0, 16, 16, umber);
  for (let i = 0; i < 10; i++) {
    g.rotate(Math.PI / 5);
    oval(g, 0, -8, 3.3, 8, honey);
    oval(g, 1, -9, 1.6, 6, light);
  }
  oval(g, 0, 0, 6, 6, umber);
  oval(g, 0, -1, 5, 5, gilt);
  oval(g, -1, -2, 2, 2, '#ffffe0');
  g.restore();
}

function scroll(g: Brush, x: number, y: number, size: number, direction: number) {
  g.save();
  g.translate(x, y);
  g.scale(size * direction, size);
  const vine = new Path2D('M0 0 C23 34 70 29 74 -4 C78 -37 23 -36 34 -6 C40 10 63 0 52 -11');
  g.strokeStyle = umber;
  g.lineWidth = 7;
  g.stroke(vine);
  g.strokeStyle = gilt;
  g.lineWidth = 4;
  g.stroke(vine);
  for (let j = 0; j < 11; j++) {
    const a = j * .32 - 1.5;
    g.save();
    g.translate(49 + Math.cos(a) * 26, Math.sin(a) * 21);
    g.rotate(a + .66);
    oval(g, 9, 0, 13, 4.8, umber);
    oval(g, 9, -1, 12, 4.3, honey);
    oval(g, 9, -2, 10, 2, light);
    g.restore();
  }
  flower(g, 48, -7, .58);
  g.restore();
}

function frieze(g: Brush, x: number, y: number, length: number, count: number, angle = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  panel(g, 0, -17, length, 34, 0, '#71402b');
  for (let i = 0; i < count; i++) {
    const a = length * (i + .5) / count;
    flower(g, a, 0, .87);
    for (const d of [-1, 1]) scroll(g, a, 0, .39, d);
  }
  g.restore();
}

// A procession, a reading, and a few travellers at the harbour. Coordinates are in
// the miniature, with the hem as the origin, so the groups can stand on different terraces.
function pilgrim(g: Brush, x: number, y: number, scale: number, facing: number, hue: string, pose: number) {
  g.save();
  g.translate(x, y);
  g.scale(facing * scale, scale);
  const path = (d: string, color: string) => {
    g.fillStyle = color;
    g.fill(new Path2D(d));
  };
  oval(g, 0, -1, 29, 5, '#3019187d');
  oval(g, 6, -2, 10, 3, '#a76e43');
  g.rotate((pose - 1) * .077);
  path('M-22 -2 Q-14 -24 -15 -62 Q-23 -82 -2 -89 Q20 -89 14 -60 Q16 -35 21 -7 Q2 2 -22 -2', hue);
  path('M-22 -2 Q-12 -29 -16 -70 Q-6 -59 -11 -36 L-5 -56 L-4 -5 Q-16 1 -22 -2', '#341b238f');
  path('M-9 -4 L-8 -40 L-12 -10 M-3 -8 L0 -54 L2 -12 M14 -51 L12 -7 L17 -9', '#ffe3a855');
  path('M-9 -85 Q14 -89 12 -77 Q8 -58 -14 -45 L-16 -65 Q-3 -63 -9 -85', '#d9b46d');
  path('M-12 -54 Q13 -69 8 -79 Q2 -69 -12 -63 M-16 -70 L6 -84 Q3 -70 -16 -70', '#8a4324');
  path('M-14 -78 Q-26 -90 -24 -60 Q-19 -42 8 -55 L5 -64 L-11 -61', hue);
  path('M-24 -70 Q-19 -52 -1 -59 L2 -54 Q-26 -45 -24 -70', '#351f2577');
  oval(g, 9, -60, 8, 3.4, '#e2a46e', -.36);
  if (pose === 1) {
    line(g, [[7, -67], [29, -78], [24, -58], [9, -51]], '#512f26', 2, '#f0d9a1');
    line(g, [[18, -71], [15, -55]], '#987441', 1.5);
  } else {
    const dy = pose ? -58 : -91;
    line(g, [[11, -78], [19, -66], [31, dy]], '#573827', 8);
    line(g, [[12, -78], [20, -68], [31, dy - 1]], '#daa171', 5);
    oval(g, 33, dy - 2, 7, 3.5, '#ecc185', -.5);
    if (!pose) line(g, [[28, 0], [34, -106]], '#774124', 2.6);
  }
  oval(g, -1, -94, 9.5, 12, '#7c4026');
  path('M-3 -101 L6 -100 L11 -92 L8 -91 Q10 -84 4 -84 L-1 -85 Z', '#f0b77b');
  path('M-9 -86 Q-17 -98 -6 -105 Q2 -114 9 -102 Q-4 -104 -2 -95 L-8 -88', '#3f251f');
  oval(g, 5, -95, 1.8, .85, '#47261c');
  if (pose !== 2) path('M-4 -95 L2 -90 L10 -90 Q12 -78 5 -78 L-3 -85', '#633a28');
  else path('M-11 -82 Q-21 -110 3 -108 L9 -102 Q-8 -107 -6 -78', '#ead297');
  g.restore();
}

function harbour(g: Brush, x: number, y: number, size: number) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  line(g, [[-62, -13], [54, -7], [69, -17], [48, 1], [-44, 1]], '#472823', 2, '#873926');
  line(g, [[-52, -6], [51, -3]], '#eaba6f', 2);
  for (const mast of [-26, 16]) {
    line(g, [[mast, -4], [mast, -102]], '#493328', 4);
    line(g, [[mast - 35, -11], [mast, -91], [mast + 41, -10]], '#54372a');
    line(g, [[mast - 43, -29], [mast + 13, -93]], '#633022', 3);
    line(g, [[mast - 41, -31], [mast + 12, -91], [mast + 11, -59], [mast + 21, -27]],
      '#865235', 1, '#dfc599');
    line(g, [[mast - 41, -31], [mast + 10, -84], [mast - 7, -43]], '#e4d6a6', .5, '#fff2cc');
    line(g, [[mast, -100], [mast + 38, -94], [mast, -89]], '#762a26', 1, '#bf4032');
  }
  g.restore();
}

function cortege(g: Brush, index: number) {
  if (index >= 8) {
    oval(g, 192, 78, 68, 68, '#dba854ab');
    oval(g, 192, 78, 62, 62, '#f9d88a9c');
    pilgrim(g, 186, 342, 2.84, index % 2 ? -1 : 1, index > 10 ? '#962e22' : '#24477a', index % 3);
    return;
  }
  switch (index) {
    case 0:
    case 5:
      pilgrim(g, 93, 227, 1.25, 1, '#a35833', 0);
      pilgrim(g, 146, 220, 1.16, 1, '#435268', 2);
      pilgrim(g, 229, 244, 1.69, -1, index ? '#d2954f' : '#992b27', 1);
      break;
    case 1:
    case 4:
      pilgrim(g, 276, 214, 1.28, -1, '#d1a56b', 2);
      pilgrim(g, 213, 241, 1.52, -1, '#2b496d', 0);
      pilgrim(g, 88, 222, .63, 1, '#a03922', 2);
      break;
    case 2:
    case 6:
      for (let j = 0; j < 5; j++)
        pilgrim(g, 65 + j * 49, 239 - j * 7, 1.25 - j * .153, 1,
          ['#345271', '#b13729', '#a28169', '#d99e5c', '#8d4127'][j], j % 3);
      break;
    default:
      for (const side of [-1, 1]) {
        pilgrim(g, 191 + 82 * side, 225, 1.065, -side, '#597a69', 1);
        pilgrim(g, 191 + 123 * side, 237, 1.23, -side, '#8a2a23', 2);
      }
      oval(g, 209, 74, 34, 34, '#fae199ce');
      pilgrim(g, 191, 241, 1.755, 1, index === 7 ? '#b43525' : '#415683', 0);
  }
}

function historia(g: Brush, index: number) {
  const random = seed(476 + index * 178);
  g.save();
  g.beginPath();
  g.rect(0, 0, 384, 256);
  g.clip();
  if (index % 2) {
    g.translate(384, 0);
    g.scale(-1, 1);
  }
  const dawn = index % 3 === 0;
  wash(g, 0, 0, 384, 256, dawn ? ['#52466b', '#d99265', '#ffe295', '#ad8260']
    : ['#285d86', '#6799ab', '#fee1b2', '#977958']);
  for (let i = 0; i < 95; i++) {
    const x = random() * 384, y = 32 + random() * 82;
    oval(g, x, y + Math.sin(x * .08) * 13, 42 * random(), 13 * random(), '#ffedc84d', -.19);
  }
  oval(g, 136, 92, 15, 15, '#fff1c2');
  for (let i = 0; i < 4; i++) {
    const edge: Vec2[] = [[-10, 205]];
    for (let x = -10; x < 410; x += 9)
      edge.push([x, 107 + 16 * i + 14 * Math.sin(x * .037 + i * 2 + index) + 11 * random()]);
    edge.push([410, 205]);
    const tint = ['#908994', '#74838a', '#667472', '#48564d'][i];
    line(g, edge, tint, 1, tint);
  }
  if (index % 3 !== 2) {
    wash(g, 0, 147, 384, 66, ['#b5b398', '#487789', '#354c5f']);
    for (let i = 0; i < 97; i++) {
      g.fillStyle = '#f7deac73';
      g.fillRect(384 * random(), 147 + 50 * random(), 2 + random() * 13, 1);
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = 165 + 138 * random(), y = 148 + 6 * random(), h = 6 + 31 * random();
    g.fillStyle = '#866647';
    g.fillRect(x, y - h, 15, h);
    g.fillStyle = '#dbb67b';
    g.fillRect(x, y - h, 9, h - 1);
    line(g, [[x - 1, y - h], [x + 5, y - h - 5], [x + 16, y - h]], '#93432a', 1, '#a25133');
    g.fillStyle = '#5f4b3f';
    g.fillRect(x + 2, y - h + 3, 3, 5);
  }
  const tower = 181 + 62 * random();
  oval(g, tower, 103, 17, 23, '#a06948');
  oval(g, tower - 5, 101, 10, 20, '#ecbd7c');
  g.fillStyle = '#d5a677';
  g.fillRect(tower - 18, 104, 36, 27);
  for (let i = -2; i <= 2; i++) {
    g.fillStyle = '#674034';
    g.fillRect(tower - 2 + i * 7, 107, 4, 11);
  }
  line(g, [[tower, 84], [tower, 68]], '#614032', 2);
  line(g, [[tower - 4, 73], [tower + 4, 73]], '#614032', 2);
  if (index === 1 || index === 4) {
    harbour(g, 73, 151, .43);
    harbour(g, 119, 165, index === 1 ? .82 : 1.18);
  }
  if (index === 2 || index === 6) {
    for (let i = 0; i < 7; i++) {
      const x = 25 + i * 54;
      g.beginPath();
      g.arc(x, 142, 26, Math.PI, Math.PI * 2);
      g.strokeStyle = '#ae7551';
      g.lineWidth = 11;
      g.stroke();
      g.fillStyle = '#95603f';
      g.fillRect(x + 19, 140, 14, 28);
    }
    line(g, [[0, 107], [384, 107]], '#c9a06c', 9);
  }
  line(g, [[-10, 148], [114, 164], [265, 200], [394, 166], [394, 266], [-10, 266]], '#5a4232', 2, '#875839');
  for (let i = 0; i < 170; i++) {
    oval(g, 384 * random(), 194 + 69 * random(), 23 * random(), 5 * random(),
      i % 2 ? '#311f2140' : '#ffdc8540', -.19);
  }
  if (index === 0 || index === 5 || index === 7) {
    for (const x of [18, 69]) {
      g.fillStyle = '#573c36';
      g.fillRect(x - 20, 0, 40, 179);
      g.fillStyle = '#b57b55';
      g.fillRect(x + 2, 0, 13, 179);
      for (const y of [11, 19, 163, 170]) {
        g.fillStyle = '#e2b57c';
        g.fillRect(x - 26, y, 52, 7);
        g.fillStyle = '#3a2524';
        g.fillRect(x - 26, y + 6, 52, 3);
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    if (i >= 3 && (index === 1 || index === 4)) break;
    const x = i < 3 ? 319 + i * 20 : 4 + i * 17, y = 72 + random() * 39;
    line(g, [[x, 184], [x - 3, y + 23], [x - 16, y]], '#513320', 6);
    for (let j = 0; j < 28; j++)
      oval(g, x - 9 + 52 * random() - 26, y + 38 * random() - 19,
        4 + 19 * random(), 10 * random(), ['#192f2b', '#42482c', '#5c622d', '#9b863e'][j % 4]);
  }
  for (let i = 0; i < 8; i++)
    pilgrim(g, 52 + 280 * random(), 183 + random() * 16, .31 + random() * .28, i % 2 ? 1 : -1,
      ['#547a73', '#bd683b', '#76424a'][i % 3], i % 3);
  cortege(g, index);
  const glaze = g.createRadialGradient(184, 146, 15, 184, 146, 219);
  glaze.addColorStop(0, '#edbd6812');
  glaze.addColorStop(.66, '#93592212');
  glaze.addColorStop(1, '#2f1a14db');
  g.fillStyle = glaze;
  g.fillRect(0, 0, 384, 256);
  g.restore();
}

function tondo(g: Brush, x: number, y: number, w: number, h: number, i: number) {
  const p = new Path2D();
  p.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  gild(g, p, '#674032');
  g.save();
  g.clip(p);
  g.translate(x - w, y - h);
  g.scale(w / 192, h / 128);
  historia(g, i);
  g.restore();
}

function grottesche(g: Brush) {
  wash(g, 0, 0, 1536, 960, ['#e1ae51', '#f9eab2', '#ffedbf', '#e4b353']);
  panel(g, 464, 51, 608, 858, 63, '#ffeaba');
  panel(g, 497, 262, 542, 436, 50, '#ae4e2a');
  panel(g, 529, 299, 478, 362, 0, '#523328');
  panel(g, 544, 316, 448, 328, 0, umber);
  for (const y of [154, 806]) {
    for (const d of [-1, 1]) {
      for (const off of [-35, 36]) scroll(g, 768 + d * 144, y + off, 1.28, d);
      flower(g, 768 + d * 268, y, 1.6);
    }
    tondo(g, 768, y, 129, 80, y === 154 ? 3 : 6);
  }
  for (const x of [252, 1284]) {
    panel(g, x - 158, 65, 316, 830, 31, '#763024');
    for (const y of [188, 772]) {
      panel(g, x - 143, y - 104, 286, 208, 33, '#eecb89');
      for (const dx of [-1, 1]) for (const dy of [-1, 1])
        flower(g, x + dx * 105, y + dy * 70, 1.2);
      tondo(g, x, y, 101, 80, 8 + Number(x > 768) + Number(y > 500) * 4);
    }
    panel(g, x - 141, 315, 282, 330, 18, '#3d6d7b');
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      scroll(g, x + dx * 9, 480 + dy * 119, 1.38, dx);
      flower(g, x + dx * 115, 480 + dy * 84, 1);
      flower(g, x + dx * 261, 480 + dy * 206, 1.67);
    }
    tondo(g, x, 480, 106, 94, x > 768 ? 2 : 7);
  }
  for (const x of [47, 439, 1097, 1489]) frieze(g, x, 0, 960, 12, Math.PI / 2);
  for (const y of [21, 939]) frieze(g, 0, y, 1536, 19);
  for (const x of [495, 1041]) {
    for (let j = 0; j < 13; j++) flower(g, x, 333 + j * 24.5, .6);
  }
  for (const y of [265, 695]) {
    for (let j = 0; j < 17; j++) flower(g, 572 + j * 24.5, y, .68);
  }
}

export const titleRect = (i: number): Rect => [i % 2 * 520, 1472 + Math.floor(i / 2) * 64, 520, 64];
export const statueRect = (i: number): Rect => [1040 + i % 4 * 124, 1472 + Math.floor(i / 4) * 64, 124, 64];
export const sceneRect = (i: number): Rect => [i % 4 * 384, 960 + Math.floor(i / 4) * 256, 384, 256];

export function vaultPaint(high: boolean) {
  return sheet('Musei • grottesche e istorie', 1536, 1600, high, g => {
    grottesche(g);
    for (let i = 0; i < 8; i++) {
      const [x, y] = sceneRect(i);
      g.save();
      g.translate(x, y);
      historia(g, i);
      g.restore();
    }
    function legend([x, y, w, h]: Rect, text: string) {
      g.fillStyle = '#452a21';
      g.fillRect(x, y, w, h);
      g.strokeStyle = '#dcac55';
      g.lineWidth = 2;
      g.strokeRect(x + 5, y + 5, w - 10, h - 10);
      g.font = `bold ${w > 200 ? 34 : 23}px Georgia, serif`;
      g.fillStyle = '#ffe7ac';
      g.fillText(text, x + w / 2, y + h / 2 + 1, w - 28);
    }
    ['GALLERIA DELLE CARTE GEOGRAFICHE', 'CAPPELLA SISTINA', 'BASILICA DI SAN PIETRO', 'MVSEA VATICANA']
      .forEach((name, i) => legend(titleRect(i), name));
    ['CLIO', 'SOFIA', 'TALIA', 'SOLONE', 'PLINIO', 'ERATO', 'OMERO', 'SIBILLA']
      .forEach((name, i) => legend(statueRect(i), name));
  });
}
