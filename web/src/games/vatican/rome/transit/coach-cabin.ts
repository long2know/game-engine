import * as THREE from 'three';
import type { Vec3 } from '../../../../scene';
import { half, sheet, strand, turn } from '../../basilica-masonry';
import { point, sides } from '../../piazza-stone';
import { castPassengers, type Crowd } from '../crowd';
import { createFigures, figureSeed, type FigurePose } from '../figures';
import { caseRail } from '../figures-clothing-hands';
import { ticketLift } from '../figures-gait';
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
  for (const s of sides) {
    const x = s * (c.express ? .279 : .371);
    body.box(iron, [x, y + .002, (start + end) / 2], [.008, .004, end - start]);
  }
}

function seating(c: Car) {
  const b = new Batch(), { bus, express, high, cloth } = c;
  const top = express ? 1.277 : bus ? 1.019 : .924, width = bus ? .217 : .227;
  const edge = (t: number) => Math.sign(t) * Math.abs(t) ** .38;
  function pad(y: number, z: number, h: number, depth: number, rake: number) {
    const rows = high ? [[-1, 0], [-1, .78], [-.92, .95], [-.73, 1], [.68, 1], [.88, .97], [1, .79], [1, 0]]
      : [[-1, 0], [-1, .8], [-.89, 1], [.89, 1], [1, .8], [1, 0]];
    b.add(tile.white, sheet(high ? 20 : 12, rows.length - 1, (u, v) => {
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
    b.rounded(iron, [0, .863, .238], [.356, .328, .035], .014);
    b.box(steel, [0, .863, .243], [.337, .31, .029]);
    b.plate(tile.tray, [0, .863, .259], [.334, .303]);
    if (high) {
      b.rod(seal, [-.169, .591, .246], [.169, .591, .246], .012, 8);
      for (let i = -6; i <= 6; i++) b.rod(iron, [i * .026, .5, .174], [i * .026, .591, .246], .004, 4);
      b.rounded(seal, [0, .993, .269], [.122, .033, .034], .008);
      b.box(steel, [0, .991, .287], [.081, .012, .004]);
      for (const side of sides) b.rod(steel, [.092 * side, .708, .264], [.141 * side, .708, .264], .008, 7);
    }
    b.plate(tile.cloth, [0, 1.201, .281], [.261, .088]);
  } else if (bus) {
    b.add(tile.white, strand([[-.134, top - .047, .197], [-.119, top + .068, .224],
      [.119, top + .068, .224], [.134, top - .047, .197]], .016, high ? 9 : 5, 5), [0, 0, 0], amber);
  }
  return b.geometry();
}

type Place = (x: number, z: number, yaw: number, occupied?: boolean, raise?: number) => void;

function rows(c: Car, place: Place) {
  if (c.bus) {
    // The opposed seats sit on the wheel housings, leaving the centre step-free.
    for (const z of c.axles) for (const s of sides) for (const d of sides) {
      place(s * .908, z + d * .265, d > 0 ? Math.PI : 0, false, .31);
      if (s < 0) place(-.459, z + d * .265, d > 0 ? Math.PI : 0);
    }
    for (const z of [-.557, 0, .557]) place(-.896, z, -half, !z);
    place(-.879, -1.83, Math.PI, true);
    place(-.879, 1.83, 0);
    place(.879, -1.83, Math.PI, true);
    for (let i = -2; i <= 2; i++) place(.447 * i, 5.339, 0, i === -1);
  } else if (c.express) {
    // Two facing bays, with knee room between opposing seats. On the
    // vestibule side a pair looks back at the boarding platform.
    const front = [-6.64, -5.36, -4.71, -3.41, -2.74, -1.88];
    for (const s of sides) for (const x of [.497, .995]) {
      for (const [i, z] of front.entries()) {
        const reverse = i === 0 || i === 2 || (i >= 4 && s < 0);
        const occupied = x > .6 ? s < 0 ? i === 4 || i === 1 : i === 5 || i === 2 :
          s < 0 ? i === 5 || i === 3 : i === 1 || i === 4;
        place(s * x, z, reverse ? Math.PI : 0, occupied);
      }
      for (let i = 0; i < 8; i++) {
        place(s * x, 2.066 + i * .924, Math.PI, x > .6 && i === 1 && s > 0 || i === 4 && s < 0 && x < .6);
      }
    }
    const { body, floor: y } = c, near = front[5];
    for (const z of [-6, -4.06]) for (const s of sides) {
      body.rounded(0xc2b092, [1.063 * s, y + .752, z], [.424, .042, .374], .018);
      body.rod(steel, [1.274 * s, y + .46, z], [.986 * s, y + .73, z], .021);
      if (z === -6 && s < 0) continue;
      body.add(tile.white, new THREE.CylinderGeometry(.036, .028, .103, 10),
        [1.1 * s, y + .824, z + .058], s < 0 ? 0x714937 : ivory);
      body.add(tile.white, new THREE.CylinderGeometry(.039, .038, .009, 10), [1.1 * s, y + .88, z + .058], seal);
    }
    // A folded paper peeks above the mesh pocket; a scarf is slung
    // over the unoccupied aisle seat rather than printed on every cover.
    body.add(tile.paper, new THREE.PlaneGeometry(.227, .19).rotateX(-.26).rotateZ(-.071),
      [1.024, y + .626, near + .222]);
    const drape = (u: number, v: number): Vec3 => {
      const a = Math.min(Math.PI, v * 12.6);
      const fold = .014 * Math.sin(15.6 * u + 4.3 * v) + .004 * Math.cos(31 * u - 5 * v);
      return [.405 + .164 * u + .037 * Math.sin(3.43 * v),
        y + 1.247 + .053 * Math.sin(a) + fold * .6 - Math.max(0, v - .25) * (.648 + .045 * u),
        near + .188 - .124 * Math.cos(a) + fold - .027 * v * v];
    };
    body.add(tile.fabric, sheet(12, 18, drape), [0, 0, 0], 0xb55838);
    for (const v of [.879, .908, .976]) body.add(tile.white, sheet(12, 1, (u, t) => {
      const [x, y, z] = drape(u, v + .012 * t);
      return [x, y, z + .003];
    }), [0, 0, 0], 0xf1b68b);
  } else {
    let from = c.partition;
    for (const to of [...c.doors.map(z => z - c.leaf), c.end - .24]) {
      const n = Math.floor((to - from - .29) / .495);
      for (const s of sides) for (let i = 0; i < n; i++) {
        const z = from + (i + .5) * (to - from) / n;
        const occupied = s < 0 ? i === 1 : i === 4;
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
  for (const [i, tint] of [0x704742, 0x236469, 0x404659, 0x985229].entries()) {
    if (i === (s < 0 ? 1 : 2)) continue;
    const z = from + (.131 + i * .237 + s * .041) * (to - from);
    const length = .574 + .051 * i, h = .241 + .024 * (i % 3);
    const shell = (s > 0) === (from > 0) ? tint : [0x234158, 0xc3a479, 0x5c7567, 0x652b37][i];
    body.rounded(shell, [s * .975, y + h / 2, z], [.363, h, length], .051);
    body.box(iron, [s * .791, y + h * .44, z], [.007, .017, length - .04]);
    for (const d of sides) {
      const x = s * .973, end = z + d * length * .33;
      body.rounded(seal, [x, y + h / 2, end], [.381, h + .013, .055], .021);
      body.box(steel, [s * .78, y + .071, end], [.014, .06, .041]);
    }
    body.rod(seal, [s * .77, y + .136, z - .089], [s * .77, y + .136, z + .089], .012);
    if (i === 0) body.plate(tile.tag, [s * .757, y + .089, z + .06], [.049, .117], -half * s);
    if (i === 3 && from < 0)
      body.plate(tile.paper, [s * .789, y + .172, z - .072], [.116, .071], -half * s);
  }
}

// Keep the roller under the forearm rather than bending the wrist to fit
// the aisle. The telescopes, paper label and fingers share a rail frame.
export function rollerPose(rider: Pick<FigurePose, 'x' | 'y' | 'z'>) {
  const yaw = -.34, grip = .981;
  const p = point([rider.x + .353, rider.y, rider.z + .408], yaw);
  const handle = p(-.058, grip);
  const suitcase = { side: 1, x: handle[0], y: handle[1], z: handle[2], turn: yaw };
  const matrix = new THREE.Matrix4(), centre = new THREE.Vector3(...p(0, 0)), at = new THREE.Vector3();
  function move(time: number) {
    // Clear the aisle after checking the ticket. Roll the case back on
    // its wheels, and solve the hand against that same rigid transform.
    const draw = 1 - ticketLift(time - .24);
    const angle = -.18 * draw;
    matrix.makeRotationY(angle);
    at.copy(centre).applyMatrix4(matrix).negate().add(centre);
    at.x -= .089 * draw;
    at.z += .101 * draw;
    matrix.setPosition(at);
    at.fromArray(handle).applyMatrix4(matrix);
    suitcase.x = at.x;
    suitcase.z = at.z;
    suitcase.turn = yaw + angle;
    return matrix;
  }
  return { p, yaw, grip, handle, suitcase, move };
}

function handLuggage(root: THREE.Group, paint: THREE.Material, rider: FigurePose) {
  const body = new Batch();
  const { p, yaw, grip, handle, suitcase, move } = rollerPose(rider);
  body.rounded(0x9b543f, p(0, .332), [.296, .56, .427], .043, yaw);
  body.rounded(iron, p(0, .332), [.023, .566, .431], .011, yaw);
  for (const d of sides) {
    body.rounded(0x63372b, p(.075, .612, .079 * d), [.035, .014, .041], .006, yaw);
    body.rod(iron, p(.075, .615, .079 * d), p(.078, .641, .058 * d), .009);
    body.rounded(0x8b4834, p(-.013, .611, .141 * d), [.065, .017, .031], .006, yaw);
    body.rounded(steel, p(-.008, .623, .141 * d), [.044, .007, .021], .003, yaw);
  }
  body.rounded(0x412720, p(.078, .643), [.028, .024, .124], .01, yaw);
  for (const s of sides) {
    const at = s * .147;
    for (const d of sides) body.rod(iron, p(d * .099, .038, at), p(d * .124, .038, at), .039, 8);
    body.rod(steel, p(-.058, .605, at), p(-.058, grip, at), .012, 10);
    body.rounded(seal, p(-.058, .616, at), [.042, .036, .037], .006, yaw);
    body.rounded(seal, p(-.058, grip - .009, at), [.046, .052, .048], .011, yaw);
  }
  for (let i = -2; i <= 2; i++)
    body.rod(0x88452e, p(.144, .125, .069 * i), p(.144, .54, .069 * i), .011);
  body.rounded(seal, handle, [caseRail.width, caseRail.height, .34], caseRail.radius, yaw);
  for (const s of sides) {
    body.rounded(steel, p(-.058, grip - .026, s * .147), [.032, .011, .036], .005, yaw);
    body.rounded(iron, p(-.058, grip, s * .11), [.038, .031, .031], .01, yaw);
    body.rounded(silver, p(-.058, grip, s * .126), [.039, .032, .004], .002, yaw);
  }
  body.rounded(steel, p(-.058, grip + .013), [.017, .007, .058], .003, yaw);
  body.plate(tile.tag, p(-.058, grip - .067, .172), [.053, .127], yaw);
  rider.suitcase = suitcase;
  rider.gesture = 'ticket';
  const bag = new THREE.InstancedMesh(body.geometry(), paint, 1);
  bag.name = 'Roma / bagaglio a mano';
  bag.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bag.computeBoundingSphere();
  bag.boundingSphere!.radius += .2;
  root.add(bag);
  const phase = 41 * figureSeed(rider.id);
  return (seconds: number) => {
    bag.setMatrixAt(0, move(seconds + phase));
    bag.instanceMatrix.needsUpdate = true;
  };
}

function rails(c: Car) {
  const { body, lights, floor, high, pole, express, bus } = c;
  const from = c.partition + .12, to = c.end - .24, n = Math.ceil((to - from) / 1.88);
  for (let i = 0; i < n; i++) {
    const l = (to - from) / n, z = from + l * (i + .5);
    body.box(steel, [0, floor + 2.2, z - l / 2], [2.28, .019, .026]);
    for (const s of sides) {
      body.box(iron, [s * .503, floor + 2.19, z], [.199, .037, l - .096]);
      const tint = (i * 3 + s) % 7 === 0 ? 0xffefce : (i + 2 * s) % 5 === 0 ? 0xdbebec : 0xfffae9;
      const y = floor + 2.158;
      lights.add(tile.lens, new THREE.PlaneGeometry(l - .145, .159).rotateZ(half).rotateX(half), [s * .503, y, z], tint);
      for (const d of sides) {
        body.box(steel, [s * .503 + .081 * d, y + .008, z], [.008, .018, l - .135]);
        body.box(iron, [s * .503, y + .008, z + (l * .5 - .069) * d], [.169, .023, .013]);
      }
      body.add(tile.vents, new THREE.PlaneGeometry(.151, l - .166).rotateX(half),
        [s * .936, floor + 2.198, z]);
      if (high) for (const d of sides) {
        body.rod(steel, [s * .936 + .074 * d, y + .033, z - l / 2 + .074],
          [s * .936 + .074 * d, y + .033, z + l / 2 - .074], .006, 5);
      }
    }
    if (high || i % 3 === 0) {
      for (const x of [-.336, .336]) body.box(steel, [x, floor + 2.202, z], [.012, .019, l - .012]);
      if (i % 3 === 0) {
        body.add(tile.white, new THREE.CylinderGeometry(.142, .145, .022, 18), [0, floor + 2.19, z], steel);
        body.add(tile.white, new THREE.CircleGeometry(.109, 18).rotateX(half), [0, floor + 2.177, z], seal);
        for (let j = -2; j <= 2; j++) body.box(iron, [0, floor + 2.173, z + j * .034], [.168, .008, .016]);
      }
    }
  }
  for (const s of sides) {
    const x = s * .674, y = floor + 2.016;
    if (express) {
      luggage(c, s, from, -1.72);
      luggage(c, s, 1.72, to);
      const u = s * 1.118;
      for (const d of sides) {
        body.rounded(seal, [u, floor + 1.436, d * .899], [.151, .258, .077], .027);
        body.box(steel, [u, floor + 1.436, d * .873], [.139, .241, .031]);
        body.add(tile.button, new THREE.CircleGeometry(.041, 16).rotateY(d > 0 ? Math.PI : 0),
          [u, floor + 1.455, d * .852]);
        body.plate(tile.exit, [u, floor + 1.372, d * .852], [.112, .045], d > 0 ? Math.PI : 0);
        for (const h of [1.21, 1.65, 2.097]) {
          body.rod(iron, [u, floor + h, d * .793], [u, floor + h + .035, d * .793], .029, 10);
          body.rod(steel, [u, floor + h, d * .793], [s * 1.279, floor + h, d * .792], .014, 8);
        }
      }
    } else {
      body.rod(pole, [x, y, from], [x, y, to], .02, 8);
      for (let z = from; z < to; z += 1.416) body.rod(steel, [x, y, z], [x, y + .18, z], .017);
      for (let z = from + .282; z < to; z += .708) {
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
        .012, high ? 20 : 12, high ? 7 : 5), [0, 0, 0], bus ? 0xd6a043 : 0x9a2c35);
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

export function cabin(root: THREE.Group, c: Car, paint: THREE.Material, crowd: Crowd, boarding: readonly number[]) {
  const seats: Placement[] = [], riders: FigurePose[] = [];
  let roll: ReturnType<typeof handLuggage> | undefined;
  let passenger = c.bus ? 4 : c.express ? 24 : 12;
  const activity: FigurePose['gesture'][] = c.express
    ? ['fold', 'guide', 'lean', 'read', 'listen', 'fold', 'rest', 'lean', 'read']
    : c.bus ? ['read', 'lean', 'fold', 'rest'] : ['lean', 'read', 'fold', 'guide', 'rest', 'listen', 'fold', 'lean'];
  const place: Place = (x, z, yaw, occupied, raise = 0) => {
    const y = c.floor + raise;
    seats.push({ at: [x, y, z], yaw });
    if (occupied) {
      const gesture = activity[riders.length % activity.length];
      const angle = (gesture === 'guide' ? .145 : .067) * Math.sin(passenger * 3.78);
      riders.push({ x, y, z, id: passenger++, yaw: -yaw + angle, pose: 'sit', gesture });
    }
  };
  floor(c);
  rails(c);
  rows(c, place);
  cab(c, place, riders);
  if (c.bus) {
    for (const side of sides) {
      const z = c.axles[0] + .265;
      riders.push({ id: passenger++, x: side * .908, y: c.floor + .31, z, yaw: Math.PI,
        pose: 'sit', gesture: side > 0 ? 'guide' : 'listen' });
    }
  } else {
    for (const { at: [x, y, z], yaw } of seats.slice()) seats.push({ at: [-x, y, c.next - z], yaw: yaw + Math.PI });
    for (const p of riders.slice(0, 3))
      riders.push({ ...p, x: -p.x, z: c.next - p.z, yaw: p.yaw + Math.PI, id: passenger++ });
    const standing: FigurePose = { id: passenger, pose: 'stand', x: -.61, y: c.floor, z: -.115, yaw: 1.39 };
    riders.push(standing);
    if (c.express) roll = handLuggage(root, paint, standing);
  }
  castPassengers(riders, boarding);
  // Seat, gesture and likeness belong to the journey. Trim the rear
  // carriage only after casting, as on the platform.
  const visible = c.high || c.bus ? riders : riders.filter(p => p.z < c.end);
  instances(root, 'Sedili', seating(c), paint, seats);
  const people = createFigures(root, c.high, visible.length, crowd, { deck: c.floor });
  return (seconds: number, eye: THREE.Vector3) => {
    roll?.(seconds);
    people.begin(seconds, eye);
    for (const pose of visible) people.place(pose);
    people.end();
  };
}
