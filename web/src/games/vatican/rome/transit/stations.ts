import * as THREE from 'three';
import { half } from '../../basilica-masonry';
import { createFigures, type FigurePose } from '../figures';
import { dark, edge, end, finish, length, mid, start, Station, steel, wall } from './station-kit';
import { underground } from './station-metro';
import { paving, stops, type StationId } from './station-paint';
import { railHall } from './station-rail';

function platform(s: Station) {
  const y = s.deck, x = (edge + wall) / 2, w = wall - edge;
  const map = paving(s.high, s.metro);
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = length / 8;
  s.b.add(finish(map, s.metro ? .58 : .41, .12), new THREE.PlaneGeometry(w, length).rotateX(-half), [x, y, mid]);
  s.box(0x514a44, [x + .04, (y - .44) / 2, mid], [w - .08, y + .4, length]);
  s.box(0xd6ccb6, [edge + .06, y - .095, mid], [.12, .18, length]);
  s.box(dark, [edge + .083, y - .25, mid], [.076, .13, length]);
  s.box(0x292724, [-.9, -.54, mid], [5.56, .21, length]);
  for (let z = start + 2; z < end; z += 4) {
    s.lamp(0xffca64, [edge + .024, y - .25, z], [.046, .046, .36]);
  }
}

// Just the jambs and reveals; the moving rail scene continues the tunnels.
function portals(s: Station) {
  const w = s.metro ? 2.16 : 2.43, h = s.metro ? 5.19 : 6.5;
  const left = s.metro ? -2.9 : -7.3, right = s.metro ? wall : 16.4, top = s.metro ? 6.9 : 11.7;
  for (const dir of [-1, 1]) {
    const z = dir < 0 ? start : end;
    const concrete = s.metro ? 0x685e51 : 0x8d9292;
    s.box(concrete, [(left + right) / 2, (h + top) / 2, z], [right - left, top - h, .58]);
    s.box(concrete, [(left - w) / 2, (h - .5) / 2, z], [-left - w, h + .5, .58]);
    s.box(concrete, [(right + w) / 2, (h - .5) / 2, z], [right - w, h + .5, .58]);
    s.box(dark, [0, h + .18, z - dir * .34], [2 * w + .73, .36, .27]);
    for (const side of [-1, 1]) {
      s.box(dark, [side * (w + .18), h / 2, z - dir * .34], [.36, h, .27]);
      s.box(0x171b20, [side * (w + .07), h / 2, z + dir * .68], [.15, h, 1.42]);
    }
    s.box(0x171b20, [0, h + .07, z + dir * .68], [2 * w, .15, 1.42]);
    s.lamp(0xffce78, [w + .21, 3.37, z - dir * .5], [.17, .17, .07]);
  }
}

function hangers(s: Station) {
  const y = s.deck + 2.94, top = s.metro ? 4.67 : 5.49;
  for (const z of [-19.8, -5.6, 8.8, 23.3, 39.7, 55.3]) {
    s.box(steel, [4.31, top, z], [3.92, .097, .091]);
    s.sign('direction', [4.06, y, z], [2.56, .8], 0, true);
    for (const x of [3.05, 5.09, 5.99]) s.box(dark, [x, (top + y) / 2, z], [.061, top - y, .058]);
    s.piece(dark, new THREE.CylinderGeometry(.477, .477, .19, s.high ? 36 : 20).rotateX(half), [5.99, y, z]);
    for (const side of [-1, 1]) s.print('roundel', [5.99, y, z + side * .098], [.9, .9], side < 0 ? Math.PI : 0);
  }
}

function bench(s: Station, z: number) {
  const y = s.deck, color = s.stop.accent;
  s.shadow(7.5, z, 1.78, 3.62);
  s.box(dark, [7.5, y + .3, z], [.22, .13, 2.54]);
  for (const dz of [-.91, .91]) {
    s.box(steel, [7.5, y + .15, z + dz], [.19, .3, .12]);
    s.box(dark, [7.49, y + .022, z + dz], [.56, .044, .17]);
  }
  for (const dz of [-.96, -.32, .32, .96]) {
    s.box(color, [7.49, y + .406, z + dz], [.49, .088, .583]);
    s.beam(color, [7.7, y + .425, z + dz], [7.79, y + .98, z + dz], .077, .583);
    if (s.high) s.pipe(color, [7.244, y + .405, z + dz - .291], [7.244, y + .405, z + dz + .291], .045);
  }
  for (const dz of [-1.27, 0, 1.27]) {
    s.pipe(steel, [7.32, y + .34, z + dz], [7.32, y + .66, z + dz], .029);
    s.pipe(steel, [7.3, y + .66, z + dz], [7.74, y + .66, z + dz], .03);
  }
}

function equipment(s: Station, nearBench: number) {
  const y = s.deck;
  for (const z of [-14.8, nearBench, 17.2, 33.2, 49.2, 65.2]) {
    bench(s, z);
    if (s.high || Math.abs(z) < 17) {
      s.shadow(7.64, z + 1.86, .91, .91);
      s.pipe(steel, [7.64, y, z + 1.86], [7.64, y + .85, z + 1.86], .204);
      s.pipe(dark, [7.64, y + .75, z + 1.86], [7.64, y + .89, z + 1.86], .216);
      s.pipe(0x141719, [7.64, y + .88, z + 1.86], [7.64, y + .896, z + 1.86], .151);
    }
  }
  for (const z of [10.97, 42.97]) {
    s.shadow(7.76, z, 1.6, 1.67);
    s.box(s.stop.accent, [7.76, y + .966, z], [.62, 1.932, .879]);
    s.box(dark, [7.44, y + 1.056, z], [.048, 1.425, .784]);
    s.print('tickets', [7.412, y + 1.056, z], [.731, 1.37]);
    s.box(steel, [7.38, y + .533, z], [.156, .042, .644]);
    s.lamp(0xe9fffe, [7.43, y + 1.848, z], [.049, .067, .724]);
  }
}

function suitcase(s: Station, x: number, z: number, color: number, y = s.deck) {
  s.shadow(x, z, .68, .81, y);
  s.box(color, [x, y + .354, z], [.266, .585, .408]);
  s.box(dark, [x, y + .352, z], [.031, .596, .426]);
  for (const dz of [-.128, .128]) {
    s.pipe(dark, [x - .097, y + .051, z + dz], [x + .097, y + .051, z + dz], .052);
    s.pipe(steel, [x + .09, y + .64, z + dz], [x + .09, y + .982, z + dz], .015);
  }
  s.box(dark, [x + .09, y + .983, z], [.054, .047, .31]);
  if (s.high) for (let i = -2; i <= 2; i++) s.box(color, [x - .14, y + .355, z + i * .069], [.02, .49, .034]);
}

function trolley(s: Station, z: number) {
  s.shadow(9.42, z, 1.1, 1.58);
  s.box(steel, [9.42, 1.02, z], [.59, .068, .82]);
  for (const x of [9.18, 9.66]) {
    for (const dz of [-.31, .31]) s.pipe(dark, [x - .035, .903, z + dz], [x + .035, .903, z + dz], .102);
    s.pipe(steel, [x, 1.04, z + .21], [x, 1.95, z + .54], .026);
    s.pipe(steel, [x, 1.06, z - .29], [x, 1.48, z + .36], .023);
  }
  s.pipe(0x0f5e82, [9.13, 1.95, z + .54], [9.71, 1.95, z + .54], .038);
  suitcase(s, 9.42, z - .122, 0xb65f32, 1.056);
}

function travellers(s: Station, nearBench: number) {
  const people = createFigures(s.root, s.high, 30), queue: FigurePose[] = [];
  let id = (Object.keys(stops).indexOf(s.id) + 1) * 317;
  const wait = (x: number, z: number, yaw: number, y = s.deck) => queue.push({ id: ++id, x, y, z, yaw });
  const sit = (z: number) => queue.push({ id: ++id, x: 7.47, y: s.deck, z, yaw: -half, pose: 'sit' });
  sit(nearBench - .32);
  sit(-14.48);
  wait(7.21, s.air ? -3.21 : -2.24, -1.29);
  wait(7.19, s.air ? 3.19 : 6.47, -1.97);
  wait(3.42, -21.65, 2.58);
  wait(4.16, 20.64, -1.36);
  wait(3.63, 38.8, -1.71);
  wait(8.97, s.air ? -10.53 : -8.64, half);
  if (!s.metro) {
    suitcase(s, 7.14, s.air ? -2.61 : -1.64, 0xa04437);
    suitcase(s, 7.12, s.air ? 2.59 : 5.87, 0x197477);
    wait(-4.71, -1.78, 1.1);
    wait(11.87, s.air ? -10.5 : -9.79, half, s.deck + (s.air ? .114 : 0));
  }
  if (s.air) {
    trolley(s, 4.96);
    wait(9.38, 5.86, -.31);
    wait(13.39, 3.13, 1.28);
  }
  if (s.high) {
    sit(nearBench + .96);
    sit(16.24);
    sit(33.52);
    sit(48.88);
    wait(7.12, -10.71, -.54);
    wait(s.air ? 9.13 : 7.21, 7.45, -1.03);
    wait(7.04, 10.93, half);
    wait(3.08, -22.71, 2.13);
    wait(5.18, 19.91, -.95);
    wait(3.96, 30.56, -2.1);
    wait(4.79, 45.77, -1.4);
    wait(3.31, 60.1, -1.85);
    if (!s.metro) {
      wait(-5.68, 10.77, .36);
      suitcase(s, 5.42, 19.43, 0x69452c);
    }
  }
  return (time: number, x: number, z: number) => {
    people.begin(time, { x, y: s.deck + 1.61, z });
    for (const person of queue)
      if (Math.hypot(x - person.x, z - person.z) > .61) people.place(person);
    for (let i = 0; i < 3; i++) {
      const t = (time * (1.21 + .085 * i) + 13 * i) % 76;
      people.place({ id: id + 1 + i, x: 2.7 + i * 1.51, y: s.deck, z: 22 + Math.abs(38 - t),
        yaw: t < 38 ? 0 : Math.PI, speed: 1.21, distance: t });
    }
    people.end();
  };
}

/** Local track level is zero; the first passenger door stops at Z=0 travelling toward -Z. */
export function station(id: StationId, high: boolean) {
  const s = new Station(id, high);
  platform(s);
  if (s.metro) underground(s);
  else railHall(s);
  portals(s);
  hangers(s);
  const nearBench = s.air ? 6.65 : 1.2;
  equipment(s, nearBench);
  const people = travellers(s, nearBench);
  return { root: s.build(), people };
}
