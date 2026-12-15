import type * as THREE from 'three';
import adriatico from './gallery/adriatico.webp';
import tirreno from './gallery/tirreno.webp';
import porti from './gallery/porti.webp';
import { reproduction, type Rect } from './museums-paint';

// Danti's series starts at the south end, opposite visitor flow. Looking south,
// the Alps and Adriatic are on the right, the Belvedere and Tyrrhenian on the left.
const gardens = [
  'Italia antiqua', 'Pedemontium et Monsferratus', 'Mediolanensis ducatus', 'Transpadana Venetorum ditio',
  'Forum Iulii', 'Mantuae ducatus', 'Placentiae et Parmae ducatus', 'Ferrariae ducatus',
  'Bononiensis ditio', 'Flaminia', 'Urbini ducatus', 'Picenum',
  'Anconitanus ager', 'Aprutium', 'Apulia', 'Salentina Hydrunti terra',
];
const belvedere = [
  'Italia nova', 'Liguria (detail)', 'Etruria', 'Perusinus ac Tifernas',
  'Umbria', 'Patrimonium Sancti Petri', 'Latium et Sabina', 'Campania',
  'Principatus Salerni', 'Lucania', 'Calabria citerior', 'Calabria ulterior',
  'Corsica', 'Sardinia', 'Sicilia', 'Avenionensis ditio et Venaisinus comitatus',
];
const ports = [
  'Venetiae civitas', 'Genua', 'Civitas Vetus', 'Ancona',
  'Tremitae insulae', 'Malta', 'Corcyra · Battle of Lepanto', 'Ilva · Portus and Etruria (details)',
];

// Four pixels of bleed surround every photograph before mipmap generation.
export const chartRect = (i: number): Rect => [i % 4 * 704 + 4, Math.floor(i / 4) * 544 + 4, 696, 536];
export const portRect = (i: number): Rect => [i * 256 + 4, 4, 248, 600];
export const detail = {
  arms: [4, 612, 1208, 600], soffit: [1220, 612, 112, 600], grisaille: [1340, 612, 112, 600],
  jamb: [1460, 612, 120, 600], figures: [1588, 612, 240, 600],
  urban: [1836, 612, 208, 336], history: [1836, 956, 208, 256],
  cornice: [4, 1220, 1016, 184], dado: [1028, 1220, 1016, 184],
} satisfies Record<string, Rect>;

export async function cartography(high: boolean) {
  const [west, east, ends] = await Promise.all([
    reproduction(adriatico, 'Carte · Adriatico', high),
    reproduction(tirreno, 'Carte · Tirreno', high),
    reproduction(porti, 'Carte · Porti e isole', high),
  ]);
  const caption = (name: string) => `Gallery of Maps / ${name} · Egnazio Danti, 1580–83`;
  for (const [atlas, titles] of [[west, gardens], [east, belvedere]] as const) {
    atlas.material.map!.userData.caption = (uv: THREE.Vector2) =>
      caption(titles[4 * Math.floor(4 * (1 - uv.y)) + Math.floor(4 * uv.x)]);
  }
  ends.material.map!.userData.caption = (uv: THREE.Vector2) => {
    const y = (1 - uv.y) * 1536;
    if (y < 608) return caption(ports[Math.floor(8 * uv.x)]);
    if (y < 952 && uv.x * 2048 > 1832) return 'Urban VIII · Barberini arms and restoration inscription';
    return y < 1216 && uv.x * 2048 < 1216 ? 'Gregory XIII · Boncompagni arms' : '';
  };
  return { west, east, ends };
}

export type Cartography = Awaited<ReturnType<typeof cartography>>;
