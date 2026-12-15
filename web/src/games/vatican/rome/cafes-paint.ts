import * as THREE from 'three';
import { brush } from '../art';
import { line, oval, seed, type Brush, type Rect } from '../museums-paint';

export const width = 1280, height = 1024;

function shop(column: number, name: string, stripe: string, cane: number, prices: [string, string][]) {
  const x = column * 320;
  const rect = (y: number, h: number): Rect => [x, y, 320, h];
  return { name, stripe, cane, prices, menu: rect(0, 448), sign: rect(448, 64),
    canvas: rect(512, 128), wicker: rect(640, 128) };
}

export const caffe = shop(0, 'CAFFÈ', '#a3322c', 0x763b21, [
  ['Espresso', '2,00'], ['Cappuccino', '3,50'], ['Maritozzo', '4,00'], ['Caffè freddo', '3,00'],
]);
export const gelati = shop(1, 'GELATI', '#247361', 0xac632e, [
  ['Due gusti', '3,50'], ['Tre gusti', '4,50'], ['Affogato', '5,00'], ['Granita', '4,00'],
]);
export const forno = shop(2, 'PANE E DOLCI', '#ba6129', 0x6f422e, [
  ['Cornetto', '2,00'], ['Crostata', '4,00'], ['Cappuccino', '3,50'], ['Spremuta', '5,00'],
]);
export const aperitivi = shop(3, 'APERITIVI', '#285470', 0x945126, [
  ['Spritz', '7,00'], ['Vino al calice', '5,00'], ['Bruschetta', '4,50'], ['Olive', '3,00'],
]);
export type Shop = typeof caffe;

export const motifs = {
  lemon: [0, 768, 320, 256], oleander: [320, 768, 320, 256],
  marble: [640, 768, 256, 256], shade: [896, 768, 128, 128],
  crema: [1024, 768, 128, 128], citrus: [1152, 768, 128, 128], checks: [896, 896, 384, 128],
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

// One sheet for every shop, including the cut-out branches and contact shadows.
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
    tile(shop.menu, () => board(c, shop));
    tile(shop.sign, () => {
      c.fillStyle = shop.stripe;
      c.fillRect(0, 0, 320, 64);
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
      c.fillStyle = '#3e1f1235';
      c.fillRect(0, 0, 320, 8);
      c.fillStyle = '#ffefce';
      c.fillRect(0, 118, 320, 4);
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
      }
    });
  }
  tile(motifs.lemon, () => sprig(c, false, rand));
  tile(motifs.oleander, () => sprig(c, true, rand));
  tile(motifs.marble, () => {
    c.fillStyle = '#f3e8d6';
    c.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 75; k++) {
      const x = 425 * rand() - 125;
      const v = Array.from({ length: 28 }, (_, j): [number, number] =>
        [x + j * 4 + Math.sin(.4 * j + x) * 8 + rand() * 4, j * 10]);
      line(c, v, '#77625218', rand() * 2);
    }
  });
  tile(motifs.shade, () => {
    const shadow = c.createRadialGradient(64, 64, 1, 64, 64, 62);
    shadow.addColorStop(0, '#1a100975');
    shadow.addColorStop(.46, '#1a100945');
    shadow.addColorStop(1, '#1a100900');
    c.fillStyle = shadow;
    c.fillRect(0, 0, 128, 128);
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
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 2;
  return map;
}
