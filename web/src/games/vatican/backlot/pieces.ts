import * as THREE from 'three';
import type { Fracture } from '../../../engine/breakables';
import type { Vec2, Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { half, sheet } from '../basilica-masonry';
import { line, oval, seed, wash, type Rect } from '../museums-paint';
import { point, sides } from '../piazza-stone';
import { Pattern } from '../rome/furnishings-mesh';
import { grain } from '../rome/furnishings-paint';
import type { CommonSurfaces } from '../surfaces';
import type { SetPiece } from './plan';

const lime: Rect = [0, 0, 768, 512], pane: Rect = [768, 0, 256, 384];
const stamp: Rect = [768, 384, 192, 128], plain: Rect = [960, 384, 64, 128];
const plank = (i: number): Rect => [0, 512 + i % 4 * 64, 512, 64];
const fascia = (i: number): Rect => [0, 768 + 84 * i, 512, 84];
const display = (i: number): Rect => [512 + 256 * i, 512, 256, 384];
const stripe = (i: number): Rect => [512, 896 + 64 * i, 512, 64];
const ivory = 0xffe6b9, stone = 0xd4ac81, iron = 0x363634, sage = 0x60866f, oak = 0xb27b50;

function scenery(high: boolean, art: CommonSurfaces) {
  const canvas = document.createElement('canvas'), scale = high ? 1 : .5;
  canvas.width = canvas.height = 1024 * scale;
  const g = brush(canvas), rand = seed(1954);
  g.scale(scale, scale);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  function tile([x, y, w, h]: Rect, paint: (w: number, h: number) => void) {
    g.save();
    g.translate(x, y);
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    paint(w, h);
    g.restore();
  }
  tile(plain, (w, h) => wash(g, 0, 0, w, h, ['#ffffff', '#f5ede3']));
  tile(lime, (w, h) => {
    wash(g, 0, 0, w, h, ['#aa9281', '#fffcf2', '#ffffff', '#f9efe4', '#baa691']);
    g.globalAlpha = .26;
    g.drawImage(art.plaster.image as CanvasImageSource, 0, 0, w, h);
    g.globalAlpha = 1;
    for (let i = 0; i < 360; i++) {
      const x = w * rand(), y = h * rand() ** 4;
      oval(g, x, i % 2 ? y : h - y, 1 + rand() * 17, 1 + rand() * 44, '#70422e0f', .06);
      if (i % 4) continue;
      for (let j = 0; j < 18; j++)
        oval(g, x + 36 * rand(), h - y + rand() * 21, 1 + rand() * 8, 1 + rand() * 4, '#ffebcd39', rand());
    }
  });
  for (let i = 0; i < 4; i++) tile(plank(i), (w, h) => {
    wash(g, 0, 0, w, h, ['#875f42', '#fff7de', '#f5e9d6', '#fff9ed', '#ab8566']);
    const knot = 80 + rand() * 350;
    for (let j = 0; j < 98; j++) {
      const x = rand() * 650 - 130, y = rand() * h;
      line(g, Array.from({ length: 15 }, (_, k): Vec2 => {
        const u = x + k * 14;
        return [u, y + Math.sin(y + u * .033) + 6 * Math.sign(y - 31) * Math.exp(-((u - knot) ** 2) / 850)];
      }), j % 2 ? '#6b38283b' : '#fffde77e', .4 + rand() * 1.5);
    }
    oval(g, knot, 31, 13, 4, '#5c331b77');
    oval(g, knot - 2, 30, 8, 2, '#f8deb79a');
    for (const x of [23, w - 23]) for (const y of [16, 47]) {
      oval(g, x, y, 4, 4, '#36291f');
      oval(g, x, y - 1, 2, 2, '#c8b595');
    }
  });
  tile(stamp, (w, h) => {
    g.fillStyle = '#f0d4a0'; g.fillRect(0, 0, w, h);
    g.lineWidth = 5; g.strokeStyle = '#7d3321'; g.strokeRect(9, 9, w - 18, h - 18);
    for (const x of [67, 125]) {
      line(g, [[x - 19, 46], [x, 26], [x + 19, 46]], '#7d3321', 8);
      g.fillStyle = '#7d3321'; g.fillRect(x - 5, 26, 10, 46);
    }
    g.font = 'bold 31px sans-serif'; g.fillText('AURORA', w / 2, 95);
  });
  for (const [i, title] of ['CAFFÈ LUNA', 'ALIMENTARI', 'TEATRO  3'].entries()) tile(fascia(i), (w, h) => {
    g.fillStyle = ['#244b40', '#863c29', '#462720'][i]; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e3b164'; g.lineWidth = 3; g.strokeRect(9, 8, w - 18, h - 16);
    g.font = i === 2 ? 'bold 61px sans-serif' : 'bold 53px Georgia, serif';
    g.fillStyle = '#fff0c9'; g.fillText(title, w / 2, 45, 409);
    for (const x of [31, w - 31]) oval(g, x, h / 2, 7, 7, '#eabc72');
  });
  for (let i = 0; i < 2; i++) tile(stripe(i), (w, h) => {
    g.fillStyle = '#ffebbf'; g.fillRect(0, 0, w, h);
    g.fillStyle = i ? '#ae4732' : '#3a7563';
    for (let j = 0; j < 13; j += 2) g.fillRect(j * w / 13, 0, w / 13, h);
    wash(g, 0, 0, w, h, ['#361c155e', '#ffe8be0a', '#ffffff19', '#58281544']);
  });
  for (const [i, part] of [display(0), display(1), pane].entries()) tile(part, (w, h) => {
    wash(g, 0, 0, w, h, ['#19272b', '#47595c', '#2c2621', '#171917']);
    if (i === 2) {
      for (const side of sides) for (let j = 0; j < 14; j++) {
        const x = w / 2 + side * (55 + 6 * j);
        line(g, [[x, 0], [x + side * 31, 266], [x, h]], j % 2 ? '#bfa990' : '#e8d3ab', 8);
      }
    } else {
      for (let j = 0; j < 3; j++) {
        const y = 157 + j * 91;
        wash(g, 0, y - 87, w, 87, ['#321c14', '#b37038', '#563322']);
        for (let k = 0; k < 9; k++) {
          const x = 15 + k * 28;
          if (i) {
            for (let a = 0; a < 3; a++) oval(g, x + 8 * rand(), y - 12 - 12 * a, 17, 10,
              ['#aa4a25', '#e79b38', '#f4b941'][a], rand() - .5);
          } else {
            g.fillStyle = k % 3 ? '#283528' : '#662c1c';
            g.fillRect(x - 10, y - 44, 20, 44); g.fillRect(x - 4, y - 63, 8, 23);
            g.fillStyle = '#efc68a'; g.fillRect(x - 9, y - 32, 18, 19);
          }
        }
        wash(g, 0, y, w, 10, ['#fed087', '#482917']);
      }
    }
    line(g, [[0, 157], [w, 19], [w, 115], [0, 263]], '#afdbed27', 1, '#bce4ff26');
    wash(g, 0, 0, w, h, ['#10101286', '#9dcde50b', '#130e0d61']);
  });
  grain(g, 1024, 1024);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 2;
  return map;
}

class Flat extends Pattern {
  private index = 0;
  constructor(private readonly piece: SetPiece) { super([1024, 1024]); }

  // Register the impact on the substrate, not across intact braces and fittings.
  // Unaffected joinery samples the transparent corner of the fracture map.
  add(tile: Rect, g: THREE.BufferGeometry, at: Vec3 = [0, 0, 0], color = 0xffffff, roll?: number) {
    const { kind, size: [w, h, d] } = this.piece;
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
    const marked = kind === 'bay' || kind === 'fence' ? roll === half : roll === undefined || kind === 'crate' && roll === 0;
    if (marked) for (let i = 0; i < p.count; i++) {
      const x = (p.getX(i) + at[0]) / w, y = (p.getY(i) + at[1]) / h, z = (p.getZ(i) + at[2]) / d;
      if (kind === 'crate') {
        // The crate slats run horizontally, including across the lid.
        const u = Math.abs(n.getX(i)) > .9 ? z : x, v = Math.abs(n.getY(i)) > .9 ? z : y - .5;
        uv.setXY(i, .5 + .68 * v, .22 + .42 * u);
      } else if (kind === 'fence') uv.setXY(i, .5 + .78 * x, .46 * y);
      else uv.setXY(i, .5 + x, kind === 'roof' ? .22 + .42 * z : y);
    }
    g.setAttribute('uv1', uv);
    super.add(tile, g, at, color);
  }

  box(color: number, at: Vec3, size: Vec3, tile = plain) {
    this.add(tile, new THREE.BoxGeometry(...size), at, color);
  }

  board(color: number, at: Vec3, length: number, width: number, depth: number, roll = 0, yaw = 0) {
    this.add(plank(this.index++), new THREE.BoxGeometry(length, width, depth).rotateZ(roll).rotateY(yaw), at, color, roll);
  }

  card(tile: Rect, at: Vec3, w: number, h: number, yaw = 0) {
    this.add(tile, new THREE.PlaneGeometry(w, h).rotateY(yaw), at);
  }
}

function shop(b: Flat, right: boolean) {
  const i = Number(right), side = right ? -1 : 1, frame = right ? 0x873c28 : 0x295548;
  b.box(frame, [0, 1.51, .097], [4.27, 2.98, .075]);
  b.box(stone, [0, .067, .117], [4.48, .134, .18]);
  b.card(pane, [1.49 * side, 1.58, .14], .96, 1.83);
  b.box(iron, [1.49 * side, .4, .143], [.88, .376, .03]);
  b.box(frame, [1.49 * side, .4, .16], [.79, .286, .028]);
  b.box(0xe0aa55, [1.13 * side, 1.19, .17], [.057, .31, .066]);
  for (const x of [-1.28, .187]) b.card(display(i), [x * side, 1.52, .141], 1.383, 1.99);
  for (const x of [-2.074, -.547, .948, 2.074]) b.board(frame, [x * side, 1.435, .153], 2.6, .108, .052, half);
  b.board(ivory, [-.54 * side, .485, .143], 3.018, .095, .115);
  b.box(iron, [0, 3.294, .112], [4.46, .58, .11]);
  b.card(fascia(i), [0, 3.294, .171], 4.39, .535);
  for (const face of sides) b.add(stripe(i), sheet(1, 2, (u, v) => [
    face * (u - .5) * 4.51, 2.6 + .405 * v - .042 * Math.sin(v * Math.PI), .741 - .621 * v,
  ]));
  b.add(stripe(i), sheet(52, 1, (u, v) => [
    (u - .5) * 4.51, 2.6 - (1 - v) * (.115 + .068 * Math.abs(Math.sin(13 * Math.PI * u))), .741,
  ]));
}

function loft(b: Flat, wing: number) {
  for (const side of sides) {
    const x = side * 1.34, closed = side === wing;
    b.box(stone, [x, 1.44, .077], [1.37, 2, .088]);
    b.card(pane, [x, 1.45, .124], 1.1, 1.74);
    b.box(0x493f35, [x, 1.45, .136], [.058, 1.75, .042]);
    for (const y of [1.156, 1.753]) b.box(0x493f35, [x, y, .138], [1.1, .048, .041]);
    b.box(ivory, [x, 2.426, .137], [1.51, .125, .152]);
    b.box(ivory, [x, .482, .146], [1.58, .122, .224]);
    for (const hand of sides) {
      const u = x + hand * (closed ? .279 : .95);
      b.box(0x364f43, [u, 1.45, .145], [.546, 1.758, .052]);
      for (let j = 0; j < 14; j++)
        b.add(plain, new THREE.BoxGeometry(.47, .086, .033).rotateX(-.35),
          [u, .706 + j * .114, .176], j % 3 ? sage : 0x678b74);
      for (const dx of sides) b.board(sage, [u + .247 * dx, 1.45, .18], 1.758, .054, .055, half);
      for (const y of [.621, 1.45, 2.279]) b.board(0x74957b, [u, y, .183], .45, .092, .054);
    }
  }
}

function loadingBay(b: Flat, w: number, h: number) {
  b.box(stone, [0, h - .3, 0], [w, .6, .174], lime);
  for (const side of sides) {
    const x = side * 1.2;
    b.box(stone, [side * 2.6, 1.65, 0], [.4, 3.3, .18], lime);
    b.box(0x54211b, [x, 1.65, 0], [2.4, 3.3, .094]);
    for (let j = -4; j <= 4; j++) b.board([0xc73626, 0xd54b34, 0xd33c2b][(j + 4) % 3],
      [x + j * .264, 1.65, 0], 3.26, .255, .14, half);
    // The second gate is first seen from the unfinished side of the set.
    for (const face of sides) {
      for (const y of [.126, 3.172]) b.board(0xa82e20, [x, y, face * .084], 2.37, .208, .04);
      for (const hand of sides) {
        b.board(0xb42e22, [x + hand * 1.097, 1.65, face * .084], 2.87, .177, .04, half);
        b.board(ivory, [x, 1.65, face * (.096 + hand * .012)], 3.49, .179, .047, hand * .95);
      }
      for (const y of [.39, 2.91]) b.box(iron, [side * 2.182, y, face * .129], [.58, .109, .032]);
      b.box(iron, [side * .119, 1.645, face * .128], [.079, .409, .059]);
    }
  }
  for (const face of sides) {
    b.box(iron, [0, 3.479, face * .101], [4.93, .365, .064]);
    b.card(fascia(2), [0, 3.479, face * .136], 2.541, .354, face > 0 ? 0 : Math.PI);
  }
}

function facade(b: Flat, { kind, at, size: [w, h] }: SetPiece) {
  const wing = Math.sign(at[0]);
  if (kind === 'bay') loadingBay(b, w, h);
  else {
    b.box(wing < 0 ? 0xffc477 : wing > 0 ? 0xee9771 : 0xffd794, [0, h / 2, -.016], [w, h, .177], lime);
    if (wing) for (const side of sides) {
      const count = kind === 'shop' ? 9 : 7;
      for (let j = 0; j < count; j++) {
        const width = j % 2 ? .275 : .4;
        b.box(stone, [side * (w - width) / 2, h * (j + .5) / count, .082], [width, h / count - .019, .107]);
      }
    }
    for (const side of sides) b.board(oak, [side * 2.664, h / 2, -.12], h, .145, .058, half);
    b.board(oak, [0, h / 2, -.121], Math.hypot(w - .47, h - .21), .142, .061, Math.atan2(h - .21, w - .47));
    if (kind === 'shop') shop(b, wing > 0);
    else loft(b, wing);
  }
  b.box(stone, [0, h - .174, .112], [w, .14, .154]);
  b.box(ivory, [0, h - .06, .121], [w, .12, .273]);
}

function roof(b: Flat, [w, h, d]: Vec3, high: boolean) {
  const clay = [0xbd5834, 0xd16c43, 0xc7613b, 0xb85332];
  b.box(0x844028, [0, .127, 0], [w, .144, d - .06], lime);
  for (const side of sides) b.board(0x844028, [0, .046, side * (d / 2 - .154)], w, .092, .15);
  for (let j = 0; j < 8; j++) b.board(0x905332, [w * ((j + .5) / 8 - .5), .04, 0], d, .08, .13, 0, half);
  for (let j = 0; j < 20; j++) {
    b.add(lime, sheet(high ? 120 : 80, 1, (u, v) => {
      const z = (j + v) / 20 - .5, lap = .021 * (j < 10 ? v : 1 - v);
      return [w * (u - .5), h - .078 * Math.abs(z) - lap - .094 * (1 - Math.abs(Math.sin(20 * Math.PI * u))), -d * z];
    }), [0, 0, 0], clay[j % 4]);
  }
}

function crate(b: Flat, [w, h, d]: Vec3) {
  b.box(0x744429, [0, h / 2, 0], [w - .18, h - .117, d - .18]);
  for (let j = 0; j < 6; j++) b.add(plank(j), new THREE.BoxGeometry(w - .162, (d - .16) / 6, .07).rotateX(-half),
    [0, h - .047, (j - 2.5) * (d - .16) / 6], 0xd59b60);
  for (let i = 0; i < 4; i++) {
    const yaw = i * half, span = i % 2 ? d : w, front = (i % 2 ? w : d) / 2;
    const p = point([0, 0, 0], yaw);
    for (let j = 0; j < 6; j++) b.board(j % 2 ? 0xca8e54 : 0xdaa369,
      p(0, .13 + (j + .5) * (h - .26) / 6, front - .083), span - .17, (h - .26) / 6 - .009, .038, 0, yaw);
    for (const y of [.065, h - .065]) b.board(oak, p(0, y, front - .048), span - (i % 2 ? .19 : 0), .13, .093, 0, yaw);
    for (const side of sides) b.board(0xebba7b, p(side * (span / 2 - .082), h / 2, front - .037),
      h - .26, .153, .071, half, yaw);
    b.board(0xe3ad6e, p(0, h / 2, front - .03), Math.hypot(span - .346, h - .33), .145, .059,
      Math.atan2(h - .33, span - .346), yaw);
    b.card(stamp, p(-span * .167, h * .691, front - .061), .334, .219, yaw);
  }
}

function fence(b: Flat, [w, h, d]: Vec3) {
  for (let i = 0; i < 15; i++) {
    const length = h - .082 - .064 * Math.sin(i * 2.48);
    b.board([0x7fa08a, 0x90ad95, 0x688e80, 0x99aa8b][i % 4],
      [w * ((i + .5) / 15 - .5), length / 2, 0], length, w / 15 - .021, d * .36, half);
  }
  for (const side of sides) {
    b.board(oak, [side * (w / 2 - .062), h / 2, -.048], h, .119, .081, half);
    b.board(ivory, [0, .762 + side * .485, .055], w, .141, .06);
    b.board(0xd9b47f, [side * 1.02, .76, .052], 2.16, .126, .048, side * .418);
  }
}

function cracks(timber: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = brush(canvas), rand = seed(673);
  g.lineCap = 'round';
  function seam(path: Vec2[], width: number) {
    let p = path[0];
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1], dx = path[i][0] - x, dy = path[i][1] - y;
      const n = Math.ceil(Math.hypot(dx, dy) / 6);
      for (let j = 1; j <= n; j++) {
        const rough = j === n ? 0 : timber ? 2 : 6;
        const q: Vec2 = [x + dx * j / n + rough * (rand() - .5), y + dy * j / n + rough * (rand() - .5)];
        const cut = width * (1.13 - .82 * (i - 1 + j / n) / (path.length - 1)) * (.67 + .55 * rand());
        line(g, [p, q], '#4e22104d', cut * 2.4);
        line(g, [p, q], '#2c180fe6', cut);
        p = q;
      }
    }
  }
  // A low, broad crush at bumper height; splits follow individual boards.
  if (timber) {
    for (const [x, y, rise] of [[118, 410, 63], [143, 398, 146], [168, 406, 94], [201, 390, 152],
      [239, 418, 85], [278, 395, 106], [312, 407, 173], [343, 402, 87], [369, 394, 123], [394, 408, 52]]) {
      const flake = (rand() < .5 ? 1 : -1) * rise / 124;
      line(g, [[x - 6 * flake, y + 19], [x - 4 * flake, y - 18], [x - 3 * flake, y - rise * .62], [x, y - 9],
        [x + 5 * flake, y - rise * .38], [x + 3 * flake, y + 39 * rand()], [x, y + 7]], '#743c2280', .8, '#d39860df');
      for (let j = 0; j < rise / 6; j++) {
        const u = x + 23 * (rand() - .5), v = y + 58 * (rand() - .4);
        line(g, [[u, v], [u + 4 * rand() - 2, v - rise * rand() ** 2]],
          j % 3 ? '#572914a8' : '#efbf83b3', .4 + 1.7 * rand());
      }
      seam([[x, y + 19], [x - 2, y - 6], [x + 2, y - 17], [x + 1, y - rise * .71], [x - 3, y - rise]], 2 + rise * .014);
    }
    seam([[238, 405], [197, 391], [185, 405], [143, 398], [124, 415], [96, 413]], 3.5);
    seam([[286, 387], [318, 411], [344, 402], [359, 410], [369, 394], [421, 405]], 3.5);
  } else {
    // Islands of exposed aggregate with the pale, crumbling skim still attached.
    for (const [x, y, r] of [[153, 353, 8], [194, 392, 19], [241, 403, 26], [309, 391, 15], [342, 340, 9]]) {
      for (let j = 0; j < 74; j++) {
        const u = x + 1.6 * r * (rand() - rand()), v = y + r * (rand() - rand());
        const a = .6 + .31 * r * rand() ** 2, tilt = rand() * 2;
        oval(g, u, v + 1.5, a, a * .7, '#ebd6aaa8', tilt);
        oval(g, u, v, a, a * .8, j % 3 ? '#8d5538c2' : '#522e20b9', tilt);
      }
    }
    seam([[198, 392], [153, 353], [142, 310], [101, 287], [105, 264], [69, 221]], 3.8);
    seam([[143, 313], [163, 282], [159, 250], [176, 228]], 1.8);
    seam([[193, 390], [147, 421], [121, 414], [82, 433], [35, 428]], 3);
    seam([[242, 402], [209, 386], [174, 398]], 4.2);
    seam([[226, 396], [215, 357], [238, 329], [224, 306], [234, 267]], 2.6);
    seam([[241, 403], [277, 418], [309, 391], [342, 340], [333, 314], [378, 280], [389, 226], [427, 207]], 4.2);
    seam([[351, 301], [398, 316], [423, 305], [458, 319]], 1.7);
    seam([[278, 417], [316, 441], [352, 432], [383, 458], [407, 493]], 3.1);
  }
  grain(g, 512, 512);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.channel = 1;
  return map;
}

function model(piece: SetPiece, high: boolean) {
  const b = new Flat(piece);
  switch (piece.kind) {
    case 'roof': roof(b, piece.size, high); break;
    case 'crate': crate(b, piece.size); break;
    case 'fence': fence(b, piece.size); break;
    default: facade(b, piece);
  }
  return b.geometry().translate(0, -piece.size[1] / 2, 0);
}

export function buildPieces(s: Studio, art: CommonSurfaces, pieces: readonly SetPiece[]) {
  const root = new THREE.Group(), map = scenery(s.high, art), split = cracks(true), chips = cracks(false);
  root.name = 'Studi Aurora / scenografie';
  root.userData.cameraIgnore = true;
  s.root.add(root);
  const paint = new THREE.MeshStandardMaterial({ name: 'Scenografia / tempera', map, vertexColors: true, roughness: .84 });
  paint.userData.finish = 'plaster';
  const wood = paint.clone();
  wood.userData.finish = 'wood';
  const shapes = new Map<string, THREE.BufferGeometry>();
  const parts = pieces.map(piece => {
    const { id, kind, at, yaw } = piece;
    const key = kind === 'shop' || kind === 'loft' ? `${kind}/${Math.sign(at[0])}` : kind;
    const geometry = shapes.get(key) ?? model(piece, s.high);
    shapes.set(key, geometry);
    const timber = kind === 'crate' || kind === 'bay' || kind === 'fence';
    const body = new THREE.Mesh(geometry, timber ? wood : paint);
    const damage = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      name: 'Scenografia / crepe', map: timber ? split : chips, roughness: 1,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetUnits: -1,
    }));
    damage.material.userData.noShadow = true;
    body.name = id;
    body.position.set(...at);
    body.rotation.y = yaw;
    body.castShadow = body.receiveShadow = true;
    body.raycast = damage.raycast = () => {};
    damage.visible = false;
    body.add(damage);
    root.add(body);
    return { id, body, damage };
  });
  return (hits: ReadonlyMap<string, Fracture>) => {
    let changed = false;
    for (const { id, body, damage } of parts) {
      const value = hits.get(id)?.damage ?? 0;
      const visible = value < 1, cracked = visible && value > 0;
      if (body.visible !== visible || damage.visible !== cracked) changed = true;
      body.visible = visible;
      damage.visible = cracked;
      if (cracked) damage.material.opacity = .71 + .29 * value;
    }
    return changed;
  };
}
