import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { sheet } from '../basilica-masonry';
import { plaque, point, sides, stem, up } from '../piazza-stone';
import { arch, landing, plaqueAt, tunnel, wall, type Rooms } from './castel-passages';
import { south, turn } from './castel-stone';

// P. Vitti, plans and sections 6–7, 10–13, §§14–19:
// https://books.openedition.org/puc/29049. The continuous Rome terrain
// puts the Dromos at the threshold, not below the modern approach stair.
const threshold = .12, upper = threshold + 11;
export const cella = upper + 1;
const atrium = -20, halfRoom = 3.225, halfRamp = 1.56;
const radius = Math.hypot(atrium, 3), angle = Math.atan2(3, -atrium);
const sweep = turn - 2 * angle;

function dromos(g: Rooms) {
  const { b, m, light, hit } = g;
  const entry = -41.7, length = atrium - halfRoom - entry;
  landing(g, [(-44.12 + entry) / 2, threshold, 0], entry + 44.12, 3.976);
  b.box(m.sand, [-44.089, threshold / 2, 0], [.062, threshold, 3.976]);
  b.add(m.ashlar, sheet(16, 3, (u, v) => {
    const z = (1 - 2 * u) * 1.988, y = 4.021 - .677 * (z / 1.988) ** 2;
    return [entry, y + (6.6 - y) * v, z];
  }, [.5, .42]));
  for (const side of sides)
    b.box(m.sand, [entry, 1.95, side * 1.896], [.18, 3.9, .192]);
  light([-44.05, 1.97, 0], 16, true);
  landing(g, [entry + length / 2, threshold, 0], length, 3.6);
  tunnel(g, point([entry, threshold, 0], 0), length, 1.8, 4.55, 1.8, m.ashlar);
  for (const x of [-40.3, -33.14, -25.98]) {
    b.add(m.worn, sheet(1, 18, (u, v) => [x + u * .36, threshold + 4.55 + 1.756 * Math.sin(v * Math.PI),
      -1.756 * Math.cos(v * Math.PI)]));
    for (const side of sides) b.box(m.dusk, [x + .18, 4.62, side * 1.748], [.58, .18, .197]);
  }

  landing(g, [atrium, threshold, 0], 2 * halfRoom, 6, 8.2);
  arch(g, [atrium - halfRoom, threshold, 0], -south, 6, 1.8, 4.55, 1.8, 8.2);
  wall(g, [atrium, threshold, -3], 0, 2 * halfRoom, 8.2);
  arch(g, [atrium, threshold, 3], Math.PI, 2 * halfRoom, 1.55, 4.26, halfRamp, 8.2);
  const end: Vec3 = [atrium + halfRoom, threshold, 0], apse = point(end, south);
  arch(g, end, south, 6, 1.46, 5, 1.46, 8.2);
  // The colossus is gone; only the deep empty conch and its footing remain.
  b.add(m.brick, sheet(18, 12, (u, v) =>
    apse(-1.46 * Math.cos(Math.PI * u), v * 5, -1.46 * Math.sin(Math.PI * u)), [.58, .625]));
  b.add(m.core, sheet(18, 8, (u, v) => {
    const r = 1.46 * Math.cos(south * v);
    return apse(-r * Math.cos(Math.PI * u), 5 - 1.46 * Math.sin(south * v), -r * Math.sin(Math.PI * u));
  }, [.16, .25]));
  b.box(m.ashlar, apse(0, .287, -.61), [2.92, .574, 1.86], 0, south, [.4, .078]);
  hit('nicchia', apse(0, 1.7, -.61), [2.92, 3.4, 1.86], south);
  g.lamp(apse(0, .65, -.24), south);
  plaqueAt(g, apse(2.216, 1.65, .075), south, 'Rampa elicoidale  →');

  // A scale model in the vestibule explains the lost cylindrical facing.
  const shelf: Vec3 = [atrium, .57, -2.025];
  b.box(m.iron, shelf, [1.7, .9, 1.7]);
  hit('plastico', shelf, [1.7, .9, 1.7]);
  b.box(m.limestone, [atrium, 1.113, -2.025], [1.54, .186, 1.54]);
  b.turned(m.pale, [atrium, 1.18, -2.025], up,
    [[.66, 0], [.66, .274], [.69, .292], [.68, .347], [.57, .378], [.24, .498], [.237, .699], [0, .71]], 36);
  for (let i = 0; i < 30; i++) b.cylinder(m.marble,
    [atrium + .658 * Math.cos(turn * i / 30), 1.35, -2.025 + .658 * Math.sin(turn * i / 30)], .018, .265, up, 5);
  light([atrium, 2.53, -1.33], 3.7);
}

function tesserae(high: boolean) {
  const scale = high ? 1 : .5;
  const floor = plaque('Castel / lacerti musivi', 512 * scale, 1024 * scale, c => {
    c.scale(scale, scale);
    c.fillStyle = '#64574d'; c.fillRect(0, 0, 512, 1024);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 128; i++) {
      const r = Math.sin(i * 157 + j * 23.2), y = j * turn / 256;
      const edge = Math.min(i, 128 - i) - r * 2;
      const intact = edge < 8 + 9 * Math.sin(3 * y + i * .053) + 4 * Math.cos(11 * y + i * .11);
      c.fillStyle = intact ? r < -.36 ? '#c1b598' : '#dfd6bf' : r < 0 ? '#7e746a' : '#756657';
      c.fillRect(i * 4 + .35 * r, j * 4, 3.5, 3.6);
    }
    for (let j = 0; j < 10; j++) {
      c.fillStyle = '#372b2044'; c.fillRect(88, j * 102.4, 336, 1.7);
    }
  });
  floor.userData.finish = 'plaster';
  floor.map!.wrapS = floor.map!.wrapT = THREE.RepeatWrapping;
  floor.alphaTest = 0;
  return floor;
}

async function helix(g: Rooms, pause?: () => Promise<void>) {
  const { b, m, hit } = g;
  const length = radius * sweep;
  // Trim both ends on the flat vestibule walls z=±3, rather than letting
  // the inner and outer edges of a radial cut leave triangular cracks.
  const p = (along: number, y: number, d: number): Vec3 => {
    const r = radius + d, a = Math.asin(3 / r), t = along / length;
    const theta = a + (turn - 2 * a) * t;
    return [-r * Math.cos(theta), threshold + (upper - threshold) * t + y, r * Math.sin(theta)];
  };
  const n = 160, outside = radius + halfRamp;
  // A continuous rendered slope sits on overlapping, tangent step boxes.
  // The landing datum is exactly the height of the first/last box.
  for (let i = 0; i <= n; i++) {
    const a = angle + sweep * i / n;
    hit('rampa elicoidale', p(length * i / n, -.11, 0),
      [2 * outside * Math.tan(sweep / (2 * n)) + .016, .22, 2 * halfRamp + .1], south + a, true);
  }
  const walls = 56;
  for (const sign of sides) for (let i = 0; i < walls; i++) {
    const t = (i + .5) / walls, d = sign * (halfRamp + .041);
    const a = Math.asin(3 / (radius + d)), delta = turn - 2 * a;
    hit('ambulacro', p(length * t, 1.68, d),
      [(radius + d) * delta / walls + .12, 3.9, .282], south + a + t * delta);
  }
  b.add(tesserae(g.s.high), sheet(8, 2 * n, (u, v) => p(v * length, 0, halfRamp * (2 * u - 1)), [1, 18]));
  await pause?.();
  tunnel(g, p, length, halfRamp, 4.26, halfRamp, m.brick, [.24, .5, .76].map(t => length * t));

  const station = (z: number): Vec3 => [atrium, upper, z];
  landing(g, station(-.6), 3.55, 4.8);
  // A much smaller doorway punctures the later wall across the ramp.
  arch(g, station(-3.21), Math.PI, 3.55, 1.14, 2.42, 1.05, 6.08, m.brick);
  arch(g, station(-3), 0, 3.55, 1.14, 2.42, 1.05, 7.24, m.brick);
  wall(g, [atrium - 1.775, upper, -.6], -south, 4.8, 7.24);
  plaqueAt(g, [atrium - 1.756, upper + 1.63, -.37], -south, 'Uscita  →');
  wall(g, station(1.8), Math.PI, 3.55, 7.24, m.brick);
  plaqueAt(g, [atrium, upper + 1.63, 1.773], Math.PI, '←  Sala delle Urne');
  const start = atrium + 1.775, run = -4.175 - start;
  wall(g, [start, upper, -2.4], south, 1.2, 7.24);
  arch(g, [start, upper, 0], south, 3.6, 1.6, 3.82, 1.6, 7.24);
  for (const sign of sides) {
    b.box(m.ashlar, [atrium + 1.36 * sign, upper + 7.33, -.6], [.83, .3, 4.8], 0, 0, [.11, .6]);
    b.box(m.ashlar, [atrium, upper + 7.33, -.6 + 1.84 * sign], [1.9, .3, 1.12], 0, 0, [.24, .14]);
  }
  b.box(g.sky, [atrium, upper + 7.48, -.6], [1.9, .06, 2.56]);
  g.light([atrium, upper + 4.65, -.6], 10.2, true);
  g.lamp([atrium, upper + .39, 1.692], Math.PI);
  const slope = (x: number, y: number, z: number): Vec3 => [start + x, upper + x / run + y, z];
  b.add(m.ashlar, sheet(28, 6, (u, v) => slope(u * run, 0, 1.6 - 3.2 * v), [run / 8, .4]));
  for (let i = 0; i <= 16; i++)
    hit('diametrale', slope(i * run / 16, -.1, 0), [run / 16, .2, 3.2], 0, true);
  tunnel(g, slope, run, 1.6, 3.82, 1.6, m.brick);
}

function inscription() {
  return plaque('Castel / Animula', 768, 416, c => {
    c.fillStyle = '#d5cabb'; c.fillRect(0, 0, 768, 416);
    c.strokeStyle = '#6f5e50'; c.lineWidth = 3; c.strokeRect(12, 12, 744, 392);
    c.font = '38px Georgia, serif'; c.textAlign = 'center';
    for (const [i, text] of ['ANIMVLA · VAGVLA · BLANDVLA', 'HOSPES · COMESQVE · CORPORIS',
      'QVAE · NVNC · ABIBIS · IN · LOCA', 'PALLIDVLA · RIGIDA · NVDVLA', 'NEC · VT · SOLES · DABIS · IOCOS'].entries()) {
      c.fillStyle = '#fff2de'; c.fillText(text, 385, 101 + i * 62, 684);
      c.fillStyle = '#594639'; c.fillText(text, 384, 99 + i * 62, 684);
    }
  });
}

function chamber(g: Rooms) {
  const { b, m, light, hit } = g;
  landing(g, [0, cella, 0], 8.35, 8.1);
  arch(g, [-4.175, cella, 0], -south, 8.1, 1.6, 3.82, 1.6, 10.9);
  arch(g, [4.175, cella, 0], south, 8.1, 1.8, 2.65, 1.8, 10.9);
  b.add(m.core, sheet(16, 28, (u, v) => [(u - .5) * 8.35, cella + 7.85 + 2.92 * Math.sin(v * Math.PI),
    -4.05 * Math.cos(v * Math.PI)], [.26, 1.4]));
  for (const sign of sides) {
    const at: Vec3 = [0, cella, sign * 4.05], yaw = sign < 0 ? 0 : Math.PI;
    const p = point(at, yaw);
    arch(g, at, yaw, 8.35, 1.8, 2.65, 1.8, 4.95);
    // Two splayed bocche di lupo open high above the empty arcosolia.
    for (const edge of sides) wall(g, p(edge * 3.0125, 4.95), yaw, 2.325, 2.9);
    const well = (u: number, v: number, t: number) =>
      p((u - .5) * (3.7 - 1.95 * t), 4.95 + 4.17 * t + (2.9 - .84 * t) * v, -4.34 * t);
    for (const edge of [0, 1]) {
      b.add(m.brick, sheet(8, 8, (u, v) => well(edge ? 1 - u : u, edge, v), [.43, .76]));
      b.add(m.ashlar, sheet(6, 8, (u, v) => well(edge, edge ? u : 1 - u, v), [.34, .76]));
    }
    b.plane(g.sky, well(.5, .5, 1), [1.76, 2.07], yaw);
    for (let i = 1; i < 8; i++) stem(b, m.iron, well(i / 8, 0, .86), well(i / 8, 1, .86), .025);
    light(p(0, 6.57, .95), 12, true);
    light(p(0, 4.9, 2.4), 4.5, true);
    b.box(m.worn, p(0, 7.89, .038), [8.35, .27, .205]);
    const shelf = p(0, .432, -.653);
    b.box(m.worn, shelf, [3.6, .864, 1.72]);
    b.box(m.pale, p(0, .884, -.66), [3.68, .134, 1.852]);
    hit('arcosolio', shelf, [3.66, .95, 1.852]);
    for (const edge of sides)
      b.box(m.ashlar, p(edge * 1.925, 1.35, -.78), [.25, 2.76, 1.61], 0, 0, [.19, .34]);
    b.add(m.brick, sheet(16, 3, (u, v) => p(-1.8 * Math.cos(u * Math.PI), 2.65 + 1.8 * Math.sin(u * Math.PI),
      v * 1.5 - 1.5), [.71, .19]));
    wall(g, p(0, 0, -1.5), yaw, 3.6, 4.55);
    if (sign < 0) {
      b.box(m.dusk, p(0, 2.237, -1.426), [2.36, 1.32, .164]);
      b.plane(inscription(), p(0, 2.237, -1.337), [2.25, 1.21], yaw);
    }
    light(p(0, 2.37, .054), 3.12);
    for (const edge of sides) {
      const x = edge * 3.385;
      g.lamp(p(x, .36, .09), yaw);
      for (let j = 0; j < 8; j++) for (const d of [-.54, .28])
        b.plane(m.recess, p(x + edge * d, 1.12 + .796 * j, .009), [.073, .125], yaw);
    }
  }
  landing(g, [4.925, cella, 0], 1.5, 3.6);
  tunnel(g, point([4.175, cella, 0], 0), 1.5, 1.8, 2.65, 1.8, m.ashlar);
  arch(g, [5.675, cella, 0], south, 3.6, 1.5, 2.58, .74, 4.62);
  plaqueAt(g, [4.104, cella + 1.68, -2.99], south, 'Cortile dell’Angelo  ↑');
}

export async function mausoleumVisit(g: Rooms, pause?: () => Promise<void>) {
  dromos(g);
  await pause?.();
  await helix(g, pause);
  chamber(g);
}
