import * as THREE from 'three';
import sky from './surfaces/sky.webp';
import lime from './surfaces/lime.webp';
import calcite from './surfaces/calcite.webp';
import granite from './surfaces/granite.webp';
import setts from './surfaces/sampietrini.webp';
import relief from './surfaces/sett-height.webp';
import eagle from './surfaces/eagle.webp';
import portico from './surfaces/portico.webp';
import pasce from './surfaces/pasce.webp';
import navicella from './surfaces/navicella.webp';
import filarete from './surfaces/filarete.webp';
import palace from './surfaces/apostolic-palace.webp';
import charlemagne from './surfaces/8645438.webp';
import constantine from './surfaces/77369023.webp';
import colonnade from './surfaces/colonnade.webp';
import borgo from './surfaces/borgo.webp';
import nozze from './gallery/nozze.webp';
import uscita from './gallery/uscita.webp';

export async function loadSurfaces(high: boolean) {
  const loader = new THREE.TextureLoader();
  async function tile(url: string, color = false) {
    const texture = await loader.loadAsync(url).catch(cause => {
      throw new Error(`Could not load ${url.split('/').pop()}.`, { cause });
    });
    texture.name = url;
    texture.anisotropy = high ? 8 : 2;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const [clouds, plaster, marble, crystal, paving, depth, bronze, stucco, flock, boat, doors, windows,
    carlo, costantino, saints, street, wedding, portal] = await Promise.all([
    tile(sky, true), tile(lime), tile(calcite), tile(granite), tile(setts, true), tile(relief),
    tile(eagle, true), tile(portico, true), tile(pasce, true), tile(navicella, true),
    tile(filarete, true), tile(palace, true), tile(charlemagne, true), tile(constantine, true), tile(colonnade, true), tile(borgo, true),
    tile(nozze, true), tile(uscita, true),
  ]);
  for (const map of [plaster, marble, crystal, paving, depth]) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  clouds.wrapS = THREE.RepeatWrapping;
  stucco.wrapS = THREE.MirroredRepeatWrapping;
  boat.userData.caption = 'Navicella / Francesco Berretta after Giotto, 1628';
  flock.userData.caption = 'Pasce oves meas / Gian Lorenzo Bernini';
  doors.userData.caption = 'Bronze door details / Filarete, 1433-1445';
  carlo.userData.caption = 'Charlemagne / Agostino Cornacchini, 1725';
  costantino.userData.caption = 'The Vision of Constantine / Gian Lorenzo Bernini, 1670';
  wedding.userData.caption = 'Aldobrandini Wedding / Roman wall painting, Augustan period';
  portal.userData.caption = 'Raphael and Michelangelo / former entrance, 1932';
  return { clouds, plaster, marble, crystal, paving, depth, bronze, stucco, flock, boat, doors, windows,
    carlo, costantino, saints, street, wedding, portal };
}

export type Surfaces = Awaited<ReturnType<typeof loadSurfaces>>;
