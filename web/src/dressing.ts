import * as THREE from 'three';
import { easedLightmappedBox, replaceVisibleShell } from './dressing-geometry';
import { loadDressingMaterials, meterUvs } from './dressing-materials';
import { dressPump, type ShopFinishes } from './dressing-machine';
import { dressArchitecture, dressService } from './dressing-room';
import type { RenderContext } from './scene';

function bendRail(ctx: RenderContext) {
  const bar = ctx.objects.get('rail-crossbar')!;
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.321, -.018, 0), new THREE.Vector3(-.294, 0, 0),
    new THREE.Vector3(-.188, 0, 0), new THREE.Vector3(-.027, -.051, -.037),
    new THREE.Vector3(.076, -.076, -.053), new THREE.Vector3(.151, -.049, -.035),
    new THREE.Vector3(.296, 0, 0), new THREE.Vector3(.319, -.013, 0),
  ]);
  replaceVisibleShell(bar, new THREE.TubeGeometry(path, 32, .0245, 14, false));
  for (const id of ['rail-tube', 'rail-other-tube']) {
    replaceVisibleShell(ctx.objects.get(id)!, new THREE.CylinderGeometry(.0218, .0218, .755, 14));
  }
}

export async function dressRoom(ctx: RenderContext): Promise<void> {
  const { treat, inspection } = await loadDressingMaterials(ctx);
  const standard = (name: string, color: number, roughness: number, metalness = 0) =>
    new THREE.MeshStandardMaterial({ name, color, roughness, metalness });
  const metals: ShopFinishes = {
    enamel: treat(standard('Petrol vitreous enamel', 0x387c8f, .43, .14),
      { finish: 'paint', family: 'paint', grain: .69, fill: .81 }),
    iron: treat(standard('Phosphated cast iron', 0x535b54, .74, .22),
      { finish: 'metal', family: 'concrete', grain: .47, fill: .39 }),
    steel: treat(standard('Oiled steel and fixings', 0x8d8980, .56, .26),
      { finish: 'metal', family: 'concrete', grain: .38, fill: .47 }),
    brass: treat(standard('Worn brass', 0xa48960, .46, .23),
      { finish: 'metal', family: 'concrete', grain: .28, fill: .41 }),
    gasket: standard('Graphite packing', 0x353934, .89),
  };
  const trim = treat(standard('Rolled cement edges', 0xa39e8e, .87),
    { finish: 'wall', family: 'concrete', grain: .65, fill: .39 });
  const tile = treat(standard('Wet-area ceramic', 0xaaad93, .57),
    { finish: 'tile', family: 'tile', grain: .75, fill: .42 });

  for (const object of ctx.scene.objects) {
    const { id, material } = object;
    const mesh = ctx.objects.get(id);
    if (!mesh || id.startsWith('louver-')) continue;
    if (id === 'enamel-source') {
      easedLightmappedBox(mesh, object.size, .016);
      meterUvs(mesh, 1.04);
      treat(mesh.material, { finish: 'cover', family: 'paint', grain: .45, fill: .24 });
    } else if (material === 'cast-concrete') {
      meterUvs(mesh, 1.36);
      treat(mesh.material, { finish: 'receiver', family: 'concrete', grain: .68, fill: 0 });
    } else if (material === 'floor') {
      meterUvs(mesh, 1.53);
      treat(mesh.material, { finish: 'floor', family: 'concrete', grain: .84, fill: id === 'passage-floor' ? .21 : .41 });
    } else if (material === 'plaster' || material === 'concrete') {
      meterUvs(mesh, 1.74);
      treat(mesh.material, {
        finish: 'wall', family: 'concrete', grain: .82,
        fill: id.startsWith('passage-') ? .14 : id === 'roof' ? .23 : .45,
      });
    } else if (material === 'rim') {
      meterUvs(mesh, .80);
      treat(mesh.material, { finish: 'rim', family: 'tile', grain: .72, fill: .32 });
    } else if (material === 'steel' && id.startsWith('rail-')) {
      treat(mesh.material, { finish: 'rail', family: 'paint', grain: .24, fill: .61 });
    } else if (id === 'pump-apron' || id.startsWith('door-') || id === 'passage-back') {
      meterUvs(mesh, .96);
      treat(mesh.material, { finish: 'metal', family: 'concrete', grain: .58, fill: id === 'pump-apron' ? .53 : .22 });
    }
  }

  bendRail(ctx);
  dressPump(ctx, metals);
  dressArchitecture(ctx, trim, tile, metals);
  dressService(ctx, inspection, metals);
}
