import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { enamelSign } from './heritage-architecture';
import { bridgeDoor, bridgeLintel, crossing, frame } from './heritage-gardens';
import { surface, VistaMesh } from './heritage-vista-mesh';

const iron = 0x284440, enamel = 0x42645c, gold = 0xe0b368, amber = 0xffc36f;
const b = crossing, place = frame(b.x, b.z, b.angle);
const h = bridgeDoor.height, width = bridgeDoor.width, sill = bridgeDoor.at[1];
const axle = 2 * h + .34, radius = .345, hook = b.rail - radius, counter = b.rail + radius;
const eye = h - .29;

export function bridgeLantern(mesh: VistaMesh, u: number, y: number, v: number) {
  const at = place(u, y, v);
  mesh.lathe(at, [[.124, 0], [.129, .04], [.084, .07], [.069, .12], [.125, .15]], iron, surface.plain, 8);
  mesh.lathe(at, [[.117, .143], [.137, .423], [.14, .433]], amber, surface.lamp, 8);
  mesh.lathe(at, [[.165, .418], [.163, .451], [.126, .466], [.051, .556], [0, .572]], enamel, surface.plain, 8);
  mesh.lathe(at, [[.048, .538], [.052, .577], [0, .645]], gold, surface.gilt, 8);
  for (let i = 0; i < 8; i++) {
    const t = i * Math.PI / 4;
    const rim = (r: number, dy: number): Vec3 => [at[0] + r * Math.cos(t), y + dy, at[2] + r * Math.sin(t)];
    mesh.stem(rim(.117, .14), rim(.141, .43), .009, .012, iron, 4);
  }
}

// Only the fixed masonry, guides and lintel belong in the projected garden shade.
export function bridgePortal(mesh: VistaMesh) {
  const at = (x: number, y: number, v: number) => place(b.gate + x, sill + y, v);
  const box = (x: number, y: number, v: number, size: Vec3, tint: number, style = surface.plain) =>
    mesh.box(at(x, y, v), size, tint, style, -b.angle);
  box(0, .003, 0, [.132, .01, width], iron);
  for (const side of [-1, 1]) {
    const v = side * b.rail;
    box(0, 1.08, v, [.496, 3, .382], 0xb79c78, surface.courses);
    box(0, .156, v, [.573, .455, .451], 0xaf9573, surface.stone);
    for (const y of [.412, h - .35, h + .057]) {
      box(0, y, v, [.579, .096, .486], 0xd3be9c, surface.stone);
    }
    box(-.325, 1.234, v, [.28, .072, .245], iron);
    bridgeLantern(mesh, b.gate - .394, sill + 1.27, v);
    for (const face of [-1, 1]) {
      const x = face * .163;
      box(face * .25, 1.43, v, [.043, 1.88, .181], 0x947959, surface.stone);
      box(face * .267, 1.43, v, [.026, 1.79, .125], 0xcdb58b, surface.stone);
      box(x, (axle + h) / 2, v, [.082, axle - h + .61, .107], iron);
      box(x, axle, v, [.101, .248, .196], enamel);
      box(face * .09, axle / 2, side * (width / 2 + .022), [.044, axle, .092], enamel);
      mesh.stem(at(x, axle - .79, v), at(x, axle + .26, side * .53), .036, .027, iron);
    }
  }
  for (const face of [-1, 1]) {
    const x = face * .16;
    box(x, bridgeLintel.y, 0, [.08, bridgeLintel.height, 2.5], iron);
    box(x, axle + .311, 0, [.155, .127, 2.7], iron);
    box(x, axle + .394, 0, [.187, .041, 2.78], gold, surface.gilt);
    box(face * .061, .009, 0, [.022, .012, width], gold, surface.gilt);
    const fan = (i: number) => at(x, h + .055 + .48 * (1 - (i / 6) ** 2), i / 6);
    for (let i = -6; i <= 6; i++) {
      if (i > -6) mesh.stem(fan(i - 1), fan(i), .028, .028, enamel);
      if (i % 2) mesh.stem(at(x, h, 0), fan(i), .017, .012, gold, 6, surface.gilt);
    }
  }
}

function grille(mesh: VistaMesh) {
  const pitch = (width - .102) / 12;
  const rim = (i: number): Vec3 => [0, h - .052 - .392 * (i / 6) ** 2, i * pitch];
  for (let i = -6; i <= 6; i++) {
    const high = rim(i)[1], v = pitch * i, edge = Math.abs(i) === 6;
    mesh.box([0, high / 2, v], [.053, high, edge ? .082 : .031], iron);
    if (i > -6) {
      mesh.stem(rim(i - 1), rim(i), .042, .042, enamel, 8);
      const peak: Vec3 = [0, 2.303, v - pitch / 2];
      for (const z of [v - pitch, v]) mesh.stem([0, 2.095, z], peak, .011, .016, gold, 5, surface.gilt);
    }
    for (const y of [.36, 2.081, high - .097]) {
      mesh.box([0, y, v], [.071, .063, .058], gold, surface.gilt);
    }
    if (i % 2) {
      for (const dy of [-1, 1]) for (const dz of [-1, 1]) {
        mesh.stem([0, .77 + dy * .361, v], [0, .77, v + dz * pitch], .015, .015, enamel, 5);
      }
      mesh.stem([0, .689, v], [0, .77, v], .013, .051, gold, 4, surface.gilt);
      mesh.stem([0, .77, v], [0, .851, v], .051, .013, gold, 4, surface.gilt);
    }
  }
  for (const y of [.073, .302, 1.646, 2.029]) mesh.box([0, y, 0], [.066, .074, width - .022], enamel);
  for (const side of [-1, 1]) {
    mesh.stem([0, h - .5, side * hook], [0, eye, side * hook], .052, .029, gold, 8, surface.gilt);
    for (const dy of [-1, 1]) {
      mesh.stem([0, 1.646 + .15 * dy, side * .23], [0, 1.646 + .375 * dy, side * .804],
        .026, .012, gold, 6, surface.gilt);
    }
  }

  // A two-sided compass rose, centred at the operator's eye.
  mesh.stem([-.042, 1.646, 0], [.042, 1.646, 0], .295, .295, 0x183a3d, 32);
  mesh.add(new THREE.TorusGeometry(.299, .025, 6, 32).rotateY(Math.PI / 2).translate(0, 1.646, 0), gold, surface.gilt);
  for (const face of [-1, 1]) {
    const star = (i: number): Vec3 => {
      const a = face * i * Math.PI / 8, r = i % 2 ? .103 : i % 4 ? .194 : .273;
      return [face * .044, 1.646 + r * Math.cos(a), r * Math.sin(a)];
    };
    for (let i = 0; i < 16; i++)
      mesh.face([[face * .078, 1.646, 0], star(i), star(i + 1)], i % 2 ? gold : 0xffdd98, surface.gilt);
  }
  mesh.stem([-.081, 1.646, 0], [.081, 1.646, 0], .059, .059, amber, 8, surface.lamp);
}

export function addBridgeGate(parent: THREE.Group, material: THREE.ShaderMaterial): (fraction: number) => void {
  const portal = new THREE.Group();
  portal.name = 'Heritage / Starfall hoist';
  portal.position.set(...bridgeDoor.at);
  portal.rotation.y = -b.angle;
  parent.add(portal);
  const sign = enamelSign('Starfall Vale', 1.97, .234);
  sign.position.set(-bridgeLintel.depth / 2 - .003, bridgeLintel.y, 0);
  sign.rotation.y = -Math.PI / 2;
  portal.add(sign);

  const mesh = new VistaMesh();
  const part = (name: string) => {
    const group = new THREE.Group();
    mesh.finish(group, name, material);
    portal.add(group);
    return group;
  };
  grille(mesh);
  const leaf = part('lifting grille');
  mesh.add(new THREE.TorusGeometry(radius, .031, 7, 24).rotateY(Math.PI / 2), gold, surface.gilt);
  for (let i = 0; i < 8; i++) {
    const t = i * Math.PI / 4;
    mesh.stem([0, 0, 0], [0, radius * Math.cos(t), radius * Math.sin(t)], .027, .018, enamel);
  }
  mesh.stem([-.235, 0, 0], [.235, 0, 0], .079, .079, gold, 10, surface.gilt);
  const right = part('hoist sheave'), left = right.clone();
  portal.add(left);
  right.position.set(0, axle, b.rail);
  left.position.set(0, axle, -b.rail);

  const ropes = (v: number) => {
    for (const z of [-v, v]) mesh.stem([0, 0, z], [0, -1, z], .018, .018, 0x8a683d);
    const cables = part('hoist cables');
    cables.position.y = axle;
    return cables;
  };
  const inside = ropes(hook), outside = ropes(counter);
  for (const v of [-counter, counter]) {
    mesh.lathe([0, 0, v], [[0, -.54], [.084, -.51], [.084, -.09], [.032, 0], [0, 0]], iron, surface.plain, 8);
    for (const y of [-.47, -.12]) mesh.stem([0, y, v], [0, y + .033, v], .093, .093, gold, 8, surface.gilt);
  }
  const weights = part('hoist counterweights');
  const update = (fraction: number) => {
    const lift = h * fraction;
    leaf.position.y = lift;
    right.rotation.x = lift / radius;
    left.rotation.x = -right.rotation.x;
    inside.scale.y = axle - eye - lift;
    outside.scale.y = .23 + lift;
    weights.position.y = axle - outside.scale.y;
  };
  update(0);
  return update;
}
