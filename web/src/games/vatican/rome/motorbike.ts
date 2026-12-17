import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec3 } from '../../../scene';
import type { Finish, Studio } from '../art';
import { sheet, strand, turn } from '../basilica-masonry';
import { plaque, sides, stem, up } from '../piazza-stone';
import { bikeFinish } from './automobile-finish';
import { barPivot, barYaw } from '../ride';
import { cockpit } from './motorbike-cockpit';
import { suspension, wheel } from './motorbike-wheels';
import type { ScooterState } from './scooter';

export const motorbikeWheelRadius = .29;
const axle = .63, across: Vec3 = [1, 0, 0];

function finishes(s: Studio, atlas: THREE.Texture) {
  function local(kind: Finish, color: string, roughness: number, metalness = 0) {
    const m = s.finish(kind, color).clone();
    m.userData.noShadow = m.userData.movingShadow = true;
    m.roughness = roughness;
    m.metalness = metalness;
    if (s.high && (kind === 'bronze' || (kind === 'paint' && metalness < .35))) bikeFinish(m, atlas);
    return m;
  }
  const red = local('paint', '#ec1925', .19, .18), dark = local('paint', '#232832', .36, .31);
  const white = local('paint', '#fff7de', .29), green = local('paint', '#09956b', .29);
  const screen = local('paint', '#28405b', .16, .39);
  screen.transparent = true;
  screen.opacity = .36;
  screen.depthWrite = false;
  for (const m of [red, dark, white, green, screen]) m.side = THREE.DoubleSide;
  return {
    red, dark, white, green, screen, steel: local('bronze', '#c9ced3', .28, .67),
    gold: local('bronze', '#f2ad41', .23, .6), mirror: local('paint', '#bee5ff', .14, .86),
    rubber: local('cloth', '#16171b', .78), leather: local('cloth', '#353540', .54),
    head: local('glass', '#def6ff', .19), tail: local('glass', '#ff1d14', .17),
    amber: local('glass', '#ff851c', .24),
  };
}
export type MotorbikeFinishes = ReturnType<typeof finishes>;

// Longitudinal sections with a flattened crown; the painted bands follow the same mould.
type Section = [z: number, bottom: number, top: number, width: number];
function shell(rows: Section[], n: number, from = 0, to = turn, lift = 0) {
  return sheet(n, rows.length - 1, (u, v) => {
    const [z, lo, hi, w] = rows[Math.round(v * (rows.length - 1))];
    const a = from + (to - from) * u, c = Math.cos(a);
    return [w * Math.sin(a), (hi + lo - (hi - lo) * Math.sign(c) * Math.abs(c) ** .61) / 2 + lift, z];
  });
}

function body(b: DressingBatch, m: MotorbikeFinishes, high: boolean) {
  const n = high ? 32 : 20;
  const tank: Section[] = [
    [-.416, .826, .826, 0], [-.385, .748, .924, .091], [-.324, .703, .996, .146],
    [-.242, .679, 1.024, .17], [-.157, .663, 1.019, .168], [-.078, .657, .982, .146],
    [.001, .661, .913, .117], [.073, .665, .821, .091], [.147, .721, .773, .073], [.162, .743, .743, 0],
  ];
  const tail: Section[] = [
    [.055, .706, .738, .066], [.159, .623, .75, .098], [.27, .595, .743, .12],
    [.376, .636, .783, .153], [.471, .707, .852, .164], [.572, .757, .917, .149],
    [.696, .82, .953, .123], [.782, .855, .962, .105], [.858, .899, .954, .069], [.885, .932, .932, 0],
  ];
  for (const rows of [tank, tail]) {
    b.add(m.red, shell(rows, n));
    b.add(m.white, shell(rows, 4, Math.PI - .23, Math.PI + .23, .002));
    b.add(m.green, shell(rows, 2, Math.PI + .23, Math.PI + .38, .002));
  }
  b.add(m.leather, shell([
    [.035, .78, .78, 0], [.079, .73, .801, .08], [.142, .695, .784, .103],
    [.22, .689, .78, .121], [.311, .697, .79, .141], [.373, .721, .813, .149],
    [.414, .76, .866, .137], [.452, .799, .879, .111], [.496, .84, .851, .076],
  ], n));
  b.turned(m.steel, [0, 1.021, -.245], up, [[.058, -.014], [.059, .001], [.054, .006], [0, .006]], n);
  b.cylinder(m.dark, [0, 1.028, -.245], .039, .004, up, n);
  b.box(m.steel, [0, 1.031, -.241], [.028, .005, .046], .002);
  for (let j = 0; j < 6; j++) {
    const a = turn * j / 6;
    b.cylinder(m.dark, [.047 * Math.cos(a), 1.028, .047 * Math.sin(a) - .245], .004, .002, up, 6);
  }
  for (const side of sides) {
    b.add(m.dark, strand([[side * .151, .778, .412], [side * .146, .819, .541],
      [side * .113, .885, .706], [side * .087, .904, .797]], .013, 14));
    const lamp: Vec3[] = [[side * .089, .874, .685], [side * .12, .882, .736],
      [side * .097, .905, .826], [side * .069, .91, .866], [0, .882, .872]];
    b.add(m.dark, strand(lamp, .023, 18));
    b.add(m.tail, strand(lamp.map(([x, y, z]) => [x * 1.09, y + .006, z + .014]), .014, 18));
    stem(b, m.dark, [side * .035, .82, .789], [side * .137, .8, .831], .009);
    b.add(m.amber, new THREE.SphereGeometry(1, 12, 6).scale(.029, .011, .014), [side * .141, .801, .833]);
  }
  stem(b, m.dark, [0, .839, .782], [0, .729, .877], .027);
  const plate = plaque('Targa Roma', 320, 232, c => {
    c.fillStyle = '#fffdf2'; c.fillRect(0, 0, 320, 232);
    c.fillStyle = '#184689'; c.fillRect(0, 0, 33, 232); c.fillRect(287, 0, 33, 232);
    c.textAlign = 'center'; c.font = 'bold 30px sans-serif'; c.fillStyle = 'white'; c.fillText('I', 16, 96);
    c.fillStyle = '#182334'; c.font = 'bold 89px monospace'; c.fillText('RM', 160, 93); c.fillText('7136', 160, 201);
  });
  plate.userData.movingShadow = true;
  b.add(m.dark, new THREE.BoxGeometry(.169, .126, .018).rotateX(-.36), [0, .718, .892]);
  b.add(plate, new THREE.PlaneGeometry(.158, .115).rotateX(-.36), [0, .722, .902]);
}

function chassis(b: DressingBatch, m: MotorbikeFinishes, high: boolean) {
  const n = high ? 24 : 14;
  b.add(m.dark, shell([
    [-.355, .293, .463, .053], [-.272, .175, .694, .108], [-.171, .143, .739, .122],
    [.021, .142, .724, .094], [.166, .196, .702, .115], [.247, .347, .609, .099], [.291, .478, .55, .037],
  ], n));
  b.add(m.red, shell([
    [-.321, .233, .285, .084], [-.262, .157, .327, .132], [-.172, .131, .231, .134],
    [.064, .134, .184, .122], [.19, .184, .194, .079],
  ], n));
  b.cylinder(m.dark, [0, .46, .121], .135, .286, across, n);
  b.add(m.dark, sheet(8, n / 2, (u, v) => {
    const a = (u - .5) * Math.PI, t = .137 - 1.17 * v, r = .241 + .07 * Math.cos(a);
    return [.105 * Math.sin(a), motorbikeWheelRadius + r * Math.cos(t), axle + r * Math.sin(t)];
  }));
  stem(b, m.dark, [-.104, .484, .143], [-.104, .39, axle], .012);
  stem(b, m.dark, [-.104, .321, .143], [-.104, .19, axle], .012);
  b.box(m.gold, [.101, .368, .571], [.041, .064, .062], .009);
  for (const side of sides) {
    const axis: Vec3 = [side, 0, 0];
    b.turned(m.steel, [0, .46, .121], axis, [[.127, .132], [.126, .149], [.104, .159], [.069, .16]], n);
    b.cylinder(m.dark, [.156 * side, .46, .121], .07, .012, axis, n);
    for (let i = 0; i < 8; i++) {
      const a = i * turn / 8;
      b.cylinder(m.gold, [.16 * side, .46 + .095 * Math.cos(a), .121 + .095 * Math.sin(a)], .007, .008, axis, 6);
    }
    for (let i = 0; i < 6; i++)
      b.box(m.steel, [side * .115, .423 + .031 * i, -.119], [.034, .009, .168]);
    const neck: Vec3 = [.139 * side, .751, -.277], joint: Vec3 = [.116 * side, .583, .236];
    const crown: Vec3 = [.131 * side, .709, .107], knee: Vec3 = [.14 * side, .517, -.06];
    const stay: Vec3 = [.142 * side, .759, .491];
    for (const [a, c] of [[neck, crown], [neck, knee], [crown, knee], [knee, joint], [crown, joint], [joint, stay]])
      stem(b, m.red, a, c, .019, .019, n / 2);
    b.cylinder(m.steel, joint, .032, .044, axis, 12);
    stem(b, m.steel, [side * .117, .455, .211], [side * .12, motorbikeWheelRadius, axle], .055, .031, n / 2);
    stem(b, m.dark, [side * .12, .327, .185], [side * .12, motorbikeWheelRadius, axle], .023);
    b.cylinder(m.steel, [side * .12, motorbikeWheelRadius, axle], .032, .065, axis, n);
    b.cylinder(m.dark, [side * .156, motorbikeWheelRadius, axle], .017, .011, axis, 6);
    stem(b, m.steel, [.102 * side, .354, .111], [.111 * side, .197, -.016], .024, .013);
    b.cylinder(m.rubber, [side * .151, .197, -.016], .017, .104, axis, 12);
    b.cylinder(m.steel, [side * .194, .197, -.016], .018, .01, axis, 12);

    // Paired headers sweep under the sump into short, upswept silencers.
    b.add(m.steel, strand([[.076 * side, .492, -.256], [.074 * side, .331, -.304],
      [.059 * side, .17, -.156], [.086 * side, .163, .114], [.159 * side, .273, .266],
      [.175 * side, .361, .379]], .026, high ? 24 : 12, n / 2));
    const base: Vec3 = [.175 * side, .334, .351], outlet: Vec3 = [0, .52, 1];
    b.turned(m.dark, base, outlet, [[.025, 0], [.056, .063], [.057, .326], [.04, .361], [.032, .362], [0, .344]], n);
    b.turned(m.steel, base, outlet, [[.054, .044], [.061, .065], [.062, .269], [.055, .296]], n);
    for (const z of [.092, .252]) b.turned(m.dark, base, outlet, [[.063, z], [.063, z + .013]], n);
    b.turned(m.steel, base, outlet, [[.043, .345], [.044, .361], [.036, .367], [.033, .352]], n);
  }
  const spring = Array.from({ length: 65 }, (_, i): Vec3 =>
    [.039 * Math.cos(i * turn / 8), .41 + .248 * i / 64, .355 - .104 * i / 64 + .039 * Math.sin(i * turn / 8)]);
  b.add(m.gold, strand(spring, .008, high ? 88 : 48, 5));
  stem(b, m.steel, [0, .391, .365], [0, .68, .238], .022, .022, 12);
}

export function buildMotorbike(s: Studio, atlas: THREE.Texture) {
  const root = new THREE.Group(), bars = new THREE.Group(), fork = new THREE.Group(), stand = new THREE.Group();
  root.name = 'Roma / moto sportiva';
  root.userData.cameraIgnore = true;
  s.root.add(root);
  root.add(fork, bars, stand);
  fork.name = 'Forcella';
  fork.position.set(0, motorbikeWheelRadius, -axle);
  bars.name = 'Manubrio';
  bars.position.set(...barPivot);
  stand.name = 'Cavalletto';
  stand.position.set(-.109, .199, .119);
  const m = finishes(s, atlas), b = new DressingBatch();
  body(b, m, s.high);
  chassis(b, m, s.high);
  const instruments = cockpit(root, bars, b, m, s.high);
  b.finish(root, 'Carenatura');
  suspension(b, m, motorbikeWheelRadius, s.high);
  b.finish(fork, 'Steli e parafango');
  stem(b, m.dark, [0, 0, 0], [-.112, -.191, -.022], .015, .009, 10);
  b.box(m.dark, [-.112, -.191, -.022], [.055, .016, .048]);
  b.finish(stand, 'Sostegno');
  const front = wheel(m, motorbikeWheelRadius, false, s.high), rear = wheel(m, motorbikeWheelRadius, true, s.high);
  fork.add(front);
  rear.position.set(0, motorbikeWheelRadius, axle);
  root.add(rear);

  function update(state: ScooterState) {
    fork.rotation.y = bars.rotation.y = barYaw(state.steer);
    front.rotation.x = rear.rotation.x = -state.spin;
    stand.rotation.x = state.riding ? -1.41 : 0;
    instruments(state);
    m.head.emissiveIntensity = state.riding ? 2.1 : .07;
    m.tail.emissiveIntensity = state.braking ? 4.1 : state.riding ? .57 : .05;
    m.amber.emissiveIntensity = state.riding ? .53 : .06;
  }
  update({ steer: 0, spin: 0, speed: 0, braking: false, riding: false });
  return { root, fork, update };
}
