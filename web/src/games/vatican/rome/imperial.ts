import type { Studio } from '../art';
import { colonna } from './imperial-column';
import { churches } from './imperial-domes';
import { east } from './imperial-east';
import { mercati } from './imperial-markets';
import { traiano } from './imperial-ruins';
import { Site, workshop } from './imperial-stone';
import { velia } from './imperial-velia';
import { grade, type Town } from './terrain';

// These three *entire* OSM outlines are monuments, not palazzi. Match the
// footprints rather than block indices (which change on every map rebuild).
function retain([, ...xy]: Town['blocks'][number]) {
  const within = (x: number, z: number, dx: number, dz: number) =>
    xy.every((value, i) => i % 2 ? Math.abs(value - z) < dz : Math.abs(value - x) < dx);
  return !within(-713.25, 2420.275, 4.2, 4.2) && !within(-686, 2373.3, 23.1, 14.2) &&
    !within(-965, 2672.4, 7.1, 9.3);
}

// Pass the returned plan to buildBlocks. All other mapped blocks, streets,
// heights and the original Town remain intact.
export function buildImperial(s: Studio, town: Town): Town {
  const x = -713.25, z = 2420.275;
  // The pedestal is the survey origin. U follows the long nave of Basilica
  // Ulpia to the NE; V points through the bronze doors to the SE.
  const forum = new Site(workshop(s, town), [x, grade(town.terrain, x, z), z], -.858, 'Colonna Traiana');
  colonna(forum);
  churches(forum);
  mercati(forum);
  traiano(forum);
  east(forum);
  velia(forum);
  return { ...town, blocks: town.blocks.filter(retain) };
}
