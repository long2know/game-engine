import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import type { Studio } from './art';
import { inset } from './basilica-masonry';
import { plaque, point, relief, saint, sides, stem, up, workshop } from './piazza-stone';
import type { CommonSurfaces } from './surfaces';

const shops = ['CAFFÈ', 'LIBRERIA', 'GELATI', 'PANETTERIA', 'CARTOLERIA', 'ALIMENTARI'];
const stripes = ['#375849', '#923e33', '#bb8446', '#385263'];
export const print = { awning: 8, street: 12, anna: 16, keys: 17, leaves: 18, grate: 19, direction: 20, angelica: 26, edicola: 27 };

// Shop windows, striped canvas, marble tablets and the two faces of every
// fingerpost share one sheet. The lettering is part of the scene, not the HUD.
function cell(i: number): [number, number, number, number] {
  const x = i % 4 * 512, row = Math.floor(i / 4);
  if (i < print.awning) return [x, row * 512, 512, 512];
  if (i < print.direction) return [x, 1024 + (row - 2) * 256, 512, 256];
  return [x, 1792 + (row - 5) * 128, 512, 128];
}

export function transfers(high: boolean) {
  const size = high ? 2048 : 1024;
  const ink = plaque('Borgo / botteghe e toponomastica', size, size, c => {
    c.scale(size / 2048, size / 2048);
    function paint(i: number, draw: () => void) {
      const [x, y, w, h] = cell(i);
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      draw();
      c.restore();
    }
    function rect(fill: string, x: number, y: number, w: number, h: number) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    function text(label: string, x: number, y: number, width: number, font: number, fill: string) {
      c.fillStyle = fill;
      c.font = `bold ${font}px Georgia, serif`;
      c.textAlign = 'center';
      c.fillText(label, x, y, width);
    }
    for (let i = 0; i < 8; i++) paint(i, () => {
      const trim = ['#272d29', '#523732', '#314550', '#584431'][i % 4], gilt = '#dfbe85';
      rect('#2d231e', 0, 0, 512, 512);
      rect(trim, 10, 8, 492, 496);
      if (i >= shops.length) {
        for (const x of [21, 260]) for (const y of [108, 304]) {
          rect('#241f1c', x, y, 232, 188);
          rect('#9f7552', x + 6, y + 7, 222, 178);
          rect(trim, x + 10, y + 12, 212, 169);
          for (let j = 0; i === 6 && j < 15; j++) rect('#151615a0', x + 16, y + 22 + j * 10, 200, 5);
        }
        rect('#232628', 22, 18, 469, 76);
        for (let j = 0; j < 12; j++) rect('#827259', 38 + j * 38, 18, 5, 76);
        for (const x of [229, 283]) rect(gilt, x, 277, 7, 53);
        return;
      }
      rect(gilt, 13, 10, 486, 66);
      rect(trim, 17, 14, 478, 58);
      text(shops[i], 256, 60, 450, 48, '#f3deb0');
      const glass = c.createLinearGradient(0, 80, 0, 490);
      glass.addColorStop(0, '#161513');
      glass.addColorStop(.34, '#534335');
      glass.addColorStop(1, '#20242a');
      c.fillStyle = glass;
      c.fillRect(23, 89, 466, 396);
      for (const x of [78, 245, 414]) {
        const lamp = c.createRadialGradient(x, 124, 2, x, 124, 66);
        lamp.addColorStop(0, '#ffe3a3');
        lamp.addColorStop(1, '#da9b4900');
        c.fillStyle = lamp;
        c.fillRect(x - 70, 86, 140, 106);
      }
      for (const x of [28, 343]) for (const y of [238, 320, 402]) {
        rect('#aa8056', x, y, 143, 8);
        if (i === 0 || i === 2 || i === 3) {
          for (let j = 0; j < 3; j++) {
            const u = x + 24 + 47 * j;
            if (i === 0) {
              rect('#e1ccab', u - 17, y - 5, 34, 4);
              rect('#faf1da', u - 11, y - 25, 22, 19);
              rect('#e1ccab', u + 10, y - 21, 6, 10);
            } else {
              c.fillStyle = i === 3 ? '#d29d57' : ['#e7d98d', '#b4c783', '#da8a76'][j];
              c.beginPath();
              c.ellipse(u, y - 15, i === 3 ? 24 : 15, 15, -.31, 0, 2 * Math.PI);
              c.fill();
              rect('#ffebc361', u - 10, y - 24, 12, 4);
            }
          }
          continue;
        }
        for (let j = 0; j < 8; j++) {
          const h = 27 + (i * 27 + j * 7 + y) % 31;
          rect(['#ceb182', '#7f4132', '#5b7259', '#aa7a35', '#7c8180'][(x + i + y + j * 3) % 5],
            x + j * 18, y - h, 14, h);
          rect('#f5dba8', x + j * 18, y - h + 8, 14, 3);
        }
      }
      c.fillStyle = '#b3d9f119';
      c.beginPath();
      c.moveTo(23, 280); c.lineTo(489, 97); c.lineTo(489, 215); c.lineTo(23, 332); c.fill();
      for (const x of [165, 328]) rect(trim, x, 82, 18, 412);
      rect(trim, 14, 149, 480, 11);
      rect(trim, 14, 438, 480, 16);
      rect(gilt, 302, 274, 6, 66);
    });
    for (const [i, color] of stripes.entries()) paint(print.awning + i, () => {
      rect(color, 0, 0, 512, 256);
      for (let j = 0; j < 8; j++) rect('#f5e4be', j * 64 + 14, 0, i % 2 ? 33 : 5, 256);
      rect('#28181335', 0, 0, 512, 25);
      rect('#f5e4be', 0, 240, 512, 7);
    });
    [['VIA', 'DI PORTA ANGELICA'], ['PIAZZA', 'DEL RISORGIMENTO'], ['VIA', 'LEONE IV'],
      ['VIALE', 'VATICANO'], ['PORTA', "SANT'ANNA"]].forEach(([kind, name], i) => paint(print.street + i, () => {
      rect('#d9ceb6', 0, 0, 512, 256);
      rect('#897560', 11, 11, 490, 234);
      rect('#eee4cc', 16, 16, 480, 224);
      text(kind, 256, 82, 290, 48, '#774637');
      text(name, 256, 180, 450, 78, '#453e38');
      for (const x of [31, 475]) for (const y of [31, 218]) rect('#70533e', x, y, 7, 7);
    }));
    paint(print.keys, () => {
      c.translate(256, 128);
      c.scale(2, 1);
      c.fillStyle = '#863830';
      c.beginPath();
      c.moveTo(-93, -102); c.lineTo(93, -102); c.lineTo(86, 38);
      c.quadraticCurveTo(85, 93, 0, 118); c.quadraticCurveTo(-85, 93, -86, 38); c.fill();
      for (const side of sides) {
        c.save();
        c.rotate(.83 * side);
        c.fillStyle = c.strokeStyle = side < 0 ? '#e6c172' : '#efebd7';
        c.lineWidth = 8;
        c.beginPath(); c.arc(0, 68, 14, 0, 2 * Math.PI); c.stroke();
        c.fillRect(-5, -82, 10, 137);
        for (const y of [-79, -63]) c.fillRect(-side * 23, y, side * 24, 9);
        c.restore();
      }
      for (let j = 0; j < 4; j++) rect('#f1d79b', -9 - 5 * j, -92 + j * 12, 18 + 10 * j, 9);
    });
    paint(print.leaves, () => {
      let state = 1535;
      const rand = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < 1750; i++) {
        const a = 2 * Math.PI * rand(), r = Math.sqrt(rand());
        const x = r * Math.cos(a), y = r * Math.sin(a);
        c.fillStyle = ['#34462a', '#43542c', '#5b6938', '#707e42', '#819043'][Math.floor(1.5 - 1.45 * y + 2 * rand())];
        c.beginPath();
        c.ellipse(256 + 231 * x, 128 + 108 * y, 8 + 11 * rand(), 4 + 6 * rand(), a, 0, 2 * Math.PI);
        c.fill();
      }
    });
    paint(print.grate, () => {
      rect('#4e4841', 0, 0, 512, 256);
      for (const y of [12, 165]) for (let i = 0; i < 22; i++) rect('#212222', 17 + i * 22, y, 14, 76);
      text('S · P · Q · R', 256, 148, 330, 56, '#837969');
    });
    for (let i = 0; i < 6; i++) paint(print.direction + i, () => {
      rect('#f1e6ce', 0, 0, 512, 128);
      rect('#744734', 8, 8, 496, 112);
      text(i < 3 ? 'Musei Vaticani' : 'San Pietro', 307, 84, 366, 59, '#fff7de');
      c.translate(66, 64);
      c.rotate((i % 3 - 1) * Math.PI / 2);
      rect('#fff7de', -7, -29, 14, 65);
      c.beginPath();
      c.moveTo(-33, 3); c.lineTo(0, -35); c.lineTo(33, 3);
      c.lineWidth = 13;
      c.strokeStyle = '#fff7de';
      c.stroke();
    });
    paint(print.angelica, () => {
      rect('#e0d1b8', 0, 0, 512, 128);
      text('ANGELIS SVIS MANDAVIT DE TE', 256, 53, 480, 41, '#604a36');
      text('VT CVSTODIANT TE IN OMNIBVS VIIS TVIS', 256, 103, 492, 41, '#604a36');
    });
    paint(print.edicola, () => {
      rect('#20443d', 0, 0, 512, 128);
      text('E D I C O L A', 256, 74, 440, 67, '#fff5cf');
      text('PIAZZA DEL RISORGIMENTO', 256, 114, 433, 28, '#e1be82');
    });
  });
  ink.side = THREE.DoubleSide;
  ink.alphaTest = .48;
  return ink;
}

function brickwork() {
  const wall = plaque('Mura / laterizio', 1024, 1024, c => {
    c.fillStyle = '#b69e85';
    c.fillRect(0, 0, 1024, 1024);
    for (let row = 0; row < 64; row++) {
      const n = 12 + row * 7 % 9, pitch = 1024 / n;
      for (let j = -1; j < n; j++) {
        const x = (j + (row % 2) * .5) * pitch, y = row * 16;
        c.fillStyle = ['#a17d65', '#a3765c', '#ad866d', '#916c5b', '#b68c70', '#a57c69', '#9b765c']
          [Math.floor(3.5 + 3.49 * Math.sin((j + n) % n * 34.72 + row ** 2 * .39))];
        c.fillRect(x, y, pitch - 1.4, 14.6);
        c.fillStyle = '#533c2b50';
        c.fillRect(x, y + 12, pitch - 1, 2);
      }
    }
  });
  wall.map!.wrapS = wall.map!.wrapT = THREE.RepeatWrapping;
  wall.alphaTest = 0;
  wall.bumpMap = wall.map;
  wall.bumpScale = .023;
  wall.userData = { finish: 'plaster' };
  return wall;
}

export function district(s: Studio, art: CommonSurfaces) {
  const yard = workshop(s);
  const ink = transfers(s.high);
  const upper = new THREE.MeshStandardMaterial({ name: 'Borgo / palazzi', map: art.street, roughness: .86 });
  const panel = (index: number, at: Vec3, width: number, height: number, yaw: number, pitch = 0) => {
    const card = inset(new THREE.PlaneGeometry(width, height), ...cell(index), [2048, 2048]);
    yard.b.add(ink, card.rotateX(pitch).rotateY(yaw), at);
  };
  let serial = 0;
  const guard = (name: string, at: Vec3, size: Vec3, yaw = 0) => s.solid(`Borgo / ${name} ${++serial}`, at, size, yaw);
  return { ...yard, ink, panel, guard, upper, brick: brickwork(), tile: s.finish('roof'), glass: s.finish('glass', '#b59e74') };
}
export type District = ReturnType<typeof district>;

function front({ b, guard, panel }: District, [x, z]: Vec2, [endX, endZ]: Vec2) {
  const yaw = Math.atan2(z - endZ, endX - x), length = Math.hypot(endX - x, endZ - z);
  const p = point([x, 0, z], yaw);
  const box = (mat: THREE.Material, u: number, y: number, d: number, w: number, h: number, depth: number, id?: string) => {
    b.box(mat, p(u, y, d), [w, h, depth], 0, yaw);
    if (id) guard(id, p(u, y, d), [w, h, depth], yaw);
  };
  const card = (index: number, u: number, y: number, d: number, w: number, h: number, tilt = 0) =>
    panel(index, p(u, y, d), w, h, yaw, tilt);
  return { p, box, card, yaw, length };
}

function santAnna({ b, m, tile, guard }: District, { p, box, yaw, card }: ReturnType<typeof front>, u: number) {
  // The church is seen down a short court through the closed iron gates.
  box(m.sand, u, -.09, -10, 15, .18, 20);
  box(m.sand, u, 6.45, -20, 19, 12.9, 5);
  box(m.pale, u, 12.83, -17.2, 14, .58, .96);
  relief(b, m.pale, p(u, 13.09, -17.55), [[-7, 0], [0, 2.68], [7, 0]], .81, yaw);
  relief(b, tile, p(u, 13.44, -16.73), [[-5.7, 0], [0, 1.91], [5.7, 0]], .06, yaw);
  box(m.pale, u, 3.35, -17.16, 4.53, 6.7, 1.08);
  card(7, u, 3.04, -16.6, 3.42, 6.08);
  box(m.iron, u, 9.77, -17.46, 3.38, 3.98, .17);
  box(m.pale, u, 9.77, -17.31, .16, 3.98, .22);
  for (const y of [8.98, 10.49]) box(m.pale, u, y, -17.32, 3.38, .15, .21);
  b.add(m.pale, new THREE.CircleGeometry(1, 32).scale(.89, 1.21, 1).rotateY(yaw), p(u, 14.08, -16.61));
  b.add(tile, new THREE.CircleGeometry(1, 32).scale(.71, .99, 1).rotateY(yaw), p(u, 14.08, -16.57));
  for (const side of sides) {
    box(m.sand, u + side * 7, 4.4, -9.5, 1, 8.8, 18.5);
    for (const dx of [3.24, 5.32]) {
      const x = u + side * dx;
      stem(b, m.pale, p(x, .5, -17.06), p(x, 12, -17.06), .52, .41, 10);
      for (const y of [.55, 12.08]) box(m.pale, x, y, -17.09, 1.4, 1.1, 1.4);
    }
    const bell = u + side * 7.49;
    box(m.pale, bell, 14.35, -18.38, 3.6, 4.2, 2.8);
    box(m.iron, bell, 14.24, -16.95, 1.93, 1.68, .11);
    b.add(m.iron, new THREE.CircleGeometry(.965, 16).rotateY(yaw), p(bell, 15.08, -16.87));
    box(m.limestone, bell, 16.46, -18.38, 4, .38, 3.3);
    b.turned(tile, p(bell, 16.58, -18.38), up,
      [[1.51, 0], [1.65, .24], [1.55, .96], [1.21, 1.39], [.52, 1.82], [.17, 2.47], [0, 2.61]], 12);
    box(m.iron, bell, 19.63, -18.38, .13, 1.39, .13);
    box(m.iron, bell, 19.83, -18.38, .79, .13, .13);
    const pier = u + side * 6.39;
    box(m.limestone, pier, 3.75, -.39, 2.18, 7.5, 2.53, 'Sant’Anna pier');
    for (const y of [.57, 5.74, 7.37]) box(m.pale, pier, y, -.39, 2.53, .51, 2.86);
    b.turned(m.limestone, p(pier, 7.61, -.39), up, [[.61, 0], [.61, .3], [.32, .42], [.57, .89], [0, 1.61]], 10);
    card(side < 0 ? print.anna : print.keys, pier, 3.96, .89, 1.91, side < 0 ? .94 : 2.13);
  }
  guard('Porta Sant’Anna', p(u, 2.24, -.06), [10.62, 4.48, .12], yaw);
  for (let i = -22; i <= 22; i++) {
    const h = 4.33 + .97 * Math.cos(i * .071);
    box(m.iron, u + i * .238, h / 2, -.06, i % 11 ? .049 : .124, h, .12);
    b.cylinder(m.gold, p(u + i * .238, h + .08, -.06), .01, .21, up, 5, .073);
  }
  for (const y of [.21, .66, 3.73, 4.16]) box(m.iron, u, y, -.05, 10.73, .084, .14);
}

// The old Porta Angelica is gone. Its inscription, two angels and the
// weathered shield survive as fragments set into the wall by the piazza.
export function angelica(q: District, a: Vec2, end: Vec2) {
  const { p, yaw, box, card, length } = front(q, a, end);
  const { b, m } = q, u = length * .75;
  box(m.limestone, u, 7.29, .14, 9.12, 1.14, .42);
  card(print.angelica, u, 7.29, .36, 8.87, 1);
  box(m.limestone, u, 5.29, .18, 2.18, 2.58, .45);
  relief(b, m.pale, p(u, 4.15, .41), [[-.89, 2.05], [.89, 2.05], [.72, .57], [0, 0], [-.72, .57]], .2, yaw);
  for (const side of sides) {
    const x = u + side * 2.94;
    box(m.limestone, x, 4.04, .36, 2.1, .28, .95);
    for (const wing of sides) {
      relief(b, m.limestone, p(x, 5.27, .074), [[0, .36], [wing * .69, .99], [wing * 1.32, 1.17],
        [wing * .92, .61], [wing * .61, .07], [wing * .31, -.21]], .19, yaw);
    }
    saint(q, p(x, 4.17, .56), 2.35, yaw - side * .31, side < 0 ? 4 : 2);
  }
}

export function wall(q: District, a: Vec2, end: Vec2, h: number, tablet?: number, gate?: number) {
  const f = front(q, a, end);
  const { p, box, card, yaw, length } = f, { m, b, guard } = q;
  function span(start: number, stop: number) {
    const mid = (start + stop) / 2, w = stop - start;
    b.box(q.brick, p(mid, h / 2, -1.1), [w, h, 2.2], 0, yaw, [w / 6, h / 6]);
    guard('Mura Vaticane', p(mid, h / 2, -1.04), [w, h, 2.32], yaw);
    box(m.sand, mid, .48, -.09, w, .96, .42);
    for (const y of [1.01, h * .67, h]) box(m.limestone, mid, y, -.97, w, .24, y < 2 ? 2.24 : 2.61);
    const count = Math.round(w / 18);
    for (let i = 0; i < count; i++) {
      const x = start + (i + .5) * w / count;
      box(m.sand, x, h * .33, .19, 1.44, h * .66, .51, 'Masonry spur');
      box(m.limestone, x, h * .66, .22, 1.7, .31, .72);
      box(m.iron, x, h * .84, .02, .25, .91, .08);
      box(m.limestone, x, h * .84 - .51, .08, .55, .15, .31);
      if (i % 3 === 1) {
        box(m.limestone, x, 4.96, .48, 1.19, 1.75, .14);
        card(print.keys, x, 4.96, .56, 1.1, 1.37);
      }
      if (i % 2 === 0 && count > 1) {
        for (let j = 0; j < 4; j++) card(print.leaves, x + j * 1.15, h + 1.12 * Math.sin(i + j), -.49, 4.72, 3.1);
      }
    }
  }
  if (gate !== undefined) {
    span(0, gate - 7); span(gate + 7, length);
    santAnna(q, f, gate);
  } else span(0, length);
  if (tablet !== undefined) {
    box(m.limestone, 3, 2.87, .056, 2.28, 1.07, .16);
    card(print.street + tablet, 3, 2.87, .15, 2.19, 1);
  }
}

export function palazzi(q: District, a: Vec2, end: Vec2) {
  const { length, p, yaw, box, card } = front(q, a, end);
  const { b, m, tile } = q;
  const houses = Math.max(1, Math.round(length / 19)), unit = length / houses;
  const seed = Math.floor(a[0] + a[1]);
  for (let j = 0; j < houses; j++) {
    const id = j + seed, style = id % 3, u = unit * (j + .5);
    const height = [16.8, 18, 20.5][style] + 1.19 * Math.sin(id * 8.52);
    box(m.sand, u, height / 2, -3.45, unit, height, 6.9);
    q.guard('Palazzo', p(u, height / 2, -3.39), [unit, height, 7.02], yaw);
    box(m.limestone, u, 4.29, .068, unit, .35, .78);
    box(m.limestone, u, height + .21, -3.11, unit, .45, 7.63);
    box(tile, u, height + .68, -3.1, unit, .53, 7.4);
    box(m.sand, u + unit * .25, height + 1.4, -2.4, .94, 1.39, 1.27);
    box(tile, u + unit * .25, height + 2.16, -2.4, 1.21, .24, 1.53);
    const panels = style === 1 ? 2 : 1;
    for (let k = 0; k < panels; k++) {
      const w = unit / panels, x = u + (k - (panels - 1) / 2) * w;
      const face = inset(new THREE.PlaneGeometry(w, height - 4.34), 6 + 512 * style, 6, 500, 522, [1536, 960]);
      b.add(q.upper, face.rotateY(yaw), p(x, (height + 4.34) / 2, .03));
    }
    for (const side of sides) {
      box(m.limestone, u + side * (unit / 2 - .23), height / 2, .028, .46, height, .32);
      if (style === 1) continue;
      const x = u + side * unit * (style ? .257 : .12);
      box(m.limestone, x, 4.76, .57, 2.76, .23, 1.23);
      box(m.iron, x, 5.77, 1.13, 2.71, .096, .09);
      for (let k = -4; k <= 4; k++) box(m.iron, x + k * .326, 5.27, 1.13, .047, 1.03, .051);
      for (const sign of sides) box(m.iron, x + sign * 1.3, 5.77, .57, .06, .096, 1.13);
      if (id % 2) card(print.leaves, x, 5.45, .81, 2.18, .88);
    }
    if (id % 2 === 0 && length > 32) {
      const pot = p(u, 0, .83);
      b.turned(tile, pot, up, [[.39, 0], [.49, .81], [.56, .84], [.56, 1], [0, 1]], 12);
      q.guard('Orcio', p(u, .5, .83), [1.12, 1, 1.12], yaw);
      stem(b, m.iron, pot, p(u, 1.63, .83), .065);
      for (let i = 0; i < 4; i++) q.panel(print.leaves, p(u, 1.72, .83), 1.33, 1.23, yaw + i * Math.PI / 4);
    }
    const bays = Math.round(unit / 4.1), pitch = unit / bays;
    for (let i = 0; i < bays; i++) {
      const x = u + (i - (bays - 1) / 2) * pitch;
      const door = i === id % bays || (i + id) % 5 === 0;
      const shop = door ? 6 + (i + id) % 2 : (Math.floor(i / 2) + id) % shops.length;
      box(m.limestone, x, 2.06, .036, pitch - .38, 4.12, .126);
      card(shop, x, 2.02, .114, pitch - .68, 3.97);
      if (door || (id + i) % 4 === 0) continue;
      card(print.awning + id % stripes.length, x, 3.55, .94, pitch - .32, 1.79, -1.22);
      box(id % 2 ? tile : m.iron, x, 3.08, 1.77, pitch - .32, .35, .08);
      const [left, top] = cell(shop);
      const name = inset(new THREE.PlaneGeometry(pitch - .52, .32), left + 12, top + 9, 488, 68, [2048, 2048]);
      b.add(q.ink, name.rotateY(yaw), p(x, 3.08, 1.818));
      for (const side of sides) {
        const offset = x + side * (pitch / 2 - .32);
        stem(b, m.iron, p(offset, 2.78, .11), p(offset, 3.24, 1.74), .027, .027, 4);
      }
    }
  }
}
