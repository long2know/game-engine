import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { walked, walkProgress } from '../../../../engine/walking-path';
import { half, sheet, strand } from '../../basilica-masonry';
import { castPassengers, type Crowd } from '../crowd';
import { createFigures, pair, type FigurePose } from '../figures';
import { caseRail } from '../figures-clothing-hands';
import { dark, edge, end, length, mid, start, Station, steel, wall } from './station-kit';
import { underground } from './station-metro';
import { stops, type StationId } from './station-paint';
import { railHall } from './station-rail';
import { paving } from './station-surfaces';

function platform(s: Station) {
  const y = s.deck, x = (edge + wall) / 2, w = wall - edge;
  s.b.add(paving(s.high, s.metro, length / 8), new THREE.PlaneGeometry(w, length).rotateX(-half), [x, y, mid]);
  s.box(0x514a44, [x + .04, (y - .44) / 2, mid], [w - .08, y + .4, length]);
  const cuts = s.high ? 84 : 12, span = length / cuts;
  for (let i = 0; i < cuts; i++) {
    s.box(i % 5 ? 0xc8bda9 : 0xbcb3a3, [edge + .06, y - .095, start + (i + .5) * span], [.12, .18, span - .01]);
  }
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
    for (const x of [3.05, 5.09, 5.99]) {
      s.box(dark, [x, (top + y) / 2, z], [.061, top - y, .058]);
      if (s.high) s.box(steel, [x, y + (x === 5.99 ? .485 : .44), z], [.136, .08, .095]);
    }
    s.piece(dark, new THREE.CylinderGeometry(.477, .477, .19, s.high ? 36 : 20).rotateX(half), [5.99, y, z]);
    for (const side of [-1, 1]) s.print('roundel', [5.99, y, z + side * .098], [.9, .9], side < 0 ? Math.PI : 0);
  }
}

// Continuous pressed shell: rolled front lip, a dished pan at the rider's
// hip height and a narrower lumbar bend. The end returns follow the sides.
function seat(detail: boolean) {
  const profile = [
    [.256, .366, .045], [.217, .376, .027], [.201, .414, .02], [.221, .441, .012],
    [.267, .453, .003], [.416, .45, .002], [.557, .45, .004], [.631, .473, .012],
    [.671, .552, .016], [.688, .677, .012], [.727, .808, .005], [.753, .937, .01],
    [.768, .974, .035], [.799, .98, .056], [.814, .964, .069],
  ];
  const curve = new THREE.CatmullRomCurve3(profile.map(([x, y, taper]) => new THREE.Vector3(x, y, taper)));
  const rows = detail ? curve.getPoints(42) : curve.getPoints(12);
  const width = detail ? 18 : 7;
  const panel = sheet(width, rows.length - 1, (u, v) => {
    const { x, y, z: taper } = rows[Math.round(v * (rows.length - 1))], t = Math.sin((u - .5) * Math.PI);
    const up = THREE.MathUtils.smoothstep(y, .45, .62);
    const lip = .022 * t ** 4 - .016 * t ** 16;
    const roll = .027 * t ** 8 * THREE.MathUtils.smoothstep(y, .861, .97);
    return [x - up * lip, y + (1 - up) * lip - roll, (.291 - taper) * t];
  });
  // The curve samples are concentrated round the rolled lips. Distribute
  // the perforations by actual distance over the pressed sheet instead.
  const along = [0];
  for (let j = 1; j < rows.length; j++) along.push(along[j - 1] + rows[j].distanceTo(rows[j - 1]));
  const uv = panel.attributes.uv;
  for (let k = 0; k < uv.count; k++) {
    const j = Math.floor(k / (width + 1));
    uv.setXY(k, .5 + .5 * Math.sin((uv.getX(k) - .5) * Math.PI), along[j] / along[rows.length - 1]);
  }
  return panel;
}

function bench(s: Station, z: number) {
  const y = s.deck, detail = Math.abs(z) < (s.high ? 20 : 9);
  s.shadow(7.5, z, 1.78, 3.62);
  s.box(dark, [7.5, y + .3, z], [.22, .13, 2.54]);
  for (const dz of [-.91, .91]) {
    s.box(steel, [7.5, y + .15, z + dz], [.19, .3, .12]);
    s.box(dark, [7.49, y + .022, z + dz], [.56, .044, .17]);
    if (detail) {
      s.shadow(7.49, z + dz, .86, .34);
      for (const x of [7.26, 7.72]) s.box(steel, [x, y + .049, z + dz], [.035, .014, .035]);
    }
  }
  for (const dz of [-.96, -.32, .32, .96]) {
    const wear = .96 + .083 * Math.sin(z * 2.5 + dz * 4.33);
    const enamel = new THREE.Color(s.stop.accent).multiplyScalar(wear);
    s.piece(enamel.getHex(), seat(detail), [7, y, z + dz], 'seat');
    s.box(dark, [7.49, y + .389, z + dz], [.39, .1, .119]);
    if (detail) for (const end of [-1, 1]) {
      const u = z + dz + end * .229;
      s.pipe(steel, [7.663, y + .613, u], [7.685, y + .608, u], .009);
      s.pipe(dark, [7.662, y + .613, u], [7.664, y + .613, u], .0035);
    }
  }
  for (const dz of [-1.27, 0, 1.27]) {
    if (detail) {
      const bar = strand([[.45, .32, 0], [.329, .367, 0], [.31, .565, 0], [.338, .638, 0],
        [.41, .655, 0], [.654, .655, 0], [.703, .623, 0], [.679, .45, 0], [.581, .335, 0]], .026, 24, 12);
      s.piece(0xadb7ba, bar, [7, y, z + dz]);
      s.piece(dark, new RoundedBoxGeometry(.275, .056, .069, 1, .013), [7.5, y + .672, z + dz]);
    } else {
      s.pipe(steel, [7.32, y + .34, z + dz], [7.32, y + .66, z + dz], .029);
      s.pipe(steel, [7.3, y + .66, z + dz], [7.74, y + .66, z + dz], .03);
    }
  }
}

function equipment(s: Station, nearBench: number) {
  const y = s.deck;
  for (const z of [-14.8, nearBench, 17.2, 33.2, 49.2, 65.2]) {
    bench(s, z);
    if (s.high || Math.abs(z) < 17) {
      const n = s.high ? 16 : 8;
      s.shadow(7.64, z + 1.86, .91, .91);
      s.pipe(dark, [7.64, y, z + 1.86], [7.64, y + .073, z + 1.86], .206);
      s.piece(0xb6c0c0, new THREE.CylinderGeometry(.204, .198, .73, n, 1, true), [7.64, y + .42, z + 1.86], 'bin');
      const rim = [[.204, .75], [.216, .78], [.216, .862], [.191, .896], [.149, .887], [.14, .8], [0, .78]];
      s.piece(dark, new THREE.LatheGeometry(rim.map(([r, h]) => new THREE.Vector2(r, h)), n), [7.64, y, z + 1.86]);
    }
  }
  for (const z of [10.97, 42.97]) {
    s.shadow(7.76, z, 1.6, 1.67);
    s.piece(s.stop.accent, new RoundedBoxGeometry(.62, 1.88, .879, 1, .046), [7.76, y + .992, z]);
    s.box(dark, [7.76, y + .05, z], [.597, .1, .81]);
    s.box(dark, [7.44, y + 1.056, z], [.048, 1.425, .784]);
    s.print('tickets', [7.412, y + 1.056, z], [.731, 1.37]);
    s.box(steel, [7.38, y + .533, z], [.156, .042, .644]);
    if (s.high) {
      s.box(dark, [7.392, y + .925, z + .186], [.045, .065, .246]);
      s.lamp(0x9ff7c8, [7.366, y + .925, z + .186], [.008, .013, .181]);
      for (const dz of [-.313, .313]) s.box(steel, [7.38, y + .574, z + dz], [.156, .064, .019]);
    }
    s.lamp(0xe9fffe, [7.43, y + 1.848, z], [.049, .067, .724]);
  }
}

function suitcase(s: Station, x: number, z: number, color: number, y = s.deck, grip = .983) {
  s.shadow(x, z, .68, .81, y);
  s.piece(color, new RoundedBoxGeometry(.266, .585, .408, s.high ? 2 : 1, .05), [x, y + .354, z], 'case');
  const seam = new RoundedBoxGeometry(.11, .596, .42, 1, .05).scale(.28, 1, 1);
  s.piece(0x22282b, seam, [x, y + .352, z]);
  for (const dz of [-.128, .128]) {
    for (const side of [-1, 1]) {
      const u = x + side * .086;
      s.pipe(0x1e2227, [u - .021, y + .038, z + dz], [u + .021, y + .038, z + dz], .038);
      if (s.high) {
        s.pipe(steel, [u, y + .038, z + dz], [u + side * .024, y + .038, z + dz], .016);
        s.box(dark, [u, y + .069, z + dz], [.052, .035, .064]);
      }
    }
    s.pipe(steel, [x + .09, y + .627, z + dz], [x + .09, y + grip, z + dz], .013);
    s.box(dark, [x + .09, y + .647, z + dz], [.048, .025, .043]);
    s.box(dark, [x + .09, y + grip - .009, z + dz], [.046, .052, .048]);
  }
  s.piece(dark, new RoundedBoxGeometry(caseRail.width, caseRail.height, .31, 1, caseRail.radius), [x + .09, y + grip, z]);
  if (s.high || Math.abs(z) < 9) {
    const ridges = sheet(s.high ? 30 : 20, 4, (u, v) => {
      const rib = .013 * Math.sin(5 * Math.PI * u) ** 2;
      return [v === 0 || v === 1 ? -.13 : -.135 - rib, [.114, .136, .347, .565, .587][v * 4], .316 * (u - .5)];
    });
    s.piece(color, ridges, [x, y, z], 'case');
    s.box(steel, [x, y + .518, z - .21], [.018, .065, .006]);
    s.box(0xbac5cb, [x + .09, y + grip + .012, z], [.018, .008, .056]);
    if (Math.abs(z) < 17) s.piece(0xffffff, new THREE.PlaneGeometry(.061, .128).rotateZ(.16).rotateY(-half),
      [x + .064, y + grip - .071, z - .1], 'tag');
  }
  return { x: x + .09, y: y + grip, z };
}

function trolley(s: Station, z: number) {
  s.shadow(9.42, z, 1.1, 1.58);
  s.piece(steel, new RoundedBoxGeometry(.59, .068, .82, 1, .026), [9.42, 1.02, z]);
  for (const x of [9.18, 9.66]) {
    for (const dz of [-.31, .31]) {
      s.pipe(dark, [x - .032, .903, z + dz], [x + .032, .903, z + dz], .102);
      if (s.high) {
        s.pipe(steel, [x - .035, .903, z + dz], [x + .035, .903, z + dz], .061);
        s.box(steel, [x - .039, .955, z + dz], [.013, .117, .046]);
      }
    }
    s.pipe(steel, [x, 1.04, z + .21], [x, 1.95, z + .54], .026);
    s.pipe(steel, [x, 1.06, z - .29], [x, 1.48, z + .36], .023);
  }
  if (s.high) for (const h of [1.59, 1.68, 1.77]) {
    const dz = .21 + (h - 1.04) * .36;
    s.pipe(steel, [9.18, h, z + dz], [9.66, h, z + dz], .012);
  }
  s.pipe(0x0f5e82, [9.13, 1.95, z + .54], [9.71, 1.95, z + .54], .038);
  suitcase(s, 9.42, z - .122, 0xb65f32, 1.056);
}

function travellers(s: Station, nearBench: number, crowd: Crowd) {
  const queue: FigurePose[] = [];
  let id = (Object.keys(stops).indexOf(s.id) + 1) * 317;
  const wait = (x: number, z: number, yaw: number, y = s.deck) => {
    const person: FigurePose = { id: ++id, x, y, z, yaw };
    queue.push(person);
    return person;
  };
  const sit = (z: number, gesture?: FigurePose['gesture']) => {
    queue.push({ id: ++id, x: 7.47, y: s.deck, z, yaw: -half, pose: 'sit', gesture });
  };
  sit(nearBench - .32, s.metro ? 'rest' : 'read');
  sit(-14.48, 'lean');
  const first = wait(7.21, s.air ? -3.21 : -2.24, -1.29);
  const second = wait(7.19, s.air ? 3.19 : 6.47, -1.97);
  sit(nearBench + .96, s.metro ? 'read' : 'lean');
  wait(3.42, -21.65, 2.58);
  wait(4.16, 20.64, -1.36).gesture = 'call';
  wait(3.63, 38.8, -1.71);
  wait(8.97, s.air ? -10.53 : -8.64, half);
  if (!s.metro) {
    first.suitcase = { ...suitcase(s, first.x - .423, first.z + .369, 0xa04437, s.deck, .91), side: -1 };
    second.suitcase = { ...suitcase(s, second.x - .423, second.z - .369, 0x197477, s.deck, .968), side: 1 };
    wait(-4.71, -1.78, 1.1);
    wait(11.87, s.air ? -10.5 : -9.79, half, s.deck + (s.air ? .114 : 0));
  }
  if (s.air) {
    trolley(s, 4.96);
    wait(9.38, 5.86, -.31);
    wait(13.39, 3.13, 1.28);
  }
  const extras = queue.length;
  sit(16.24, 'fold');
  sit(33.52, 'read');
  sit(48.88);
  wait(7.12, -10.71, -.54);
  wait(s.air ? 9.32 : 7.21, 7.45, -1.03);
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
  const endExtras = queue.length;
  if (!s.metro) {
    const z = s.air ? 2.61 : 3.19;
    const a = wait(10.73, z, 2.29), b = wait(11.61, z + .72, -.87);
    a.gesture = 'chat';
    b.gesture = 'listen';
    pair(a, b);
    suitcase(s, 11.89, z + .31, 0x34526f);
    if (!s.air) {
      wait(9.27, 5.97, 1.36);
      wait(12.63, -2.38, -1.68);
    }
  }
  const pause = 1.41;
  const platform = Array.from({ length: 3 }, (_, i) => {
    const leg = 38 / (1.21 + .085 * i), speed = 38 / (leg - pause);
    const person: FigurePose = { id: id + 1 + i, x: 2.7 + i * 1.51, y: s.deck, z: 60, yaw: 0, pace: speed };
    return { person, from: 22, span: 38, speed, initial: leg * (1 + 13 * i / 38) };
  });
  const aisles = s.metro ? [] : Array.from({ length: 3 }, (_, i) => {
    const x = i === 0 ? 8.58 : s.air ? 10.79 + i * 1.89 : 13.53 + i * .91;
    // Someone juggling a call and a backpack takes shorter, slower steps
    // than the travellers overtaking them on the way to the gate.
    const span = s.air ? 19 : i ? 28 : 21, speed = i ? 1.02 + .19 * i : .814;
    const from = s.air ? -3.38 : i ? -13 : -5.34;
    const person: FigurePose = { id: id + 4 + i, x, y: s.deck, z: from + span / 2, yaw: 0, pace: speed,
      gesture: i === 0 ? 'call' : undefined };
    return { person, from, span, speed, initial: (11.68 * i + (s.air ? 3.83 : 16.22)) / speed };
  });
  castPassengers([...queue, ...aisles.map(a => a.person)]);
  if (!s.high) {
    // Keep commuters on the visible stretch of platform. Trim distant
    // silhouettes only, after allocating the same faces on both presets.
    for (let i = endExtras - 1; i >= extras; i--) if (Math.abs(queue[i].z) > 24) queue.splice(i, 1);
  }
  const walkers = platform.concat(aisles);
  const people = createFigures(s.root, s.high, queue.length + walkers.length, crowd, 'station');
  return (time: number, eye: THREE.Vector3) => {
    const { x, z } = eye;
    people.begin(time, eye);
    for (const person of queue)
      if (Math.hypot(x - person.x, z - person.z) > .61) people.place(person);
    for (const { person, from, span, speed, initial } of walkers) {
      const leg = span / speed + pause, elapsed = time + initial;
      const index = Math.floor(elapsed / leg), clock = elapsed - index * leg, back = index % 2;
      const d = walkProgress(clock, span, speed, person);
      person.z = from + (back ? span - d : d);
      if (Math.hypot(x - person.x, z - person.z) < .71) continue;
      const turn = THREE.MathUtils.smoothstep(clock, leg - pause, leg);
      person.yaw = Math.PI * (1 - back - turn);
      person.pivot = turn > 0 && turn < 1 ? -turn : undefined;
      person.distance = walked(elapsed, initial, leg, span, speed, d);
      people.place(person);
    }
    people.end();
  };
}

/** Local track level is zero; the first passenger door stops at Z=0 travelling toward -Z. */
export function station(id: StationId, high: boolean, crowd: Crowd) {
  const s = new Station(id, high);
  platform(s);
  if (s.metro) underground(s);
  else railHall(s);
  portals(s);
  hangers(s);
  const nearBench = s.air ? 6.65 : 1.2;
  equipment(s, nearBench);
  const people = travellers(s, nearBench, crowd);
  return { root: s.build(), people };
}
