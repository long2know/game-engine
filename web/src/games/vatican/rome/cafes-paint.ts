import * as THREE from 'three';
import { brush } from '../art';
import { line, oval, seed, wash, type Brush, type Rect } from '../museums-paint';
import { grain } from './furnishings-paint';

export const width = 1536, height = 1280;

function shop(column: number, name: string, stripe: string, cane: number, prices: [string, string][]) {
  const x = column * 320;
  const rect = (y: number, h: number): Rect => [x, y, 320, h];
  return { name, stripe, cane, prices, menu: rect(0, 448), sign: rect(448, 64),
    canvas: rect(512, 128), wicker: rect(640, 128) };
}

export const caffe = shop(0, 'CAFFÈ', '#973a31', 0xbb764a, [
  ['Espresso', '2,00'], ['Cappuccino', '3,50'], ['Maritozzo', '4,00'], ['Caffè freddo', '3,00'],
]);
export const gelati = shop(1, 'GELATI', '#326d61', 0xe19a57, [
  ['Due gusti', '3,50'], ['Tre gusti', '4,50'], ['Affogato', '5,00'], ['Granita', '4,00'],
]);
export const forno = shop(2, 'PANE E DOLCI', '#ab5b30', 0xb27349, [
  ['Cornetto', '2,00'], ['Crostata', '4,00'], ['Cappuccino', '3,50'], ['Spremuta', '5,00'],
]);
export const aperitivi = shop(3, 'APERITIVI', '#395b70', 0xd5864a, [
  ['Spritz', '7,00'], ['Vino al calice', '5,00'], ['Bruschetta', '4,50'], ['Olive', '3,00'],
]);
export type Shop = typeof caffe;

export const motifs = {
  lemon: [0, 768, 320, 256], oleander: [320, 768, 320, 256],
  marble: [640, 768, 256, 256], espresso: [896, 768, 128, 128],
  crema: [1024, 768, 128, 128], citrus: [1152, 768, 128, 128], checks: [896, 896, 384, 128],
  clay: [0, 1024, 512, 256], cane: [512, 1024, 128, 256], metal: [640, 1024, 256, 256],
  label: [896, 1024, 288, 96], linen: [896, 1120, 160, 160], sugar: [1056, 1120, 128, 64],
  wafer: [1056, 1184, 128, 96], receipt: [1184, 1024, 96, 192], white: [1184, 1216, 96, 64],
  bottles: [1280, 0, 256, 384], pastries: [1280, 384, 256, 384], door: [1280, 768, 256, 512],
} satisfies Record<string, Rect>;

function board(c: Brush, shop: Shop) {
  const gold = '#f2c574', chalk = '#fff6d8', slate = '#20332f';
  c.fillStyle = slate;
  c.fillRect(0, 0, 320, 448);
  c.strokeStyle = gold;
  c.lineWidth = 2;
  c.strokeRect(11, 11, 298, 426);
  c.fillStyle = chalk;
  c.font = 'bold 45px Georgia, serif';
  c.fillText(shop.name, 160, 55, 256);
  for (const side of [-1, 1]) {
    const x = 160 + side * 94;
    line(c, [[x - 31, 122], [x + 31, 122]], gold, 2);
    oval(c, x, 122, 7, 5, gold);
  }
  if (shop === gelati) {
    line(c, [[136, 125], [160, 176], [184, 125]], gold, 3, '#cd8548');
    for (const [i, color] of ['#ed9e97', '#ccda80', chalk].entries())
      oval(c, 142 + i * 18, i === 1 ? 101 : 119, 17, 17, color);
  } else if (shop === aperitivi) {
    line(c, [[160, 138], [160, 169]], chalk, 3);
    line(c, [[140, 169], [180, 169]], chalk, 3);
    line(c, [[132, 96], [188, 96], [183, 129], [160, 141], [137, 129], [132, 96]], chalk, 3, '#de6330');
    oval(c, 183, 99, 14, 14, gold);
  } else {
    oval(c, 158, 159, 57, 4, gold);
    oval(c, 195, 129, 15, 13, chalk);
    oval(c, 195, 129, 10, 8, slate);
    line(c, [[123, 112], [190, 112], [184, 142], [174, 151], [139, 151], [129, 142]], chalk, 3, chalk);
    oval(c, 156, 112, 34, 6, gold);
    for (const u of [146, 162]) line(c, [[u, 100], [u - 4, 91], [u + 3, 81]], chalk, 2);
  }
  c.font = 'italic bold 28px Georgia, serif';
  for (const [i, [name, price]] of shop.prices.entries()) {
    const y = 214 + i * 45;
    c.fillStyle = chalk;
    c.textAlign = 'left';
    c.fillText(name, 29, y, 173);
    c.fillStyle = gold;
    c.textAlign = 'right';
    c.fillText(`€ ${price}`, 291, y, 85);
  }
  line(c, [[42, 379], [278, 379]], gold, 2);
  c.textAlign = 'center';
  c.fillText('Al tavolo', 160, 406);
}

function sprig(c: Brush, flowers: boolean, rand: () => number) {
  const greens = ['#304921', '#3b602b', '#4e7335', '#6d893b', '#96a64b'];
  for (let i = 0; i < 12; i++) {
    const x = 160 + (i / 11 - .5) * 218, y = 38 + rand() * 83;
    line(c, [[160, 249], [x, y]], '#574727', 3);
    for (let j = 0; j < 10; j++) {
      const t = j / 10, a = (j % 2 ? -1 : 1) * (.42 + rand() * .88) - Math.PI / 2;
      const u = 160 + (x - 160) * t, v = 249 + (y - 249) * t;
      const length = 13 + rand() * 11;
      const dx = length * Math.cos(a), dy = length * Math.sin(a);
      oval(c, u + dx, v + dy, length, flowers ? 4 : 8, greens[Math.floor(2.7 * t + 2.2 * rand())], a);
      line(c, [[u, v], [u + 1.78 * dx, v + 1.78 * dy]], '#eada8b77', 1);
    }
    if (!flowers) continue;
    for (let j = 0; j < 4; j++) {
      const u = x - 17 + rand() * 34, v = y - 14 + rand() * 28;
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * .4 + j;
        oval(c, u + 6 * Math.cos(a), v + 6 * Math.sin(a), 7, 5, ['#e8475e', '#fd8097', '#ffd3c5'][j % 3], a);
      }
      oval(c, u, v, 3, 3, '#f5b84c');
    }
  }
}

function canvasWork(c: Brush, rand: () => number) {
  wash(c, 0, 0, 320, 128, ['#4223114d', '#fff0d31f', '#fff9ce34', '#c38b550e', '#60342148']);
  for (let i = 0; i < 73; i++) {
    const x = rand() * 320;
    line(c, [[x, 0], [x + rand() * 4 - 2, 128]], i % 3 ? '#fff4cd21' : '#4b271719', rand() * 4);
  }
  for (let i = 0; i < 19; i++) {
    const x = rand() * 320, y = 109 + rand() * 14;
    oval(c, x, y, 1 + rand() * 5, rand() * 7, '#73351122');
  }
  for (const y of [6, 120]) {
    line(c, [[0, y], [320, y]], '#532f1e99', 2);
    c.setLineDash([3, 3]);
    line(c, [[0, y + 2], [320, y + 2]], '#ffedc9b0');
    c.setLineDash([]);
  }
}

function pottery(c: Brush, rand: () => number) {
  wash(c, 0, 0, 512, 256, ['#ae9f91', '#ffeed0', '#f0dfc7', '#968777', '#fff2de', '#e8d9c7', '#d6c9b9', '#736557']);
  for (let i = 0; i < 84; i++) {
    c.fillStyle = i % 2 ? '#633f2714' : '#fff8e322';
    c.fillRect(rand() * 350 - 100, rand() * 256, rand() * 512, rand() * 3);
  }
  for (let i = 0; i < 150; i++) {
    const x = rand() * 512;
    c.fillStyle = i % 3 ? '#69462917' : '#fff9e646';
    c.fillRect(x, 111 + 12 * rand(), 1 + rand() * 9, 53 * rand() ** 3);
    oval(c, x, 212 + rand() * 42, 2 + rand() * 16, 3 + rand() * 25, '#58442d13', .4);
    oval(c, x, 45 + rand() * 20, 1 + rand() * 4, 1 + rand() * 3, '#75534044');
  }
  line(c, [[375, 41], [364, 65], [370, 71], [356, 111], [361, 130], [357, 145]], '#59381e98', 2);
  line(c, [[364, 65], [343, 68], [337, 82]], '#58351277', 1.5);
}

function display(c: Brush, part: Rect, rand: () => number) {
  const door = part === motifs.door, h = part[3];
  wash(c, 0, 0, 256, h, ['#161110', '#8c5d32', '#533a2c', '#161719']);
  c.fillStyle = '#261b17';
  for (let i = 0; i < 21; i++) c.fillRect(i * 13, 67, 3, h - 67);
  if (door) {
    c.fillRect(0, 366, 256, 146);
    c.strokeStyle = '#a36c38'; c.lineWidth = 4;
    c.strokeRect(18, 381, 220, 112);
    line(c, [[36, 426], [53, 398], [203, 398], [220, 426], [202, 474], [54, 474]], '#dca25f', 2, '#463124');
    line(c, [[62, 199], [128, 144], [194, 199]], '#c58b51', 2);
    c.fillStyle = '#263832'; c.fillRect(56, 194, 144, 44);
    c.fillStyle = '#ffeabd'; c.font = 'bold 26px Georgia, serif'; c.fillText('APERTO', 128, 218);
  } else for (let j = 0; j < 3; j++) {
    const y = 172 + j * 87;
    wash(c, 0, y - 77, 256, 77, ['#cb904030', '#ffce6b8a']);
    for (let k = 0; k < 9; k++) {
      const x = 15 + k * 28;
      if (part === motifs.bottles) {
        const top = y - 41 - rand() * 32;
        const glass = ['#233725', '#54291b', '#1f302d', '#80542a'][Math.floor(4 * rand())];
        line(c, [[x - 4, top], [x + 4, top], [x + 4, top + 13], [x + 10, top + 21],
          [x + 10, y], [x - 10, y], [x - 10, top + 21], [x - 4, top + 13]], '#301c11', 1, glass);
        c.fillStyle = k % 4 ? '#eacc8c' : '#a8472d';
        c.fillRect(x - 9, y - 19, 18, 13); c.fillRect(x - 5, top, 10, 5);
        c.fillStyle = '#fff4d38c'; c.fillRect(x - 7, top + 20, 2, y - top - 23);
        oval(c, x, y - 13, 4, 4, glass);
      } else if (j === 1) {
        const top = y - 35 - 17 * (k % 3 === 1 ? 1 : 0);
        const enamel = k % 3 ? '#873520' : '#304d39';
        c.fillStyle = enamel; c.fillRect(x - 12, top, 24, y - top);
        c.fillStyle = '#f6c16a'; c.fillRect(x - 13, top, 26, 4);
        oval(c, x, y - 16, 9, 10, '#f4da98');
        oval(c, x, y - 16, 4, 6, '#503022', .51);
      } else {
        const count = 1 + Math.floor(rand() * 3);
        for (let i = 0; i < count; i++) {
          const a = x + 9 * rand() - 4, b = y - 10 - i * 13, tilt = .61 * rand() - .42;
          oval(c, a, b, 16, 10, '#a24f18', tilt);
          oval(c, a, b - 4, 14, 7, j === 2 ? '#b87432' : '#edaf54', tilt);
          line(c, [[a - 3, b - 10], [a + 1, b - 3]], '#ffe9ae', 3);
        }
      }
    }
    wash(c, 0, y, 256, 13, ['#f4c583', '#9c6335', '#281910']);
  }
  for (const x of [59, 197]) {
    const glow = c.createRadialGradient(x, 68, 8, x, 69, 85);
    glow.addColorStop(0, '#ffdd92'); glow.addColorStop(1, '#f2983400');
    c.fillStyle = glow; c.fillRect(0, 0, 256, 171);
    line(c, [[x, 0], [x, 48]], '#241c18', 3);
    oval(c, x, 57, 17, 9, '#392922'); oval(c, x, 61, 15, 5, '#fff4bf');
  }
  for (const x of [27, 114, 201]) {
    c.fillStyle = '#a5c1d629'; c.fillRect(x, 32, 43, 88);
    c.fillStyle = '#1a1b22a1'; c.fillRect(x + 4, 39, 35, 74);
    c.fillStyle = '#e5eeff40'; c.fillRect(x - 4, 120, 53, 4);
  }
  line(c, [[0, 212], [256, 82], [256, 210], [0, 268]], '#b3def91d', 1, '#c1e3ff1b');
  c.strokeStyle = '#291c15'; c.lineWidth = 20; c.strokeRect(0, 0, 256, h);
  c.strokeStyle = '#c08d4c'; c.lineWidth = 3; c.strokeRect(9, 9, 238, h - 18);
}

// One sheet for every shop, including the cut-out branches and table settings.
export function cafePrint(high: boolean) {
  const canvas = document.createElement('canvas'), scale = high ? 1 : .5;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const c = brush(canvas), rand = seed(1953);
  c.scale(scale, scale);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineCap = c.lineJoin = 'round';
  function tile([x, y, w, h]: Rect, draw: () => void) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    draw();
    c.restore();
  }
  for (const shop of [caffe, gelati, forno, aperitivi]) {
    tile(shop.menu, () => {
      board(c, shop);
      for (let i = 0; i < 96; i++)
        oval(c, rand() * 320, rand() * 448, 8 + rand() * 55, 1 + rand() * 8, '#efefda09', rand() * .5 - .25);
      wash(c, 0, 0, 320, 448, ['#100e08a4', '#151a1100', '#fff6d30b', '#1a120e67']);
    });
    tile(shop.sign, () => {
      c.fillStyle = shop.stripe;
      c.fillRect(0, 0, 320, 64);
      wash(c, 0, 0, 320, 64, ['#48261760', '#efc6912d', '#61342568']);
      c.fillStyle = '#ffe7b3';
      for (const y of [6, 56]) c.fillRect(4, y, 312, 2);
      c.font = 'bold 41px Georgia, serif';
      c.fillText(shop.name, 160, 34, 260);
      for (const x of [19, 301]) oval(c, x, 32, 5, 5, '#ffda8a');
    });
    tile(shop.canvas, () => {
      c.fillStyle = '#ffedc9';
      c.fillRect(0, 0, 320, 128);
      c.fillStyle = shop.stripe;
      for (let x = -35; x < 320; x += 160) {
        c.fillRect(x, 0, 70, 128);
        c.fillRect(x + 76, 0, 4, 128);
        c.fillRect(x + 150, 0, 4, 128);
      }
      canvasWork(c, rand);
    });
    tile(shop.wicker, () => {
      c.fillStyle = '#57321d';
      c.fillRect(0, 0, 320, 128);
      for (let row = 0; row < 16; row++) for (let col = 0; col < 40; col++) {
        const x = col * 8, y = row * 8, along = (row + col) % 2;
        const diamond = Math.abs(col % 8 - 4) + Math.abs(row % 8 - 4);
        c.fillStyle = diamond >= 3 && diamond < 5 ? shop.stripe : along ? '#efbf79' : '#f9e5ba';
        c.fillRect(x, y, along ? 7 : 8, along ? 8 : 7);
        c.fillStyle = '#fff8e255';
        c.fillRect(x, y, along ? 2 : 7, along ? 7 : 2);
        c.fillStyle = '#36190644';
        c.fillRect(x + (along ? 5 : 0), y + (along ? 0 : 5), along ? 2 : 7, along ? 7 : 2);
      }
      wash(c, 0, 0, 320, 128, ['#371a09a2', '#e2b47814', '#fff9d229', '#43250a92']);
    });
  }
  tile(motifs.lemon, () => sprig(c, false, rand));
  tile(motifs.oleander, () => sprig(c, true, rand));
  tile(motifs.marble, () => {
    wash(c, 0, 0, 256, 256, ['#dbd1bd', '#f6eddd', '#eee3d2', '#fffbec', '#dcceb9']);
    for (let k = 0; k < 56; k++) {
      let x = 365 * rand() - 95;
      const v = Array.from({ length: 49 }, (_, j): [number, number] =>
        [x += 1.5 + rand() * 10 - 5, j * 5.5]);
      line(c, v, '#8b756211', 2 + rand() * 9);
      line(c, v, k % 3 ? '#a9907c38' : '#fffdf7bb', .4 + rand());
    }
    for (const [x, y, a] of [[66, 177, .3], [166, 83, 1.9]]) {
      c.beginPath();
      c.arc(x, y, 17, a, a + 4.3);
      c.strokeStyle = '#9d593748'; c.lineWidth = 1.7; c.stroke();
      for (let i = 0; i < 7; i++) oval(c, x + 38 * rand(), y - 19 * rand(), rand() * 1.8, 1, '#864c2880');
    }
  });
  tile(motifs.espresso, () => {
    oval(c, 64, 64, 64, 64, '#bb773e');
    oval(c, 67, 62, 57, 59, '#361907');
    for (let i = 0; i < 84; i++) {
      const a = rand() * Math.PI * 2, r = 54 + rand() * 7;
      oval(c, 64 + r * Math.sin(a), 64 + r * Math.cos(a), 1 + rand() * 3, 2, '#edc69085');
    }
  });
  tile(motifs.crema, () => {
    for (const [i, color] of ['#ebbe84', '#ad5724', '#c57a3b'].entries())
      oval(c, 64, 64, 64 - i * 5, 64 - i * 5, color);
    for (let i = 0; i < 6; i++) for (const side of [-1, 1])
      oval(c, 64 + side * (16 - i), 43 + 8 * i, 23 - i * 2, 6, '#fff2d7', -.47 * side);
    line(c, [[64, 37], [64, 98]], '#fff2d7', 5);
  });
  tile(motifs.citrus, () => {
    oval(c, 64, 64, 62, 62, '#ee7320');
    oval(c, 64, 64, 55, 55, '#ffcd4d');
    for (let j = 0; j < 10; j++) {
      const a = j * Math.PI / 5;
      line(c, [[64, 64], [64 + 53 * Math.cos(a), 64 + 53 * Math.sin(a)]], '#fff5bd', 3);
    }
  });
  tile(motifs.checks, () => {
    c.fillStyle = '#fff4dc';
    c.fillRect(0, 0, 384, 128);
    c.fillStyle = '#b92d2a99';
    for (let i = 0; i < 384; i += 32) {
      c.fillRect(i, 0, 16, 128);
      c.fillRect(0, i, 384, 16);
    }
    wash(c, 0, 0, 384, 128, ['#64341760', '#e9d6a32b', '#fff6df07', '#6f42233d']);
  });
  tile(motifs.clay, () => pottery(c, rand));
  tile(motifs.cane, () => {
    wash(c, 0, 0, 128, 256, ['#775238', '#f8ead1', '#ffecd5', '#eec295', '#a27d58']);
    for (let i = 0; i < 80; i++) {
      const x = rand() * 128;
      line(c, [[x, 0], [x + 4 * rand(), 140], [x, 256]], i % 2 ? '#582e141f' : '#fffeda40', rand() * 3);
    }
    for (const y of [10, 219]) for (let j = 0; j < 4; j++) {
      c.fillStyle = j === 1 ? '#f6d582' : '#512917';
      c.fillRect(0, y + 5 * j, 128, 4);
    }
  });
  tile(motifs.metal, () => {
    wash(c, 0, 0, 256, 256, ['#fffbe9', '#c5b79d', '#e4ded0', '#eae6dd', '#aba091', '#91836d']);
    for (let i = 0; i < 240; i++)
      oval(c, rand() * 256, rand() * 256, 1 + rand() * 6, 1 + rand() * 13, i % 2 ? '#66513818' : '#fff5db24');
  });
  tile(motifs.label, () => {
    c.fillStyle = '#f4ead0'; c.fillRect(0, 0, 288, 96);
    for (const y of [7, 86]) line(c, [[0, y], [288, y]], '#a06c45', 4);
    for (const x of [72, 216]) {
      line(c, [[x - 28, 38], [x - 13, 22], [x - 8, 29], [x, 16], [x + 22, 38]], '#478578', 3);
      c.fillStyle = '#205764'; c.font = 'bold 24px Georgia, serif';
      c.fillText('ACQUA', x, 55);
      c.font = 'bold 11px Georgia, serif'; c.fillText('MINERALE', x, 74);
    }
  });
  tile(motifs.linen, () => {
    wash(c, 0, 0, 160, 160, ['#e5d7b7', '#fff7e1', '#d5bfa0', '#fffef3', '#eee2ce']);
    for (const x of [11, 16, 144, 149]) line(c, [[x, 0], [x, 160]], '#984d38', 3);
    line(c, [[0, 144], [160, 61]], '#fffbe4bb', 3);
  });
  tile(motifs.sugar, () => {
    wash(c, 0, 0, 128, 64, ['#a28d6b', '#fff5dc', '#fff4dd', '#d5b995']);
    c.fillStyle = '#974733'; c.font = 'italic bold 22px Georgia, serif';
    c.fillText('Zucchero', 64, 31, 89);
    for (const x of [8, 119]) line(c, [[x, 0], [x, 64]], '#b8956f', 3);
  });
  tile(motifs.wafer, () => {
    c.fillStyle = '#de9b4a'; c.fillRect(0, 0, 128, 96);
    for (const side of [-1, 1]) for (let j = -96; j < 224; j += 15) {
      line(c, [[j, 0], [j + side * 96, 96]], '#93551c', 4);
      line(c, [[j + 2, 0], [j + side * 96 + 2, 96]], '#ffdd7a', 2);
    }
  });
  tile(motifs.receipt, () => {
    c.fillStyle = '#f7efdd'; c.fillRect(0, 0, 96, 192);
    c.font = 'bold 16px monospace'; c.fillStyle = '#46423c'; c.fillText('ROMA', 48, 19);
    for (let j = 0; j < 9; j++) {
      c.fillRect(10, 44 + j * 11, 15 + rand() * 32, 3);
      c.fillRect(73, 44 + j * 11, 13, 3);
    }
    c.font = 'bold 11px monospace'; c.fillText('TOTALE', 30, 159);
    for (let i = 9; i < 87; i += 3) c.fillRect(i, 170, rand() * 2 + 1, 13);
  });
  for (const part of [motifs.bottles, motifs.pastries, motifs.door]) tile(part, () => display(c, part, rand));
  grain(c, width, height);
  tile(motifs.white, () => { c.fillStyle = 'white'; c.fillRect(0, 0, 96, 64); });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 2;
  return map;
}
