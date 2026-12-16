import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { districts, type Scenery } from './districts';
import { piazzaExit } from './route';

// Yield to input and painting, not just the promise microtask queue. Multiple
// producers (geometry, uploads and the WASM parser) share a single deadline.
export function streetBudget() {
  let deadline = 0;
  return async () => {
    if (performance.now() < deadline) return;
    // A chain of boosted scheduler.yield continuations can starve rAF.
    await new Promise(resolve => setTimeout(resolve, 0));
    deadline = performance.now() + 7;
  };
}

// Warm only the view down the avenue, not every material in central Rome.
// Draw to a small private target with the live lighting but no shadow refresh.
export async function warmStreet(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.PerspectiveCamera,
  district: Scenery, hdr: boolean, pause: () => Promise<void>) {
  const camera = eye.clone(), { eye: at, yaw, pitch } = districts.rome.entrance;
  camera.position.set(...at);
  camera.position.z = piazzaExit;
  camera.rotation.set(pitch, -yaw, 0);
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const meshes: THREE.Mesh[] = [];
  district.root.updateMatrixWorld(true);
  district.root.traverseVisible(node => {
    if (node instanceof THREE.Mesh && !(node instanceof Reflector)) meshes.push(node);
  });
  const visible: THREE.Mesh[] = [];
  for (const [i, mesh] of meshes.entries()) {
    if (i % 16 === 0) await pause();
    if (!mesh.frustumCulled || frustum.intersectsObject(mesh)) visible.push(mesh);
  }
  const target = new THREE.WebGLRenderTarget(8, 8, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType });
  const preview = new THREE.Scene();
  preview.matrixWorldAutoUpdate = false;
  // A render list, not a reparenting: retain the computed world transforms.
  const lights = scene.children.filter(node => node instanceof THREE.Light);
  preview.children.push(...lights, ...visible);
  function compile() {
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try { return renderer.compileAsync(preview, camera); }
    finally { renderer.setRenderTarget(before); }
  }
  try {
    await pause();
    await compile();
    const textures = new Set<THREE.Texture>();
    for (const { material } of visible) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      for (const map of [material.map, material.bumpMap]) {
        if (!map || textures.has(map)) continue;
        textures.add(map);
        await pause();
        renderer.initTexture(map);
      }
    }
    for (let i = 0; i < visible.length; i += 16) {
      await pause();
      preview.children.length = lights.length;
      preview.children.push(...visible.slice(i, i + 16));
      const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      try { renderer.render(preview, camera); }
      finally {
        renderer.setRenderTarget(before);
        renderer.shadowMap.needsUpdate = shadows;
      }
    }
  } finally {
    preview.children.length = 0;
    target.dispose();
  }
}
