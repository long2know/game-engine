import * as THREE from 'three';
import type { buildScooter } from './scooter';

export function rearViews(vespa: Pick<ReturnType<typeof buildScooter>, 'root' | 'mirrors'>, high: boolean, hdr: boolean) {
  const size = high ? 128 : 64, interval = high ? 2 : 4;
  const lenses = vespa.mirrors.map(({ face }) => {
    // A convex scooter mirror sees a wider field than a flat pane of the same size.
    const camera = new THREE.PerspectiveCamera(44, 1, .94, high ? 490 : 360);
    camera.userData.rearView = true;
    const target = new THREE.WebGLRenderTarget(size, size, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    });
    // Looking back reverses camera-right. Reverse U once, never the horizon or the two lenses.
    target.texture.repeat.x = -1;
    target.texture.offset.x = 1;
    const glass = new THREE.MeshBasicMaterial({ map: target.texture, color: 0xf0f8ff });
    return { face, silver: face.material, glass, target, camera, last: -Infinity };
  });
  const pending: typeof lenses = [], cameras: THREE.Camera[] = [];
  const frustum = new THREE.Frustum(), clip = new THREE.Matrix4();
  const normal = new THREE.Vector3(), point = new THREE.Vector3(), ray = new THREE.Vector3();
  let wasFrozen = false;

  function prepare(eye: THREE.Camera, tick: number, frozen: boolean) {
    pending.length = cameras.length = 0;
    let oldest: typeof lenses[number] | undefined;
    const close = vespa.root.visible && vespa.root.getWorldPosition(point).distanceToSquared(eye.position) < 2.5 ** 2;
    if (close) {
      eye.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    }
    for (const lens of lenses) {
      const { face, camera, last } = lens;
      if (close) {
        face.getWorldPosition(point);
        normal.setFromMatrixColumn(face.matrixWorld, 2).normalize();
        ray.subVectors(point, eye.position);
      }
      if (!close || ray.dot(normal) >= 0 || !frustum.intersectsObject(face)) {
        face.material = lens.silver;
        lens.last = -Infinity;
        continue;
      }
      camera.position.copy(point);
      camera.up.setFromMatrixColumn(face.matrixWorld, 1).normalize();
      camera.lookAt(point.add(ray.reflect(normal)));
      camera.updateMatrixWorld();
      cameras.push(camera);
      // Never catch up two live passes after a slow frame. Synchronize both
      // on first sight, rewind and the exact end of a replay or pause.
      if (last === -Infinity || tick < last || frozen && (!wasFrozen || tick !== last)) pending.push(lens);
      else if (tick - last >= interval - .05 && (!oldest || last < oldest.last)) oldest = lens;
    }
    wasFrozen = frozen;
    if (!pending.length && oldest) pending.push(oldest);
    for (const lens of pending) lens.last = tick;
    return cameras;
  }

  function render(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    if (!pending.length) return;
    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate;
    // Exclude the scooter itself and leave any pending shadow refresh for the main view.
    vespa.root.visible = false;
    renderer.shadowMap.needsUpdate = false;
    try {
      for (const { target, camera, face, glass } of pending) {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        face.material = glass;
      }
    } finally {
      renderer.setRenderTarget(before);
      renderer.shadowMap.needsUpdate = shadows;
      vespa.root.visible = true;
    }
  }

  function dispose() {
    for (const { face, silver, glass, target } of lenses) {
      face.material = silver;
      glass.dispose();
      target.dispose();
    }
  }
  return { prepare, render, dispose };
}
