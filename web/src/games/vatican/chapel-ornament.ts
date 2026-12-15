import * as THREE from 'three';
import { band, type Brush, fill, line, moulding, oval, sheet, star, tempera, wash } from './chapel-surfaces';

const porphyry = '#783b31', serpentine = '#354f46', cream = '#e9d9b6', sienna = '#c3995d', seam = '#4d3930';
const full = Math.PI * 2;

function tesserae(g: Brush, x: number, y: number, width: number, n: number, step: number) {
  band(g, x, y, width, n * step, cream);
  for (let i = 0; i < n; ++i) {
    const z = y + i * step;
    g.beginPath();
    g.moveTo(x, z);
    g.lineTo(x + width, z + step * .5);
    g.lineTo(x, z + step);
    g.closePath();
    g.fillStyle = i % 2 ? porphyry : serpentine;
    g.fill();
    g.strokeStyle = seam;
    g.lineWidth = 1;
    g.stroke();
  }
}

function wheel(g: Brush, x: number, y: number, radius: number, red: boolean) {
  const a = red ? porphyry : serpentine, b = red ? serpentine : porphyry;
  for (const [r, ink] of [
    [1, seam], [.986, cream], [.925, b], [.883, cream], [.75, seam], [.739, sienna],
    [.7, cream], [.644, seam], [.632, a],
  ] as const) oval(g, x, y, radius * r, radius * r, ink);
  g.save();
  g.translate(x, y);
  g.scale(radius / 100, radius / 100);
  const count = radius > 110 ? 48 : 24;
  const t = 267 / count;
  const cut = new Path2D(`M${-t} 88L0 75L${t} 88Z`);
  for (let i = 0; i < count; ++i) {
    g.fillStyle = i % 2 ? a : b;
    g.fill(cut);
    g.rotate(full / count);
  }
  g.restore();
}

export function pavement(high: boolean) {
  const g = sheet(2048, 1024, high);
  band(g, 0, 0, 2048, 1024, '#c3af8f');
  for (const side of [-1, 1]) {
    g.save();
    g.translate(1024, 0);
    g.scale(side, 1);
    band(g, 0, 0, 313, 1024, serpentine);
    for (const x of [294, 868]) {
      band(g, x, 0, 74, 1024, porphyry);
      band(g, x + 8, 0, 58, 1024, cream);
      band(g, x + 15, 0, 44, 1024, serpentine);
      tesserae(g, x + 23, 0, 28, 32, 32);
    }
    for (let i = 0; i < 4; ++i) {
      for (let j = 0; j < 2; ++j) {
        g.save();
        g.translate(487 + j * 254, 128 + i * 256);
        const red = (i + j) % 2 === 1;
        band(g, -127, -128, 254, 256, seam);
        band(g, -124, -125, 248, 250, cream);
        for (let k = 0; k < 4; ++k) {
          fill(g, 'M-115 -115H-53L-115 -53Z', red ? serpentine : porphyry);
          fill(g, 'M-104 -104H-76L-104 -76Z', sienna);
          g.rotate(Math.PI * .5);
        }
        fill(g, 'M-110 -46L-46 -110H46L110 -46V46L46 110H-46L-110 46Z', red ? porphyry : serpentine);
        if (red) wheel(g, 0, 0, 102, false);
        else {
          for (const [size, ink] of [[98, cream], [88, sienna], [81, porphyry], [66, cream]] as const) {
            band(g, -size / 2, -size / 2, size, size, ink);
            g.save();
            g.rotate(Math.PI / 4);
            band(g, -size / 2, -size / 2, size, size, ink);
            g.restore();
          }
          for (let k = 0; k < 8; ++k) {
            fill(g, 'M-17 -38L0 -25L38 -95L-38 -95L-19 -74Z', cream);
            fill(g, 'M-13 -49L0 -80L24 -89L0 -40Z', porphyry);
            g.rotate(Math.PI / 4);
          }
          star(g, 0, 0, 34, serpentine);
        }
        g.restore();
      }
    }
    for (let i = 0; i <= 4; ++i) {
      const y = i * 256;
      band(g, 950, y - 128, 74, 256, i % 2 ? serpentine : porphyry);
      band(g, 6, y - 124, 278, 248, i % 2 ? '#b09777' : '#cfb78f');
    }
    for (let i = 0; i <= 4; ++i) {
      const y = i * 256;
      wheel(g, i % 2 ? 232 : 199, y, i % 2 ? 58 : 92, !!(i % 2));
      wheel(g, 222, y + 128, 64, !(i % 2));
    }
    g.restore();
  }
  for (let i = 0; i <= 4; ++i) wheel(g, 1024, i * 256, i % 2 ? 186 : 114, !!(i % 2));
  for (let i = 1; i < 270; ++i) {
    const x = i * 53 % 2053, y = i * 487 % 1049;
    line(g, `M${x} ${y}q-31 25 -55 18t-39 7l-12 5`, i % 4 === 0 ? '#ffedcc19' : '#47271d16', .8 + i % 3);
  }
  band(g, 0, 0, 2048, 1024, wash(g, 0, 0, 2048, 0, '#2c1913b0', '#48312400', '#cfac7e0c', '#38211500', '#2c1913b0'));
  const material = tempera(g, 'Opus sectile · porphyry and serpentine', .03);
  material.userData.finish = 'marble';
  material.map!.wrapT = THREE.RepeatWrapping;
  material.map!.repeat.y = 6;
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

function arms(g: Brush) {
  const gold = wash(g, -120, -120, 120, 130, '#875120', '#f9db87', '#b67d35', '#f6ce76', '#74401d');
  for (const sign of [-1, 1]) {
    g.save();
    g.scale(sign, 1);
    g.rotate(.79);
    const key = sign > 0 ? '#dfb464' : '#e0d4ac';
    line(g, 'M0 -260V204M0 -240H-55V-228H-37V-203H-55', '#5a3a23', 26);
    line(g, 'M0 -260V204M0 -240H-55V-228H-37V-203H-55', key, 18);
    line(g, 'M-5 -257V202M-5 -243H-52', '#fff0c2', 3);
    for (let j = 0; j < 4; ++j) {
      g.save();
      g.translate(0, 244);
      g.rotate(j * Math.PI / 2);
      oval(g, 0, 24, 29, 27, '#624224');
      oval(g, 0, 24, 26, 24, key);
      oval(g, 0, 24, 14, 12, '#2d4649');
      g.restore();
    }
    g.restore();
  }
  line(g, 'M-196 173Q0 330 196 173Q0 266 -196 173', '#9c3926', 10);
  const shield = 'M-145 -84Q-65 -113 0 -97Q65 -113 145 -84Q93 75 113 121Q21 143 0 179Q-21 143 -113 121Q-93 75 -145 -84Z';
  fill(g, shield, wash(g, -100, 0, 100, 0, '#132d42', '#305b72', '#142e40'));
  line(g, shield, '#4d2c1c', 21);
  line(g, shield, gold, 16);
  line(g, shield, '#f5d27b', 3);
  oak(g, 0, 22, .99, '#e7b454');
  fill(g, 'M-81 -112Q-69 -240 0 -254Q69 -240 81 -112Q0 -75 -81 -112', wash(g, -70, 0, 70, 0, '#aa8b60', '#fff1cb', '#a78654'));
  for (let i = 0; i < 3; ++i) {
    const y = -123 - 41 * i, r = 77 - 14 * i;
    line(g, `M${-r} ${y}Q0 ${y + 35} ${r} ${y}`, '#98632b', 22);
    for (let j = -4; j <= 4; ++j) star(g, j * r / 4, y + 17 - j * j, 10, '#ffe295', 6);
  }
  line(g, 'M0 -244V-299M-18 -278H18', '#d99e49', 9);
}

export function arras(high: boolean) {
  const g = sheet(864, 1216, high);
  band(g, 0, 0, 864, 1216, wash(g, 0, 0, 0, 1216, '#203342', '#587485', '#627f85', '#858365', '#40473e'));
  for (let j = 0; j < 13; ++j) {
    for (let i = 0; i <= 7; ++i)
      oak(g, 126 * i + (j % 2 ? 63 : 0), 96 * j, .46, j % 2 ? '#dec17f6b' : '#e8ce9154');
  }
  for (const y of [33, 1026]) {
    band(g, 0, y - 12, 864, 136, '#c59147');
    band(g, 0, y - 4, 864, 120, '#e3bc6d');
    band(g, 0, y, 864, 112, '#243f51');
    for (let i = 0; i < 10; ++i) {
      const x = 96 * i;
      star(g, x, y + 54, 39, '#c89645');
      star(g, x, y + 54, 25, '#fbe097');
      oval(g, x, y + 54, 10, 10, '#7d442a');
      line(g, `M${x} ${y + 10}l48 44l-48 44l-48 -44Z`, '#e5b858', 3);
    }
  }
  g.save();
  g.translate(432, 535);
  arms(g);
  g.restore();
  for (const dir of [-1, 1]) {
    g.save();
    g.translate(432, 535);
    g.scale(dir, 1);
    const cord = 'M180 198Q301 246 221 317Q158 370 218 420M204 194Q328 211 256 310Q227 339 284 356';
    line(g, cord, '#6b3323', 11);
    line(g, cord, '#dfb95c', 6);
    for (const [u, v] of [[218, 420], [284, 356]]) {
      for (let i = -5; i <= 5; ++i)
        line(g, `M${u + i * 2} ${v}l${i * 2} 46`, i % 2 ? '#bd893d' : '#f0c780', 4);
      oval(g, u, v, 13, 12, '#a6572e');
      oval(g, u, v + 8, 15, 6, '#efc565');
    }
    g.restore();
  }
  for (const x of [0, 829]) band(g, x, 0, 35, 1216, wash(g, x, 0, x + 35, 0, '#67401c', '#efc76e', '#70461e'));
  for (let x = 0; x < 864; x += 6) band(g, x, 1161, 4, 55, x % 18 ? '#d39e4d' : '#f7cf70');
  for (let i = 0; i <= 12; ++i) {
    const x = 72 * i, swing = (i - 6) * 17 + 29 * Math.sin(i * 5);
    const fold = `M${x + swing} -30Q${x - swing * .4} 612 ${x} 1250`;
    for (let j = 0; j < 7; ++j) line(g, fold, '#2310080e', 82 - j * 12);
    g.save();
    g.translate(-21, 0);
    for (let j = 0; j < 5; ++j) line(g, fold, '#fcebc30a', 52 - j * 10);
    g.restore();
  }
  return tempera(g, 'Woven oak, crossed keys and triple crown', .102);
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

export function scrolls(high: boolean) {
  const g = sheet(128, 1280, high);
  band(g, 0, 0, 128, 1280, wash(g, 0, 0, 128, 0, '#715432', '#bfa47a', '#efd5a2', '#aa8a5f', '#654329'));
  band(g, 12, 0, 104, 1280, '#324a52');
  for (let i = 0; i < 10; ++i) {
    g.save();
    g.translate(64, i * 128 + 64);
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      line(g, 'M0 77Q0 42 28 32C73 15 21 -31 18 3Q14 11 27 7M1 -37Q26 -18 37 -43', '#d1a052', 5);
      fill(g, 'M1 45Q9 15 31 28Q12 30 1 45M32 -42Q38 -65 45 -61Q48 -40 32 -42', '#efe1ac');
      g.restore();
    }
    oval(g, 0, 0, 17, 25, '#83592e');
    star(g, 0, 0, 16, '#f5d588', 6);
    g.restore();
  }
  return tempera(g, 'Gold and blue rinceaux', .13);
}

export function leading(high: boolean) {
  const g = sheet(352, 720, high);
  band(g, 0, 0, 352, 720, wash(g, 75, 0, 264, 720, '#9dbdd1', '#deebec', '#fae6bc'));
  for (let i = -2; i <= 12; ++i) {
    for (let j = -1; j <= 18; ++j) {
      g.save();
      g.translate(33 * i + (j % 2) * 16.5, 40 * j);
      fill(g, 'M-16.5 0L0 -40L16.5 0L0 40Z', (i + j * 5) % 3 ? '#8ab1c02a' : '#fff5cd6b');
      line(g, 'M-16.5 0L0 -40L16.5 0', '#4d4c4499', 2.2);
      oval(g, 0, 0, 8, 9, '#fff8d466');
      g.restore();
    }
  }
  for (let i = 0; i < 11; ++i) {
    const a = i * Math.PI / 10;
    line(g, `M176 176L${176 - 176 * Math.cos(a)} ${176 - 176 * Math.sin(a)}`, '#514536', 4);
  }
  line(g, 'M94 176A82 82 0 0 1 258 176', '#654d32', 6);
  const glass = tempera(g, 'High windows / glass', 2.1);
  glass.userData.noShadow = true;
  glass.side = THREE.DoubleSide;
  return glass;
}
