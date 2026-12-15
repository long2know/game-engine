import * as THREE from 'three';
import { makeWeather } from '../../dressing-response';
import type { Finish } from './art';
import { chapelDoor, elevation, galleryAxis, junction, museumStart, portico } from './route';
import type { Surfaces } from './surfaces';

export const lightDirection = new THREE.Vector3(-.54, .75, .38).normalize();

const surfaces: Record<Finish, number> = {
  stone: 1, plaster: 2, marble: 3, granite: 4, bronze: 5, gold: 6, wood: 7, roof: 8,
  cloth: 0, paint: 0, glass: 0,
};

const stone = /* glsl */`
  uniform sampler2D strata, mineral;
  uniform float finishId;

  vec3 geography(vec3 p, vec3 n) {
    vec3 a = abs(n);
    vec2 q = a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy;
    vec4 grit = texture2D(strata, q * .47);
    vec4 seam = texture2D(strata, q * .078 + vec2(.031, .43));
    float wear = dot(grit - .5, vec4(.027, .043, .065, .068));
    float tint = .11 * (seam.g - .5) + .072 * (seam.b - .5);
    float bump = .00046 * (grit.g + grit.b + .37 * grit.a);
    float polish = .069 * (grit.r - .5);
    if (finishId < .5) return vec3(1.0 + .17 * wear, .22 * bump, polish);
    float scale = finishId < 2.5 ? .39 : finishId < 3.5 ? .26 : 1.07;
    float grain = texture2D(mineral, q * scale).r - .5;
    if (finishId < 2.5) {
      float stain = texture2D(strata, q * vec2(.48, .065)).b;
      float grime = smoothstep(.22, .91, .62 * stain + .38 * seam.r);
      float floorHeight = p.z < ${portico}.0 ? .0 : -${elevation};
      tint += .57 * grain - (.043 + .235 * exp(-max(.0, p.y - floorHeight))) * grime;
      bump += .0027 * grain;
      tint -= .14 * smoothstep(.79, .96, grit.a);
      if (finishId < 1.5 && a.y < .25) {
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
    return vec3(1.0 + wear + tint, bump, polish);
  }

  float shelter(vec3 p) {
    float basilica = min(min(${museumStart}.0 - abs(p.x), .6 - p.z), min(184.0 + p.z, 42.0 - p.y));
    float dome = min(23.0 - length(p.xz - vec2(.0, -120.0)), 127.0 - p.y);
    float porch = min(min(35.8 - abs(p.x), ${portico}.0 - p.z), min(.6 + p.z, 20.6 - p.y));
    float link = min(min(p.x - ${museumStart - 1}.0, ${galleryAxis - 2}.0 - p.x),
      min(4.28 - abs(p.z + ${-junction}.0), 8.4 - p.y));
    float end = p.z + ${-chapelDoor};
    float gallery = min(min((end < .0 ? 6.68 : 3.25) - abs(p.x - ${galleryAxis}.0), 120.18 - end),
      min(41.27 + end, (end < .0 ? 21.1 : 9.2) - p.y));
    return smoothstep(-.18, .35, max(porch, max(max(basilica, dome), max(link, gallery))));
  }

  vec3 windowLight(vec3 p, vec3 n) {
    bool chapel = p.z < ${chapelDoor};
    bool nave = p.x < ${museumStart}.0;
    float x = nave ? p.x : p.x - ${galleryAxis}.0;
    bool crossing = abs(p.z + 120.0) < 22.0;
    float span = nave ? (crossing ? 43.0 : 18.4) : chapel ? 6.44 : 3.0;
    float height = nave ? 29.0 : chapel ? 12.3 : 2.86;
    float spacing = nave ? 20.0 : chapel ? 6.7 : 7.5;
    float first = nave ? -8.0 : chapel ? ${chapelDoor - 3.8} : ${junction}.0;
    float z = mod(first - p.z + spacing * .5, spacing) - spacing * .5;
    vec3 delta = vec3(span - abs(x), height - p.y, z);
    if (nave && crossing) delta.z = -120.0 - p.z;
    if (nave && !crossing && abs(x) > 25.4) delta.x = 25.4 - abs(x);
    if (p.z > .0) {
      delta = vec3(mod(6.76 - p.x, 13.52) - 6.76, 5.43 - p.y, ${portico}.0 - p.z);
    } else if (!nave && !chapel && x < -3.0) {
      float side = p.z > ${junction}.0 ? 1.0 : -1.0;
      delta = vec3(mod(51.0 - p.x, 6.0) - 3.0, 3.33 - p.y, ${junction}.0 + 4.0 * side - p.z);
    } else if (x < .0) delta.x *= -1.0;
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
      illumination += chapel ? mix(vec3(.37, .31, .245), vec3(1.67, 1.52, 1.31), smoothstep(2.0, 11.0, p.y))
        : vec3(.61, .372, .163);
    }
    return illumination;
  }
`;

const patina = /* glsl */`
  vec3 tourPoint = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
  vec3 tourNormal = inverseTransformDirection(normal, viewMatrix);
  vec3 tourDetail = geography(tourPoint, tourNormal);
  diffuseColor.rgb *= tourDetail.x;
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
  float height = tourPoint.y + (tourPoint.z > ${portico}.0 ? ${elevation} : .0);
  float contact = mix(.63, 1.0, max(smoothstep(.0, .71, height), vcN.y));
  vec3 ambient = vec3(.194, .184, .225) + vec3(.26, .314, .434) * (.5 + .5 * vcN.y);
  ambient += vec3(.401, .298, .211) * highWall;
  if (inside > .0) ambient += windowLight(tourPoint, vcN);
  float naveShade = 1.0 - smoothstep(${museumStart - 1}.0, ${museumStart + 1}.0, tourPoint.x);
  naveShade *= (1.0 - smoothstep(-1.0, 1.0, tourPoint.z)) * smoothstep(-176.0, -129.0, tourPoint.z);
  ambient *= mix(vec3(1.0), vec3(.548, .524, .529) + .152 * highWall, naveShade);
  irradiance = contact * mix(irradiance, ambient, inside);
  vec3 ray = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
  float light = smoothstep(.04, .69, ray.y);
  vec3 environment = mix(vec3(.22, .172, .12), vec3(.71, .84, 1.14), light);
  float highlight = pow(max(.0, dot(ray, vec3(.818, .573, .045))), 24.0);
  highlight += pow(max(.0, dot(ray, vec3(-.728, .639, -.25))), 16.0);
  vec3 interior = vec3(.095, .082, .076) + vec3(.29, .237, .217) * light
    + vec3(2.07, 1.74, 1.38) * highlight;
  radiance += mix(environment, interior * (1.0 - .23 * naveShade), inside) * contact;
`;

export function illuminate(scene: THREE.Scene, high: boolean, scans: Surfaces) {
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .915, .799), 4.45);
  sun.name = 'Daylight over the piazza';
  sun.target.position.set(0, 23, 45);
  sun.position.copy(sun.target.position).addScaledVector(lightDirection, 314);
  sun.castShadow = true;
  sun.shadow.mapSize.set(high ? 4096 : 2048, high ? 3072 : 1536);
  Object.assign(sun.shadow.camera, { left: -234, right: 234, top: 197, bottom: -166, near: 23, far: 562 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = high ? -.00009 : -.00016;
  sun.shadow.normalBias = high ? .088 : .158;
  sun.shadow.radius = 1;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#c0d5ff', '#eadcc7', 1.16));
  const strata = { value: makeWeather(1564, high ? 4 : 1) };
  const installed = new Set<THREE.MeshStandardMaterial>();
  function bind(material: THREE.MeshStandardMaterial) {
    if (installed.has(material)) return;
    installed.add(material);
    const kind: Finish = material.userData.finish ?? 'paint';
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${key}/vatican`;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      const mineral = kind === 'marble' ? scans.marble : kind === 'granite' ? scans.crystal : scans.plaster;
      Object.assign(shader.uniforms, { strata, mineral: { value: mineral }, finishId: { value: surfaces[kind] } });
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${stone}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${patina}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${bounced}`);
    };
  }
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of materials) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue;
      bind(m);
      node.receiveShadow = true;
      if (!m.transparent && !m.userData.noShadow) {
        // Use the backs of solid masonry for depth. Open, thin painted
        // surfaces and masked sculpture must cast from either direction.
        m.shadowSide = m.userData.finish && !m.alphaTest ? THREE.BackSide : THREE.DoubleSide;
        node.castShadow = true;
      }
    }
  });
  return sun;
}
