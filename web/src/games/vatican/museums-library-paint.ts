import type { Vector2 } from 'three';
import type { Vec2 } from '../../scene';
import { type Brush, type Rect, line, oval, seed, sheet, wash } from './museums-paint';
import type { Surfaces } from './surfaces';

// One sheet for the entire return. The paintings are studies, not photographs
// of the works; the relief, palace and garden details come from the piazza.
export const vault = (i: number): Rect => [i % 4 * 320, Math.floor(i / 4) * 272, 320, 272];
export const pavement = (i: number): Rect => [288 * i, 544, 288, 288];
export const panes: Rect = [1152, 544, 128, 288];
export const cabinet = (i: number): Rect => [i * 160, 832, 160, 208];
const figures: Rect = [0, 1040, 440, 156];
const guests = [26, 59, 86, 131, 165, 282, 336, 369, 403];
export const figurePanel = (i: number): Rect => [guests[i] - 16, 1056, 32, 127];
export const frieze: Rect = [0, 1196, 440, 84];
export const globe = (sky: boolean): Rect => [440, sky ? 1160 : 1040, 240, 120];
export const view = (i: number): Rect => [680 + 150 * i, 1040, 150, 120];
export const odyssey: Rect = [680, 1160, 300, 120];
export const shield: Rect = [980, 1160, 96, 120];
export const codex: Rect = [1076, 1160, 204, 120];

const gold = '#d3a254', ivory = '#f2dfb6', ink = '#43291e', red = '#944331', blue = '#416577';
const colours = [red, '#407480', '#b69262', '#61847f', '#9c5951', '#4a6b87', '#7596a0', '#944d42'];
const turn = Math.PI * 2;

function rect(g: Brush, colour: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
}

function rosette(g: Brush, x: number, y: number, r: number, colour = gold) {
  for (let i = 0; i < 8; i++) {
    const a = i * turn / 8;
    oval(g, x + r * .54 * Math.cos(a), y + r * .54 * Math.sin(a), r * .46, r * .16, colour, a);
  }
  oval(g, x, y, r * .25, r * .25, ivory);
}

function figure(g: Brush, surfaces: Surfaces, pose: number, x: number, y: number, h: number) {
  g.save();
  g.translate(x, y);
  g.scale(h / 100, h / 100);
  oval(g, 0, -1, 24, 4, '#402a2549');
  g.drawImage(surfaces.saints.image, 6 + pose % 5 * 96, 6 + Math.floor(pose / 5) * 156, 84, 144, -22, -100, 44, 100);
  g.globalCompositeOperation = 'multiply';
  const robe = [red, blue, '#c39645'][pose % 3];
  line(g, [[-7, -78], [8, -61], [-6, -36], [-11, -6]], robe + 'ae', 10);
  line(g, [[5, -56], [3, -39], [9, -8]], robe + '83', 6);
  oval(g, 0, -92, 5, 7, '#d78e57ba');
  g.restore();
}

function ceiling(g: Brush, i: number, surfaces: Surfaces) {
  rect(g, colours[i], 0, 0, 320, 272);
  g.globalAlpha = .52;
  g.drawImage(surfaces.stucco.image, 0, 315, 720, 604, 0, 0, 320, 272);
  g.globalAlpha = 1;
  for (const [j, colour] of [ink, gold, ivory, gold].entries()) {
    const d = 3 + j * 2;
    g.strokeStyle = colour;
    g.lineWidth = 2;
    g.strokeRect(d, d, 320 - 2 * d, 272 - 2 * d);
    oval(g, 160, 136, 101 - d, 92 - d, colour);
  }
  for (const side of [-1, 1]) {
    for (const y of [36, 236]) {
      const x = 160 + side * 122;
      oval(g, x, y, 21, 21, gold);
      oval(g, x, y, 18, 18, colours[i]);
      rosette(g, x, y, 15, ivory);
    }
    for (let k = -4; k <= 4; k++) {
      const a = k * .26;
      oval(g, 160 + side * 106 * Math.cos(a), 136 + 94 * Math.sin(a), 13, 4, gold, side * a - 1);
    }
  }
  g.save();
  g.beginPath();
  g.ellipse(160, 136, 89, 80, 0, 0, turn);
  g.clip();
  wash(g, 68, 52, 184, 170, [i === 3 ? '#224362' : blue, '#aababc', ivory, '#946445']);
  for (let j = 0; j < 17; j++)
    oval(g, 70 + (j * 47) % 180, 90 + 15 * Math.sin(j * 4), 25, 10, '#f8e4c354', .15);
  // Gate of Gaza; Egyptian allusions of the Papiri; the Barberini sky.
  if (i < 2) {
    for (const x of [119, 198]) {
      line(g, [[x - 10, 189], [x - 6, 91], [x, 75], [x + 6, 91], [x + 10, 189]], ink, 1, gold);
      line(g, [[x, 75], [x + 6, 91], [x + 10, 189], [x, 189]], red, 1, red);
    }
    if (!i) rect(g, '#90573a', 100, 81, 119, 12);
  }
  if (i === 3 || i === 5) {
    for (let j = 0; j < 6; j++) {
      g.beginPath();
      g.ellipse(160, 136, 61, j ? 20 : 61, j * .64, 0, turn);
      g.stroke();
    }
    rosette(g, 160, 136, 20);
  } else {
    for (let j = 0; j < 8; j++) oval(g, 96 + j * 18, 193 + 5 * Math.sin(j), 26, 16, '#fff0cdab');
    figure(g, surfaces, i, 154, 190, 108);
    if (i > 1) figure(g, surfaces, 9 - i, 195, 188, 78);
    if (i === 2) {
      rect(g, gold, 124, 90, 4, 63);
      rect(g, gold, 109, 107, 34, 4);
    }
  }
  g.globalCompositeOperation = 'overlay';
  g.drawImage(surfaces.marble.image, 60, 52, 200, 170);
  g.restore();
}

function floor(g: Brush, i: number, surfaces: Surfaces) {
  const dark = ['#443b33', '#885b4a', '#64716a', '#863e34'][i];
  rect(g, '#d8c6a7', 0, 0, 288, 288);
  g.save();
  g.translate(144, 144);
  g.rotate(Math.PI / 4);
  const n = i ? 32 : 16, count = Math.ceil(Math.hypot(144, 144) / n);
  for (let x = -count; x < count; x++) for (let y = -count; y < count; y++) {
    rect(g, (x + y) % 2 ? '#ebe3d5' : i ? '#d8cbb9' : dark, x * n, y * n, n - .6, n - .6);
    if (i) rect(g, dark, x * n - 3, y * n - 3, 6, 6);
  }
  g.restore();
  for (const [j, colour] of [dark, ivory, dark, '#c49664'].entries()) {
    const d = [15, 22, 25, 30][j];
    g.strokeStyle = colour;
    g.lineWidth = j ? 3 : 10;
    g.strokeRect(d, d, 288 - 2 * d, 288 - 2 * d);
    if (i !== 2) oval(g, 144, 144, 69 - d, 69 - d, colour);
  }
  if (i !== 2) rosette(g, 144, 144, 33, dark);
  g.globalCompositeOperation = 'overlay';
  g.drawImage(surfaces.marble.image, 0, 0, 288, 288);
  g.globalCompositeOperation = 'source-over';
  const shade = g.createLinearGradient(0, 0, 288, 0);
  for (const edge of [0, 1]) {
    shade.addColorStop(edge, '#2c1a11bd');
    shade.addColorStop(.14 + .72 * edge, '#2c1a1100');
  }
  g.fillStyle = shade;
  g.fillRect(0, 0, 288, 288);
  // Projected light from the sash, fading across the pavement.
  const glow = g.createLinearGradient(0, 0, 225, 0);
  glow.addColorStop(0, '#fffbeea6');
  glow.addColorStop(1, '#fffbe000');
  g.transform(1, .32, 0, 1, 0, 0);
  g.fillStyle = glow;
  for (let j = 0; j < 4; j++) for (const y of [27, 58]) g.fillRect(10 + j * 54, y, 51, 28);
}

function cabinets(g: Brush, i: number) {
  const random = seed(i + 602);
  wash(g, 0, 0, 160, 208, [ink, i % 2 ? '#754331' : '#365453', '#291916']);
  if (i === 4) {
    // The floral door surrounds are much taller than their atlas cell.
    for (const [j, colour] of [gold, '#9b5831', ivory, '#62746c'].entries())
      rect(g, colour, 5 * j, 3 * j, 160 - 10 * j, 208 - 6 * j);
    for (const sign of [-1, 1]) {
      const y = 104 + sign * 59;
      line(g, [[22, y], [80, y - 26], [138, y], [80, y + 26], [22, y]], gold, 3, red);
      g.save();
      g.translate(80, y);
      g.scale(2, 1);
      rosette(g, 0, 0, 16);
      g.restore();
    }
    rect(g, gold, 9, 70, 142, 68);
    rect(g, ink, 14, 73, 132, 62);
    return;
  }
  if (i === 2) {
    rect(g, '#cc9a5b', 15, 10, 130, 188);
    for (let j = 0; j < 86; j++) rect(g, '#ebd69957', 16, 12 + 2.1 * j, 129, 1);
    for (let y = 26; y < 182; y += 7) for (let x = 27; x < 130; x += 6)
      line(g, [[x, y], [x + 3, y - random() * 5], [x + 2, y + 1], [x + 6, y]], ink, .9);
    return;
  }
  for (let j = 0; j < 3; j++) {
    const y = 66 * (j + 1);
    if (i === 3) {
      for (let x = 5; x < 148;) {
        const w = 6 + random() * 8, h = 40 + random() * 21;
        rect(g, [red, '#a76f36', '#eee0bd', '#865748', '#543920'][Math.floor(5 * random())], x, y - h, w, h);
        for (const d of [h - 5, h - 9, 11, 6]) rect(g, gold, x, y - d, w, 1.7);
        rect(g, ink, x, y - 35, w, 10);
        x += w + 1;
      }
    } else {
      const count = i === 7 ? 5 : i === 6 ? 2 : 3;
      for (let k = 0; k < count; k++) {
        const x = 6 + (k + .5) * 148 / count, r = (56 + random() * 14) / count;
        if (!i && k === 1) {
          rect(g, gold, x - 3, y - 56, 6, 56);
          rect(g, gold, x - 17, y - 42, 34, 6);
          rosette(g, x, y - 39, 7);
        } else {
          const disc = i === 6 ? '#d4dcdf' : '#c49255';
          for (const [a, colour] of [ink, ivory, disc, i === 6 ? blue : '#895434', disc].entries())
            oval(g, x, y - 30, r * (1 - .11 * a), r * (1 - .11 * a), colour);
          if (i === 7) {
            oval(g, x, y - 32, 3, 4, ink);
            line(g, [[x, y - 33], [x + 4, y - 31], [x + 1, y - 28], [x + 5, y - 25], [x - 5, y - 25]],
              ink, 1, ink);
          } else if (i === 1) {
            line(g, [[x - 7, y - 38], [x + 7, y - 22]], ink, 2);
            line(g, [[x + 7, y - 38], [x - 7, y - 22]], ink, 2);
            line(g, [[x, y - 21], [x, y - 39], [x + 4, y - 37], [x, y - 34]], ivory, 2);
          } else rosette(g, x, y - 30, r * .51, i === 6 ? blue : ink);
        }
      }
    }
    rect(g, ink, 0, y, 160, 8);
    rect(g, gold, 0, y, 160, 2);
  }
  line(g, [[9, 60], [9, 16], [91, 9], [24, 192], [9, 192]], '#f2e6bd12', 2, '#e5f2ff12');
}

function cartography(g: Brush, sky: boolean) {
  rect(g, sky ? '#284868' : '#a5b7ad', 0, 0, 240, 120);
  if (sky) {
    const random = seed(498);
    for (let i = 0; i < 180; i++) oval(g, random() * 240, random() * 120, .9, .9, ivory);
    for (let i = 0; i < 6; i++) rosette(g, 16 + i * 39, 52 + Math.sin(i * 7) * 24, 5);
  } else {
    const land: Vec2[][] = [
      [[9, 20], [49, 12], [81, 23], [58, 46], [61, 58], [34, 42], [30, 26]],
      [[61, 56], [87, 70], [72, 102], [63, 83], [54, 65]],
      [[112, 38], [135, 43], [152, 60], [136, 86], [128, 83], [124, 64], [106, 58]],
      [[111, 36], [123, 18], [211, 15], [191, 34], [180, 58], [166, 45], [156, 54], [149, 39]],
      [[194, 77], [210, 70], [223, 87], [196, 91]],
    ];
    for (const points of land) line(g, points, '#875936', 1, '#dabc81');
  }
  for (let i = 0; i < 24; i++) {
    rect(g, '#f6cd818c', i * 10, 0, .8, 120);
    rect(g, '#f6cd818c', 0, i * 10, 240, .8);
  }
}

export function libraryPaint(high: boolean, surfaces: Surfaces) {
  const art = sheet('Libreria · studies in tempera', 1280, 1280, high, g => {
    function paint([x, y, w, h]: Rect, draw: () => void) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      draw();
      g.restore();
    }
    for (let i = 0; i < 8; i++) {
      paint(vault(i), () => ceiling(g, i, surfaces));
      paint(cabinet(i), () => cabinets(g, i));
    }
    for (let i = 0; i < 4; i++) {
      paint(pavement(i), () => floor(g, i, surfaces));
      paint(view(i), () => {
        wash(g, 0, 0, 150, 120, [blue, '#fce6b3', '#ab8151']);
        if (i % 2) g.drawImage(surfaces.windows.image, 0, 0, 768, 512, 0, 19, 150, 86);
        else g.drawImage(surfaces.street.image, 534 + i * 200, 548, 455, 395, 0, 27, 150, 93);
        rect(g, '#ffc77b55', 0, 0, 150, 120);
        if (i < 2) {
          line(g, [[72, 96], [76, 7], [80, 96]], ink, 1, ivory);
          rect(g, gold, 67, 95, 18, 11);
        }
        for (let k = 0; k < 3; k++) figure(g, surfaces, k + i, 24 + k * 13, 110, 17);
      });
    }
    paint(panes, () => {
      wash(g, 0, 0, 128, 288, ['#a8c4d6', '#fffceb', '#c5d0c7']);
      g.globalAlpha = .38;
      g.drawImage(surfaces.street.image, 590, 548, 339, 390, 0, 143, 128, 146);
    });
    paint(figures, () => {
      wash(g, 0, 0, 440, 156, ['#c48863', '#f3d4a3', '#995c46']);
      for (const x of [0, 102, 310, 427]) rect(g, '#894331', x, 0, 13, 156);
      rect(g, '#983b26', 168, 96, 94, 36);
      rect(g, ivory, 166, 90, 100, 10);
      guests.forEach((x, i) => figure(g, surfaces, i, x, 135, 95 + 13 * Math.sin(x)));
      figure(g, surfaces, 3, 211, 105, 77);
      figure(g, surfaces, 7, 236, 109, 69);
      oval(g, 211, 44, 11, 19, '#fff2c986');
      g.globalCompositeOperation = 'overlay';
      g.drawImage(surfaces.marble.image, 0, 0, 440, 156);
    });
    paint(odyssey, () => {
      wash(g, 0, 0, 300, 120, [blue, '#f9d7a0', '#86a5a4', '#446467']);
      for (const x of [32, 137, 221]) {
        line(g, [[x, 79], [x + 17, 89], [x + 50, 89], [x + 63, 78]], ink, 2, red);
        line(g, [[x + 29, 79], [x + 29, 21], [x + 52, 65], [x + 7, 65]], ink, 1, ivory);
      }
      for (const x of [6, 103, 198, 287]) rect(g, red, x, 0, 8, 120);
    });
    paint(frieze, () => g.drawImage(surfaces.stucco.image, 78, 812, 564, 104, 0, 0, 440, 84));
    for (const sky of [false, true]) paint(globe(sky), () => cartography(g, sky));
    paint(shield, () => {
      rect(g, ink, 0, 0, 96, 120);
      for (const side of [-1, 1]) {
        line(g, [[48 + side * 34, 30], [48 - side * 34, 107]], gold, 5);
        oval(g, 48 + side * 34, 29, 8, 8, gold);
      }
      oval(g, 48, 63, 34, 42, gold);
      oval(g, 48, 63, 29, 37, blue);
      for (const d of [-1, 1]) {
        rosette(g, 48 + d * 12, 63 + d * 16, 10);
        line(g, [[48 + d * 3, 63 - d * 25], [48 + d * 22, 63 - d * 7]], ivory, 9);
        line(g, [[48 + d * 3, 63 - d * 25], [48 + d * 22, 63 - d * 7]], red, 3);
      }
    });
    paint(codex, () => {
      rect(g, red, 0, 0, 204, 120);
      for (const x of [6, 103]) {
        rect(g, ivory, x, 5, 95, 110);
        for (let y = 16; y < 107; y += 7) rect(g, ink, x + 9, y, 72 + 5 * Math.sin(y), 2);
        rect(g, blue, x + 8, 13, 27, 27);
        rosette(g, x + 21, 26, 12);
      }
    });
  });
  art.material.map!.userData.caption = (uv: Vector2) => {
    const x = uv.x * 1280, y = (1 - uv.y) * 1280;
    if (y < 544) return ['Stories of Samson', 'Egypt · Room of Papyri', 'Christian Museum', 'Gallery of Urban VIII',
      'Sistine Halls', 'Pauline Halls', 'Alexandrine and Clementine galleries', 'Profane Museum'][
      Math.floor(y / 272) * 4 + Math.floor(x / 320)] + ' · vault study';
    if (y < 832 || y > 1196 && x < 440) return '';
    if (y < 1040) return ['Sacred objects', 'Gold glass', 'Ravenna papyri', 'Volumes', 'Pius IX · painted bookcases',
      'Antiquities', 'Majolica', 'Medallions'][Math.floor(x / 160)];
    if (x < 440) return 'Roman figures · decorative study';
    if (x < 680) return y < 1160 ? 'Terrestrial globe' : 'Celestial globe';
    if (y < 1160) return 'Painted views of Rome · Library cabinets';
    return x < 980 ? 'Odyssey · Roman painting study' : '';
  };
  return art;
}
