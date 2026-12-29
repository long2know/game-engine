import * as THREE from 'three';
import { randomStream } from '../football/stadium-art';
import type { Frame } from './match';

export function spray(scene: THREE.Scene, low: boolean, reduced: boolean) {
  if (reduced) return () => {};
  const count = low ? 16 : 38;
  const points = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(3 * count), 3);
  points.setAttribute('position', positions);
  const glints = new THREE.Points(points, new THREE.PointsMaterial({
    color: 0xd9f3ff, opacity: .72, transparent: true, depthWrite: false, size: .017,
    blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  glints.visible = glints.frustumCulled = false;
  scene.add(glints);
  const velocity = Array.from({ length: count }, () => new THREE.Vector3());
  let hit = -1;
  return (s: Frame, heads: THREE.Vector3[]) => {
    const t = (s.tick - s.impactTick) / s.hz;
    glints.visible = t >= 0 && t < .37 && !s.body && s.impactTick >= 0 &&
      (s.impact === 'counter' || (s.impact === 'hit' && s.power > .42));
    if (!glints.visible) { hit = -1; return; }
    if (hit !== s.impactTick) {
      hit = s.impactTick;
      const target = s.players[1 - s.attacker], random = randomStream(404 + hit);
      const facing = target.yaw, dx = -Math.cos(facing), dz = -Math.sin(facing);
      glints.position.copy(heads[1 - s.attacker]);
      for (const v of velocity) {
        const side = (random() - .5) * 2.5, speed = s.power * (.85 + random() * 2.25);
        v.set(dx * speed - dz * side, .16 + random() * 1.98, dz * speed + dx * side);
      }
    }
    for (const [i, v] of velocity.entries()) positions.setXYZ(i, v.x * t, v.y * t - 4.9 * t * t, v.z * t);
    positions.needsUpdate = true;
    glints.material.opacity = .73 * (1 - t / .37) * s.power;
  };
}
