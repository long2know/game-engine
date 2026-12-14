import { Vector4 } from 'three';
import type { Footfall } from '../../body-motion';
import type { pool as teachingPool } from './heritage-layout';

export const wakeLimit = 8;
export const wakeWidth = .52;
const lifetime = 2.15;

export function createBathWakes(pool: typeof teachingPool) {
  const impacts: { x: number; z: number; time: number; height: number }[] = [];
  // One vec4 per travelling front: world XZ, radius and remaining crest height.
  const fronts = Array.from({ length: wakeLimit }, () => new Vector4());
  let count = 0, last = -1, px = 0, py = 0, pz = 0, wet = false;

  function reset() {
    last = -1;
    count = impacts.length = 0;
  }

  function disturb(x: number, z: number, time: number, height: number) {
    if (impacts.length === wakeLimit) impacts.shift();
    // The top tread has just 25 mm of water to displace.
    const depth = Math.min(1, Math.max(0, (z - pool.near - pool.tread) / (2 * pool.tread)));
    impacts.push({ x, z, time, height: height * (.4 + .6 * depth) });
  }

  function track(time: number, x: number, y: number, z: number, footfall: Footfall | null) {
    if (time === last) return;
    if (time < last) reset();
    while (impacts.length && time - impacts[0].time >= lifetime) impacts.shift();
    const submerged = x >= pool.left && x <= pool.right && z >= pool.near && z <= pool.far && y < pool.water;
    if (last >= 0 && (submerged || wet)) {
      const dt = time - last, dx = x - px, dz = z - pz;
      if (submerged !== wet) {
        // Cross the mean waterline, not the animated surface or the camera's eye.
        const f = (py < pool.water) === (y < pool.water) ? Number(submerged) : (pool.water - py) / (y - py);
        const impact = Math.min(1, Math.abs(y - py) / (dt * 3.5));
        disturb(px + f * dx, pz + f * dz, last + f * dt, submerged ? .021 + .016 * impact : -.017);
      } else if (footfall) {
        const speed = Math.hypot(dx, dz) / dt;
        const depth = Math.min(1, (pool.water - y) / .36);
        const amplitude = (.011 + .0035 * Math.min(4, speed)) * (.6 + .4 * depth);
        disturb(footfall.x, footfall.z, footfall.time, amplitude);
      }
    }
    last = time; px = x; py = y; pz = z; wet = submerged;
  }

  function sample(seconds: number, enabled: boolean) {
    count = 0;
    if (!enabled) return 0;
    for (const p of impacts) {
      const age = seconds - p.time;
      if (age <= 0 || age >= lifetime) continue;
      const fade = Math.min(1, age * 15) * (1 - age / lifetime) ** 2 / Math.sqrt(1 + 1.7 * age);
      fronts[count++].set(p.x, p.z, .16 + age * 1.62, p.height * fade);
    }
    return count;
  }

  function height(x: number, z: number) {
    let sum = 0;
    for (let i = 0; i < count; i++) {
      const w = fronts[i], dx = x - w.x, dz = z - w.y;
      const u = (Math.sqrt(dx * dx + dz * dz + .0025) - w.z) / wakeWidth;
      const q = 1 - u * u;
      if (q > 0) sum += w.w * q ** 3 * (1 - 9 * u * u);
    }
    return sum;
  }
  return { fronts, track, reset, sample, height };
}
