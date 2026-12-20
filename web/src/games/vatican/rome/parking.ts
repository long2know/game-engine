import { seed } from '../museums-paint';
import type { AutomobileKind } from './automobiles';
import { avenueAxis } from './sites';

export interface Bay {
  x: number; z: number; yaw: number; kind: AutomobileKind; occupied?: boolean;
}

export const models: AutomobileKind[] = ['hatch', 'estate', 'classic', 'hatch', 'van', 'hatch', 'classic'];

const curbside: Partial<Record<number, AutomobileKind>> = {
  0: 'beetle', 3: 'microbus', 10: 'beetle', 36: 'microbus', // Via della Conciliazione
  43: 'beetle', 60: 'beetle', 64: 'beetle', 73: 'microbus', // Navona, Corso and Colosseum
};

// The square's distant view and Rome's interactive cars share the bays,
// paint IDs and headings. The lane offsets continue this same random stream.
export function parkingPlan() {
  const random = seed(1948);
  const bays: Bay[] = [];
  function park(x: number, z: number, yaw: number, occupied = false) {
    const regular = models[Math.floor(random() * models.length)];
    const kind = curbside[bays.length] ?? regular;
    const turn = yaw + .053 * (random() - .5);
    bays.push({ x, z, yaw: turn, occupied, kind });
  }
  for (const [side, ...stations] of [
    [-1, 307, 313, 325, 343, 352, 406, 413, 437, 444, 453, 489, 495, 525, 532, 586, 592, 598, 649, 686, 692, 714],
    [1, 307, 320, 326, 348, 354, 390, 396, 418, 424, 447, 453, 483, 492, 514, 521, 547, 587, 593, 612, 637, 698, 706],
  ]) {
    for (const z of stations) {
      const waiting = side === 1 && z === 307;
      // At the Guide stops the driver's door opens onto the pavement.
      const outward = waiting || side === 1 && (z === 354 || z === 547);
      const inward = side === -1 && z === 307;
      park(avenueAxis(z) + side * (9.19 + random() * .28), z,
        (inward || side === 1 && !outward ? 0 : Math.PI) - (z < 324 ? 0 : .042), waiting);
    }
  }
  // Short runs on wide kerbs, kept out of pedestrian squares and bridge approaches.
  for (const [x, z, yaw, count] of [
    [-371.8, 1563, 1.486, 4], [-372.5, 1554.6, -1.655, 3], [-566.2, 1586.7, 1.476, 3],
    [-692.7, 1932.5, -.018, 4], [-635.4, 1633, -.15, 3], [-229.4, 2128.4, -1.899, 4],
    [-1445.3, 3053.3, .027, 5], [-925.2, 2928.7, 2.817, 4], [-221.6, 1637.3, -1.61, 3],
    [-719.4, 1767.3, -1.556, 3], [162.4, 662, -1.45, 3],
  ]) {
    for (let i = 0; i < count; i++) park(x - 6 * Math.sin(yaw) * i, z + 6 * Math.cos(yaw) * i, yaw);
  }
  return { bays, random };
}
