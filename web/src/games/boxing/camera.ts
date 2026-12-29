import * as THREE from 'three';
import type { Frame } from './match';

export const views = ['Ringside', 'Corner', 'Wide'] as const;
export type View = typeof views[number];
const { clamp, damp, lerp, radToDeg } = THREE.MathUtils;

export function ringside(eye: THREE.PerspectiveCamera, reduced: boolean) {
  const focus = new THREE.Vector3(), look = new THREE.Vector3();
  let yaw = 0, slope = 0, span = 0, aspect = 0;
  return {
    axes(right: number, forward: number) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      return { x: c * right + s * forward, z: s * right - c * forward };
    },
    frame(a: Frame, b: Frame, alpha: number, view: View, dt: number, seconds: number, cut: boolean) {
      const t = cut || a.phase !== b.phase ? 1 : alpha;
      const [one, two] = b.players;
      const x = lerp(a.players[0].x, one.x, t), z = lerp(a.players[0].z, one.z, t);
      const dx = lerp(a.players[1].x, two.x, t) - x, dz = lerp(a.players[1].z, two.z, t) - z;
      const range = Math.hypot(dx, dz);
      const ready = b.phase === 'ready', count = b.phase === 'count' && b.down >= 0;
      const final = b.phase === 'final' && b.winner >= 0;
      const wide = view === 'Wide', corner = view === 'Corner';
      const portrait = clamp(1.34 - eye.aspect, 0, 1);
      const bearing = Math.atan2(dz, dx);
      const orbit = ready && !reduced ? .11 * Math.sin(.32 * seconds) : 0;
      let angle = bearing + (corner ? -.88 : wide ? -.15 : ready ? -.24 + orbit : .065);
      let pitch = (corner ? .245 : ready ? -.055 : .088) + .13 * portrait;
      let height = ready ? 1.22 : .94;
      let vertical = ready ? 2.46 : 2.69 + .18 * clamp(range - 1, 0, 2);
      let width = range + 1.35, weight = .5;
      if (wide) {
        pitch = .77;
        vertical = Math.max(4.6, range * .74 + 1.6);
        width = range + 2.28;
      } else if (count || final) {
        const target = count ? b.down : b.winner;
        weight = target === 0 ? 0 : 1;
        angle = bearing + (corner ? -.65 : .42);
        pitch = count ? .53 : .005;
        height = count ? .64 : 1.16;
        vertical = count ? 3.24 : 2.55;
        width = count ? 3.1 : 1.95;
      } else if (corner) {
        vertical += .52;
        width = .79 * range + 1.68;
      }
      const next = Math.max(vertical, width / eye.aspect);
      const snap = cut || aspect !== eye.aspect;
      aspect = eye.aspect;
      const px = x + dx * weight, pz = z + dz * weight;
      if (snap) {
        focus.set(px, height, pz);
        yaw = angle;
        slope = pitch;
        span = next;
      } else {
        const rate = count || final ? 4.6 : 12;
        focus.x = damp(focus.x, px, rate, dt);
        focus.y = damp(focus.y, height, 5.2, dt);
        focus.z = damp(focus.z, pz, rate, dt);
        // Unwrap at the back of the ring instead of swinging a full revolution.
        const turn = Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw));
        yaw += turn * (1 - Math.exp(-rate * dt));
        slope = damp(slope, pitch, 5, dt);
        span = damp(span, next, next > span ? 13 : 4.6, dt);
      }

      const age = (b.tick - b.impactTick) / b.hz;
      const jolt = !wide && !reduced && b.impactTick >= 0 && age >= 0 && age < .32 &&
        (b.impact === 'counter' || b.impact === 'hit') ? b.power * Math.exp(-age * 13) : 0;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(slope), sp = Math.sin(slope);
      let distance = (wide ? 9.8 : 4.65) + Math.max(0, span - 2.6) * .92;
      const lens = span * (1 - .026 * jolt) / (2 * distance);
      // The nearer corner can clip a boxer even with room to spare on the far side.
      if (!count && !final) for (const p of b.players) {
        const u = p.x - focus.x, v = p.z - focus.z, along = sy * u - cy * v, head = 1.94 - focus.y;
        const horizontal = (Math.abs(cy * u + sy * v) + .32) / (.94 * aspect);
        const top = (sp * along + cp * head) / .72;
        const waist = .73 - focus.y, bottom = -(sp * along + cp * waist) / .67;
        distance = Math.max(distance, Math.max(horizontal, top) / lens - cp * along + sp * head,
          bottom / lens - cp * along + sp * waist);
      }
      eye.position.set(focus.x - sy * cp * distance, focus.y + sp * distance, focus.z + cy * cp * distance);
      look.copy(focus);
      look.y += jolt * Math.sin(80 * age) * .044;
      eye.lookAt(look);
      eye.fov = 2 * radToDeg(Math.atan(lens));
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
    },
  };
}
