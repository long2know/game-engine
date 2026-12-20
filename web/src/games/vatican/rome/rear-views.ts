import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import type { buildScooter } from './scooter';

export const mirrorSegments = [24, 12] as const;
export function mirrorPane(u: number, v: number): Vec3 {
  const q = 2 * u - 1, t = 2 * v - 1;
  return [(.109 - .009 * t ** 6) * q, (.031 - .005 * q ** 6) * t, -.001 * q * q];
}

export function rearViews(root: THREE.Group, vespa: Pick<ReturnType<typeof buildScooter>, 'root' | 'mirrors'>,
  high: boolean, hdr: boolean) {
  const size = high ? 192 : 144, interval = high ? 2 : 4;
  function reflection(width: number, height: number) {
    const target = new THREE.WebGLRenderTarget(width, height, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    });
    // Looking back reverses camera-right. Reverse U once, never the horizon or the two lenses.
    target.texture.repeat.x = -1;
    target.texture.offset.x = 1;
    return target;
  }
  const lenses = vespa.mirrors.map(({ face }) => {
    // A convex scooter mirror sees a wider field than a flat pane of the same size.
    const camera = new THREE.PerspectiveCamera(44, 1, .94, high ? 490 : 360);
    camera.userData.rearView = true;
    const target = reflection(size, size);
    const glass = new THREE.MeshBasicMaterial({ map: target.texture, color: 0xf0f8ff });
    glass.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
        #include <map_fragment>
        // The gasket is only a pixel wide on the smaller frame. Integrate
        // the three bands together and reflect the same live scene in the
        // rolled edge, with a broad footprint across its sharp curvature.
        vec2 disc = vMapUv * 2. - 1.;
        float radius = length(disc);
        float aa = clamp(.78 * fwidth(radius), .005, .092);
        float lip = smoothstep(.962 - aa, .962 + aa, radius);
        float metal = smoothstep(1.021 - aa, 1.021 + aa, radius);
        vec3 view = diffuseColor.rgb * (1. - .54 * smoothstep(.846, .991, radius));
        vec3 horizon = textureLod(map, .5 + disc * .297, 3.53).rgb;
        float arc = (radius - 1.066) / (.023 + aa);
        float light = smoothstep(-.8, .56, disc.y + .33 * disc.x);
        float gloss = exp(-arc * arc) * .037 / (.024 + aa);
        vec3 silver = (.34 + .42 * light) * horizon + (.049 + .37 * light) * gloss * vec3(.92, .99, 1.09);
        silver *= 1. - .41 * smoothstep(1.073, 1.14, radius);
        vec3 seal = vec3(.012, .016, .021) + .042 * horizon;
        diffuseColor.rgb = mix(mix(view, seal, lip), silver, metal);
      `).replace('#include <opaque_fragment>', /* glsl */`
        #include <opaque_fragment>
        // The reflection is already lit. The stalk casts no second
        // street shadow into the view behind the bike.
        gl_FragColor.a = 1.01;
      `);
    };
    return { face, silver: face.material, glass, target, camera, last: -Infinity };
  });
  const pending: typeof lenses = [], cameras: THREE.Camera[] = [];
  const frustum = new THREE.Frustum(), clip = new THREE.Matrix4();
  const normal = new THREE.Vector3(), point = new THREE.Vector3(), ray = new THREE.Vector3();
  // The central mirror is adjusted to look down the car's own axis.
  // Keep the interior, rear glass and headrests in the reflected view.
  const cabin = new THREE.PerspectiveCamera(18, 3.5, .113, high ? 490 : 360);
  cabin.userData.rearView = true;
  const target = reflection(high ? 448 : 336, high ? 128 : 96);
  const geometry = new THREE.PlaneGeometry(1, 1, ...mirrorSegments);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) position.setXYZ(i, ...mirrorPane(uv.getX(i), uv.getY(i)));
  const pane = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: target.texture, color: 0xd5e0e4 }));
  pane.name = 'Roma / specchietto centrale';
  pane.visible = false;
  pane.userData.cameraIgnore = true;
  pane.raycast = () => {};
  root.add(pane);
  let updateCabin = false, lastCabin = -Infinity;
  let wasFrozen = false;

  function prepare(eye: THREE.Camera, tick: number, frozen: boolean, mount?: THREE.Matrix4) {
    pending.length = cameras.length = 0;
    updateCabin = pane.visible = false;
    if (mount) {
      pane.position.setFromMatrixPosition(mount);
      pane.quaternion.setFromRotationMatrix(mount);
      pane.updateWorldMatrix(true, false);
      eye.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      if (frustum.intersectsObject(pane)) {
        pane.visible = true;
        cabin.position.setFromMatrixPosition(pane.matrixWorld);
        cabin.up.setFromMatrixColumn(pane.matrixWorld, 1).normalize();
        ray.setFromMatrixColumn(pane.matrixWorld, 2).normalize().addScaledVector(cabin.up, -.065);
        cabin.lookAt(point.copy(cabin.position).add(ray));
        cabin.updateMatrixWorld();
        cameras.push(cabin);
        updateCabin = tick < lastCabin || tick - lastCabin >= interval - .05 || frozen && (!wasFrozen || tick !== lastCabin);
        if (updateCabin) lastCabin = tick;
      }
    }
    if (!pane.visible) lastCabin = -Infinity;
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
    if (!pending.length && !updateCabin) return;
    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate;
    const scooter = vespa.root.visible, mirror = pane.visible;
    pane.visible = false;
    renderer.shadowMap.needsUpdate = false;
    try {
      if (updateCabin) {
        renderer.setRenderTarget(target);
        renderer.render(scene, cabin);
      }
      vespa.root.visible = false;
      for (const { target, camera, face, glass } of pending) {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        face.material = glass;
      }
    } finally {
      renderer.setRenderTarget(before);
      renderer.shadowMap.needsUpdate = shadows;
      vespa.root.visible = scooter;
      pane.visible = mirror;
    }
  }

  function dispose() {
    pane.removeFromParent();
    pane.geometry.dispose();
    pane.material.dispose();
    target.dispose();
    for (const { face, silver, glass, target } of lenses) {
      face.material = silver;
      glass.dispose();
      target.dispose();
    }
  }
  return { prepare, render, dispose };
}
