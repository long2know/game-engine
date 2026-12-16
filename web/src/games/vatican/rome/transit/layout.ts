import type { Pose, Vec3 } from '../../../../scene';

// The two rail corridors have their own local axes, well outside the DEM.
// Unroll the bends of the B line while retaining its GTFS chainage.
export const platforms = {
  colosseo: [1800, -18, 6308],
  cavour: [1800, -18, 5843],
  'termini-metro': [1800, -18, 5000],
  termini: [3500, 0, 37000],
  fiumicino: [3500, 0, 5000],
} satisfies Record<string, Vec3>;
export type Platform = keyof typeof platforms;
export const railArea = (x: number) => x > 1400;
export const underground = (x: number) => railArea(x) && x < 2500;
export const deck = (id: Platform) => underground(platforms[id][0]) ? 1.05 : .8;
export const entrances = [
  { id: 'metro-entrance', name: 'Piazza del Colosseo', x: -1220, z: 3023, height: 4, to: 'colosseo' },
  { id: 'cavour-entrance', name: 'Via Cavour', x: -800, z: 3223, height: 17.755, to: 'cavour' },
] as const;

export const platformNames: Record<Platform, string> = {
  colosseo: 'Colosseo', cavour: 'Cavour', 'termini-metro': 'Termini · Metro B',
  termini: 'Roma Termini', fiumicino: 'Fiumicino Aeroporto',
};

export function platformFoot(id: Platform): Vec3 {
  const [x, y, z] = platforms[id];
  return [x + 4.91, y + deck(id), z];
}

export function transitStarts(street: number) {
  function start(id: string, [x, y, z]: Vec3, yaw: number): Pose {
    return { id, eye: [x, y + 1.65, z], yaw, pitch: -.065 };
  }
  return [
    start('bus', [-171.3, street + .1426, 641.4], -2.57),
    start('termini-bus', [-73, street + 39.089, 3661], 2.97),
    { ...start('termini-entrance', [-125, street + 38.889, 3817], -2.475), pitch: .25 },
    ...entrances.map(e => ({ ...start(e.id, [e.x, street + e.height, e.z], 0), pitch: .164 })),
    ...Object.keys(platforms).map(id => start(id === 'colosseo' ? 'metro' : id, platformFoot(id as Platform),
      id === 'fiumicino' ? 1.6 : -1.06)),
  ];
}
