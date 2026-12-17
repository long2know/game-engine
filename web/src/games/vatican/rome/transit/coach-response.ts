import * as THREE from 'three';
import type { Car } from './coach-build';
import { platforms } from './layout';

// vPanel travels with a moving door or wheel. vCabin includes its instance
// transform, so the wear moves with it but the overhead lights do not.
const surfaces = /* glsl */`
  varying vec2 vPanel;
  varying vec3 vCabin, vRight, vUp;
  uniform vec3 carriage;
`;

const reflection = /* glsl */`
  vec3 inGlass(vec3 ray, vec3 point, float lod) {
    if (carriage.z < .5) {
      vec3 street = normalize(ray + .028 * vec3(vCabin.x, vCabin.y - 1., vCabin.z));
      vec2 uv = vec2(.5 + atan(street.x, street.z) * .159155, .23 + .66 * clamp(street.y, -.29, 1.));
      return textureLod(map, vec2(.754, .159) + uv * vec2(.242, .326), lod).rgb * 1.58;
    }
    // Project the station light strips and window heads at their actual
    // heights. They disappear as the train moves beyond the platform.
    bool metro = carriage.z < 1.5;
    float height = metro ? -13.49 : 5.326;
    float along = abs(point.z - ${platforms.fiumicino[2] + 20}.);
    if (metro) along = min(along, min(abs(point.z - ${platforms.colosseo[2] + 20}.), abs(point.z - ${platforms.cavour[2] + 20}.)));
    else along = min(along, abs(point.z - ${platforms.termini[2] + 20}.));
    float stop = 1. - smoothstep(46., 56., along);
    vec2 hit = point.xz + ray.xz * (height - point.y) / max(.04, ray.y);
    float x = hit.x - (metro ? ${platforms.colosseo[0]}. : ${platforms.termini[0]}.);
    float strip = min(abs(x - 2.56), abs(x - 5.83));
    float width = .057 + .086 * lod;
    float shine = (1. - smoothstep(.14 - width, .14 + width, strip)) * smoothstep(.09, .24, ray.y);
    float bay = metro ? 4. : 8.;
    shine *= smoothstep(.02, .075, abs(fract(hit.y / bay) - .5));
    vec3 wall = mix(vec3(.054, .077, .113), vec3(.41, .384, .338), smoothstep(-.52, .24, ray.y));
    wall *= .64 + .36 * smoothstep(.021, .11, abs(fract(.125 * hit.y) - .5));
    if (!metro) wall += vec3(.25, .47, .68) * smoothstep(.14, .64, ray.y);
    vec3 away = metro ? vec3(.022, .024, .03) : mix(vec3(.138, .124, .086),
      vec3(.51, .714, 1.07), smoothstep(-.17, .22, ray.y));
    return mix(away, wall + shine * vec3(3.36, 3.24, 3.07), stop);
  }
`;

const paint = /* glsl */`
  float outside = smoothstep(carriage.x - .091, carriage.x - .019, abs(vCabin.x));
  float base = 1. - smoothstep(-.28, .58, vCabin.y);
  vec4 scuffs = texture2D(strata, vPanel * vec2(.46, .31));
  vec4 drips = texture2D(strata, vPanel * vec2(1.62, .12));
  float drip = smoothstep(.39, .79, .64 * drips.b + .36 * scuffs.g);
  float dirt = outside * (.078 * drip + base * (.12 + .34 * scuffs.a + .16 * drip));
  float cloth = step(vMapUv.x, .25) * step(.159, vMapUv.y) * step(vMapUv.y, .489);
  float floorTile = step(.25, vMapUv.x) * step(vMapUv.x, .5) * step(.159, vMapUv.y) * step(vMapUv.y, .489);
  float lane = 1. - smoothstep(.18, .64, abs(vCabin.x) + .28 * (scuffs.b - .5));
  float tread = lane * floorTile;
  float dust = smoothstep(.71, .89, .75 * scuffs.r + .25 * drips.a);
  diffuseColor.rgb *= 1. + .067 * (scuffs.a - .5) - .17 * tread - .48 * dirt;
  diffuseColor.rgb += vec3(.094, .067, .043) * dirt * (.47 + 1.64 * dust);
  float bright = min(vColor.r, min(vColor.g, vColor.b));
  float steel = smoothstep(.19, .36, bright) * (1. - smoothstep(.46, .68, bright));
  metalnessFactor = (.075 + .45 * steel) * (1. - floorTile - cloth);
  roughnessFactor = clamp(.433 - .147 * outside + .45 * cloth + .31 * floorTile - .144 * tread
    + .56 * dirt + .083 * (scuffs.g - .5), .21, .94);
`;

const illumination = /* glsl */`
  // Cabinet, seats and rails share a batch with the shell. Two strips
  // over the aisle provide local light even between stations.
  float cabin = (1. - outside) * smoothstep(-.036, .0, vCabin.y) * (1. - smoothstep(2.24, 2.34, vCabin.y));
  vec2 offset = vec2(abs(vCabin.x) - .503, 2.166 - vCabin.y);
  float lamp = cabin / (1. + .58 * dot(offset, offset));
  float seat = 1. - smoothstep(.0, .34, vCabin.y);
  float sheltering = 1. - .53 * seat * (1. - lane) - .28 * base * outside;
  irradiance = irradiance * sheltering + lamp * vec3(1.04, .94, .814);
  radiance *= sheltering;
  if (outside > .0) {
    vec3 reflected = inGlass(inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix), tourPoint, 1.67);
    radiance = mix(radiance, reflected, outside * .82 * (1. - dirt));
  }
`;

const glass = /* glsl */`
  vec3 eye = normalize(vViewPosition);
  float incidence = saturate(dot(normal, eye));
  float edge = pow(1. - incidence, 5.);
  vec2 border = abs((vMapUv - vec2(.875, .3229167)) * vec2(8., 6.));
  float rim = smoothstep(.83, .986, max(border.x, border.y));
  float grime = texture2D(strata, vPanel * vec2(.96, .26)).b;
  float film = rim * (.16 + .51 * grime) + .071 * smoothstep(.51, .82, grime);
  if (gl_FrontFacing) {
    vec3 reflected = inGlass(inverseTransformDirection(reflect(-eye, normal), viewMatrix), tourPoint, .43);
    float fresnel = .083 + .83 * edge;
    diffuseColor.a = min(.97, .218 + .77 * fresnel + .38 * film);
    outgoingLight = mix(vec3(.009, .022, .032), reflected, fresnel / diffuseColor.a);
  } else {
    vec3 bounce = reflect(-eye, normal);
    float height = (2.166 - vCabin.y) / max(.045, dot(bounce, vUp));
    float strip = 1. - smoothstep(.09, .22, abs(abs(vCabin.x + dot(bounce, vRight) * height) - .503));
    strip *= smoothstep(.0, .18, dot(bounce, vUp));
    diffuseColor.a = .052 + .065 * rim + .08 * edge;
    outgoingLight = vec3(.051, .062, .079) + strip * vec3(.55, .47, .42);
  }
  outgoingLight = mix(outgoingLight, vec3(.084, .078, .071), film);
`;

export function response(material: THREE.MeshStandardMaterial, { w, floor, kind }: Car) {
  const size = new THREE.Vector3(w, floor, kind === 'bus' ? 0 : kind === 'metro' ? 1 : 2);
  material.customProgramCacheKey = () => `coach/${material.transparent ? 'glass' : 'paint'}`;
  material.onBeforeCompile = shader => {
    shader.uniforms.carriage = { value: size };
    shader.vertexShader = surfaces + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      vec3 side = abs(normal);
      vPanel = side.y > max(side.x, side.z) ? position.xz : side.x > side.z ? position.zy : position.xy;
      vRight = modelViewMatrix[0].xyz;
      vUp = modelViewMatrix[1].xyz;
      vCabin = (instanceMatrix * vec4(position, 1.)).xyz;
      vCabin.y -= carriage.y;
    `);
    shader.fragmentShader = surfaces + shader.fragmentShader
      .replace('void main() {', `${reflection}\nvoid main() {`);
    if (material.transparent) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <opaque_fragment>', `${glass}\n#include <opaque_fragment>`);
    } else {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${paint}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${illumination}`);
    }
  };
}
