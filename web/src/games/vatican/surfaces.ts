import * as THREE from 'three';
import { loadCrowd } from './rome/crowd';
import sky from './surfaces/sky.webp';
import lime from './surfaces/lime.webp';
import calcite from './surfaces/calcite.webp';
import granite from './surfaces/granite.webp';
import setts from './surfaces/sampietrini.webp';
import relief from './surfaces/sett-height.webp';
import eagle from './surfaces/eagle.webp';
import colonnade from './surfaces/colonnade.webp';
import palace from './surfaces/apostolic-palace.webp';
import borgo from './surfaces/borgo.webp';
import skin from './surfaces/portraits.webp';

function tileLoader(high: boolean) {
  const loader = new THREE.TextureLoader();
  return async (url: string, color = false) => {
    const texture = await loader.loadAsync(url).catch(cause => {
      throw new Error(`Could not load ${url.split('/').pop()}.`, { cause });
    });
    texture.name = url;
    texture.anisotropy = high ? 8 : 2;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
}

export type TileLoader = ReturnType<typeof tileLoader>;

// Both districts include the outdoor piazza and the opening of the avenue.
export async function loadCommonSurfaces(high: boolean) {
  const tile = tileLoader(high);
  const [clouds, plaster, marble, crystal, paving, depth, bronze, saints, windows, street, portraits, crowd] = await Promise.all([
    tile(sky, true), tile(lime), tile(calcite), tile(granite), tile(setts, true), tile(relief),
    tile(eagle, true), tile(colonnade, true), tile(palace, true), tile(borgo, true), tile(skin), loadCrowd(tile, high),
  ]);
  for (const map of [plaster, marble, crystal, paving, depth]) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  crowd.atlas.anisotropy = crowd.relief.anisotropy = high ? 8 : 6;
  paving.anisotropy = depth.anisotropy = high ? 12 : 10;
  clouds.wrapS = THREE.RepeatWrapping;
  return { clouds, plaster, marble, crystal, paving, depth, bronze, saints, windows, street, portraits, crowd };
}

export async function loadVaticanSurfaces(high: boolean) {
  const { loadArt } = await import('./vatican-surfaces');
  return loadArt(tileLoader(high));
}

export type CommonSurfaces = Awaited<ReturnType<typeof loadCommonSurfaces>>;
export type VaticanSurfaces = Awaited<ReturnType<typeof loadVaticanSurfaces>>;
export type Surfaces = CommonSurfaces & VaticanSurfaces;
