import type { PlacedObject, Pose, Vec2, Vec3 } from '../../scene';
import { crossing, frame } from './heritage-gardens';

export const at = frame(crossing.x, crossing.z, crossing.angle);
export const floor = .54, nave = 31.5, deck = floor + .48;
export const ribs = [26.4, 29.8, 33.2, 36.6];
export const halfSpan = 2.43;
export const sides = [-1, 1];

// All bounds are measured in the crossing's frame. The footing continues into
// the canal where the near corner of the terrace projects over the bank.
export function block(u: number, v: number, length: number, width: number, bottom: number, top: number) {
  return { u, v, length, width, bottom, top };
}

export type Block = ReturnType<typeof block>;
export function dimensions({ u, v, length, width, bottom, top }: Block) {
  const size: Vec3 = [length, top - bottom, width];
  return { at: at(u, (bottom + top) / 2, v), size, yaw: -crossing.angle };
}

const approach = 14 - crossing.length;
export const foundations = [
  block(14 - approach / 2, 0, approach, 2.54, -.48, floor),
  block(29, 0, 30, 22, -.48, floor),
];
export const steps = [0, 1, 2].map(i =>
  block(nave, 0, 13 - i * .90, 7.32 - i * .86, floor + .16 * i, floor + .16 * (i + 1)));

const coping = 1.67;
export const parapet = block(29, -11, 10, .24, floor, coping);
export const rails = [
  ...sides.flatMap(side => [
    block(14 - approach / 2, side * 1.15, approach, .24, floor, coping),
    block(14, side * 6.075, .24, 9.85, floor, coping),
  ]),
  block(19, -11, 10, .24, floor, coping),
  block(39, -11, 10, .24, floor, coping),
  block(29, 11, 30, .24, floor, coping),
  block(44, 0, .24, 22, floor, coping),
];

const column = (u: number, v: number, ground: number) => block(u, v, .47, .47, ground, ground + 2.84);
export const threshold = [-4.88, -2.37, 2.37, 4.88].map(v => column(16.68, v, floor));
export const aisles = sides.map(side => ribs.map(u => column(u, side * halfSpan, deck)));
export const arbor = [25.8, 29.6, 33.4, 37.2].map(u => column(u, 8.26, floor));
export const columns = [...threshold, ...aisles.flat(), ...arbor];
// Keep the seats a full jump below both sets of rails and out of jumping
// range of the taller tree rims.
const seatTop = floor + .43;
export const seats = [
  block(22.7, -8.46, 1.98, .58, floor, seatTop),
  block(27.7, 8.28, 2.34, .58, floor, seatTop),
  block(35.3, 8.28, 2.34, .58, floor, seatTop),
  block(35.38, -7.4, .58, 2.34, floor, seatTop),
];
export const dial = block(42.47, 0, .82, 3.46, floor, floor + .79);
export const trees = [
  { u: 17.1, v: -8.12, h: 6.6, species: 'maple' },
  { u: 18.4, v: 7.62, h: 7.5, species: 'willow' },
  { u: 40.5, v: -8.21, h: 6.4, species: 'willow' },
  { u: 40.9, v: 8.15, h: 6.85, species: 'maple' },
] as const;
export const treeRadius = 1.14, treeRim = floor + .72;

function pendant(u: number, y: number, v: number, hook: number) {
  return { u, y, v, hook };
}

export const lanterns = [
  ...sides.map(side => pendant(16.68, 3.47, side * 3.625, 4.82)),
  ...sides.flatMap(side => [28.1, 34.9].map(u => pendant(u, 4.21, side * halfSpan, 5.51))),
  ...[27.7, 31.5, 35.3].map(u => pendant(u, 3.84, 8.26, 5.2)),
  ...sides.map(side => pendant(27.65, 5.05, side * 1.55, 7.14)),
];
export const starfallLanterns = lanterns.map(({ u, y, v }) => at(u, y, v));

const forward = crossing.angle + Math.PI / 2;
export const starfallPoses: Pose[] = [
  { id: 'vale-entry', eye: at(11.84, floor + 1.65, 0), yaw: forward, pitch: .17 },
  { id: 'vale-hall', eye: at(26.55, deck + 1.65, 0), yaw: forward, pitch: .254 },
  { id: 'vale-return', eye: at(39.98, floor + 1.65, 0), yaw: forward - Math.PI, pitch: .17 },
  { id: 'vale-arcade', eye: at(21.92, floor + 1.65, 6.24), yaw: forward - .61, pitch: .335 },
  { id: 'vale-dial', eye: at(38.45, floor + 1.65, 0), yaw: forward, pitch: .18 },
];

export function starfallParts(): PlacedObject[] {
  const parts: PlacedObject[] = [];
  function add(kind: string, b: Block, step = false, yaw = -crossing.angle) {
    parts.push({
      id: `vale-${kind}-${parts.length}`, ...dimensions(b), yaw, solid: true, step,
      visible: false, material: 'limestone',
    });
  }
  // The simulation tests the centre of each foot on non-step floors. Overlap
  // at both transverse seams to tolerate a rotated, exactly-on-edge foot.
  for (const b of foundations) add('foundation', { ...b, length: b.length + .012 });
  for (const b of steps) add('terrace', b, true);
  for (const b of [...rails, parapet]) add('rail', b);
  for (const b of columns) add('pier', b);
  for (const b of seats) add('seat', b, true);
  add('dial', dial);
  // Four diametrical strips exactly cover each octagonal tree well. Lathe
  // vertices start on world +Z, independent of the crossing's rotation.
  const a = Math.PI / 8;
  for (const { u, v } of trees) for (let i = 0; i < 4; i++) {
    const size: Vec2 = [2 * treeRadius * Math.cos(a), 2 * treeRadius * Math.sin(a)];
    add('tree-well', block(u, v, ...size, floor, treeRim), false, (2 * i + 1) * a);
  }
  return parts;
}
