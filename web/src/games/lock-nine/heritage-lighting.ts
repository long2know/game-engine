import * as THREE from 'three';
import { probeUniforms } from '../../lighting-probes';
import { createProbeTexture, probeValueCount, readLightingData } from '../../optics-lightmap';
import type { RenderContext } from '../../scene';
import {
  baths, fixtures, gallery, heritageGrids, heritageRooms, lampCenters, wash, type HeritagePart, type HeritageRoom,
} from './heritage-layout';

export async function loadHeritageProbes(ctx: RenderContext) {
  const response = await fetch(new URL('bake/heritage.bin', ctx.baseUrl));
  const count = heritageRooms.reduce((n, room) => n + probeValueCount(heritageGrids[room]), 0);
  const samples = await readLightingData(response, count);
  function read(room: HeritageRoom) {
    const index = heritageRooms.indexOf(room);
    const offset = heritageRooms.slice(0, index).reduce((n, id) => n + probeValueCount(heritageGrids[id]), 0);
    const grid = heritageGrids[room], end = offset + probeValueCount(grid);
    const texture = createProbeTexture(samples.subarray(offset, end), grid.size, `Heritage / ${room} irradiance`);
    ctx.renderer.initTexture(texture);
    return probeUniforms(grid, texture);
  }
  return { gallery: read('gallery'), baths: read('baths'), wash: read('wash'), link: read('link') };
}

export type HeritageProbes = Awaited<ReturnType<typeof loadHeritageProbes>>;

// Recover the last few centimetres at the feet of walls and furniture below the probe spacing.
function floorContacts(parts: readonly HeritagePart[]) {
  const xmin = wash.left - .4, zmin = gallery.near - .4;
  const perMetre = 32;
  const w = Math.ceil((baths.right + .4 - xmin) * perMetre);
  const h = Math.ceil((baths.far + .4 - zmin) * perMetre);
  const data = new Uint8Array(w * h).fill(255);
  for (const part of parts) {
    const [x, y, z] = part.at, [dx, dy, dz] = part.size;
    if (part.visible === false || y + dy / 2 < .08 || y - dy / 2 > .04) continue;
    const reach = Math.min(.48, dy);
    const i0 = Math.max(0, Math.floor((x - dx / 2 - reach - xmin) * perMetre));
    const i1 = Math.min(w, Math.ceil((x + dx / 2 + reach - xmin) * perMetre));
    const j0 = Math.max(0, Math.floor((z - dz / 2 - reach - zmin) * perMetre));
    const j1 = Math.min(h, Math.ceil((z + dz / 2 + reach - zmin) * perMetre));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const u = Math.max(0, Math.abs(xmin + (i + .5) / perMetre - x) - dx / 2);
      const v = Math.max(0, Math.abs(zmin + (j + .5) / perMetre - z) - dz / 2);
      const t = Math.min(1, Math.sqrt(u * u + v * v) / reach);
      const occluded = .62 * (1 - t) ** 3;
      data[j * w + i] = Math.min(data[j * w + i], Math.round(255 * (1 - occluded)));
    }
  }
  const map = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  map.name = 'Heritage / floor contact';
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return {
    hContact: { value: map }, hPlan: { value: new THREE.Vector4(xmin, zmin, perMetre / w, perMetre / h) },
  };
}

// The Pump Works sun has a separate tight frustum. Capture the static annex just once,
// before adding the glass, moving water, or scenery to the caster set.
export function heritageDaylight(ctx: RenderContext, parts: readonly HeritagePart[], probes: HeritageProbes) {
  const sun = new THREE.Vector3(...ctx.scene.sun.toSun).normalize();
  const width = ctx.renderer.getPixelRatio() >= 1 ? 3072 : 1536, height = width / 2;
  const depth = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  depth.compareFunction = THREE.LessEqualCompare;
  const target = new THREE.WebGLRenderTarget(width, height, { depthTexture: depth, format: THREE.RedFormat });
  const matrix = new THREE.Matrix4();
  const shared = {
    ...floorContacts(parts),
    hShadow: { value: depth }, hShadowMatrix: { value: matrix },
    hShadowTexel: { value: new THREE.Vector2(1 / width, 1 / height) },
    hSun: { value: sun }, hSkyTint: { value: new THREE.Vector3(...ctx.scene.sky.tint) },
  };
  return {
    uniforms(room: HeritageRoom) {
      const lamps = lampCenters(room).map(at => new THREE.Vector3(...at));
      while (lamps.length < 4) lamps.push(new THREE.Vector3(0, -100, 0));
      return {
        ...shared, ...probes[room],
        hLamps: { value: lamps }, hGleam: { value: new THREE.Vector3(...fixtures[room].tint) },
      };
    },
    capture(casters: THREE.Group) {
      const scene = new THREE.Scene(), renderer = ctx.renderer;
      const material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
      scene.overrideMaterial = material;
      scene.add(casters);
      const camera = new THREE.OrthographicCamera(-18.5, 18.5, 9.25, -9.25, .1, 44);
      const center = new THREE.Vector3(0, 3.5, (gallery.near + baths.far) / 2);
      camera.position.copy(center).addScaledVector(sun, 22);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(previous);
        scene.remove(casters);
        material.dispose();
      }
    },
  };
}
