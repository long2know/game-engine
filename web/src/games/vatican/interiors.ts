import type * as THREE from 'three';
import { position, type Studio } from './art';
import { buildBasilica } from './basilica';
import { buildBorgo } from './borgo-walk';
import { buildChapel } from './chapel';
import { loadFrescoes } from './fresco';
import { polishedFloor } from './marble';
import { buildMuseums } from './museums';
import { buildSpiral } from './museums-spiral';
import { buildTransfers } from './museums-transfers';
import { workshop } from './piazza-stone';
import { narthex } from './portico';
import { chapel, churchScale, level, portico } from './route';
import { loadVaticanSurfaces, type CommonSurfaces } from './surfaces';

export async function buildVatican(studio: Studio, common: CommonSurfaces, camera: THREE.PerspectiveCamera,
  hdr: boolean, progress: (message: string) => Promise<void>) {
  const [murals, details] = await Promise.all([loadFrescoes(studio.high), loadVaticanSurfaces(studio.high)]);
  const surfaces = { ...common, ...details };
  studio.solid('Nave and portico floor', [0, -.25, (portico - 184) / 2], [88, .5, portico + 184]);
  studio.solid('Chapel floor', [chapel.axis, level.first - .25, chapel.door - chapel.length / 2], [13, .5, chapel.length + .6]);
  const atrium = workshop(studio);
  narthex(atrium, surfaces);
  atrium.b.finish(studio.root, 'San Pietro / Portico');
  buildBorgo(position(studio, [0, level.street, 0]), surfaces);
  await progress('Raising the dome...');
  await buildBasilica(position(studio, [0, 0, 0], churchScale, 133.3 / 78));
  await progress('Opening the museum galleries...');
  await Promise.all([buildMuseums(studio, surfaces), buildTransfers(studio, surfaces)]);
  buildSpiral(studio);
  await progress('Lighting the chapel...');
  buildChapel(position(studio, [chapel.axis - 49, level.first, chapel.door + 96.45]), murals);
  return hdr ? polishedFloor(studio.root, camera) : undefined;
}
