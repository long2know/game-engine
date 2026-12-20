import * as THREE from 'three';
import { DressingBatch } from '../../../../dressing-geometry';
import type { Vec3 } from '../../../../scene';
import { position, type Studio } from '../../art';
import { barrel, half, sheet as surface } from '../../basilica-masonry';
import { oval, seed, sheet, wash, type Rect, type Sheet } from '../../museums-paint';
import { point, sides } from '../../piazza-stone';
import type { CommonSurfaces } from '../../surfaces';
import { tint } from '../furnishings-mesh';

const lime: Rect = [0, 0, 768, 384], rubble: Rect = [0, 768, 768, 64], beam: Rect = [0, 832, 512, 64];
const boards: Rect = [768, 0, 256, 448], pane: Rect = [768, 448, 160, 256], slats: Rect = [928, 448, 96, 256];
const plain: Rect = [768, 704, 256, 192], sign: Rect = [512, 832, 256, 64];
const cream = 0xf1ddba, clay = 0xc26a43, oak = 0x916040, walnut = 0x593929, iron = 0x342e29;

// The long courses and small-scale joinery share one sheet across all three buildings.
function finishes(art: CommonSurfaces, high: boolean) {
  const random = seed(1876);
  const print = sheet('Casale / calce e coppi', 1024, 896, high, g => {
    const fill = (color: string, x: number, y: number, w: number, h: number) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    fill('#fffdf7', 0, 0, 1024, 896);
    wash(g, ...lime, ['#987969', '#f9ebdf', '#fffdf8', '#fff9ea', '#edd8bf', '#937668']);
    for (let i = 0; i < 450; i++) {
      const x = random() * 768, y = random() ** 3 * 126;
      oval(g, x, i % 3 ? 384 - y : y, 2 + random() * 11, 5 + random() * 43, '#643b2210', .07);
      if (i % 4 === 0) for (let j = 0; j < 14; j++)
        oval(g, x + random() * 35, 342 - y + random() * 23, 2 + random() * 6, 1 + random() * 4, '#fffdec48');
    }
    const tiles = ['#bf6039', '#c86b40', '#a95135', '#d07848', '#b95c40'];
    for (let y = 384; y < 768; y += 32) {
      for (let x = 0; x < 768; x += 16)
        fill(tiles[Math.floor(random() * tiles.length)], x, y, 16, 32);
      wash(g, 0, y, 768, 32, ['#471e18ae', '#641d0f17', '#62261108', '#ffbc7527', '#ffbe7d79']);
    }
    fill('#866e59', ...rubble);
    for (let y = 768; y < 832; y += 16) for (let x = -20 * random(); x < 768;) {
      const w = 16 + 22 * random();
      fill(['#aa8f74', '#d6bea0', '#cab396', '#bfa585'][Math.floor(random() * 4)], x, y + 1, w - 1.6, 14);
      x += w;
    }
    wash(g, ...beam, ['#bca48b', '#ffefda', '#ebdcc7', '#ad9582']);
    for (let x = 768; x < 1024; x += 32) {
      fill('#645344', x, 0, 32, 448);
      wash(g, x + 2, 0, 29, 448, ['#a3907d', '#fff3de', '#f6e4c8', '#b9a48b']);
      oval(g, x + 16, random() * 400, 6, 14, '#66462f87', .1);
    }
    for (let i = 0; i < 750; i++) {
      const streak = i % 2 ? '#593f2b29' : '#fffdf386';
      fill(streak, 768 + random() * 256, random() * 420, 1, 4 + random() * 115);
      fill(streak, random() * 428, 832 + random() * 64, random() * 84, 1);
    }
    fill('#302821', ...pane);
    fill('#c7b89f', 775, 454, 146, 244);
    for (const x of [781, 851]) {
      wash(g, x, 460, 64, 232, ['#172128', '#74868b', '#47494a', '#242123']);
      for (let i = 0; i < 5; i++) fill('#ffebc14f', x + (x === 781 ? 5 * i : 60 - 5 * i), 460, 4, 230);
      for (const y of [535, 611]) fill('#d6c6ab', x, y, 64, 5);
    }
    fill('#e3dece', ...slats);
    for (const y of [458, 581]) for (let j = 0; j < 11; j++)
      wash(g, 938, y + 10 * j, 76, 10, ['#484439', '#ccc6b6', '#fffffa']);
    fill('#354941', ...sign);
    g.lineWidth = 2; g.strokeStyle = '#e8ca90'; g.strokeRect(518, 838, 244, 52);
    g.font = 'bold 31px Georgia, serif'; g.fillStyle = '#ffedbb'; g.fillText('SCUDERIA', 640, 865);
    g.globalCompositeOperation = 'soft-light';
    g.drawImage(art.plaster.image, 0, 0, 1024, 896);
    g.globalCompositeOperation = 'source-over';
  });
  print.material.emissiveMap = null;
  print.material.emissive.setScalar(0);
  print.material.vertexColors = true;
  print.material.userData.finish = 'plaster';
  return print;
}

function frame(b: DressingBatch, print: Sheet, origin: Vec3, yaw = 0) {
  const p = point(origin, yaw);
  function piece(color: number, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, tile = plain) {
    tint(g, color);
    b.add(print.material, print.cut(g, tile).rotateY(yaw), p(x, y, z));
  }
  function box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, tile = plain) {
    piece(color, new THREE.BoxGeometry(w, h, d), x, y, z, tile);
  }
  return { piece, box };
}
type Face = ReturnType<typeof frame>;

function building(s: Studio, print: Sheet, name: string, w: number, d: number, h: number, color: number, eave = .56) {
  const b = new DressingBatch(), body = frame(b, print, [0, 0, 0]);
  const pitch = .41, peak = h + pitch * d / 2, span = w + .76;
  body.box(color, 0, h / 2, 0, w, h, d, lime);
  body.box(0xffffff, 0, .24, 0, w + .14, .72, d + .14, rubble);
  s.solid(name, [0, (h - .12) / 2, 0], [w + .14, h + .12, d + .14]);
  const ends = sides.map(side => {
    const end = frame(b, print, [w / 2 * side, 0, 0], side * half);
    const gable = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(.5, 1)]);
    end.piece(color, new THREE.ShapeGeometry(gable).translate(-.5, 0, 0).scale(d, peak - h, 1), 0, h);
    end.box(walnut, 0, h - .055, .025, d + .08, .16, .105, beam);
    end.piece(iron, new THREE.CircleGeometry(.235, 16), 0, h + .49, .015);
    end.piece(cream, new THREE.RingGeometry(.23, .33, 16), 0, h + .49, .032);
    end.box(oak, 0, h + .49, .044, .048, .48, .049);
    return end;
  });
  for (const side of sides) {
    const f = frame(b, print, [0, 0, 0], side > 0 ? 0 : Math.PI);
    const over = side > 0 ? eave : .5, run = d / 2 + over, slope = Math.atan(pitch);
    const plank = (x: number, z: number, y: number, width: number, length: number) =>
      f.piece(walnut, new THREE.BoxGeometry(width, .13, length / Math.cos(slope)).rotateX(slope),
        x, peak - pitch * z + y, z, beam);
    plank(0, run / 2, 0, span - .05, run);
    const rafters = Math.ceil(w / .82);
    for (let i = 0; i <= rafters; i++) plank((i / rafters - .5) * w, run - over / 2 - .06, -.12, .122, over);
    // Only the rolled profile and exposed tile mouths need geometry; the
    // overlapping courses follow the slope in the painted sheet.
    const count = Math.round(span / .32), cols = count * (s.high ? 6 : 4);
    const roll = (u: number) => .076 * Math.sin(Math.PI * count * u) ** 4;
    f.piece(0xffffff, surface(cols, 1, (u, v) => {
      const z = (run + .05) * (1 - v);
      return [(u - .5) * span, peak - pitch * z + .076 + roll(u), z];
    }), 0, 0, 0, [0, 384, 16 * count, 32 * Math.ceil(run / .42)]);
    f.piece(clay, surface(cols, 1, (u, v) => [
      (u - .5) * span, peak - pitch * (run + .05) + roll(u) + .076 * v, run + .05,
    ]));
  }
  body.piece(clay, new THREE.CylinderGeometry(.125, .125, span + .1, 10).rotateZ(half), 0, peak + .145);
  return { body, ends, peak, front: frame(b, print, [0, 0, d / 2]), back: frame(b, print, [0, 0, -d / 2], Math.PI),
    finish: () => b.finish(s.root, name) };
}

function windowBay(f: Face, x: number, y: number, angle: number) {
  f.box(0xffffff, x, y, .036, 1.08, 1.48, .08, pane);
  f.box(cream, x, y - .79, .103, 1.4, .12, .25);
  f.box(cream, x, y + .81, .053, 1.33, .14, .14);
  for (const side of sides) {
    const a = Math.max(0, angle) * (side === 1 ? 1 : .63), dir = angle < 0 ? -side : side;
    f.piece(angle < 0 ? 0x547163 : 0x648779, new THREE.BoxGeometry(.53, 1.47, .062).rotateY(-dir * a),
      x + .54 * side + .265 * dir * Math.cos(a), y, .114 + .265 * Math.sin(a), slats);
  }
}

function doors(f: Face, width: number, h: number, color: number) {
  f.box(iron, 0, h / 2, .04, width, h, .09);
  for (const side of sides) {
    const x = side * width / 4;
    f.box(walnut, side * (width / 2 + .063), h / 2, .067, .13, h, .15);
    f.box(color, x, h / 2, .095, width / 2 - .02, h, .076, boards);
    for (const y of [.28, h - .28]) {
      f.box(color, x, y, .155, width / 2 - .015, .143, .06, beam);
      f.box(iron, x * 1.68, y, .192, width * .15, .066, .026);
    }
    f.box(iron, side * .09, 1.05, .17, .043, .235, .1);
  }
  f.box(walnut, 0, h + .08, .085, width + .44, .16, .19, beam);
}

function laundry(f: Face) {
  const sag = (x: number) => 3.95 - .19 * (1 - ((x + 4) / 2) ** 2);
  for (const x of [-6, -2]) f.box(iron, x, sag(x), .23, .04, .04, .46);
  const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-6, 3.95, .44),
    new THREE.Vector3(-4, 3.57, .44), new THREE.Vector3(-2, 3.95, .44));
  f.piece(walnut, new THREE.TubeGeometry(line, 12, .013, 4));
  for (const [left, w, h, color] of [[-5.8, 1.18, .83, 0xffeee1], [-4.45, .67, .64, 0xb8543f],
    [-3.67, .81, .76, 0x7f9faa], [-2.74, .53, .48, 0xf5dfbc]]) {
    f.piece(color, surface(14, 3, (u, v) => {
      const x = left + w * u, fold = Math.sin(u * 17 + v);
      return [x, sag(x) - h * (1 - v) + .017 * fold, .44 + .045 * fold + .085 * (1 - v)];
    }));
    for (const x of [left + .05, left + w - .05]) f.box(oak, x, sag(x), .45, .035, .086, .064);
  }
}

function farmhouse(s: Studio, print: Sheet) {
  const { body, front, back, ends, peak, finish } = building(s, print, 'Casale', 14, 8.5, 6.05, 0xf4be80);
  for (const i of [-2, -1, 0, 1, 2]) {
    windowBay(front, i * 2.71, 4.78, i === 2 ? -1 : i === -1 ? .79 : .16);
    if (i) windowBay(front, i * 2.71, 1.77, i === -2 ? -1 : .11);
  }
  for (const f of [back, ...ends]) for (const side of sides) {
    const x = side * (f === back ? 4 : 1.96);
    windowBay(f, x, 4.78, side > 0 ? .19 : -1);
    windowBay(f, x, 1.77, .09);
  }
  doors(front, 1.58, 2.12, oak);
  doors(back, 1.45, 2.19, 0x688679);
  front.piece(iron, new THREE.CircleGeometry(.8, 20, 0, Math.PI), 0, 2.27, .033);
  front.piece(cream, new THREE.RingGeometry(.79, .99, 20, 1, 0, Math.PI), 0, 2.27, .186);
  front.piece(cream, barrel(.79, .156, 20), 0, 2.27, .186);
  front.piece(cream, barrel(.99, -.186, 20), 0, 2.27);
  for (let i = 1; i < 8; i++) {
    const a = i * Math.PI / 8;
    front.piece(oak, new THREE.BoxGeometry(.8, .035, .04).rotateZ(a), .4 * Math.cos(a), 2.27 + .4 * Math.sin(a), .077);
  }
  for (const side of sides) front.box(cream, side * .89, 1.135, .092, .2, 2.27, .188);
  front.box(cream, 0, 3.18, .128, .235, .27, .136);
  laundry(front);
  body.box(0xe2b58c, -4.6, peak + .22, -.81, .72, 1.74, .64);
  body.box(clay, -4.6, peak + .96, -.81, .88, .132, .79);
  body.box(iron, -4.6, peak + 1.17, -.81, .55, .24, .5);
  body.box(clay, -4.6, peak + 1.34, -.81, .94, .13, .87);
  finish();
}

function grille(f: Face, x: number, y: number, w: number, h: number) {
  f.box(0x241d19, x, y, .034, w, h, .085);
  for (let i = -3; i <= 3; i++) f.box(0x6b5c4e, x + i * w / 8, y, .09, .034, h, .042);
  for (const side of sides) f.box(oak, x, y + side * h / 2, .079, w + .19, .115, .182, beam);
}

function stables(s: Studio, print: Sheet) {
  const { front, back, ends, finish } = building(s, print, 'Scuderia', 11.6, 7.2, 3.64, 0xdab48a, 1.18);
  doors(front, 2.67, 2.44, 0x9d7052);
  front.box(0xffffff, 0, 2.89, .072, 2.13, .53, .15, sign);
  for (const side of sides) {
    const x = 3.78 * side;
    grille(front, x, 1.98, 1.94, 1.29);
    front.box(oak, x, .68, .104, 1.94, 1.31, .104, boards);
    front.piece(walnut, new THREE.BoxGeometry(2.11, .135, .067).rotateZ(-side * .5), x, .68, .16, beam);
    for (const edge of sides) {
      front.box(walnut, x + edge * 1.05, 1.32, .091, .165, 2.64, .21);
      const post = x + edge * 1.75;
      front.box(oak, post, 1.76, .065, .184, 3.52, .21);
      front.piece(oak, new THREE.BoxGeometry(.137, 1.08, .137).rotateX(.88), post, 2.835, .52);
    }
    for (const y of [.21, 1.13]) front.box(iron, x + side * .67, y, .175, .62, .083, .044);
    front.box(iron, x - side * .95, 1.13, .195, .32, .081, .044);
    front.piece(iron, new THREE.TorusGeometry(.161, .029, 5, 16, 4.59).rotateZ(.85 * Math.PI), .67 * side, 1.65, .161);
    grille(back, x, 1.84, 1.52, 1.05);
  }
  for (const end of ends) grille(end, 0, 1.87, 1.84, 1.28);
  finish();
}

export function buildFarm(s: Studio, art: CommonSurfaces, height: (x: number, z: number) => number): void {
  const print = finishes(art, s.high);
  const site = (x: number, z: number, yaw = 0) => position(s, [x, height(x, z), z], 1, 1, yaw);
  farmhouse(site(31.25, 606), print);
  const shed = building(site(44.7, 611.5, -half), print, 'Fienile', 7.5, 5.8, 3.23, 0xe0a876);
  doors(shed.front, 3.06, 2.46, 0x799083);
  for (const end of shed.ends) grille(end, 0, 1.79, 1.36, .93);
  shed.finish();
  stables(site(-15, 703, half), print);
}
