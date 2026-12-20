import * as THREE from 'three';
import { brush, type Studio } from '../../art';
import { oval, seed } from '../../museums-paint';
import { contactShade } from '../furnishings-mesh';
import { height, wetness } from './plan';
import type { HorseFrame } from './riding';

function print() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const g = brush(canvas), rand = seed(748);
  oval(g, 48, 46, 34, 39, '#391e0f4b');
  g.lineWidth = 12;
  for (const [y, ink] of [[49, '#deba8277'], [46, '#241207e5']] as const) {
    g.beginPath();
    g.ellipse(48, y, 29, 34, 0, Math.PI * .76, Math.PI * 2.24);
    g.strokeStyle = ink;
    g.stroke();
  }
  for (let i = 0; i < 71; i++) oval(g, 48 + (rand() - .5) * 93, 48 + (rand() - .5) * 88,
    1.8 * rand(), 3 * rand(), '#28150888');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, opacity: .87, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
}

export function hoofprints(s: Studio) {
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const tracks = new THREE.InstancedMesh(plane, print(), s.high ? 192 : 96);
  const shade = new THREE.InstancedMesh(plane, contactShade(), 5);
  const clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: .41 }), s.high ? 144 : 72);
  clods.material.userData.noShadow = true;
  for (const mesh of [tracks, shade, clods]) {
    mesh.name = 'Campagna / impronte';
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.raycast = () => {};
    s.root.add(mesh);
  }
  const drops = Array.from({ length: clods.instanceMatrix.count }, () => ({
    born: -1, at: new THREE.Vector3(), velocity: new THREE.Vector3(), radius: 0,
  }));
  const ripples = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0));
  const position = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const size = new THREE.Vector3(), angles = new THREE.Euler(), tint = new THREE.Color();
  const landing = [false, false, false, false];
  let cursor = 0, particle = 0, beats = 0, last = -1;
  function clear() {
    tracks.count = clods.count = cursor = particle = beats = 0;
    landing.fill(false);
    for (const circle of ripples) circle.w = 0;
    for (const drop of drops) drop.born = -1;
    last = -1;
  }
  function ground(x: number, z: number, yaw: number, w: number, length: number) {
    const d = .14, a = d * Math.cos(yaw), b = d * Math.sin(yaw);
    const pitch = Math.atan2(height(x + b, z - a) - height(x - b, z + a), d * 2);
    const roll = Math.atan2(height(x + a, z + b) - height(x - a, z - b), d * 2);
    q.setFromEuler(angles.set(pitch, -yaw, roll, 'YXZ'));
    return m.compose(position.set(x, height(x, z) + .007, z), q, size.set(w, 1, length));
  }
  function impact(x: number, y: number, z: number, time: number, horse: HorseFrame, reduced: boolean) {
    const speed = Math.abs(horse.speed), wet = wetness(x, z);
    const skid = wet * (Math.abs(horse.slip) * .21 + (horse.braking ? .048 * speed : 0));
    const yaw = horse.yaw + Math.atan2(horse.slip, Math.max(speed, .1));
    tracks.setMatrixAt(cursor, ground(x, z, yaw, .203 + .058 * wet, .228 + skid));
    cursor = (cursor + 1) % tracks.instanceMatrix.count;
    tracks.count = Math.min(tracks.count + 1, tracks.instanceMatrix.count);
    tracks.instanceMatrix.needsUpdate = true;
    beats++;
    if (reduced || wet < .12) return;
    const rand = seed(Math.imul(beats, 2909)), spray = wet * Math.min(1, speed / 7 + .17);
    ripples[beats % ripples.length].set(x, z, time, spray);
    for (let i = 0; i < spray * (s.high ? 18 : 10); i++) {
      const drop = drops[particle], radius = .008 + rand() ** 2 * .042;
      particle = (particle + 1) % drops.length;
      const side = (rand() - .5) * 5 - .58 * horse.slip;
      const back = Math.sign(horse.speed) * (.51 + rand() * 2.9);
      drop.at.set(x, y + .026, z);
      drop.born = time;
      drop.radius = radius;
      drop.velocity.set(side * Math.cos(yaw) - back * Math.sin(yaw), 1.15 + rand() * 3.1,
        side * Math.sin(yaw) + back * Math.cos(yaw)).multiplyScalar(.36 + .83 * spray);
    }
  }
  function update(root: THREE.Group, hooves: readonly THREE.Vector3[], horse: HorseFrame, time: number, reduced: boolean) {
    shade.setMatrixAt(0, ground(horse.x, horse.z, horse.yaw, 1.74, 3.06));
    shade.count = 1;
    for (const [i, foot] of hooves.entries()) {
      const { x, y, z } = position.copy(foot).applyMatrix4(root.matrix);
      const floor = height(x, z), near = 1 - THREE.MathUtils.smoothstep(y - floor, .02, .33);
      if (near > .05) shade.setMatrixAt(shade.count++, ground(x, z, horse.yaw, .31 * near, .42 * near));
      if (!landing[i] && y < floor + .036 && (Math.abs(horse.speed) > .36 || Math.abs(horse.turn) > .36)
        && last >= 0 && time > last)
        impact(x, floor, z, time, horse, reduced);
      landing[i] = y < floor + (landing[i] ? .062 : .036);
    }
    shade.instanceMatrix.needsUpdate = true;
    clods.count = 0;
    if (!reduced) for (const drop of drops) {
      const age = time - drop.born;
      if (drop.born < 0 || age > 1) continue;
      position.copy(drop.at).addScaledVector(drop.velocity, age);
      position.y -= 4.9 * age * age;
      if (position.y < height(position.x, position.z)) { drop.born = -1; continue; }
      const r = drop.radius * (1 - .51 * age);
      q.setFromEuler(angles.set(12 * age, r * 340, age * 19));
      clods.setMatrixAt(clods.count, m.compose(position, q, size.set(r, 1.61 * r, .8 * r)));
      clods.setColorAt(clods.count++, tint.setHex(r < .017 ? 0xa17b53 : 0x472615));
    }
    clods.instanceMatrix.needsUpdate = true;
    if (clods.instanceColor) clods.instanceColor.needsUpdate = true;
    last = time;
  }
  return { update, clear, ripples, get beats() { return beats; }, get spray() { return clods.count; } };
}
