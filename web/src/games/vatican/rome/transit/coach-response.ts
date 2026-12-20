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
  float ceiling = smoothstep(2.18, 2.203, vCabin.y) * (1. - smoothstep(2.21, 2.23, vCabin.y));
  vec4 traffic = texture2D(strata, vCabin.xz * vec2(.49, .167));
  vec4 grit = texture2D(strata, vCabin.xz * vec2(2.78, 2.23));
  float shoe = smoothstep(.57, .79, .52 * traffic.g + .41 * grit.b + .13 * grit.a);
  float marks = smoothstep(.59, .78, .51 * traffic.b + .34 * scuffs.g + .15 * drips.r);
  float polish = smoothstep(.25, .73, .52 * traffic.r + .48 * scuffs.r) * tread;
  float panel = abs(fract(vCabin.z * .61 + .25) - .5);
  float joint = 1. - smoothstep(.002, .009 + .31 * fwidth(panel), panel);
  float dust = smoothstep(.71, .89, .75 * scuffs.r + .25 * drips.a);
  diffuseColor.rgb *= 1. + .109 * (scuffs.a - .5) - .13 * tread - .48 * dirt
    + floorTile * (.54 * (traffic.g - .5) - .33 * marks + .32 * dust + .38 * (grit.a - .5) - .24 * shoe)
    - ceiling * (.42 * joint + .13 * marks + .27 * smoothstep(.62, 1.38, abs(vCabin.x)));
  diffuseColor.rgb += vec3(.094, .067, .043) * dirt * (.47 + 1.64 * dust);
  float bright = min(vColor.r, min(vColor.g, vColor.b));
  float enamel = smoothstep(.37, .74, vColor.r - vColor.b) * smoothstep(.15, .32, vColor.g);
  float steel = smoothstep(.19, .36, bright) * (1. - smoothstep(.46, .68, bright));
  metalnessFactor = (.075 + .45 * steel + .13 * enamel) * (1. - floorTile - cloth);
  roughnessFactor = clamp(.433 - .147 * outside + .45 * cloth + (.27 + .11 * grit.b - .17 * shoe) * floorTile - .19 * tread - .21 * polish
    + .56 * dirt + .112 * (scuffs.g - .5) - .14 * enamel - .09 * steel, .21, .94);
  float use = smoothstep(.76, 1.13, vCabin.y) * (1. - smoothstep(1.57, 1.88, vCabin.y));
  diffuseColor.rgb *= 1. - (.06 + .26 * use * drips.b) * enamel - .14 * cloth * scuffs.a;
  diffuseColor.rgb += enamel * vec3(.16, .14, .11) * use * smoothstep(.66, .84, scuffs.a);
`;

const illumination = /* glsl */`
  // Cabinet, seats and rails share a batch with the shell. Two strips
  // over the aisle provide local light even between stations.
  float cabin = (1. - outside) * smoothstep(-.036, .0, vCabin.y) * (1. - smoothstep(2.24, 2.34, vCabin.y));
  vec2 offset = vec2(abs(vCabin.x) - .503, 2.166 - vCabin.y);
  vec3 bounce = reflect(-geometryViewDir, normal);
  vec3 local = vec3(dot(normal, vRight), dot(normal, vUp), dot(normal, cross(vRight, vUp)));
  float direction = max(.0, dot(vec2(-sign(vCabin.x) * local.x, local.y), offset) / max(.14, length(offset)));
  float lamp = cabin * (.36 + 1.23 * direction) / (1. + .82 * dot(offset, offset));
  float seat = 1. - smoothstep(.0, .34, vCabin.y);
  float sheltering = 1. - .65 * seat * (1. - lane) - .28 * base * outside;
  float window = smoothstep(.24, 1.25, vCabin.y) * (1. - smoothstep(1.87, 2.3, vCabin.y));
  float daylight = carriage.z == 1. ? .18 : dusk ? .29 : carriage.z == 2. ? .68 : 1.;
  float frame = smoothstep(.01, .23, abs(fract(vCabin.z / 1.67 + .31) - .5));
  float portal = cabin * daylight * (.23 + .77 * frame) * window;
  float side = dot(local, normalize(vec3(sign(vCabin.x), .47, -.2)));
  float skyBand = cabin * daylight * frame * smoothstep(.69, 1.24, vCabin.y) * saturate(side + .17);
  float divider = .68 + .32 * smoothstep(.0, .31, abs(fract(vCabin.z / 1.84) - .5));
  float seatBack = smoothstep(.23, .38, abs(vCabin.x)) * (1. - smoothstep(1.16, 1.32, abs(vCabin.x)));
  float well = seatBack * (1. - smoothstep(.37, .91, vCabin.y));
  float uplight = .62 + .38 * local.y;
  float cove = smoothstep(1.89, 2.21, vCabin.y) * smoothstep(.67, 1.28, abs(vCabin.x));
  irradiance *= sheltering * (1. - .56 * cabin);
  irradiance += lamp * vec3(1.57, 1.44, 1.24) * divider + portal * vec3(.42, .61, .87) * abs(local.x);
  irradiance += vec3(.374, .54, .772) * skyBand;
  irradiance += cabin * (.21 + .41 * uplight) * vec3(.17, .204, .247);
  float opening = abs(fract(vCabin.z * .531 + .19 * vCabin.x) - .5);
  float rail = 1. - smoothstep(.012, .081, abs(abs(vCabin.x) - .46 + .11 * vCabin.z));
  float streak = smoothstep(.12, .23, opening) * (1. - .58 * rail);
  irradiance += floorTile * (.47 + .82 * frame) * (1. - .38 * lane)
    * (vec3(.36, .454, .61) + vec3(1.34, 1.09, .72) * streak * daylight);
  irradiance *= 1. - cabin * (.57 * well + .33 * cove);
  radiance *= sheltering * (1. - .79 * cabin);
  // Carry reflected windows around the curved rails rather than lighting
  // every painted tube with one constant stripe.
  float b = dot(bounce, vUp), a = dot(bounce, vRight);
  float strip = abs(abs(vCabin.x + offset.y * a / max(.08, b)) - .503);
  float blur = roughnessFactor * roughnessFactor;
  float stripLight = (1. - smoothstep(.027, .127 + 1.51 * blur, strip)) * smoothstep(.0, .12, b);
  float gap = abs(fract((vCabin.z + offset.y * dot(bounce, cross(vRight, vUp)) / max(.08, b)) / 1.86) - .5);
  stripLight *= mix(.67 + .33 * frame, 1. - smoothstep(.427, .5, gap), 1. - smoothstep(.27, .65, roughnessFactor));
  float glass = smoothstep(.51, .82, abs(a)) * (1. - smoothstep(.18, .47, abs(b))) * (.21 + .79 * frame);
  radiance += cabin * (vec3(3.71, 3.36, 2.92) * stripLight + vec3(.98, 1.18, 1.32) * glass * daylight)
    * (1. - .77 * roughnessFactor);
  reflectedLight.directDiffuse *= 1. - cabin * (.79 - .48 * portal);
  reflectedLight.directSpecular *= 1. - cabin * (.72 - .4 * portal);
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
    diffuseColor.a = .123 + .106 * rim + .16 * edge + .115 * strip;
    outgoingLight = vec3(.035, .062, .074) + strip * vec3(.63, .51, .42);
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
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${illumination}`)
        .replace('#include <opaque_fragment>', /* glsl */`
          #include <opaque_fragment>
          // Negative alpha in the HDR surface marks the moving aisle.
          // The contact pass cannot infer its height from the station.
          if (floorTile > .5 && abs(vCabin.y) < .01) gl_FragColor.a = -1. + .56 * roughnessFactor;
        `);
    }
  };
}
