import { level } from '../route';

const sides = ['front', 'rear', 'left', 'right'] as const;

/** The shared bike has id -1. All other IDs are stable traffic indices.
 * Positions use the same street-local coordinates as the vehicle meshes. */
export interface VehicleDamage {
  id: number;
  damage: number;
  front: number;
  rear: number;
  left: number;
  right: number;
  hitTick: number;
  impact: number;
  side: typeof sides[number];
  hitX: number;
  hitY: number;
  hitZ: number;
  hitYaw: number;
  wreckTick: number;
  previousPanel: number;
}

export const ignitionDelay = 90;
export const detach = { bumper: .72, bonnet: .87, mirror: .52, belt: .7 };
const stride = 15;

// BrowserBridge.Condition: two skid flags, then only the vehicles with damage.
export function readCondition(frame: readonly number[], count: number) {
  const vehicles = new Map<number, VehicleDamage>();
  if (frame.length && (frame.length < 2 || (frame.length - 2) % stride))
    throw new Error('Incomplete vehicle condition frame.');
  for (let i = 2; i < frame.length; i += stride) {
    const id = frame[i], side = sides[frame[i + 8]];
    if (!Number.isInteger(id) || id < -1 || id >= count || vehicles.has(id) || !side)
      throw new Error('Invalid vehicle damage record.');
    vehicles.set(id, {
      id, damage: frame[i + 1], front: frame[i + 2], rear: frame[i + 3], left: frame[i + 4], right: frame[i + 5],
      hitTick: frame[i + 6], impact: frame[i + 7], side, hitX: frame[i + 9], hitY: frame[i + 10] - level.street,
      hitZ: frame[i + 11], hitYaw: frame[i + 12], wreckTick: frame[i + 13], previousPanel: frame[i + 14],
    });
  }
  return { vehicles, bikeDrift: frame[0] === 1, carDrift: frame[1] === 1 };
}
