import * as THREE from 'three';
import { brush } from '../../art';
import { line, oval, seed, wash, type Rect } from '../../museums-paint';
import type { Kind } from './coach-build';

export const tile = {
  display: [0, 0, 1024, 144], route: [0, 144, 1024, 144],
  name: [0, 288, 664, 104], number: [664, 288, 360, 104],
  fabric: [0, 392, 256, 256], floor: [256, 392, 256, 256],
  vents: [512, 392, 256, 256], glass: [768, 392, 256, 256],
  console: [0, 648, 440, 120], exit: [440, 648, 268, 120], white: [740, 672, 256, 72],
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
  canvas.width = high ? 1024 : 512;
  canvas.height = high ? 768 : 384;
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
  for (let y = 400; y < 644; y += 16) for (let x = 8; x < 256; x += 16) {
    const edge = (x + y) % 48 ? '#67738e' : '#a6b2bc';
    line(g, [[x - 5, y], [x, y + 4], [x + 5, y - 4]], edge, 3);
  }
  g.fillStyle = '#142028'; g.fillRect(512, 392, 256, 256);
  for (let y = 397; y < 648; y += 16) wash(g, 512, y, 256, 8, ['#768287', '#313e43']);
  wash(g, 768, 392, 256, 256, ['#254460', '#6c9eb2', '#c6e5e3', '#597f90']);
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
  const map = new THREE.CanvasTexture(canvas);
  map.name = name; map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 2;
  let shown = led;
  function headsign(text?: string) {
    if (!text || shown === text) return;
    display(text);
    shown = text;
    map.needsUpdate = true;
  }
  return { map, headsign };
}

export function finishes(kind: Kind, high: boolean) {
  const { map, headsign } = atlas(kind, high);
  const common = { map, side: THREE.DoubleSide, vertexColors: true };
  const paint = new THREE.MeshStandardMaterial({ ...common, name: 'Smalto', roughness: .52, metalness: .09 });
  const light = new THREE.MeshBasicMaterial({ ...common, name: 'Indicatori' });
  const glass = new THREE.MeshStandardMaterial({ ...common, name: 'Cristalli', roughness: .14, metalness: .18,
    transparent: true, depthWrite: false, opacity: .32, forceSinglePass: true });
  // A tinted reflection outside, but very little of the darker cabin reflected back at riders.
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float incidence = clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.);
      diffuseColor.a *= gl_FrontFacing ? 1. + 1.85 * pow(1. - incidence, 3.) : .28;
      #include <opaque_fragment>`);
  };
  return { paint, light, glass, headsign };
}
