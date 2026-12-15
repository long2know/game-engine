import * as THREE from 'three';
import type { TileLoader } from './surfaces';
import portico from './surfaces/portico.webp';
import pasce from './surfaces/pasce.webp';
import navicella from './surfaces/navicella.webp';
import filarete from './surfaces/filarete.webp';
import charlemagne from './surfaces/8645438.webp';
import constantine from './surfaces/77369023.webp';
import nozze from './gallery/nozze.webp';
import uscita from './gallery/uscita.webp';

export async function loadArt(tile: TileLoader) {
  const [stucco, flock, boat, doors, carlo, costantino, wedding, portal] = await Promise.all([
    tile(portico, true), tile(pasce, true), tile(navicella, true), tile(filarete, true),
    tile(charlemagne, true), tile(constantine, true), tile(nozze, true), tile(uscita, true),
  ]);
  stucco.wrapS = THREE.MirroredRepeatWrapping;
  boat.userData.caption = 'Navicella / Francesco Berretta after Giotto, 1628';
  flock.userData.caption = 'Pasce oves meas / Gian Lorenzo Bernini';
  doors.userData.caption = 'Bronze door details / Filarete, 1433-1445';
  carlo.userData.caption = 'Charlemagne / Agostino Cornacchini, 1725';
  costantino.userData.caption = 'The Vision of Constantine / Gian Lorenzo Bernini, 1670';
  wedding.userData.caption = 'Aldobrandini Wedding / Roman wall painting, Augustan period';
  portal.userData.caption = 'Raphael and Michelangelo / former entrance, 1932';
  return { stucco, flock, boat, doors, carlo, costantino, wedding, portal };
}
