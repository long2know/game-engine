import * as THREE from 'three';
import { loadChapelArt } from './chapel-art';

export interface Frescoes {
  altar: THREE.Texture;
  sides: THREE.Texture[];
  vault: THREE.Texture;
  registers: THREE.Texture;
}

// File IDs are stable Wikimedia Commons page IDs. The game only loads local, hashed textures.
const paintings = import.meta.glob<string>('./frescoes/*.webp', { eager: true, query: '?url', import: 'default' });
type Painting = [id: number, title: string];
const walls: Painting[] = [
  [3828361, 'Journey of Moses into Egypt'], [15460973, 'Trials of Moses'], [4539476, 'Crossing of the Red Sea'],
  [5008635, 'Descent from Mount Sinai'], [6889466, 'Punishment of Korah'], [6725054, 'Testament and Death of Moses'],
  [3828358, 'Baptism of Christ'], [16002985, 'Temptations of Christ'], [6636269, 'Calling of the Apostles'],
  [4539495, 'Sermon on the Mount'], [38902703, 'Delivery of the Keys'], [4539502, 'The Last Supper'],
];

export async function loadFrescoes(high: boolean): Promise<Frescoes> {
  const loader = new THREE.TextureLoader();
  async function paint([id, title]: Painting, credit: string) {
    const url = paintings[`./frescoes/${id}.webp`];
    if (!url) throw new Error(`Missing fresco ${id}.`);
    const map = await loader.loadAsync(url).catch(cause => {
      throw new Error(`Could not load fresco ${id}.`, { cause });
    });
    map.name = title;
    map.userData.caption = `${title} / ${credit}`;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = high ? 8 : 2;
    return map;
  }
  const [altar, sides, registers] = await Promise.all([
    paint([16143987, 'The Last Judgment'], 'Michelangelo, 1536-1541'),
    Promise.all(walls.map((item, i) => paint(item, `${i < 6 ? 'Stories of Moses' : 'Life of Christ'}, 1481-1482`))),
    loadChapelArt(high),
  ]);
  return { altar, sides, ...registers };
}
