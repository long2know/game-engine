import * as THREE from 'three';
import { brush } from '../../art';
import { line, oval, seed, wash, type Rect } from '../../museums-paint';
import { streetPanorama } from '../car-paint';
import type { Car, Kind } from './coach-build';
import { response } from './coach-response';

export const tile = {
  display: [0, 0, 1024, 144], route: [0, 144, 1024, 144],
  name: [0, 288, 664, 104], number: [664, 288, 360, 104],
  fabric: [0, 392, 256, 256], floor: [256, 392, 256, 256],
  vents: [512, 392, 256, 256], glass: [768, 392, 256, 256],
  console: [0, 648, 440, 120], exit: [440, 648, 268, 120], tray: [712, 648, 136, 120],
  button: [852, 648, 80, 80], white: [940, 656, 76, 104],
  cloth: [768, 392, 256, 92], tag: [768, 488, 72, 155], paper: [844, 488, 180, 155],
  lens: [852, 732, 80, 36],
} satisfies Record<string, Rect>;

const services = {
  bus: { name: 'ROMA   •   LINEA 40', led: '40   TERMINI', ink: '#a4202c', serial: 'RM  4062',
    stops: ['Termini', 'Argentina', 'Navona', 'Sassia', 'Chiesa Nuova', 'Venezia', 'Termini'] },
  metro: { name: 'METRO   B     •     ROMA', led: 'B   REBIBBIA', ink: '#175695', serial: 'MB  257',
    stops: ['Circo Massimo', 'Colosseo', 'Cavour', 'Termini', 'Castro Pretorio', 'Policlinico'] },
  express: { name: 'LEONARDO  EXPRESS', led: 'FIUMICINO   AEROPORTO', ink: '#086554', serial: 'ETR  416',
    stops: ['Roma Termini', 'Fiumicino Aeroporto'] },
};

function atlas(kind: Kind, high: boolean) {
  const { name, led, stops, ink, serial } = services[kind];
  const canvas = document.createElement('canvas'), random = seed(143);
  canvas.width = high ? 1024 : 768;
  canvas.height = high ? 768 : 576;
  const g = brush(canvas);
  g.scale(canvas.width / 1024, canvas.height / 768);
  g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1024, 768);
  function display(text: string) {
    g.fillStyle = '#101616'; g.fillRect(0, 0, 1024, 144);
    g.fillStyle = '#ffba44'; g.font = 'bold 112px monospace';
    g.fillText(text, 512, 79, 952);
    for (let i = 0; i < 1024; i += 6) {
      g.fillStyle = '#17120766'; g.fillRect(i, 0, 1.3, 144);
      if (i < 144) g.fillRect(0, i, 1024, 1.3);
    }
  }
  display(led);
  if (kind === 'express') {
    wash(g, 768, 392, 256, 92, ['#dddad3', '#fffdfa', '#ded9cc']);
    g.fillStyle = '#194838'; g.fillRect(768, 461, 256, 6);
    g.font = 'bold 22px sans-serif';
    g.fillText('Leonardo Express', 896, 428, 222);
    g.fillStyle = '#e8e2d2'; g.fillRect(768, 488, 72, 155);
    g.fillStyle = '#b75a2b'; g.fillRect(768, 488, 72, 27);
    g.fillStyle = '#1d2631'; g.font = 'bold 23px sans-serif'; g.fillText('FCO', 804, 536);
    for (let x = 775; x < 832; x += 2 + random() * 4) g.fillRect(x, 561, 1 + random() * 2, 58);
    wash(g, ...tile.paper, ['#aaa69c', '#e8e4d7', '#d8d9d3']);
    g.fillStyle = '#253445'; g.font = 'bold 29px serif'; g.fillText('Roma Oggi', 934, 510, 168);
    g.fillStyle = '#885042'; g.fillRect(850, 528, 167, 4);
    g.fillStyle = '#395969'; g.fillRect(850, 537, 77, 46);
    g.fillStyle = '#484339';
    for (let i = 0; i < 18; i++) {
      g.fillRect(936, 538 + 5 * i, 61 + random() * 19, 2);
      if (i > 10) g.fillRect(850, 538 + 5 * i, 59 + random() * 17, 2);
    }
  }

  g.fillStyle = '#f5f1e4'; g.fillRect(0, 144, 1024, 248);
  g.fillStyle = ink; g.fillRect(0, 144, 1024, 42); g.fillRect(0, 288, 664, 104);
  g.fillStyle = '#ffffff'; g.font = 'bold 29px sans-serif';
  g.fillText(name, 512, 166); g.font = 'bold 58px sans-serif'; g.fillText(name, 332, 344, 626);
  g.fillStyle = '#14232c'; g.font = 'bold 66px monospace'; g.fillText(serial, 844, 345, 319);
  const inset = stops.length === 2 ? 230 : 96;
  line(g, [[inset, 214], [1024 - inset, 214]], ink, 12);
  stops.forEach((stop, i) => {
    const x = inset + (1024 - 2 * inset) * i / (stops.length - 1);
    oval(g, x, 214, 16, 16, ink); oval(g, x, 214, 9, 9, '#fffefd');
    g.fillStyle = '#172330'; g.font = 'bold 29px sans-serif';
    g.fillText(stop, x, 260, 880 / stops.length);
  });

  g.fillStyle = '#b4babc'; g.fillRect(256, 392, 256, 256);
  for (let i = 0; i < 3100; i++) {
    g.fillStyle = i % 3 ? '#34404242' : '#fffef6aa';
    g.fillRect(256 + random() * 254, 392 + random() * 254, .6 + random() * 2, 1.4);
  }
  for (let i = 0; i < 37; i++) {
    const x = 272 + 209 * random(), y = 420 + 203 * random();
    line(g, [[x, y], [x + random() * 14, y + random() * 16]], '#47392947', .7 + 1.2 * random());
  }
  wash(g, 0, 392, 256, 256, ['#b0aa9a', '#dedbd7', '#f5f4eb', '#c5c3b7']);
  for (let y = 401; y < 644; y += 15) for (let x = 9; x < 253; x += 17) {
    const edge = (x + y) % 5 ? '#756e69' : '#f4deab';
    line(g, [[x - 6, y + 4], [x - 4, y - 3], [x + 4, y - 3], [x + 6, y + 4]], edge, 2.6);
    line(g, [[x - 2, y + 5], [x + 3, y + 5]], '#443949', 1.5);
  }
  for (let y = 393; y < 648; y += 2) line(g, [[0, y], [256, y]], '#111a3930', .92);
  for (const x of [6, 249]) line(g, [[x, 392], [x, 648]], '#3e373a', 2);
  g.fillStyle = '#142028'; g.fillRect(512, 392, 256, 256);
  for (let y = 397; y < 648; y += 16) wash(g, 512, y, 256, 8, ['#768287', '#313e43']);
  if (kind === 'bus') {
    g.save(); g.translate(768, 392); g.scale(.25, 1);
    streetPanorama(g);
    g.restore();
  }
  g.fillStyle = '#11212c'; g.fillRect(0, 648, 440, 120);
  for (const x of [72, 202]) {
    oval(g, x, 708, 50, 50, '#829495'); oval(g, x, 708, 46, 46, '#202328');
    for (let i = 0; i < 15; i++) {
      const a = i * .31 + 2.54;
      oval(g, x + 39 * Math.cos(a), 708 + 39 * Math.sin(a), 2, 3, '#f7e6bb');
    }
    line(g, [[x, 708], [x + (x > 80 ? 20 : -18), 680]], '#ff542e', 4);
  }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = ['#62c8c1', '#f6c364', '#47bb84', '#66a4c0'][i];
    g.fillRect(270, 666 + 24 * i, 30 + i * 30, 12);
  }
  g.fillStyle = '#146955'; g.fillRect(440, 648, 268, 120);
  g.fillStyle = '#ffffff'; g.font = 'bold 62px sans-serif'; g.fillText('USCITA', 574, 710);
  wash(g, 712, 648, 136, 120, ['#646765', '#9b9d98', '#b9b7b0', '#898a87']);
  wash(g, 719, 656, 122, 104, ['#212729', '#e1dfdc', '#bfc0bc', '#bbbdb8', '#848583']);
  wash(g, 767, 654, 26, 12, ['#353839', '#333737', '#9a9a95']);
  wash(g, 728, 672, 104, 79, ['#9b9992', '#cdc9c0', '#c6c6bf']);
  for (const x of [725, 835]) {
    wash(g, x - 4, 752, 8, 9, ['#353331', '#cdc8bc', '#45433e']);
    oval(g, x, 660, 2, 2, '#343532');
  }
  oval(g, 892, 688, 40, 40, '#262623');
  oval(g, 892, 688, 36, 36, '#a6b1af');
  oval(g, 892, 688, 32, 32, '#163827');
  oval(g, 892, 688, 29, 29, '#86b653');
  for (const d of [-1, 1]) {
    const x = 892 + 17 * d;
    line(g, [[x, 688], [892 + d * 4, 688]], '#173321', 4);
    line(g, [[x - 8 * d, 679], [x, 688], [x - 8 * d, 697]], '#173321', 4);
  }
  wash(g, ...tile.lens, ['#747975', '#e7e5d8', '#fffffe', '#fffef8', '#d0d4ca', '#77766b']);
  for (let x = 854; x < 930; x += 3) {
    g.fillStyle = '#3c414239'; g.fillRect(x, 732, .9, 36);
    g.fillStyle = '#ffffff68'; g.fillRect(x + .9, 732, .76, 36);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.name = name; map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 4;
  let shown = led;
  function headsign(text?: string) {
    if (!text || shown === text) return;
    display(text);
    shown = text;
    map.needsUpdate = true;
  }
  return { map, headsign };
}

export function finishes(c: Car) {
  const { map, headsign } = atlas(c.kind, c.high);
  const common = { map, side: THREE.DoubleSide, vertexColors: true };
  const paint = new THREE.MeshStandardMaterial({ ...common, name: 'Smalto', roughness: .52, metalness: .09 });
  const light = new THREE.MeshBasicMaterial({ ...common, name: 'Indicatori' });
  const glass = new THREE.MeshStandardMaterial({ ...common, name: 'Cristalli', roughness: .14, metalness: .18,
    transparent: true, depthWrite: false, opacity: .32, forceSinglePass: true });
  response(glass, c);
  response(paint, c);
  return { paint, light, glass, headsign };
}
