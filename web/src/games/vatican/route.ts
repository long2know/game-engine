import type { Pose } from '../../scene';

export const stops = [
  {
    id: 'square', name: "St. Peter's Square", italian: 'Piazza San Pietro',
    eye: [0, 1.65, 77], yaw: 0, pitch: .155,
    note: 'Stand on either round marker between the fountains. From the center of each arc, four rows of columns appear to line up as one.',
  },
  {
    id: 'basilica', name: "St. Peter's Basilica", italian: 'Basilica di San Pietro',
    eye: [0, 1.65, -8], yaw: 0, pitch: .226,
    note: 'Follow the medallions in the marble nave to the twisted bronze columns. Look up past the lettering to the sixteen ribs of the cupola.',
  },
  {
    id: 'museums', name: 'Vatican Museums', italian: 'Musei Vaticani',
    eye: [49, 1.65, -23.95], yaw: 0, pitch: .155,
    note: 'The Gallery of Maps pairs the geography of Italy with painted histories above. The vaulted corridor leads to the chapel in this walk.',
  },
  {
    id: 'chapel', name: 'Sistine Chapel', italian: 'Cappella Sistina',
    eye: [49, 1.65, -101.7], yaw: 0, pitch: .265,
    note: 'Between the painted draperies and the windows, two facing cycles tell the lives of Moses and Christ. The Last Judgment rises behind the altar.',
  },
] satisfies (Pose & { name: string; italian: string; note: string })[];

export const views: Pose[] = [
  ...stops.map(({ id, eye, yaw, pitch }) => ({ id, eye, yaw, pitch })),
  { id: 'colonnade', eye: [12.4, 1.65, 55], yaw: 1.7, pitch: .085 },
  { id: 'fountain', eye: [-15.3, 1.65, 54.2], yaw: -.87, pitch: .25 },
  { id: 'portal', eye: [0, 1.65, 19], yaw: 0, pitch: .405 },
  { id: 'crossing', eye: [0, 1.65, -38], yaw: 0, pitch: .385 },
  { id: 'cupola', eye: [0, 1.65, -51.9], yaw: 0, pitch: 1.33 },
  { id: 'vestibule', eye: [24.2, 1.65, -24], yaw: Math.PI / 2, pitch: .095 },
  { id: 'maps', eye: [49, 1.65, -51.5], yaw: 0, pitch: .36 },
  { id: 'chart', eye: [49, 1.65, -57], yaw: -1.5, pitch: .19 },
  { id: 'screen', eye: [49, 1.65, -108], yaw: 0, pitch: .02 },
  { id: 'creation', eye: [49, 1.65, -115.8], yaw: 0, pitch: 1.34 },
  { id: 'altar', eye: [49, 1.65, -122], yaw: 0, pitch: .42 },
];

export function place(x: number, z: number) {
  if (z >= 0) return 0;
  if (x < 22) return 1;
  return z > -96 ? 2 : 3;
}

export function directions(x: number, z: number) {
  switch (place(x, z)) {
    case 0: return 'Enter the basilica through the central arch.';
    case 1:
      if (z < -44) return 'Look up into the cupola. Return along the nave for the museums.';
      if (x > 10 && Math.abs(z + 24) < 4) return 'Through the side portal to the Vatican Museums.';
      if (Math.abs(z + 24) < 3.25) return 'Take the arch marked MVSEI VATICANI for the museums.';
      return 'The canopy is at the crossing. The third arch on the right from the entrance leads to the museums.';
    case 2:
      if (x < 42) return 'The sculpture court opens onto the Gallery of Maps.';
      return 'Follow the painted vault to the Sistine Chapel.';
    default: return 'Look up past the marble screen for the Creation of Adam.';
  }
}
