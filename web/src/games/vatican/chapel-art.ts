import * as THREE from 'three';
import vaultUrl from './chapel-art/vault.webp';
import registersUrl from './chapel-art/registers.webp';

const stories = [
  'Separation of Light from Darkness', 'Creation of the Sun, Moon and Plants', 'Separation of Land and Water',
  'Creation of Adam', 'Creation of Eve', 'Fall and Expulsion from Eden', 'Sacrifice of Noah', 'The Flood',
  'Drunkenness of Noah',
];
const seers = [
  ['Jeremiah', 'Persian Sibyl', 'Ezekiel', 'Erythraean Sibyl', 'Joel'],
  ['Libyan Sibyl', 'Daniel', 'Cumaean Sibyl', 'Isaiah', 'Delphic Sibyl'],
];
const lunettes = [
  'Amminadab', 'Salmon, Boaz and Obed', 'Rehoboam and Abijah', 'Uzziah, Jotham and Ahaz',
  'Zerubbabel, Abiud and Eliakim', 'Achim and Eliud', 'Nahshon', 'Jesse, David and Solomon',
  'Asa, Jehoshaphat and Joram', 'Hezekiah, Manasseh and Amon', 'Josiah, Jechoniah and Shealtiel',
  'Azor and Zadok', 'Eleazar and Matthan', 'Jacob and Joseph',
];

// The rectified plate runs from the altar (v=0) to the entrance (v=1).
// Place the caption boundaries in its painted coordinates, not in world space.
function subject(uv: THREE.Vector2) {
  const bay = uv.y * 6, side = uv.x < .5 ? 0 : 1, arc = Math.abs(2 * uv.x - 1);
  const end = Math.min(bay, 6 - bay);
  if (end < .68) {
    if (arc < .16 + .28 * end) return bay < 3 ? 'Jonah' : 'Zechariah';
    return bay < 3 ? ['Punishment of Haman', 'Brazen Serpent'][side] : ['David and Goliath', 'Judith and Holofernes'][side];
  }
  if (arc < .32) {
    const i = Math.round(2 * (bay - 1)), wide = i % 2 === 1;
    if (stories[i] && arc < (wide ? .28 : .136) && Math.abs(bay - 1 - i / 2) < (wide ? .205 : .128))
      return stories[i];
    return 'Ignudi and medallions';
  }
  const seat = Math.round(bay);
  if (Math.abs(seat - bay) < .35 - .24 * arc) return seers[side][seat - 1];
  return 'Ancestors of Christ · Spandrels';
}

// The upper four rows are full-size lunettes and entrance histories. The last
// row packs ten portraits and smaller details, with six pixels of bleed.
const details = {
  pope: [0, 120], drapery: [1200, 256], foreground: [1712, 512], pilaster: [2224, 64], zechariah: [2416, 144],
};
export type Detail = keyof typeof details;

function registersCaption(uv: THREE.Vector2) {
  const i = Math.floor((1 - uv.y) * 5) * 4 + Math.floor(4 * uv.x);
  if (i < 14) return `${lunettes[i]} / Michelangelo, 1508-1512`;
  if (i === 14) return 'Resurrection of Christ / Hendrick van den Broeck, 1572-1585';
  if (i === 15) return 'Dispute over the Body of Moses / Matteo da Lecce, 1572-1585';
  const x = uv.x * 2560;
  if (x < details.drapery[0]) return 'Portraits of the Popes / 15th century';
  if (x < details.foreground[0]) return 'Painted draperies / 15th century';
  if (x < details.pilaster[0]) return 'The Last Judgment / Michelangelo, 1536-1541';
  return x >= details.zechariah[0] ? 'Zechariah / Michelangelo, 1508-1512' : '';
}

export function register(i: number | Detail, slot = 0): [number, number, number, number] {
  const [x, w] = typeof i === 'number' ? [640 * (i % 4), 640] : details[i];
  const row = typeof i === 'number' ? Math.floor(i / 4) : 4;
  return [(x + slot * w + 6) / 2560, (368 * (4 - row) + 6) / 1840, (w - 12) / 2560, 356 / 1840];
}

export async function loadChapelArt(high: boolean) {
  const loader = new THREE.TextureLoader();
  async function plate(url: string, name: string, caption: (uv: THREE.Vector2) => string) {
    const map = await loader.loadAsync(url);
    // Decode alongside the other plates, not synchronously on the first
    // canvas draw of a brocade swatch while assembling the chapel.
    if (url === registersUrl) await map.image.decode();
    map.name = name;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = high ? 8 : 2;
    map.userData.caption = caption;
    return map;
  }
  const [vault, registers] = await Promise.all([
    plate(vaultUrl, 'Sistine Chapel ceiling', uv => `${subject(uv)} / Michelangelo, 1508-1512`),
    plate(registersUrl, 'Lunettes and wall registers', registersCaption),
  ]);
  return { vault, registers };
}
