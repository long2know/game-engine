import * as THREE from 'three';
import { brush } from '../../art';
import { line, oval, seed, wash, type Brush, type Rect } from '../../museums-paint';

export const stops = {
  colosseo: { name: 'Colosseo', exit: 'Piazza del Colosseo  ·  Fori Imperiali', track: 'B', accent: 0xb95738 },
  cavour: { name: 'Cavour', exit: 'Via Cavour  ·  Rione Monti', track: 'B', accent: 0x33847c },
  'termini-metro': { name: 'Termini', exit: 'Leonardo Express  ·  Bus 40', track: 'B', accent: 0xd95228 },
  termini: { name: 'Roma Termini', exit: 'Metro B / B1     ·     Bus 40', track: '24', accent: 0x22568a },
  fiumicino: { name: 'Fiumicino Aeroporto', exit: 'Partenze  /  Departures', track: '2', accent: 0x137796 },
};
export type StationId = keyof typeof stops;

export function paint(name: string, high: boolean, w: number, h: number, draw: (c: Brush) => void, lowScale = .5) {
  const canvas = document.createElement('canvas'), scale = high ? 1 : lowScale;
  canvas.width = w * scale;
  canvas.height = h * scale;
  const c = brush(canvas);
  c.scale(scale, scale);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  draw(c);
  const map = new THREE.CanvasTexture(canvas);
  map.name = name;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 4;
  return map;
}

function particles() {
  const tile = document.createElement('canvas'), random = seed(493);
  tile.width = tile.height = 128;
  const pen = brush(tile), image = pen.createImageData(128, 128);
  for (let i = 0; i < image.data.length; i += 4) {
    const light = random() > .5;
    image.data[i] = light ? 250 : 41;
    image.data[i + 1] = light ? 246 : 33;
    image.data[i + 2] = light ? 227 : 29;
    image.data[i + 3] = random() ** 2 * 255;
  }
  pen.putImageData(image, 0, 0);
  return tile;
}

// Stretching the grains along one axis gives a brushed or sawn finish.
let speckle: HTMLCanvasElement | undefined;
export function grain(c: Brush, w: number, h: number, strength: number, sx = 1, sy = sx) {
  c.save();
  c.globalAlpha = strength / 255;
  c.scale(sx, sy);
  c.fillStyle = c.createPattern(speckle ??= particles(), 'repeat')!;
  c.fillRect(0, 0, w / sx, h / sy);
  c.restore();
}

export const artwork = {
  name: [0, 0, 1024, 160], direction: [1024, 0, 512, 160],
  exit: [0, 160, 1024, 160], roundel: [1024, 160, 256, 256], marker: [1280, 160, 256, 256],
  route: [0, 320, 1024, 224], title: [1024, 416, 512, 128],
  board: [0, 544, 768, 480], poster: [768, 544, 512, 480], tickets: [1280, 544, 256, 480],
} satisfies Record<string, Rect>;
export type Print = keyof typeof artwork;
export const sheetSize: [number, number] = [1536, 1024];
const white = '#fbfdf9', blue = '#195599', navy = '#143659', black = '#162332', gold = '#ffd04a';

function text(c: Brush, label: string, x: number, y: number, size: number, w: number, color = white) {
  c.font = `bold ${size}px Arial, sans-serif`;
  c.fillStyle = color;
  c.fillText(label, x, y, w);
}

function flight(c: Brush, x: number, y: number, scale: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  line(c, [[0, -58], [6, -49], [7, -16], [52, 10], [52, 20], [7, 6], [6, 36], [22, 48],
    [22, 54], [0, 48], [-22, 54], [-22, 48], [-6, 36], [-7, 6], [-52, 20], [-52, 10],
    [-7, -16], [-6, -49]], color, 2, color);
  c.restore();
}

function itinerary(c: Brush, id: StationId) {
  const metro = stops[id].track === 'B';
  const names = metro ? ['Termini', 'Cavour', 'Colosseo'] : ['Fiumicino Aeroporto', 'Roma Termini'];
  text(c, metro ? 'METRO   B / B1' : 'LEONARDO  EXPRESS', 173, 35, 31, 300, navy);
  text(c, metro ? 'Roma   •   Linea B / B1' : '32 min   •   non stop', 852, 35, 31, 300, navy);
  line(c, [[43, 116], [981, 116]], metro ? blue : '#017c65', 15);
  names.forEach((name, i) => {
    const here = name === stops[id].name, x = metro ? 128 + 384 * i : 181 + i * 662;
    oval(c, x, 116, here ? 27 : 17, here ? 27 : 17, here ? '#ca361c' : navy);
    oval(c, x, 116, 9, 9, white);
    text(c, name, x, 176, metro ? 43 : 37, metro ? 223 : 326, here ? '#b52b20' : navy);
  });
}

function connections(c: Brush, air: boolean) {
  const rows = air ? [
    ['T1', 'Terminal 1', 'Partenze'], ['T3', 'Terminal 3', 'Partenze'],
    ['T1 · T3', 'Arrivi', 'Arrivals'], ['LE', 'Roma Termini', '32 min'],
  ] : [
    ['B / B1', 'Colosseo ↔ Termini', 'via Cavour'], ['40', 'Termini via Sassia', 'Bus'],
    ['LE', 'Fiumicino Aeroporto', '32 min'],
  ];
  c.fillStyle = air ? gold : blue;
  c.fillRect(0, 0, 768, 82);
  if (air) flight(c, 50, 40, .55, black);
  text(c, air ? 'Fiumicino    •    Aeroporto' : 'Roma Termini    •    Collegamenti', 384, 44, 45, 661, air ? black : white);
  c.textAlign = 'left';
  rows.forEach(([code, route, info], i) => {
    const h = 384 / rows.length, y = 89 + h * i + h / 2;
    const top = y - h / 2;
    wash(c, 10, top, 748, h - 3, i % 2 ? ['#222d38', '#384956', '#27333e'] : ['#101923', '#1b2a38', '#14202b']);
    c.fillStyle = '#b3c4cf48';
    c.fillRect(10, top, 748, 1.6);
    c.fillStyle = '#02070c88';
    for (const x of [149, 561]) c.fillRect(x, top + 6, 1.5, h - 16);
    text(c, code, 28, y, 47, 113, gold);
    text(c, route, 167, y, 45, 377);
    text(c, info, 584, y, 38, 154, air ? white : '#ffb846');
  });
}

function poster(c: Brush, id: StationId) {
  const air = id === 'fiumicino', monti = id === 'cavour';
  wash(c, 0, 0, 512, 480, [monti ? '#126664' : '#164573', '#94c8be', '#ffe19b']);
  oval(c, 356, 123, 83, 83, '#ffd25e');
  if (air) {
    c.save();
    c.translate(243, 185);
    c.rotate(.96);
    flight(c, 0, 0, 2.5, white);
    c.restore();
    line(c, [[0, 366], [177, 241]], white, 7);
  } else if (monti) {
    for (let i = 0; i < 7; i++) {
      const y = 200 + Math.sin(i * 2) * 43;
      c.fillStyle = ['#b95134', '#e79546', '#8d4130'][i % 3];
      c.fillRect(i * 75, y, 75, 190);
      c.fillStyle = '#263f42';
      for (const x of [10, 41]) c.fillRect(i * 75 + x, y + 24, 17, 49);
    }
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#f8c181' : '#ffe5aa';
      c.fillRect(219 - i * 22, 266 + i * 12, 74 + i * 44, 12);
    }
  } else {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) {
      if (j === 0 && i > 6) continue;
      const x = i * 44 - 8, y = 79 + j * 94 + (i - 5) ** 2 * .8;
      c.fillStyle = j % 2 ? '#e3995d' : '#fac785';
      c.fillRect(x, y, 45, 112);
      c.fillStyle = '#8b422e';
      c.fillRect(x, y, 44, 6);
      oval(c, x + 22, y + 47, 14, 21, '#833d2f');
      c.fillRect(x + 8, y + 47, 28, 37);
      c.fillStyle = '#402e36';
      c.fillRect(x + 8, y + 47, 16, 37);
    }
  }
  c.fillStyle = '#112d40';
  c.fillRect(0, 371, 512, 109);
  text(c, air ? 'F C O    •    R O M A' : monti ? 'R I O N E    M O N T I' : 'R O M A', 256, 429, 62, 457, '#ffe6b7');
  for (let i = 0; i < 512; i += 8) {
    c.fillStyle = '#27110a32';
    c.fillRect(i, 0, 1, 370);
    if (i < 370) c.fillRect(0, i, 512, 1);
  }
}

function laminate(c: Brush, key: Print, w: number, h: number, metro: boolean) {
  const board = key === 'board' || key === 'tickets';
  const light = c.createLinearGradient(0, 0, .18 * h, h);
  light.addColorStop(0, '#06101f66');
  light.addColorStop(.11, metro ? '#fff6da20' : '#ccedf82d');
  light.addColorStop(.33, '#d3eaff0a');
  light.addColorStop(.79, '#090e1b0c');
  light.addColorStop(1, '#0a131d45');
  c.fillStyle = light;
  c.fillRect(0, 0, w, h);
  if (key === 'roundel') return;
  const random = seed(79 + w + h);
  if (board) {
    c.fillStyle = '#09111c1a';
    for (let y = 85; y < h; y += 3) c.fillRect(0, y, w, .85);
  }
  const reflection = c.createLinearGradient(0, 0, w, .29 * w);
  for (let i = 0; i <= 8; i++) {
    reflection.addColorStop(i / 8, i % 2 ? '#e7f6ff12' : '#d5e7fa00');
  }
  c.fillStyle = reflection;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 75; i++) {
    const x = random() * w, y = h - 3 - random() ** 3 * (h - 6);
    line(c, [[x, y], [x + random() ** 3 * 29, y - random() * 3]], i % 3 ? '#eee4cd20' : '#2124313b', .6);
  }
  c.lineWidth = 4;
  c.strokeStyle = '#111923ac';
  c.strokeRect(4, 4, w - 8, h - 8);
  c.lineWidth = 1.4;
  c.strokeStyle = '#efe9d470';
  c.strokeRect(6, 6, w - 12, h - 12);
  for (const x of [11, w - 11]) for (const y of [11, h - 11]) {
    oval(c, x, y + .6, 3.5, 3.6, '#081017a8');
    oval(c, x, y, 2.5, 2.5, '#9aa4ac');
    oval(c, x - .5, y - 1.4, 1.7, .6, '#fffbf2');
    line(c, [[x - 1, y + 1], [x + 1, y - 1]], '#23313b', 1.1);
  }
}

export function stationPrint(id: StationId, high: boolean) {
  const { name, exit, track } = stops[id], metro = track === 'B', air = id === 'fiumicino';
  return paint(`${name} / indicazioni`, high, ...sheetSize, c => {
    function panel(key: Print, color: string, draw: () => void) {
      const [x, y, w, h] = artwork[key];
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      draw();
      laminate(c, key, w, h, metro);
      c.restore();
    }
    panel('name', metro ? blue : navy, () => {
      if (metro) {
        c.fillStyle = '#c93429';
        c.fillRect(13, 13, 134, 134);
        text(c, 'M', 80, 88, 123, 117);
        oval(c, 939, 80, 59, 59, white);
        text(c, 'B', 940, 86, 96, 93, blue);
      }
      text(c, name, 512, 85, metro ? 118 : 104, metro ? 671 : 951);
    });
    panel('direction', navy, () => {
      c.fillStyle = metro ? blue : '#eaf3fc';
      c.fillRect(10, 10, 133, 140);
      text(c, track, 77, 89, 111, 119, metro ? white : navy);
      text(c, metro ? 'B / B1   •   via Cavour' : 'Leonardo Express   •   32 min', 326, 46, 34, 330, gold);
      text(c, metro ? 'Colosseo ↔ Termini' : 'Termini ↔ Fiumicino', 326, 105, 52, 337);
    });
    panel('exit', air ? gold : black, () => {
      const ink = air ? black : gold;
      line(c, [[79, 128], [79, 32]], ink, 17);
      line(c, [[30, 80], [79, 31], [128, 80]], ink, 17);
      if (air) flight(c, 215, 80, 1, black);
      text(c, air ? 'T1   T3' : id === 'termini-metro' ? 'Treni' : metro ? 'Uscita' : 'Galleria', air ? 416 : 301, 84, 85, 280, ink);
      text(c, exit, air ? 787 : 737, 84, 45, air ? 405 : 521, air ? black : white);
    });
    panel('roundel', white, () => {
      oval(c, 128, 128, 115, 115, metro ? '#ca2d28' : navy);
      if (metro) text(c, 'M', 128, 142, 187, 173);
      else flight(c, 128, 125, 1.6, gold);
    });
    panel('route', white, () => itinerary(c, id));
    panel('board', black, () => connections(c, air));
    panel('poster', navy, () => poster(c, id));
    panel('marker', air ? gold : metro ? blue : navy, () => {
      if (air) flight(c, 128, 130, 1.75, black);
      else text(c, track, 128, 139, 195, 221);
    });
    panel('title', navy, () => {
      text(c, air ? 'LEONARDO DA VINCI   •   FCO' : metro ? 'METROPOLITANA' : 'R O M A    T E R M I N I', 256, 67, 57, 476);
    });
    panel('tickets', '#41586a', () => {
      text(c, 'BIGLIETTI', 128, 31, 35, 225);
      c.fillStyle = '#142339';
      c.fillRect(17, 61, 222, 184);
      wash(c, 26, 70, 204, 165, ['#387cbd', '#8dcbe6']);
      text(c, 'Tickets', 128, 107, 35, 173);
      for (const x of [38, 132]) for (const y of [144, 186]) {
        c.fillStyle = x === 38 ? '#e5ebeb' : '#e5a63d';
        c.fillRect(x, y, 86, 32);
        text(c, x === 38 ? y === 144 ? 'IT' : 'FR' : y === 144 ? 'EN' : 'ES', x + 43, y + 17, 18, 54, navy);
      }
      c.fillStyle = '#16222b';
      c.fillRect(14, 279, 97, 15);
      c.fillRect(20, 376, 216, 67);
      c.fillStyle = '#64ff94';
      c.fillRect(151, 282, 84, 9);
      c.fillRect(37, 374, 182, 5);
      text(c, '€', 65, 322, 28, 57);
      text(c, 'CARTE', 193, 322, 18, 72);
      wash(c, 20, 426, 216, 17, ['#8e9ba0', '#4b585e', '#242c31']);
    });
    grain(c, ...sheetSize, 12);
  }, 1);
}
