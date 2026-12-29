import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import type { buildScooter } from './scooter';

export const mirrorSegments = [24, 12] as const;
export function mirrorPane(u: number, v: number): Vec3 {
  const q = 2 * u - 1, t = 2 * v - 1;
  return [(.109 - .009 * t ** 6) * q, (.031 - .005 * q ** 6) * t, -.001 * q * q];
}

function reflection(width: number, height: number, hdr: boolean) {
  const target = new THREE.WebGLRenderTarget(width, height, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  // Looking back reverses camera-right. Reverse U once, never the horizon or the two lenses.
  target.texture.repeat.x = -1;
  target.texture.offset.x = 1;
  return target;
}

function rearCamera(fov: number, aspect: number, near: number, high: boolean) {
  const camera = new THREE.PerspectiveCamera(fov, aspect, near, high ? 490 : 360);
  camera.userData.rearView = true;
  return camera;
}

function aimCabin(camera: THREE.Camera, frame: THREE.Matrix4, point: THREE.Vector3, height = 0) {
  camera.position.set(0, height, 0).applyMatrix4(frame);
  camera.up.setFromMatrixColumn(frame, 1).normalize();
  point.setFromMatrixColumn(frame, 2).normalize().addScaledVector(camera.up, -.065).add(camera.position);
  camera.lookAt(point);
  camera.updateMatrixWorld();
}

function withRearViews(renderer: THREE.WebGLRenderer, scene: THREE.Scene, draw: () => void) {
  const before = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
  const { shadowMap, xr } = renderer;
  const { autoUpdate, needsUpdate } = shadowMap, stereo = xr.enabled;
  const cold: THREE.Light[] = [];
  shadowMap.autoUpdate = shadowMap.needsUpdate = false;
  xr.enabled = false;
  try {
    // A first view or preset switch can precede the main shadow pass.
    // Never bind an unallocated depth map to a PCF comparison sampler.
    if (shadowMap.enabled) scene.traverseVisible(node => {
      if (node.castShadow && (node instanceof THREE.DirectionalLight || node instanceof THREE.SpotLight ||
          node instanceof THREE.PointLight) && !node.shadow.map) {
        cold.push(node);
        node.castShadow = false;
      }
    });
    draw();
  } finally {
    for (const light of cold) light.castShadow = true;
    xr.enabled = stereo;
    shadowMap.autoUpdate = autoUpdate;
    shadowMap.needsUpdate = needsUpdate;
    renderer.setRenderTarget(before, face, level);
  }
}

/** One rear frustum, reprojected into a flat cabin mirror and two wider, outward-facing wing mirrors. */
export function createOutdoorMirrors(high: boolean) {
  const height = high ? 192 : 128, interval = high ? 2 : 4;
  const camera = rearCamera(36, 4, .18, high);
  const target = reflection(height * camera.aspect, height, false);
  const point = new THREE.Vector3(), pose = new THREE.Matrix4();
  let last = -Infinity, drawing = false, disposed = false;

  function pane(yaw: number) {
    const glass = new THREE.MeshBasicMaterial({ map: target.texture, color: yaw ? 0xd3e3ed : 0xe1ebef,
      fog: false, side: THREE.DoubleSide });
    // Rotate each pane's ray, not its texture rectangle. An oblique wing
    // then keeps posts upright and cars in proportion across the whole pane.
    const c = Math.cos(yaw), s = Math.sin(yaw), w = yaw ? .42 : .625, h = yaw ? .195 : .166;
    const x = camera.projectionMatrix.elements[0], y = camera.projectionMatrix.elements[5];
    const lens = new THREE.Matrix3().set(x * w * c, 0, x * s, 0, y * h, 0, -w * s, 0, c);
    glass.onBeforeCompile = shader => {
      shader.uniforms.rearLens = { value: lens };
      shader.fragmentShader = `uniform mat3 rearLens;\n${shader.fragmentShader}`
        .replace('#include <map_fragment>', /* glsl */`
          vec3 rear = rearLens * vec3(2. * vMapUv - 1., 1.);
          diffuseColor.rgb *= texture2D(map, .5 + .5 * rear.xy / rear.z).rgb;
        `);
    };
    return glass;
  }
  const left = pane(.47), center = pane(0), right = pane(-.47);

  function view(bodyMatrix: THREE.Matrix4) {
    aimCabin(camera, bodyMatrix, point, .94);
    return camera;
  }

  function render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, bodyMatrix: THREE.Matrix4,
    tick: number, frozen: boolean) {
    if (disposed || drawing) return;
    if (tick >= last && tick - last < interval - .05 && (!frozen || tick === last && pose.equals(bodyMatrix))) return;
    if (last === -Infinity && renderer.extensions.has('EXT_color_buffer_float')) target.texture.type = THREE.HalfFloatType;
    const l = left.visible, c = center.visible, r = right.visible;
    drawing = true;
    left.visible = center.visible = right.visible = false;
    try {
      withRearViews(renderer, scene, () => {
        renderer.setRenderTarget(target);
        if (!renderer.autoClear || !renderer.autoClearDepth || !renderer.autoClearColor) renderer.clear();
        renderer.render(scene, view(bodyMatrix));
      });
      pose.copy(bodyMatrix);
      last = tick;
    } finally {
      left.visible = l;
      center.visible = c;
      right.visible = r;
      drawing = false;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    left.dispose();
    center.dispose();
    right.dispose();
    target.dispose();
  }
  return { left, center, right, view, render, dispose };
}

export function rearViews(root: THREE.Group, vespa: Pick<ReturnType<typeof buildScooter>, 'root' | 'mirrors'>,
  high: boolean, hdr: boolean) {
  const size = high ? 192 : 144, interval = high ? 2 : 4;
  const lenses = vespa.mirrors.map(({ face }) => {
    // A convex scooter mirror sees a wider field than a flat pane of the same size.
    const camera = rearCamera(44, 1, .94, high);
    const target = reflection(size, size, hdr);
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
  const cabin = rearCamera(18, 3.5, .113, high);
  const target = reflection(high ? 448 : 336, high ? 128 : 96, hdr);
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
        aimCabin(cabin, pane.matrixWorld, point);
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
    const scooter = vespa.root.visible, mirror = pane.visible;
    pane.visible = false;
    try {
      withRearViews(renderer, scene, () => {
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
      });
    } finally {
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
