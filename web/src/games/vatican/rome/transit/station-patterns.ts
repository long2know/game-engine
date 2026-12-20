import type { Vec2 } from '../../../../scene';
import { line, oval, seed, wash, type Brush, type Rect } from '../../museums-paint';
import { grain, paint } from './station-paint';

export const patterns = {
  seat: [0, 0, 256, 512], case: [256, 0, 192, 288], tag: [448, 0, 64, 128],
  plain: [448, 128, 64, 160], bin: [256, 288, 256, 224],
  soffit: [512, 0, 512, 384], belt: [512, 384, 512, 128],
  fin: [1024, 0, 512, 512], fuselage: [0, 512, 1536, 192],
} satisfies Record<string, Rect>;
export type Pattern = keyof typeof patterns;

function punched(c: Brush, x: number, y: number, w: number, h: number, pitch: number) {
  for (let i = 0; i < h / pitch; i++) for (let j = 0; j < w / pitch; j++) {
    const u = x + (j + (i % 2) * .5) * pitch, v = y + i * pitch;
    oval(c, u, v + 1, pitch * .24, pitch * .25, '#fffef4');
    oval(c, u, v, pitch * .24, pitch * .24, '#323539');
  }
}

function furnishings(c: Brush) {
  const random = seed(89);
  wash(c, 0, 0, 256, 512, ['#919597', '#fffefd', '#edebe9', '#adb1b2', '#eeeded', '#ffffff', '#858a91']);
  for (const x of [14, 237]) {
    c.fillStyle = '#4642403a';
    c.fillRect(x, 16, 4, 472);
    c.fillStyle = '#ffffffa6';
    c.fillRect(x + 1, 16, 1.5, 472);
  }
  punched(c, 43, 66, 168, 126, 8);
  punched(c, 43, 298, 168, 88, 8);
  for (const x of [32, 224]) {
    wash(c, x - 6, 60, 9, 345, ['#1e212b00', '#1b1c2f4d', '#1b1c2f38', '#1b1c2f00']);
    wash(c, x - 2, 60, 2, 345, ['#ffffff00', '#ffffff72', '#ffffff37', '#ffffff00']);
  }
  wash(c, 256, 0, 192, 288, ['#d2d0cc', '#fffefd', '#eeeef2', '#d4d2cf', '#b5b2b4']);
  for (let i = 0; i < 245; i++) {
    const x = random() * 445, y = random() ** .5 * (x < 256 ? 496 : 274);
    line(c, [[x, y], [x - random() * 8, y + random() ** 2 * 12]], i % 3 ? '#fffdfcb1' : '#38251f42', .7);
  }
  c.fillStyle = '#f1ebdc';
  c.fillRect(448, 0, 64, 128);
  c.fillStyle = '#be5730';
  c.fillRect(448, 0, 64, 18);
  c.fillStyle = '#202632';
  c.font = 'bold 21px Arial';
  c.fillText('FCO', 480, 41);
  for (let x = 455; x < 505; x += 1 + random() * 4) c.fillRect(x, 56, .7 + random() * 1.65, 49);
  c.fillRect(455, 113, 43, 2);
  wash(c, 256, 288, 256, 224, ['#8e9398', '#efeeeb', '#e8ebea', '#aaafb4']);
  punched(c, 263, 316, 240, 156, 7);
  grain(c, 512, 512, 25);
}

function soffit(c: Brush) {
  const random = seed(402);
  wash(c, 512, 0, 512, 384, ['#757472', '#c3beb4', '#e8e2d9', '#cac2bb', '#757472']);
  for (let x = 512; x < 1024; x += 64) {
    c.fillStyle = `rgba(31,25,17,${random() * .14})`;
    c.fillRect(x, 0, 64, 384);
    c.fillStyle = '#453c337d';
    c.fillRect(x, 0, 1.2, 384);
    c.fillStyle = '#fffff484';
    c.fillRect(x + 1.5, 0, .9, 384);
    for (let y = 21; y < 384; y += 84) {
      for (const dx of [6, 58]) oval(c, x + dx, y, 1.3, 1.6, '#2b211a61');
    }
  }
  c.save();
  c.translate(512, 0);
  grain(c, 512, 384, 30);
  grain(c, 512, 384, 38, 3, 11);
  c.restore();
  wash(c, 512, 384, 512, 128, ['#272629', '#646567', '#888887', '#535355', '#202226']);
  for (let y = 390; y < 508; y += 3) {
    c.fillStyle = '#17191bc4';
    c.fillRect(512, y, 512, 1.4);
    c.fillStyle = '#e7e9ea5f';
    c.fillRect(512, y + 1.5, 512, .8);
  }
  for (let x = 512; x < 1024; x += 16) {
    c.fillStyle = '#090a0b89';
    c.fillRect(x, 384, .95, 128);
  }
  c.fillStyle = '#deaf4b';
  for (const x of [521, 1012]) c.fillRect(x, 384, 3, 128);
}

// Project the paint in metres, viewed broadside. The nose and tail share
// the same datum as the pressure shell rather than stretching the end bays.
function aircraft(c: Brush) {
  const random = seed(972);
  wash(c, 1024, 0, 512, 512, ['#15516d', '#287b92', '#175367', '#0f384c']);
  line(c, [[1024, 446], [1536, 57], [1536, 146], [1024, 452]], '#dcaa50', 2, '#e1b95e');
  line(c, [[1024, 458], [1536, 168]], '#ebebe5', 5);
  line(c, [[1367, 0], [1311, 512]], '#10273382', 3);
  line(c, [[1370, 0], [1314, 512]], '#b8e2ef59', 2);
  for (let i = 0; i < 8; i++) {
    const y = 42 + 65 * i;
    line(c, [[1024, y], [1536, y - 7]], '#1634414f', 1);
  }
  c.translate(0, 512);
  const x = (z: number) => 2 + (z + 14.3) * 1532 / 28.55;
  wash(c, 0, 0, 1536, 192, ['#e5e7e7', '#ffffff', '#e7ecf0', '#d2d7da', '#a1aab0']);
  for (let i = 0; i < 24; i++) {
    const u = x(-13.32 + 1.18 * i);
    c.fillStyle = `rgba(42,44,51,${random() * .045})`;
    c.fillRect(u, 0, 63, 192);
    c.fillStyle = '#2b354130';
    c.fillRect(u, 0, .8, 192);
    c.fillStyle = '#ffffff82';
    c.fillRect(u + 1, 0, 1, 192);
  }
  for (const y of [32, 97, 152]) {
    c.fillStyle = '#1c26351d';
    c.fillRect(0, y, 1536, .75);
  }
  c.fillStyle = '#1a6175';
  c.beginPath();
  c.moveTo(x(-12.3), 106);
  c.bezierCurveTo(x(2), 100, x(10.6), 145, x(13.8), 3);
  c.bezierCurveTo(x(10), 169, x(4), 118, x(-12.3), 106);
  c.fill();
  c.strokeStyle = '#b88941';
  c.lineWidth = 1.7;
  c.stroke();
  for (const pane of [
    [[-12.91, 79], [-12.51, 56], [-12.14, 54], [-12.24, 78]],
    [[-12.15, 78], [-12.06, 54], [-11.55, 54], [-11.48, 77]],
    [[-11.4, 77], [-11.46, 54], [-11.16, 57], [-10.99, 75]],
  ]) {
    const rim: Vec2[] = pane.map(([z, y]) => [x(z), y]);
    line(c, rim, '#324451', 2.5, '#183245');
    line(c, [rim[1], rim[2]], '#7598a9', 3.8);
  }
  for (const z of [-9.67, 8.28, -.73]) {
    const overwing = z === -.73, w = overwing ? 36 : 50, h = overwing ? 71 : 110;
    c.beginPath();
    c.roundRect(x(z) - w / 2, 45, w, h, 8);
    c.fillStyle = '#e9edef';
    c.fill();
    c.strokeStyle = '#4a555b';
    c.lineWidth = 1.8;
    c.stroke();
    c.fillStyle = '#ad3831';
    c.fillRect(x(z) - 5, 49, 10, 3);
    c.fillStyle = '#273946';
    c.fillRect(x(z) + 7, 91, 9, 2.8);
    if (!overwing) for (const y of [59, 122]) c.fillRect(x(z) - 27, y, 5, 3);
  }
  for (const z of [-9.67, 8.28, ...Array.from({ length: 24 }, (_, i) => -8.43 + i * .7)]) {
    const u = x(z);
    c.beginPath();
    c.roundRect(u - 6.4, 62, 12.8, 20, 5.8);
    c.strokeStyle = '#fcffff';
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#738089';
    c.lineWidth = 2.3;
    c.stroke();
    c.fillStyle = random() < .12 ? '#93a3af' : '#1b3042';
    c.fill();
    oval(c, u, 65.8, 4.9, 2.9, '#97bacb80');
  }
  c.fillStyle = '#294453';
  c.font = 'bold 13px Arial';
  c.fillText('I – R M A', x(9.75), 67);
  for (let i = 0; i < 360; i++) {
    const u = random() * 1536, v = 126 + random() * 56;
    line(c, [[u, v], [u + random() * 9, v + 3]], '#4e423323', .8);
  }
  grain(c, 1536, 192, 13);
}

export function finishes(high: boolean, air: boolean) {
  const size: Vec2 = air ? [1536, 704] : [1024, 512];
  const map = paint('Profili / finiture', high, ...size, c => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, ...size);
    furnishings(c);
    soffit(c);
    if (air) aircraft(c);
  }, 1);
  return { size, map };
}
