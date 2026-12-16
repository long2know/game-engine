import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import { half, sheet, strand } from '../basilica-masonry';
import { plaque, sides, stem, up } from '../piazza-stone';
import { handleGrip } from '../ride';
import type { MotorbikeFinishes } from './motorbike';
import type { ScooterState } from './scooter';

const mix = THREE.MathUtils.lerp;

// From the centre of the nose, around either cheek and back to the tank:
// half breadth, lower edge Y/Z, upper edge Y/Z.
const sections = [
  [0, .785, -.834, 1.002, -.816], [.068, .76, -.817, 1.019, -.797],
  [.141, .724, -.776, 1.046, -.748], [.196, .685, -.681, 1.068, -.663],
  [.22, .611, -.542, 1.057, -.585], [.214, .477, -.398, .996, -.467],
  [.186, .34, -.301, .94, -.357], [.146, .308, -.243, .873, -.237],
  [.119, .555, -.137, .779, -.051],
];
function flank(side: number, k: number, v: number, lift = 0): Vec3 {
  const i = Math.min(7, Math.floor(k)), a = sections[i], b = sections[i + 1];
  const at = (j: number) => mix(a[j], b[j], k - i);
  const bow = 4 * v * (1 - v), wrap = Math.min(1, k / 3);
  return [side * (at(0) * (.93 + .103 * bow + .07 * v) + wrap * lift), mix(at(1), at(3), v),
    mix(at(2), at(4), v) - (.082 * bow + lift) * (1 - wrap)];
}

function fairing(b: DressingBatch, m: MotorbikeFinishes, high: boolean) {
  const n = high ? 16 : 10;
  for (const side of sides) {
    b.add(m.red, sheet(8, n, (u, v) => flank(side, 8 * u, v)));
    b.add(m.dark, sheet(8, 1, (u, v) => {
      const [x, y, z] = flank(side, 8 * u, 0);
      return [x * (1 - v), y + .048 * v, z + .041 * v];
    }));
    b.add(m.red, sheet(8, 1, (u, v) => {
      const [x, y, z] = flank(side, 8 * u, 1);
      return [x * (1 - .27 * v), y - .039 * v, z + .056 * v];
    }));
    b.add(m.dark, sheet(8, 2, (u, v) => {
      const [x, y, z] = flank(side, 8 * u, 1);
      return [.73 * x * (1 - v), y - .039 - v * .046, z + .056];
    }));
    stem(b, m.dark, [side * .099, .955, -.553], [side * .081, 1.146, -.557], .016, .012, 10);
    function band(material: THREE.Material, start: number, end: number, lift: number,
      center: (t: number) => number, width: (t: number) => number) {
      b.add(material, sheet(2 * n, 3, (u, v) => {
        const t = side < 0 ? u : 1 - u;
        return flank(side, mix(start, end, t), center(t) + (v - .5) * width(t), lift);
      }));
    }
    const eye = (t: number) => .387 + .44 * t - .087 * t * t;
    band(m.dark, .12, 4, .006, eye, t => .035 + .23 * Math.sin(Math.PI * t) ** .56);
    band(m.head, .26, 3.73, .011, t => eye(t) + .069, t => .015 + .032 * Math.sin(Math.PI * t));
    band(m.head, .83, 2.4, .012, t => .455 + .137 * t, t => .083 * Math.sin(Math.PI * t) ** .44);
    band(m.dark, 0, 1.24, .005, t => .164 + .054 * t, t => .131 * (1 - t * t));
    band(m.dark, 3.6, 7.75, .006, t => .348 - .07 * t, t => .42 * Math.sin(Math.PI * t));
    band(m.white, 3.74, 7.65, .006, t => .805 - .101 * t, t => .102 * Math.sin(Math.PI * t) ** .55);
    band(m.green, 3.74, 7.65, .007, t => .805 - .101 * t - .076 * Math.sin(Math.PI * t) ** .55,
      t => .05 * Math.sin(Math.PI * t) ** .55);
    for (const k of [5.2, 5.68, 6.16]) {
      b.add(m.red, strand([flank(side, k - .37, .164, .008), flank(side, k, .292, .023),
        flank(side, k + .39, .44, .006)], .009, 7));
    }
    mirror(b, m, side);
  }
  b.box(m.dark, [0, .603, -.309], [.273, .391, .088], .027);
  for (let i = 0; i < 9; i++) b.box(m.steel, [0, .46 + .024 * i, -.355], [.244, .007, .012]);
  const shield = (u: number, v: number): Vec3 => {
    const q = 2 * u - 1, a = q * q, [x, y, z] = flank(Math.sign(q), 3.28 * Math.abs(q), 1);
    return [mix(x, .203 * q, v), mix(y, 1.259 - a * (.066 + .105 * a), v), mix(z, -.588 + .042 * a, v)];
  };
  b.add(m.screen, sheet(2 * n, 5, shield));
  for (const v of [0, 1]) b.add(m.dark, strand(Array.from({ length: 17 }, (_, i) => shield(i / 16, v)),
    v ? .003 : .009, 2 * n));
}

function mirror(b: DressingBatch, m: MotorbikeFinishes, side: number) {
  const at: Vec3 = [side * .31, 1.223, -.556];
  const aim = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.22, -side * .31, side * .082, 'YXZ'));
  const shape = new THREE.Shape([[-.072, -.012], [-.065, .016], [-.036, .035], [.058, .041],
    [.074, .03], [.068, -.016], [.046, -.035], [-.041, -.035]].map(([x, y]) => new THREE.Vector2(side * x, y)));
  b.add(m.dark, strand([[side * .198, 1.04, -.645], [side * .22, 1.123, -.61],
    [side * .256, 1.202, -.6], [side * .303, 1.222, -.578]], .012, 12, 8));
  b.add(m.red, new THREE.ExtrudeGeometry(shape, { depth: .016, bevelSize: .002, bevelThickness: .009,
    bevelSegments: 2 }).translate(0, 0, -.033), at, aim);
  b.add(m.dark, new THREE.ExtrudeGeometry(shape, { depth: .012, bevelEnabled: false })
    .translate(0, 0, -.012), at, aim);
  b.add(m.mirror, new THREE.ShapeGeometry(shape).scale(.91, .84, 1).translate(0, 0, .001), at, aim);
  b.add(m.amber, new THREE.BoxGeometry(.093, .009, .008).translate(0, 0, -.044), at, aim);
}

function display(root: THREE.Group, m: MotorbikeFinishes) {
  const dial = new THREE.Group(), b = new DressingBatch();
  dial.name = 'Cruscotto digitale';
  dial.position.set(0, 1.147, -.517);
  dial.rotation.x = -.52;
  root.add(dial);
  const face = plaque('km/h', 672, 306, c => {
    c.fillStyle = '#0c1520'; c.fillRect(0, 0, 672, 306);
    for (let i = 0; i < 30; i++) {
      c.fillStyle = i < 22 ? '#50dfc9' : i < 26 ? '#ffc246' : '#ff4232';
      c.fillRect(21 + 21 * i, 27, 17, 33);
    }
    c.fillStyle = '#cfdeed'; c.font = 'bold italic 55px sans-serif'; c.fillText('km/h', 501, 222);
    for (const [i, color] of ['#12b980', '#fff7df', '#f52a29'].entries()) {
      c.fillStyle = color; c.fillRect(508 + i * 41, 107, 41, 16);
    }
  });
  face.userData.movingShadow = true;
  face.emissiveMap = face.map;
  face.emissive.set('#ffffff');
  b.box(m.dark, [0, 0, -.021], [.256, .132, .043], .015);
  b.add(face, new THREE.PlaneGeometry(.224, .102), [0, 0, .002]);
  for (const side of sides) {
    b.cylinder(m.steel, [side * .119, 0, .001], .004, .003, [0, 0, 1], 6);
    b.box(m.tail, [side * .091, .058, 0], [.027, .004, .004]);
  }
  b.finish(dial, 'Quadro');

  // One draw for the seven-segment numerals. Only change instance transforms on whole km/h.
  const masks = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
  const strokes = [[0, 2], [1, 1], [1, -1], [0, -2], [-1, -1], [-1, 1], [0, 0]];
  const segment = new THREE.Shape([[-.014, 0], [-.011, -.0034], [.011, -.0034],
    [.014, 0], [.011, .0034], [-.011, .0034]].map(([x, y]) => new THREE.Vector2(x, y)));
  const digits = new THREE.InstancedMesh(new THREE.ShapeGeometry(segment), m.head, 21);
  digits.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  digits.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .116);
  const matrix = new THREE.Matrix4();
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(.213, .014).translate(-.1065, 0, 0), m.dark);
  cover.position.set(.1065, .0365, .003);
  dial.add(digits, cover);
  let last = -1;
  return (speed: number, riding: boolean) => {
    face.emissiveIntensity = riding ? .77 : 0;
    digits.visible = riding;
    const kmh = riding ? Math.min(999, Math.round(3.6 * Math.abs(speed))) : 0;
    if (kmh === last) return;
    last = kmh;
    cover.visible = kmh < 150;
    cover.scale.x = 1 - kmh / 150;
    digits.count = 0;
    for (let place = 0; place === 0 || kmh >= 10 ** place; place++) {
      const mask = masks[Math.floor(kmh / 10 ** place) % 10];
      for (let i = 0; i < strokes.length; i++) {
        if (!(mask & 1 << i)) continue;
        const [x, y] = strokes[i];
        matrix.makeRotationZ(x ? half : 0).setPosition(.027 - .048 * place + .015 * x + .0014 * y, .015 * y - .01, .004);
        digits.setMatrixAt(digits.count++, matrix);
      }
    }
    digits.instanceMatrix.needsUpdate = true;
  };
}

export function cockpit(root: THREE.Group, bars: THREE.Group, fixed: DressingBatch, m: MotorbikeFinishes, high: boolean) {
  fairing(fixed, m, high);
  const b = new DressingBatch(), levers: THREE.Group[] = [];
  b.cylinder(m.dark, [0, -.095, 0], .062, .135, up, 20);
  b.cylinder(m.steel, [0, -.058, 0], .064, .009, up, 20);
  b.box(m.dark, [0, -.019, .006], [.267, .038, .098], .015);
  b.cylinder(m.steel, [0, .003, .029], .029, .017, up, 20);
  b.cylinder(m.rubber, [0, .012, .029], .021, .009, up, 16);
  b.box(m.steel, [0, .018, .029], [.025, .004, .004]);
  for (const side of sides) {
    const x = side * .102;
    b.cylinder(m.gold, [x, -.05, 0], .034, .136, up, 20);
    b.cylinder(m.steel, [x, .022, 0], .023, .011, up, 6);
    b.cylinder(m.gold, [x, .03, 0], .012, .009, up, 14);
    b.cylinder(m.steel, [side * .057, .001, .019], .009, .009, up, 6);
    b.cylinder(m.rubber, [side * .057, .006, .019], .005, .002, up, 6);
    stem(b, m.dark, [x, -.012, 0], [side * .232, .009, .056], .022, .014, 12);
    const { base, axis } = handleGrip(side);
    const grip: Vec2[] = [[.027, 0], [.027, .036], [.021, .04]];
    for (let i = 0; i < 9; i++) grip.push([.022, .046 + .012 * i], [.02, .052 + .012 * i]);
    grip.push([.022, .154], [.019, .157]);
    b.turned(m.rubber, base, axis, grip, high ? 18 : 12);
    b.turned(m.red, base, axis, [[.028, .031], [.028, .041], [.022, .042]], 16);
    b.turned(m.gold, base, axis, [[.021, .154], [.022, .162], [.016, .17], [0, .17]], 16);
    b.box(m.dark, [side * .213, .018, .071], [.052, .063, .041], .009);
    b.box(side > 0 ? m.red : m.green, [side * .214, .035, .094], [.031, .018, .01], .004);
    b.box(m.steel, [side * .21, .009, .092], [.025, .008, .006]);
    b.add(m.rubber, strand([[side * .2, .026, .057], [side * .14, .019, .077],
      [side * .071, .009, .082], [side * .034, -.035, .07], [side * .033, -.083, .033]], .004));
    b.box(m.dark, [side * .192, .009, .021], [.057, .031, .047], .008);
    b.cylinder(m.steel, [side * .216, .009, .016], .014, .038, up, 12);
  }
  b.cylinder(m.dark, [.175, .047, .017], .023, .054, up, 16);
  b.cylinder(m.amber, [.175, .051, .017], .0235, .019, up, 16);
  b.cylinder(m.dark, [.175, .071, .017], .026, .013, up, 16);
  b.finish(bars, 'Semimanubri');
  for (const side of sides) {
    const lever = new THREE.Group(), end: Vec3 = [side * .147, -.005, -.015];
    lever.position.set(side * .216, .009, .016);
    bars.add(lever);
    levers.push(lever);
    b.add(m.steel, strand([[0, 0, 0], [side * .042, 0, -.041], [side * .113, -.004, -.03], end], .006, 12));
    b.add(m.steel, new THREE.SphereGeometry(.01, 10, 6), end);
    b.finish(lever, 'Leva');
  }
  const gauge = display(root, m);
  return ({ speed, braking, riding }: ScooterState) => {
    gauge(speed, riding);
    levers[0].rotation.y = braking ? .25 : 0;
    levers[1].rotation.y = -levers[0].rotation.y;
  };
}
