import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { titleAssetBase } from '../../hosting/title-entry';
import type { PlacedObject } from '../../scene';
import { createStudio, position } from './art';
import { loadTown, type Town } from './rome/plan';
import type { buildTraffic } from './rome/traffic';
import type { Footpaths } from './visitors';
import { scooter } from './ride';
import { city, districtAt, level, stops, views } from './route';
import type { CommonSurfaces } from './surfaces';
import { avenueVista, vaticanSkyline } from './vistas';

export type District = ReturnType<typeof districtAt>;
export const districts = {
  vatican: {
    name: 'Vatican City', title: 'Vatican City | A Walk in Rome', entrance: stops[0],
    warm: [...stops, views.find(p => p.id === 'spiral')!],
  },
  rome: {
    name: 'Rome', title: 'Rome | A Walk Through the Eternal City', entrance: city.stops[0],
    warm: city.stops,
  },
};

export function address(id: District, stop = '') {
  const url = new URL(`../${id}/`, titleAssetBase());
  url.search = location.search;
  url.hash = stop;
  if (url.href !== location.href) history.replaceState(history.state, '', url);
  document.documentElement.dataset.district = id;
  document.title = districts[id].title;
  document.querySelector('#view')!.setAttribute('aria-label', `Explore ${districts[id].name}`);
}

export function poseDistrict(id: string) {
  const pose = views.find(p => p.id === id);
  if (!pose) throw new Error(`Unknown walk start: ${id}.`);
  return districtAt(pose.eye[2]);
}

export interface Scenery {
  id: District;
  root: THREE.Group;
  collision: string;
  town?: Town;
  people?: Footpaths;
  traffic?: ReturnType<typeof buildTraffic>;
  update?: (camera: THREE.PerspectiveCamera, seconds: number, frame?: readonly number[], reduced?: boolean) => void;
  canPark?: (x: number, z: number) => boolean;
}

export async function buildDistrict(id: District, common: CommonSurfaces, piazza: PlacedObject[],
  camera: THREE.PerspectiveCamera, high: boolean, hdr: boolean, progress: (message: string) => Promise<void>): Promise<Scenery> {
  const { studio, objects } = createStudio(high);
  let town: Town | undefined, update: Scenery['update'], canPark: Scenery['canPark'];
  let people: Footpaths | undefined, traffic: Scenery['traffic'];
  if (id === 'rome') {
    await progress('Laying out the streets of Rome...');
    const [{ buildCity }, plan] = await Promise.all([import('./rome/city'), loadTown()]);
    vaticanSkyline(studio);
    ({ town, update, canPark, people, traffic } = await buildCity(position(studio, [0, level.street, 0]), common, plan, hdr, piazza, objects));
  } else {
    const { buildVatican } = await import('./interiors');
    avenueVista(studio, common);
    update = await buildVatican(studio, common, camera, hdr, progress);
  }
  // Keep the original replay zone and start poses across both sides of the shared pavement.
  const collision = JSON.stringify({
    version: 1, zone: 'vatican', rules: 'exploration', units: 'meters', entrance: districts[id].entrance.id,
    poses: views, objects: [...piazza, ...objects],
    terrain: town && { ...town.terrain, heights: town.terrain.heights.map(h => h + level.street) },
    scooter: town && scooter,
    traffic: traffic?.lanes,
  });
  return { id, root: studio.root, collision, town, update, people, traffic, canPark };
}

export function releaseDistrict({ root }: Scenery, common: CommonSurfaces) {
  const meshes = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>(Object.values(common));
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    meshes.add(node.geometry);
    if (node instanceof Reflector) { node.dispose(); return; }
    if (node instanceof THREE.InstancedMesh) node.dispose();
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
  });
  for (const geometry of meshes) geometry.dispose();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture && !textures.has(value)) {
        value.dispose();
        textures.add(value);
      }
    }
    material.dispose();
  }
}
