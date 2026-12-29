import * as THREE from 'three';
import { makeWeather } from '../dressing-response';
import { ashHorizon } from '../games/vatican/ash';
import { duskClouds, duskHorizon } from '../games/vatican/dusk';
import type { OutdoorAssets } from './outdoor-assets';

export const lightDirection = new THREE.Vector3(-.54, .75, .38).normalize();
const moon = new THREE.Vector3(-.19, .318, .929).normalize();
const sunset = new THREE.Vector3(-.28, .184, -.942).normalize();
export const streetShadowLayer = 1;
export const fountainLayer = 3;

// The sky and its reflection must agree on the sun's bearing and cloud drift.
export const skyPlate = /* glsl */`
  vec2 cloudUv(vec3 ray, vec3 sun, float time, float mu) {
    float turn = atan(ray.x, -ray.z) - atan(sun.x, -sun.z);
    float u = .593 + .15915494 * turn + .009 * sin(time * .029) * (1. - pow(mu, 8.));
    return vec2(u, .63661977 * asin(clamp(ray.y, .0, 1.)));
  }
  vec3 daylightSky(vec3 scan, float v) {
    return scan * (1.21 + 1.32 * scan) + vec3(.046, .042, .033) * (1. - v);
  }
  vec3 openSky(float altitude) {
    return mix(vec3(.63, .79, .99), vec3(.091, .248, .58), smoothstep(.0, .91, altitude));
  }
`;

// A skin tag must stay distinguishable from a 0..1 light fraction even
// after averaging four MSAA samples where a hair or glasses cross a cheek.
export const skinTag = 8;
export const movingReceiver = /* glsl */`
  vec3 keyLight = reflectedLight.directDiffuse + reflectedLight.directSpecular;
  vec3 luminanceWeights = vec3(.25, .62, .13);
  float directShare = dot(keyLight, luminanceWeights) / max(.002, dot(outgoingLight, luminanceWeights));
  gl_FragColor.a = (diffuseSkin ? ${skinTag + 1.01} : 1.01) + saturate(directShare);
`;

// Keep the PCF disk stationary; per-pixel rotation stipples shadow edges.
export const sunKernel = THREE.ShaderChunk.shadowmap_pars_fragment
  .replace('interleavedGradientNoise( gl_FragCoord.xy )', '.387');
export const weatherFragment = /* glsl */`
  uniform sampler2D strata;
  uniform bool outbreak, dusk;
  uniform float weatherTime;
  uniform vec3 lightDirection;
`;
export const surfacePoint = /* glsl */`
  vec3 tourPoint = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
`;
export const surfaceDirections = /* glsl */`
  vec3 vcN = inverseTransformDirection(normal, viewMatrix);
  vec3 ray = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
`;

export type OutdoorWeather = 'day' | 'rain' | 'outbreak';

function sunQuality(sun: THREE.DirectionalLight, high: boolean) {
  sun.shadow.mapSize.setScalar(high ? 4096 : 2048);
  sun.shadow.bias = high ? -.00009 : -.00016;
  sun.shadow.normalBias = high ? .088 : .158;
}

export function pointSun(sun: THREE.DirectionalLight, direction: THREE.Vector3, distance: number) {
  sun.position.copy(sun.target.position).addScaledVector(direction, distance);
  sun.shadow.camera.updateProjectionMatrix();
}

export function createDaylight(scene: THREE.Scene, high: boolean, clouds: THREE.Texture | null) {
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .915, .799), 4.45);
  const fill = new THREE.HemisphereLight('#c0d5ff', '#eadcc7', 1.16);
  sun.castShadow = true;
  sunQuality(sun, high);
  sun.shadow.radius = 1;
  scene.add(sun, sun.target, fill);
  const weather = {
    clouds: { value: clouds }, hasClouds: { value: clouds !== null },
    strata: { value: makeWeather(1564, high ? 4 : 1) },
    lightDirection: { value: lightDirection },
    weatherTime: { value: 0 }, outbreak: { value: false }, dusk: { value: false }, lensRain: { value: 0 },
  };
  function setWeather(seconds: number, mode: OutdoorWeather, wetLens: boolean) {
    const outbreak = mode === 'outbreak', dusk = mode === 'rain';
    weather.weatherTime.value = seconds;
    weather.lensRain.value = wetLens ? dusk ? .49 : 1 : 0;
    if (weather.outbreak.value === outbreak && weather.dusk.value === dusk) return;
    weather.outbreak.value = outbreak;
    weather.dusk.value = dusk;
    weather.lightDirection.value = outbreak ? moon : dusk ? sunset : lightDirection;
    if (outbreak) sun.color.setRGB(.56, .745, 1);
    else if (dusk) sun.color.setRGB(1, .483, .236);
    else sun.color.setRGB(1, .915, .799);
    sun.intensity = outbreak ? .89 : dusk ? 1.56 : 4.45;
    fill.color.setHex(outbreak ? 0xa9c7f3 : dusk ? 0x9cbdfa : 0xc0d5ff);
    fill.groundColor.setHex(outbreak ? 0x898487 : dusk ? 0xaa91a3 : 0xeadcc7);
    fill.intensity = outbreak ? .4 : dusk ? .86 : 1.16;
  }
  return { sun, fill, weather, setWeather };
}

type Weather = ReturnType<typeof createDaylight>['weather'];

export function bindWeather(material: THREE.ShaderMaterial, weather: Weather) {
  for (const key of ['outbreak', 'dusk', 'clouds', 'hasClouds', 'lightDirection', 'weatherTime'] as const)
    if (material.uniforms[key]) material.uniforms[key] = weather[key];
}

export function addSky(scene: THREE.Scene, weather: Weather, name = 'Sky over the colonnade') {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 24), new THREE.ShaderMaterial({
    name: 'Rome / sky', side: THREE.BackSide, depthWrite: false,
    uniforms: weather,
    vertexShader: /* glsl */`
      varying vec3 bearing;
      void main() {
        bearing = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */`
      ${weatherFragment}
      uniform bool hasClouds;
      uniform sampler2D clouds;
      varying vec3 bearing;
      ${skyPlate}
      ${ashHorizon}
      ${duskHorizon}
      void main() {
        vec3 ray = normalize(bearing);
        float mu = max(0.0, dot(ray, lightDirection));
        vec2 uv = cloudUv(ray, lightDirection, weatherTime, mu);
        vec3 scan = vec3(.35, .42, .53);
        vec3 sky = openSky(ray.y);
        if (hasClouds) {
          // A raw derivative across the longitude seam selects the coarsest mip.
          vec2 du = vec2(dFdx(uv.x), dFdy(uv.x));
          du -= round(du);
          scan = textureGrad(clouds, uv, vec2(du.x, dFdx(uv.y)), vec2(du.y, dFdy(uv.y))).rgb;
          sky = daylightSky(scan, uv.y);
        }
        sky += vec3(1.0, .88, .69) * (.21 * pow(mu, 11.0) + 1.19 * pow(mu, 214.0)
          + 4.0 * pow(mu, 945.0) + 11.0 * smoothstep(.999936, .99997, mu));
        if (dusk) {
          ${duskClouds}
        } else if (outbreak) {
          vec2 drift = vec2(-.0017, .00053) * weatherTime;
          vec2 deck = ray.xz * (.175 / (.16 + max(.0, ray.y)));
          vec4 low = texture2D(strata, deck + drift);
          vec4 high = texture2D(strata, deck * 1.71 + .083 * low.rg + .54 * drift);
          float layer = dot(low, vec4(.38, .21, .09, .04)) + dot(high, vec4(.15, .08, .04, .01));
          float gap = smoothstep(.24, .81, layer - .23 * scan.g);
          vec3 ceiling = mix(vec3(.003, .007, .013), vec3(.051, .082, .129), gap);
          float glare = .22 * pow(mu, 9.) + .71 * pow(mu, 155.) + 1.09 * pow(mu, 735.);
          ceiling += vec3(.61, .79, 1.) * glare * (.036 + .79 * gap);
          sky = mix(ashLight(ray), ceiling, smoothstep(.0, .29, ray.y));
          vec4 maria = texture2D(strata, ray.xy * 3.7);
          float lunar = dot(maria, vec4(.46, .26, .18, .1));
          sky += vec3(1.09, 1.47, 1.93) * smoothstep(.99943, .99957, mu) * (.19 + .91 * gap) * (.47 + lunar);
        }
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.name = name;
  sky.frustumCulled = false;
  sky.renderOrder = 12;
  sky.layers.enable(fountainLayer);
  scene.add(sky);
  return sky;
}

// The upper hemisphere uses the live sky. The much closer shop windows slide
// across the clearcoat, using Rome's continuous 1024 x 256 panorama strip.
const horizonReflection = /* glsl */`
  uniform sampler2D outdoorSky, outdoorStreet;
  ${skyPlate}
  vec3 outdoorReflection(vec3 ray, vec3 point, float rough) {
    float pixel = max(length(dFdx(ray)), length(dFdy(ray)));
    float mip = log2(max(1., 1024. * max(.24 * pixel, .149 * rough * rough)));
    vec2 scan = vec2(.5 + atan(ray.x, ray.z) * .15915494 + dot(point.xz, vec2(.004, -.006)),
      .776 - .712 * max(-.245, ray.y));
    vec3 street = textureLod(outdoorStreet, scan, mip).rgb;
    street *= (.95 + 1.24 * street) * (.67 + .33 * smoothstep(-.64, .03, ray.y));
    float mu = max(.0, dot(ray, lightDirection));
    vec2 uv = cloudUv(ray, lightDirection, weatherTime, mu);
    float cone = max(pixel, .67 * rough * rough);
    float level = log2(max(1., .159 * float(textureSize(outdoorSky, 0).x) * cone));
    vec3 sky = daylightSky(textureLod(outdoorSky, uv, level).rgb, uv.y);
    sky += vec3(.95, .83, .72) * pow(mu, 24.);
    return mix(street, sky, smoothstep(.19, .59, ray.y));
  }
`;

export function createOutdoorLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer,
  { high, shadowRadius, assets }: { high: boolean; shadowRadius?: number; assets?: OutdoorAssets }) {
  const { sun, fill, weather, setWeather } = createDaylight(scene, high, assets?.sky ?? null);
  sun.name = 'Outdoor sunlight';
  const sky = addSky(scene, weather, 'Outdoor sky');
  const previousFog = scene.fog;
  const fog = new THREE.Fog('white', 200, 600);
  scene.fog = fog;
  const portraitAtlas = { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) };
  portraitAtlas.value.needsUpdate = true;
  const installed = new WeakSet<THREE.MeshStandardMaterial>();
  const focus = new THREE.Vector3();
  let axis: THREE.Vector3 | undefined;

  function setBounds() {
    const radius = shadowRadius ?? (high ? 102 : 74);
    Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius,
      near: 1, far: 4 * radius });
    axis = undefined;
    return radius;
  }
  let radius = setBounds();

  function update(camera: THREE.PerspectiveCamera, target: THREE.Vector3, fogDistance = camera.far,
    seconds = 0, mode: OutdoorWeather = 'day') {
    setWeather(seconds, mode, false);
    fog.color.setRGB(...(mode === 'day' ? [.63, .79, .99] : mode === 'rain' ? [.33, .27, .37] : [.042, .055, .085]) as
      [number, number, number]);
    fog.near = Math.max(camera.near, fogDistance * (assets ? .045 : .46));
    fog.far = Math.max(fog.near + 1, fogDistance);
    const step = radius / 8, direction = weather.lightDirection.value;
    focus.copy(target).divideScalar(step).round().multiplyScalar(step);
    if (axis === direction && focus.equals(sun.target.position)) return;
    axis = direction;
    sun.target.position.copy(focus);
    pointSun(sun, direction, radius * 2);
    renderer.shadowMap.needsUpdate = true;
  }

  function setQuality(nextHigh: boolean) {
    if (nextHigh === high) return;
    high = nextHigh;
    sun.shadow.dispose();
    sun.shadow.map = sun.shadow.mapPass = null;
    sunQuality(sun, high);
    radius = setBounds();
    const strata = weather.strata.value;
    strata.anisotropy = high ? 4 : 1;
    strata.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }

  function bind(root: THREE.Object3D) {
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh || node instanceof THREE.Points)) return;
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        if (material instanceof THREE.ShaderMaterial) bindWeather(material, weather);
        if (!(material instanceof THREE.MeshStandardMaterial) || installed.has(material)) continue;
        installed.add(material);
        const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
        const reflective = assets && !material.userData.localWear &&
          (material instanceof THREE.MeshPhysicalMaterial || (material.metalness > .12 && material.roughness < .51));
        material.customProgramCacheKey = () => `${key}/outdoor${reflective ? '/horizon' : ''}`;
        material.onBeforeCompile = function (shader, renderer) {
          compile.call(this, shader, renderer);
          Object.assign(shader.uniforms, weather, { portraitAtlas });
          if (reflective) {
            shader.uniforms.outdoorSky = weather.clouds;
            shader.uniforms.outdoorStreet = { value: assets.horizon };
          }
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <shadowmap_pars_fragment>', sunKernel)
            .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>
              ${weatherFragment}\n${duskHorizon}\n${reflective ? horizonReflection : ''}`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${surfacePoint}`)
            .replace('#include <lights_fragment_maps>', /* glsl */`
              ${surfaceDirections}
              #include <lights_fragment_maps>
              float openAir = smoothstep(.02, .72, ray.y);
              vec3 outdoorBounce = mix(vec3(.14, .121, .095), vec3(.55, .68, .86), openAir);
              ${reflective ? /* glsl */`
                if (!outbreak && !dusk) {
                  float gloss = material.roughness;
                  #ifdef USE_CLEARCOAT
                    gloss = mix(gloss, material.clearcoatRoughness, material.clearcoat);
                  #endif
                  outdoorBounce = outdoorReflection(ray, tourPoint, gloss);
                }
              ` : ''}
              outdoorBounce *= outbreak ? .17 : dusk ? .41 : 1.;
              radiance += outdoorBounce * .61;
              #ifdef USE_CLEARCOAT
                clearcoatRadiance += outdoorBounce * .69;
              #endif
            `);
        };
        material.needsUpdate = true;
      }
    });
  }

  function dispose() {
    scene.remove(sky, sun, sun.target, fill);
    if (scene.fog === fog) scene.fog = previousFog;
    sky.geometry.dispose();
    sky.material.dispose();
    sun.dispose();
    weather.strata.value.dispose();
    portraitAtlas.value.dispose();
  }
  return { update, setQuality, bind, sun, dispose };
}
