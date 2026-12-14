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

export async function dressRoom(ctx: RenderContext) {
  const { treat, inspection, detail } = await loadDressingMaterials(ctx);
  const standard = (name: string, color: number, roughness: number, metalness = 0) =>
    new THREE.MeshStandardMaterial({ name, color, roughness, metalness });
  const metals: ShopFinishes = {
    enamel: treat(standard('Petrol vitreous enamel', 0x387c8f, .43, .14),
      { finish: 'paint', grain: .43 }),
    iron: treat(standard('Phosphated cast iron', 0x535b54, .74, .22),
      { finish: 'metal', grain: .38 }),
    steel: treat(standard('Oiled steel and fixings', 0x8d8980, .56, .26),
      { finish: 'metal', grain: .27 }),
    brass: treat(standard('Worn brass', 0xa48960, .46, .23),
      { finish: 'metal', grain: .23 }),
    gasket: standard('Graphite packing', 0x353934, .89),
  };
  const trim = treat(standard('Rolled cement edges', 0xa39e8e, .87),
    { finish: 'plaster', grain: .52 });
  const tile = treat(standard('Wet-area ceramic', 0xaaad93, .57),
    { finish: 'tile', grain: .67 });

  for (const object of ctx.scene.objects) {
    const { id, material } = object;
    const mesh = ctx.objects.get(id);
    if (!mesh || id.startsWith('louver-')) continue;
    if (id === 'enamel-source') {
      easedLightmappedBox(mesh, object.size, .016);
      meterUvs(mesh, 1.04);
      treat(mesh.material, { finish: 'cover', grain: .45, box: object.size });
    } else if (material === 'cast-concrete') {
      meterUvs(mesh, 1.36);
      treat(mesh.material, { finish: 'receiver', grain: .68 });
    } else if (material === 'floor') {
      meterUvs(mesh, 1.53);
      treat(mesh.material, { finish: 'floor', grain: .71 });
    } else if (material === 'plaster' || material === 'service-plaster') {
      meterUvs(mesh, 1.74);
      treat(mesh.material, { finish: material === 'service-plaster' ? 'service' : 'plaster', grain: .54 });
    } else if (material === 'concrete' || material === 'stair-cement') {
      meterUvs(mesh, 1.74);
      treat(mesh.material, {
        finish: object.step ? 'tread' : 'formwork', grain: .69,
        box: id.startsWith('passage-') ? undefined : object.size,
      });
    } else if (material === 'rim') {
      meterUvs(mesh, .80);
      treat(mesh.material, { finish: 'rim', grain: .60, box: object.size });
    } else if (material === 'steel' && id.startsWith('rail-')) {
      treat(mesh.material, { finish: 'rail', grain: .24 });
    } else if (id === 'pump-apron' || id.startsWith('door-') || id.startsWith('passage-back')) {
      meterUvs(mesh, .96);
      treat(mesh.material, { finish: 'metal', grain: .38 });
    }
  }

  bendRail(ctx);
  const updateGauge = dressPump(ctx, metals);
  dressArchitecture(ctx, trim, tile, metals);
  dressService(ctx, inspection, metals);
  return { detail, updateGauge };
}
