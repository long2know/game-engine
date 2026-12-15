import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { sides, type Yard } from '../piazza-stone';

const { cos, sin, PI } = Math;
export const turn = 2 * PI;

// Cross-sections run from foot to crown. Weld the meridian unless the
// surface has two free edges (mantles, leaves, etc.).
export function skin(rows: number, n: number, sample: (row: number, u: number) => Vec3, open = false) {
  const xyz: number[] = [], uv: number[] = [], triangles: number[] = [];
  const stride = open ? n + 1 : n;
  for (let i = 0; i < rows; i++) for (let j = 0; j < stride; j++) {
    xyz.push(...sample(i, j / n));
    uv.push(j / n, i / (rows - 1));
    if (i === rows - 1 || j === n) continue;
    const a = i * stride + j, b = i * stride + (j + 1) % stride;
    triangles.push(a, b, b + stride, a, b + stride, a + stride);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

type Section = [number, number, number, number, number?];

export class Chisel {
  constructor(readonly w: Yard, private origin: Vec3 = [0, 0, 0], readonly scale = 1,
    private orientation = new THREE.Quaternion()) {}

  at(x: number, y: number, z = 0): Vec3 {
    const a = new THREE.Vector3(x, y, z).multiplyScalar(this.scale).applyQuaternion(this.orientation);
    return [this.origin[0] + a.x, this.origin[1] + a.y, this.origin[2] + a.z];
  }

  local(x: number, y: number, z: number, yaw = 0, scale = 1, pitch = 0, roll = 0) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
    return new Chisel(this.w, this.at(x, y, z), scale * this.scale, q.premultiply(this.orientation));
  }

  add(g: THREE.BufferGeometry, mat: THREE.Material = this.w.m.white) {
    this.w.b.add(mat, g.scale(this.scale, this.scale, this.scale), this.origin, this.orientation);
  }

  oval(x: number, y: number, z: number, w: number, h: number, d: number, n = 6,
    mat: THREE.Material = this.w.m.white) {
    this.add(new THREE.SphereGeometry(1, n, Math.max(3, n / 2)).scale(w, h, d).translate(x, y, z), mat);
  }

  // Carry an elliptical section along each bent limb, preserving the
  // previous section's transverse axis even at a vertical tangent.
  carve(path: Section[], n = 6, mat: THREE.Material = this.w.m.white) {
    const points = path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const side = new THREE.Vector3(1, 0, 0), front = new THREE.Vector3(), tangent = new THREE.Vector3();
    const swing = new THREE.Quaternion();
    this.add(skin(points.length, n, (i, u) => {
      if (!u) {
        const axis = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
        if (i) side.applyQuaternion(swing.setFromUnitVectors(tangent, axis));
        else if (Math.abs(side.dot(axis)) > .99) side.set(0, 0, 1);
        front.crossVectors(side, axis).normalize();
        side.crossVectors(axis, front);
        tangent.copy(axis);
      }
      const [, , , r, depth = r] = path[i];
      return points[i].clone().addScaledVector(side, r * sin(turn * u))
        .addScaledVector(front, depth * cos(turn * u)).toArray();
    }), mat);
  }
}

type Head = 'beard' | 'curls' | 'veil' | 'bald' | 'mask';

export function face(c: Chisel, kind: Head, detail: boolean) {
  const n = detail ? 13 : 7;
  const { pale, limestone } = c.w.m;
  if (kind === 'veil') {
    c.add(skin(7, 24, (i, u) => {
      const a = turn * u + i * .064, r = [.53, .45, .414, .423, .391, .305, .006][i];
      const fold = .057 * sin(9 * a + 2 * cos(a)) + .022 * cos(6 * a - i);
      return [(r + fold) * sin(a), i * .185 - .586 + .132 * sin(2 * a) * (1 - i / 6),
        (.04 + r + fold) * cos(a)];
    }));
    return;
  }
  c.carve([[0, -.354, .141, .076], [0, -.286, .094, .19, .238], [0, -.156, .046, .274, .293],
    [0, .009, .019, .306, .342], [0, .097, .007, .313, .312], [0, .175, .01, .33, .354],
    [0, .31, -.015, .286, .313], [0, .408, -.026, .19], [0, .441, -.026, .005]], n);
  c.carve([[0, -.087, .337, .084, .054], [0, -.054, .395, .063, .076], [0, .171, .318, .045]], 6);
  for (const s of sides) {
    c.carve([[s * .014, .126, .352, .028], [s * .135, .166, .339, .048],
      [s * .249, .123, .25, .012]], 5);
    if (detail || kind === 'mask') {
      c.oval(s * .128, .079, .302, .078, .04, .049, 6, limestone);
      c.oval(s * .129, .074, .323, .046, .03, .036);
      c.oval(s * .299, -.028, -.023, .063, .13, .067);
    }
  }
  if (kind !== 'bald') {
    const locks = detail ? 12 : 7;
    for (let i = 0; i < locks; i++) {
      const a = turn * i / locks, t = .082 * sin(3.71 * i);
      const curl = c.local(0, 0, 0, a);
      curl.carve([[.04, .39, .135, .112], [-.078, .398 + .5 * t, .282, .143],
        [.039 + t, .266 + t, .353, .102], [.104, .083 + .184 * cos(a), .362, .081],
        [.024 + t, -.054 + .295 * cos(a), .316, .061],
        [.109, -.087 + .321 * cos(a), .389, .009]], detail ? 6 : 4);
    }
  }
  c.oval(0, -.159, .335, .112, kind === 'mask' ? .079 : .021, .035, 6, kind === 'mask' ? c.w.m.recess : pale);
  if (kind === 'curls') return;
  for (const s of sides)
    c.carve([[0, -.105, .375, .038], [s * .114, -.135, .364, .055],
      [s * .181, -.21, .308, .032], [s * .2, -.223, .341, .004]], 5);
  for (let i = -3; i <= 3; i++) {
    const a = i * .414, h = .32 + .29 * cos(a) - .079 * sin(3.2 * a), flip = i % 2 ? -1 : 1;
    const curl = c.local(0, 0, 0, a);
    curl.carve([[-.02, -.178 + .07 * Math.abs(a), .251, .068], [.01, -.273, .326, .119],
      [.08 * flip, -.262 - .189 * h, .356, .097], [.073 * flip, -.8 * h, .324, .089],
      [-.009, -h, .308, .066], [.039 * flip, -h - .046, .363, .009]], detail ? 6 : 4);
  }
}

type Limb = [Vec3, Vec3];
interface Pose {
  shoulders: Vec3;
  tilt: number;
  head: Head;
  gaze: Vec3;
  arms: [Limb, Limb];
  legs?: [Limb, Limb];
  openHand?: number;
}

function between(a: Vec3, b: Vec3, t: number, r: number, d = r): Section {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t, r, d];
}

function spread(c: Chisel) {
  c.oval(0, .046, 0, .149, .174, .071, 8);
  for (let i = 0; i < 5; i++) {
    const d = i - 1.5, y = [.323, .38, .402, .374, .232][i];
    c.carve([[.051 * d, i === 4 ? .041 : .13, 0, .042], [.078 * d, y * .74, .012, .034],
      [.103 * d, y, .069, .024], [.107 * d, y + .026, .095, .004]], 5);
  }
}

export function figure(c: Chisel, pose: Pose) {
  const [x, top, z] = pose.shoulders;
  const detail = c.scale > .55;
  const trunk = [
    [-.27, .38, .317], [0, .504, .361], [.28, .421, .334], [.46, .462, .352], [.55, .506, .341],
    [.68, .543, .373], [.745, .59, .386], [.84, .645, .445], [.96, .706, .391],
    [1.061, .538, .286], [1.16, .216, .219], [1.36, .191, .209],
  ];
  c.add(skin(trunk.length, detail ? 16 : 9, (i, u) => {
    const [v, width, depth] = trunk[i], a = turn * u;
    const groove = .061 * Math.cos(6 * a) * Math.max(0, cos(a)) ** 5;
    return [v * x + width * sin(a), v * top + pose.tilt * sin(a) * v,
      v * z + depth * cos(a) - (i > 1 && i < 9 ? groove : 0)];
  }));
  face(c.local(x * 1.13, top + .575, z * 1.14, pose.gaze[0], 1, pose.gaze[1], pose.gaze[2]), pose.head, detail);
  for (const [i, s] of sides.entries()) {
    const shoulder: Vec3 = [x + s * .599, top + pose.tilt * s - .071, z];
    const [elbow, hand] = pose.arms[i];
    c.carve([between(shoulder, elbow, -.183, .132), [...shoulder, .251],
      between(shoulder, elbow, .241, .266), between(shoulder, elbow, .582, .223, .239),
      between(shoulder, elbow, .879, .151), [...elbow, .166], between(elbow, hand, .246, .174),
      between(elbow, hand, .579, .139), between(elbow, hand, .928, .091), [...hand, .09]], detail ? 9 : 6);
    if (s === pose.openHand) spread(c.local(...hand, -.465, 1, .066, .548));
    else {
      c.oval(...hand, .142, .161, .14, detail ? 8 : 6);
      if (detail) for (let j = -1; j <= 2; j++)
        c.oval(hand[0] + j * .061, hand[1] - .049, hand[2] + .073, .052, .132, .066);
    }
    if (!pose.legs) continue;
    const [knee, foot] = pose.legs[i], hip: Vec3 = [.289 * s, -.093, 0];
    c.carve([[...hip, .326], between(hip, knee, .204, .343), between(hip, knee, .562, .282),
      between(hip, knee, .86, .216), [...knee, .217], between(knee, foot, .173, .201),
      between(knee, foot, .343, .218, .237), between(knee, foot, .614, .177),
      between(knee, foot, .889, .12), [...foot, .131]], detail ? 10 : 6);
    const ankle = c.local(...foot, s * .299, 1, knee[1] > 0 ? .334 : 0);
    ankle.oval(0, -.051, .111, .176, .177, .359, 8);
    for (let j = -2; j <= 2; j++) ankle.oval(j * .057, -.114, .432 - s * j * .018, .036, .058, .084, 5);
  }

  // The gathered marble cloth rises over the raised knee and twists
  // across the hip. A separate sash can fly free of this band.
  const up = pose.legs && pose.legs[0][0][1] > 0 ? 1 : 0;
  c.add(skin(7, detail ? 28 : 14, (i, u) => {
    const a = u * turn + i * .082, t = i / 6;
    const fold = .038 * sin(9 * a + 4 * t) + .068 * sin(14 * t + 2 * sin(a));
    const lift = up * Math.max(cos(a), 0) * (1 - t);
    return [(.779 - .298 * t + fold) * sin(a) + x * .227 * t,
      -.642 + 1.047 * t + .162 * sin(a + t) + lift * .609,
      (.598 - .182 * t + fold) * cos(a) + lift * .34 + z * .215 * t];
  }), c.w.m.pale);
}
