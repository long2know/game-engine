import type { Pose } from '../../scene';

// Ground plan in metres. Looking at the basilica, +X is north and +Z points back to Rome.
export const portico = 14;
export const elevation = 3.15;
export const squareScale = 74.5 / 34.2;
export const frontScale = 116 / 60.2;
export const frontHeight = 45.5 / 24.3;
export const churchScale = 2;
export const centre = portico + 165;
export const fontana = 50.5;
export const focus = 98 - 74.5;
export const junction = -24 * churchScale, museumStart = 22 * churchScale;
export const galleryAxis = museumStart + 27;
export const chapelDoor = junction - 112.5;
export const entrance = { x: 27.5, z: centre + 71 };
const squareEye = 1.65 - elevation;

export const stops = [
  {
    id: 'square', name: "St. Peter's Square", italian: 'Piazza San Pietro',
    eye: [entrance.x, squareEye, entrance.z], yaw: -Math.atan2(entrance.x, entrance.z - portico / 2), pitch: .153,
    note: 'Stand on either round marker between the fountains. From the center of each arc, four rows of columns appear to line up as one.',
  },
  {
    id: 'basilica', name: "St. Peter's Basilica", italian: 'Basilica di San Pietro',
    eye: [0, 1.65, -16], yaw: 0, pitch: .196,
    note: 'Follow the medallions in the marble nave to the twisted bronze columns. Look up past the lettering to the sixteen ribs of the cupola.',
  },
  {
    id: 'museums', name: 'Vatican Museums', italian: 'Musei Vaticani',
    eye: [galleryAxis, 1.65, junction], yaw: 0, pitch: .195,
    note: 'The Gallery of Maps pairs the geography of Italy with painted histories above. The vaulted corridor leads to the chapel in this walk.',
  },
  {
    id: 'chapel', name: 'Sistine Chapel', italian: 'Cappella Sistina',
    eye: [galleryAxis, 1.65, chapelDoor - 5.7], yaw: 0, pitch: .265,
    note: 'Between the painted draperies and the windows, two facing cycles tell the lives of Moses and Christ. The Last Judgment rises behind the altar.',
  },
] satisfies (Pose & { name: string; italian: string; note: string })[];

export const views: Pose[] = [
  ...stops.map(({ id, eye, yaw, pitch }) => ({ id, eye, yaw, pitch })),
  { id: 'colonnade', eye: [focus, squareEye, centre], yaw: 1.94, pitch: .09 },
  { id: 'fountain', eye: [-fontana + 12.6, squareEye, centre + 9.35], yaw: -.87, pitch: .221 },
  { id: 'obelisk', eye: [.13, squareEye, centre - 37], yaw: Math.PI, pitch: .355 },
  { id: 'approach', eye: [0, squareEye, centre - 32], yaw: 0, pitch: .154 },
  { id: 'portal', eye: [0, squareEye, portico + 45], yaw: 0, pitch: .405 },
  { id: 'narthex', eye: [0, 1.65, 7], yaw: 1.536, pitch: .22 },
  { id: 'navicella', eye: [0, 1.65, 1.8], yaw: Math.PI, pitch: .7 },
  { id: 'crossing', eye: [0, 1.65, -76], yaw: 0, pitch: .385 },
  { id: 'cupola', eye: [0, 1.65, -103.8], yaw: 0, pitch: 1.33 },
  { id: 'vestibule', eye: [museumStart + 2.2, 1.65, junction], yaw: Math.PI / 2, pitch: .095 },
  { id: 'maps', eye: [galleryAxis, 1.65, junction - 27.5], yaw: 0, pitch: .42 },
  { id: 'chart', eye: [galleryAxis, 1.65, junction - 33.75], yaw: -1.57, pitch: .25 },
  { id: 'screen', eye: [galleryAxis, 1.65, chapelDoor - 12], yaw: 0, pitch: .02 },
  { id: 'creation', eye: [galleryAxis, 1.65, chapelDoor - 19.8], yaw: 0, pitch: 1.34 },
  { id: 'altar', eye: [galleryAxis, 1.65, chapelDoor - 26], yaw: 0, pitch: .42 },
];

export function place(x: number, z: number) {
  if (z >= portico) return 0;
  if (x < museumStart) return 1;
  return z > chapelDoor ? 2 : 3;
}

export function directions(x: number, z: number) {
  switch (place(x, z)) {
    case 0:
      if (Math.hypot(x, z - centre) < 20) return 'Stand on a stone disc between the obelisk and a fountain to line up the columns.';
      if (Math.hypot(Math.abs(x) - focus, z - centre) < 1.5) return 'Centro del Colonnato. Look along the curved arm: four rows become one.';
      return 'Cross the square and climb the steps to the central portal.';
    case 1:
      if (z > 0) return 'The portico. Continue straight through the central door to enter the nave.';
      if (z < -88) return 'Look up into the cupola. Return along the nave for the museums.';
      if (x > 20 && Math.abs(z - junction) < 6) return 'Through the side portal to the Vatican Museums.';
      if (Math.abs(z - junction) < 6.5) return 'Take the arch marked MVSEI VATICANI for the museums.';
      return 'The canopy is at the crossing. The third arch on the right from the entrance leads to the museums.';
    case 2:
      if (x < galleryAxis - 3) return 'The sculpture court opens onto the Gallery of Maps.';
      return 'Follow the painted vault to the Sistine Chapel.';
    default: return 'Look up past the marble screen for the Creation of Adam.';
  }
}
