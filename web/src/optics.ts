import { RepeatWrapping, SRGBColorSpace, TextureLoader, type PerspectiveCamera } from 'three';
import type { Diagnostics, RenderContext } from './scene';
import { loadLightmaps } from './optics-lightmap';
import { createWater } from './optics-water';

export async function createOptics(ctx: RenderContext) {
  const [lightmaps, tileDetail] = await Promise.all([
    loadLightmaps(ctx),
    new TextureLoader().loadAsync(new URL('materials/tile.webp', ctx.baseUrl).href),
  ]);
  tileDetail.colorSpace = SRGBColorSpace;
  tileDetail.wrapS = tileDetail.wrapT = RepeatWrapping;
  tileDetail.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
  const water = createWater(ctx, lightmaps, tileDetail);
  const rail = [...ctx.objects].filter(([id]) => id.startsWith('rail-'))
    .map(([, mesh]) => ({ mesh, baseY: mesh.position.y }));
  for (const { mesh } of rail) mesh.castShadow = true;
  ctx.objects.get('rim-south')!.receiveShadow = true;
  let railLift = 0;
  return {
    installLighting: lightmaps.install,
    get level() { return water.level; },
    get inletFlow() { return water.inletFlow; },
    update(_camera: PerspectiveCamera, seconds: number, pumpOn: boolean, d: Diagnostics, fill = Number(pumpOn)): void {
      lightmaps.update(d.bake, d.gi);
      if (d.railLift !== railLift) {
        for (const { mesh, baseY } of rail) mesh.position.y = baseY + d.railLift;
        ctx.sun.shadow.needsUpdate = true;
        ctx.renderer.shadowMap.needsUpdate = true;
        railLift = d.railLift;
      }
      water.update(seconds, pumpOn, d, fill);
    },
  };
}
