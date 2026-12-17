import * as THREE from 'three';
import { line, oval, seed, wash, type Brush, type Rect } from './museums-paint';
import { plaque } from './piazza-stone';

// The square owns these bays before Rome streams in. One sheet, the same
// size as the Borgo transfer sheet, includes the interiors and the fittings.
export const room = (n: number): Rect => [n % 4 * 512, Math.floor(n / 4) * 512, 512, 512];
export const leaf = (n: number): Rect => [n * 256, 1024, 256, 512];
export const canvas = (n: number): Rect => [n * 512, 1536, 512, 256];
export const fascia = (n: number): Rect => [n % 4 * 512, 1792 + Math.floor(n / 4) * 72, 512, 72];
export const tricolore: Rect = [0, 2008, 320, 40];
export const civic = (n: number): Rect => [320 + n * 60, 2008, 60, 40];

const names = ['CAFFÈ PIO', 'LIBRERIA', 'GELATERIA', 'IL FORNO', 'STAMPE', 'ALIMENTARI',
  'OTTICA', 'CARTOLERIA', 'BAR  ·  CAFFÈ', 'LIBRI D’ARTE', 'GELATI', 'PASTICCERIA'];
const enamel = ['#26423c', '#654630', '#885042', '#e1caa2', '#414b57', '#563b38'];

function interior(g: Brush, kind: number, street: CanvasImageSource) {
  const rand = seed(241 + 533 * kind);
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    g.fillStyle = colour; g.fillRect(x, y, w, h);
  };
  wash(g, 0, 0, 512, 512, ['#191715', '#765234', '#604632', '#261e1a']);
  for (const x of [4, 289]) {
    rect(x, 87, 217, 324, '#2b211e');
    if (kind === 4) {
      for (const y of [101, 241]) {
        rect(x + 16, y, 185, 126, '#98744d');
        rect(x + 20, y + 4, 177, 118, '#decaab');
        g.drawImage(street, y === 101 ? 525 : 816, 564, 584, 347, x + 33, y + 16, 150, 93);
      }
      continue;
    }
    const books = kind === 1 || kind === 7;
    for (let y = 157; y < 396; y += books ? 49 : 67) {
      wash(g, x + 5, y - 46, 207, 46, ['#1d1412', '#97643c']);
      for (let u = x + 9; u < x + 192;) {
        const colour = ['#b78146', '#945241', '#556a54', '#c6ab7e', '#63504b'][Math.floor(5 * rand())];
        const w = 5 + 11 * rand(), h = 24 + 21 * rand();
        if (books) {
          rect(u, y - h, w, h, colour); rect(u, y - h, 2, h, '#312721a4');
          rect(u + 2, y - h + 6, w - 3, 2, '#ebd4a5');
          if (rand() < .43) rect(u + 2, y - 8, w - 3, 1, '#dab070');
          u += w + 1;
        } else if (kind === 0 || kind === 5) {
          const bottle = rand() < .5 ? '#282f21' : '#3e2117';
          rect(u + 4, y - h, 5, 15, bottle); rect(u, y - h + 13, 13, h - 13, bottle);
          rect(u, y - 15, 13, 12, colour); rect(u + 2, y - 12, 9, 2, '#efdbb7');
          rect(u + 2, y - h + 14, 2, h - 19, '#fffcd350');
          u += 15 + rand() * 5;
        } else if (kind === 6) {
          for (const d of [8, 27]) oval(g, u + d, y - 12, 8, 6, '#332821');
          rect(u + 15, y - 13, 5, 2, '#bd9d71');
          u += 44;
        } else {
          const v = y - 10 - rand() * 7;
          oval(g, u + 10, v, 14, 9, '#763b18', -.4);
          oval(g, u + 10, v - 4, 13, 7, kind === 3 ? '#cc8c45' : colour, -.4);
          oval(g, u + 8, v - 7, 6, 1.5, '#fae6c599', -.4);
          u += 17 + 13 * rand();
        }
      }
      wash(g, x + 2, y, 213, 9, ['#d5ad70', '#684733', '#160f0c']);
    }
  }
  rect(224, 128, 60, 301, '#1b1a1a');
  for (const x of [74, 242, 416]) {
    const y = 62 + rand() * 64;
    const glow = g.createRadialGradient(x, y, 4, x, y, 98);
    glow.addColorStop(0, '#ffd684'); glow.addColorStop(1, '#f7b25500');
    g.fillStyle = glow; g.fillRect(x - 99, y - 98, 198, 196);
    rect(x - 1, 0, 2, y, '#211914');
    oval(g, x, y, 18, 8, '#382820'); oval(g, x, y + 4, 16, 4, '#fff7d1');
  }
  if (kind === 0 || kind === 2 || kind === 3) {
    wash(g, 0, 284, 512, 89, ['#b6a992', '#323130', '#626769']);
    for (let x = 8; x < 500; x += 55) {
      rect(x, 300, 50, 42, '#332f29');
      oval(g, x + 25, 318, 21, 11, kind === 2 ? ['#e4bb87', '#a48263', '#d4ac9c', '#a2ad75'][x % 4] : '#b37b4b');
      rect(x + 7, 337, 35, 9, '#ddc693');
    }
    rect(0, 351, 512, 161, '#463529');
    for (let u = 0; u < 512; u += 21) rect(u, 353, 4, 160, '#281d17');
    wash(g, 0, 345, 512, 12, ['#efc887', '#8a5e37', '#231a15']);
  }
  wash(g, 0, 0, 512, 512, ['#18151489', '#291f1615', '#19161635', '#12100efd']);
}

export function shopPaint(high: boolean, street: CanvasImageSource) {
  const size = high ? 2048 : 1024;
  const ink = plaque('Conciliazione / vetrine e tende', size, size, g => {
    g.scale(size / 2048, size / 2048);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const cell = ([x, y, w, h]: Rect, draw: () => void) => {
      g.save(); g.translate(x, y);
      g.beginPath(); g.rect(0, 0, w, h); g.clip();
      draw(); g.restore();
    };
    for (let i = 0; i < 8; i++) {
      cell(room(i), () => interior(g, i, street));
      cell(leaf(i), () => {
        if (i === 0) {
          wash(g, 0, 0, 256, 512, ['#382017', '#754429', '#301b11']);
          for (const y of [24, 260]) for (const [k, c] of ['#211715', '#976646', '#522e1d', '#29180e', '#623820'].entries()) {
            g.fillStyle = c; g.fillRect(19 + k * 6, y + k * 6, 218 - k * 12, 221 - k * 12);
          }
        } else if (i === 1 || i === 2) {
          for (let y = 0; y < 512; y += 16)
            wash(g, 0, y, 256, 16, i === 1 ? ['#565849', '#383e36', '#1e241e'] : ['#bbac97', '#968975', '#6b6154']);
        } else if (i === 7) {
          g.fillStyle = '#544231'; g.fillRect(0, 0, 256, 512);
          for (let y = 18; y < 474; y += 79) for (let x = 8; x < 222; x += 62) {
            g.fillStyle = '#e5d3b1'; g.fillRect(x, y, 55, 72);
            g.drawImage(street, (x * y) % 1200, 10, 250, 304, x + 3, y + 3, 49, 59);
            g.fillStyle = '#382e24'; g.fillRect(x, y + 69, 61, 5);
          }
        } else {
          wash(g, 0, 0, 256, 512, ['#454947', '#3e505a', '#1d2021']);
          const length = [0, 0, 0, 0, 31, 85, 121][i];
          for (let k = 0; k < length; k += 5) for (const x of [k, 251 - k]) {
            g.fillStyle = k % 3 ? '#ded4b954' : '#efe5cf88';
            g.fillRect(x, 9, 5, 487 - k % 7);
          }
          line(g, [[128, 0], [128, 512]], '#b6a58d', 9);
          for (const y of [151, 329]) line(g, [[0, y], [256, y]], '#897964', 6);
          wash(g, 0, 0, 256, 101, ['#191712ba', '#11141800']);
        }
      });
    }
    for (let i = 0; i < 4; i++) cell(canvas(i), () => {
      g.fillStyle = ['#7e3830', '#d9c4a0', '#365048', '#746344'][i];
      g.fillRect(0, 0, 512, 256);
      for (let x = 0; i !== 1 && x < 512; x += 64) {
        g.fillStyle = '#e3d7bc'; g.fillRect(x + 3, 0, i === 0 ? 28 : 6, 256);
        g.fillRect(x + 15, 0, 2, 256);
      }
      wash(g, 0, 0, 512, 256, ['#40291d85', '#865c3621', '#f6d79836', '#34201774']);
      g.fillStyle = '#eed7ae'; g.fillRect(0, 242, 512, 4);
    });
    names.forEach((name, i) => cell(fascia(i), () => {
      const light = i % 6 === 3;
      g.fillStyle = enamel[i % 6]; g.fillRect(0, 0, 512, 72);
      g.strokeStyle = light ? '#724626' : '#bd9c64'; g.lineWidth = 2; g.strokeRect(7, 6, 498, 60);
      g.fillStyle = light ? '#623322' : '#f2d8a7';
      g.font = i % 3 === 0 ? 'italic bold 44px Georgia,serif' : 'bold 39px Georgia,serif';
      g.fillText(name, 256, 38, 453);
    }));
    cell(tricolore, () => {
      for (const [i, colour] of ['#28644a', '#eee5d4', '#a23631'].entries()) {
        g.fillStyle = colour; g.fillRect(i * 107, 0, 108, 40);
      }
    });
    for (let i = 0; i < 28; i++) cell(civic(i), () => {
      g.fillStyle = '#d8c4a7'; g.fillRect(0, 0, 60, 40);
      g.fillStyle = '#3b2c25'; g.font = 'bold 28px Georgia,serif'; g.fillText(String(i + 1), 30, 21);
    });
  });
  ink.side = THREE.DoubleSide;
  ink.userData.noShadow = false;
  ink.map!.anisotropy = high ? 8 : 2;
  ink.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      if (dusk && vMapUv.y > .5) {
        // Only the upper half of the sheet contains the recessed rooms.
        float shade = .67 + .33 * smoothstep(.18, .76, fract(vMapUv.y * 4.));
        outgoingLight += vec3(2.16, 1.32, .68) * shade * diffuseColor.rgb;
      }
      #include <opaque_fragment>
    `);
  };
  return ink;
}
