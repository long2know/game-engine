import { poseFields } from '../../world-snapshot';
import { level } from './route';

export const scooter = { at: [-.87, level.street, 298.34], yaw: Math.PI - .031, minZ: 295 };
export type Bike = 'vespa' | 'sport';
export const bikes = {
  vespa: { name: 'Vespa', speed: 25 },
  sport: { name: 'Sport bike', speed: 35 },
};
// BrowserBridge.Traffic(): interpolated x, y, z, yaw, speed, brake light and wheel travel.
export const trafficStride = 7;

// Doorless exploration frames append a vehicle only in a rideable district.
export function readRide(frame: readonly number[], kind: Bike) {
  const i = poseFields.doorCount + 1;
  if (frame.length === i) return undefined;
  if (frame.length !== i + 17 || frame[poseFields.doorCount]) throw new Error('Invalid scooter frame.');
  const mix = (offset: number) => frame[i + offset] + frame[11] * (frame[i + offset + 5] - frame[i + offset]);
  const speed = frame[i + 3], steer = frame[i + 4];
  return {
    kind,
    riding: frame[i] === 1, canMount: frame[i + 1] === 1, canDismount: frame[i + 2] === 1,
    speed, steer, throttle: frame[i + 5] > 0, braking: frame[i + 6] === 1,
    x: mix(7), y: mix(8), z: mix(9), yaw: mix(10), pitch: mix(11),
    lean: -steer * Math.min(.27, speed ** 2 * .004),
  };
}

export type Ride = NonNullable<ReturnType<typeof readRide>>;
