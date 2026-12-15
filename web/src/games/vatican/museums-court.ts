import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import { brush, type Studio } from './art';
import { type Brush, type Rect, line, oval, seed, wash } from './museums-paint';

const panels = {
  arcade: [0, 0, 256, 256], shutters: [256, 0, 192, 256], flowers: [448, 0, 192, 256],
  cypress: [640, 0, 128, 256], pine: [0, 256, 384, 256], roses: [384, 256, 384, 128], box: [384, 384, 384, 128],
} satisfies Record<string, Rect>;
type Panel = keyof typeof panels;

function arcade(g: Brush) {
  g.beginPath();
  g.arc(128, 116, 99, Math.PI, 2 * Math.PI);
  g.lineTo(227, 254);
  g.lineTo(29, 254);
  g.closePath();
  g.fillStyle = '#513725';
  g.fill();
  g.save();
  g.clip();
  wash(g, 0, 32, 256, 228, ['#261d1a', '#77513b', '#392820', '#b58253']);
  for (const x of [67, 127, 187]) {
    oval(g, x, 133, 24, 41, '#221f1c');
    g.fillStyle = '#221f1c';
    g.fillRect(x - 24, 130, 48, 80);
    for (let j = -2; j <= 2; j++)
      line(g, [[x + 9 * j, 128], [x + 9 * j, 209]], '#5e4840', 2);
  }
  for (let i = 0; i < 7; i++) line(g, [[86 + 14 * i, 211], [30 + 33 * i, 256]], '#4f3427', 1.5);
  g.restore();
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * (1 + i / 15), b = a + Math.PI / 15;
    const r = i === 7 ? 115 : 106;
    g.beginPath();
    g.arc(128, 116, r, a, b);
    g.arc(128, 116, 86, b, a, true);
    g.fillStyle = ['#d5b78d', '#ecce9e', '#e7c9a0'][i % 3];
    g.fill();
    g.strokeStyle = '#755336';
    g.stroke();
  }
  for (const x of [20, 215]) {
    wash(g, x, 111, 21, 140, ['#8b6344', '#fee1b4', '#c8ab85']);
    for (const y of [112, 238]) {
      g.fillStyle = '#9b754e';
      g.fillRect(x - 9, y, 39, 14);
      g.fillStyle = '#f2dfc2';
      g.fillRect(x - 10, y, 41, 6);
    }
  }
}

function shutters(g: Brush, flowers: boolean) {
  const random = seed(1597);
  g.fillStyle = '#492e22a6';
  g.fillRect(38, 32, 115, 212);
  g.fillStyle = '#f1d3ae';
  g.fillRect(42, 20, 108, 210);
  g.fillStyle = '#352c2b';
  g.fillRect(51, 33, 90, 184);
  for (const x of [57, 98]) for (let i = 0; i < 4; i++) {
    const y = 40 + i * 43;
    g.fillStyle = random() > .5 ? '#586868' : '#43494b';
    g.fillRect(x, y, 37, 39);
    line(g, [[x, y], [x, y + 39], [x + 37, y + 39]], '#987452', 2);
  }
  for (const x of [7, flowers ? 140 : 95]) {
    g.fillStyle = flowers ? '#3b5543' : '#5a624c';
    g.fillRect(x, 37, 44, 180);
    for (let j = 0; j < 19; j++) {
      g.fillStyle = '#22332b';
      g.fillRect(x + 4, 43 + j * 9, 36, 4);
      g.fillStyle = '#949679';
      g.fillRect(x + 4, 48 + j * 9, 36, 2);
    }
  }
  for (const y of [14, 222]) wash(g, 27, y, 138, 16, ['#fff0c6', '#d4b080', '#936e45']);
  if (flowers) {
    g.fillStyle = '#9e4a29';
    g.fillRect(47, 202, 101, 19);
    for (let i = 0; i < 128; i++) oval(g, 45 + 105 * random(), 188 + 23 * random(),
      3 + 4 * random(), 4, ['#405123', '#768539', '#e44827', '#d88b4c'][i % 4]);
  }
}

// Each spray has an irregular, perforated outline. Crossed sprays on the actual
// branch tips keep the crown's profile and parallax when seen through successive bays.
function plant(g: Brush, kind: Panel, w: number, h: number) {
  const random = seed(w * h + kind.length);
  const pine = kind === 'pine', cypress = kind === 'cypress';
  const leaf = cypress ? ['#172f26', '#24462a', '#36592f', '#54743b', '#869636']
    : ['#233922', '#395823', '#50762e', '#7c983b', '#a0b541'];
  const count = cypress ? 320 : pine ? 170 : 118;
  for (let i = 0; i < count; i++) {
    const t = i / count, f = 2 * random() - 1;
    const r = cypress ? 9 : pine ? 24 : 14;
    const u = cypress ? f * Math.sin(t * Math.PI) ** .58 * (1.16 - .42 * t) : f;
    const x = w / 2 + u * (w * .48 - r);
    const y = cypress ? h - 13 - t * (h - 28) : (pine ? 133 + 57 * f * f - 92 * t : 93 - 61 * t) + 14 * random();
    if (pine && i % 17 === 0) line(g, [[w / 2, h - 5], [.69 * x + .155 * w, y + 42], [x, y]], '#453220', 3);
    const hue = Math.min(3, Math.max(0, Math.floor(1.6 + .92 * (t - u) + 1.41 * random() - .87)));
    oval(g, x, y, .61 * r, .62 * r, leaf[hue]);
    for (let j = 0; j < 28; j++) {
      const a = 2 * Math.PI * random(), length = r * random();
      const tip = y + Math.sin(a) * length;
      const color = j % 3 && tip < y ? leaf[hue + 1] : leaf[hue];
      oval(g, x + Math.cos(a) * length, tip, .32 * r, .113 * r, color, cypress ? -1 + f : a);
    }
    if (kind === 'roses' && i % 2) {
      oval(g, x, y - 4, 6, 5, i % 3 ? '#b43220' : '#f1c99a');
      oval(g, x - 2, y - 6, 3, 2.5, '#ff9567');
    }
  }
}

function courtPanels(b: DressingBatch, high: boolean) {
  const canvas = document.createElement('canvas');
  const scale = high ? 1 : .75;
  canvas.width = 768 * scale;
  canvas.height = 512 * scale;
  const g = brush(canvas);
  g.scale(scale, scale);
  for (const name of Object.keys(panels) as Panel[]) {
    const [x, y, w, h] = panels[name];
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(2, 2, w - 4, h - 4);
    g.clip();
    if (name === 'arcade') arcade(g);
    else if (name === 'flowers' || name === 'shutters') shutters(g, name === 'flowers');
    else plant(g, name, w, h);
    g.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 4 : 2;
  const material = new THREE.MeshStandardMaterial({ name: 'Logge e fronde', map, side: THREE.DoubleSide,
    roughness: .9, alphaTest: .41, emissiveMap: map, emissive: new THREE.Color(.1, .097, .073) });
  // Backlit leaf clusters transmit more light than the shutters, especially at grazing angles.
  const foliage = material.clone();
  foliage.name = 'Cortili • chiome';
  foliage.color.multiplyScalar(.54);
  foliage.emissive.setRGB(.29, .37, .2);
  return (name: Panel, at: Vec3, width: number, height: number, yaw: number, pitch = 0) => {
    const [x, y, w, h] = panels[name];
    const plane = new THREE.PlaneGeometry(width, height);
    const uv = plane.getAttribute('uv');
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (x + w * uv.getX(i)) / 768, 1 - (y + h * (1 - uv.getY(i))) / 512);
    const leaves = name === 'pine' || name === 'cypress' || name === 'roses' || name === 'box';
    b.add(leaves ? foliage : material, plane.rotateX(pitch).rotateY(yaw), at);
  };
}

export function court(s: Studio) {
  const b = new DressingBatch(), random = seed(1279);
  const panel = courtPanels(b, s.high);
  const roof = s.finish('roof'), cornice = s.finish('stone'), bark = s.finish('wood');
  const plaster = ['#c9906b', '#dda76f', '#be8360'].map(c => s.finish('plaster', c));
  const hedge = s.finish('paint', '#425b2e'), lawn = s.finish('paint', '#758445');
  const gravel = s.finish('stone', '#c3ae8b');
  b.box(gravel, [53, -.154, -71], [62, .22, 145]);

  // Dress the court-facing backs of the Borgo palace, campanile and basilica aisle.
  function loggia(x: number, z: number, yaw: number, width: number, h: number, bays: number, storeys: number) {
    const at = (u: number, y: number, d: number): Vec3 =>
      [x + u * Math.cos(yaw) + d * Math.sin(yaw), y, z - u * Math.sin(yaw) + d * Math.cos(yaw)];
    const step = width / bays, rise = (h - 4) / storeys;
    b.box(plaster[1], at(0, h / 2, 0), [width, h, .113], 0, yaw);
    for (let i = 0; i <= storeys; i++)
      b.box(cornice, at(0, 3.99 + i * rise, .103), [width, i ? .161 : .343, .334], 0, yaw);
    for (let i = 0; i < bays; i++) {
      const u = step * (i - (bays - 1) / 2);
      panel('arcade', at(u, 1.951, .081), step, 3.9, yaw);
      b.box(cornice, at(u - step / 2, 1.924, .143), [.243, 3.89, .33], 0, yaw);
      for (let j = 0; j < storeys; j++) {
        const y = 4 + rise * (j + .5);
        panel((i + j) % 3 ? 'flowers' : 'shutters', at(u, y, .08), 2.33, rise * .855, yaw);
        b.box(cornice, at(u, y - rise * .365, .147), [1.79, .117, .252], 0, yaw);
      }
    }
  }
  loggia(46.77, 1.398, Math.PI, 33.66, 18.837, 9, 4);
  loggia(25.98, -.067, Math.PI, 7.94, 23.22, 2, 5);
  loggia(22.068, -9.99, Math.PI / 2, 19.49, 13.77, 5, 3);
  loggia(22.068, -82.66, Math.PI / 2, 108, 19.36, 28, 5);
  b.box(cornice, [29.954, 9.402, .667], [.242, 18.875, 1.61]);

  function endWall(x: number, z: number) {
    b.box(plaster[0], [x, 1.14, z], [20, 2.39, .484]);
    b.box(cornice, [x, 2.33, z], [20, .182, .717]);
    for (let i = -2; i <= 2; i++) {
      b.box(cornice, [x + 4 * i, 1.31, z], [.576, 2.692, .642]);
      b.box(roof, [x + 4 * i, 2.718, z], [.792, .152, .836]);
    }
  }
  endWall(66, -11);
  endWall(66, -138);
  endWall(32, -138);
  endWall(72, -.76);
  b.box(plaster[0], [76, 1.14, -5.9], [.484, 2.39, 10.55]);
  b.box(cornice, [76, 2.33, -5.9], [.717, .182, 10.55]);

  function palazzo(x: number, z: number, h: number, length: number, i: number, face: number) {
    const wall = plaster[i % 3], front = x + 3 * face;
    b.box(wall, [x, h / 2, z], [6, h, length]);
    b.box(cornice, [x, h - .153, z], [6.36, .258, length + .22]);
    b.box(cornice, [x, .329, z], [6.19, .658, length + .09]);
    for (const side of [-1, 1]) {
      const slope = new THREE.BoxGeometry(3.58, .235, length + .529).rotateZ(-side * .324);
      b.add(roof, slope, [x + 1.69 * side, h + .53, z]);
      b.box(wall, [x + 1.34 * side, h + .8, z + side * length * .344], [.61, 1.79, .744]);
      b.box(cornice, [x + 1.34 * side, h + 1.67, z + side * length * .344], [.82, .168, .89]);
      const gable = new THREE.Shape();
      gable.moveTo(-3, 0).lineTo(0, 1.06).lineTo(3, 0).closePath();
      b.add(wall, new THREE.ExtrudeGeometry(gable, { depth: .18, bevelEnabled: false }),
        [x, h, z + side * (length / 2 - .09) - .09]);
    }
    b.cylinder(roof, [x, h + 1.09, z], .156, length + .57, [0, 0, 1], 8);
    for (let j = -2; j <= 2; j++) {
      const u = z + j * length / 5;
      for (let y = h - 1.693; y > 1; y -= 2.73) {
        panel(random() > .54 ? 'shutters' : 'flowers', [front + .02 * face, y, u], 1.98, 2.42, face * Math.PI / 2);
        b.box(cornice, [front + .078 * face, y - 1.02, u], [.331, .121, 1.485]);
      }
    }
    if (!i) for (const u of [-1.42, 1.42]) {
      panel('arcade', [x + u, 1.625, z + length / 2 + .068], 2.76, 3.23, 0);
      if (h > 5) panel('flowers', [x + u, h - 1.12, z + length / 2 + .021], 1.682, 2.113, 0);
    }
  }
  function branch(a: Vec3, c: Vec3, r: number, tip: number) {
    const axis: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    b.cylinder(bark, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], tip,
      Math.hypot(...axis), axis, 6, r);
  }
  function pine(x: number, z: number, h: number) {
    const fork: Vec3 = [x + random() * .5 - .25, h * .53, z + random() * .48 - .24];
    branch([x, 0, z], fork, .026 * h, .016 * h);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + x, r = i ? (.136 + random() * .097) * h : 0;
      const dx = Math.cos(a) * r, dz = Math.sin(a) * r;
      const elbow: Vec3 = [fork[0] + dx * .36, h * (.593 + .096 * random()), fork[2] + dz * .58];
      const tip: Vec3 = [fork[0] + dx, h * (.812 + .105 * random()) - .25 * r, fork[2] + dz];
      branch(fork, elbow, .112, .073);
      branch(elbow, tip, .077, .029);
      for (let j = 0; j < 5; j++) {
        const yaw = a + j * 1.25;
        panel('pine', [tip[0] + .26 * Math.sin(yaw), tip[1] + random() * .057 * h, tip[2] + .26 * Math.cos(yaw)],
          h * .432, h * .246, yaw, .45 - .86 * random());
      }
    }
  }
  function cypress(x: number, z: number, h: number) {
    branch([x, 0, z], [x, h / 2, z], .104, .066);
    for (let i = 0; i < 6; i++) {
      const yaw = i * 1.038 + z;
      panel('cypress', [x + .094 * Math.sin(yaw), .537 * h, z + .094 * Math.cos(yaw)],
        h * .271, h * (.94 + .083 * Math.cos(i * 3)), yaw, .033 * Math.sin(2 * yaw));
    }
  }
  function urn(x: number, z: number) {
    b.turned(roof, [x, .11, z], [0, 1, 0], [[.26, 0], [.29, .071], [.188, .145], [.198, .247],
      [.391, .414], [.413, .62], [.372, .696], [.439, .739], [.435, .831], [0, .83]], 10);
    for (let i = 0; i < 5; i++)
      panel(i % 2 ? 'roses' : 'box', [x, 1.012 + i * .036, z], 1.156 - i * .096, .546, i * 1.298, i * .061);
  }
  function parterre(x: number, z: number, w: number, d: number) {
    b.box(cornice, [x, .037, z], [w, .161, d]);
    b.box(lawn, [x, .126, z], [w - .275, .102, d - .275]);
    for (const side of [-1, 1]) {
      urn(x + side * (w / 2 - .548), z + side * (d / 2 - .555));
      b.box(hedge, [x + side * (w / 2 - .38), .289, z], [.436, .391, d - .33]);
      b.box(hedge, [x, .292, z + side * (d / 2 - .38)], [w - .86, .392, .436]);
      for (let j = -1; j <= 1; j++)
        panel(j ? 'roses' : 'box', [x + side * (w / 2 - .614), .468, z + j * d * .274],
          d * .349, .784, side * Math.PI / 2, -.154);
      for (let j = -1; j <= 1; j++)
        panel('roses', [x + j * w * .273, .481, z + side * (d / 2 - .593)], w * .362, .824, 0, .16);
    }
  }
  parterre(27.1, -10.81, 5.31, 10.5);
  parterre(36.69, -10.81, 5.31, 10.5);
  pine(26.52, -9.87, 8.411);
  pine(37.81, -8.14, 7.008);
  for (const side of [-1, 1]) {
    parterre(49 + side * 5.2, -5.32, 5.3, 6.79);
    cypress(49 + side * 4.3, -4.52, 6.74);
    cypress(32 + side * 3.77, -12.92, 5.573);
  }
  pine(56.5, -5.2, 6.77);
  for (const [x, z] of [[49, -5.28], [32, -11.1]]) {
    b.turned(cornice, [x, -.055, z], [0, 1, 0], [[1.46, 0], [1.46, .18], [1.19, .21], [1.325, .64],
      [1.391, .73], [1.391, .85], [1.174, .842], [1.132, .695], [.261, .693], [.227, 1.36],
      [.712, 1.51], [.779, 1.622], [.657, 1.707], [.194, 1.704], [.102, 2.095], [0, 2.185]], 16);
    b.cylinder(s.finish('marble', '#558d82'), [x, .708, z], 1.131, .04, [0, 1, 0], 16);
  }
  // Keep the sunward crowns well beyond the cone of light from the east windows.
  for (const side of [-1, 1]) {
    const east = side > 0, x = east ? 74.2 : 25.67;
    const near = east ? -10 : -34, count = east ? 10 : 8;
    for (let i = 0; i < count; i++) {
      const z = near - 6.5 - 13 * i;
      palazzo(x + random(), z, 3.74 + 3.14 * random(), 13, i, -side);
      const tree = east ? 66.08 + random() : 34.6 + 1.43 * random();
      parterre(east ? 64.12 : 35.42, z, east ? 8.38 : 6.79, 9.49);
      pine(tree, z + random() * 4 - 2, 6.36 + 1.56 * random());
      for (let j = 0; j < 2; j++)
        cypress((east ? 63.57 : 33.79) + random(), z + (j ? 3.33 : -3.62), 4.69 + 1.63 * random());
    }
  }
  b.finish(s.root, 'Musei • Cortili e pini marittimi');
}
