import * as THREE from 'three';
import type { Vec2 } from '../../../../scene';
import { half, turn } from '../../basilica-masonry';
import { sides } from '../../piazza-stone';
import { amber, Batch, type Car, iron, ivory, red, seal, silver, steel, windowFrame } from './coach-build';
import { type finishes, tile } from './coach-paint';

function chassis(c: Car) {
  const { body, bus, radius, high } = c;
  if (bus) {
    body.box(iron, [0, .218, 0], [1.467, .1, 10.89]);
    for (const z of c.axles) body.box(seal, [0, .331, z], [1.856, .298, .372]);
    return;
  }
  for (const d of sides) {
    const z = d * 6.26;
    body.box(seal, [0, radius + .112, z], [1.5, .272, 1.69]);
    body.box(iron, [0, c.floor - .36, d * 2.034], [2.112, .429, 3.484]);
    for (const s of sides) {
      body.box(iron, [s * .91, radius + .127, z], [.132, .17, 2.454]);
      body.plate(tile.vents, [s * 1.06, c.floor - .36, d * 2.034], [1.899, .315], s * half);
      for (const offset of sides) {
        const axle = z + offset * 1.02;
        body.box(iron, [s * .913, radius, axle], [.212, .19, .223]);
        body.rod(steel, [s * .964, radius + .249, z + offset * .2], [s * .964, radius, axle], .033);
        if (high) for (let i = 0; i < 5; i++)
          body.add(tile.white, new THREE.CylinderGeometry(.117, .117, .03, 10),
            [s * .907, radius + .2 + i * .044, z + offset * .671], steel);
      }
    }
  }
}

// One revolving mesh for the full axle, including the two distinct tyre / rail profiles.
function axle(c: Car) {
  const b = new Batch(), n = c.high ? 32 : 16, r = c.radius;
  b.rod(iron, [-1, 0, 0], [1, 0, 0], .078, 8);
  for (const s of sides) {
    const x = s * (c.bus ? 1.057 : .73);
    function lathe(colour: number, profile: Vec2[]) {
      b.add(tile.white, new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), n)
        .rotateZ(-s * half), [x, 0, 0], colour);
    }
    if (c.bus) {
      lathe(seal, [[.276, -.124], [.426, -.149], [r, -.104], [r, .104], [.45, .14], [.385, .155], [.28, .128]]);
      lathe(silver, [[.268, -.115], [.276, .143], [.312, .133], [.312, .146], [.248, .149], [.216, .073],
        [.117, .147], [0, .147]]);
      lathe(steel, [[.102, .14], [.097, .173], [.061, .181], [0, .181]]);
    } else {
      lathe(steel, [[0, -.085], [r, -.085], [r, .065], [r - .049, .065], [r - .071, .013], [.103, .048], [0, .09]]);
      lathe(silver, [[r - .015, .067], [r - .042, .067]]);
    }
    const count = c.high ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const a = turn * i / count, y = Math.cos(a), z = Math.sin(a);
      b.add(tile.white, new THREE.CircleGeometry(c.bus ? .039 : .06, 8).rotateY(s * half),
        [x + s * (c.bus ? .114 : .042), y * .207, z * .207], seal);
      if (c.bus && c.high) b.add(tile.white, new THREE.CylinderGeometry(.014, .014, .025, 6).rotateZ(half),
        [x + s * .141, y * .131, z * .131], iron);
    }
    b.box(c.bus ? amber : red, [x + s * (c.bus ? .156 : .07), r * .706, 0], [.014, .06, .02]);
  }
  return b.geometry();
}

function doorLeaf(c: Car) {
  const body = new Batch(), glass = new Batch(), w = c.leaf - .008, high = c.high;
  const low = c.bus ? .948 : c.express ? .449 : .72, top = 2.005;
  windowFrame(body, glass, 1, [.03, (top + low) / 2, 0], w, top - low, .057, high, c.door);
  body.box(c.door, [0, 2.036, 0], [.06, .062, w]);
  if (c.bus) {
    windowFrame(body, glass, 1, [.03, .533, 0], w, .718, .061, high);
    body.box(c.door, [0, .92, 0], [.06, .056, w]);
    body.box(c.door, [0, .09, 0], [.06, .168, w]);
  } else body.box(c.door, [0, low / 2, 0], [.06, low, w]);
  body.box(steel, [.03, .068, 0], [.009, .112, w - .046]);
  for (const s of sides) {
    body.box(seal, [0, 1.03, s * (c.leaf / 2 - .014)], [.068, 2.054, .028]);
    body.box(amber, [-.032, 1.045, s * (c.leaf / 2 - .018)], [.012, 1.831, .015]);
  }
  body.plate(tile.exit, [-.035, c.bus ? .099 : .235, 0], [.244, .109], Math.PI + half);
  if (high) {
    body.rod(ivory, [-.052, low - .036, -.24], [-.052, low - .036, .24], .015);
    for (const s of sides) body.rod(steel, [-.052, low - .036, s * .24], [0, low - .036, s * .24], .015);
    body.add(tile.white, new THREE.CylinderGeometry(.069, .069, .019, 14).rotateZ(half), [.039, low - .026, 0], seal);
    body.add(tile.button, new THREE.CircleGeometry(.054, 18).rotateY(half), [.05, low - .026, 0]);
    for (const s of sides) {
      const z = s * (w * .5 - .047);
      body.box(iron, [.031, low - .112, z], [.003, .067, .018]);
      for (const h of [.05, low - .113, 2.034])
        body.add(tile.white, new THREE.CircleGeometry(.006, 6).rotateY(half),
          [.036, h, z], h === low - .113 ? silver : iron);
    }
  }
  return { body: body.geometry(), glass: glass.geometry() };
}

export function mechanisms(root: THREE.Group, c: Car, m: ReturnType<typeof finishes>) {
  chassis(c);
  const positions: number[] = [], leaves: { side: number; z: number; d: number }[] = [];
  const { radius, w, floor, leaf } = c, panels = doorLeaf(c);
  for (const origin of c.bus ? [0] : [0, c.next]) {
    const facing = origin ? -1 : 1;
    for (const z of c.axles) positions.push(origin + facing * z);
    for (const side of c.bus ? [1] : sides) for (const centre of c.doors) for (const d of sides)
      leaves.push({ side, z: origin + facing * centre, d });
  }
  const wheels = new THREE.InstancedMesh(axle(c), m.paint, positions.length);
  const doors = new THREE.InstancedMesh(panels.body, m.paint, leaves.length);
  const glass = new THREE.InstancedMesh(panels.glass, m.glass, leaves.length);
  wheels.name = 'Ruote'; doors.name = 'Porte scorrevoli'; glass.name = 'Vetri delle porte';
  for (const mesh of [wheels, doors, glass]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
  }
  const matrix = new THREE.Matrix4();
  let previous = NaN, travel = NaN;
  function update(door: number, metres: number) {
    if (travel !== metres) {
      matrix.makeRotationX(-metres / radius);
      for (let i = 0; i < positions.length; i++)
        wheels.setMatrixAt(i, matrix.setPosition(0, radius, positions[i]));
      wheels.instanceMatrix.needsUpdate = true;
      travel = metres;
    }
    const t = THREE.MathUtils.clamp(door, 0, 1);
    if (t === previous) return;
    previous = t;
    // Plug out before sliding along the body. Only the platform side releases.
    const lift = .119 * Math.min(1, t * 10), slide = (leaf + .035) * Math.max(0, (t - .1) / .9);
    for (let i = 0; i < leaves.length; i++) {
      const { side, z, d } = leaves[i];
      matrix.makeRotationY(side < 0 ? Math.PI : 0).setPosition(
        side * (w - .039 + (side > 0 ? lift : 0)), floor, z + d * (.5 * leaf + (side > 0 ? slide : 0)));
      doors.setMatrixAt(i, matrix); glass.setMatrixAt(i, matrix);
    }
    doors.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);
  for (const mesh of [doors, glass]) {
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += leaf + .16;
  }
  return update;
}
