import { line, oval, seed, wash, type Brush, type Rect } from '../../museums-paint';
import type { CommonSurfaces } from '../../surfaces';
import { grain, paint } from './station-paint';

export const size = [2048, 1024] as const;
export const print = {
  ochre: [0, 0, 768, 576], rose: [768, 0, 768, 576],
  portoni: [0, 576, 768, 128], shops: [768, 576, 768, 128],
  house: [1536, 0, 512, 256], stable: [1536, 256, 512, 128], coppi: [1536, 384, 512, 192],
  rail: [1536, 576, 256, 128], gable: [1792, 576, 256, 128],
  shed: [0, 704, 640, 256], glass: [640, 704, 768, 256], cargo: [1408, 704, 640, 256],
  fair: [0, 960, 384, 64], fco: [384, 960, 384, 64], vents: [768, 960, 256, 64],
  zinc: [1024, 960, 512, 64], service: [1536, 960, 256, 64], hall: [1792, 960, 256, 64],
} satisfies Record<string, Rect>;

function fill(c: Brush, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function lime(c: Brush, art: CommonSurfaces, w: number, h: number, color: string, random: () => number) {
  fill(c, color, 0, 0, w, h);
  c.save();
  c.globalAlpha = .14;
  c.drawImage(art.plaster.image, 0, 0, w, h);
  c.restore();
  for (let i = 0; i < w / 3; i++) {
    const x = random() * w, y = random() * h;
    oval(c, x, y, .7 + random() * 8, 3 + random() * 29, i % 3 ? '#693c2511' : '#fff9e52b', .03);
    fill(c, '#49261920', x, y, 1 + random() ** 3 * 6, 4 + random() * 57);
  }
  wash(c, 0, 0, w, h * .18, ['#351f168c', '#351f161f', '#351f1600']);
  wash(c, 0, h * .82, w, h * .18, ['#5d342200', '#5d342244']);
}

function casement(c: Brush, x: number, y: number, green: boolean, random: () => number) {
  c.save();
  c.translate(x, y);
  const open = random(), wood = green ? '#3c574a' : '#614337';
  wash(c, -19, 30, 48, 15, ['#3d1f15a6', '#452c1d00']);
  fill(c, '#45281677', -17, -26, 43, 60);
  fill(c, '#f2dcb7', -20, -28, 40, 58);
  fill(c, '#35261e', -17, -26, 34, 55);
  for (const side of [-1, 1]) {
    const u = side < 0 ? -14 : 1;
    wash(c, u, -23, 13, 50, ['#131b22', random() > .8 ? '#b39570' : '#607177', '#27272a']);
    if (random() < .42) fill(c, '#ffeed585', u + (side < 0 ? 0 : 7), -21, 6, 47);
    for (const v of [-6, 11]) fill(c, '#dbc39c', u, v, 13, 1.5);
    const s = (open > (side < 0 ? .18 : .33) ? 26 : 8) * side - 8;
    fill(c, '#2c1d186b', s + 4, -22, 17, 53);
    fill(c, wood, s, -25, 16, 53);
    for (let v = -22; v < 27; v += 4) {
      fill(c, '#1517129c', s + 2, v, 12, 2);
      fill(c, '#faf4d735', s + 2, v + 2, 12, 1);
    }
    fill(c, '#e8d7ba61', s, -25, 1.4, 53);
  }
  fill(c, '#f5e0be', -23, 28, 46, 4);
  fill(c, '#5c351d70', -21, -30, 48, 5);
  fill(c, '#f6e4c6', -23, -32, 46, 4);
  if (random() < .18) {
    fill(c, '#8f492e', -13, 21, 26, 8);
    for (let i = 0; i < 26; i++)
      oval(c, random() * 32 - 16, 14 + random() * 10, 2, 3, i % 5 ? '#344e25' : '#df4b36');
  }
  c.restore();
}

function gate(c: Brush, x: number, shop: boolean, random: () => number) {
  const wood = shop ? '#20363c' : '#583729';
  if (!shop) {
    oval(c, x, 55, 35, 35, '#ead4ad');
    oval(c, x, 55, 29, 29, '#251e1b');
    for (let i = -3; i <= 3; i++) line(c, [[x, 56], [x + 28 * Math.sin(i * .46), 56 - 28 * Math.cos(i * .46)]],
      '#ac9374', 1.8);
  }
  fill(c, '#e9d6b3', x - 35, 55, 70, 73);
  fill(c, '#251d19', x - 30, 55, 60, 73);
  for (const dx of [-26, 1]) {
    fill(c, wood, x + dx, 59, 25, 65);
    for (const v of [63, 94]) wash(c, x + dx + 3, v, 19, 25, shop ?
      ['#243544', '#617377', '#262529'] : ['#392217', '#794d34', '#663622']);
    oval(c, x + (dx < 0 ? -5 : 5), 90, 1.9, 1.9, '#ddb763');
  }
  if (!shop) return;
  fill(c, '#47301db0', x - 36, 45, 78, 23);
  const canvas = random() < .5 ? '#9f4730' : '#466359';
  for (let i = 0; i < 11; i++) fill(c, i % 2 ? '#f0dac0' : canvas, x - 38 + 7 * i, 39, 7, 20);
  fill(c, '#28181057', x - 38, 53, 77, 7);
}

function houses(c: Brush, art: CommonSurfaces, random: () => number) {
  for (const rose of [false, true]) {
    c.save();
    c.translate(rose ? 768 : 0, 0);
    lime(c, art, 768, 576, rose ? '#e4a681' : '#f0c486', random);
    for (let row = 0; row < 6; row++) {
      const y = row * 96;
      wash(c, 0, y, 768, 12, ['#46251e83', '#69371800']);
      fill(c, '#ffeed0a9', 0, y, 768, rose ? 2 : 4);
      for (let i = 0; i < 8; i++) casement(c, i * 96 + 48, y + 51, !rose, random);
    }
    c.restore();
  }
  for (const shop of [false, true]) {
    c.save();
    c.translate(shop ? 768 : 0, 576);
    lime(c, art, 768, 128, '#d5ba99', random);
    for (let y = 0; y < 128; y += 16) {
      fill(c, '#593e3373', 0, y, 768, 2);
      fill(c, '#fff5d6bc', 0, y + 2, 768, 1);
      for (let x = y % 32 ? 0 : 27; x < 768; x += 54) fill(c, '#60453277', x, y, 1.5, 16);
    }
    for (let i = 0; i < 8; i++) {
      const x = i * 96 + 48;
      if (i % 4 === 1 || shop && i % 3) gate(c, x, shop && i % 4 !== 1, random);
      else casement(c, x, 62, !shop, random);
    }
    c.restore();
  }
  c.save();
  c.translate(1536, 0);
  lime(c, art, 512, 384, '#ebc58e', random);
  for (let i = 0; i < 4; i++) {
    const x = i * 128 + 64;
    casement(c, x, 76, i !== 3, random);
    if (i === 1) {
      c.save(); c.translate(0, 128); gate(c, x, false, random); c.restore();
    } else casement(c, x, 190, i !== 3, random);
    fill(c, '#573624', x - 53, 283, 106, 101);
    fill(c, '#2f231e', x - 48, 290, 96, 94);
    for (let j = 0; j < 10; j++)
      fill(c, i % 2 ? '#546454' : '#79503a', x - 45 + j * 9, 293, 8, 91);
    for (const h of [298, 368]) fill(c, '#403526', x - 47, h, 94, 8);
    line(c, [[x - 44, 302], [x + 44, 372]], '#473c2e', 7);
  }
  c.translate(256, 576);
  lime(c, art, 256, 128, '#ebc58e', random);
  oval(c, 128, 68, 13, 19, '#f5debb');
  oval(c, 128, 68, 10, 15, '#3d2a1a');
  c.restore();
}

function warehouse(c: Brush, airport: boolean) {
  wash(c, 0, 0, 640, 256, ['#696866', '#e1ddd1', '#adafa9', '#c7c6be', '#746b60']);
  for (let x = 0; x < 640; x += 8) {
    fill(c, '#29384442', x, 0, 3, 226);
    fill(c, '#fffff860', x + 3, 0, 1.7, 226);
  }
  fill(c, airport ? '#285473' : '#745040', 0, 23, 640, 15);
  fill(c, '#36444d', 0, 42, 640, airport ? 49 : 33);
  for (let x = 0; x < 640; x += 32)
    wash(c, x + 3, 45, 27, airport ? 42 : 26, ['#182a39', '#83a6ac', '#36474c']);
  for (let i = 0; i < 4; i++) {
    const x = i * 160 + 80;
    fill(c, '#4a4b49', x - 58, 118, 116, 138);
    fill(c, '#222526', x - 54, 125, 108, 131);
    const h = !airport && i === 2 ? 33 : 98;
    wash(c, x - 47, 131, 94, h, ['#565751', '#a1a4a0', '#8e8a82']);
    for (let dy = 0; dy < h; dy += 7) fill(c, '#363838ad', x - 47, 131 + dy, 94, 1.5);
    for (const side of [-1, 1]) {
      fill(c, '#e8ac2c', x + side * 53 - 3, 215, 6, 41);
      fill(c, '#151618', x + side * 53 - 3, 222, 6, 7);
      fill(c, '#1a2027', x + side * 32 - 12, 161, 24, 13);
    }
    fill(c, airport ? '#184370' : '#a74e2c', x - 17, 96, 34, 21);
    c.font = 'bold 16px Arial'; c.fillStyle = '#fff';
    c.fillText(`0${i + 1}`, x, 107);
  }
}

function glazing(c: Brush, art: CommonSurfaces, random: () => number) {
  wash(c, 0, 0, 768, 256, ['#273f50', '#52879b', '#b6d0d0', '#455f6b', '#1a282e']);
  c.globalAlpha = .42;
  c.drawImage(art.clouds.image, 0, 0, 768, 155);
  c.globalAlpha = 1;
  for (let x = 0; x < 768; x += 96) {
    line(c, [[x, 30], [x + 96, 173], [x, 173], [x + 96, 30]], '#d8e2dc6b', 4);
    if (x % 192) {
      fill(c, '#1023319a', x, 180, 96, 76);
      for (const dx of [0, 48, 93]) fill(c, '#cededb', x + dx, 180, 3, 76);
    }
  }
  for (let x = 0; x < 768; x += 32) for (let y = 0; y < 256; y += 44) {
    fill(c, `rgba(14,49,67,${random() * .32})`, x, y, 32, 44);
    fill(c, '#1d323d', x, y, 3, 44); fill(c, '#dbe9e8', x + 3, y, 1, 44);
    fill(c, '#1c3444', x, y, 32, 3); fill(c, '#acc8cd', x, y + 3, 32, 1);
  }
  fill(c, '#f0cc6d', 0, 216, 768, 2);
  wash(c, 0, 0, 768, 48, ['#142333d1', '#14233300']);
  wash(c, 0, 160, 768, 39, ['#111f2e9c', '#14233300']);
}

export function buildingPrint(art: CommonSurfaces, high: boolean) {
  return paint('Leonardo / dalla città al litorale', high, ...size, c => {
    const random = seed(932);
    houses(c, art, random);
    for (const airport of [false, true]) {
      c.save(); c.translate(airport ? 1408 : 0, 704); warehouse(c, airport); c.restore();
    }
    c.save(); c.translate(640, 704); glazing(c, art, random); c.restore();
    for (let y = 384; y < 576; y += 16) {
      for (let x = 1536; x < 2048; x += 8) {
        const tone = ['#a14b30', '#b05838', '#ce7249', '#bf6340'][Math.floor(random() * 4)];
        fill(c, tone, x, y, 8, 16);
        fill(c, '#fed29362', x + 1, y, 2, 16); fill(c, '#42181175', x + 5, y, 3, 16);
      }
      wash(c, 1536, y, 512, 16, ['#2d131393', '#27120a00', '#ffad7546']);
    }
    for (const [area, text, color] of [[print.fair, 'FIERA  DI  ROMA', '#a64028'], [print.fco, 'FCO   |   CARGO', '#154268'],
      [print.hall, 'INGRESSO', '#175767'], [print.service, 'OFFICINE', '#244862']] as const) {
      const [x, y, w, h] = area;
      fill(c, color, x, y, w, h);
      c.fillStyle = '#fffbe8'; c.font = 'bold 41px Arial, sans-serif';
      c.fillText(text, x + w / 2, y + 34, w - 32);
    }
    fill(c, '#475253', ...print.vents);
    for (let y = 962; y < 1024; y += 6) fill(c, '#9ba8a9', 768, y, 256, 3);
    for (let x = 768; x < 1024; x += 64) fill(c, '#b8bfbf', x, 960, 5, 64);
    fill(c, '#d8d8cc', ...print.zinc);
    for (let x = 1024; x < 1536; x += 8) fill(c, '#8b9092', x, 960, 2, 64);
    grain(c, ...size, 28);
    c.clearRect(...print.rail);
    for (let x = 1536; x < 1792; x += 16) fill(c, '#272722', x, 576, 4, 128);
    for (const y of [576, 597, 678, 695]) fill(c, '#332f2b', 1536, y, 256, 9);
  });
}
