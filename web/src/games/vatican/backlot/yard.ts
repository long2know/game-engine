import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec3 } from '../../../scene';
import { brush, type Studio } from '../art';
import { line, oval, seed, sheet, wash, type Rect } from '../museums-paint';
import { point, sides, stem, up } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';

const half = Math.PI / 2, ivory = 0xf1dbb1, rust = 0xa65239, sage = 0x537467;
const departments = ['TEATRO 1', 'TEATRO 2', 'TEATRO 3', 'SARTORIA', 'SCENOGRAFIE', 'ATTREZZERIA', 'MAGAZZINO'] as const;
type Department = typeof departments[number];
const logo: Rect = [0, 0, 1536, 280], gate: Rect = [0, 280, 896, 744], panes: Rect = [896, 280, 640, 212];
const plaque = (name: Department): Rect => [896, 492 + 76 * departments.indexOf(name), 640, 76];

// The canvas is in yard metres. Paint, rubber and joint shadows all sit in the
// same surface so there are no floating decals or seams in the wheel tracks.
function apron(b: DressingBatch, art: CommonSurfaces, high: boolean) {
  const canvas = document.createElement('canvas'), scale = high ? 24 : 14, random = seed(1953);
  canvas.width = 64 * scale;
  canvas.height = 112 * scale;
  const g = brush(canvas);
  g.setTransform(scale, 0, 0, scale, 32 * scale, 66 * scale);
  g.fillStyle = '#847f77';
  g.fillRect(-32, -66, 64, 112);
  for (let z = -66; z < 46; z += 5.6) for (let x = -32; x < 32; x += 4) {
    g.fillStyle = ['#8f8b81', '#88867e', '#8b887f', '#928e86', '#908b81'][Math.floor(random() * 5)];
    g.fillRect(x, z, 4, 5.6);
    line(g, [[x, z + 5.6], [x, z], [x + 4, z]], '#392f296c', .046);
    if (random() > .69) {
      let u = x, v = z + 5 * random();
      for (let i = 0; i < 9; i++) {
        const dx = .35 * random(), dz = random() * .4 - .16;
        line(g, [[u, v], [u + dx, v + dz]], '#382f2977', .036 - .003 * i);
        u += dx; v += dz;
      }
    }
  }
  for (const side of sides) {
    g.save();
    g.translate(0, side === 1 ? 0 : -9);
    g.scale(1, side);
    const amber = '#f4b442dd', chalk = '#f6efd9d2';
    for (const edge of sides) {
      line(g, [[edge * 8.4, 1.5], [edge * 8.4, 35]], amber, .2);
      g.setLineDash([2.25, 1.65]);
      line(g, [[edge * 2.8, 1.5], [edge * 2.8, 35]], chalk, .16);
      g.setLineDash([]);
      for (let z = 2; z < 32; z += 3)
        line(g, [[edge * 30, z], [edge * 26, z + 2.4]], '#edb449a6', .15);
    }
    for (const x of [-5.6, 0, 5.6]) {
      line(g, [[x - .22, 21], [x - .22, 19], [x - .96, 19.46], [x, 17.3],
        [x + .96, 19.46], [x + .22, 19], [x + .22, 21]], 'transparent', .01, chalk);
      line(g, [[x - 1.85, 26.8], [x - 1.85, 26], [x + 1.85, 26], [x + 1.85, 26.8]], amber, .14);
      g.fillStyle = '#837e73aa';
      for (let i = 0; i < 165; i++)
        g.fillRect(x + random() * 1.6 - .85, 17.4 + random() * 3.6, random() * .12, random() * .19);
      for (const wheel of sides) {
        const u = x + wheel * .77, offset = random() * .57 - .28;
        line(g, [[u, 28 + random() * 4], [u + offset, 14], [u, 2]], '#221e1b23', .24);
      }
    }
    for (let i = 0; i < 2200; i++) {
      const x = (i % 2 ? 1 : -1) * (i % 4 < 2 ? 8.4 : 2.8);
      g.fillStyle = i % 3 ? '#847e7199' : '#5d5b5580';
      g.fillRect(x + random() * .36 - .2, 1.5 + random() * 34, .02 + random() * .08, random() * .17);
    }
    g.restore();
    for (const [x, z, r, angle] of [[-10, 24, 10, -.33], [6, -43, 12, 1.75], [-8, -48, 8, 3.14]]) {
      for (const offset of [0, .075, -.075]) {
        g.beginPath();
        g.arc(x, z, r + side * .78 + offset, angle - random() * .14, angle + 2.6 + random() * .2);
        g.strokeStyle = '#24201d23'; g.lineWidth = .07; g.stroke();
      }
    }
  }
  for (const width of [2.4, 1.2, .6, .3]) {
    g.lineWidth = width; g.strokeStyle = '#281d173b';
    g.strokeRect(-32, -66, 64, 112);
    for (const side of sides) line(g, [[side * 8.56, -9.16], [side * 8.56, .16]], '#221a1638', width);
  }
  g.globalCompositeOperation = 'soft-light';
  for (let z = -66; z < 46; z += 16) for (let x = -32; x < 32; x += 16)
    g.drawImage(art.plaster.image, x, z, 16, 16);
  const map = new THREE.CanvasTexture(canvas), bumpMap = art.crystal.clone();
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 4;
  bumpMap.repeat.set(64 / 2.7, 112 / 2.7);
  const concrete = new THREE.MeshStandardMaterial({ name: 'Cemento e segnaletica', map,
    bumpMap, bumpScale: .012, roughness: .86 });
  concrete.userData.noShadow = true;
  concrete.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      #include <map_fragment>
      float aggregate = texture2D(bumpMap, vBumpMapUv).r - .5;
      float fines = texture2D(bumpMap, vBumpMapUv.yx * 3.47).r - .5;
      diffuseColor.rgb *= 1. + .79 * aggregate + .41 * fines;
    `);
  };
  b.add(concrete, new THREE.PlaneGeometry(64, 112).rotateX(-half), [0, 0, -10]);
}

function enamel(high: boolean) {
  const random = seed(714);
  const print = sheet('Smalti e vetrate', 1536, 1024, high, g => {
    const cream = '#fceacc', blue = '#23464a';
    wash(g, ...logo, ['#315659', '#17393f']);
    g.lineWidth = 6; g.strokeStyle = '#dfbd81'; g.strokeRect(13, 13, 1510, 254);
    for (let i = 0; i <= 12; i++) {
      const a = i * Math.PI / 12;
      line(g, [[168, 174], [168 + 120 * Math.cos(a), 174 - 120 * Math.sin(a)]], '#ffbd58', 8);
    }
    oval(g, 168, 174, 81, 81, '#e77738');
    g.fillStyle = blue; g.fillRect(42, 178, 255, 79);
    for (let i = 0; i < 3; i++) line(g, [[48, 181 + 19 * i], [289, 181 + 19 * i]], cream, 8);
    g.font = 'bold 172px sans-serif'; g.fillStyle = cream;
    g.fillText('STUDI AURORA', 896, 126, 1148);
    g.font = 'bold 33px sans-serif'; g.fillStyle = '#ffc475';
    g.fillText('S T A B I L I M E N T I   C I N E M A T O G R A F I C I     •     R O M A', 896, 226, 1140);

    wash(g, ...gate, ['#1c302f', '#567974', '#496862', '#394942', '#795038']);
    for (let x = 0; x < 896; x += 28) {
      g.fillStyle = '#14211f70'; g.fillRect(x, 280, 5, 744);
      g.fillStyle = '#c5d5b933'; g.fillRect(x + 5, 280, 4, 744);
      g.fillStyle = '#693b2877'; g.fillRect(x + 1, 1018 - random() * 92, 3 + random() * 7, 99);
    }
    for (const x of [6, 454]) {
      g.strokeStyle = '#192f30'; g.lineWidth = 18; g.strokeRect(x, 293, 435, 719);
      g.strokeStyle = '#61786a'; g.lineWidth = 9; g.strokeRect(x, 293, 435, 719);
      for (const y of [340, 674, 950]) line(g, [[x, y], [x + 435, y]], '#203834', 13);
    }
    for (const x of [419, 477]) {
      line(g, [[x, 775], [x, 869]], '#151e1a', 12);
      line(g, [[x - 2, 778], [x - 2, 865]], '#c9b893', 5);
    }
    g.fillStyle = '#202a29'; g.fillRect(...panes);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
      const x = 902 + i * 79, y = 286 + j * 68;
      wash(g, x, y, 74, 63, [random() < .24 ? '#736c55' : '#73929c', '#2c4145']);
      g.fillStyle = '#12191840'; g.fillRect(x, y, 74, 8 + random() * 32);
    }
    for (const name of departments) {
      const [x, y, w, h] = plaque(name);
      g.fillStyle = '#873d2d'; g.fillRect(x, y, w, h);
      g.lineWidth = 2; g.strokeStyle = cream; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
      g.font = 'bold 52px sans-serif'; g.fillStyle = cream;
      g.fillText(name.split('').join(' '), x + w / 2, y + 41, 573);
    }
  });
  print.material.emissive.setScalar(.065);
  print.material.userData.noShadow = true;
  return print;
}

function workshop(s: Studio, art: CommonSurfaces) {
  const b = new DressingBatch(), print = enamel(s.high);
  const iron = s.finish('paint', '#394848'), roof = s.finish('roof', '#b7603f');
  const stucco = new THREE.MeshStandardMaterial({ name: 'Intonaco', vertexColors: true, map: art.plaster,
    roughness: .89, bumpMap: s.high ? art.plaster : null, bumpScale: .014 });
  stucco.userData.finish = 'plaster';
  function frame(at: Vec3, yaw: number) {
    const p = point(at, yaw);
    function block(tint: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
      const g = new THREE.BoxGeometry(w, h, d), { position, normal, uv } = g.attributes;
      const color = new THREE.Color(tint), rgb = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        const u = position.getX(i) + x, v = position.getY(i) + y, t = position.getZ(i) + z;
        uv.setXY(i, ((normal.getX(i) ? t : u) + .12 * v) / 6.6, ((normal.getY(i) ? t : v) + .14 * u) / 5.9);
        const gain = 1.82 * (.64 + .36 * THREE.MathUtils.clamp((at[1] + v) / 1.6, 0, 1));
        rgb.set([color.r * gain, color.g * gain, color.b * gain], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      b.add(stucco, g.rotateZ(tilt).rotateY(yaw), p(x, y, z));
    }
    function panel(rect: Rect, x: number, y: number, z: number, w: number, h: number) {
      b.add(print.material, print.cut(new THREE.PlaneGeometry(w, h).rotateY(yaw), rect), p(x, y, z));
    }
    return { p, block, panel };
  }
  return { b, s, iron, roof, frame, print };
}
type Yard = ReturnType<typeof workshop>;

function stageReturns({ s, frame }: Yard) {
  for (const side of sides) {
    const at: Vec3 = [8.56 * side, 0, -4.5];
    s.solid(`Studi Aurora / fianco ${side}`, [at[0], 3.45, at[2]], [.32, 6.9, 9.32]);
    const { block, panel } = frame(at, side * half), inside = frame(at, -side * half);
    block(0xe6ab72, 0, 3.45, 0, 9, 6.9, .23);
    block(rust, 0, .33, 0, 9, .66, .28);
    for (const x of [-4.5, -1.5, 1.5, 4.5]) block(ivory, x, 3.45, 0, .32, 6.9, .32);
    for (const y of [.69, 3.9, 6.8]) block(ivory, 0, y, 0, 9, .15, .31);
    panel(plaque('TEATRO 3'), 0, 2.21, .127, 2.56, .35);
    for (const x of [-3, 0, 3]) {
      block(sage, x, 5.45, 0, 2.43, 1.38, .28);
      panel(panes, x, 5.45, .15, 2.2, 1.17);
      inside.panel(panes, x, 5.45, .15, 2.2, 1.17);
    }
  }
}

function building(yard: Yard, at: Vec3, yaw: number, name: Department) {
  const { p, block, panel } = yard.frame(at, yaw);
  const stage = name.startsWith('TEATRO'), h = stage ? 9.8 : 7.1;
  block(stage ? 0xd68b62 : 0xe4bd83, 0, h / 2, -8.1, 24, h, 15.8);
  block(0x977358, 0, .46, -.16, 24, .92, .17);
  block(ivory, 0, h, -8, 24.22, .32, 16.45);
  block(rust, 0, h + .21, -8, 24.32, .14, 16.6);
  for (const x of [-11.8, -3.61, 3.61, 11.8]) block(ivory, x, h / 2, -.15, .39, h, .3);
  block(0x343a32, 0, 2.63, -.111, 6.62, 5.26, .17);
  panel(gate, 0, 2.6, -.014, 6.34, 5.1);
  block(sage, 0, 5.31, .12, 7.12, .17, .87);
  panel(plaque(name), 0, 6.11, -.16, 6.34, .76);
  for (const side of sides) {
    for (const y of [2.35, 5.45]) {
      const x = 7.62 * side;
      block(0x514b3e, x, y, -.15, 5.13, 1.92, .15);
      panel(panes, x, y, -.064, 4.98, 1.78);
      block(ivory, x, y - .98, -.07, 5.34, .14, .2);
    }
    if (yard.s.high) {
      stem(yard.b, yard.iron, p(11.34 * side, 0, -.08), p(11.34 * side, h, -.08), .082);
      stem(yard.b, yard.iron, p(3.13 * side, 5.3, .5), p(3.13 * side, 5.94, -.15), .031);
    }
  }
  if (stage) {
    block(ivory, 0, 7.22, -.11, 24, .19, .27);
    for (const x of [-7.62, 0, 7.62]) panel(panes, x, 8.5, -.16, 6.32, 1.37);
  } else {
    for (const side of sides) block(rust, side * 6, h + .84, -8, 12.38, .18, 16.73, -side * .1);
  }
}

// Local +Z points into the yard. The lower perimeter is continuous, even at
// the sliding doors; each plain wall section is counted in eight-metre bays.
function border(yard: Yard, name: string, at: Vec3, yaw: number, parts: (number | Department)[]) {
  const { p, block } = yard.frame(at, yaw);
  const width = parts.reduce<number>((w, part) => w + (typeof part === 'number' ? part * 8 : 24), 0);
  yard.s.solid(`Studi Aurora / ${name}`, p(0, 1.6, -.32), [width, 3.2, .64], yaw);
  block(0x876d57, 0, .12, -.32, width, .24, .64);
  let x = -width / 2;
  for (const part of parts) {
    if (typeof part === 'string') {
      building(yard, p(x + 12, 0), yaw, part);
      x += 24;
    } else {
      const w = 8 * part;
      block(0xcfac84, x + w / 2, 1.56, -.41, w, 3.12, .46);
      block(0xa77960, x + w / 2, .52, -.33, w, .7, .48);
      block(rust, x + w / 2, 3.14, -.35, w, .16, .65);
      for (let i = 0; i <= part; i++) {
        block(ivory, x + i * 8, 1.64, -.33, .48, 3.28, .64);
        block(rust, x + i * 8, 3.33, -.33, .62, .12, .76);
      }
      x += w;
    }
  }
}

function skyline({ b, s, frame, iron, roof, print }: Yard, art: CommonSurfaces) {
  const houses = new THREE.MeshStandardMaterial({ name: 'Roma / case', map: art.street, roughness: .9 });
  const random = seed(143);
  for (const [x, z, count, yaw] of [[-56, -88, 10, 0], [53, 66, 9, Math.PI], [-57, 55, 11, half], [56, -72, 11, -half]]) {
    const p = point([x, 0, z], yaw);
    for (let i = 0; i < count; i++) {
      const h = 8.7 + random() * 8, d = 8 * random(), slot = Math.floor(random() * 3);
      const g = new THREE.BoxGeometry(12.4, h, 11), uv = g.getAttribute('uv');
      for (let j = 0; j < uv.count; j++)
        uv.setXY(j, (512 * slot + 8 + 496 * uv.getX(j)) / 1536, 1 - (8 + 512 * (1 - uv.getY(j))) / 960);
      b.add(houses, g.rotateY(yaw), p(i * 12.5, h / 2, d));
      b.box(roof, p(i * 12.5, h, d), [12.96, .46, 11.45], 0, yaw);
    }
  }

  const sign = frame([40.15, 10, -46], -.52);
  for (let x = -7; x <= 7; x += 3.5) {
    stem(b, iron, sign.p(x, 0), sign.p(x, 4.38), .1);
    stem(b, iron, sign.p(x, 0, -1.74), sign.p(x, 3), .07);
  }
  sign.block(0x363d39, 0, 3.4, .06, 16.1, 3.06, .22);
  sign.panel(logo, 0, 3.4, .2, 15.87, 2.9);

  const tower: Vec3 = [-39, 0, -47], foot = point(tower, .53);
  for (let i = 0; i < 4; i++) {
    const p = point(tower, .53 + i * half);
    stem(b, iron, p(-3.13, 0, 3.13), p(-2.19, 14, 2.19), .21, .15, 8);
    for (let j = 0; j < 3; j++) {
      const r = 3.1 - .3 * j, y = .5 + 4.5 * j;
      stem(b, iron, p(-r, y, r), p(r, y, r), .09);
      for (const side of sides) stem(b, iron, p(side * r, y, r), p(-side * (r - .3), y + 4.5, r - .3), .066);
    }
  }
  b.turned(iron, tower, up, [[0, 12.4], [3.8, 14], [4.2, 14], [4.2, 14.28], [3.76, 14.28]], 32);
  b.add(iron, new THREE.TorusGeometry(4.1, .045, 4, 32).rotateX(half), foot(0, 15.22));
  for (let i = 0; i < 16; i++) b.cylinder(iron, point(tower, i * half / 4)(0, 14.74, 4.1), .047, .95, up, 5);
  b.cylinder(s.finish('plaster', '#f1d9ae'), foot(0, 16.82), 3.77, 5.22, up, 32);
  for (const y of [14.62, 15.16, 18.5, 19.04]) b.cylinder(roof, foot(0, y), 3.8, .18, up, 32);
  b.turned(roof, tower, up, [[3.69, 19.22], [4.21, 19.43], [4.21, 19.64], [.15, 21.22], [0, 21.43]], 32);
  const band = new THREE.CylinderGeometry(3.81, 3.81, 1.85, 20, 1, true, -1.32, 2.64).rotateY(.53);
  b.add(print.material, print.cut(band, logo), foot(0, 16.85));
}

function pines({ b, s }: Yard, art: CommonSurfaces) {
  const canvas = document.createElement('canvas'), random = seed(441);
  canvas.width = 384; canvas.height = 192;
  const g = brush(canvas);
  for (let i = 0; i < 3300; i++) {
    const a = random() * 4 * half, r = Math.sqrt(random()) * (.9 + .095 * Math.sin(9 * a) + .06 * Math.cos(17 * a));
    oval(g, 192 + 172 * Math.cos(a) * r, 96 + 80 * Math.sin(a) * r, 1 + random() * 9, 1 + random() * 6, '#fff');
  }
  g.globalCompositeOperation = 'source-in';
  g.drawImage(art.street.image, 675, 670, 456, 160, 0, 0, 384, 192);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const crown = new THREE.MeshStandardMaterial({ name: 'Pini', map, alphaTest: .44,
    emissiveMap: map, emissive: 0x676359, roughness: .92 });
  const spray = new THREE.PlaneGeometry(1, .54, 3, 2), { position, normal } = spray.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    position.setZ(i, .29 - x * x - .67 * y * y);
    normal.setXYZ(i, x, .62 + y, .36);
  }
  const bark = s.finish('wood', '#6d5141');
  for (const [x, z, h] of [[-36, 3, 15], [-39, 10, 17], [-37, -4, 12], [-36, -38, 14], [-40, -57, 17],
    [-24, -71, 14], [-1, -74, 16], [14, -70, 15], [25, -72, 18], [45, -24, 12], [40, -16, 17],
    [37, -11, 12], [35, 30, 16], [38, 38, 13], [18, 51, 13], [8, 53, 17], [-29, 51, 12]]) {
    const fork: Vec3 = [x + Math.sin(h), h * .52, z + .7 * Math.cos(h)];
    stem(b, bark, [x, 0, z], fork, .34, .21, 7);
    for (let j = 0; j < (s.high ? 8 : 6); j++) {
      const a = j * 2.4 + h, r = h * (.38 + random() * .16), branch = point(fork, a);
      const reach = j ? h * (.19 + .1 * random()) : 0;
      const elbow = branch(.6 - 1.2 * random(), h * .17, reach * .69);
      const tip = branch(0, h * (j ? .23 + random() * .12 : .38), reach);
      stem(b, bark, fork, elbow, .135, .09);
      stem(b, bark, elbow, tip, .09, .044);
      for (let k = 0; k < 4; k++)
        b.add(crown, spray.clone().scale(r, r, r).rotateY(a + k * half), tip);
    }
  }
}

export function buildYard(s: Studio, art: CommonSurfaces): void {
  const yard = workshop(s, art);
  apron(yard.b, art, s.high);
  stageReturns(yard);
  border(yard, 'nord', [0, 0, -66], 0, [1, 'SCENOGRAFIE', 4]);
  border(yard, 'sud', [0, 0, 46], Math.PI, [4, 'ATTREZZERIA', 1]);
  border(yard, 'ovest', [-32, 0, -10], half, [1, 'SARTORIA', 3, 'TEATRO 2', 4]);
  border(yard, 'est', [32, 0, -10], -half, [1, 'TEATRO 1', 4, 'MAGAZZINO', 3]);
  skyline(yard, art);
  pines(yard, art);
  yard.b.finish(s.root, 'Studi Aurora / piazzale');
}
