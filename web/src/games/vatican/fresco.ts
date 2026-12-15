import * as THREE from 'three';

export interface Frescoes {
  altar: THREE.Texture;
  sides: THREE.Texture[];
  vault: THREE.Texture[];
  portraits: THREE.Texture[];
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
const ceiling: Painting[] = [
  [11426203, 'Separation of Light from Darkness'], [11421037, 'Creation of the Sun, Moon and Plants'],
  [11426210, 'Separation of Land and Water'], [16022922, 'Creation of Adam'], [11420987, 'Creation of Eve'],
  [11421186, 'Fall and Expulsion from Eden'], [11426185, 'Sacrifice of Noah'], [538315, 'The Flood'],
  [11421157, 'Drunkenness of Noah'],
];
const witnesses: Painting[] = [
  [11422424, 'Jeremiah'], [11422599, 'Cumaean Sibyl'], [11422259, 'Ezekiel'], [11426094, 'Erythraean Sibyl'],
  [11422460, 'Joel'], [11426106, 'Libyan Sibyl'], [11422228, 'Daniel'], [2137889, 'Persian Sibyl'],
  [11422365, 'Isaiah'], [11422620, 'Delphic Sibyl'],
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
  const michelangelo = (item: Painting) => paint(item, 'Michelangelo, 1508-1512');
  const [altar, sides, vault, portraits] = await Promise.all([
    paint([16143987, 'The Last Judgment'], 'Michelangelo, 1536-1541'),
    Promise.all(walls.map((item, i) => paint(item, `${i < 6 ? 'Stories of Moses' : 'Life of Christ'}, 1481-1482`))),
    Promise.all(ceiling.map(michelangelo)), Promise.all(witnesses.map(michelangelo)),
  ]);
  return { altar, sides, vault, portraits };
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
    if (!Array.isArray(caption)) return '';
    // Each map is cut from a two-column atlas; V increases upwards.
    const row = Math.floor((1 - hit.uv.y) * 7);
    return `Gallery of Maps / ${caption[2 * row + Math.floor(hit.uv.x * 2)]}`;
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
