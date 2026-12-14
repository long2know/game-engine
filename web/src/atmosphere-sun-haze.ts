import * as THREE from 'three';
import type { RenderContext, SceneFile } from './scene';

type Aperture = SceneFile['sky']['openings'][number];
const idleHumidity = .081;

const sliceVertex = /* glsl */`
  attribute float slice;
  uniform vec3 volumeCenter, volumeHalf;
  uniform float sliceCount, nearClip;
  varying vec3 vWorld;
  varying float vStep;

  void main() {
    vec3 center = (viewMatrix * vec4(volumeCenter, 1.0)).xyz;
    vec3 extent = mat3(abs(viewMatrix[0].xyz), abs(viewMatrix[1].xyz), abs(viewMatrix[2].xyz)) * volumeHalf;
    float farZ = center.z - extent.z;
    float nearZ = min(-nearClip, center.z + extent.z);
    float z = mix(farZ, nearZ, slice);
    vec3 view = vec3(center.xy + position.xy * extent.xy, z);
    vWorld = cameraPosition + transpose(mat3(viewMatrix)) * view;
    vStep = max(0.0, nearZ - farZ) / sliceCount;
    gl_Position = projectionMatrix * vec4(view, 1.0);
  }
`;

const sliceFragment = /* glsl */`
  uniform sampler2D louver;
  uniform vec3 opening, normalToOpening, axisU, axisV, toSun, sunlight;
  uniform vec2 inverseSize;
  uniform float travelPerMeter, reach, lowEdge, humidity, time;
  varying vec3 vWorld;
  varying float vStep;

  void main() {
    vec3 p = vWorld - opening;
    float travel = -dot(p, normalToOpening) * travelPerMeter;
    if (travel <= .28 || travel >= reach || vWorld.y <= lowEdge) discard;
    vec3 alongOpening = p + travel * toSun;
    vec2 uv = vec2(dot(alongOpening, axisU), dot(alongOpening, axisV)) * inverseSize + .5;
    vec2 edge = min(uv, 1.0 - uv);
    if (min(edge.x, edge.y) <= 0.0) discard;

    vec3 ray = normalize(vWorld - cameraPosition);
    float viewCos = max(.25, -dot(ray, vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z)));
    float stepLength = vStep / viewCos;
    // Average each slice's footprint on the louvers so oblique rays don't break into bands.
    vec3 footprint = ray - toSun * (dot(ray, normalToOpening) * travelPerMeter);
    vec2 spread = .35 * stepLength * vec2(dot(footprint, axisU), dot(footprint, axisV)) * inverseSize;
    vec3 through = .44 * texture2D(louver, uv).rgb
      + .28 * (texture2D(louver, uv - spread).rgb + texture2D(louver, uv + spread).rgb);
    #ifdef CLEAR_APERTURE
      through = through.rrr;
    #endif
    float beam = max(through.r, max(through.g, through.b));
    float window = smoothstep(0.0, .065, edge.x) * smoothstep(0.0, .042, edge.y);
    float envelope = window * smoothstep(.28, .83, travel) * (1.0 - smoothstep(2.35, reach, travel))
      * smoothstep(lowEdge, lowEdge + .57, vWorld.y);
    float eddies = .89 + .11 * sin(dot(vWorld, vec3(1.37, 1.82, -1.11)) - time * .24)
      * sin(dot(vWorld, vec3(-.72, 2.22, 1.89)) + time * .17);
    float mu = clamp(dot(ray, toSun), -1.0, 1.0);
    float phase = .718 / pow(1.282 - 1.062 * mu, 1.5);
    float sigma = humidity * mix(.016, 1.0, beam) * envelope * eddies;
    float alpha = 1.0 - exp(-sigma * stepLength);
    vec3 hazeColor = sunlight * min(1.7, .47 + .50 * phase);
    #ifndef CLEAR_APERTURE
      hazeColor *= mix(vec3(1.0), through / max(.02, beam), .82);
    #endif
    gl_FragColor = vec4(hazeColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function louverMask(scene: SceneFile, opening: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3,
  width: number, height: number, sun: THREE.Vector3) {
  const columns = 160, rows = Math.max(1, Math.round(columns * height / width));
  const data = new Uint8Array(columns * rows);
  const reverse = sun.clone().negate();
  const blockers = scene.objects.filter(o => o.id.startsWith('louver-') && o.visible !== false).map(o => {
    const inverse = new THREE.Matrix4().makeRotationY(o.yaw ?? 0).setPosition(...o.at).invert();
    const half = new THREE.Vector3(...o.size).multiplyScalar(.5);
    return { inverse, direction: reverse.clone().transformDirection(inverse),
      box: new THREE.Box3(half.clone().negate(), half) };
  });
  const point = new THREE.Vector3(), ray = new THREE.Ray();
  // Parallel sunlight gives each slat a fixed shadow in the plane of the opening.
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    point.copy(opening).addScaledVector(u, width * ((x + .5) / columns - .5))
      .addScaledVector(v, height * ((y + .5) / rows - .5));
    const blocked = blockers.some(({ inverse, direction, box }) => {
      ray.origin.copy(point).applyMatrix4(inverse);
      ray.direction.copy(direction);
      return ray.intersectsBox(box);
    });
    data[y * columns + x] = blocked ? 0 : 255;
  }
  const mask = new THREE.DataTexture(data, columns, rows, THREE.RedFormat);
  mask.name = 'Atmosphere / louver transmission';
  mask.minFilter = mask.magFilter = THREE.LinearFilter;
  mask.needsUpdate = true;
  return mask;
}

interface BeamOptions {
  name: string;
  reach: number;
  lowEdge: number;
  humidity: number;
  samples: number;
  mask: (opening: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, width: number, height: number,
    toSun: THREE.Vector3) => THREE.Texture;
}

export function addDaylightBeam(ctx: RenderContext, aperture: Aperture, options: BeamOptions) {
  const opening = new THREE.Vector3(...aperture.at);
  const u = new THREE.Vector3(...aperture.halfU), v = new THREE.Vector3(...aperture.halfV);
  const width = 2 * u.length(), height = 2 * v.length();
  if (width <= 0 || height <= 0) return;
  u.normalize();
  v.normalize();
  const normal = new THREE.Vector3().crossVectors(u, v).normalize();
  const toSun = new THREE.Vector3(...ctx.scene.sun.toSun).normalize();
  const facing = normal.dot(toSun);
  if (facing <= .08) return;

  const { reach, lowEdge, samples: count } = options;
  const bounds = new THREE.Box3(), corner = new THREE.Vector3();
  for (const x of [-.5, .5]) for (const y of [-.5, .5]) {
    corner.copy(opening).addScaledVector(u, x * width).addScaledVector(v, y * height);
    bounds.expandByPoint(corner);
    bounds.expandByPoint(corner.addScaledVector(toSun, -reach));
  }
  bounds.min.y = Math.max(lowEdge, bounds.min.y);
  if (bounds.isEmpty()) return;

  // Far-to-near slices let ordinary depth testing stop the volume at room geometry.
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setAttribute('slice', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count },
    (_, i) => (i + .5) / count), 1));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.boundingBox = bounds;
  geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  const transmission = options.mask(opening, u, v, width, height, toSun);
  const uniforms = {
    louver: { value: transmission },
    opening: { value: opening }, normalToOpening: { value: normal }, axisU: { value: u }, axisV: { value: v },
    inverseSize: { value: new THREE.Vector2(1 / width, 1 / height) },
    toSun: { value: toSun },
    sunlight: { value: new THREE.Color(...ctx.scene.sun.color).multiply(new THREE.Color(1, .84, .63))
      .multiplyScalar(ctx.scene.sun.intensity * .15) },
    travelPerMeter: { value: 1 / facing }, reach: { value: reach }, lowEdge: { value: lowEdge },
    volumeCenter: { value: bounds.getCenter(new THREE.Vector3()) },
    volumeHalf: { value: bounds.getSize(new THREE.Vector3()).multiplyScalar(.5) },
    nearClip: { value: .04 }, sliceCount: { value: count },
    humidity: { value: options.humidity }, time: { value: 0 },
  };
  const haze = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    name: 'Atmosphere / sunlit humidity',
    defines: transmission.format === THREE.RedFormat ? { CLEAR_APERTURE: 1 } : {},
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: sliceVertex,
    fragmentShader: sliceFragment,
  }));
  haze.name = options.name;
  haze.renderOrder = 8;
  haze.onBeforeRender = (renderer, _scene, camera) => {
    // The local medium belongs to the eye path, not the planar reflection texture.
    geometry.instanceCount = renderer.getRenderTarget() ? 0 : count;
    if (camera instanceof THREE.PerspectiveCamera) uniforms.nearClip.value = camera.near;
  };
  ctx.world.add(haze);

  return (time: number, humidity = options.humidity) => {
    uniforms.time.value = time;
    uniforms.humidity.value = humidity;
  };
}

export function addSunHaze(ctx: RenderContext, aperture: Aperture) {
  const beam = addDaylightBeam(ctx, aperture, {
    name: 'Atmosphere / louver haze volume', reach: 6.55, lowEdge: Math.max(ctx.scene.basin.level + .28, .24),
    humidity: idleHumidity, samples: ctx.renderer.getPixelRatio() >= 1 ? 24 : 16,
    mask: (opening, u, v, width, height, sun) => louverMask(ctx.scene, opening, u, v, width, height, sun),
  });
  return beam && ((time: number, pumpOn: boolean, fill: number) =>
    beam(time, idleHumidity * (1 + (pumpOn ? .09 : 0) + .13 * THREE.MathUtils.clamp(fill, 0, 1))));
}
