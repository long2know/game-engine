import * as THREE from 'three';

// One outward-facing view shared by paint and glass. Off-axis rays
// and distant vehicles still use the panorama.
export const reflectedStreet = /* glsl */`
  uniform sampler2D flankImage;
  uniform vec4 flankOrigin;
  uniform mat4 flankProjection;
  vec3 streetReturn(vec3 fallback, vec3 point, vec3 view, vec3 normal, float roughness) {
    if (flankOrigin.w <= .0) return fallback;
    vec3 ray = inverseTransformDirection(reflect(-view, normal), viewMatrix);
    vec4 q = flankProjection * vec4(point + ray * 11., 1.);
    vec2 uv = .5 + .5 * q.xy / max(.01, q.w);
    // A single pixel on an arched fender can see many texels of street.
    // Evaluate the footprint before rejecting rays outside the probe.
    vec2 span = fwidth(uv) * vec2(textureSize(flankImage, 0));
    float weight = flankOrigin.w * (1. - smoothstep(2.1, 3.7, length(point - flankOrigin.xyz)));
    if (weight <= .0 || q.w <= .01) return fallback;
    vec2 border = min(uv, 1. - uv);
    weight *= smoothstep(.0, .16, min(border.x, border.y));
    float mip = max(.25 + 8. * roughness * roughness, log2(max(1., max(span.x, span.y))) - .39);
    vec3 local = textureLod(flankImage, uv, mip).rgb;
    return mix(fallback, local, weight);
  }
`;

export function streetReflection(high: boolean) {
  const width = high ? 384 : 224;
  const target = new THREE.WebGLRenderTarget(width, width * .625, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const camera = new THREE.PerspectiveCamera(101, 1.6, .18, high ? 155 : 91);
  camera.userData.rearView = true;
  const origin = new THREE.Vector4(0, 0, 0, 0), projection = new THREE.Matrix4();
  const uniforms = { flankOrigin: { value: origin }, flankProjection: { value: projection },
    flankImage: { value: null as THREE.Texture | null } };
  const mount = new THREE.Vector3(), out = new THREE.Vector3(), to = new THREE.Vector3(), right = new THREE.Vector3();
  let best = Infinity, pick = -1, previous = -1, last = -Infinity, flank = false;

  function begin() {
    pick = -1;
    flank = false;
    best = 8 ** 2;
  }

  function offer(id: number, d2: number, eye: THREE.Vector3, chassis: THREE.Matrix4,
    width: number, height: number, length: number) {
    if (d2 >= 8 ** 2) return;
    to.setFromMatrixPosition(chassis).sub(eye);
    const side = -to.dot(right.setFromMatrixColumn(chassis, 0));
    // Prefer a broadside over a nearer, end-on car. Otherwise look out
    // over the bonnet or boot, never from inside the vehicle itself.
    const across = Math.abs(side) >= width * .5 && side * side >= .42 * d2;
    if (flank && !across) return;
    if (flank === across && d2 >= best) return;
    const offset = across ? side : -to.dot(right.setFromMatrixColumn(chassis, 2));
    const extent = (across ? width : length) * .5;
    if (Math.abs(offset) < extent) return;
    best = d2;
    flank = across;
    pick = 4 * id + 2 * Number(across) + Number(offset > 0);
    const edge = (extent + .058) * Math.sign(offset);
    mount.set(across ? edge : 0, height * .69, across ? 0 : edge).applyMatrix4(chassis);
    out.copy(right).multiplyScalar(Math.sign(offset));
  }

  function render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, root: THREE.Object3D, tick: number, frozen: boolean) {
    if (pick === -1) {
      previous = -1;
      origin.w = 0;
      return;
    }
    origin.w = 1 - THREE.MathUtils.smoothstep(best, 23, 64);
    if (pick === previous && tick >= last && tick - last < (high ? 6 : 10) && (!frozen || tick === last)) return;
    // Keep window and sky highlights above display white until the final
    // lens pass. Choose storage before the first framebuffer allocation.
    if (last === -Infinity && renderer.extensions.has('EXT_color_buffer_float')) target.texture.type = THREE.HalfFloatType;
    camera.position.copy(mount).applyMatrix4(root.matrixWorld);
    to.copy(out).transformDirection(root.matrixWorld).add(camera.position);
    to.y += .24;
    camera.lookAt(to);
    camera.updateMatrixWorld();
    const old = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate;
    uniforms.flankImage.value = null;
    renderer.shadowMap.needsUpdate = false;
    const weight = origin.w;
    origin.w = 0;
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(old);
      renderer.shadowMap.needsUpdate = shadows;
    }
    previous = pick;
    last = tick;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    origin.set(camera.position.x, camera.position.y, camera.position.z, weight);
    uniforms.flankImage.value = target.texture;
  }
  return { uniforms, begin, offer, render, dispose: () => target.dispose() };
}
