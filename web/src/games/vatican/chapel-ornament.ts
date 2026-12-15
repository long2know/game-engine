import * as THREE from 'three';
import { register } from './chapel-art';
import { band, bay, type Brush, fill, inscription, line, moulding, oval, sheet, star, tempera, wash } from './chapel-surfaces';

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
  // Half of the pavement, mirrored along the procession axis, in centimetres.
  const g = sheet(644, 4044, high);
  const mosaic = tesserae(g, '#71524a', '#bca98f'), light = tesserae(g, cream, '#d2bc9b');
  const dark = tesserae(g, serpentine, '#907a68');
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
  carpet(-583, 16, 1166, 518, light);
  carpet(247, 43, 299, 286, mosaic);
  wheel(g, 396, 186, 124, false);
  carpet(-546, 346, 1092, 143, dark);
  for (let i = 0; i < 5; ++i) wheel(g, 117 * i, 417, 57, i % 2 === 1);
  carpet(505, 671, 94, 1270, light);
  carpet(-505, 677, 1010, 316, light);
  carpet(-478, 788, 956, 148, dark);
  for (const x of [0, 223, 445]) wheel(g, x, 862, 65, x === 223);
  carpet(-387, 1024, 774, 890, mosaic);
  carpet(387, 1024, 117, 890, dark);
  line(g, 'M0 1064L380 1469L0 1874', cream, 44);
  line(g, 'M0 1064L380 1469L0 1874', serpentine, 17);
  wheel(g, 0, 1469, 145, false);
  wheel(g, 445, 1469, 66, false);
  for (const dy of [-1, 1]) {
    wheel(g, 224, 1469 + dy * 230, 126, true);
    wheel(g, 0, 1469 + dy * 216, 77, true);
    wheel(g, 445, 1469 + dy * 381, 56, true);
  }
  // The six linked roundels still lead to the original screen line at
  // mid-chapel, a full bay past the present transenna.
  const chain = 3 * bay * 100, radius = chain / 12;
  carpet(-596, chain - 82, 1192, 74, light);
  carpet(-188, chain, 376, chain, dark);
  for (let i = 0; i < 6; ++i) wheel(g, 0, chain + (2 * i + 1) * radius, radius + 4, i % 2 === 1);
  for (let i = 0; i < 3; ++i) {
    const y = chain + i * bay * 100;
    carpet(187, y, 96, bay * 100, light);
    carpet(283, y, 247, bay * 100, mosaic);
    carpet(530, y, 71, bay * 100, dark);
    for (const dy of [42, 348]) {
      carpet(319, y + dy, 174, 277, light);
      carpet(348, y + dy + 28, 116, 221, dark);
    }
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

function dellaRovere() {
  const g = sheet(64, 80, true);
  g.translate(32, 40);
  g.scale(2, 2);
  for (const side of [-1, 1]) {
    line(g, `M${side * 10} 10L${-side * 10} -13`, '#dab778', 1.9);
    oval(g, side * 10, 10, 2.4, 3, '#dec898');
    oval(g, side * 10, 10, 1.3, 1.6, '#603b1e');
  }
  const shield = 'M-8 -6Q0 -9 8 -6L7 4Q5 10 0 12Q-5 10 -7 4Z';
  fill(g, shield, '#293d51');
  line(g, shield, '#dabd87', 1.4);
  oak(g, 0, 2, .071, '#e4c080');
  oval(g, 0, -12, 5, 7, '#ac722f');
  for (let j = 0; j < 3; ++j) oval(g, 0, -16 + j * 3.5, 4 + j, 1.3, '#f9df92');
  return g.canvas;
}

// The photographed swatches contain only a few folds. Paint a half-bay,
// mirroring it at a fold to keep the small embroidery at the scale of the wall.
export function draperies(high: boolean, registers: THREE.Texture) {
  const w = 384, h = 576, g = sheet(2 * w, 2 * h, high);
  const arms = dellaRovere(), image = registers.image as HTMLImageElement;
  for (let i = 0; i < 4; ++i) {
    g.save();
    g.translate(i % 2 * w, Math.floor(i / 2) * h);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    if (i === 3) {
      band(g, 0, 0, w, h, wash(g, 0, 0, 0, h, '#836040', '#cb9257', '#bc814d', '#76503a'));
      for (let row = 0; row < 4; ++row) {
        for (let col = -1; col < 4; ++col) {
          const x = 48 + col * 96, y = 69 + 144 * row;
          g.save();
          g.translate(x, y);
          for (const sign of [-1, 1]) {
            g.save();
            g.scale(sign, 1);
            const stem = 'M0 -72C0 -42 48 -27 48 0C48 27 0 42 0 72M24 -18Q46 -7 18 24Q10 38 0 38';
            line(g, stem, '#6d332f70', 6);
            line(g, stem, '#e9bf81aa', 2);
            oval(g, 15, -24, 6, 13, '#69402372', -.63);
            g.restore();
          }
          star(g, 48, 72, 26, '#e3b87e9c', 5);
          oval(g, 48, 72, 9, 9, '#925431');
          g.drawImage(arms, -21, -22, 42, 52);
          g.restore();
        }
      }
    } else {
      const [u, v, du, dv] = register('drapery', i ? 1 : 0);
      g.drawImage(image, (u + du * (i ? .022 : .095)) * image.width, (1 - v - dv) * image.height,
        .83 * du * image.width, dv * image.height, 0, 0, w, h);
      band(g, 0, 0, w, h, i ? '#ffd78833' : '#f4efde33');
      for (let col = -1; col < 4; ++col) {
        const x = 48 + col * 96;
        for (let j = 0; j < 9; ++j) {
          const y = 6 + j * 66, sag = 40 + 23 * j;
          const d = `M${x} ${y}q48 ${sag} 96 0`;
          line(g, d, '#42241438', 4);
          line(g, d, '#ffe6a66e', 1.8);
        }
        if (i < 2) {
          g.globalAlpha = .72;
          for (const y of [125, 299, 470]) g.drawImage(arms, x - 16, y - 20, 32, 40);
          g.globalAlpha = 1;
        }
      }
    }
    g.restore();
  }
  const material = tempera(g, 'Della Rovere · painted hangings', .19);
  material.map!.userData.caption = 'Painted draperies / 15th century';
  return {
    material,
    panel(width: number, slot: number) {
      const panel = new THREE.PlaneGeometry(width, 4.71, 2, 1);
      const uv = panel.attributes.uv;
      for (let i = 0; i < uv.count; ++i) {
        const across = 1 - Math.abs(2 * uv.getX(i) - 1);
        uv.setXY(i, (slot % 2 + .012 + across * .976) / 2, (1 - Math.floor(slot / 2) + .01 + uv.getY(i) * .98) / 2);
      }
      return panel;
    },
  };
}

export function frieze(high: boolean) {
  const g = sheet(512, 96, high);
  band(g, 0, 0, 512, 96, wash(g, 0, 0, 0, 96, '#2f2f27', '#516062', '#2a3332'));
  for (let x = 0; x <= 512; x += 128) {
    g.save();
    g.translate(x, 48);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      line(g, 'M0 34C42 34 18 -45 64 -30', '#ddc288', 4);
      for (let i = 0; i < 4; ++i) {
        g.rotate(.36);
        fill(g, 'M1 28Q-6 -4 0 -32Q11 -26 1 28', i % 2 ? '#eedcb8' : '#bfaa82');
      }
      g.restore();
    }
    star(g, 64, 9, 21, '#f5da96');
    oval(g, 64, 9, 7, 7, '#996334');
    g.restore();
  }
  for (const y of [3, 89]) band(g, 0, y, 512, 4, '#f6e0b7');
  const material = tempera(g, 'Palmettes below the histories', .12);
  material.map!.wrapS = THREE.RepeatWrapping;
  material.map!.repeat.x = 5;
  return material;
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

export function pierRelief(high: boolean, garland = false) {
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
  if (garland) {
    line(g, 'M105 92Q384 463 663 92', '#85735b', 58);
    for (let i = -14; i <= 14; ++i) {
      const x = 384 + 19 * i, y = 282 - .93 * i * i;
      g.save();
      g.translate(x, y);
      g.rotate(-i * .069);
      for (const sign of [-1, 1]) {
        oval(g, 0, sign * 24, 10, 24, '#8c795e', sign * .65);
        oval(g, 0, sign * 24 - 4, 9, 21, '#eee3c8', sign * .65);
      }
      oval(g, 0, 3, 14, 16, '#968161');
      oval(g, 0, -2, 13, 14, '#ded0b4');
      oval(g, -3, -6, 8, 7, '#fff2d8');
      g.restore();
    }
    star(g, 384, 145, 70, '#917a5f');
    star(g, 384, 140, 68, '#f3e4ca');
    oval(g, 384, 141, 23, 23, '#c2ab86');
  } else {
    const shield = 'M300 102Q384 75 468 102C468 235 458 259 384 310C310 259 300 235 300 102Z';
    fill(g, shield, '#b5a080');
    line(g, shield, '#7a644a', 20);
    line(g, shield, '#f5ead2', 12);
    oak(g, 384, 194, .79, '#f5ead1');
  }
  return carved(g, garland ? 'Festoon reliefs' : 'Oak and acanthus reliefs');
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
  g.save();
  g.translate(176, 70);
  for (let j = 0; j < 8; ++j) {
    line(g, 'M0 0Q-36 -38 0 -57Q36 -38 0 0Z', '#705e42', 3.6);
    g.rotate(Math.PI / 4);
  }
  g.restore();
  const glass = tempera(g, 'High windows / roundels', 1.52);
  glass.userData.noShadow = true;
  glass.side = THREE.DoubleSide;
  return glass;
}
