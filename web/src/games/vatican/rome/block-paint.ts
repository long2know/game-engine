import { line, oval, seed, wash, type Brush } from '../museums-paint';
import type { CommonSurfaces } from '../surfaces';
import { openingFor, photographs } from './block-relief';

// Opaque material: use the otherwise spare atlas alpha for the surface
// finish, not transparency. Leave the mullions, shutters and ironwork solid.
export function beginMask(g: Brush, amount: number) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = `rgba(0,0,0,${amount})`;
}

// Casements in the original photographs, before the atlas resampling.
export function photoFront(g: Brush, slot: number, art: CommonSurfaces, houses: HTMLImageElement) {
  const { x, y, w, h, panes: row } = photographs[slot];
  g.drawImage(slot < 3 ? art.street.image : houses, x, y, w, h, 0, 0, 1024, 1024);
  beginMask(g, .56);
  g.scale(1024 / w, 1024 / h);
  g.translate(-x, -y);
  const panes = (centres: number[], top: number, width: number, height: number) => {
    for (const cx of centres) for (const side of [-1, 1])
      g.fillRect(cx + (side < 0 ? -width / 2 : 2), top, width / 2 - 2, height);
  };
  if (slot === 0) {
    panes(row, 70, 52, 73);
    panes([71, 199], 284, 34, 13);
    panes(row, 431, 36, 70);
  } else if (slot === 1) {
    panes(row, 58, 69, 34);
    panes([633], 192, 69, 42);
    panes(row, 311, 69, 67);
  } else if (slot === 2) {
    panes([1186, 1285, 1358, 1428], 73, 27, 68);
    panes(row, 233, 26, 16);
    panes(row, 376, 25, 26);
  } else {
    panes(slot === 3 ? [131, 393, 627, 756, 913] : [1033, 1150], 94, 41, 44);
    panes(slot === 3 ? [131, 390, 623, 756, 913] : [1033, 1150, 1234, 1493, 1636, 1767], 230, 40, 64);
    panes(row, 424, 39, 76);
  }
  g.restore();
}

function panes(g: Brush, pick: number, houses: HTMLImageElement) {
  // Curtains sampled between the photographed stiles; keep the painted
  // hardware, closed leaves and flower boxes in front of the glazing.
  const source = [107, 367, 603, 732, 890, 1011, 1128, 1353][pick];
  for (const side of [0, 1]) {
    if (side ? pick % 3 === 0 : pick === 5) continue;
    for (let j = 0; j < 3; j++) {
      const x = side ? 131 : 74, y = 81 + 70 * j, h = j === 2 && pick >= 6 ? 34 : 64;
      g.globalAlpha = .64;
      g.drawImage(houses, source + 23 * side, 228 + j * 23, 20, 22, x, y, 49, h);
      g.globalAlpha = 1;
      wash(g, x, y, 49, h, ['#1e1814a6', '#31252137', '#28202038']);
      beginMask(g, .66);
      g.fillRect(x, y, 49, h);
      g.restore();
    }
  }
}

export function shutterFront(g: Brush, windows: HTMLCanvasElement, houses: HTMLImageElement, art: CommonSurfaces,
  random: () => number) {
  for (let j = 0; j < 4; j++) {
    const h = 256 * j;
    wash(g, 0, h, 1024, 37, ['#492e2175', '#5d332124', '#9e805500']);
    g.fillStyle = '#ffdfb988'; g.fillRect(0, h + 4, 1024, 5);
    for (let k = 0; k < 4; k++) {
      const pick = Math.floor(random() * 8);
      g.save();
      g.translate(k * 256 + 40, h);
      g.scale(176 / 256, 256 / 384);
      wash(g, 32, 306, 192, 61, ['#3519097d', '#67361e19', '#6d452400']);
      g.drawImage(windows, pick % 4 * 256, Math.floor(pick / 4) * 384, 256, 384, 0, 0, 256, 384);
      wash(g, 68, 80, 120, 208, ['#090c15a3', '#4b52511a', '#7675671a']);
      panes(g, pick, houses);
      g.restore();
    }
  }
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = .085;
  g.drawImage(art.plaster.image, 0, 0, 1024, 1024);
  g.restore();
}

// Paint through the rails, so the contents can slide behind the fixed
// joinery with the eye ray without bringing a second frame along with them.
export function display(g: Brush, shop: number) {
  const random = seed(841 + 603 * shop);
  g.save();
  g.beginPath();
  g.rect(23, 89, 466, 396);
  g.clip();
  const finish = ['#66452c', '#73523b', '#859a91', '#815227', '#515762', '#6a6637'][shop];
  wash(g, 23, 89, 466, 396, ['#161418', finish, '#473225', '#181513']);
  for (let x = 24; x < 489; x += 17) {
    g.fillStyle = '#190f0c47'; g.fillRect(x, 93, 3, 388);
  }
  g.fillStyle = '#191716'; g.fillRect(191, 181, 127, 305);
  wash(g, 201, 205, 107, 205, ['#45372c', '#191919', '#2b231d']);
  for (const x of [21, 331]) {
    const counter = shop === 2 || shop === 3, menu = x === 21 && (counter || shop === 0);
    if (menu) {
      wash(g, x + 25, 185, 109, 108, ['#b98758', '#71442a']);
      g.fillStyle = '#202725'; g.fillRect(x + 30, 190, 99, 98);
      g.fillStyle = '#f8dbb2'; g.textAlign = 'center'; g.font = 'italic 21px Georgia, serif';
      g.fillText(['Espresso', '', 'Gelato', 'Pane'][shop], x + 79, 218);
      for (let y = 233; y < 280; y += 13) {
        g.fillRect(x + 43, y, 32 + 18 * random(), 1.5);
        g.fillRect(x + 103, y, 12, 1.5);
      }
    }
    const shelves = counter ? [364, 417] : shop === 1 ? [209, 253, 298, 342, 385, 430] : [215, 269, 323, 376, 427];
    for (const y of shelves) {
      if (y < 340 && menu) continue;
      wash(g, x, y - 42, 160, 42, ['#1a100c99', '#d2925133']);
      for (let u = x + 9; u < x + 151;) {
        const w = 5 + 10 * random(), h = 19 + 22 * random();
        const tint = ['#963b26', '#bf8144', '#72817b', '#bda67b', '#654136', '#d6bb86'][Math.floor(random() * 6)];
        if (counter) {
          const top = y - 4 - 12 * random();
          oval(g, u, top, 10, 6, '#643716', -.3);
          oval(g, u, top - 2, 9, 5, shop === 3 ? '#c88a45' : tint, -.3);
          oval(g, u - 2, top - 4, 4, 1.1, '#ffe5acad', -.3);
        } else if (shop === 0 || shop === 5) {
          const glass = random() < .55 ? '#22332b' : '#4d2a1b';
          g.fillStyle = glass;
          g.fillRect(u + 3, y - h, 4, h);
          g.fillRect(u, y - h * .69, 10, h * .69);
          g.fillStyle = tint; g.fillRect(u, y - 15, 10, 11);
          g.fillStyle = '#fff3cfaa'; g.fillRect(u + 1, y - h * .64, 1.5, 9);
          g.fillRect(u + 2, y - 13, 6, 2);
        } else {
          g.fillStyle = tint; g.fillRect(u, y - h, w, h);
          g.fillStyle = '#160d0b6b'; g.fillRect(u, y - h, w * .35, h);
          g.fillStyle = '#ffe7b1bf'; g.fillRect(u + 1, y - h + 5, w - 2, 2);
        }
        u += shop === 1 || shop === 4 ? w + 1 : 11 + random() * 8;
      }
      wash(g, x, y, 160, 7, ['#f5c983', '#835030', '#1d130e']);
    }
    if (counter) {
      wash(g, x, 309, 161, 119, ['#e7ffff4a', '#31495639', '#fffecc23']);
      wash(g, x, 306, 161, 7, ['#f9eabf', '#81604a', '#eef1f3']);
    }
    wash(g, x, 433, 164, 52, ['#402719', '#1c1614']);
  }
  for (const x of [74, 144, 246, 376, 452]) {
    const y = 113 + random() * 66;
    const glow = g.createRadialGradient(x, y, 1, x, y, 79);
    glow.addColorStop(0, '#ffd58c'); glow.addColorStop(1, '#e19a4100');
    g.fillStyle = glow; g.fillRect(x - 84, y - 80, 168, 160);
    g.fillStyle = '#2a1f18'; g.fillRect(x - 1, 88, 2, y - 88);
    oval(g, x, y, 9, 5, '#392b22');
    oval(g, x, y + 3, 9, 2.5, '#fff4cc');
  }
  wash(g, 23, 89, 466, 396, ['#120f0cab', '#271f151c', '#1b161438', '#141316ca']);
  beginMask(g, .66);
  g.fillRect(23, 89, 466, 396);
  g.restore();
  g.restore();
}

export function entryFinishes(g: Brush, slot: number, houses: HTMLImageElement) {
  if (slot === 23) {
    g.translate(103, 14);
    g.scale(306 / 256, 346 / 384);
    panes(g, 0, houses);
    return;
  }
  const o = openingFor(slot);
  if (!o) return;
  const { left, right, spring, top, bottom } = o;
  if (slot === 20 || slot === 21) {
    g.beginPath();
    g.rect(178, 65, 157, 221);
    g.clip();
    g.drawImage(houses, slot === 20 ? 108 : 369, 222, 47, 109, 178, 65, 157, 221);
    g.fillStyle = slot === 20 ? '#160f0c9e' : '#171517ba';
    g.fillRect(178, 65, 157, 221);
    beginMask(g, .61);
    g.fillRect(178, 65, 157, 221);
    g.restore();
    for (const side of [-1, 1]) for (let x = 50; x < 465; x += 16) {
      line(g, [[x, 65], [x + side * 118, 286]], '#211d1a', 3);
      line(g, [[x, 65], [x + side * 118, 286]], side > 0 ? '#635e52' : '#554b42', 1.3);
    }
    return;
  }
  beginMask(g, slot === 18 ? .45 : .31);
  if (spring) {
    g.beginPath();
    g.ellipse((left + right) / 2, spring, (right - left) / 2, spring - top, 0, Math.PI, 2 * Math.PI);
    g.lineTo(right, bottom); g.lineTo(left, bottom);
    g.fill();
  } else g.fillRect(left, top, right - left, bottom - top);
  g.restore();
  if (slot === 14) {
    beginMask(g, .49);
    for (let j = 0; j < 11; j++) g.fillRect(44 + j * 38, 20, 31, 72);
    g.restore();
  }
}
