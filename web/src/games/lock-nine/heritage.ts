import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { RenderContext, SceneFile, Stage } from '../../scene';
import { addHeritageAir } from './heritage-air';
import { dressBaths, dressGallery, dressWash } from './heritage-dressing';
import { heritageMaterials } from './heritage-materials';
import { addHeritageVista } from './heritage-vista';
import {
  baths, gallery, galleryEntry, heritageParts, heritagePoses, type HeritagePart, type HeritageRoom,
} from './heritage-layout';

export function composeWalk(scene: SceneFile, startInGallery: boolean) {
  const parts = heritageParts();
  const walk = {
    ...scene,
    entrance: startInGallery ? galleryEntry.id : scene.entrance,
    poses: scene.poses.concat(heritagePoses),
    objects: scene.objects.concat(parts),
  };
  return { walk, parts };
}

export function addHeritage(ctx: RenderContext, parts: readonly HeritagePart[], stage: Stage) {
  const parent = new THREE.Group();
  parent.name = 'Lock Nine / canal heritage trail';
  const m = heritageMaterials(ctx);
  const batches = {
    gallery: new DressingBatch(), baths: new DressingBatch(), wash: new DressingBatch(), link: new DressingBatch(),
  } satisfies Record<HeritageRoom, DressingBatch>;
  const gray = new THREE.MeshStandardMaterial({ color: '#b3aaa0', roughness: .88 });
  let updateAir: ((time: number) => void) | null = null;
  let updateVista: ((time: number) => void) | null = null;
  for (const p of parts) {
    if (p.visible === false) continue;
    batches[p.room].box(stage === 'dressed' ? m.make(p.room, p.material) : gray, p.at, p.size);
  }
  if (stage === 'dressed') {
    dressGallery(batches.gallery, m);
    dressBaths(batches.baths, m);
    dressWash(batches.wash, batches.link, m);
    updateVista = addHeritageVista(ctx, parent);
    updateAir = addHeritageAir(ctx);
  } else {
    for (const [room, { left, right, near, far, height }] of [['gallery', gallery], ['baths', baths]] as const) {
      batches[room].box(gray, [(left + right) / 2, height + .09, (near + far) / 2], [right - left, .18, far - near]);
    }
  }
  for (const room of ['gallery', 'baths', 'wash', 'link'] as const) {
    batches[room].finish(parent, `Heritage / ${room}`);
  }
  ctx.world.add(parent);
  return {
    update(time: number, gi: boolean) {
      updateAir?.(time);
      updateVista?.(time);
      m.update(time, gi);
    },
  };
}
