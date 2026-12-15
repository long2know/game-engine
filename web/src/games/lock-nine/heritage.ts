import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { SurfaceDetail } from '../../dressing-materials';
import type { Diagnostics, RenderContext } from '../../scene';
import { addHeritageAir } from './heritage-air';
import { addGardenDoors } from './heritage-doors';
import { dressBaths, dressGallery, dressWash } from './heritage-dressing';
import { addCourtFountain } from './heritage-fountain';
import { addFanlights, makeFanlight } from './heritage-glass';
import { heritageDaylight, type HeritageProbes } from './heritage-lighting';
import { heritageMaterials } from './heritage-materials';
import { addHeritageVista } from './heritage-vista';
import { createHeritageWater } from './heritage-water';
import { baths, gallery, gardenDoors, heritageRooms, type HeritagePart, type HeritageRoom } from './heritage-layout';

export { outdoorWalk, falls } from './heritage-vista';

export interface HeritageLight {
  probes: HeritageProbes;
  detail: SurfaceDetail;
}

export function addHeritage(ctx: RenderContext, camera: THREE.PerspectiveCamera, parts: readonly HeritagePart[],
  light?: HeritageLight) {
  const parent = new THREE.Group();
  parent.name = 'Lock Nine / canal heritage trail';
  const batches = {
    gallery: new DressingBatch(), baths: new DressingBatch(), wash: new DressingBatch(), link: new DressingBatch(),
  } satisfies Record<HeritageRoom, DressingBatch>;
  function assemble() {
    for (const room of heritageRooms) batches[room].finish(parent, `Heritage / ${room}`);
  }
  if (!light) {
    const gray = new THREE.MeshStandardMaterial({ color: '#b3aaa0', roughness: .88 });
    for (const p of parts) if (p.visible !== false) batches[p.room].box(gray, p.at, p.size);
    for (const [room, { left, right, near, far, height }] of [['gallery', gallery], ['baths', baths]] as const) {
      batches[room].box(gray, [(left + right) / 2, height + .09, (near + far) / 2], [right - left, .18, far - near]);
    }
    assemble();
    ctx.world.add(parent);
    return null;
  }
  const daylight = heritageDaylight(ctx, parts, light.probes);
  const pane = makeFanlight();
  const m = heritageMaterials(ctx, light.detail, pane, daylight);
  for (const p of parts) {
    if (p.visible === false) continue;
    batches[p.room].box(m.make(p.room, p.material), p.at, p.size);
    // The two sides of this shared partition sample different rooms.
    if (p.id.startsWith('heritage-baths-north-')) {
      const [x, y, z] = p.at, [width, height, depth] = p.size;
      const left = Math.max(gallery.left, x - width / 2), right = Math.min(gallery.right, x + width / 2);
      if (right > left) batches.gallery.plane(m.make('gallery', 'plaster'),
        [(left + right) / 2, y, z - depth / 2 - .004], [right - left, height], Math.PI);
    }
  }
  dressGallery(batches.gallery, m);
  dressBaths(batches.baths, m);
  dressWash(batches.wash, batches.link, m);
  assemble();
  daylight.capture(parent);
  const updateDoors = addGardenDoors(parent, m);
  const updateFountain = addCourtFountain(parent, new THREE.Vector3(...ctx.scene.sun.toSun).normalize());
  addFanlights(parent, pane);
  const updateVista = addHeritageVista(ctx, parent);
  const updateAir = addHeritageAir(ctx, pane);
  ctx.world.add(parent);
  return {
    water: createHeritageWater(ctx, camera, pane, light, m), soles: m.soles,
    update(seconds: number, diagnostics: Diagnostics, reduced: boolean, doors: readonly number[]) {
      const phase = diagnostics.phase ?? (diagnostics.flat ? 0 : null);
      const time = phase ?? (reduced ? 0 : seconds);
      const flow = phase ?? (reduced ? .5 * seconds : seconds);
      updateDoors(doors);
      updateFountain(flow);
      updateAir(time, doors[0]);
      updateVista(time, flow, diagnostics.reflect, doors[gardenDoors.length]);
      m.update(time, diagnostics.gi, doors);
    },
  };
}
