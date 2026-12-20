import * as THREE from 'three';
import type { Vec3 } from '../../../../scene';
import { half, sheet } from '../../basilica-masonry';
import { seed, type Rect } from '../../museums-paint';
import { distantShell } from '../automobiles';
import { instances, Pattern, strut, type Placement } from '../furnishings-mesh';
import { airportJunction, depots, localRoad, motorway, shore, stationZ, streetMix, type RailPlan } from './express-plan';
import { display, displaySize, indicators, size, surfaces, tile } from './express-structures-paint';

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

function bench(b: Parts, z: number, high: boolean) {
  b.box(iron, [5.16, 1.126, z], [.21, .133, 2.51]);
  for (const side of sides) {
    b.box(steel, [5.16, .96, z + side * .91], [.13, .32, .13]);
    b.box(iron, [5.16, .827, z + side * .91], [.55, .054, .17]);
  }
  const section = [[4.85, 1.17], [4.89, 1.26], [5.24, 1.24], [5.32, 1.28], [5.36, 1.43], [5.45, 1.75]];
  for (const offset of [-.93, -.31, .31, .93]) {
    const shell = sheet(high ? 6 : 2, section.length - 1, (u, v) => {
      const [x, y] = section[Math.round(v * (section.length - 1))], t = 2 * u - 1;
      return [x - .026 * t * t * v, y + .035 * t * t * (1 - v), t * (.28 - .021 * v)];
    });
    b.add(tile.seat, shell, [0, 0, z + offset], 0x3278a3);
  }
  if (high) for (const dz of [-1.23, 0, 1.23]) {
    b.brace([4.99, 1.16, z + dz], [4.99, 1.454, z + dz], .027);
    b.brace([4.99, 1.454, z + dz], [5.37, 1.43, z + dz], .027);
  }
}

function shelter(b: Parts, lights: Pattern, center: number, high: boolean) {
  const roof = (x: number) => 4.1 + .071 * (x - 5.3) ** 2;
  for (const dz of [-6, 0, 6]) {
    const z = center + dz;
    bench(b, z, high);
    for (const side of sides) {
      b.add(tile.roof, sheet(high ? 10 : 5, 1, (u, v) => {
        const x = 2.46 + 4.3 * u;
        return [x, roof(x) + side * .04, z + side * 6 * (.5 - v)];
      }));
    }
    b.box(iron, [3.44, 4.221, z], [.29, .14, 3.98]);
    lights.add(display.lamp, new THREE.PlaneGeometry(.237, 3.89).rotateX(half), [3.44, 4.146, z]);
  }
  for (const dz of [-9, -3, 3, 9]) {
    const z = center + dz;
    b.box(blue, [5.84, 2.45, z], [.18, 3.3, .18]);
    b.box(steel, [5.84, 1, z], [.272, .4, .257]);
    b.brace([5.84, 3.19, z], [3.31, 4.31, z], .083);
    b.brace([5.84, 3.51, z], [6.68, 4.16, z], .07);
    for (let i = 0; i < 4; i++) {
      const x = 2.46 + i * 1.075, end = x + 1.075;
      b.brace([x, roof(x) - .086, z], [end, roof(end) - .086, z], .099);
    }
  }
  b.box(blue, [2.47, 4.574, center], [.121, .28, 18.19]);
  b.box(enamel, [2.408, 4.659, center], [.015, .05, 18.19]);
  b.box(steel, [6.76, 4.18, center], [.092, .24, 18.19]);
  for (const side of sides) {
    const z = center + side * 4.29;
    b.box(iron, [6.12, 2.31, z], [.122, 1.84, 1.26]);
    b.add(side > 0 ? tile.magazine : tile.timetable, new THREE.PlaneGeometry(1.17, 1.74).rotateY(-half),
      [6.05, 2.31, z]);
    b.box(steel, [6.12, 1.14, z], [.091, .74, .091]);
  }
  for (const dz of [-7.83, 7.83]) {
    const z = center + dz;
    b.box(iron, [4.84, 1.42, z], [.134, 1.28, .131]);
    b.box(0xe4b628, [4.84, 2, z], [.29, .61, .31], tile.reader);
    b.box(0x478675, [5.5, 1.16, z], [.49, .75, .6], tile.station);
    b.box(iron, [5.5, 1.56, z], [.563, .09, .65]);
  }
  for (const side of sides) b.box(iron, [5.4, 3.693, center + side * 1.14], [.052, .81, .052]);
  b.box(iron, [5.4, 3.051, center], [.164, .59, 3.24]);
  lights.add(display.warning, new THREE.PlaneGeometry(3.15, .51).rotateY(-half), [5.312, 3.051, center]);
}

function platform(high: boolean) {
  const b = new Parts(), lights = new Pattern(displaySize);
  for (let z = -57; z < 60; z += 6) {
    b.box(0xb5b0a6, [4.6, -.86, z], [4.6, 3, 6], tile.concrete);
    b.box(0xe0d9cc, [4.55, .713, z], [4.7, .16, 5.988]);
    b.add(tile.paving, new THREE.PlaneGeometry(4.7, 6).rotateX(-half), [4.55, .8, z]);
    b.box(iron, [6.79, 1.37, z], [.068, 1.16, .068]);
    if (high) b.box(iron, [6.79, 1.37, z + 2.94], [.068, 1.16, .068]);
  }
  b.box(iron, [2.285, .524, 0], [.058, .089, 120]);
  for (const y of [1.34, 1.934]) b.box(0x205249, [6.79, y, 0], [.076, .073, 120]);
  for (let z = -56; z <= 56; z += 16) {
    b.box(steel, [6.53, 3.44, z], [.123, 5.29, .124]);
    b.box(steel, [5.69, 6.13, z], [1.83, .12, .14]);
    b.box(enamel, [4.93, 6.07, z], [.97, .15, .34]);
  }
  for (const z of [-18, 18]) shelter(b, lights, z, high);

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
  return (group: THREE.Group, material: THREE.Material) => {
    const signs = indicators(high);
    instances(group, 'Banchine / pensiline', structure, material, pair);
    instances(group, 'Banchine / luci e insegne', panels, signs.material, pair);
    return ({ name }: { name: string }) => {
      group.name = `Fermata / ${name}`;
      signs.setName(name);
    };
  };
}

function access(root: THREE.Group, plan: RailPlan, material: THREE.Material) {
  const b = new Parts();
  for (const side of sides) {
    const u = side > 0 ? 8.6 : -13.2;
    b.box(0xaaa797, [u, 2.4, 0], [3.72, 14.8, 4.2], tile.concrete);
    b.box(0x256e64, [u, 9.88, 0], [4.06, .29, 4.61], tile.roof);
    const x = u - side * 1.881;
    b.box(iron, [x, 2.14, 0], [.141, 2.89, 2.46]);
    for (const j of sides) b.box(steel, [x - side * .083, 2, j * .522], [.104, 2.39, 1.013], tile.glass);
    b.add(tile.exit, new THREE.PlaneGeometry(2.56, .87).rotateY(-side * half), [x - side * .148, 3.81, 0]);
    b.box(0xf6c236, [x - side * .09, 2, 1.41], [.14, .55, .21], tile.reader);
    for (const end of sides) {
      b.box(0x699197, [u, 5.21, 2.12 * end], [2.88, 8.23, .12], tile.glass);
      for (let i = 1; i < 10; i++) b.box(iron, [u, i, 2.2 * end], [2.97, .079, .064]);
    }
  }
  b.box(steel, [-2.3, 7.26, 0], [19, .64, 3.74]);
  for (const side of sides) {
    b.box(0x326965, [-2.3, 7.87, side * 1.72], [19, .64, .13]);
    b.box(0x9db7ba, [-2.3, 8.79, side * 1.72], [19, 1.18, .118], tile.glass);
    for (let i = -8; i <= 8; i += 2) b.box(iron, [i - 2.3, 8.59, side * 1.8], [.096, 2.26, .097]);
  }
  b.add(tile.roof, sheet(1, 10, (u, v) => [19 * (u - .5), 10.31 - 3.44 * (v - .5) ** 2, 3.93 * (.5 - v)]),
    [-2.3, 0, 0], 0x40857e);
  const deck = b.geometry();
  for (const stop of plan.stations) {
    if (stop.name !== 'Parco Leonardo' && stop.name !== 'Fiera di Roma') continue;
    const bridge = new THREE.Mesh(deck, material);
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
  b.box(0xffffff, [3.01, 2.376, 0], [2.14, .94, 2.27], tile.glass);
  b.box(0xdae4e4, [2.943, 3.088, 0], [2.24, .51, 2.34]);
  b.box(iron, [4.12, 1.18, 0], [.071, .86, 1.57]);
  b.box(steel, [4.17, .68, 0], [.14, .29, 2.38]);
  for (const side of sides) {
    b.box(enamel, [3.94, 2.28, side * 1.14], [.16, 1.1, .12]);
    b.box(iron, [3.57, 2.24, side * 1.35], [.15, .52, .19]);
    b.box(0xffdc9b, [4.13, .96, side * .96], [.086, .25, .41]);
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

function yards(root: THREE.Group, plan: RailPlan, material: THREE.Material, truck: THREE.BufferGeometry) {
  const b = new Parts();
  b.box(steel, [0, 1.31, 0], [2.51, 2.62, 6.07], tile.roof);
  for (const side of sides) {
    b.box(iron, [side * 1.23, 2.55, 0], [.09, .18, 6.13]);
    for (const end of sides) b.box(iron, [side * 1.26, 1.31, end * 2.99], [.12, 2.62, .12]);
  }
  const container = b.geometry(), random = seed(6931);
  for (const { parking: x, storage: u, m } of depots) {
    const yard = new THREE.Group();
    yard.position.z = stationZ(m);
    const parked: Placement[] = [], stacks: Placement[] = [];
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * 5.27;
      if (random() > .28) parked.push({ at: [x, plan.ground(x, m - z), z], yaw: x > 0 ? Math.PI : 0 });
      if (random() < .34) continue;
      const foot = plan.ground(u, m - z);
      stacks.push({ at: [u, foot - .24, z], yaw: half });
      if (random() > .56) stacks.push({ at: [u, foot + 2.38, z], yaw: half });
    }
    instances(yard, 'Scalo merci / autocarri', truck, material, parked);
    instances(yard, 'Scalo merci / container', container, material, stacks);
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
  return (z: number, seconds: number) => {
    const center = stationZ(z);
    group.visible = center > 1100 && center < 4020 || center > 12400 && center < 31400;
    if (!group.visible) return;
    group.position.z = z;
    cars.count = trucks.count = 0;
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
        const yaw = Math.atan2(8, road(m + 4) - road(m - 4));
        matrix.makeRotationY(yaw + (side < 0 ? Math.PI : 0));
        matrix.setPosition(x + side * (local ? 1.8 : lane ? 6.85 : 3.1), plan.carriageway(m, x) + .025, center - m);
        if (mesh === cars) mesh.setColorAt(mesh.count, tint.setHex(colors[id % colors.length]));
        mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    cars.instanceMatrix.needsUpdate = trucks.instanceMatrix.needsUpdate = true;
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
  yards(root, plan, material, lorry);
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
