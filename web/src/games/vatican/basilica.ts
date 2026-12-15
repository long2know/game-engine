import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import { brush, type Studio } from './art';
import { buildSanctuary } from './basilica-altar';
import { bronzePeter, gregorian, gregoryXVI, jerome, northAisle, pieta, sebastian } from './basilica-chapels';
import { buildCupola } from './basilica-cupola';
import {
  archway, barrel, Bay, effigy, half, inset, marbleColumn, oval, pilaster, revet, sculpture, sheet, strand, type Works,
} from './basilica-masonry';
import { tesserae } from './basilica-mosaic';
import { sacrament } from './basilica-sacrament';
import { lightDirection } from './daylight';

const nave = [-4.85, -14, -24, -34, -43.74];
const spring = 14.25, radius = 9.2;

// Project the actual plinth footprints into the second UV set, so contact shade
// darkens bounced light without covering the sun falling through the windows.
function floorPlan(s: Studio) {
  const plan = document.createElement('canvas');
  const scale = s.high ? 14 : 8;
  plan.width = 44 * scale;
  plan.height = 92 * scale;
  const c = brush(plan);
  c.fillStyle = 'white';
  c.fillRect(0, 0, plan.width, plan.height);
  c.scale(scale, scale);
  c.translate(22, 92);
  c.fillStyle = '#2a2a2a';
  c.shadowColor = '#00000097';
  const solid: Studio['solid'] = (id, at, size, yaw = 0, step) => {
    s.solid(id, at, size, yaw, step);
    if (at[1] - size[1] / 2 > .01) return;
    c.save();
    c.translate(at[0], at[2]);
    c.rotate(-yaw);
    for (const r of [.53, 2.36]) {
      c.shadowBlur = r * scale;
      c.fillRect(-size[0] / 2, -size[2] / 2, size[0], size[2]);
    }
    c.restore();
  };
  const map = new THREE.CanvasTexture(plan);
  map.channel = 1;
  return { solid, map };
}

function pavement({ b, m }: Works, contact: THREE.Texture) {
  m.nave.aoMap = m.sectile.aoMap = contact;
  for (const [z, length, width, count] of [[0, 49, 6.125, 1], [-49, 22, 15, 1], [-71, 21, 9.2, 2]]) {
    const aisle = 22 - width / 2;
    for (const [left, breadth] of [[-22, aisle], [-width / 2, width], [width / 2, aisle]]) {
      const centre = breadth === width;
      const flag = sheet(1, 1, (u, v) => [left + breadth * u, 0, z - length * v],
        centre ? [1, count] : [Math.round(breadth / 5.5), Math.round(length / 5.5)]);
      const pos = flag.getAttribute('position'), uv = flag.getAttribute('uv').clone();
      for (let i = 0; i < 4; i++) uv.setXY(i, .5 + pos.getX(i) / 44, -pos.getZ(i) / 92);
      flag.setAttribute('uv1', uv);
      b.add(centre && !z ? m.nave : m.sectile, flag);
    }
  }
}

// Low has no volumetric pass. Fade each shaft by its visible chord length.
function lowSunbeams({ b }: Works) {
  const haze = new THREE.ShaderMaterial({
    name: 'Incense in the clerestory light', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 eye, face;
      varying float height;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = -p.xyz;
        face = normalMatrix * normal;
        height = uv.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 eye, face;
      varying float height;
      void main() {
        float chord = max(0., dot(normalize(eye), normalize(face)));
        float fade = smoothstep(.0, .92, height) * (1. - smoothstep(.9, 1., height));
        gl_FragColor = vec4(1., .82, .52, .113 * chord * chord * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const across = new THREE.Vector3(-lightDirection.z, 0, lightDirection.x).normalize();
  const rise = new THREE.Vector3().crossVectors(lightDirection, across);
  function shaft(window: Vec3, breadth: number, length: number) {
    b.add(haze, sheet(20, 1, (u, v) => {
      const a = Math.PI * 2 * u;
      return new THREE.Vector3(...window).addScaledVector(lightDirection, length * (v - 1))
        .addScaledVector(across, breadth * Math.cos(a)).addScaledVector(rise, breadth * Math.sin(a)).toArray();
    }));
  }
  const side = Math.sign(lightDirection.x);
  for (const z of [...nave, -76]) shaft([side * 9.3, 16.55, z], 1.66, 19.8);
  for (const i of [1.5, 2.5, 3.5]) {
    const a = i * Math.PI / 8;
    shaft([side * 10.89 * Math.sin(a), 36, -60 + 10.89 * Math.cos(a)], 1.32, 26);
  }
}

function entrance(w: Works) {
  const { m } = w;
  // Leave the full 6 × 8 central portal clear through the narthex wall.
  const f = new Bay(w, [0, 0, -.4], Math.PI);
  for (const side of [-1, 1]) {
    f.box(m.stone, [side * 12.5, 7.125, -.2], [19, 14.25, .4], `south-${side}`);
    f.box(m.marble, [side * 3.29, 4.18, .22], [.58, 8.36, .5], `portal-${side}`);
    f.box(m.bronze, [side * 3.11, 4.02, .48], [.18, 8.04, .09]);
    pilaster(f, side * 4.18, 12.32, .99);
    pilaster(f, side * 7.83, 12.32, .99);
    f.box(m.ebony, [side * 6.05, 2.18, .11], [2.12, 4.36, .29]);
    for (const i of [-1, 1]) for (let j = 0; j < 4; j++) {
      const x = side * 6.05 + .49 * i;
      f.box(m.bronze, [x, .62 + j, .29], [.88, .88, .1]);
      f.box(m.ebony, [x, .62 + j, .35], [.77, .77, .06]);
    }
    f.arch(m.cream, [side * 6.05, 4.36, .32], 1.05, .24, .34);
    revet(f, side + 1, .91, 5.35, [side * 6.05, 8.76, .04]);
    retable(new Bay(w, [side * 17, 0, -.4], Math.PI), `south-chapel-${side}`, 'screen');
  }
  f.box(m.stone, [0, 11.125, -.2], [6, 6.25, .4]);
  f.box(m.cream, [0, 8.23, .26], [7.16, .45, .68]);
  f.box(m.gold, [0, 8.5, .21], [7.45, .11, .68]);
  f.arch(m.marble, [0, 8.58, .25], 3.13, .48, .25);
  f.arch(m.gold, [0, 8.58, .3], 3.21, .11);
  f.add(m.panels, inset(oval(2.23, 2.36), 774, 8, 182, 210), [0, 9.88, .05]);
  f.box(m.stone, [0, 19, -.2], [20, 9.5, .4]);
  f.letters('right', [0, 12.83, .02], [18.35, .79]);
  f.box(m.marble, [0, 13.9, .19], [18.8, .42, .64]);
  f.arch(m.gold, [0, 14.25, .21], 7.87, .38, .22, 32);
  f.add(m.glass, oval(6.33, 6.33), [0, 17.83, .03]);
  f.add(m.marble, new THREE.TorusGeometry(3.23, .26, 7, 40), [0, 17.83, .12]);
}

function shell(w: Works) {
  const { m, b } = w;
  entrance(w);
  for (const side of [-1, 1]) {
    const x = side * 21.75;
    const wall = new Bay(w, [x, 0, -46]);
    wall.box(m.stone, [0, 7.125, 0], [.5, 14.25, 92], `wall-${side}`);
    wall.box(m.verde, [-side * .24, .34, 0], [.31, .68, 92]);
    wall.box(m.ochre, [-side * .26, 3.56, 0], [.18, .25, 92]);
    for (const [z, length] of [[-24.5, 49], [-81.5, 21]]) {
      b.box(m.roof, [16.1 * side, 13.96, z], [11.8, .51, length]);
      if (side > 0) b.box(m.roof, [0, 23.8, z], [20.4, .49, length]);
      b.box(m.cream, [10 * side, 23.46, z], [.36, .24, length]);
    }
    b.box(m.stone, [side * 15.6, 7, -81.85], [12.8, 14, .5]);
    w.solid(`basilica-choir-wall-${side}`, [side * 15.6, 7, -81.85], [12.8, 14, .5]);
    retable(new Bay(w, [17 * side, 0, -81.59]), `choir-chapel-${side}`, 'monument');
    b.box(m.stone, [side * 9.54, 18.88, -86.5], [.68, 9.76, 11]);
    for (const z of [-49, -71]) {
      b.box(m.stone, [side * 16.5, 19, z], [11, 9.75, .52]);
      // The east face of the Longinus pier closes the right aisle. The
      // passage into the transept continues on its Gregorian Chapel side.
      const longinus = side > 0 && z === -49;
      const outer = 21.12, inner = longinus ? 16.62 : 12.88;
      const r = (outer - inner) / 2;
      const arch = new Bay(w, [side * (outer - r), 0, z + .36]);
      archway(arch, 7.75, r, 14.19, .72);
      for (const sign of [-1, 1]) {
        if (longinus && sign < 0) {
          jerome(new Bay(w, [(12.56 + inner) / 2, 0, z + .36]), inner - 12.56);
        } else {
          arch.box(m.stone, [sign * (r + .26), 7, -.36], [.52, 14.2, .72], `jamb-${z}-${side}-${sign}`);
        }
      }
    }
  }
  b.box(m.stone, [0, 7.125, -91.7], [44, 14.25, .6]);
  w.solid('basilica-north', [0, 7.125, -91.7], [44, 14.25, .6]);
  b.box(m.stone, [0, 18.9, -91.7], [19.8, 9.81, .6]);
  for (const side of [-1, 1]) {
    b.box(m.roof, [side * 16.55, 23.8, -60], [10.9, .48, 22]);
    b.box(m.roof, [0, 23.8, -60 + side * 11.2], [22.22, .48, 1.03]);
  }
}

type Chapel = number | 'screen' | 'monument' | ((f: Bay, id: string) => void);

function retable(f: Bay, id: string, subject: Chapel) {
  if (typeof subject === 'function') return subject(f, id);
  const { m } = f.works;
  const screen = subject === 'screen', monument = subject === 'monument';
  for (const side of [-1, 1]) {
    const x = side * 3.05;
    marbleColumn(f, x, .69, 0, 6.7, .36);
    f.solid(`${id}-column-${side}`, [x, .71, .63], [.94, 1.42, 1.02]);
    f.box(m.marble, [side * 2.68, 3, .17], [.36, 6, .35]);
    f.box(m.jasper, [side * 2.56, 3, .35], [.13, 6, .076]);
    if (screen || monument) {
      f.add(m.marble, new THREE.BoxGeometry(3.87, .3, .89).rotateZ(-side * .37), [side * 1.8, 7.61, .57]);
    }
  }
  f.box(m.marble, [0, 6.54, .48], [7.53, .99, 1.09]);
  f.box(m.jasper, [0, 6.54, 1.05], [7.37, .56, .11]);
  f.box(m.gold, [0, 6.91, 1.08], [7.72, .15, .16]);
  f.box(m.shade, [0, 3.35, .13], [4.86, 5.71, .28]);
  if (screen) {
    f.box(m.ebony, [0, 3.5, .28], [4.27, 5.14, .19]);
    for (let i = -9; i <= 9; i++) f.box(m.bronze, [i * .21, 3.57, .432], [.055, 4.85, .115]);
    for (let i = 0; i < 6; i++) f.box(m.gold, [0, 1.46 + i * .86, .44], [4.2, .044, .11]);
  } else if (monument) {
    f.box(m.marble, [0, 1.79, .64], [3.18, .94, 1.28]);
    f.box(m.cream, [0, 2.26, .64], [3.43, .18, 1.35]);
    f.arch(m.cream, [0, 4.24, .43], 1.75, .19, .19);
    effigy(f, [0, 2.35, .77], 2.97, 1, 'doctor');
  } else {
    const arch = subject !== 3 && subject !== 8;
    const width = 2.87, height = 4.51, r = width / 2;
    const y = 1.29, sill = y + height - r;
    if (arch) {
      f.arch(m.marble, [0, sill, .54], r + .08, .27, .28);
      f.arch(m.gold, [0, sill, .59], r, .085, .34);
      for (const sign of [-1, 1]) f.box(m.gold, [sign * (r + .04), (sill + y) / 2, .43], [.08, sill - y, .32]);
    } else {
      f.box(m.gold, [0, y + height / 2, .36], [width + .2, height + .17, .14]);
    }
    const panel = sheet(arch ? 24 : 8, 5, (u, v) => {
      const x = (u - .5) * width;
      const crop = arch ? r - Math.sqrt(Math.max(0, r * r - x * x)) : 0;
      return [x, y + (height - crop) * v, .455];
    });
    const uv = panel.getAttribute('uv'), pos = panel.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) - y) / height);
    f.add(m.altarpieces, inset(panel, 384 * (subject % 5), subject < 5 ? 0 : 640, 384, 640, [1920, 1280]));
    f.arch(m.cream, [0, 4.05, .69], 2.15, .28, .31);
    f.arch(m.marble, [0, 4.05, .71], 2.46, .15, .37);
    if (subject === 6) return sebastian(f, id);
  }
  f.box(m.marble, [0, .63, .9], [4.19, 1.26, 1.5], id);
  f.box(m.verde, [0, .61, 1.69], [3.93, 1, .1]);
  f.add(m.panels, inset(new THREE.PlaneGeometry(3.52, .8), 1152, 768, 256, 256), [0, .61, 1.75]);
  f.box(m.cream, [0, 1.33, .96], [4.61, .15, 1.84]);
  if (subject === 0) {
    f.boss(m.jasper, [0, 1.49, 1.18], [1.03, .33, .57], 16);
    f.add(m.gold, new THREE.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, half).scale(.99, .24, .58), [0, 1.61, 1.18]);
    f.box(m.gold, [0, 2, 1.18], [.045, .36, .06]);
    f.box(m.gold, [0, 2.06, 1.18], [.24, .041, .05]);
  }
}

function pier(w: Works, side: number, south: number, north: number, index: number) {
  const { m } = w;
  const width = south - north, z = (south + north) / 2;
  const f = new Bay(w, [side * radius, 0, z], -side * half);
  f.box(m.stone, [0, 6.05, -1.68], [width, 12.1, 3.36]);
  f.solid(`pier-${side}-${index}`, [0, 6, -1.48], [width, 12, 4.39]);
  if (width < 2) {
    pilaster(f, 0, 12.08, .79);
    return;
  }
  const order = Math.min(1.07, width * .28);
  for (const sign of [-1, 1]) pilaster(f, sign * (width - order) / 2, 12.08, order);
  if (side > 0 && index === 5) return; // The Longinus pier extends into the aisle here.
  const aisle = new Bay(w, [side * 12.56, 0, z], side * half);
  if (side > 0 && index <= 3) northAisle(aisle, index);
  else {
    pilaster(aisle, 0, 8.93, 1.14);
    aisle.solid(`aisle-${side}-${index}`, [0, 1, .39], [1.42, 2, .78]);
  }
  // At the crossing the diagonal statue niche occupies this face.
  if (Math.abs(z + 60) < 12) return;
  const r = width / 2 - order - .04;
  const peter = side > 0 && index === 4;
  if (peter) bronzePeter(f);
  else {
    f.box(m.marble, [0, .74, .21], [2 * r + .1, 1.48, .51]);
    f.box(m.shade, [0, .14, .24], [2 * r + .1, .28, .66]);
  }
  if (index === 1) {
    f.boss(m.ochre, [0, .65, .49], [.52, .17, .281], 12);
    f.add(m.gold, new THREE.TorusGeometry(.509, .039, 5, 18).scale(1, .51, 1).rotateX(half), [0, .698, .49]);
    for (const hand of [-1, 1]) effigy(f, [hand * .409, .12, .51], .89, hand + 1);
  }
  for (const base of [1.52, 6.84]) {
    if (peter && base < 2) continue;
    const h = base < 2 ? 3.26 : 3.34;
    f.add(m.shade, sheet(10, 1, (u, v) => {
      const a = Math.PI * u;
      return [-r * Math.cos(a), base + h * v, .035 + .32 * (1 - Math.sin(a))];
    }));
    f.add(m.shade, sheet(12, 4, (u, v) => {
      const a = Math.PI * u, t = half * v;
      return [-r * Math.cos(a) * Math.cos(t), base + h + r * Math.sin(t), .354 - .321 * Math.sin(a) * Math.cos(t)];
    }));
    f.arch(m.marble, [0, base + h, .42], r, .118, .16);
    f.box(m.marble, [0, base, .31], [2 * r + .18, .17, .77]);
    f.box(m.cream, [0, base - .15, .22], [2 * r + .07, .13, .55]);
    if (index <= 4 && base < 2) {
      const slot = index + (side < 0 ? 3 : 7);
      const offset = [0, .29, .31, .39, 0, 0, .22][slot - 4];
      f.box(m.shade, [0, base + .192, .337], [1.49 * r, .304, .551]);
      sculpture(f, [0, base + .323 - offset, .437], 2.03 * r, 3.37, slot);
    } else if (index === 7 && base < 2) {
      sculpture(f, [0, base + .09, .346], r * 2.09, 3.06, side < 0 ? 12 : 13);
    } else {
      effigy(f, [0, base + .078, .355], h - .17, index + (side > 0 ? 3 : 0) + 5, index === 1 ? 'veil' : 'founder');
    }
  }
  f.box(m.marble, [0, 6.06, .18], [r * 2 + .18, 1.17, .35]);
  f.box(m.cream, [0, 5.85, .295], [r * 2 + .22, .15, .57]);
  f.box(m.shade, [0, 6.3, .36], [r * 1.43, .51, .04]);
  f.box(m.marble, [0, 6.3, .38], [r * 1.37, .45, .05]);
}

// Reclining allegories above the archivolts, not the evangelist medallions
// which belong exclusively on the four pendentives of the crossing.
function virtue(f: Bay, sign: number, pose: number) {
  const { m } = f.works;
  const reach = pose % 2 ? .22 : -.16;
  const p = (x: number, y: number, z: number): Vec3 => [sign * (2.14 + x), 10.55 + y, z];
  f.add(m.cream, sheet(9, 7, (u, v) => {
    const a = u * Math.PI * 2, folds = .067 * Math.sin(5 * a + 16 * v);
    const r = Math.sin(v * Math.PI) ** .6 * (.31 + folds);
    return p(1.37 - 2.19 * v + sign * r * Math.sin(a), -.72 + .83 * v + .11 * Math.sin(8 * v),
      .253 + r * Math.cos(a));
  }));
  f.add(m.marble, strand([p(.3, -.31, .28), p(.34, .19, .27), p(.09, .536, .34)], .24, 6, 7));
  f.add(m.marble, strand([p(.17, .47, .34), p(-.15, .23, .48), p(-.54, .36 + reach, .49)], .088, 5, 6));
  f.add(m.marble, strand([p(.21, .42, .34), p(.58, .16, .26), p(.76, -.1, .47)], .092, 5, 6));
  f.boss(m.marble, p(.03, .776, .351), [.172, .212, .178], 7);
  f.boss(m.cream, p(.09, .85, .282), [.188, .191, .154], 6);
  f.boss(m.marble, p(-.03, .762, .512), [.041, .06, .04], 5);
}

function arcade(w: Works, side: number, z: number, index: number) {
  const { m } = w;
  const f = new Bay(w, [side * radius, 0, z], -side * half);
  archway(f, 6.92, 3.1, 12.06, 3.36);
  for (const sign of [-1, 1]) {
    const jamb = new Bay(w, f.world([sign * 3.01, 0, -1.68]), f.yaw - sign * half);
    jamb.box(m.marble, [0, 3.46, -.08], [3.36, 6.92, .16]);
    const slot = index < 4 ? 2 * (index % 2) + (sign > 0 ? 1 : 0) : 4 + (sign > 0 ? 1 : 0);
    for (const depth of [-1, 1]) {
      const x = sign * depth * .773;
      jamb.box(m.shade, [x, 3.47, .01], [1.24, 5.91, .038]);
      jamb.box(m.cream, [x, 3.47, .038], [1.17, 5.85, .066]);
      revet(jamb, depth > 0 ? slot : 4 + (index + side + 1 + (sign > 0 ? 1 : 0)) % 2,
        1.035, 5.67, [x, 3.47, .075]);
    }
    jamb.box(m.shade, [0, .19, .055], [3.47, .38, .21]);
    jamb.box(m.marble, [0, .42, .056], [3.51, .11, .257]);
    for (const [y, h, w] of [[6.52, .1, 3.58], [6.67, .2, 3.74], [6.86, .18, 3.91]]) {
      jamb.box(m.cream, [0, y, .016], [w, h, w - 3.23]);
    }
    virtue(f, sign, index + sign * side);
  }
  const chapel = new Bay(w, [side * 21.5, 0, z], -side * half);
  // From the entrance: Pietà, St Sebastian, Blessed Sacrament, then the Gregorian group.
  const subjects: Chapel[] = side < 0 ? [0, 1, 2, 'monument', 3, 'screen'] : [pieta, 6, sacrament, gregoryXVI, gregorian, 9];
  retable(chapel, `chapel-${side}-${index}`, subjects[index]);
}

function clerestory(w: Works, side: number, z: number) {
  const { m } = w;
  const f = new Bay(w, [side * radius, 0, z], -side * half);
  f.box(m.stone, [0, 14.43, -.34], [4.2, .41, .68]);
  archway(f, 16.85, 2.1, 19.45, .68, false);
  f.plane(m.glass, [0, 16.76, -.32], [4.2, 4.44]);
  for (const x of [-1.05, 0, 1.05]) {
    const h = 2.23 + Math.sqrt(2.1 ** 2 - x * x);
    f.box(m.bronze, [x, 14.61 + h / 2, -.19], [.072, h, .12]);
  }
  for (const y of [15.75, 16.85]) f.box(m.bronze, [0, y, -.19], [4.2, .11, .17]);
  f.box(m.cream, [0, 19.29, .71], [5.5, .24, 1.51]);
  for (const sign of [-1, 1]) {
    f.add(m.cream, sheet(12, 1, (u, v) => {
      const a = .18 * Math.PI * (sign < 0 ? u : 1 - u);
      return [sign * 2.75, spring + radius * Math.sin(a), v * radius * (1 - Math.cos(a))];
    }));
    const points = Array.from({ length: 7 }, (_, i) => .18 * Math.PI * i / 6);
    f.add(m.gold, strand(points.map(a => [sign * 2.75, spring + radius * Math.sin(a), radius * (1 - Math.cos(a))]), .125));
  }
}

function vault(w: Works, south: number, north: number, centres: number[]) {
  const { b, m } = w;
  const length = south - north, z = (south + north) / 2;
  // Keep the lunettes open right through the vault to the glass. The low,
  // transverse springers stop short of each splay instead of masking the sun.
  b.add(m.vault, sheet(36, 1, (u, v) => {
    const t = (.18 + .64 * u) * Math.PI;
    return [-radius * Math.cos(t), spring + radius * Math.sin(t), north + length * v];
  }, [5, centres.length * 3], [-.15625, 0]));
  for (let j = 0; j < 5; j++) {
    const t = (.18 + .64 * (j + .15625) / 5) * Math.PI;
    b.box(m.gold, [-9.16 * Math.cos(t), spring + 9.16 * Math.sin(t), z], [.085, .084, length]);
  }
  const rows = centres.length * 3;
  for (let j = 1; j < rows; j++) {
    b.add(m.gold, sheet(36, 1, (u, v) => {
      const t = (.18 + .64 * u) * Math.PI;
      return [-9.166 * Math.cos(t), spring + 9.166 * Math.sin(t), south - j * length / rows + .072 * v];
    }));
  }
  for (const side of [-1, 1]) {
    const f = new Bay(w, [side * radius, 0, z], -side * half);
    f.box(m.stone, [0, 13.13, -1.68], [length, 2.25, 3.36]);
    f.box(m.stone, [0, 21.55, -.34], [length, 4.3, .68]);
    for (const [y, h, d, mat] of [
      [12.06, .22, .59, m.marble], [12.24, .14, .41, m.gold], [13.48, .13, .51, m.gold],
      [13.67, .28, .79, m.cream], [13.91, .23, .56, m.ochre], [14.14, .23, .92, m.marble],
    ] as const) f.box(mat, [0, y, d * .37], [length, h, d]);
    f.letters(centres.length > 1 ? side < 0 ? 'south' : 'north' : side < 0 ? 'left' : 'right', [0, 12.88, .12], [length, 1.17]);
    for (let x = -length / 2 + .25; x < length / 2; x += .53) f.box(m.cream, [x, 13.92, .55], [.23, .24, .23]);
    for (const c of centres) clerestory(w, side, c);
    for (let i = 0; i <= centres.length; i++) {
      const a = i ? centres[i - 1] - 2.1 : south, b = i < centres.length ? centres[i] + 2.1 : north;
      f.box(m.stone, [side * ((a + b) / 2 - z), 16.81, -.34], [a - b, 5.24, .68]);
      const start = b + (i < centres.length ? .65 : 0), end = a - (i ? .65 : 0);
      f.add(m.vault, sheet(12, 1, (u, v) => {
        const t = .18 * Math.PI * u;
        return [side * ((start + end) / 2 - z) + (.5 - v) * (end - start),
          spring + radius * Math.sin(t), radius * (1 - Math.cos(t))];
      }, [1.6, 1.32]));
    }
    const aisle = new Bay(w, [side * 17.02, 8.94, south]);
    aisle.add(m.vault, barrel(4.49, length, 24, [5, centres.length * 3]));
    for (const x of [-4.46, 4.46]) aisle.box(m.cream, [x, 2.34, -length / 2], [.19, 4.74, length]);
  }
  for (const location of [south - .18, ...centres.slice(1).map(c => c + 5), north + .18]) {
    const chord = new Bay(w, [0, 0, location]);
    for (const x of [-17.02, 0, 17.02]) {
      const y = x ? 8.94 : spring, r = x ? 4.34 : 9.03;
      chord.arch(m.ochre, [x, y, .16], r, .18, .32, 32);
      chord.add(m.gold, barrel(r - .024, .123, 32), [x, y, .061]);
    }
  }
}

function transept(w: Works, side: number) {
  const { m } = w;
  const f = new Bay(w, [side * 21.5, 0, -60], -side * half);
  f.add(m.vault, barrel(radius, 10.58, 40, [8, 3]), [0, spring, 10.55]);
  for (const sign of [-1, 1]) {
    f.box(m.stone, [sign * 7, 19.04, -.25], [8, 9.69, .5]);
    f.box(m.stone, [sign * 10.1, 19, 5.25], [1.8, 9.62, 10.5]);
    pilaster(f, sign * 5.26, 12.15, 1.56);
    pilaster(f, sign * 8.24, 12.15, 1.26);
    f.solid(`transept-pier-${side}-${sign}`, [sign * 5.26, 1, .49], [2.04, 2, .98]);
    f.solid(`transept-end-${side}-${sign}`, [sign * 8.24, 1, .41], [1.68, 2, .82]);
  }
  f.box(m.stone, [0, 22.24, -.25], [6, 3.12, .5]);
  f.plane(m.glass, [0, 17.51, -.26], [6, 6.55]);
  archway(f, 17.57, 3, 20.78, .5, false);
  f.box(m.marble, [0, 13.12, .19], [20, 2.21, .43]);
  f.letters(side < 0 ? 'left' : 'right', [0, 12.99, .42], [19.34, .91]);
  f.arch(m.gold, [0, spring, .31], 8.93, .33, .32, 36);
  retable(f, `transept-${side}`, side < 0 ? 4 : 8);
  f.add(m.glass, oval(2.72, 2.72), [0, 10.04, .05]);
  f.add(m.gold, new THREE.TorusGeometry(1.38, .092, 6, 28), [0, 10.04, .1]);
}

export function buildBasilica(s: Studio) {
  const plan = floorPlan(s);
  const w = { s, b: new DressingBatch(), m: tesserae(s), solid: plan.solid };
  shell(w);
  for (const side of [-1, 1]) {
    const piers = [[-.41, -1.75], [-7.95, -10.9], [-17.1, -20.9], [-27.1, -30.9],
      [-37.1, -40.64], [-46.84, -50.8], [-69.2, -72.9], [-79.1, -81.85]];
    piers.forEach(([south, north], i) => pier(w, side, south, north, i));
    [...nave, -76].forEach((z, i) => arcade(w, side, z, i));
    transept(w, side);
  }
  vault(w, -.4, -49, nave);
  vault(w, -71, -81, [-76]);
  buildCupola(w);
  buildSanctuary(w);
  pavement(w, plan.map);
  if (!s.high) lowSunbeams(w);
  w.b.finish(s.root, 'San Pietro');
  return w.m.ready;
}
