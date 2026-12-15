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

export function magnifier(root: THREE.Group) {
  const ray = new THREE.Raycaster(), center = new THREE.Vector2();
  const last = new THREE.Matrix4();
  let label = '';
  function readLabel() {
    // A grille, a jamb or a wall can hide the painting under the reticle.
    const hit = ray.intersectObject(root)[0];
    if (!hit?.uv || !(hit.object instanceof THREE.Mesh) || !(hit.object.material instanceof THREE.MeshStandardMaterial))
      return '';
    const caption: unknown = hit.object.material.map?.userData.caption;
    if (typeof caption === 'string') return caption;
    if (typeof caption === 'function') {
      const text: unknown = caption(hit.uv);
      if (typeof text !== 'string') throw new Error('Invalid artwork caption.');
      return text;
    }
    return '';
  }
  return (camera: THREE.PerspectiveCamera) => {
    camera.updateMatrixWorld();
    if (!last.equals(camera.matrixWorld)) {
      last.copy(camera.matrixWorld);
      ray.setFromCamera(center, camera);
      label = readLabel();
    }
    return label;
  };
}
