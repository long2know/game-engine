import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec3 } from '../../../scene';
import type { Finish, Studio } from '../art';
import { sheet, strand, turn } from '../basilica-masonry';
import { plaque, sides, stem, up } from '../piazza-stone';
import { barPivot, barYaw } from '../ride';
import { bikeFinish } from './automobile-finish';
import { cockpit } from './scooter-cockpit';

export interface ScooterState {
  steer: number; // -1 left, +1 right
  spin: number; // accumulated wheel radians, positive forwards
  speed: number; // m/s
  braking: boolean;
  riding: boolean;
}

const axle = .63, radius = .23;
const across: Vec3 = [1, 0, 0], back: Vec3 = [0, 0, 1], front: Vec3 = [0, 0, -1];

function finishes(s: Studio, atlas: THREE.Texture) {
  function local(kind: Finish, color: string, roughness: number, metalness = 0) {
    const m = s.finish(kind, color).clone();
    // Moving parts receive the street light pass, but mustn't leave a silhouette in the fixed sun atlas.
    m.userData.noShadow = true;
    m.userData.movingShadow = true;
    m.roughness = roughness;
    m.metalness = metalness;
    if (kind === 'bronze' || (kind === 'paint' && metalness < .5)) bikeFinish(m, atlas);
    return m;
  }
  const enamel = local('paint', '#238f81', .182, .206);
  enamel.side = THREE.DoubleSide;
  return {
    enamel, chrome: local('bronze', '#f1f5f6', .151, .79), alloy: local('bronze', '#989a98', .34, .56),
    rubber: local('cloth', '#191d20', .79), leather: local('cloth', '#68382a', .54),
    cream: local('paint', '#ffedc8', .34), mirror: local('paint', '#c7ecff', .14, .85),
    amber: local('glass', '#ff7b13', .23), tail: local('glass', '#dd2018', .19),
    head: local('glass', '#fff0c6', .17),
  };
}
export type ScooterFinishes = ReturnType<typeof finishes>;

function pivot(parent: THREE.Group, at: Vec3, name: string) {
  const part = new THREE.Group();
  part.name = name;
  part.position.set(...at);
  parent.add(part);
  return part;
}

// Cross-sections running from nose to tail. Put the seam underneath the pressing.
type Section = [z: number, bottom: number, top: number, width: number, offset?: number];
function pressing(rings: Section[], n: number, flatten = 1) {
  return sheet(n, rings.length - 1, (u, v) => {
    const [z, low, high, width, x = 0] = rings[Math.round(v * (rings.length - 1))];
    const c = Math.cos(turn * u), height = Math.sign(c) * Math.abs(c) ** flatten;
    return [x + width * Math.sin(turn * u), (high + low - height * (high - low)) / 2, z];
  });
}

function body(b: DressingBatch, m: ScooterFinishes, high: boolean) {
  const n = high ? 32 : 20;
  b.add(m.enamel, pressing([
    [.02, .191, .247, .081], [.078, .168, .324, .099], [.114, .163, .485, .119],
    [.149, .171, .625, .127], [.19, .188, .689, .14], [.27, .202, .719, .151],
    [.343, .229, .722, .151], [.399, .347, .715, .152], [.475, .45, .726, .154],
    [.579, .486, .739, .15], [.678, .488, .738, .139], [.777, .445, .706, .121],
    [.837, .373, .661, .103], [.881, .284, .591, .079], [.906, .266, .509, .065],
    [.917, .282, .415, .054], [.922, .323, .338, .006],
  ], n, .73));
  const seat: Section[] = [
    [.098, .733, .733, 0], [.101, .725, .741, .018], [.115, .699, .763, .069], [.15, .682, .776, .112],
    [.229, .679, .778, .137], [.318, .675, .773, .153], [.406, .681, .784, .165],
    [.49, .692, .811, .173], [.608, .695, .82, .168], [.692, .7, .814, .146],
    [.746, .714, .799, .101], [.771, .737, .775, .042], [.775, .754, .754, 0],
  ];
  b.add(m.leather, pressing(seat, n, .57));
  for (const side of sides) {
    for (const [along, material] of [[.61, m.rubber], [.635, m.leather]] as const) {
      const seam = seat.slice(1, -1).map(([z, low, top, width]): Vec3 =>
        [width * along * side, .5 * (low + top + (top - low) * (1 - along * along) ** .285), z]);
      b.add(material, strand(seam, .0017, high ? 31 : 20, 4));
    }
  }
  b.add(m.rubber, sheet(n / 2, 1, (u, v) => {
    const a = Math.PI * u;
    return [.17 * Math.cos(a), .735 + .007 * v + .057 * Math.sin(a) ** .57, .415 + .028 * v];
  }));
  const pod: Section[] = [
    [.157, .347, .379, .013, .098], [.179, .3, .454, .047, .124], [.215, .27, .518, .071, .142],
    [.284, .254, .565, .097, .156], [.393, .251, .603, .114, .161], [.52, .261, .626, .119, .159],
    [.621, .279, .628, .112, .152], [.721, .313, .605, .097, .14], [.794, .351, .571, .07, .121],
    [.842, .399, .533, .046, .102], [.872, .45, .495, .019, .082], [.876, .47, .481, .005, .069],
  ];
  for (const side of sides) {
    b.add(m.chrome, strand(seat.map(([z, bottom, top, w]) => [side * w, .5 * (top + bottom), z]), .003, n));
    b.cylinder(m.chrome, [side * .17, .739, .43], .008, .005, across, 10);
    b.add(m.chrome, strand([
      [side * .113, .659, .604], [side * .169, .688, .671], [side * .163, .729, .753],
      [side * .086, .748, .8], [0, .751, .81],
    ], .012, 18, 8));
    b.add(m.enamel, pressing(pod.map(([z, bottom, top, w, x = 0]) => [z, bottom, top, w, side * x]), n));
    b.add(m.cream, strand(pod.map(([z, low, top, w, x = 0]) =>
      [side * (x + .939 * w), low + .675 * (top - low), z]), .004, n));
    for (let i = 0; i < 4; i++) {
      const z = .46 + .045 * i, x = side * (.28 - .75 * (z - .48) ** 2);
      b.add(m.rubber, strand([[x * .952, .377, z], [x, .432, z + .014], [x * .995, .476, z + .027]], .006, 6));
    }
    b.add(m.chrome, new THREE.SphereGeometry(1, 14, 8).scale(.033, .029, .039), [side * .108, .566, .839]);
    b.add(m.amber, new THREE.SphereGeometry(1, 14, 8).scale(.026, .023, .024), [side * .108, .565, .861]);
  }
  b.box(m.chrome, [0, .582, .872], [.144, .087, .064], .026);
  b.box(m.tail, [0, .584, .897], [.127, .068, .042], .019);
  for (let i = -4; i <= 4; i++)
    b.box(m.tail, [i * .0118, .584, .918], [.0041, .046 - i * i * .00063, .004], .0015);
  for (const side of sides) b.cylinder(m.chrome, [side * .052, .584, .918], .0037, .0043, back, 8);
  b.add(m.alloy, new THREE.BoxGeometry(.154, .124, .018).rotateX(-.25), [0, .426, .914]);
  const plate = plaque('Targa', 300, 224, c => {
    c.fillStyle = '#fbf5dd';
    c.fillRect(0, 0, 300, 224);
    c.fillStyle = '#1e3048';
    c.textAlign = 'center';
    c.font = 'bold 96px monospace';
    c.fillText('RM', 150, 96);
    c.fillText('1958', 150, 199);
    for (const x of [21, 269]) c.fillRect(x, 34, 10, 10);
  });
  b.add(plate, new THREE.PlaneGeometry(.141, .109).rotateX(-.25), [0, .426, .924]);

  // Transmission and silencer sit below the removable cheek panels.
  stem(b, m.alloy, [.1, .229, .302], [.1, .23, .632], .081, .061, 18);
  b.add(m.alloy, new THREE.SphereGeometry(.081, 18, 10), [.1, .229, .302]);
  b.cylinder(m.alloy, [.097, .23, axle], .068, .09, across, 24);
  b.cylinder(m.chrome, [.148, .23, axle], .033, .014, across, 18);
  b.turned(m.rubber, [-.134, .171, .314], back, [[0, 0], [.058, .066], [.061, .358], [.027, .417]], 18);
  b.turned(m.chrome, [-.134, .171, .314], back, [[.063, .103], [.064, .342], [.06, .351]], 18);
  b.cylinder(m.rubber, [-.134, .171, .768], .024, .079, back, 14);
  b.cylinder(m.alloy, [-.092, .232, axle], .044, .083, across, 16);
}

function shield(b: DressingBatch, m: ScooterFinishes) {
  // A single rolled sheet bends from the running boards up around the steering post.
  const stations = [
    [.202, .245, .207, 0], [.202, -.193, .207, 0], [.209, -.261, .204, .009],
    [.236, -.312, .198, .029], [.293, -.349, .192, .047], [.386, -.391, .197, .065],
    [.511, -.455, .218, .093], [.659, -.492, .243, .116], [.778, -.481, .251, .119],
    [.853, -.457, .248, .111], [.895, -.438, .235, .102], [.918, -.426, .21, .08],
    [.929, -.422, .179, .058], [.936, -.42, .127, .031], [.94, -.419, .066, .008],
  ];
  const at = (side: number, [y, z, width, curl]: number[]): Vec3 =>
    [width * side, y, z + curl * side ** 2 * (.65 + .35 * side ** 2)];
  b.add(m.enamel, sheet(24, stations.length - 1, (u, v) =>
    at(2 * u - 1, stations[Math.round(v * (stations.length - 1))])));
  b.box(m.enamel, [0, .183, -.014], [.409, .035, .506], .015);
  b.add(m.enamel, pressing([[-.307, .238, .277, .051], [-.284, .222, .255, .062], [-.23, .164, .249, .073],
    [.035, .161, .249, .084], [.148, .172, .364, .099]], 16));
  stem(b, m.enamel, [0, .47, -.451], [0, .986, -.428], .066, .055, 20);
  b.add(m.enamel, new THREE.SphereGeometry(.066, 16, 8), [0, .47, -.451]);
  b.cylinder(m.chrome, [0, .958, -.429], .057, .018, up, 24);
  b.cylinder(m.rubber, [0, .983, -.429], .049, .035, up, 20);
  for (const side of sides) {
    b.add(m.chrome, strand(stations.map(s => at(side, s)), .007, 38, 8));
    for (const x of [.096, .134, .172]) {
      b.box(m.rubber, [side * x, .206, -.007], [.018, .009, .49]);
      b.box(m.chrome, [side * x, .211, -.007], [.005, .002, .484]);
    }
    const lamp = new THREE.SphereGeometry(1, 16, 10);
    b.add(m.chrome, lamp.clone().scale(.028, .064, .023).rotateY(-side * .67), [side * .196, .773, -.426]);
    b.add(m.amber, lamp.scale(.021, .055, .016).rotateY(-side * .67), [side * .206, .773, -.438]);
  }
  b.add(m.enamel, new THREE.SphereGeometry(1, 28, 16).scale(.05, .205, .054).rotateX(.14), [0, .73, -.484]);
  b.cylinder(m.chrome, [0, .605, -.522], .048, .028, front, 28);
  b.cylinder(m.rubber, [0, .605, -.538], .041, .009, front, 28);
  for (let j = -2; j <= 2; j++)
    b.box(m.chrome, [0, .605 + j * .013, -.543], [.08 - j * j * .004, .005, .006]);
  b.box(m.enamel, [0, .688, -.391], [.328, .237, .159], .072);
  b.box(m.chrome, [0, .763, -.307], [.056, .026, .018], .007);
  b.cylinder(m.rubber, [0, .763, -.297], .008, .006, back, 12);
}

function wheel(m: ScooterFinishes, high: boolean) {
  const b = new DressingBatch(), n = high ? 48 : 32;
  const origin: Vec3 = [0, 0, 0];
  b.turned(m.rubber, origin, across, [
    [.128, -.033], [.147, -.046], [.183, -.052], [.207, -.047], [.223, -.032],
    [radius, -.013], [radius, -.004], [.226, 0], [radius, .004], [radius, .013],
    [.223, .032], [.207, .047], [.183, .052], [.147, .046], [.128, .033],
  ], n);
  b.cylinder(m.alloy, origin, .138, .053, across, n);
  for (const side of sides) {
    const axis: Vec3 = [side, 0, 0];
    b.turned(m.cream, origin, axis, [[.183, .0525], [.163, .0494]], n);
    b.turned(m.chrome, origin, axis, [[.145, .028], [.145, .046], [.14, .05], [.131, .048], [.12, .024]], n);
    b.turned(m.chrome, origin, axis, [[.062, .025], [.056, .036], [.042, .04], [.03, .052], [0, .055]], n);
    for (let i = 0; i < 5; i++) {
      const a = turn * i / 5, y = Math.cos(a), z = Math.sin(a);
      b.add(m.rubber, new THREE.SphereGeometry(1, 10, 5).scale(.004, .015, .031).rotateX(a),
        [.026 * side, .103 * y, .103 * z]);
      b.cylinder(m.chrome, [.032 * side, .072 * y, .072 * z], .009, .013, axis, 6);
    }
  }
  const part = new THREE.Group();
  b.finish(part, 'Ruota');
  return part;
}

function suspension(b: DressingBatch, m: ScooterFinishes, high: boolean) {
  const n = high ? 24 : 16;
  function mudguard(u: number, v: number): Vec3 {
    const a = (u - .5) * Math.PI, t = (.777 + .34 * Math.sin(a) ** 2) * (1 - v) - 1.29 * v;
    const r = .204 + .081 * Math.cos(a);
    return [.08 * Math.sin(a) * (.89 + .11 * Math.cos(t)), r * Math.cos(t), r * Math.sin(t)];
  }
  b.add(m.enamel, sheet(n / 2, n, mudguard));
  for (const u of [0, 1]) {
    b.add(m.chrome, strand(Array.from({ length: 11 }, (_, i) => mudguard(u, i / 10)), .004, n));
  }
  b.add(m.chrome, strand(Array.from({ length: 11 }, (_, i) => mudguard(i / 10, 1)), .004, n));
  b.add(m.chrome, strand([mudguard(.5, .49), mudguard(.5, .68), mudguard(.5, .86)], .007, 12));

  // One trailing arm, with a separate damper and a wound return spring.
  b.add(m.alloy, strand([[.083, .023, .084], [.083, .186, .09], [.063, .267, .104], [0, .313, .148]], .032, 14, 10));
  stem(b, m.alloy, [.085, 0, -.022], [.085, .032, .085], .026, .034, 12);
  stem(b, m.alloy, [.089, .196, -.006], [.085, .206, .085], .022, .023, 12);
  b.cylinder(m.chrome, [.084, 0, 0], .027, .081, across, 16);
  b.cylinder(m.alloy, [.13, 0, 0], .014, .013, across, 6);
  b.cylinder(m.chrome, [.086, .029, .08], .02, .085, across, 12);
  b.cylinder(m.rubber, [.094, .106, -.013], .014, .191, up, 12);
  for (const y of [.031, .182]) b.cylinder(m.alloy, [.094, y, -.013], .028, .018, up, 14);
  const coil = Array.from({ length: 57 }, (_, i): Vec3 =>
    [.094 + .022 * Math.cos(i * turn / 8), .037 + .139 * i / 56, -.013 + .022 * Math.sin(i * turn / 8)]);
  b.add(m.chrome, strand(coil, .0045, high ? 70 : 44, 5));
}

function kickstand(b: DressingBatch, m: ScooterFinishes) {
  b.cylinder(m.alloy, [0, 0, 0], .016, .266, across, 10);
  for (const side of sides) {
    stem(b, m.alloy, [.121 * side, 0, 0], [.152 * side, -.133, -.022], .012);
    b.cylinder(m.rubber, [side * .152, -.14, -.022], .019, .028, up, 10);
  }
  stem(b, m.alloy, [-.146, -.118, -.02], [-.224, -.126, -.044], .01);
}

// Metres; -Z forwards. Ground origin between the axles.
export function buildScooter(s: Studio, atlas: THREE.Texture) {
  const root = pivot(s.root, [0, 0, 0], 'Roma / motorino');
  const m = finishes(s, atlas);
  const fork = pivot(root, [0, radius, -axle], 'Forcella');
  const bars = pivot(root, barPivot, 'Manubrio');
  const { update: instruments, mirrors } = cockpit(bars, m, s.high);
  const stand = pivot(root, [0, .154, .087], 'Cavalletto');
  const b = new DressingBatch();
  body(b, m, s.high);
  shield(b, m);
  b.finish(root, 'Carrozzeria');
  suspension(b, m, s.high);
  b.finish(fork, 'Parafango');
  kickstand(b, m);
  b.finish(stand, 'Supporto');
  const forward = wheel(m, s.high), rear = forward.clone();
  fork.add(forward);
  rear.position.set(0, radius, axle);
  root.add(rear);

  function update({ steer, spin, speed, braking, riding }: ScooterState) {
    fork.rotation.y = bars.rotation.y = barYaw(steer);
    forward.rotation.x = rear.rotation.x = -spin;
    stand.rotation.x = riding ? -1.38 : 0;
    instruments(speed, braking, riding);
    m.head.emissiveIntensity = riding ? 1.75 : .075;
    m.tail.emissiveIntensity = braking ? 3.8 : riding ? .55 : .05;
    m.amber.emissiveIntensity = riding ? .46 : .08;
  }
  update({ steer: 0, spin: 0, speed: 0, braking: false, riding: false });
  return { root, fork, update, mirrors };
}
