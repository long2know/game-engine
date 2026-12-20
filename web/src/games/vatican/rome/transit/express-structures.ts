import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../../../scene';
import { half, sheet } from '../../basilica-masonry';
import { seed, type Rect } from '../../museums-paint';
import { distantShell } from '../automobiles';
import { contactShade, instances, Pattern, strut, type Placement } from '../furnishings-mesh';
import { airportJunction, gateHalf, localRoad, motorway, stationZ, streetMix, yardHalf, type RailPlan, type Yard } from './express-plan';
import { display, displaySize, indicators, size, surfaces, tile } from './express-structures-paint';
import { apronPaving } from './station-rail';

const iron = 0x34434a, steel = 0xa8b4b8, blue = 0x205986, enamel = 0xe4e4dc;
const sides = [-1, 1], range = 500;

class Parts extends Pattern {
  constructor() { super(size); }

  box(color: number, at: Vec3, dimensions: Vec3, finish: Rect = tile.paint) {
    this.add(finish, new THREE.BoxGeometry(...dimensions), at, color);
  }

  brace(a: Vec3, b: Vec3, r: number) {
    this.add(tile.paint, strut(a, b, r, r, 6), [0, 0, 0], steel);
  }
}

function benchFrame(b: Parts, z: number, high: boolean) {
  b.box(iron, [5.16, 1.126, z], [.21, .133, 2.51]);
  for (const side of sides) {
    b.box(steel, [5.16, .96, z + side * .91], [.13, .32, .13], tile.post);
    b.box(iron, [5.16, .827, z + side * .91], [.55, .054, .17]);
  }
  if (high) for (const dz of [-1.23, 0, 1.23]) {
    b.brace([4.99, 1.16, z + dz], [4.99, 1.454, z + dz], .027);
    b.brace([4.99, 1.454, z + dz], [5.37, 1.43, z + dz], .027);
  }
}

function seat(high: boolean) {
  const section = [[4.85, 1.17], [4.89, 1.26], [5.24, 1.24], [5.32, 1.28], [5.36, 1.43], [5.45, 1.75]];
  return sheet(high ? 6 : 2, section.length - 1, (u, v) => {
    const [x, y] = section[Math.round(v * (section.length - 1))], t = 2 * u - 1;
    return [x - .026 * t * t * v, y + .035 * t * t * (1 - v), t * (.28 - .021 * v)];
  });
}

const shelters = [
  { name: 'Roma Tuscolana', form: 'shed', roof: 0xaab8b5, frame: 0x718687, band: blue, seats: [0x3278a3, 0x739fb9] },
  { name: 'Roma Ostiense', form: 'vault', roof: 0x859ca7, frame: 0x5e7279, band: 0xe8dfc4, seats: [0x91aabb, 0xc1ced4] },
  { name: 'Roma Trastevere', form: 'gable', roof: 0x729285, frame: 0x415853, band: 0x547968, seats: [0xa4694b, 0xc79069] },
  { name: 'Villa Bonelli', form: 'valley', roof: 0x849ea8, frame: blue, band: 0x448ca6, seats: [0x4886ae, 0x7bb5be] },
  { name: 'Magliana', form: 'shed', roof: 0x8b9987, frame: 0xd4cbb4, band: 0x348676, seats: [0x45a8b1, 0x84c6bf] },
  { name: 'Muratella', form: 'valley', roof: 0x789f8f, frame: 0x195443, band: 0x29744d, seats: [0x78a977, 0xbdcaa3] },
  { name: 'Ponte Galeria', form: 'gable', roof: 0xbd7353, frame: 0x48584d, band: 0xb15a34, seats: [0xd48747, 0xe5ac67] },
  { name: 'Fiera di Roma', form: 'wing', roof: 0xe6ebec, frame: 0xe2e3dc, band: 0xca4936, seats: [0xdb543c, 0xdce0de] },
  { name: 'Parco Leonardo', form: 'vault', roof: 0x31816b, frame: 0x276253, band: 0xebe4c8, seats: [0xc8d9d3, 0x388a74] },
] as const;

function canopy({ name, form, roof, frame, band, seats }: typeof shelters[number], high: boolean, shell: THREE.BufferGeometry) {
  const b = new Parts();
  const front = 2.46, depth = 4.3;
  const x = (u: number) => front + depth * u;
  const above = (at: number) => height((at - front) / depth);
  function height(u: number) {
    switch (form) {
      case 'shed': return 4.69 - .58 * u;
      case 'valley': return 4.04 + 1.04 * Math.abs(.75 - u);
      case 'gable': return 4.18 + .69 * (1 - Math.abs(2 * u - 1));
      case 'wing': return 4.19 + 1.09 * (1 - u) ** 2;
      case 'vault': return 4.12 + 3.2 * u * (1 - u);
    }
  }
  const glazed = form === 'wing' || form === 'vault', round = form === 'gable' || form === 'vault';
  const steps = glazed ? (high ? 12 : 6) : 4;
  const tie = (a: Vec3, end: Vec3, r: number) => b.add(tile.paint, strut(a, end, r, r, high ? 6 : 4), [0, 0, 0], frame);
  const lamp = above(3.44) - .02;
  for (const z of [-6, 0, 6]) {
    for (const side of sides) {
      b.add(tile.roof, sheet(1, steps, (u, v) => [x(v), height(v) + side * .04, z + side * 6 * (u - .5)]),
        [0, 0, 0], side > 0 ? roof : 0xe8e7d9);
      b.box(iron, [3.44, (lamp + 4.26) / 2, z + side * 1.42], [.053, lamp - 4.26, .053]);
    }
    b.box(form === 'vault' ? roof : 0xfffdf6, [2.46, height(0) - .1, z], [.13, .31, 6], tile.fascia);
    b.box(band, [2.388, height(0) - .166, z], [.024, .073, 6]);
    b.box(roof, [6.76, height(1) - .084, z], [.135, .25, 6], tile.fascia);
    for (const [i, offset] of [-.93, -.31, .31, .93].entries()) {
      const replacement = i === 1 + z / 6;
      b.add(form === 'gable' ? tile.slats : tile.seat, shell.clone(), [0, 0, z + offset], seats[replacement ? 1 : 0]);
    }
    // Keep the coloured returns on the back rail, below the view through the shelter.
    if (glazed) {
      b.box(form === 'wing' ? 0xe0edf0 : 0x81b5aa, [6.707, 2.035, z], [.072, .32, 5.94], tile.glass);
      b.box(band, [6.653, 2.097, z], [.042, .094, 5.94]);
      for (const dz of [-1.49, 1.49]) b.box(frame, [6.65, 2.035, z + dz], [.051, .334, .072]);
    } else {
      b.box(band, [6.71, 2.065, z], [.116, form === 'valley' ? .121 : .207, 6], tile.fascia);
      b.box(form === 'gable' ? 0xffce82 : enamel, [6.64, form === 'valley' ? 2.031 : 2.12, z], [.032, .043, 6]);
    }
    if (form === 'shed' || form === 'gable') {
      b.box(form === 'shed' ? 0xd2cebf : 0xe0bb87, [6.64, 1.1, z], [.17, .6, 6], tile.concrete);
      b.box(band, [6.64, 1.41, z], [.217, .089, 6], tile.fascia);
    }
  }
  if (glazed) {
    b.box(0xb2cdd0, [6.63, 3.61, 0], [.06, .62, 18], tile.glass);
    for (let z = -9; z <= 9; z += 3) b.box(frame, [6.63, 3.74, z], [.09, .923, .088]);
    b.box(band, [6.63, 3.3, 0], [.116, .098, 18]);
  }
  if (form === 'valley') b.box(frame, [x(.75), height(.75) - .14, 0], [.258, .28, 18], tile.post);
  if (form === 'gable') b.box(roof, [4.61, height(.5) + .023, 0], [.136, .124, 18.15]);
  for (const z of [-9, -3, 3, 9]) {
    const top = above(5.84) - .18, width = form === 'shed' ? .31 : .186;
    const post = round ? new THREE.CylinderGeometry(.093, .124, top - .8, high ? 10 : 6) :
      new THREE.BoxGeometry(width, top - .8, width);
    b.add(tile.post, post, [5.84, (top + .8) / 2, z], frame);
    b.box(steel, [5.84, 1, z], [width + .11, .4, width + .11], tile.post);
    if (round) {
      const ring = (y: number, h: number, r: number, color: number) =>
        b.add(tile.post, new THREE.CylinderGeometry(r, r, h, high ? 10 : 6), [5.84, y, z], color);
      ring(1.36, .35, .151, frame);
      ring(2.101, form === 'gable' ? .139 : .257, .139, band);
      ring(2.288, .046, .133, form === 'gable' ? 0xe7b667 : band);
    } else if (form === 'valley') {
      for (const y of [2.414, 2.59]) b.box(enamel, [5.84, y, z], [.203, .097, .203], tile.fascia);
    } else {
      const h = form === 'shed' ? .91 : .348;
      b.box(band, [5.84, 2.11 - h / 2, z], [width + .024, h, width + .024], tile.post);
      b.box(form === 'shed' ? enamel : band, [5.84, 2.211, z], [width + .029, .072, width + .029], tile.fascia);
    }
    b.box(frame, [5.84, top - .056, z], [.52, .13, .32], tile.post);
    for (const side of sides) {
      b.add(tile.fascia, sheet(steps, 1, (u, v) => {
        const t = side > 0 ? u : 1 - u;
        return [x(t), height(t) - .22 + .26 * v, z + side * .074];
      }), [0, 0, 0], enamel);
    }
    b.add(tile.paint, sheet(steps, 1, (u, v) => [x(u), height(u) - .22, z + .148 * (v - .5)]), [0, 0, 0], frame);
    if (form === 'gable') {
      tie([2.53, 3.96, z], [6.69, 3.96, z], .076);
      tie([4.61, 3.96, z], [4.61, 4.71, z], .059);
      tie([5.84, 3.06, z], [4.61, 3.96, z], .074);
      for (const side of sides) tie([4.61, 3.96, z], [4.61 + side * 1.25, 4.28, z], .043);
    } else {
      tie([5.84, 3.14, z], [x(.09), height(.09) - .18, z], form === 'shed' ? .144 : .084);
      tie([5.84, 3.39, z], [x(.96), height(.96) - .17, z], .073);
      if (form === 'wing') b.brace([5.84, 3.14, z], [4.35, above(4.35) - .17, z], .053);
    }
    if (Math.abs(z) === 9) {
      const drain = form === 'valley' ? .75 : 1;
      b.brace([6.08, .82, z], [6.08, 3.5, z], .061);
      b.brace([6.08, 3.5, z], [x(drain), height(drain) - .13, z], .061);
      if (high) for (const y of [1.37, 3.16]) b.box(frame, [5.997, y, z], [.322, .044, .154]);
    }
  }
  const top = above(5.4) - .02;
  for (const side of sides) b.box(iron, [5.4, (top + 3.3) / 2, side * 1.14], [.052, top - 3.3, .052]);
  b.box(band, [5.4, 3.566, 0], [.158, .466, 2.976], tile.fascia);
  for (const side of sides) {
    const mounted = name === 'Muratella' && side < 0;
    const u = mounted ? 5.61 : 4.84, z = side * (mounted ? 3 : 7.83);
    if (!mounted) b.box(iron, [u, 1.42, z], [.134, 1.28, .131]);
    b.box(0xff791b, [u, 2, z], [.29, .61, .31], tile.post);
    b.add(tile.reader, new THREE.PlaneGeometry(.29, .58).rotateY(-half), [u - .153, 2, z]);
  }
  return b.geometry();
}

function shelter(b: Parts, lights: Pattern, center: number, high: boolean) {
  for (const dz of [-6, 0, 6]) {
    const z = center + dz;
    benchFrame(b, z, high);
    b.box(iron, [3.44, 4.221, z], [.29, .14, 3.98]);
    lights.add(display.lamp, new THREE.PlaneGeometry(.237, 3.89).rotateX(half), [3.44, 4.146, z]);
  }
  for (const side of sides) {
    const z = center + side * 4.29;
    b.box(iron, [6.12, 2.31, z], [.122, 1.84, 1.26]);
    const face = new THREE.PlaneGeometry(1.17, 1.74).rotateY(-half);
    lights.add(side > 0 ? display.poster : display.board, face, [6.05, 2.31, z]);
    b.box(steel, [6.12, 1.14, z], [.091, .74, .091]);
  }
  for (const dz of [-7.83, 7.83]) {
    const z = center + dz;
    b.box(0x478675, [5.5, 1.16, z], [.49, .75, .6], tile.station);
    b.box(iron, [5.5, 1.56, z], [.563, .09, .65]);
  }
  b.box(iron, [5.4, 3.051, center], [.164, .59, 3.24]);
  lights.add(display.name, new THREE.PlaneGeometry(2.61, .419).rotateY(-half), [5.314, 3.566, center]);
  lights.add(display.warning, new THREE.PlaneGeometry(3.15, .51).rotateY(-half), [5.312, 3.051, center]);
}

function platform(high: boolean) {
  const b = new Parts(), lights = new Pattern(displaySize);
  const fence = 0x22604c, bars = high ? 20 : 12;
  const picket = sheet(2, 1, (u, v) => [.053 * Math.abs(u - .5), 1.11 * v, .048 * (u - .5)]);
  for (let z = -57; z < 60; z += 6) {
    b.box(0xb5b0a6, [4.6, -.86, z], [4.6, 3, 6], tile.concrete);
    b.box(0xebe6db, [4.55, .713, z], [4.7, .16, 5.988], tile.fascia);
    b.add(tile.paving, new THREE.PlaneGeometry(4.7, 6).rotateX(-half), [4.55, .8, z]);
    b.box(0xd0c9b7, [6.82, .906, z], [.14, .22, 6], tile.concrete);
    for (let i = 0; i < bars; i++) {
      const along = z - 3 + 6 * i / bars;
      if (i % (bars / 2) === 0) b.box(fence, [6.79, 1.572, along], [.081, 1.28, .084], tile.post);
      else b.add(tile.paint, picket.clone(), [6.77, 1, along], fence);
    }
  }
  b.box(iron, [2.285, .524, 0], [.058, .089, 120]);
  b.box(fence, [6.79, 1.572, 60], [.081, 1.28, .084], tile.post);
  for (const y of [1.087, 2.113]) b.box(fence, [6.79, y, 0], [.076, .073, 120]);
  for (const z of [-56, -40, -28, -8, 8, 28, 40, 56]) {
    b.box(steel, [6.53, 3.44, z], [.123, 5.29, .124], tile.post);
    b.box(steel, [5.69, 6.13, z], [1.83, .12, .14]);
    b.box(enamel, [4.93, 6.07, z], [.97, .15, .34]);
  }
  const centers = [-18, 18];
  for (const z of centers) shelter(b, lights, z, high);

  // Broadside for the carriage windows, transverse at both approaches for the cab.
  for (const z of [-39, 3.08, 39]) {
    for (const side of sides) b.box(steel, [6.06, 1.87, z + side * 1.54], [.091, 2.14, .097]);
    b.box(iron, [5.96, 2.68, z], [.16, .76, 4.07]);
    lights.add(display.name, new THREE.PlaneGeometry(3.98, .67).rotateY(-half), [5.872, 2.68, z]);
  }
  for (const z of [-54, 54]) {
    for (const x of [2.77, 6.33]) b.box(steel, [x, 1.979, z], [.09, 2.36, .095]);
    b.box(iron, [4.55, 3.44, z], [4.19, .79, .152]);
    for (const side of sides) {
      lights.add(display.name, new THREE.PlaneGeometry(4.11, .71).rotateY(side < 0 ? Math.PI : 0),
        [4.55, 3.44, z + side * .083]);
    }
  }
  const structure = b.geometry(), panels = lights.geometry();
  const pair: Placement[] = [{ at: [0, 0, 0], yaw: 0 }, { at: [-4.6, 0, 0], yaw: Math.PI }];
  const bays = pair.flatMap(({ at: [x], yaw }) => centers.map(z => ({ at: [x, 0, z] as Vec3, yaw })));
  const shell = seat(high), roofs = shelters.map(style => canopy(style, high, shell));
  return (group: THREE.Group, material: THREE.Material) => {
    // The four shelters share a single draw. Changing stations only selects a
    // range in a fixed index buffer and repaints the existing light boxes.
    const signs = indicators(high, shelters.map(style => style.name)), covers = mergeGeometries(roofs, true);
    instances(group, 'Banchine / pensiline', structure, material, pair);
    instances(group, 'Banchine / luci e insegne', panels, signs.material, pair);
    instances(group, 'Pensiline / coperture', covers, material, bays);
    let last: string | undefined;
    return ({ name }: { name: string }) => {
      if (name === last) return;
      const variant = shelters.findIndex(style => style.name === name);
      if (variant < 0) throw new Error(`Missing Leonardo Express shelter for ${name}.`);
      last = name;
      const { start, count } = covers.groups[variant];
      covers.setDrawRange(start, count);
      group.name = `Fermata / ${name}`;
      signs.setName(name);
    };
  };
}

function access(root: THREE.Group, plan: RailPlan, material: THREE.Material) {
  for (const stop of plan.stations) {
    const park = stop.name === 'Parco Leonardo';
    if (!park && stop.name !== 'Fiera di Roma') continue;
    const b = new Parts(), frame = park ? 0x266454 : enamel, roof = park ? 0x348572 : 0xdbe1e4;
    const band = park ? 0x317564 : 0xb94530, glass = park ? 0x8bb6ae : 0xaec9d8;
    function cover(x: number, width: number, depth: number, y: number, rise: number) {
      const arch = (v: number) => rise * (park ? 4 * v * (1 - v) : 1 - Math.abs(2 * v - 1));
      for (const side of sides) {
        b.add(tile.roof, sheet(1, park ? 10 : 2, (u, v) => [width * (u - .5), arch(v), side * depth * (.5 - v)]),
          [x, y + side * .04, 0], side > 0 ? roof : enamel);
        b.box(roof, [x, y - .064, side * depth / 2], [width, .229, .148], tile.fascia);
        b.add(tile.fascia, sheet(park ? 10 : 2, 1, (u, v) => [
          side * width / 2, (arch(u) + .2) * v - .16, side * depth * (.5 - u),
        ]), [x, y, 0], roof);
      }
    }
    cover(-2.3, 19, 4.04, 9.59, park ? .74 : .25);
    b.box(steel, [-2.3, 7.26, 0], [19, .64, 3.74], tile.roof);
    for (const side of sides) {
      const u = side > 0 ? 8.6 : -13.2, x = u - side * 1.881;
      b.box(0xc3bfae, [u, 2.68, 0], [3.72, 15.36, 4.2], tile.concrete);
      cover(u, 4.22, 4.72, 10.4, park ? .66 : .28);
      b.box(iron, [x, 2.14, 0], [.141, 2.89, 2.46]);
      for (const j of sides) b.box(steel, [x - side * .083, 2, j * .522], [.104, 2.39, 1.013], tile.glass);
      b.add(tile.exit, new THREE.PlaneGeometry(2.56, .87).rotateY(-side * half), [x - side * .148, 3.81, 0]);
      b.box(0xff791b, [x - side * .09, 2, 1.41], [.14, .55, .21], tile.post);
      b.add(tile.reader, new THREE.PlaneGeometry(.19, .52).rotateY(-side * half), [x - side * .168, 2, 1.41]);
      b.box(glass, [x, 5.57, 0], [.094, 2.38, 2.56], tile.glass);
      for (const y of [4.38, 6.76]) b.box(frame, [x - side * .074, y, 0], [.145, .102, 2.67]);
      for (const end of sides) {
        b.box(glass, [u, 5.46, 2.12 * end], [3.13, 8.96, .12], tile.glass);
        for (const dx of [-1.56, 0, 1.56]) b.box(frame, [u + dx, 5.46, 2.2 * end], [.112, 9.12, .114], tile.post);
        for (let i = 1; i <= 10; i++) b.box(frame, [u, i, 2.2 * end], [3.21, .079, .064]);
      }
      b.box(band, [-2.3, 7.77, side * 1.72], [19, .41, .13]);
      b.box(glass, [-2.3, 8.74, side * 1.72], [19, 1.54, .118], tile.glass);
      for (let i = -8; i <= 8; i += 2) {
        const at = i - 2.3;
        b.box(frame, [at, 8.53, side * 1.8], [.113, 2.02, .115]);
        if (!park && i < 8) {
          const r = i % 4 ? .88 : -.88;
          b.brace([at, 8.53 + r, side * 1.83], [at + 2, 8.53 - r, side * 1.83], .081);
        }
      }
    }
    const bridge = new THREE.Mesh(b.geometry(), material);
    bridge.name = `Sovrappasso / ${stop.name}`;
    bridge.position.z = stop.z + 31;
    root.add(bridge);
  }
}

function parking(root: THREE.Group, plan: RailPlan, material: THREE.Material, shell: THREE.BufferGeometry) {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, metalness: .15, roughness: .31 });
  const tint = new THREE.Color(), matrix = new THREE.Matrix4();
  for (const stop of plan.stations) {
    if (stop.name !== 'Parco Leonardo' && stop.name !== 'Muratella') continue;
    const lot = new THREE.Group();
    const cars = new THREE.InstancedMesh(shell, paint, 32);
    const x = stop.name === 'Muratella' ? 28 : 23;
    const elevation = Math.max(...[-40, 0, 40].map(d => plan.ground(x, stationZ(stop.z) + d)));
    lot.position.set(x, elevation + .37, stop.z);
    cars.count = 0;
    const b = new Parts();
    b.box(0x87857e, [0, -1.7, 0], [11.6, 3.4, 91], tile.concrete);
    const random = seed(stop.z);
    for (let i = 0; i < 32; i++) {
      b.box(enamel, [-1.9, .01, (i - 16) * 2.78], [5, .021, .082]);
      if (random() < .39) continue;
      const z = (i - 15.5) * 2.78;
      cars.setMatrixAt(cars.count, matrix.makeRotationY(.16 * (random() - .5)).setPosition(-1.89, .02, z));
      cars.setColorAt(cars.count++, tint.setHex(colors[i % colors.length]));
    }
    lot.add(cars, new THREE.Mesh(b.geometry(), material));
    root.add(lot);
  }
}

const road = 9.25, limit = 315;
// The outer spans descend into the surrounding terrain. Use the same grade for
// every deck vertex and wheelbase, keeping the 30 m central span level.
function drop(x: number) {
  return .035 * (Math.max(0, Math.abs(x) - 15) + Math.max(0, Math.abs(x) - 45));
}

function viaduct(high: boolean, motorway: boolean) {
  const b = new Parts();
  for (let x = 15 - limit; x < limit; x += 30) {
    for (let i = 0; i < 4; i++) {
      const u = x - 11.25 + 7.5 * i;
      b.box(0xffffff, [u, 8.94, 0], [7.5, .6, 16.8], tile.concrete);
      b.add(tile.road, new THREE.PlaneGeometry(7.5, 16.8).rotateX(-half), [u, road, 0]);
    }
    b.box(0xb3b3ae, [x, road + .34, 0], [30, .7, .49], tile.concrete);
    for (const side of sides) {
      for (const dz of Math.abs(x) <= 60 ? [1.43, 4.27, 7.11] : [7.11]) {
        b.box(0xd2d0cb, [x, 8.073, side * dz], [29.95, 1.15, .62], tile.concrete);
        b.box(0xa6a49e, [x, 7.421, side * dz], [29.95, .222, 1.29], tile.concrete);
      }
      b.box(0xd4cdbc, [x, road + .12, side * 8.08], [30, .26, .56]);
      b.box(steel, [x, road + .693, side * 8.03], [30, .218, .137]);
      const spacing = high && Math.abs(x) <= 90 ? 2.5 : 5;
      for (let i = 0; i < 30; i += spacing) {
        const u = x - 15 + i;
        b.box(iron, [u, road + .51, side * 8.13], [.092, .628, .117]);
        if (high && i % 5 === 0) b.box(0xe8a14d, [u, road + .77, side * 8.208], [.17, .098, .043]);
      }
    }
  }
  for (let x = -225; x <= 225; x += 30) {
    if (motorway && Math.abs(x) === 15) continue;
    b.box(0xedece5, [x, 6.844, 0], [2.88, .76, 15.6], tile.concrete);
    b.box(iron, [x, 7.267, 0], [1.96, .103, 15.3]);
    for (const side of sides) {
      b.add(tile.concrete, new THREE.CylinderGeometry(1, .89, 12.5, high ? 14 : 8), [x, .302, side * 4.24]);
      b.add(tile.concrete, new THREE.CylinderGeometry(1.47, 1, 1.29, 8), [x, 5.872, side * 4.24]);
    }
  }
  if (motorway) for (const side of sides) {
    const x = 24 * side;
    b.box(steel, [x, road + 3.45, side * 7.98], [.265, 6.9, .265]);
    b.box(steel, [x, road + 6.36, side * 4.32], [.219, .36, 7.36]);
    b.box(iron, [x - side * .17, road + 6.36, side * 4.21], [.16, 1.75, 6.68]);
    b.add(side > 0 ? tile.rome : tile.airport, new THREE.PlaneGeometry(6.56, 1.64).rotateY(-side * half),
      [x - side * .258, road + 6.36, side * 4.21]);
    for (const u of [-11, 11]) b.add(tile.hazard, new THREE.PlaneGeometry(1.05, .52).rotateY(side < 0 ? Math.PI : 0),
      [u, 8.94, side * 8.41]);
  }
  const bridge = b.geometry(), p = bridge.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - drop(p.getX(i)));
  bridge.computeVertexNormals();
  return bridge;
}

// The roads run on raised decks across the fossi. The ground below still
// follows the channel, and the vehicles use the same grade as these spans.
function waterCrossings(root: THREE.Group, plan: RailPlan, material: THREE.Material) {
  for (const route of [localRoad, motorway]) {
    const local = route === localRoad, width = local ? 9.1 : 21.2;
    for (const m of local ? [16105, 21178] : [21174, 23459, 28375]) {
      const group = new THREE.Group(), b = new Parts();
      group.position.z = stationZ(m);
      const point = (dz: number, dx: number, h: number): Vec3 => {
        const x = route(m - dz);
        return [x + dx, plan.carriageway(m - dz, x) + h, dz];
      };
      for (let z = -28; z < 28; z += 4) {
        const slab = sheet(1, 1, (u, v) => point(z + 4 * (1 - v), width * (u - .5), .017));
        b.add(tile.paint, slab, [0, 0, 0], 0x494745);
        for (const side of sides) {
          const x = side * (width / 2 - .19);
          const a = point(z, x, -.47), end = point(z + 4, x, -.47);
          b.box(0xb9b1a2, [(a[0] + end[0]) / 2, (a[1] + end[1]) / 2, z + 2],
            [.43, 1.38, Math.hypot(end[0] - a[0], 4) + .062], tile.concrete);
          b.box(steel, point(z, x, .58), [.082, .81, .082]);
          b.brace(point(z, x, .92), point(z + 4, x, .92), .077);
          if (local) b.brace(point(z, x, .53), point(z + 4, x, .53), .048);
        }
      }
      for (const side of sides) {
        b.box(0xb3a996, point(13 * side, 0, -6.33), [width, 11.73, 2.2], tile.concrete);
        b.box(0xd1c7b1, point(13 * side, 0, -1.02), [width + .24, .62, 2.99], tile.concrete);
      }
      group.add(new THREE.Mesh(b.geometry(), material));
      root.add(group);
    }
  }
}

function freightLorry() {
  const b = new Parts(), radius = .49;
  b.box(iron, [0, .76, 0], [8.28, .44, 2.38]);
  b.box(enamel, [-1.19, 2.321, 0], [5.91, 2.74, 2.47]);
  for (const side of sides) b.add(tile.freight, new THREE.PlaneGeometry(5.85, 2.68).rotateY(side > 0 ? 0 : Math.PI),
    [-1.19, 2.321, side * 1.246]);
  b.box(0xe4e8e9, [3.01, 1.27, 0], [2.21, 1.28, 2.34]);
  const glass = new THREE.BoxGeometry(2.14, .94, 2.27);
  const p = glass.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getX(i) > 0) p.setX(i, .87);
  glass.computeVertexNormals();
  b.add(tile.glass, glass, [3.01, 2.376, 0]);
  b.box(0xdae4e4, [2.943, 3.088, 0], [2.24, .51, 2.34]);
  b.box(0xffffff, [4.12, 1.18, 0], [.071, .86, 1.57], tile.grille);
  b.box(steel, [4.17, .68, 0], [.14, .29, 2.38]);
  b.box(enamel, [4.25, .67, 0], [.031, .138, .55]);
  b.box(0x35404a, [4.06, 2.84, 0], [.23, .093, 2.39]);
  b.box(steel, [2.41, 3.52, 0], [.79, .38, 1.82]);
  for (const side of sides) {
    b.brace([4.08, 1.89, side * 1.092], [3.88, 2.85, side * 1.092], .063);
    b.box(iron, [3.57, 2.47, side * 1.21], [.112, .082, .38]);
    b.box(iron, [3.57, 2.24, side * 1.35], [.15, .52, .19]);
    b.box(0x282e34, [4.117, .95, side * .968], [.082, .37, .457]);
    b.box(0xffdc9b, [4.13, .96, side * .96], [.086, .25, .41]);
    b.box(0xe39236, [4.151, 1.12, side * 1.052], [.061, .067, .24]);
    b.box(steel, [-4.173, 2.26, side * .67], [.082, 2.45, .091]);
    b.box(0x9e271d, [-4.16, .93, side * .96], [.069, .27, .42]);
  }
  for (const x of [-3.17, -1.92, 3.12]) {
    b.add(tile.paint, new THREE.CylinderGeometry(radius, radius, 2.44, 10).rotateX(half),
      [x, radius, 0], 0x222426);
    b.add(tile.paint, new THREE.CylinderGeometry(radius * .6, radius * .6, 2.46, 10).rotateX(half),
      [x, radius, 0], 0xb9b7b0);
  }
  return b.geometry();
}

function hardstand(yard: Yard, plan: RailPlan) {
  const { m, front, back, side, level } = yard;
  const width = Math.abs(back - front), x = (front + back) / 2;
  const slab = new THREE.BoxGeometry(width, 1.2, 2 * yardHalf).translate(x, level - .6, 0);
  const ramp = sheet(1, 8, (u, v) => {
    const z = (1 - 2 * v) * gateHalf;
    const { x, y } = plan.driveway(yard, m - z, side > 0 ? u : 1 - u);
    return [x, y, z];
  });
  const kerbs = sides.map(end => sheet(1, 1, (u, v) => {
    const z = end * gateHalf;
    const { x, y } = plan.driveway(yard, m - z, end === side ? u : 1 - u);
    return [x, y - .48 * (1 - v), z];
  }));
  const paving = mergeGeometries([slab, ramp, ...kerbs]);
  const { uv, position } = paving.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getX(i) / 32, (position.getZ(i) + m) / 32);
  return paving;
}

function cargoGate(b: Parts, yard: Yard, plan: RailPlan) {
  const { front, side, level, m } = yard;
  const length = yardHalf - gateHalf;
  for (const end of sides) {
    const z = end * (gateHalf + length / 2), gate = end * gateHalf;
    b.box(0xd7cbb3, [front, level + .08, z], [.34, .28, length], tile.concrete);
    for (const y of [.38, 1.47]) b.box(iron, [front, level + y, z], [.064, .093, length]);
    for (let i = 0; i <= 8; i++) b.box(iron, [front, level + .8, end * (gateHalf + i * length / 8)], [.118, 1.63, .118]);
    b.box(0xd7c8ae, [front, level + 1.09, gate], [.78, 2.37, .78], tile.concrete);
    b.box(0x63645f, [front, level + 2.31, gate], [.91, .19, .91]);
    b.box(0xe6ae37, [front - side * .42, level + .78, gate], [.13, 1.16, .58], tile.hazard);
    const street = plan.driveway(yard, m - gate, 0);
    b.brace([front, level, gate], [street.x, street.y, gate], .102);
    const lamp = front + side * 3.6;
    b.box(steel, [lamp, level + 3.74, gate], [.169, 7.52, .17]);
    b.box(iron, [lamp + .46 * side, level + 7.49, gate], [1.15, .24, .76]);
    b.box(enamel, [lamp + .46 * side, level + 7.35, gate], [1.11, .063, .72]);
  }
}

function yards(root: THREE.Group, plan: RailPlan, material: THREE.Material, truck: THREE.BufferGeometry, high: boolean) {
  const b = new Parts();
  b.box(steel, [0, 1.31, 0], [2.51, 2.62, 6.07], tile.roof);
  for (const side of sides) {
    b.box(iron, [side * 1.23, 2.55, 0], [.09, .18, 6.13]);
    for (const end of sides) b.box(iron, [side * 1.26, 1.31, end * 2.99], [.12, 2.62, .12]);
    for (const dx of [-1, 0, 1]) b.box(iron, [dx * .83, 1.29, side * 3.047], [.059, 2.49, .047]);
  }
  const container = b.geometry(), random = seed(6931);
  const paving = apronPaving(high, 1), shadow = contactShade();
  paving.map!.wrapS = THREE.RepeatWrapping;
  const shade = new THREE.PlaneGeometry(10.7, 4.1).rotateX(-half);
  const cabins = [0xf6f2e4, 0xf2c485, 0x86aed0, 0xc6573c, 0xdfdfda, 0x94b6a6];
  const freight = [0xa14831, 0x517a94, 0x9f9581, 0xcaccbe, 0x507666];
  const tint = new THREE.Color();
  for (const site of plan.yards) {
    const { parking: x, storage: u, m, level, side, front, back } = site;
    const yard = new THREE.Group();
    yard.name = 'Scalo merci / piazzale';
    yard.position.z = stationZ(m);
    const markings = new Parts();
    cargoGate(markings, site, plan);
    yard.add(new THREE.Mesh(hardstand(site, plan), paving));
    const parked: Placement[] = [], stacks: Placement[] = [];
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * 5.27;
      // Keep a turning lane through the gate and clear the skewed shed's
      // downhill corner at Muratella.
      if (Math.abs(z) < gateHalf || (m === 17466 && z > 17)) continue;
      markings.box(0xdcbc65, [x, level + .014, z + Math.sign(z) * 2.52], [9.64, .027, .135]);
      markings.box(0x8e8571, [x + side * 4.83, level + .081, z], [.31, .16, 2.85]);
      if (random() > .22) parked.push({ at: [x, level, z], yaw: x > 0 ? Math.PI : 0 });
      if (random() < .34) continue;
      stacks.push({ at: [u, level, z], yaw: half });
      if (random() > .56) stacks.push({ at: [u, level + 2.62, z], yaw: half });
    }
    for (const end of sides) {
      markings.box(0xc4b590, [(front + back) / 2, level + .078, end * yardHalf], [Math.abs(front - back), .26, .38]);
      for (let i = 0; i < 5; i++) markings.box(0xe2cb87, [front + side * (i + 1) * 2.34, level + .018, end * 4.5],
        [1.46, .027, .141]);
    }
    yard.add(new THREE.Mesh(markings.geometry(), material));
    const lorries = instances(yard, 'Scalo merci / autocarri', truck, material, parked);
    const crates = instances(yard, 'Scalo merci / container', container, material, stacks);
    for (let i = 0; i < parked.length; i++) lorries.setColorAt(i, tint.setHex(cabins[(m + i * 5) % cabins.length]));
    for (let i = 0; i < stacks.length; i++) crates.setColorAt(i, tint.setHex(freight[(m + i * 3) % freight.length]));
    instances(yard, 'Scalo merci / ombre', shade, shadow,
      parked.map(({ at: [x, y, z] }) => ({ at: [x, y + .015, z], yaw: 0 })));
    root.add(yard);
  }
}

const colors = [0xc64738, 0x7495b3, 0xf1f0e9, 0x687178, 0xcac9c4, 0x375276];
function traffic(map: THREE.Texture, car: THREE.BufferGeometry, lorry: THREE.BufferGeometry) {
  const finish = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .37, metalness: .13 });
  finish.userData.localWear = finish.userData.noShadow = true;
  const truck = finish.clone();
  truck.map = map;
  return (group: THREE.Group, perLane: number, local = false) => {
    function fleet(g: THREE.BufferGeometry, capacity: number) {
      const mesh = new THREE.InstancedMesh(g, g === car ? finish : truck, capacity);
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), range + limit);
      group.add(mesh);
      return mesh;
    }
    return { trucks: fleet(lorry, perLane / 2), cars: fleet(car, perLane * (local ? 5.5 : 3.5)) };
  };
}

// Keep vehicles in fixed service-time slots. Reversing the train or jumping
// to a different part of the timetable must not reset traffic to the camera.
function autostrada(root: THREE.Group, plan: RailPlan, fleet: ReturnType<typeof traffic>, high: boolean) {
  const group = new THREE.Group(), matrix = new THREE.Matrix4(), tint = new THREE.Color();
  root.add(group);
  group.name = 'A91 / Roma - Fiumicino';
  const perLane = high ? 20 : 12;
  const { cars, trucks } = fleet(group, perLane, true);
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-half), contactShade(), perLane * 6);
  shade.boundingSphere = cars.boundingSphere;
  shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(shade);
  const pitch = new THREE.Matrix4(), scale = new THREE.Vector3();
  return (z: number, seconds: number) => {
    const center = stationZ(z);
    group.visible = center > 1100 && center < 4020 || center > 12400 && center < 31400;
    if (!group.visible) return;
    group.position.z = z;
    cars.count = trucks.count = shade.count = 0;
    for (const side of sides) for (const lane of [0, 1, 2]) {
      const local = lane === 2, road = local ? localRoad : motorway;
      const speed = local ? 13.7 : lane ? 21.3 : 29.2, interval = 2 * range / perLane;
      const travel = seconds * side * speed;
      const start = Math.floor((center - travel) / interval) - perLane / 2;
      for (let j = start; j < start + perLane; j++) {
        const id = Math.imul(j, 2654435761) >>> 0;
        const m = travel + (j + .28 + .36 * (id / 4294967296)) * interval;
        const x = road(m);
        if (Math.abs(x) > 403 || Math.abs(m - airportJunction) < 174 ||
            local && streetMix(m) < 1) continue;
        const mesh = lane === 1 && j % 4 === 0 ? trucks : cars;
        const run = mesh === trucks ? 3.15 : 1.2;
        const a = road(m - run), b = road(m + run);
        const y = plan.carriageway(m - run, a), h = plan.carriageway(m + run, b);
        const yaw = Math.atan2(2 * run, b - a);
        matrix.makeRotationY(yaw + (side < 0 ? Math.PI : 0));
        matrix.multiply(pitch.makeRotationZ(Math.atan2(side * (h - y), Math.hypot(b - a, 2 * run))));
        matrix.setPosition(x + side * (local ? 1.8 : lane ? 6.85 : 3.1), (y + h) / 2 + .021, center - m);
        if (mesh === cars) mesh.setColorAt(mesh.count, tint.setHex(colors[id % colors.length]));
        mesh.setMatrixAt(mesh.count++, matrix);
        shade.setMatrixAt(shade.count++, matrix.scale(mesh === trucks ? scale.set(11.3, 1, 4.2) : scale.set(6.4, 1, 3.33)));
      }
    }
    cars.instanceMatrix.needsUpdate = trucks.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = true;
    if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
  };
}

function crossing(high: boolean, fleet: ReturnType<typeof traffic>) {
  const roadBridge = viaduct(high, false), interchange = viaduct(high, true);
  const reverse = new THREE.Matrix4().makeRotationY(Math.PI), m = new THREE.Matrix4();
  return (group: THREE.Group, material: THREE.Material) => {
    group.name = 'Cavalcavia / autostrada';
    const bridge = new THREE.Mesh(roadBridge, material), expressway = new THREE.Mesh(interchange, material);
    group.add(bridge, expressway);
    const perLane = high ? 16 : 8;
    const { cars, trucks } = fleet(group, perLane);
    const random = seed(338);
    const drivers: { mesh: THREE.InstancedMesh; index: number; start: number; speed: number; dir: number; z: number }[] = [];
    for (const dir of sides) for (const outer of [false, true]) {
      const speed = (outer ? 21 : 28) + random() * 3, phase = random();
      for (let i = 0; i < perLane; i++) {
        const mesh = outer && i % 4 === 0 ? trucks : cars, index = mesh.count++;
        if (mesh === cars) mesh.setColorAt(index, new THREE.Color(colors[Math.floor(random() * colors.length)]));
        const start = (i + phase + random() * .4) * 2 * limit / perLane;
        drivers.push({ mesh, index, start, speed, dir, z: dir * (outer ? 5.58 : 2.08) });
      }
    }
    return (site: { z: number }, seconds: number) => {
      const at = stationZ(site.z), junction = at === airportJunction;
      expressway.visible = junction || at === 18875;
      bridge.visible = !expressway.visible;
      group.rotation.y = junction ? Math.atan2(615, 269) : 0;
      for (const d of drivers) {
        const x = d.dir * (THREE.MathUtils.euclideanModulo(d.start + seconds * d.speed + site.z, 2 * limit) - limit);
        m.makeRotationZ(Math.atan2(drop(x - 2) - drop(x + 2), 4));
        if (d.dir < 0) m.multiply(reverse);
        d.mesh.setMatrixAt(d.index, m.setPosition(x, road - drop(x), d.z));
      }
      cars.instanceMatrix.needsUpdate = trucks.instanceMatrix.needsUpdate = true;
    };
  };
}

// Bind every material before the railway's lighting traversal. Only provision as
// many copies as can share the camera window, including neighbouring crossings.
function nearby<T extends { z: number }>(root: THREE.Group, sites: readonly T[], material: THREE.Material,
  build: (group: THREE.Group, material: THREE.Material) => (site: T, seconds: number) => void) {
  const ordered = [...sites].sort((a, b) => a.z - b.z);
  const pool: { group: THREE.Group; update: ReturnType<typeof build> }[] = [];
  for (let i = 0, first = 0; i < ordered.length; i++) {
    while (ordered[i].z - ordered[first].z > 2 * range) first++;
    if (i - first < pool.length) continue;
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);
    pool.push({ group, update: build(group, material) });
  }
  return (z: number, seconds: number) => {
    let used = 0;
    for (const site of ordered) {
      if (site.z < z - range) continue;
      if (site.z > z + range) break;
      const { group, update } = pool[used++];
      group.visible = true;
      group.position.z = site.z;
      update(site, seconds);
    }
    for (; used < pool.length; used++) pool[used].group.visible = false;
  };
}

export function expressStructures(root: THREE.Group, high: boolean, plan: RailPlan) {
  const map = surfaces(high);
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .73 });
  access(root, plan, material);
  waterCrossings(root, plan, material);
  const lorry = freightLorry(), car = distantShell('hatch').rotateY(-half);
  yards(root, plan, material, lorry, high);
  parking(root, plan, material, car);
  const fleet = traffic(map, car, lorry);
  const stations = nearby(root, plan.stations, material, platform(high));
  const roads = nearby(root, plan.bridges.map(z => ({ z })), material, crossing(high, fleet));
  const motorway = autostrada(root, plan, fleet, high);
  return (z: number, seconds: number) => {
    stations(z, seconds);
    roads(z, seconds);
    motorway(z, seconds);
  };
}
