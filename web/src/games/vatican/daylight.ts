import * as THREE from 'three';
import { makeWeather } from '../../dressing-response';
import type { Finish } from './art';
import { ashHorizon, ashLighting, ashMasonry, lightPools } from './ash';
import type { Scenery } from './districts';
import { duskHorizon } from './dusk';
import { platformLight } from './rome/transit/platform-light';
import { chapel, elevation, level, portico, wing } from './route';
import type { CommonSurfaces } from './surfaces';

export const lightDirection = new THREE.Vector3(-.54, .75, .38).normalize();
const moon = new THREE.Vector3(-.19, .318, .929).normalize();
const sunset = new THREE.Vector3(-.28, .184, -.942).normalize();
export const streetShadowLayer = 1;
export const fountainLayer = 3;

// The sky and its reflection must agree on the sun's bearing and the
// drift of the photographed clouds, even when the vehicle is turning.
export const skyPlate = /* glsl */`
  vec2 cloudUv(vec3 ray, vec3 sun, float time, float mu) {
    float turn = atan(ray.x, -ray.z) - atan(sun.x, -sun.z);
    float u = .593 + .15915494 * turn + .009 * sin(time * .029) * (1. - pow(mu, 8.));
    return vec2(u, .63661977 * asin(clamp(ray.y, .0, 1.)));
  }
  vec3 daylightSky(vec3 scan, float v) {
    return scan * (1.21 + 1.32 * scan) + vec3(.046, .042, .033) * (1. - v);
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

const surfaces: Record<Finish, number> = {
  stone: 1, plaster: 2, marble: 3, granite: 4, bronze: 5, gold: 6, wood: 7, roof: 8,
  cloth: 0, paint: 0, glass: 0,
};

// The shadow map is stationary between neighbourhoods. Keep the PCF disk
// stationary too; per-pixel rotation stipples the whole edge of a shadow.
const sunKernel = THREE.ShaderChunk.shadowmap_pars_fragment
  .replace('interleavedGradientNoise( gl_FragCoord.xy )', '.387');

const stone = /* glsl */`
  uniform sampler2D strata, mineral;
  uniform sampler2D streetSky;
  uniform vec4 streetBounds;
  uniform float finishId;
  uniform bool outbreak, dusk, exposedWall, lantern;
  uniform float weatherTime;
  uniform vec3 lightDirection;
  ${ashHorizon}
  ${duskHorizon}
  ${ashLighting}
  ${ashMasonry}

  const float galleryZ = ${wing.axis}.0;
  const float palazzo = ${wing.south}.0;
  const float chapelX = ${chapel.axis}.0;
  float pavement(vec3 p) {
    if (p.z > ${portico}.0 || p.x > ${wing.gate}.0) return -${elevation};
    if (p.x < 60.0) return .0;
    return p.y >= ${level.second - .01} ? ${level.second} : ${level.first};
  }
  vec3 geography(vec3 p, vec3 n) {
    vec3 a = abs(n);
    vec2 q = a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy;
    vec4 grit = texture2D(strata, q * .47);
    vec4 seam = texture2D(strata, q * .078 + vec2(.031, .43));
    float wear = dot(grit - .5, vec4(.027, .043, .065, .068));
    float tint = .11 * (seam.g - .5) + .072 * (seam.b - .5);
    float bump = .00046 * (grit.g + grit.b + .37 * grit.a);
    float polish = .069 * (grit.r - .5);
    float reflectance = 1.;
    if (finishId < .5 && !exposedWall) return vec3(1.0 + .17 * wear, .22 * bump, polish);
    float scale = finishId < 2.5 ? .39 : finishId < 3.5 ? .26 : 1.07;
    float grain = texture2D(mineral, q * scale).r - .5;
    if (finishId < 2.5) {
      float stain = texture2D(strata, q * vec2(.48, .065)).b;
      float grime = smoothstep(.22, .91, .62 * stain + .38 * seam.r);
      float floorHeight = pavement(p);
      tint += .57 * grain - (.043 + .235 * exp(-max(.0, p.y - floorHeight))) * grime;
      bump += .0027 * grain;
      tint -= .14 * smoothstep(.79, .96, grit.a);
      if (exposedWall && p.z > 285. && a.y < .5) {
        float age = smoothstep(.33, .69, .34 * seam.b + .41 * stain + .25 * grit.g);
        float water = 1. - smoothstep(.0, 1.93, p.y - floorHeight + .51 * (grit.r - .5));
        // Stains absorb a fraction of the remaining light. Subtracting
        // both the joint and water masks can give negative reflectance.
        reflectance = (1. - .119 * age) * (1. - water * (.117 + .286 * age));
        polish += .06 * age;
      }
      if (finishId > .5 && finishId < 1.5 && a.y < .25) {
        float course = (q.y - floorHeight) / .91;
        float cut = q.x / 1.88 + .5 * mod(floor(course), 2.0);
        float edge = min(abs(fract(course + .5) - .5), 2.0 * abs(fract(cut + .5) - .5));
        float joint = 1.0 - smoothstep(.002, .009 + fwidth(course), edge);
        joint *= 1.0 - smoothstep(.02, .13, fwidth(course));
        tint -= joint * .208;
        bump -= joint * .0019;
      }
    } else if (finishId < 4.5) {
      float fleck = texture2D(mineral, q.yx * scale * .413 + vec2(.26, .63)).r - .5;
      tint += .1 * (seam.r - .5) + .316 * fleck + .78 * grain;
      bump = .00042 * grain + .12 * bump;
      polish -= .083 * grain;
    } else if (finishId < 6.5) {
      float tarnish = smoothstep(.47, .77, .66 * grit.r + .34 * seam.g);
      tint -= .29 * tarnish;
      polish += .18 * tarnish;
      bump *= .43;
    } else {
      tint += .24 * (texture2D(strata, q * vec2(.83, .032)).b - .5);
    }
    return vec3((1.0 + wear + tint) * reflectance, bump, polish);
  }

  float shelter(vec3 p) {
    float basilica = min(min(44.0 - abs(p.x), .6 - p.z), min(184.0 + p.z, 42.0 - p.y));
    float dome = min(23.0 - length(p.xz - vec2(.0, -120.0)), 127.0 - p.y);
    float porch = min(min(35.8 - abs(p.x), ${portico}.0 - p.z), min(.6 + p.z, 20.6 - p.y));
    float sistine = min(min(6.68 - abs(p.x - chapelX), ${chapel.door}.0 - p.z),
      min(51.55 + p.z, 25.23 - p.y));
    float gallery = min(min(p.x - palazzo, 404.0 - p.x), min(3.44 - abs(p.z - galleryZ), 20.43 - p.y));
    float transfer = min(min(p.x - 69.64, palazzo - p.x), min(p.z + 49.42, -2.61 - p.z));
    float entrance = min(min(p.x - 395.8, ${wing.gate}.0 - p.x), min(p.z + 78.7, -13.74 - p.z));
    float museum = max(max(transfer, entrance), gallery);
    return smoothstep(-.18, .35, max(max(porch, max(basilica, dome)), max(sistine, museum)));
  }

  vec3 windowLight(vec3 p, vec3 n) {
    bool chapel = p.x > 60.0 && p.x < 80.0 && p.z < ${chapel.door}.0;
    bool nave = p.x < 60.0;
    bool upper = p.y > ${level.second - .15};
    float x = nave ? p.x : chapel ? p.x - chapelX : p.z - galleryZ;
    bool crossing = abs(p.z + 120.0) < 22.0;
    float span = nave ? (crossing ? 43.0 : 18.4) : chapel ? 6.44 : 3.0;
    float height = nave ? 29.0 : chapel ? 12.3 + ${level.first} : (upper ? ${level.second} : ${level.first}) + 2.86;
    float spacing = nave ? 20.0 : chapel ? 6.7 : upper ? 7.5 : 7.0;
    float first = nave ? -8.0 : chapel ? ${chapel.door - 3.35} : palazzo;
    float z = mod(first - (nave || chapel ? p.z : p.x) + spacing * .5, spacing) - spacing * .5;
    vec3 delta = vec3(span - abs(x), height - p.y, z);
    if (nave && crossing) delta.z = -120.0 - p.z;
    if (nave && !crossing && abs(x) > 25.4) delta.x = 25.4 - abs(x);
    if (p.z > .0) {
      delta = vec3(mod(6.76 - p.x, 13.52) - 6.76, 5.43 - p.y, ${portico}.0 - p.z);
    } else {
      if (x < .0) delta.x *= -1.0;
      if (!nave && !chapel) {
        delta = delta.zyx;
        if (p.x < palazzo || p.x > 404.0 || abs(x) > 3.5) {
          delta = vec3(mod(3.0 - p.x, 6.0) - 3.0, 3.27, mod(3.0 - p.z, 6.0) - 3.0);
        }
      }
    }
    vec3 direction = normalize(delta + .00001);
    float falloff = 1.0 / (1.0 + dot(delta, delta) * (p.z > .0 ? .044 : nave ? .0057 : chapel ? .053 : .194));
    float facing = .245 + .755 * max(.0, dot(n, direction));
    vec3 illumination = vec3(1.69, 1.97, 2.47) * falloff * facing;
    if (nave) {
      vec3 drum = vec3(.0, 62.0, -120.0) - p;
      float daylight = 1.0 / (1.0 + dot(drum, drum) * .00076);
      illumination += vec3(.88, .96, 1.18) * daylight * (.46 + .54 * max(.0, dot(n, normalize(drum))));
      vec3 west = vec3(.0, 19.0, -175.0) - p;
      illumination += vec3(3.86, 2.35, .86) / (1.0 + dot(west, west) * .0072);
    } else {
      illumination += chapel ? mix(vec3(.37, .31, .245), vec3(1.67, 1.52, 1.31), smoothstep(2.0, 11.0, p.y - ${level.first}))
        : upper ? vec3(.61, .372, .163) : vec3(.64, .478, .311);
    }
    return illumination;
  }
`;

const surfacePoint = /* glsl */`
  vec3 tourPoint = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
`;
const patina = /* glsl */`
  vec3 tourNormal = inverseTransformDirection(normal, viewMatrix);
  vec3 tourDetail = geography(tourPoint, tourNormal);
  diffuseColor.rgb *= tourDetail.x;
  if (outbreak && exposedWall) scar(tourPoint, tourNormal, diffuseColor.rgb, tourDetail.y);
  roughnessFactor = clamp(roughnessFactor + tourDetail.z, .135, 1.0);
  vec3 tourDx = dFdx(-vViewPosition), tourDy = dFdy(-vViewPosition);
  vec3 tourR = cross(tourDy, normal), tourS = cross(normal, tourDx);
  float tourDet = dot(tourDx, tourR);
  normal = normalize(max(.000000001, abs(tourDet)) * normal - sign(tourDet) *
    (dFdx(tourDetail.y) * tourR + dFdy(tourDetail.y) * tourS));
`;

const bounced = /* glsl */`
  vec3 vcN = inverseTransformDirection(normal, viewMatrix);
  float inside = shelter(tourPoint + .39 * vcN);
  float highWall = smoothstep(4.0, 29.0, tourPoint.y);
  float height = tourPoint.y - pavement(tourPoint);
  vec3 streetBounce = vec3(1.0);
  if (streetBounds.z > .0 && tourPoint.z >= streetBounds.x && tourPoint.z < streetBounds.x + streetBounds.z) {
    vec2 uv = (tourPoint.zx + .84 * vcN.zx - streetBounds.xy) / streetBounds.zw;
    vec3 horizon = texture2D(streetSky, uv).rgb;
    height = tourPoint.y - (96.0 * horizon.g - 18.0 - ${elevation});
    float covered = 1.0 - smoothstep(1.5, 22.0, height);
    // The sky opening is directional. The side facing an open piazza
    // receives cool light; the opposite side sees warm sunlit plaster.
    vec2 offset = 3.2 * vcN.zx / streetBounds.zw;
    vec2 openSide = texture2D(streetSky, uv + offset).rb;
    float opposite = texture2D(streetSky, uv - offset).r;
    float visibility = saturate(.7 * horizon.r + .3 * openSide.x);
    float key = saturate(.44 + .43 * vcN.y + .79 * (opposite - openSide.x));
    float stoneLight = saturate(.48 + dot(vcN.xz, vec2(.45, -.31)) - .3 * vcN.y);
    streetBounce -= covered * visibility * vec3(.64, .625, .574);
    streetBounce += covered * (.47 * horizon.b + .53 * openSide.y) * stoneLight * vec3(.64, .37, .184);
    streetBounce += (key - .37) * vec3(.38, .49, .71) * (1. - .46 * visibility);
  }
  float contact = mix(.63, 1.0, max(smoothstep(.0, .71, height), vcN.y));
  vec3 ambient = vec3(.194, .184, .225) + vec3(.26, .314, .434) * (.5 + .5 * vcN.y);
  ambient += vec3(.401, .298, .211) * highWall;
  if (inside > .0) ambient += windowLight(tourPoint, vcN);
  float naveShade = 1.0 - smoothstep(43.0, 45.0, tourPoint.x);
  naveShade *= (1.0 - smoothstep(-1.0, 1.0, tourPoint.z)) * smoothstep(-176.0, -129.0, tourPoint.z);
  ambient *= mix(vec3(1.0), vec3(.548, .524, .529) + .152 * highWall, naveShade);
  irradiance = contact * streetBounce * mix(irradiance, ambient, inside);
  vec3 ray = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
  float light = smoothstep(.04, .69, ray.y);
  vec3 environment = mix(vec3(.22, .172, .12), vec3(.71, .84, 1.14), light);
  float highlight = pow(max(.0, dot(ray, vec3(.818, .573, .045))), 24.0);
  highlight += pow(max(.0, dot(ray, vec3(-.728, .639, -.25))), 16.0);
  vec3 interior = vec3(.095, .082, .076) + vec3(.29, .237, .217) * light
    + vec3(2.07, 1.74, 1.38) * highlight;
  radiance += streetBounce * mix(environment, interior * (1.0 - .23 * naveShade), inside) * contact;
  if (outbreak || dusk) nightLight(tourPoint, vcN, ray, roughnessFactor, irradiance, radiance);
  if (tourPoint.x > 1400.) {
    railLight(tourPoint, vcN, ray, roughnessFactor, irradiance, radiance);
    if (tourPoint.x < 2500.) {
      #if NUM_DIR_LIGHTS > 0
        directLight.color = vec3(.0);
      #endif
      reflectedLight.directDiffuse = vec3(.0);
      reflectedLight.directSpecular = vec3(.0);
    }
  }
`;

// Leave the full Vatican shadow atlas fixed during indoor visits. In the
// city, recenter it in overlapping neighbourhoods, never on every frame.
export function followSun(sun: THREE.DirectionalLight, renderer: THREE.WebGLRenderer) {
  let city = false, axis = lightDirection;
  return ({ x, z }: THREE.Vector3, direction = lightDirection) => {
    const outside = z > 358;
    if (direction === axis && outside === city && (!outside || Math.abs(x - sun.target.position.x) < 112 &&
        Math.abs(z - sun.target.position.z) < 112)) return;
    const camera = sun.shadow.camera;
    if (outside) {
      sun.target.position.set(Math.round(x / 96) * 96, 16, Math.round(z / 96) * 96);
      Object.assign(camera, { left: -238, right: 238, top: 238, bottom: -238 });
    } else {
      sun.target.position.set(0, 23, 45);
      Object.assign(camera, { left: -234, right: 425, top: 364, bottom: -178 });
    }
    city = outside;
    axis = direction;
    sun.position.copy(sun.target.position).addScaledVector(direction, 314);
    camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  };
}

export function illuminate(scene: THREE.Scene, high: boolean, scans: CommonSurfaces) {
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .915, .799), 4.45);
  const fill = new THREE.HemisphereLight('#c0d5ff', '#eadcc7', 1.16);
  sun.name = 'Light over the piazza';
  sun.target.position.set(0, 23, 45);
  sun.position.copy(sun.target.position).addScaledVector(lightDirection, 314);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(high ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -234, right: 425, top: 364, bottom: -178, near: 23, far: 685 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = high ? -.00009 : -.00016;
  sun.shadow.normalBias = high ? .088 : .158;
  sun.shadow.radius = 1;
  scene.add(sun, sun.target, fill);
  const weather = {
    clouds: { value: scans.clouds },
    strata: { value: makeWeather(1564, high ? 4 : 1) },
    lightDirection: { value: lightDirection },
    weatherTime: { value: 0 }, outbreak: { value: false }, dusk: { value: false }, lensRain: { value: 0 },
  };
  function setWeather(seconds: number, mode: 'day' | 'rain' | 'outbreak', wetLens: boolean) {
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
  const streetSky = { value: null as THREE.Texture | null }, streetBounds = { value: new THREE.Vector4() };
  const dark = lightPools(), streetLights = { value: dark };
  function setHorizon(horizon: Scenery['horizon']) {
    streetSky.value = horizon?.skyline ?? null;
    streetLights.value = horizon?.lights ?? dark;
    if (horizon) streetBounds.value.copy(horizon.grid);
    else streetBounds.value.set(0, 0, 0, 0);
  }
  const installed = new WeakSet<THREE.MeshStandardMaterial>();
  function bind(material: THREE.MeshStandardMaterial) {
    if (installed.has(material)) return;
    installed.add(material);
    const kind: Finish = material.userData.finish ?? 'paint';
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    const localWear = kind === 'cloth' || material.userData.localWear;
    material.customProgramCacheKey = () => `${key}/vatican/${localWear ? 'local' : 'surface'}`;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      // Discarding neighbours before the bump derivatives leaves black fringes at cutout edges.
      if (material.alphaTest && material.bumpMap) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <alphatest_fragment>', '')
          .replace('#include <lights_fragment_begin>', '#include <alphatest_fragment>\n#include <lights_fragment_begin>');
      }
      const mineral = kind === 'marble' ? scans.marble : kind === 'granite' ? scans.crystal : scans.plaster;
      const wall = kind === 'plaster' || kind === 'stone' || kind === 'roof' || !!material.userData.exposedWall;
      Object.assign(shader.uniforms, weather, { streetSky, streetBounds, streetLights, exposedWall: { value: wall },
        lantern: { value: !!material.userData.lantern },
        mineral: { value: mineral }, finishId: { value: surfaces[kind] } });
      if (kind === 'cloth') shader.uniforms.portraitAtlas = { value: scans.portraits };
      // Vehicle scuffs and fabric belong to the moving surface. Projecting
      // the fixed masonry grain onto them makes highlights crawl in motion.
      const wear = localWear ? '' : patina;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <shadowmap_pars_fragment>', sunKernel)
        .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${stone}\n${platformLight}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${surfacePoint}\n${wear}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${bounced}`)
        .replace('#include <opaque_fragment>', /* glsl */`
          if (outbreak) outgoingLight = throughAsh(outgoingLight, tourPoint - cameraPosition);
          if (dusk) {
            if (lantern) outgoingLight += vec3(4.21, 1.79, .43);
            outgoingLight = throughMist(outgoingLight, tourPoint - cameraPosition);
          }
          #include <opaque_fragment>
        `);
    };
  }
  function light(node: THREE.Object3D) {
    if (node instanceof THREE.Light) {
      node.layers.enable(streetShadowLayer);
      node.layers.enable(fountainLayer);
    }
    if (!(node instanceof THREE.Mesh || node instanceof THREE.Points)) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of materials) {
      if (m instanceof THREE.ShaderMaterial) {
        for (const key of ['outbreak', 'dusk', 'clouds', 'lightDirection', 'weatherTime'] as const)
          if (m.uniforms[key]) m.uniforms[key] = weather[key];
      }
      if (!(m instanceof THREE.MeshStandardMaterial)) continue;
      if (m.userData.movingShadow) node.layers.enable(streetShadowLayer);
      bind(m);
      node.receiveShadow = true;
      if (!m.transparent && !m.userData.noShadow) {
        // Use the backs of solid masonry for depth. Open, thin painted
        // surfaces and masked sculpture must cast from either direction.
        m.shadowSide = m.userData.finish && !m.alphaTest ? THREE.BackSide : THREE.DoubleSide;
        node.castShadow = true;
      }
    }
  }
  scene.traverse(light);
  return { sun, light, setHorizon, weather, setWeather };
}

export type Weather = ReturnType<typeof illuminate>['weather'];
