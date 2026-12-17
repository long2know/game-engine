import type { Vec2 } from '../../../scene';

export const cityEdge = 288;
export const avenueAxis = (z: number) => Math.max(0, z - 324) * .042;

// Expanding a district must not reroll the shopfronts or the gusts of
// litter on every subsequent street in the exported list.
export function streetSeed(x: number, z: number) {
  const n = Math.imul(Math.round(x * 100), 0x9e3779b1) ^ Math.imul(Math.round(z * 100), 0x85ebca6b);
  return (n ^ n >>> 16) >>> 0;
}

// Local north/east metres, projected from the obelisk (41.90223, 12.45727).
// Heights are relative to the Vatican square. Align the castle to the bridge landings.
function site(x: number, z: number, turn = 0, height = 0) {
  return { x, z, turn, height };
}

export const castel = site(113, 932, .063);
export const navona = site(-364, 1492, .062, -1.5);
export const pantheon = site(-407, 1802, .075, -1.5);
export const trevi = site(-130, 2336, -1.22, 5);
export const venezia = site(-835, 2315, .267, 4);
export const palatine = site(-1520, 2701, 0, 4);
export const colosseum = site(-1331, 3092, -.243, 4);
export const constantine = site(-1385, 2951, 1.37, 4);

export type Site = typeof castel;

export function offset(site: Site, x: number, z: number): Vec2 {
  const c = Math.cos(site.turn), s = Math.sin(site.turn);
  return [site.x + c * x + s * z, site.z + c * z - s * x];
}

// Share the actual Tiber landings with the street graph and the Guide.
export const angelBridge = { city: -226, castle: -91 };
export const roadBridges: { name: string; west: Vec2; east: Vec2; halfWidth: number }[] = [
  { name: 'Vittorio Emanuele II', west: [-82, 726], east: [-160, 805], halfWidth: 8 },
  { name: 'Principe Amedeo', west: [-279, 637], east: [-274, 749], halfWidth: 9.6 },
];
export const crossings = [
  { west: offset(castel, angelBridge.castle, 0), east: offset(castel, angelBridge.city, 0), halfWidth: 4.2 },
  ...roadBridges,
];

export function inside(ring: Vec2[], x: number, z: number) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [u, v] = ring[j];
    if ((z > b) !== (z > v) && x < a + (z - b) * (u - a) / (v - b)) within = !within;
  }
  return within;
}

export function castleLevel(x: number, rise: number, z: number) {
  const dx = x - castel.x, dz = z - castel.z;
  if (Math.abs(dx) > 60 || Math.abs(dz) > 49) return;
  const c = Math.cos(castel.turn), s = Math.sin(castel.turn);
  const u = c * dx - s * dz, v = s * dx + c * dz;
  if (Math.abs(u) > 44.3 || Math.abs(v) > 43.5) return;
  if (rise > 39.99) return 'Terrazza dell’Angelo';
  if (rise > 28.45) return 'Terrace stairs';
  if (rise > 22.71) return 'Palace passage';
  if (rise > 22.6) return 'Cortile dell’Angelo';
  if (rise > 12.14) return 'Courtyard stairs';
  if (rise > 12.09 && Math.abs(u) < 5.7) return 'Sala delle Urne';
  if (rise > 11 && Math.abs(v) < 3) return 'Upper passage';
  if (rise > .13 || v > 2.9) return 'Rampa elicoidale';
  return u < -23.2 ? 'Dromos' : 'Atrium of Hadrian';
}

export function sheltered(x: number, rise: number, z: number) {
  const castle = castleLevel(x, rise, z);
  if (castle) return castle !== 'Terrazza dell’Angelo' && castle !== 'Cortile dell’Angelo';
  return (x - pantheon.x) ** 2 + (z - pantheon.z) ** 2 < 23 ** 2;
}

type Voice = 'river' | 'fountain' | 'cafe' | 'bells' | 'traffic' | 'pines' | 'ruins' | 'birds';
function voice(kind: Voice, [x, z]: Vec2) { return { kind, x, z }; }

export const romeVoices = [
  voice('bells', [24, 487]), voice('traffic', [-20, 555]), voice('cafe', [19, 362]),
  voice('birds', [-12, 392]), voice('pines', offset(castel, 0, -101)),
  voice('river', offset(castel, -153, 0)), voice('river', offset(castel, -144, -136)),
  voice('river', offset(castel, -153, 131)), voice('birds', offset(castel, -81, 36)),
  voice('cafe', [-201, 1132]), voice('bells', [-300, 1320]),
  ...[-93, 0, 93].map(x => voice('fountain', offset(navona, x, 0))),
  voice('cafe', offset(navona, 48, 20)), voice('cafe', offset(navona, -125, -19)),
  voice('cafe', offset(navona, -92, -20)), voice('cafe', offset(navona, -100, 20)),
  voice('cafe', offset(navona, -59, 20)), voice('cafe', offset(navona, -25, 19)),
  voice('cafe', offset(navona, -45, -20)), voice('bells', offset(navona, 21, -44)),
  voice('fountain', offset(pantheon, 72, 0)), voice('cafe', offset(pantheon, 76, 21)), voice('cafe', offset(pantheon, 63, -17)),
  voice('birds', offset(pantheon, -30, 20)), voice('traffic', [-391, 2272]),
  voice('fountain', offset(trevi, 0, 8)), voice('cafe', offset(trevi, -30, 24)),
  voice('bells', offset(trevi, -82, 46)), voice('traffic', offset(venezia, 120, 39)),
  voice('birds', offset(venezia, 39, -16)), voice('pines', offset(venezia, -86, -10)),
  voice('ruins', offset(palatine, 381, -151)), voice('birds', offset(palatine, 248, 87)),
  voice('pines', offset(palatine, 32, -20)), voice('pines', offset(palatine, -68, 81)),
  voice('ruins', offset(colosseum, 12, -32)), voice('birds', offset(colosseum, 36, -82)),
  voice('traffic', offset(colosseum, -38, 154)), voice('pines', offset(constantine, 12, 5)),
];
