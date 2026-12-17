import type { Breakable } from '../../../engine/breakables';
import type { Pose, Vec3 } from '../../../scene';
import { level } from '../route.ts';

// Keep the set in the outdoor light rig's coordinate range. It has its own
// simulation zone and never shares a map, terrain or contacts with Rome.
export const stageZ = 1152;
export const starts: Pose[] = [
  { id: 'backlot', eye: [-1.705, level.street + 1.65, stageZ + 31.35], yaw: 0, pitch: -.046 },
  { id: 'bike', eye: [-6.85, level.street + 1.65, stageZ + 31.35], yaw: 0, pitch: -.046 },
];

export interface SetPiece extends Breakable {
  kind: 'shop' | 'bay' | 'loft' | 'roof' | 'crate' | 'fence';
  at: Vec3;
  size: Vec3;
  yaw: number;
}

// The camera faces -Z from the end of the runway. Local Y=0 is the floor.
export const pieces: SetPiece[] = [];
for (const [i, x] of [-5.6, 0, 5.6].entries()) {
  for (const [face, z, yaw] of [['front', 0, 0], ['rear', -9, Math.PI]] as const) {
    const id = `${face}-${i + 1}`;
    pieces.push({ id, kind: i === 1 ? 'bay' : 'shop', at: [x, 1.95, z], size: [5.6, 3.9, .32],
      yaw, resistance: i === 1 ? 9 : 12 });
    pieces.push({ id: `${id}-loft`, kind: 'loft', at: [x, 5.4, z], size: [5.6, 3, .32],
      yaw, resistance: 12, supports: [id] });
  }
  pieces.push({ id: `roof-${i + 1}`, kind: 'roof', at: [x, 7.06, -4.5], size: [5.6, .32, 9.68],
    yaw: 0, resistance: 10, supports: [`front-${i + 1}-loft`, `rear-${i + 1}-loft`] });
}
for (const [i, x, z, yaw] of [[1, -5.6, 14, .16], [2, 5.6, 10, -.29], [3, 0, -18, -.08], [4, 6.78, -16, .31]]) {
  pieces.push({ id: `crate-${i}`, kind: 'crate', at: [x, .66, z], size: [1.55, 1.32, 1.33], yaw, resistance: 5 });
}
for (let i = -2; i <= 2; i++) {
  pieces.push({ id: `fence-${i + 3}`, kind: 'fence', at: [i * 4.2, .805, -31], size: [4.2, 1.61, .18],
    yaw: 0, resistance: 5 });
}
