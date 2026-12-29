import { centre, fence } from './plan.ts';

// BrowserBridge.Horse interpolates the same two ticks as the walking camera.
export function readHorse(frame: readonly number[]) {
  const [riding, mount, dismount, x, y, z, yaw, pitch, speed, turn, distance, mud, slip, braking] = frame;
  if (frame.length !== 14 || !frame.every(Number.isFinite) || Math.abs(turn) > 1 || mud < 0 || mud > 1 ||
    [riding, mount, dismount, braking].some(n => n !== 0 && n !== 1) || (riding ? mount : dismount))
    throw new Error('Invalid horse frame.');
  const gait = speed < 0 ? 'Backing' : speed === 0 ? 'Halt' : speed < 2.5 ? 'Walk' : speed < 6 ? 'Trot' : 'Gallop';
  return {
    kind: 'horse' as const, riding: !!riding, canMount: !!mount, canDismount: !!dismount,
    x, y, z, yaw, pitch, speed, turn, distance, mud, slip, braking: !!braking, gait,
  };
}

export type HorseFrame = ReturnType<typeof readHorse>;

export function ridingHint(horse: HorseFrame, x: number, z: number, yaw: number, touch: boolean, gamepad = false) {
  if (!horse.riding) {
    if (horse.canMount && gamepad) return 'Press X to mount and follow the bridleway.';
    if (horse.canMount) return touch ? 'Tap Mount. Drag up on the left to ride.' : 'Press E to mount and follow the bridleway.';
    const dx = horse.x - x, dz = horse.z - z, angle = Math.atan2(dx, -dz) - yaw;
    const bearing = Math.atan2(Math.sin(angle), Math.cos(angle));
    const where = Math.abs(bearing) > 2.49 ? 'behind' : Math.abs(bearing) < .42 ? 'ahead' : bearing < 0 ? 'to the left' : 'to the right';
    return `Horse ${Math.ceil(Math.hypot(dx, dz))} m ${where}. Approach on foot to mount.`;
  }
  if (!horse.speed && !horse.turn && !horse.canDismount) return 'Move clear of the obstacle to dismount.';
  if (horse.mud > .25) return 'Soft going. Ease off and steer gently through the mud.';
  if (Math.max(Math.abs(x), Math.abs(z - centre)) > fence - 9) return 'Pasture fence. Turn along the boundary or back away.';
  if (horse.distance < 9 && !horse.speed) {
    if (gamepad) return 'Push up to trot, RT to gallop. Hold A to stop, then X to dismount.';
    return touch ? 'Drag farther to gallop. Hold Stop, then tap Dismount.' : 'W to trot, Shift to gallop. Stop before dismounting.';
  }
  return '';
}

export function locationName(x: number, z: number) {
  if (Math.hypot(x, z - 681) < 14) return 'Il Guado';
  if (z > 681 && x < 30 && x > -36) return 'Le Scuderie';
  if (Math.hypot(x - 34, z - 607) < 35) return 'Casale dei Pini';
  if (z < 530) return 'Poggio Alto';
  if (x < -65) return 'Bosco Vecchio';
  if (x > 65) return 'Valle Verde';
  return 'Prati del Sole';
}
