import * as THREE from 'three';
import concreteUrl from '../../public/materials/concrete.webp';
import { meanAlbedo } from '../dressing-materials';
import { brush } from '../games/vatican/art';
import { streetPanorama } from '../games/vatican/rome/car-paint';
import gravelUrl from '../games/vatican/rome/forum/breccia.webp';
import brickUrl from '../games/vatican/rome/forum/laterizio.webp';
import pineUrl from '../games/vatican/rome/forum/pino.webp';
import grassUrl from '../games/vatican/rome/forum/prato.webp';
import { needles, treeSurfaces } from '../games/vatican/rome/tree-surfaces';
import streetUrl from '../games/vatican/surfaces/borgo.webp';
import plasterUrl from '../games/vatican/surfaces/lime.webp';
import pavingUrl from '../games/vatican/surfaces/sampietrini.webp';
import skyUrl from '../games/vatican/surfaces/sky.webp';

/** One host owns the decoded surfaces; materials and nursery batches borrow them. */
export async function loadOutdoorAssets(high: boolean, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const loader = new THREE.TextureLoader();
  const owned = new Set<THREE.Texture | THREE.Material>();
  function dispose() {
    for (const resource of owned) resource.dispose();
    owned.clear();
  }
  function tile(name: string, url: string, color = true) {
    return new Promise<THREE.Texture<HTMLImageElement>>((resolve, reject) => {
      const map = loader.load(url, resolve, undefined, () => reject(new Error(`Cannot decode Outdoor ${name}.`)));
      // Register before decode so a failing sibling cannot orphan a late texture.
      owned.add(map);
      map.name = `Outdoor / ${name}`;
      if (color) map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      if (url !== skyUrl) map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = high ? 8 : 2;
    });
  }
  try {
    const [sky, street, grass, gravel, brick, concrete, plaster, paving, pine] = await Promise.all([
      tile('sky', skyUrl), tile('Borgo', streetUrl), tile('prato', grassUrl), tile('breccia', gravelUrl),
      tile('laterizio', brickUrl), tile('W1 concrete', concreteUrl), tile('lime', plasterUrl, false),
      tile('sampietrini', pavingUrl), tile('pino', pineUrl),
    ]);
    signal?.throwIfAborted();
    const { wood, alphaMap } = await treeSurfaces(high);
    owned.add(wood);
    owned.add(wood.map!);
    owned.add(alphaMap);
    const leaves = needles(pine, alphaMap);
    owned.add(leaves);
    signal?.throwIfAborted();
    function setQuality(nextHigh: boolean) {
      if (high === nextHigh) return;
      high = nextHigh;
      for (const texture of [sky, street, grass, gravel, brick, concrete, plaster, paving, pine]) {
        texture.anisotropy = high ? 8 : 2;
        texture.needsUpdate = true;
      }
      wood.bumpMap = high ? wood.map : null;
      wood.needsUpdate = true;
    }
    const concreteGain = meanAlbedo(concrete);
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    streetPanorama(brush(canvas), street.image);
    const horizon = new THREE.CanvasTexture(canvas);
    owned.add(horizon);
    horizon.colorSpace = THREE.SRGBColorSpace;
    horizon.wrapS = THREE.RepeatWrapping;
    horizon.flipY = false;
    return { sky, street, horizon, grass, gravel, brick, concrete, concreteGain, plaster, paving, wood, leaves,
      setQuality, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

export type OutdoorAssets = Awaited<ReturnType<typeof loadOutdoorAssets>>;
