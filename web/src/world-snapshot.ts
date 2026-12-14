import type { ActivityBody } from './scene';

const kinds: ActivityBody['kind'][] = ['drone', 'roller', 'probe', 'marker'];
export const poseFields = {
  crouched: 23, grounded: 24, previousEye: 25, eye: 26, previousFill: 27, fill: 28, scanTarget: 29, sprinting: 30,
  doorTarget: 31, doorCount: 32,
} as const;
const header = poseFields.doorCount + 1;
const doorStride = 3;
const actorStride = 15;

export function readActivity(frame: readonly number[]) {
  const doorTarget = frame[poseFields.doorTarget], doorCount = frame[poseFields.doorCount];
  const actorStart = header + doorCount * doorStride;
  if (!Number.isInteger(doorCount) || doorCount < 0 || !Number.isInteger(doorTarget)
    || doorTarget < -1 || doorTarget >= doorCount || frame.length < actorStart || (frame.length - actorStart) % actorStride !== 0)
    throw new Error('Invalid managed activity snapshot size.');
  const doors = [];
  for (let i = header; i < actorStart; i += doorStride)
    doors.push({ previous: frame[i], current: frame[i + 1], open: frame[i + 2] === 1 });
  const previous: ActivityBody[] = [], current: ActivityBody[] = [];
  for (let i = actorStart; i < frame.length; i += actorStride) {
    const id = frame[i], kind = kinds[frame[i + 1]], radius = frame[i + 2];
    if (!kind) throw new Error('Invalid managed actor kind.');
    const pose = (base: number): ActivityBody => ({
      id, kind, radius, x: frame[base], y: frame[base + 1], z: frame[base + 2],
      yaw: frame[base + 3], roll: frame[base + 4], phase: frame[base + 5],
    });
    previous.push(pose(i + 3));
    current.push(pose(i + 9));
  }
  return { previous, current, doorTarget, doors };
}
