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

export function paint(name: string, high: boolean, w: number, h: number, draw: (c: Brush) => void) {
  const canvas = document.createElement('canvas'), scale = high ? 1 : .5;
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

function flecks(c: Brush, w: number, h: number, high: boolean) {
  const random = seed(493);
  for (let i = 0; i < (high ? 14500 : 4700); i++) {
    c.fillStyle = i % 2 ? '#271e1b29' : '#fffce843';
    c.fillRect(random() * w, random() * h, 1 + random() ** 6 * 5, 1 + random());
  }
}

// One eight-metre bay, including the platform coping. The tactile studs
// are in the diffuse map so they filter out smoothly down the platform.
export function paving(high: boolean, metro: boolean) {
  return paint('Banchina / pietra', high, 768, 896, c => {
    const random = seed(201);
    c.fillStyle = metro ? '#545153' : '#7e7b76';
    c.fillRect(0, 0, 768, 896);
    for (let y = 0; y < 896; y += 64) for (let x = 0; x < 768; x += 64) {
      c.fillStyle = metro ? '#a59e90' : '#cdc6b9';
      c.fillRect(x + 1, y + 1, 63, 63);
      c.fillStyle = `rgba(29,26,24,${random() * .18})`;
      c.fillRect(x + 1, y + 1, 63, 63);
      c.fillStyle = '#fff9e54c';
      c.fillRect(x + 1, y + 1, 63, 1);
    }
    c.fillStyle = '#ded8c6';
    c.fillRect(0, 0, 58, 896);
    c.fillStyle = '#47423b';
    c.fillRect(7, 0, 42, 896);
    c.fillStyle = '#f7bd2d';
    c.fillRect(9, 0, 38, 896);
    for (let y = 0; y < 896; y += 32) {
      c.fillStyle = '#59462f99';
      c.fillRect(9, y, 38, 1);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
        const x = 13 + 7.5 * i, v = 4 + y + j * 8;
        oval(c, x, v + 1, 2.35, 2.4, '#a96b13');
        oval(c, x, v, 2.2, 2, '#ffdb56');
      }
    }
    const shade = c.createLinearGradient(0, 0, 768, 0);
    for (const [u, color] of [[0, '#17141c61'], [.13, '#251a1818'], [.25, '#fffae528'],
      [.46, '#28222618'], [.71, '#fff9dc21'], [1, '#211e2396']] as const) shade.addColorStop(u, color);
    c.fillStyle = shade;
    c.fillRect(0, 0, 768, 896);
    wash(c, 0, 0, 768, 896, ['#18182339', '#ffffff00', '#ffffff13', '#ffffff00', '#18182339']);
    flecks(c, 768, 896, high);
  });
}

export function cladding(id: StationId, high: boolean) {
  return paint('Rivestimento / ceramica', high, 768, 384, c => {
    const random = seed(544), block = id === 'colosseo', tile = id === 'cavour';
    const w = block ? 96 : tile ? 32 : 64, h = tile ? 16 : 48;
    c.fillStyle = '#77716c';
    c.fillRect(0, 0, 768, 384);
    for (let y = 0; y < 384; y += h) {
      for (let x = block && y % 96 ? -w / 2 : 0; x < 768; x += w) {
        c.fillStyle = block ? '#e2c9a3' : tile ? '#e3e4cc' : '#e4e3db';
        c.fillRect(x + 1.4, y + 1.4, w - 1.4, h - 1.4);
        c.fillStyle = `rgba(57,42,26,${random() * .17})`;
        c.fillRect(x + 1.4, y + 1.4, w - 1.4, h - 1.4);
        c.fillStyle = '#fffbe683';
        c.fillRect(x + 2, y + 1, w - 3, 1.5);
      }
    }
    for (let i = 0; i < 630; i++) {
      c.fillStyle = '#5e41201a';
      c.fillRect(random() * 768, random() * 384, block ? random() * 38 : 1, block ? 1 : random() * 36);
    }
    wash(c, 0, 0, 768, 384, ['#171423ad', '#fffbeb0e', '#24243416', '#2f211d9e']);
    for (const x of [176, 592]) {
      const falloff = c.createRadialGradient(x, 92, 0, x, 92, 192);
      falloff.addColorStop(0, '#ffffe777');
      falloff.addColorStop(1, '#ffffe700');
      c.fillStyle = falloff;
      c.fillRect(0, 0, 768, 384);
    }
    flecks(c, 768, 384, high);
  });
}

export const artwork = {
  name: [0, 0, 1024, 160], direction: [1024, 0, 512, 160],
  exit: [0, 160, 1024, 160], roundel: [1024, 160, 256, 256], marker: [1280, 160, 256, 256],
  route: [0, 320, 1024, 224], title: [1024, 416, 512, 128],
  board: [0, 544, 768, 480], poster: [768, 544, 512, 480], tickets: [1280, 544, 256, 480],
} satisfies Record<string, Rect>;
export type Print = keyof typeof artwork;
export const sheetSize: [number, number] = [1536, 1024];
const white = '#fbfdf9', blue = '#064e9e', navy = '#102d52', black = '#131e2b', gold = '#ffce34';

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
    c.fillStyle = i % 2 ? '#344251' : '#172333';
    c.fillRect(10, y - h / 2, 748, h - 3);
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
      c.restore();
    }
    panel('name', metro ? blue : navy, () => {
      if (metro) {
        c.fillStyle = '#d82d24';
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
      }
      c.fillStyle = '#16222b';
      c.fillRect(14, 279, 97, 15);
      c.fillRect(20, 376, 216, 67);
      c.fillStyle = '#64ff94';
      c.fillRect(151, 282, 84, 9);
      c.fillRect(37, 374, 182, 5);
    });
  });
}
