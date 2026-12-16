import * as THREE from 'three';
import type { Studio } from '../art';
import { plaque, workshop } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';

type Brush = CanvasRenderingContext2D;

function seed(value: number) {
  return () => ((value = Math.imul(value, 1664525) + 1013904223 >>> 0) / 4294967296);
}

// Periodic value noise, from broad bleached patches down to individual grains.
async function grain(c: Brush, random: () => number, strength: number, pause?: () => Promise<void>) {
  await pause?.();
  const n = c.canvas.width, image = c.getImageData(0, 0, n, n);
  const light = new Float32Array(n * n);
  for (let k = 4; k <= n; k *= 2) {
    const field = new Float32Array(k * k);
    for (let i = 0; i < field.length; i++) field[i] = (random() - .5) * strength;
    for (let y = 0; y < n; y++) {
      const t = y * k / n, v = t - Math.floor(t), a = Math.floor(t) * k, b = (a + k) % field.length;
      for (let x = 0; x < n; x++) {
        const s = x * k / n, i = Math.floor(s), u = s - i, j = (i + 1) % k;
        light[y * n + x] += (1 - v) * ((1 - u) * field[a + i] + u * field[a + j])
          + v * ((1 - u) * field[b + i] + u * field[b + j]);
      }
    }
    strength *= .93;
    if (n >= 512) await pause?.();
  }
  for (let i = 0; i < light.length; i++) {
    if (i && i % (512 * 512) === 0) await pause?.();
    const d = light[i] + 26 * (random() - .5);
    for (let j = 0; j < 3; j++) image.data[i * 4 + j] += d;
  }
  c.putImageData(image, 0, 0);
}

// Keep plaque's canvas and texture settings, but finish painting before exposing the material.
async function paint(name: string, n: number, draw: (c: Brush) => Promise<void>) {
  let context!: Brush;
  const m = plaque(`Palatino / ${name}`, n, n, c => { context = c; });
  await draw(context);
  return m;
}

async function tile(name: string, n: number, metres: number, draw: (c: Brush) => Promise<void>) {
  const m = await paint(name, n, draw);
  m.userData = { finish: 'plaster', metres };
  m.map!.wrapS = m.map!.wrapT = THREE.RepeatWrapping;
  m.roughness = .94;
  m.alphaTest = 0;
  return m;
}

async function laterizio(high: boolean, pause?: () => Promise<void>) {
  const random = seed(92), n = high ? 1024 : 512;
  const brick = await tile('opus latericium', n, 4.8, async c => {
    c.scale(n / 1024, n / 1024);
    c.fillStyle = '#be9c7e';
    c.fillRect(0, 0, 1024, 1024);
    const fired = ['#ad6549', '#a36550', '#b37759', '#945844', '#a05f44', '#986250', '#bd8161'];
    for (let j = 0; j < 64; j++) {
      const y = j * 16, start = -random() * 50;
      for (let x = start; x < 1024;) {
        const w = 34 + random() * 69;
        c.fillStyle = fired[Math.floor(random() * fired.length)];
        c.fillRect(x, y + 1, w - 1, 12.3 + random());
        c.fillStyle = '#502d2399';
        c.fillRect(x + 1, y + 13, w - 2, 1.8);
        for (let k = 0; k < 4; k++) {
          c.fillStyle = random() > .3 ? '#d6b49072' : '#41211875';
          c.fillRect(x + random() * w, y + random() * 13, 2 + random() * 9, 1 + random() * 3);
        }
        x += w;
      }
    }
    await grain(c, random, 23, pause);
  });
  brick.bumpMap = brick.map;
  brick.bumpScale = .026;
  return brick;
}

async function ground(art: CommonSurfaces, grass: boolean, pause?: () => Promise<void>) {
  const random = seed(grass ? 77 : 406);
  const n = grass ? 1024 : 512;
  const m = await tile(grass ? 'prato' : 'sterrato', n, grass ? 14 : 3.5, async c => {
    c.fillStyle = grass ? '#707c3d' : '#c5af8b';
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < n * 45; i++) {
      if (i && i % 8192 === 0) await pause?.();
      const x = n * random(), y = n * random(), r = random() * 2.4;
      c.fillStyle = random() > .56 ? '#fff3c94d' : '#37261444';
      c.fillRect(x, y, r, grass ? r * 2.4 : r * .77);
    }
    await grain(c, random, grass ? 24 : 20, pause);
  });
  m.userData.noShadow = true;
  m.bumpMap = art.plaster;
  m.bumpScale = grass ? .016 : .012;
  return m;
}

async function bark(pause?: () => Promise<void>) {
  const rand = seed(204);
  const m = await tile('corteccia', 256, 1, async c => {
    c.fillStyle = '#42352d'; c.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 28; j++) for (let y = -14; y < 256;) {
      const x = j * 9.2, h = 5 + rand() * 27;
      c.fillStyle = ['#805240', '#775242', '#5e4537', '#614136', '#75574a'][Math.floor(rand() * 5)];
      c.beginPath(); c.moveTo(x + 1, y); c.lineTo(x + 8, y - 1);
      c.lineTo(x + 9, y + h - 2); c.lineTo(x, y + h); c.fill();
      y += h + 1.4;
    }
    await grain(c, rand, 15, pause);
  });
  m.bumpMap = m.map;
  m.bumpScale = .011;
  return m;
}

async function scars(pause?: () => Promise<void>) {
  const rand = seed(180);
  const m = await paint('nucleo in cementizio', 512, async c => {
    c.fillStyle = '#96755e';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6100; i++) {
      const x = rand() * 512, y = rand() * 512, w = rand() * 12 + 2;
      c.fillStyle = ['#675042', '#b28971', '#c79d7a', '#896c55', '#986549'][i % 5];
      c.beginPath(); c.moveTo(x - 1, y); c.lineTo(x - w * .45, y - w * .31);
      c.lineTo(x + w * .52, y - w * .45); c.lineTo(x + w, y + w * .16); c.fill();
    }
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    for (const x of [128, 384]) for (const y of [128, 384]) {
      for (let i = 0; i < 9; i++) {
        const a = x + 146 * (rand() - .5), b = y + 136 * (rand() - .5);
        for (let j = 0; j < 45; j++)
          c.rect(a + 68 * (rand() - .5), b + 64 * (rand() - .5), 2 + 19 * rand(), 3 + 10 * rand());
      }
    }
    c.fill();
    await grain(c, rand, 32, pause);
  });
  m.bumpMap = m.map;
  m.bumpScale = .026;
  return m;
}

function fence() {
  const m = plaque('Palatino / cancellata', 512, 512, c => {
    for (let x = 32; x < 512; x += 64) {
      c.fillStyle = '#31332c'; c.fillRect(x - 6, 66, 12, 446);
      c.fillStyle = '#736450'; c.fillRect(x - 6, 66, 2, 446);
      c.fillStyle = '#483b2e';
      c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 15, 60); c.lineTo(x, 81); c.lineTo(x - 15, 60); c.fill();
    }
    c.fillStyle = '#302c24';
    for (const y of [122, 441]) c.fillRect(0, y, 512, 14);
  });
  m.map!.wrapS = THREE.RepeatWrapping;
  m.side = THREE.DoubleSide;
  return m;
}

// A tuft of stone pine, a cypress, roadside flowers, and a cascade of ivy.
async function plants(high: boolean, pause?: () => Promise<void>) {
  const n = high ? 1024 : 512, random = seed(1731);
  const leaves = await paint('macchia', n, async c => {
    c.scale(n / 1024, n / 1024);
    function dab(x: number, y: number, w: number, h: number, a: number, color: string) {
      c.fillStyle = color;
      c.beginPath(); c.ellipse(x, y, w, h, a, 0, 2 * Math.PI); c.fill();
    }
    const tones = ['#26321f', '#30412a', '#415330', '#556637', '#6a793f', '#829153', '#9ba755'];
    for (let t = 0; t < 2; t++) {
      for (let j = 0; j < 190; j++) {
        const a = random() * 2 * Math.PI, r = Math.sqrt(random());
        const u = r * Math.cos(a), v = r * Math.sin(a);
        const x = t * 512 + 256 + u * (t ? 175 : 205), y = 252 + v * (t ? 212 : 164);
        for (let i = 0; i < 74; i++) {
          const b = random() * 2 * Math.PI, d = random() * 35;
          const tone = Math.floor(1.7 + 2.5 * random() - 1.4 * v - .38 * Math.sin(b) - t);
          dab(x + d * Math.cos(b), y + d * Math.sin(b), 4 + random() * 7, 3 + random() * 3,
            t ? b / 4 + 1.38 : b, tones[Math.max(0, tone)]);
        }
        if ((j + 1) % 38 === 0) await pause?.();
      }
    }
    for (let i = 0; i < 165; i++) {
      const x = 58 + random() * 396, tip = x + random() * 96 - 48;
      const y = 546 + random() * 289 + Math.abs(x - 256) * .78;
      c.strokeStyle = ['#a9a45d', '#656828', '#81883c', '#596128'][i % 4];
      c.lineWidth = 1.8 + random() * 2;
      c.beginPath(); c.moveTo(x, 1018); c.quadraticCurveTo(x, y + 98, tip, y); c.stroke();
      if (i % 8 === 0) dab(tip, y, 9, 8, 0, i % 3 === 0 ? '#d94a26' : '#ffeab4');
    }
    for (let i = 0; i < 26; i++) {
      const x = 568 + random() * 394, h = 95 + 345 * random();
      for (let j = 0; j < h; j += 3)
        dab(x + Math.sin(j * .046) * 17 + random() * 30, 540 + j, 9, 7, random() * Math.PI,
          tones[Math.floor(random() * 4.7 + j / h)]);
    }
  });
  leaves.side = THREE.DoubleSide;
  leaves.alphaTest = .27;
  leaves.color.set('#687054');
  leaves.emissiveMap = leaves.map;
  leaves.emissive.setRGB(.6, .62, .45);
  leaves.userData = { finish: 'paint' };
  return leaves;
}

const labels = [
  ['PALATINO', 'Via di San Gregorio'],
  ['VIGNA BARBERINI', 'Belvedere  ·  Colosseo'],
  ['STADIO PALATINO', 'Palazzo di Domiziano'],
  ['DOMUS AUGUSTANA', 'Fontana delle Pelte'],
  ['DOMUS FLAVIA', 'Peristilio ottagonale'],
  ['HORTI FARNESIANI', 'Terrazza  ·  Foro Romano'],
  ['PALATINO', '↑   Stadio     ·     Orti Farnesiani   →'],
  ['HORTI PALATINI FARNESIORVM', ''],
];

function signage() {
  return plaque('Palatino / itinerari', 1024, 1024, c => {
    labels.forEach(([title, line], i) => {
      const x = i % 2 * 512, y = Math.floor(i / 2) * 256;
      c.fillStyle = line ? '#492d28' : '#dac19b';
      c.fillRect(x, y, 512, 256);
      c.fillStyle = line ? '#e8a06a' : '#604432';
      c.fillRect(x + 25, y + 32, 461, 4);
      c.fillRect(x + 25, y + 220, 461, 4);
      c.textAlign = 'center';
      c.font = 'bold 48px Georgia, serif';
      if (line) c.fillStyle = '#fff4da';
      c.fillText(title, x + 256, y + (line ? 113 : 146), 457);
      c.font = '34px sans-serif';
      c.fillText(line, x + 256, y + 180, 455);
    });
  });
}

export async function palatineWorks(studio: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  let serial = 0;
  const s: Studio = {
    ...studio,
    solid(id, ...args) { studio.solid(`Palatino / ${id} ${++serial}`, ...args); },
  };
  const { b, m } = workshop(s);
  const brick = await laterizio(s.high, pause);
  const soot = brick.clone();
  soot.color.set('#8e776e');
  await pause?.();
  const grass = await ground(art, true, pause);
  await pause?.();
  const gravel = await ground(art, false, pause);
  await pause?.();
  return {
    s, b, rand: seed(753), m: {
      ...m, brick, soot, grass, gravel, plants: await plants(s.high, pause), signs: signage(),
      earth: s.finish('plaster', '#9b775f'), bark: await bark(pause), needles: s.finish('cloth', '#405434'),
      grille: fence(), scars: await scars(pause),
      hedge: s.finish('plaster', '#48592a'), ochre: s.finish('plaster', '#cc8c54'), roof: s.finish('roof', '#994e38'),
      pitch: s.finish('paint', '#2d211e'), water: new THREE.MeshStandardMaterial({
        color: '#477c72', bumpMap: art.plaster, bumpScale: .033, roughness: .19, metalness: .26,
      }),
    },
  };
}

export type Works = Awaited<ReturnType<typeof palatineWorks>>;
