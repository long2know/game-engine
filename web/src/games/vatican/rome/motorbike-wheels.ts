import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec3 } from '../../../scene';
import { half, sheet, strand, turn } from '../basilica-masonry';
import { sides, stem } from '../piazza-stone';
import type { MotorbikeFinishes } from './motorbike';

const across: Vec3 = [1, 0, 0], origin: Vec3 = [0, 0, 0];

function radial(part: THREE.Group, geometry: THREE.BufferGeometry, m: THREE.Material, count: number) {
  const mesh = new THREE.InstancedMesh(geometry, m, count), matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, matrix.makeRotationX(turn * i / count));
  mesh.receiveShadow = true;
  part.add(mesh);
}

export function wheel(m: MotorbikeFinishes, radius: number, rear: boolean, high: boolean) {
  const part = new THREE.Group(), b = new DressingBatch(), n = high ? 56 : 32;
  part.name = rear ? 'Ruota posteriore' : 'Ruota anteriore';
  const width = rear ? .089 : .064;
  b.turned(m.rubber, origin, across, [
    [.199, -.75 * width], [.224, -.97 * width], [.249, -width], [.273, -.81 * width],
    [.286, -.45 * width], [radius, -.15 * width], [radius, .15 * width],
    [.286, .45 * width], [.273, .81 * width], [.249, width], [.224, .97 * width], [.199, .75 * width],
  ], n);
  b.turned(m.dark, origin, across, [[.2, -.86 * width], [.215, -.78 * width], [.215, .78 * width],
    [.2, .86 * width], [.19, .8 * width], [.183, 0], [.19, -.8 * width], [.2, -.86 * width]], n);
  b.cylinder(m.dark, origin, .048, width * 2.08, across, 20);

  // A single swept Y casting, repeated about the axle. Leave the light between the spokes open.
  const fork = new THREE.Shape([[-.011, .027], [.013, .027], [.036, .114], [.09, .17],
    [.066, .18], [.018, .133], [-.024, .195], [-.045, .188], [.002, .101]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  radial(part, new THREE.ExtrudeGeometry(fork, { depth: .032, bevelEnabled: high, bevelSize: .002,
    bevelThickness: .003, bevelSegments: 1 }).rotateY(half).translate(-.016, 0, 0), m.gold, 5);
  for (const side of sides) {
    const axis: Vec3 = [side, 0, 0];
    b.turned(m.red, origin, axis, [[.204, width * .86], [.197, width * .88]], n);
    b.add(m.white, new THREE.RingGeometry(.197, .204, 6, 1, .2, .43).rotateY(side * half),
      [side * width * .89, 0, 0]);
    const r = rear ? .103 : .143, depth = width + .005;
    b.turned(m.steel, origin, axis, [[r - .037, depth - .004], [r, depth - .004], [r, depth + .001],
      [r - .037, depth + .001], [r - .037, depth - .004]], n);
    for (let j = 0; j < 5; j++) {
      const a = j * turn / 5, y = Math.cos(a), z = Math.sin(a);
      stem(b, m.dark, [side * depth, .029 * y, .029 * z],
        [side * depth, (r - .026) * y, (r - .026) * z], .012, .009);
      b.cylinder(m.steel, [side * (depth + .01), .042 * y, .042 * z], .007, .007, axis, 6);
    }
    radial(part, new THREE.CircleGeometry(.0048, 7).rotateY(side * half)
      .translate(side * (depth + .002), r - .016, 0), m.rubber, high ? 28 : 18);
  }
  if (high) {
    radial(part, sheet(8, 1, (u, v) => {
      const x = 1.54 * (u - .5), a = Math.abs(x) * .16 + .016 * v, r = radius - .024 * x * x;
      return [x * width, r * Math.cos(a), r * Math.sin(a)];
    }), m.dark, 24);
  }
  b.finish(part, 'Cerchio e disco');
  return part;
}

export function suspension(b: DressingBatch, m: MotorbikeFinishes, radius: number, high: boolean) {
  const n = high ? 20 : 12;
  b.add(m.red, sheet(n / 2, n, (u, v) => {
    const a = (u - .5) * Math.PI, t = 1.1 - (2.08 - .33 * Math.sin(a) ** 2) * v;
    const r = radius - .038 + .064 * Math.cos(a);
    return [.077 * Math.sin(a), r * Math.cos(t), r * Math.sin(t)];
  }));
  for (const side of sides) {
    const x = .101 * side;
    b.cylinder(m.steel, [x, 0, 0], .033, .069, across, n);
    b.cylinder(m.dark, [side * .14, 0, 0], .018, .01, across, 6);
    const leg = (h: number): Vec3 => [x, h, h * .255];
    stem(b, m.dark, leg(0), leg(.138), .034, .036, n);
    stem(b, m.steel, leg(.138), leg(.273), .023, .023, n);
    stem(b, m.gold, leg(.257), leg(.573), .034, .032, n);
    for (const h of [.122, .251, .404]) stem(b, m.dark, leg(h), leg(h + .021), .037, .037, n);
    stem(b, m.red, leg(.117), [.072 * side, .264, .032], .024, .018);
    b.add(m.gold, new THREE.BoxGeometry(.042, .09, .05).rotateX(.53), [.081 * side, .066, .111]);
    b.add(m.dark, strand([[x, .074, .123], [x * 1.32, .157, .129], [x * 1.31, .337, .101],
      [x, .544, .144]], .005, 10));
  }
}
