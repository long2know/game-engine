import * as THREE from 'three';
import type { Point } from '../football/stadium-geometry';
import type { Frame } from './match';

export const rimRadius = .237;
const profile = [
  [.133, -.47], [.121, -.39], [.128, -.31], [.153, -.23], [.181, -.15], [.21, -.075], [.235, 0],
].map(([r, y]) => new THREE.Vector2(r, y));

export function basketNet([x, y, z]: Point, reduced: boolean) {
  const geometry = new THREE.LatheGeometry(profile, 24);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  position.setUsage(THREE.DynamicDrawUsage);
  const rest = position.clone(), direction = Math.sign(x - 14);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -.25, 0), .52);
  let moving = false;

  // Use the displayed ball and the recorded basket clock, not accumulated
  // impulses: seeking through the rim or cutting to a restart has no history.
  function update(ball: THREE.Vector3, frame: Pick<Frame, 'ball' | 'event'>, seconds: number) {
    if (reduced) return 0;
    const { smoothstep } = THREE.MathUtils;
    const distance = Math.hypot(ball.x - x, ball.z - z), drop = y - ball.y;
    const made = frame.ball === 'net' && distance < .15;
    const hit = frame.ball === 'shot' || frame.ball === 'loose'
      ? 1 - smoothstep(Math.hypot(distance - rimRadius, drop), .03, .14) : 0;
    const dunk = made && frame.event === 'Dunk' ? 1 - smoothstep(seconds, 0, .19) : 0;
    const pull = made ? smoothstep(drop, -.08, .44) * (1 - smoothstep(drop, .46, .8)) : 0;
    const t = Math.max(0, seconds - .14);
    const recoil = made && t < .55 ? Math.sin(27 * t) * Math.exp(-7.5 * t) : 0;
    if (!pull && !recoil) {
      if (moving) {
        position.array.set(rest.array);
        position.needsUpdate = true;
        moving = false;
      }
    } else {
      // Each horizontal ring expands as the ball reaches it. The twelve
      // attachments stay pinned while the loose hem carries the most sway.
      for (let row = 0; row < profile.length - 1; row++) {
        const depth = -profile[row].y, weight = depth / .47;
        const stretch = weight * (.113 * pull - .064 * recoil);
        const bulge = 1 - smoothstep(Math.abs(drop - depth - stretch), .028, .21);
        const scale = 1 + weight * (.09 * pull + .38 * bulge + .16 * recoil);
        const twist = direction * weight * weight * (.39 * pull - .48 * recoil);
        const c = Math.cos(twist) * scale, s = Math.sin(twist) * scale;
        const kick = direction * weight * weight * (.068 * pull + .105 * recoil);
        for (let i = row; i < position.count; i += profile.length) {
          const u = rest.getX(i), v = rest.getZ(i);
          position.setXYZ(i, c * u - s * v + kick, -depth - stretch, s * u + c * v);
        }
      }
      position.needsUpdate = moving = true;
    }
    return direction * (.062 * hit + .15 * dunk);
  }
  return { geometry, update };
}
