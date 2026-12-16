import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';
import { level } from '../../web/src/games/vatican/route.ts';
import { avenueAxis } from '../../web/src/games/vatican/rome/sites.ts';

test('the Via mesh, contacts and streamed bridge pavements support the same wheels', async t => {
  const vite = await createServer({
    configFile: false, optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  t.after(() => vite.close());
  const [{ createStudio, position }, { workshop }, { avenue }, { streetEdges }] = await Promise.all(
    ['art', 'piazza-stone', 'rome/avenue', 'rome/edges'].map(name =>
      vite.ssrLoadModule(`/web/src/games/vatican/${name}.ts`)));
  const { studio, objects } = createStudio(false);
  avenue(workshop(position(studio, [0, level.street, 0])));
  studio.root.updateMatrixWorld(true);
  const town = {
    terrain: { minX: -200, minZ: 280, columns: 2, spacing: 700, heights: [0, 0, 0, 0] },
    border: [], banks: [[], []],
  };
  const { ground } = await streetEdges(town, objects);
  const ray = new THREE.Raycaster();
  for (const slab of objects.filter(o => o.step)) {
    // Three metres along the island, clear of the obelisk lamp at its centre.
    const x = slab.at[0] + 3 * Math.sin(slab.yaw), z = slab.at[2] + 3 * Math.cos(slab.yaw);
    ray.set(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(studio.root)[0];
    assert.ok(Math.abs(hit.point.y - level.street - ground(x, z)) < 1e-5, slab.id);
  }
  const top = ground(12, 296);
  assert.ok(top > .05 && ground(10.6, 296) === 0 && ground(13.6, 296) === 0);
  for (const side of [-1, 1]) {
    for (const joint of [310.585, 327.755, 396.435]) {
      for (let z = joint - .65; z < joint + .65; z += .005) {
        for (const offset of [-1.1, 0, 1.1])
          assert.equal(ground(avenueAxis(z) + side * 12.11 + offset, z), top, `Gap near ${z}`);
      }
    }
    assert.equal(ground(avenueAxis(371) + side * 12.11, 371), 0, 'A cross street was filled in');
  }

  const bridge = { id: 'Ponte / marciapiede 1', at: [-44.918, -3.113, 946.212],
    size: [135, .074, 2.216], yaw: .063, solid: true, step: true, curb: true };
  assert.equal(ground(-45, 946), 0);
  await streetEdges(town, [...objects, bridge]);
  assert.ok(Math.abs(ground(-45, 946) - .074) < 1e-6, 'Vehicles kept the pre-streaming ground sampler');
});
