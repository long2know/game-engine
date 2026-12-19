import * as THREE from 'three';
import type { Vec3 } from '../../../../scene';
import { half, sheet, strand, turn } from '../../basilica-masonry';
import { sides } from '../../piazza-stone';
import type { Crowd } from '../crowd';
import { createFigures, type FigurePose } from '../figures';
import { instances, type Placement } from '../furnishings-mesh';
import { amber, Batch, type Car, iron, ivory, red, seal, silver, steel } from './coach-build';
import { tile } from './coach-paint';

function floor(c: Car) {
  const { body, w, start, end, floor: y } = c;
  function strip(x: number, width: number, from: number, to: number) {
    const z = (from + to) / 2, length = to - from;
    body.box(iron, [x, y - .054, z], [width, .104, length]);
    const n = Math.ceil(length / 2.1), l = length / n;
    for (let i = 0; i < n; i++) body.add(tile.floor, new THREE.PlaneGeometry(width, l).rotateX(-half),
      [x, y, from + l * (i + .5)], c.express ? 0x566977 : 0x888e90);
  }
  if (c.bus) {
    strip(0, 1.59, start, end);
    for (const s of sides) {
      let from = start;
      for (const z of c.axles) {
        strip(s * 1.006, .422, from, z - .548);
        from = z + .548;
      }
      strip(s * 1.006, .422, from, end);
    }
  } else {
    strip(0, 2 * w - .11, start, end);
    body.box(iron, [0, y - .036, start - .32 * c.nose], [1.414, .072, .64 * c.nose]);
  }
}

function seating(c: Car) {
  const b = new Batch(), { bus, express, high, cloth } = c;
  const top = express ? 1.277 : bus ? 1.019 : .924, width = bus ? .217 : .227;
  const edge = (t: number) => Math.sign(t) * Math.abs(t) ** .38;
  function pad(y: number, z: number, h: number, depth: number, rake: number) {
    const rows = high ? [[-1, 0], [-1, .78], [-.92, .95], [-.73, 1], [.68, 1], [.88, .97], [1, .79], [1, 0]]
      : [[-1, 0], [-.91, 1], [.91, 1], [1, 0]];
    b.add(tile.white, sheet(high ? 20 : 8, rows.length - 1, (u, v) => {
      const [t, k] = rows[Math.round(v * (rows.length - 1))];
      const lateral = k * edge(Math.sin(u * turn));
      const wrap = rake ? -.044 * lateral ** 4 : 0;
      return [width * lateral, y + t * h, z + wrap + t * rake + k * depth * edge(Math.cos(u * turn))];
    }), [0, 0, 0], express ? iron : cloth);
  }
  b.box(iron, [0, .182, .03], [.086, .364, .142]);
  b.box(steel, [0, .331, -.073], [.315, .08, .31]);
  pad(.407, -.102, .043, .226, 0);
  pad((top + .418) / 2, .163, (top - .418) / 2, .064, .047);
  b.add(tile.fabric, new THREE.PlaneGeometry(.345, .342).rotateX(-half), [0, .452, -.11], cloth);
  b.add(tile.fabric, sheet(8, 1, (u, v) => {
    const x = 2 * u - 1;
    return [.171 * x, .511 + (top - .605) * v, .044 + .079 * v - .019 * x ** 4];
  }), [0, 0, 0], cloth);
  if (express) {
    b.add(tile.white, sheet(high ? 20 : 8, 5, (u, v) => {
      const w = [.0, .88, 1, 1, .82, .0][Math.round(v * 5)];
      return [.18 * w * edge(Math.sin(u * turn)), top - .154 + .164 * v, .18 + .091 * w * edge(Math.cos(u * turn))];
    }), [0, 0, 0], 0xdcd2bd);
    for (const s of sides) {
      b.box(iron, [s * .225, .64, -.042], [.035, .046, .345]);
      if (high) b.rod(steel, [s * .221, .426, .066], [s * .221, .64, -.126], .015);
    }
    if (high) {
      b.box(steel, [0, .863, .243], [.337, .31, .029]);
      b.plate(tile.tray, [0, .863, .259], [.334, .303]);
      b.rod(seal, [-.169, .591, .246], [.169, .591, .246], .012, 8);
      for (let i = -6; i <= 6; i++) b.rod(iron, [i * .026, .5, .174], [i * .026, .591, .246], .004, 4);
    }
  } else if (bus) {
    b.add(tile.white, strand([[-.134, top - .047, .197], [-.119, top + .068, .224],
      [.119, top + .068, .224], [.134, top - .047, .197]], .016, high ? 9 : 5, 5), [0, 0, 0], amber);
  }
  return b.geometry();
}

type Place = (x: number, z: number, yaw: number, occupied?: boolean, raise?: number) => void;

function rows(c: Car, place: Place) {
  const { high } = c;
  if (c.bus) {
    // The opposed seats sit on the wheel housings, leaving the centre step-free.
    for (const z of c.axles) for (const s of sides) for (const d of sides) {
      place(s * .908, z + d * .265, d > 0 ? Math.PI : 0, false, .31);
      if (s < 0) place(-.459, z + d * .265, d > 0 ? Math.PI : 0);
    }
    for (const z of [-.557, 0, .557]) place(-.896, z, -half, !z);
    place(-.879, -1.83, Math.PI, high);
    place(-.879, 1.83, 0);
    place(.879, -1.83, Math.PI, high);
    for (let i = -2; i <= 2; i++) place(.447 * i, 5.339, 0, i === -1);
  } else if (c.express) {
    for (const s of sides) for (const x of [.497, .995]) {
      for (let i = 0; i < 6; i++) {
        place(s * x, -6.54 + i * .92, 0, x >= .6 && s < 0 && (i === 4 || high && i === 1));
      }
      for (let i = 0; i < 8; i++) {
        place(s * x, 2.066 + i * .924, Math.PI, x > .6 && i === 1 && s > 0 || high && i === 4 && s < 0 && x < .6);
      }
    }
  } else {
    let from = c.partition;
    for (const to of [...c.doors.map(z => z - c.leaf), c.end - .24]) {
      const n = Math.floor((to - from - .29) / .495);
      for (const s of sides) for (let i = 0; i < n; i++) {
        const z = from + (i + .5) * (to - from) / n;
        const occupied = s < 0 ? i === 1 && (from < 0 || high) : i === 4 && (from > 0 || high);
        place(s * 1.033, z, s * half, occupied);
      }
      from = to + 2 * c.leaf;
    }
  }
}

function luggage(c: Car, s: number, from: number, to: number) {
  const { body, floor } = c, y = floor + 1.774;
  for (const x of [.781, 1.194]) body.rod(steel, [s * x, y, from], [s * x, y, to], .024);
  body.box(iron, [s * .99, y - .018, (from + to) / 2], [.424, .034, to - from]);
  for (let z = from; z <= to; z += 1.52)
    body.rod(steel, [s * .783, y, z], [s * 1.215, y + .401, z], .023);
  const z = (from + to) / 2 + s * .845;
  body.box(s > 0 ? 0x974333 : 0x375984, [s * .975, y + .128, z], [.363, .255, .608]);
  for (const d of sides) body.box(seal, [s * .975, y + .128, z + d * .219], [.37, .266, .029]);
  body.box(steel, [s * .782, y + .134, z], [.029, .035, .141]);
}

function rails(c: Car) {
  const { body, lights, floor, high, pole, express, bus } = c;
  const from = c.partition + .12, to = c.end - .24, n = Math.ceil((to - from) / 1.88);
  for (let i = 0; i < n; i++) {
    const l = (to - from) / n, z = from + l * (i + .5);
    body.box(steel, [0, floor + 2.2, z - l / 2], [2.28, .019, .026]);
    for (const s of sides) {
      body.box(iron, [s * .503, floor + 2.19, z], [.199, .037, l - .096]);
      lights.box(0xfff5d7, [s * .503, floor + 2.166, z], [.159, .018, l - .145]);
      if (high) body.add(tile.vents, new THREE.PlaneGeometry(.151, l - .166).rotateX(half),
        [s * .936, floor + 2.198, z]);
    }
  }
  for (const s of sides) {
    const x = s * .674, y = floor + 2.016;
    if (express) {
      luggage(c, s, from, -1.72);
      luggage(c, s, 1.72, to);
    } else {
      body.rod(pole, [x, y, from], [x, y, to], .02, 8);
      for (let z = from; z < to; z += 1.416) body.rod(steel, [x, y, z], [x, y + .18, z], .017);
      for (let z = from + .282; z < to; z += high ? .708 : 1.416) {
        if ((!bus || s > 0) && c.doors.some(door => Math.abs(z - door) < c.leaf + .1)) continue;
        body.box(iron, [x, y - .047, z], [.022, .116, .042]);
        if (high) {
          body.rod(steel, [x, y, z - .025], [x, y, z + .025], .026, 10);
          body.rod(seal, [x - .018, y - .096, z], [x + .018, y - .096, z], .019, 8);
          body.rod(steel, [x - .021, y - .096, z], [x + .021, y - .096, z], .008);
        }
        body.add(tile.white, strand([[x, y - .101, z], [x, y - .117, z - .028],
          [x, y - .195, z - .079], [x, y - .214, z - .067], [x, y - .214, z + .067],
          [x, y - .195, z + .079], [x, y - .117, z + .028], [x, y - .101, z]],
        .012, high ? 20 : 8, high ? 7 : 4), [0, 0, 0], bus ? 0xd6a043 : 0x9a2c35);
      }
    }
    for (const door of c.doors) for (const d of sides) {
      const z = door + d * (c.leaf + .093);
      // Keep the boarding path and the rider's diagonal view through the aft leaf clear.
      if (z < from || z > to || s > 0 && !door && d > 0) continue;
      const u = s * (express ? 1.119 : .786);
      const top = express ? floor + 2.196 : y;
      body.rod(pole, [u, floor, z], [u, top, z], .021, high ? 9 : 6);
      if (!express) body.rod(pole, [x, y, z], [u, top, z], .021);
      body.box(iron, [u, floor + .046, z], [.069, .091, .069]);
      if (bus) {
        body.box(amber, [u, floor + 1.173, z], [.073, .151, .096]);
        body.add(tile.white, new THREE.CylinderGeometry(.035, .035, .016, high ? 16 : 8).rotateZ(half),
          [u - s * .041, floor + 1.183, z], seal);
        body.add(tile.white, new THREE.CylinderGeometry(.026, .026, .016, high ? 16 : 8).rotateZ(half),
          [u - s * .047, floor + 1.183, z], red);
        if (high) for (const h of [1.087, 1.259]) body.rod(steel, [u, floor + h - .012, z], [u, floor + h + .012, z], .029, 12);
      } else if (!express) {
        body.box(silver, [s * 1.046, floor + .557, z], [.499, .624, .037]);
        body.rod(steel, [u, floor + .89, z], [s * 1.276, floor + .89, z], .023);
      }
    }
  }
}

function cab(c: Car, place: Place, riders: FigurePose[]) {
  const { body, bus, lights, panes, floor, partition, high } = c;
  const x = bus ? -.605 : -.265, z = bus ? -4.925 : -8.115, y = floor + (bus ? .151 : 0);
  place(x, z, 0, false, y - floor);
  riders.push({ x, y, z, id: 41, yaw: 0, pose: bus ? 'drive' : 'sit' });
  const span = bus ? 1.139 : 2.591, center = bus ? -.597 : 0;
  body.box(iron, [center, floor + .462, partition], [span, .924, .081]);
  body.box(ivory, [center, floor + 1.992, partition], [span, .444, .095]);
  panes.plate(tile.glass, [center, floor + 1.344, partition], [span, .855]);
  for (const s of sides) body.box(iron, [center + s * (span / 2 - .04), floor + 1.341, partition], [.08, .86, .08]);
  lights.plate(tile.display, [center, floor + 1.984, partition + .051], [span * .87, bus ? .161 : .29]);
  body.box(iron, [x, y + .461, z - .803], [bus ? 1.032 : 1.31, .919, .258]);
  body.box(seal, [x, y + .886, z - .742], [bus ? 1.079 : 1.41, .134, .288]);
  lights.plate(tile.console, [x, y + .951, z - .592], [.491, .135]);
  if (bus) {
    body.box(iron, [x, floor + .076, -4.953], [1.103, .152, 1.467]);
    const hub: Vec3 = [x, y + .935, z - .555];
    body.add(tile.white, new THREE.TorusGeometry(.17, .019, 6, high ? 24 : 16).rotateX(-.34), hub, seal);
    body.rod(steel, hub, [x, y + .67, z - .754], .032);
    body.box(iron, hub, [.328, .06, .041]);
    body.rod(c.pole, [.074, floor, -3.93], [.074, floor + 2.18, -3.93], .024);
    body.box(amber, [.074, floor + 1.122, -3.93], [.238, .349, .17]);
    body.box(seal, [.074, floor + 1.165, -3.831], [.188, .153, .031]);
    lights.box(0x69e6c4, [.074, floor + 1.192, -3.812], [.15, .066, .013]);
  } else {
    for (const s of sides) {
      body.box(ivory, [s * .891, floor + 1.344, partition], [.811, .859, .077]);
      body.box(steel, [s * .478, floor + .899, partition + .045], [.028, 1.797, .024]);
      body.rod(steel, [x + s * .362, y + .889, z - .637], [x + s * .362, y + 1.038, z - .559], .024);
    }
    body.box(silver, [.405, floor + .864, partition + .069], [.041, .276, .038]);
    body.plate(tile.route, [.893, floor + 1.486, partition + .041], [.703, .121]);
    body.plate(tile.vents, [-.883, floor + .536, partition + .045], [.549, .416]);
  }
}

export function cabin(root: THREE.Group, c: Car, paint: THREE.Material, crowd: Crowd) {
  const seats: Placement[] = [], riders: FigurePose[] = [];
  let passenger = c.bus ? 4 : c.express ? 24 : 12;
  const place: Place = (x, z, yaw, occupied, raise = 0) => {
    const y = c.floor + raise;
    seats.push({ at: [x, y, z], yaw });
    if (occupied) riders.push({ x, y, z, id: passenger++, yaw: -yaw, pose: 'sit' });
  };
  floor(c);
  rails(c);
  rows(c, place);
  cab(c, place, riders);
  if (!c.bus) {
    for (const { at: [x, y, z], yaw } of seats.slice()) seats.push({ at: [-x, y, c.next - z], yaw: yaw + Math.PI });
    for (const p of riders.slice(0, c.high ? 3 : 1))
      riders.push({ ...p, x: -p.x, z: c.next - p.z, yaw: p.yaw + Math.PI, id: passenger++ });
    riders.push({ id: passenger, pose: 'stand', x: -.61, y: c.floor, z: -.115, yaw: 1.39 });
  }
  instances(root, 'Sedili', seating(c), paint, seats);
  const people = createFigures(root, c.high, riders.length, crowd);
  return (seconds: number, eye: THREE.Vector3) => {
    people.begin(seconds, eye);
    for (const pose of riders) people.place(pose);
    people.end();
  };
}
