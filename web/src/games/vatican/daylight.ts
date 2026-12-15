import * as THREE from 'three';
import { makeWeather } from '../../dressing-response';
import type { Finish } from './art';

export const lightDirection = new THREE.Vector3(.54, .75, .38).normalize();

const surfaces: Record<Finish, number> = {
  stone: 1, plaster: 2, marble: 3, granite: 4, bronze: 5, gold: 6, wood: 7, roof: 8,
  cloth: 0, paint: 0, glass: 0,
};

const stone = /* glsl */`
  uniform sampler2D strata;
  uniform float finishId;

  vec3 geography(vec3 p, vec3 n) {
    vec3 a = abs(n);
    vec2 q = a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy;
    vec4 grit = texture2D(strata, q * .47);
    vec4 seam = texture2D(strata, q * .078 + vec2(.031, .43));
    float wear = dot(grit - .5, vec4(.040, .068, .088, .11));
    float tint = .11 * (seam.g - .5) + .072 * (seam.b - .5);
    float bump = .00046 * (grit.g + grit.b + .37 * grit.a);
    float polish = .069 * (grit.r - .5);
    if (finishId < .5) return vec3(1.0 + .29 * wear, .41 * bump, polish);
    if (finishId < 2.5) {
      float stain = texture2D(strata, q * vec2(.48, .065)).b;
      float grime = smoothstep(.22, .91, .62 * stain + .38 * seam.r);
      tint -= (.065 + .21 * exp(-max(.0, p.y))) * grime;
      tint -= .14 * smoothstep(.79, .96, grit.a);
      if (finishId < 1.5 && a.y < .25) {
        float course = q.y / .74;
        float joint = 1.0 - smoothstep(.003, .014 + fwidth(course), abs(fract(course + .5) - .5));
        joint *= 1.0 - smoothstep(.017, .17, fwidth(course));
        tint -= joint * .16;
        bump -= joint * .0019;
      }
    } else if (finishId < 4.5) {
      float strataLine = dot(q, vec2(3.16, -5.37)) + 7.65 * seam.g + 1.6 * grit.r + .36 * grit.b;
      float vein = smoothstep(.84, .992, sin(strataLine)) * (1.0 - smoothstep(.14, 1.2, length(fwidth(q))));
      tint += .19 * (seam.r - .5) - vein * (.049 + .186 * seam.a);
      if (finishId > 3.5) tint += .24 * (grit.a - .5) - .12 * smoothstep(.61, .9, grit.g);
      bump *= .16;
      polish += .043 * vein;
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
    float basilica = min(min(22.0 - abs(p.x), -p.z), min(92.0 + p.z, 24.5 - p.y));
    float dome = min(12.8 - length(p.xz - vec2(.0, -60.0)), 65.0 - p.y);
    float link = min(min(p.x - 21.0, 43.0 - p.x), min(4.0 - abs(p.z + 24.0), 8.8 - p.y));
    float gallery = min(min(7.0 - abs(p.x - 49.0), -12.0 - p.z), min(137.0 + p.z,
      (p.z < -96.0 ? 20.9 : 14.0) - p.y));
    return smoothstep(-.18, .35, max(max(basilica, dome), max(link, gallery)));
  }

  vec3 windowLight(vec3 p, vec3 n) {
    bool chapel = p.z < -96.0;
    bool nave = p.x < 22.0;
    float x = nave ? p.x : p.x - 49.0;
    bool crossing = abs(p.z + 60.0) < 11.0;
    float span = nave ? (crossing ? 21.5 : 9.2) : 6.7;
    float height = nave ? 16.7 : chapel ? 12.3 : 3.33;
    float spacing = nave ? 10.0 : chapel ? 6.7 : 12.0;
    float first = nave ? -4.0 : chapel ? -99.8 : -24.0;
    float z = mod(first - p.z + spacing * .5, spacing) - spacing * .5;
    vec3 delta = vec3(span - abs(x), height - p.y, z);
    if (nave && crossing) delta.z = -60.0 - p.z;
    if (nave && !crossing && abs(x) > 12.7) delta.x = abs(x) - 12.7;
    if (p.x > 22.0 && p.x < 42.0) {
      float side = p.z > -24.0 ? 1.0 : -1.0;
      delta = vec3(mod(32.0 - p.x + 3.0, 6.0) - 3.0, 3.33 - p.y, -24.0 + 4.0 * side - p.z);
    } else if (x < .0) delta.x *= -1.0;
    vec3 direction = normalize(delta + .00001);
    float falloff = 1.0 / (1.0 + dot(delta, delta) * (nave ? .018 : chapel ? .06 : .127));
    float facing = .245 + .755 * max(.0, dot(n, direction));
    vec3 illumination = vec3(1.72, 2.0, 2.45) * falloff * facing;
    if (nave) {
      vec3 drum = vec3(.0, 36.0, -60.0) - p;
      float daylight = 1.0 / (1.0 + dot(drum, drum) * .0024);
      illumination += vec3(.86, .86, .87) * daylight * (.46 + .54 * max(.0, dot(n, normalize(drum))));
      vec3 west = vec3(.0, 10.0, -90.0) - p;
      illumination += vec3(2.4, 1.43, .62) / (1.0 + dot(west, west) * .016);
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
  float highWall = smoothstep(1.0, 19.0, tourPoint.y);
  float contact = mix(.68, 1.0, smoothstep(.0, .56, tourPoint.y) + max(.0, vcN.y) * (1.0 - smoothstep(.0, .56, tourPoint.y)));
  vec3 ambient = vec3(.298, .233, .184) + vec3(.28, .32, .415) * (.5 + .5 * vcN.y);
  ambient += vec3(.314, .258, .218) * highWall + windowLight(tourPoint, vcN);
  irradiance = contact * mix(irradiance, ambient, inside);
  vec3 ray = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
  float light = smoothstep(.04, .69, ray.y);
  vec3 environment = mix(vec3(.22, .172, .12), vec3(.71, .84, 1.14), light);
  float highlight = pow(max(.0, dot(ray, vec3(.818, .573, .045))), 24.0);
  highlight += pow(max(.0, dot(ray, vec3(-.728, .639, -.25))), 16.0);
  vec3 interior = vec3(.135, .092, .057) + vec3(.35, .275, .22) * light
    + vec3(1.55, 1.18, .75) * highlight;
  radiance += mix(environment, interior, inside) * contact;
`;

export function illuminate(scene: THREE.Scene, high: boolean) {
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .85, .65), 4.83);
  sun.name = 'Late sun over the piazza';
  sun.target.position.set(0, 11, -13);
  sun.position.copy(sun.target.position).addScaledVector(lightDirection, 198);
  sun.castShadow = true;
  sun.shadow.mapSize.set(high ? 4096 : 2048, high ? 3072 : 1536);
  Object.assign(sun.shadow.camera, { left: -146, right: 146, top: 122, bottom: -110, near: 12, far: 371 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.000083;
  sun.shadow.normalBias = .033;
  sun.shadow.radius = 1.45;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#c6daff', '#f5c298', 1.05));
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
      Object.assign(shader.uniforms, { strata, finishId: { value: surfaces[kind] } });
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
        m.shadowSide = THREE.DoubleSide;
        node.castShadow = true;
      }
    }
  });
  return sun;
}
