import type { Studio } from '../art';
import { workshop } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { agnese } from './navona-agnese';
import { rivers } from './navona-fiumi';
import { endGroups } from './navona-fontane';
import { basins, spacing, stadium } from './navona-paving';
import { aqueduct } from './navona-water';

// Original models. Plan, elevations and sculpture references (no embedded photographs):
// https://turismoroma.it/it/luoghi/piazza-navona
// https://turismoroma.it/it/luoghi/fontana-dei-quattro-fiumi
// https://turismoroma.it/it/luoghi/fontana-del-nettuno
// https://turismoroma.it/it/luoghi/fontana-del-moro
// https://turismoroma.it/it/luoghi/obelisco-agonale
// https://www.laboratorioroma.it/fontana-dei-fiumi.html
// https://www.laboratorioroma.it/fontana-del-moro.html
// https://www.laboratorioroma.it/fontana-del-nettuno.html
// https://www.walksinrome.com/the-agonalis-obelisk-piazza-navona-rome.html
// https://www.romaonline.net/la-guida-turistica-di-rol/monumenti/obelischi-e-stele/obelisco-agonale/
// https://www.santagneseinagone.org/ricostruzioni-e-architettura/
// https://turismoroma.it/it/luoghi/chiesa-di-santagnese-agone
export async function buildNavona(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const w = workshop(s), water = aqueduct(w, art);
  stadium(w, art);
  w.b.finish(s.root, 'Piazza Navona / Stadio di Domiziano');
  await pause?.();
  for (const x of [-spacing, 0, spacing]) {
    basins(w, water, x);
    if (x) endGroups(w, water, x);
    else await rivers(w, water, pause);
    const name = x < 0 ? 'Fontana del Moro' : x > 0 ? 'Fontana del Nettuno' : 'Fontana dei Quattro Fiumi';
    w.b.finish(s.root, `Piazza Navona / ${name}`);
    await pause?.();
  }
  await agnese(w, pause);
  w.b.finish(s.root, 'Piazza Navona / Sant’Agnese in Agone');
  return water.start();
}
