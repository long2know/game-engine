import * as THREE from 'three';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import { crashClouds } from './crash-effects-clouds';
import { detach, type VehicleDamage } from './damage';

export interface EffectsVehicle {
  x: number; y: number; z: number; yaw: number;
  width: number; length: number; height: number;
  speed: number; slip: number;
  paint?: number;
  damage?: VehicleDamage;
  bike?: boolean;
}

// A kinked, torn end with a bright bead over a dark backing.
function moulding() {
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 4);
  const p = g.attributes.position, colours = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const tear = x > .49 ? .085 * Math.sin(17 * y + z) : 0;
    p.setXYZ(i, x + tear, y, z + .1 - 1.1 * x * x + .34 * x * y);
    const stripe = y === 0 || tear ? 1 : y > 0 ? .27 : .072;
    colours.push(stripe, stripe, stripe);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.computeVertexNormals();
  return g;
}

// A round mirror and its snapped stalk, in one turning.
function mirror() {
  const g = new THREE.LatheGeometry([
    [0, -.5], [.072, -.5], [.072, .09], [.31, .14], [.48, .24],
    [.5, .43], [.45, .49], [.40, .49], [.395, .45], [0, .45],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const colours = [], p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i) - .45) < .001) colours.push(.66, .87, 1);
    else if (p.getY(i) < .12) colours.push(.46, .48, .49);
    else colours.push(.036, .041, .047);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return g.rotateZ(-Math.PI / 2);
}

const chips = [0xc6e2ea, 0x35414a, 0x84a7b2, 0xe7f1f2, 0x22262a, 0xb5c9d2];
const { smoothstep } = THREE.MathUtils;
type Fragment = 'mirror' | 'strip' | 'bonnet' | 'panel' | 'shard' | 'spark';

export function crashEffects(s: Studio, ground: (x: number, z: number) => number) {
  const batches: THREE.InstancedMesh[] = [];
  function batch(label: string, geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = `Roma / ${label}`;
    mesh.userData.cameraIgnore = material.userData.noShadow = true;
    mesh.frustumCulled = mesh.visible = false;
    mesh.raycast = () => {};
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(THREE.DynamicDrawUsage);
    batches.push(mesh);
    s.root.add(mesh);
    return mesh;
  }
  const alloy = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .36, roughness: .31 });
  const trim = batch('modanature', moulding(), alloy, s.high ? 24 : 12);
  const mirrors = batch('specchietti', mirror(), alloy, 8);
  const shards = batch('schegge', new THREE.TetrahedronGeometry(.86),
    new THREE.MeshStandardMaterial({ metalness: .27, roughness: .16 }), s.high ? 112 : 48);
  const sparks = batch('scintille', new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), s.high ? 112 : 48);
  const clouds = crashClouds(s, ground);
  const matrix = new THREE.Matrix4(), angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const scale = new THREE.Vector3(), tint = new THREE.Color();

  function scatter(v: EffectsVehicle, d: VehicleDamage, age: number) {
    const force = Math.min(1, d.impact / 26);
    const random = seed(Math.imul(d.id + 2, 0x9e3779b1) ^ Math.imul(d.hitTick, 65537));
    const across = d.side === 'left' ? -1 : d.side === 'right' ? 1 : 0;
    const along = d.side === 'front' ? -1 : d.side === 'rear' ? 1 : 0;
    const sn = Math.sin(d.hitYaw), c = Math.cos(d.hitYaw);
    // World normal and tangent of the struck panel, not the vehicle's later pose.
    const nx = c * across - sn * along, nz = sn * across + c * along;
    const span = across ? v.length : v.width, depth = across ? v.width : v.length;
    function eject(kind: Fragment, i = 0) {
      const spark = kind === 'spark', part = !spark && kind !== 'shard';
      const stalk = kind === 'mirror', lid = kind === 'bonnet';
      const mesh = spark ? sparks : stalk ? mirrors : part ? trim : shards;
      const side = random() < .5 ? -1 : 1;
      const offset = stalk ? (across ? -.18 * across : .38 * side) :
        lid || kind === 'strip' ? .09 * side : side * (.09 + .33 * random());
      const edge = (stalk && !across ? .26 : lid ? .34 : across ? .44 : .48) * depth;
      const source = v.height * (stalk ? .79 : lid ? .5 : spark ? .17 + .23 * random() : part ? .29 : .36 + .27 * random());
      const speed = (spark ? 5 + 11 * force : (part ? .72 : 1) * (1.6 + 4.8 * force)) * (.56 + .56 * random());
      const lift = .66 + (1.46 + 3.25 * force) * random();
      const lateral = Math.sign(offset) * speed, outward = (random() - .63) * speed;
      const vx = nx * outward - nz * lateral, vz = nz * outward + nx * lateral;
      const x = d.hitX + nx * edge - nz * span * offset, z = d.hitZ + nz * edge + nx * span * offset;
      if (spark) {
        const life = .14 + .34 * random();
        if (age >= life || mesh.count >= mesh.instanceMatrix.count) return;
        const u = x + vx * age, w = z + vz * age, y = d.hitY + source + age * (lift - 11 * age);
        if (y <= ground(u, w)) return;
        const hot = 1 - age / life;
        matrix.makeRotationFromEuler(angles.set(-Math.atan2(lift - 22 * age, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0));
        matrix.scale(scale.set(.016, .016, .014 * speed).multiplyScalar(.35 + .65 * hot)).setPosition(u, y, w);
        tint.setRGB(3 * hot, 1.27 * hot ** 2, .23 * hot ** 3);
      } else {
        // Solve the first flight and two successively shorter hops in closed form.
        // A pause, skipped frame or rewind visits exactly the same point on the arc.
        const down = Math.sqrt(lift * lift + 19.62 * source), flight = (lift + down) / 9.81;
        const hop = down * (part ? .055 : .078), skip = .34 * hop;
        const a = Math.min(flight, age), b = Math.min(hop, age - a), e = Math.min(skip, age - a - b);
        const travel = a + .53 * b + .21 * e;
        const u = x + vx * travel, w = z + vz * travel;
        const spin = Math.PI * a / flight * (part ? 2 : 4) + .47 * Math.sin(Math.PI * b / hop) + .15 * Math.sin(Math.PI * e / skip);
        angles.set(side * spin, Math.atan2(-nx, -nz) + side * travel * (part ? 4 : 9), .87 * Math.sin(.5 * spin));
        if (stalk) scale.set(.34, .147, .147);
        else if (lid) scale.set(.64 * v.width, .058, .18 * v.length);
        else if (kind === 'strip') scale.set(.49 * span, .12, .13);
        else if (part) scale.set(.31, v.bike ? .074 : .12, .22);
        else scale.set(.054 + .132 * random(), .012 + .016 * random(), .041 + .087 * random());
        if (mesh.count >= mesh.instanceMatrix.count) return;
        scale.multiplyScalar(1 - smoothstep(age, 4.5, 5.5));
        matrix.makeRotationFromEuler(angles).scale(scale);
        const m = matrix.elements, floor = ground(u, w);
        const contact = floor + .5 * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9]));
        // Sample the landing, not the pavement passing under the airborne piece.
        const landing = age < flight ? ground(x + vx * flight, z + vz * flight) : floor;
        const arc = 4.905 * (a * (flight - a) + b * (hop - b) + e * (skip - e));
        const y = THREE.MathUtils.lerp(d.hitY + source, landing + .5 * scale.y, a / flight) + arc;
        matrix.setPosition(u, Math.max(y, contact), w);
        const paint = lid || kind === 'panel' ? v.paint ?? 0x6d7378 : 0xf3f0e9;
        tint.setHex(part ? paint : along === 1 && i % 3 === 0 ? 0xc02c19 : chips[i % chips.length]);
      }
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count++, tint);
    }

    // Match the mount failures in car-damage. Bike fairings and bar mirrors
    // break off without a car-sized bumper or bonnet.
    const zone = d.wreckTick ? 1 : d[d.side];
    const snapped = (threshold: number) => d.previousPanel <= threshold && zone > threshold;
    if (v.bike ? snapped(.35) && along !== 1 : across && snapped(detach.mirror)) eject('mirror');
    if (!v.bike && snapped(across ? detach.belt : detach.bumper)) eject('strip');
    if (!v.bike && along === -1 && snapped(detach.bonnet)) eject('bonnet');
    if (d.impact >= 6) eject('panel');
    const count = (v.bike ? .62 : 1) * force * (s.high ? 26 : 12);
    for (let i = 0; i < count; i++) eject('shard', i);
    if (age < .48) for (let i = 0; i < (.22 + force) * (s.high ? 24 : 11); i++) eject('spark');
  }

  return (tick: number, reduced: boolean, vehicles: readonly EffectsVehicle[]) => {
    for (const mesh of batches) mesh.count = 0;
    if (!reduced) for (const v of vehicles) {
      const d = v.damage;
      if (!d || d.impact < 3) continue;
      const age = (tick - d.hitTick) / 60;
      if (age >= 0 && age < 5.5) scatter(v, d, age);
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
    clouds(tick, reduced, vehicles);
  };
}
