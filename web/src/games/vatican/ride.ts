import { poseFields } from '../../world-snapshot';
import type { Vec3 } from '../../scene';
import { level } from './route';
import type { AutomobileKind } from './rome/automobiles';
import { readCondition } from './rome/damage';

export const scooter = { at: [-.87, level.street, 298.34], yaw: Math.PI - .031, minZ: 295 };
export type Bike = 'vespa' | 'sport';
export const bikes = {
  vespa: { name: 'Vespa', speed: 31 },
  sport: { name: 'Sport bike', speed: 35 },
};
// Both bikes and the rider's wrist targets use the same steering frame.
export const barPivot: Vec3 = [0, 1.065, -.432];
export const barYaw = (steer: number) => -.52 * steer;
export const gripRake = .149;
export function handleGrip(side: number): { base: Vec3; axis: Vec3 } {
  return { base: [side * .214, .009, .053], axis: [side, 0, gripRake] };
}

// BrowserBridge.Traffic(): interpolated x, y, z, yaw, speed, brake light and wheel travel.
export const trafficStride = 7;

export const streetKeys = { car: 128, attack: 256, brawl: 512, zombies: 1024, explore: 2048 };
const phases = ['walking', 'entering', 'driving', 'exiting', 'pulling'] as const;
const results = ['playing', 'clear', 'dazed', 'no-room'] as const;
const effects = ['punch', 'pulse', 'cure'] as const;

interface CarInfo {
  kind: AutomobileKind;
  width: number;
  length: number;
  height: number;
  doorZ: number;
  wheelbase: number;
  seat: { x: number; y: number; z: number };
}

function readCar(data: readonly number[], cars: readonly number[], condition: ReturnType<typeof readCondition>,
  vehicle?: (id: number) => CarInfo) {
  if (!data.length) return;
  if (data.length < 12 || !phases[data[1]]) throw new Error('Invalid street controls.');
  const id = data[2], k = id * trafficStride;
  if (id === -1) return;
  if (!vehicle || k < 0 || k + trafficStride > cars.length) throw new Error('Unknown car.');
  const phase = phases[data[1]];
  return {
    ...vehicle(id), id, phase, driving: phase === 'driving', busy: phase !== 'walking' && phase !== 'driving',
    occupied: !!data[3], available: !!data[4], door: data[5], progress: data[6], steer: data[7],
    slip: data[8], throttle: data[9] > 0, speed: data[10], pitch: data[11], braking: !!cars[k + 5],
    drifting: condition.carDrift, damage: condition.vehicles.get(id),
    x: cars[k], y: cars[k + 1], z: cars[k + 2], yaw: cars[k + 3], firstPerson: false,
  };
}

function readArcade(data: readonly number[]) {
  if (!data.length) return;
  if (data.length < 16 || (data.length - 16) % 9 || (data[0] !== 1 && data[0] !== 2) || !results[data[1]])
    throw new Error('Invalid street encounter.');
  const actors = [];
  for (let i = 16; i < data.length; i += 9) actors.push({
    id: data[i], x: data[i + 1], y: data[i + 2], z: data[i + 3], yaw: data[i + 4],
    distance: data[i + 5], stamina: data[i + 6], punch: data[i + 7], stun: data[i + 8],
  });
  const point = (i: number): Vec3 => [data[i], data[i + 1] - level.street, data[i + 2]];
  const event = data[8] === 0 ? undefined :
    { tick: data[7], type: effects[data[8] - 1], hit: !!data[9], from: point(10), to: point(13) };
  return {
    zombies: data[0] === 2, result: results[data[1]], hearts: data[2], cleared: data[3], total: data[4],
    punch: data[5], stun: data[6], actors, event,
  };
}

// Doorless exploration frames append a vehicle only in a rideable district.
export function readRide(frame: readonly number[], kind: Bike, data: readonly number[] = [], cars: readonly number[] = [],
  encounter: readonly number[] = [], vehicle?: (id: number) => CarInfo, conditionFrame: readonly number[] = []) {
  const i = poseFields.doorCount + 1;
  if (frame.length === i) return undefined;
  if (frame.length !== i + 17 || frame[poseFields.doorCount]) throw new Error('Invalid scooter frame.');
  const mix = (offset: number) => frame[i + offset] + frame[11] * (frame[i + offset + 5] - frame[i + offset]);
  const speed = frame[i + 3], steer = frame[i + 4];
  const condition = readCondition(conditionFrame, cars.length / trafficStride);
  return {
    kind, slip: data[0] ?? 0, car: readCar(data, cars, condition, vehicle), taken: data.slice(12), arcade: readArcade(encounter),
    drifting: condition.bikeDrift, damage: condition.vehicles.get(-1), damageById: condition.vehicles,
    riding: frame[i] === 1, canMount: frame[i + 1] === 1, canDismount: frame[i + 2] === 1,
    speed, steer, throttle: frame[i + 5] > 0, braking: frame[i + 6] === 1,
    x: mix(7), y: mix(8), z: mix(9), yaw: mix(10), pitch: mix(11), chassisY: mix(8),
    lean: -steer * Math.min(.27, speed ** 2 * .004),
  };
}

export type Ride = NonNullable<ReturnType<typeof readRide>>;

export function isOutbreak(ride?: Ride) {
  return !!ride?.arcade?.zombies && ride.arcade.result !== 'no-room';
}

export function outbreakOnFoot(ride?: Ride) {
  return isOutbreak(ride) && !ride?.riding && !ride?.car?.driving && !ride?.car?.busy;
}
