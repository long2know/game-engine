import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import romeIcon from '../../hosting/share/rome.png?url&no-inline';
import vaticanIcon from '../../hosting/share/vatican.png?url&no-inline';
import { titleAssetBase } from '../../hosting/title-entry';
import type { PlacedObject } from '../../scene';
import { createStudio, position } from './art';
import { loadTown, type Town } from './rome/plan';
import type { rearViews } from './rome/rear-views';
import type { buildTraffic } from './rome/traffic';
import type { Network } from './rome/transit/schedule';
import type { buildService } from './rome/transit/service';
import type { Footpaths } from './visitors';
import { scooter, type Ride } from './ride';
import { city, districtAt, level, stops, views } from './route';
import type { CommonSurfaces } from './surfaces';
import { avenueVista, vaticanSkyline } from './vistas';

export type District = ReturnType<typeof districtAt>;
export const districts = {
  vatican: {
    name: 'Vatican City', title: 'Vatican City | A Walk in Rome', icon: vaticanIcon, entrance: stops[0],
    warm: [...stops, views.find(p => p.id === 'spiral')!],
  },
  rome: {
    name: 'Rome', title: 'Rome | A Walk Through the Eternal City', icon: romeIcon, entrance: city.stops[0],
    warm: city.stops,
  },
};

export function address(id: District, stop = '') {
  const url = new URL(`../${id}/`, titleAssetBase());
  url.search = location.search;
  url.hash = stop;
  // Chrome re-resolves relative favicons on replaceState. Use the original
  // bundle's URL for the new district before changing the document address.
  if (document.documentElement.dataset.district !== id) {
    for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="icon"],link[rel="apple-touch-icon"]'))
      link.href = districts[id].icon;
  }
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
  horizon?: { skyline: THREE.Texture; grid: THREE.Vector4; lights: THREE.Vector4[] };
  people?: Footpaths;
  traffic?: Awaited<ReturnType<typeof buildTraffic>>;
  transit?: ReturnType<typeof buildService>;
  navigate?: ReturnType<typeof import('./rome/navigation').createNavigation>;
  mirrors?: ReturnType<typeof rearViews>;
  beyond?: { vista: THREE.Group; build: () => Promise<Scenery> };
  update?: (camera: THREE.PerspectiveCamera, seconds: number, frame?: readonly number[], reduced?: boolean, ride?: Ride,
    dusk?: boolean) => void;
  canPark?: (x: number, z: number) => boolean;
}

export async function buildDistrict(id: District, common: CommonSurfaces, piazza: PlacedObject[],
  camera: THREE.PerspectiveCamera, high: boolean, floatingPoint: boolean, progress: (message: string) => Promise<void>,
  pause?: () => Promise<void>): Promise<Scenery> {
  const { studio, objects } = createStudio(high);
  const hdr = high && floatingPoint;
  const contract = {
    version: 1, zone: 'vatican', rules: 'exploration', units: 'meters', entrance: districts[id].entrance.id, poses: views,
  };
  let town: Town | undefined, update: Scenery['update'], canPark: Scenery['canPark'];
  let people: Footpaths | undefined, traffic: Scenery['traffic'];
  let mirrors: Scenery['mirrors'];
  let horizon: Scenery['horizon'];
  let network: Network | undefined, transit: Scenery['transit'];
  let navigate: Scenery['navigate'];
  let beyond: Scenery['beyond'];
  if (id === 'rome') {
    await progress('Laying out the streets of Rome...');
    const [{ buildCity, buildAvenue }, plan] = await Promise.all([import('./rome/city'), loadTown()]);
    vaticanSkyline(studio);
    await pause?.();
    const street = position(studio, [0, level.street, 0]);
    const avenue = await buildAvenue(street, common, plan, piazza, objects, hdr, pause);
    ({ town, traffic, mirrors, network, horizon } = avenue);
    if (pause) {
      const proxy = createStudio(high).studio;
      avenueVista(proxy, common, true);
      studio.root.add(proxy.root);
      update = avenue.update;
      people = avenue.people;
      canPark = avenue.street.open;
      beyond = {
        vista: proxy.root,
        async build() {
          const far = createStudio(high);
          const city = await buildCity(position(far.studio, [0, level.street, 0]), common, avenue,
            floatingPoint, [...piazza, ...objects], far.objects, pause);
          await pause();
          const collision = JSON.stringify({ ...contract, objects: far.objects, population: city.people.population() });
          return { id, root: far.studio.root, collision, ...city };
        },
      };
    } else {
      ({ update, people, canPark, transit, navigate } = await buildCity(street, common, avenue, floatingPoint, piazza, objects));
    }
  } else {
    const { buildVatican } = await import('./interiors');
    avenueVista(studio, common);
    update = await buildVatican(studio, common, camera, hdr, progress);
  }
  await pause?.();
  // Keep the original replay zone and start poses across both sides of the shared pavement.
  const grid = town?.terrain;
  const collision = JSON.stringify({
    ...contract, objects: [...piazza, ...objects],
    terrain: grid && (beyond
      ? { ...grid, heights: [], detail: grid.detail && { ...grid.detail, offsets: {} } }
      : { ...grid, heights: grid.heights.map(h => h + level.street) }),
    scooter: town && scooter,
    traffic: traffic?.lanes,
    transit: network && {
      start: network.start, stops: network.stops,
      lines: network.lines.map(({ kind, stops, calls, path, runs, turnaround }) => ({ kind, stops, calls, path, runs, turnaround })),
    },
    parking: traffic?.parking,
    population: people?.population(),
  });
  return { id, root: studio.root, collision, town, horizon, update, people, traffic, mirrors, transit, navigate, canPark, beyond };
}

export function releaseDistrict({ root, mirrors }: Pick<Scenery, 'root' | 'mirrors'>, common: CommonSurfaces) {
  mirrors?.dispose();
  const meshes = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  const { crowd, ...tiles } = common;
  const textures = new Set([...Object.values(tiles), crowd.atlas, crowd.relief]);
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
