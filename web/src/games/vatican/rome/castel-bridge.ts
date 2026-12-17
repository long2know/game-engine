import * as THREE from 'three';
import { inset, sheet } from '../basilica-masonry';
import { plaque, point, sides, stem, up } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { figure, type Subject } from './castel-figures';
import { arms, south, turn, type Masons } from './castel-stone';
import { installSetts } from './pavement-setts';
import { angelBridge } from './sites';

const { city, castle } = angelBridge, length = castle - city, mid = (city + castle) / 2;
const span = 25, radius = 9.2, rise = 7.85, spring = -9.64;
const plinths = [-224.75, -196, -171, -146, -121, -96];

// Facing the castle: west then east in each pair. The two older apostles
// stand at the city end; the procession starts on the first river pier.
const carvings: [Subject, string, string][] = [
  ['peter', 'HINC HVMILIBVS', 'VENIA'], ['paul', 'HINC RETRIBVTIO', 'SVPERBIS'],
  ['cords', 'IN FLAGELLA', 'PARATVS SVM'], ['column', 'TRONVS MEVS', 'IN COLVMNA'],
  ['crown', 'IN AERVMNA MEA DVM', 'CONFIGITVR SPINA'], ['veil', 'RESPICE IN FACIEM', 'CHRISTI TVI'],
  ['dice', 'SVPER VESTEM MEAM', 'MISERVNT SORTEM'], ['nails', 'ASPICIANT AD ME', 'QVEM CONFIXERVNT'],
  ['scroll', 'REGNAVIT A LIGNO', 'DEVS'], ['cross', 'CVIVS PRINCIPATVS', 'SVPER HVMERVM EIVS'],
  ['sponge', 'POTAVERVNT ME', 'ACETO'], ['reed', 'VVLNERASTI', 'COR MEVM'],
];

function inscriptions(high: boolean) {
  const scale = high ? 1 : .5;
  const ink = plaque('Ponte / inscriptions', 1024 * scale, 1536 * scale, c => {
    c.scale(scale, scale);
    c.fillStyle = '#e5d5b9';
    c.fillRect(0, 0, 1024, 1536);
    c.font = 'bold 42px Georgia, serif';
    c.textAlign = 'center';
    for (const [i, [, a, b]] of carvings.entries()) {
      const x = (i % 2) * 512 + 256, y = Math.floor(i / 2) * 256;
      c.fillStyle = '#fff4cf';
      c.fillText(a, x + 1, y + 117, 452); c.fillText(b, x + 1, y + 174, 448);
      c.fillStyle = '#77614d';
      c.fillText(a, x, y + 114, 452); c.fillText(b, x, y + 171, 448);
    }
  });
  ink.alphaTest = 0;
  ink.userData.finish = 'plaster';
  return ink;
}

function lattice() {
  const grille = plaque('Ponte / wrought iron', 512, 256, c => {
    const dx = 512 / 6;
    for (const sign of sides) for (let j = -2; j < 9; j++) {
      const x = j * dx;
      c.beginPath();
      c.moveTo(x, 0); c.lineTo(x + sign * 2 * dx, 256);
      c.strokeStyle = '#272624'; c.lineWidth = 12; c.stroke();
      c.strokeStyle = '#665c49'; c.lineWidth = 5; c.stroke();
    }
    for (let j = 0; j < 6; j++) for (const y of [64, 192]) {
      c.beginPath(); c.arc((j + .5) * dx, y, 10, 0, turn);
      c.fillStyle = '#34352e'; c.fill();
      c.fillStyle = '#967b54';
      c.fillRect((j + .5) * dx - 4, y - 4, 8, 8);
    }
    c.strokeStyle = '#3e4138'; c.lineWidth = 16;
    c.strokeRect(0, 0, 512, 256);
  });
  grille.side = THREE.DoubleSide;
  grille.userData = { finish: 'bronze' };
  grille.metalness = .52;
  return grille;
}

function lamp({ b, m, s }: Masons, x: number, z: number) {
  const n = s.high ? 9 : 6;
  b.turned(m.iron, [x, 0, z], up, [[.213, 1.21], [.206, 1.31], [.142, 1.36], [.141, 1.52],
    [.089, 1.64], [.063, 1.77], [.047, 3.36], [.086, 3.42], [.077, 3.69], [.161, 3.8]], n);
  for (const y of [1.47, 3.51]) b.cylinder(m.bronze, [x, y, z], y < 2 ? .151 : .094, .055, up, n);
  const glass = s.finish('glass', '#a89b80');
  glass.userData.lantern = true;
  b.cylinder(glass, [x, 4.053, z], .224, .517, up, 6, .142);
  for (let i = 0; i < 6; i++) {
    const a = turn * i / 6, c = Math.cos(a), t = Math.sin(a);
    stem(b, m.iron, [x + .139 * t, 3.772, z + .139 * c], [x + .229 * t, 4.33, z + .229 * c], .017, .018, 4);
  }
  b.turned(m.iron, [x, 0, z], up, [[.116, 4.307], [.263, 4.307], [.253, 4.379],
    [.137, 4.431], [.04, 4.519], [.058, 4.561], [0, 4.63]], 6);
}

function pedestal(w: Masons, index: number, sign: number, ink: THREE.Material) {
  const { b, m, s } = w, x = plinths[index], z = sign * 5.15;
  const i = 2 * index + (sign > 0 ? 1 : 0), [name] = carvings[i];
  const yaw = sign > 0 ? Math.PI : 0, p = point([x, 0, z], yaw);
  s.solid(`Ponte / ${name}`, [x, 1.4, z], [2.26, 2.8, 1.77]);
  for (const [base, top, width, depth, mat] of [
    [-.61, -.14, 2.5, 1.99, m.sand], [-.14, .17, 2.28, 1.73, m.ashlar],
    [.17, 1.05, 2.14, 1.65, m.ashlar], [1.05, 1.22, 2.26, 1.77, m.limestone],
    [1.22, 1.38, 1.96, 1.63, m.pale], [1.38, 1.49, 1.73, 1.51, m.limestone],
    [1.49, 1.57, 1.51, 1.38, m.sand], [1.57, 2.654, 1.379, 1.26, m.pale],
    [2.654, 2.71, 1.46, 1.33, m.sand], [2.71, 2.81, 1.58, 1.46, m.chalk],
    [2.81, 2.845, 1.56, 1.441, m.limestone],
  ] as const) b.box(mat, p(0, (base + top) / 2), [width, top - base, depth], 0, 0, [.28, .18]);
  for (const side of sides) {
    b.box(m.sand, p(0, .61, side * .826), [1.832, .671, .026]);
    b.box(m.limestone, p(0, .61, side * .846), [1.797, .621, .023]);
    b.box(m.sand, p(0, 2.109, side * .63), [1.238, .974, .045]);
    b.box(m.chalk, p(0, 2.109, side * .65), [1.18, .908, .022]);
    b.box(m.limestone, p(side * .695, 2.109), [.043, .97, 1.11]);
    b.box(m.chalk, p(side * .721, 2.109), [.022, .916, 1.056]);
  }
  b.add(ink, inset(new THREE.PlaneGeometry(1.1, .553), 512 * (i % 2), 256 * index, 512, 256,
    [1024, 1536]).rotateY(yaw), p(0, 2.1, .665));
  if (index === 0) arms(w, [x - .74, 2.112, z], south, .951);
  const facing = index === 0 ? south - sign * .22 : yaw + sign * (.126 + .13 * Math.sin(i));
  figure(w, name, [x, 2.845, z], (index === 0 ? 2.79 : 3.042) + .084 * Math.cos(i), facing);
}

async function balustrade(w: Masons, sign: number, grille: THREE.Material, ink: THREE.Material,
  pause?: () => Promise<void>) {
  const { b, m, s } = w, z = sign * 5.183;
  s.solid(`Ponte / parapet ${sign}`, [mid, .61, z], [length, 1.22, .66]);
  for (const [y, h, depth, mat] of [[.16, .32, .532, m.ashlar], [.338, .074, .583, m.pale],
    [1.064, .091, .473, m.sand], [1.144, .106, .631, m.limestone], [1.219, .059, .527, m.chalk]] as const)
    b.box(mat, [mid, y, z], [length, h, depth], 0, 0, [17, h / 8]);
  for (const [i, x] of plinths.entries()) {
    if (i % 3 === 0) await pause?.();
    pedestal(w, i, sign, ink);
    const last = i === plinths.length - 1;
    const next = last ? castle - .34 : plinths[i + 1], bays = last ? 2 : i === 0 ? 12 : 10;
    let left = x + 1.037;
    for (let j = 1; j <= bays; j++) {
      const u = x + (next - x) * j / bays, pier = j < bays || last;
      const right = u - (pier ? .292 : 1.037);
      b.plane(grille, [(left + right) / 2, .691, z], [right - left + .025, .698]);
      if (!pier) break;
      b.box(m.limestone, [u, .683, z], [.61, .75, .448]);
      b.box(m.sand, [u, .687, z], [.49, .609, .467]);
      b.box(m.chalk, [u, .686, z], [.459, .57, .485]);
      b.box(m.pale, [u, 1.197, z], [.673, .173, .659]);
      if (j * 2 === bays && !last) lamp(w, u, z);
      left = u + .292;
    }
  }
}

function deck({ b, m, s }: Masons, art: CommonSurfaces) {
  const map = art.paving.clone(), bumpMap = art.depth.clone();
  map.repeat.set(1, 1); bumpMap.repeat.set(1, 1);
  const setts = new THREE.MeshStandardMaterial({
    name: 'Ponte / sampietrini', map, bumpMap, roughness: .67, bumpScale: .023,
  });
  installSetts(setts, 2.4, /* glsl */`
    float lane = abs(via.y - 5.49);
    float gutter = smoothstep(2.42, 3.18, lane + .26 * (grain.r - .5));
    float polish = (1. - smoothstep(.2, 1.18, abs(lane - 1.26))) * sett.crown;
    sett.color *= 1. - .31 * gutter - .08 * polish;
    sett.rough -= .138 * polish;
  `);
  b.box(m.sand, [mid, -.42, 0], [length, .628, 10.73]);
  b.box(m.ashlar, [mid, -.082, 0], [length, .146, 10.98], 0, 0, [17, .025]);
  b.add(setts, sheet(1, 1, (u, v) => [city + length * u, 0, (1 - 2 * v) * 5.49], [length / 2.4, 10.98 / 2.4]));
  s.solid('Ponte Sant’Angelo / deck', [mid, -.37, 0], [length, .74, 10.98]);
  for (const sign of sides) {
    b.box(m.ashlar, [mid, .035, sign * 4.297], [length, .078, 2.106], 0, 0, [length / 5, .436]);
    b.box(m.limestone, [mid, .039, sign * 3.235], [length, .083, .203]);
    s.solid(`Ponte / marciapiede ${sign}`, [mid, .037, sign * 4.242], [length, .074, 2.216], 0, 'curb');
    for (let j = -2; j <= 2; j++) {
      const x = mid + j * span;
      b.box(m.iron, [x, .006, sign * 2.977], [.55, .016, .288]);
      for (let k = -3; k <= 3; k++) b.box(m.void, [x + k * .064, .015, sign * 2.977], [.043, .008, .238]);
    }
  }
}

function vaults({ b, m, s }: Masons) {
  const shadow = m.ashlar.clone();
  shadow.name = 'Ponte / intrados';
  shadow.color.set('#8e806e');
  const n = s.high ? 33 : 23;
  const curve = (u: number, ext = 0) =>
    [-(radius + ext) * Math.cos(u * Math.PI), spring + (rise + ext) * Math.sin(u * Math.PI)];
  for (let j = -2; j <= 2; j++) {
    const x = mid + span * j;
    b.add(shadow, sheet(n, 1, (u, v) => {
      const [a, y] = curve(u);
      return [x + a, y, 10.64 * (v - .5)];
    }, [4, 1.36]));
    for (const sign of sides) {
      const yaw = sign > 0 ? 0 : Math.PI, p = point([x, 0, 5.22 * sign], yaw);
      const wall = sheet(n, 1, (u, v) => {
        const [a, y] = curve(u);
        return [a, v ? -.7 : y, 0];
      });
      // Bed joints of the spandrels stay horizontal above the curved vault.
      const pos = wall.getAttribute('position'), uv = wall.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (pos.getX(k) + x) / 8, pos.getY(k) / 8);
      b.add(m.ashlar, wall.rotateY(yaw), p(0, 0));
      for (const [lower, upper, depth, mat] of [[0, .94, .093, m.dusk], [.918, 1.02, .15, m.pale],
        [.078, .135, .152, m.limestone]] as const)
        b.add(mat, sheet(n, 1, (u, v) => {
          const [a, y] = curve(u, v ? upper : lower);
          return p(a, y, depth);
        }));
      for (let k = 0; k < n; k++) {
        const key = k === (n - 1) / 2;
        b.add(key || k % 7 === 2 ? m.pale : k % 5 === 3 ? m.sand : m.limestone,
          sheet(1, 1, (u, v) => {
            const [a, y] = curve((k + (u ? .987 : .013)) / n, v ? (key ? 1.108 : .918) : .007);
            return p(a, y, key ? .181 : .119);
          }));
      }
    }
  }
  for (let i = 0; i <= 5; i++) {
    const a = i === 0 ? city : mid + span * (i - 3) + radius;
    const end = i === 5 ? castle : mid + span * (i - 2) - radius;
    const x = (a + end) / 2;
    b.box(m.ashlar, [x, -5.5, 0], [end - a, 9.6, 10.44], 0, 0, [(end - a) / 8, 1.2]);
    s.solid(`Ponte / pier ${i}`, [x, -5.5, 0], [end - a, 9.6, 10.44]);
    if (!i || i === 5) continue;
    s.solid(`Ponte / footing ${i}`, [x, -8.707, 0], [6.706, 1.718, 15.291]);
    for (const [y, h, width, depth, mat] of [
      [-9.07, 1.02, 6.781, 15.42, m.iron], [-8.391, .442, 6.706, 15.291, m.dusk],
      [-8.064, .274, 6.452, 14.926, m.worn], [-6.902, 2.155, 4.144, 13.722, m.ashlar],
      [-5.773, .302, 4.34, 13.841, m.sand], [-5.538, .218, 3.908, 13.412, m.worn],
      [-2.795, 4.801, 2.415, 11.747, m.ashlar], [-.487, .317, 2.769, 12.391, m.limestone],
    ] as const) b.box(mat, [x, y, 0], [width, h, depth], 0, 0, [width / 8, h / 8]);
    const shoulder = new THREE.BoxGeometry();
    const pos = shoulder.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const top = pos.getY(k) > 0;
      pos.setXYZ(k, pos.getX(k) * (top ? 2.43 : 3.869), top ? -4.067 : -5.497,
        pos.getZ(k) * (top ? 11.78 : 13.339));
    }
    shoulder.computeVertexNormals();
    b.add(m.dusk, shoulder, [x, 0, 0]);
  }
}

export async function ponte(w: Masons, art: CommonSurfaces, pause?: () => Promise<void>) {
  vaults(w);
  deck(w, art);
  const grille = lattice(), ink = inscriptions(w.s.high);
  for (const sign of sides) await balustrade(w, sign, grille, ink, pause);
}
