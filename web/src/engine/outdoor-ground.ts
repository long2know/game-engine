import type * as THREE from 'three';
import { viaSeed } from '../games/vatican/dusk';
import { meadowSurface } from '../games/vatican/rome/country/meadow-surface';
import { asphaltFeatures, asphaltWear } from '../games/vatican/rome/pavement';
import type { OutdoorAssets } from './outdoor-assets';

const district = /* glsl */`
  vec2 via = vMapUv;
  vec4 district = texture2D(strata, mat2(.0161, .0077, -.0077, .0161) * via);
`;

const mineral = /* glsl */`
  ${district}
  vec3 grain = texture2D(strata, via * .1885).rgb;
  vec4 grit = texture2D(strata, mat2(.54, -.37, .37, .54) * via);
  vec3 swatch = clamp(texture2D(map, via / 1.53 + .043 * grain.rg).rgb * outdoorGain, vec3(.16), vec3(2.7));
  float chip = texture2D(outdoorLime, via.yx * 1.61).r - .5;
`;

const roadSamples = /* glsl */`
  ${viaSeed}
  vec4 aggregate(vec2 cell, vec2 p, vec2 dx, vec2 dy) {
    vec3 key = viaSeed(cell);
    vec2 axis = normalize(key.yz - vec2(.5001, .5));
    mat2 rotate = mat2(axis, -axis.y, axis.x);
    vec2 at = rotate * p + key.xy, u = rotate * dx, v = rotate * dy;
    vec3 stone = textureGrad(map, at / 1.53, u / 1.53, v / 1.53).rgb;
    float lime = textureGrad(outdoorLime, at * 1.61, u * 1.61, v * 1.61).r;
    return vec4(stone * outdoorGain - 1., lime - .5);
  }

  // Adjacent triangles share their two edge samples. Blend deviations
  // with unit-length weights to keep the aggregate's contrast, and take
  // derivatives before changing frames so moving mip seams never appear.
  vec4 roadMineral(vec2 p) {
    vec2 grid = mat2(1., .0, -.57735, 1.1547) * p;
    vec2 f = fract(grid);
    float upper = step(1., f.x + f.y), side = 1. - 2. * upper;
    vec2 cell = floor(grid) + upper;
    f = mix(f, 1. - f, upper);
    vec3 w = vec3(1. - f.x - f.y, f);
    w = normalize(w * w);
    vec2 dx = dFdx(p), dy = dFdy(p);
    return w.x * aggregate(cell, p, dx, dy)
         + w.y * aggregate(cell + vec2(side, .0), p, dx, dy)
         + w.z * aggregate(cell + vec2(.0, side), p, dx, dy);
  }
`;

const roadBed = /* glsl */`
  ${district}
  vec2 bed = via + .63 * (district.rg - .5);
  vec3 grain = texture2D(strata, mat2(.164, .093, -.093, .164) * bed).rgb;
  vec4 grit = texture2D(strata, mat2(.54, -.37, .37, .54) * bed);
  vec4 stone = roadMineral(via + .064 * (grain.rg - .5));
  vec3 swatch = clamp(1. + stone.rgb, vec3(.16), vec3(2.7));
  float chip = clamp(stone.a, -.5, .5);
`;

const surfaces = {
  asphalt: /* glsl */`
    ${roadBed}
    float pixel = max(.001, length(fwidth(via)));
    float closeUp = 1. - smoothstep(.023, .092, pixel);
    float apron = .0;
    vec3 road = mix(vec3(1.), swatch, .68) * (.51 + .51 * chip + .36 * grain.r);
    vec3 cut;
    vec2 q = viaLocal(mat2(.917, .399, -.399, .917) * via, 4.74, cut);
    ${asphaltWear(true)}
    diffuseColor.rgb *= tar * (1. + .14 * shoulder - .86 * split);
    float outdoorHeight = tarHeight - .0041 * split;
    float outdoorRough = .17 * (wear - .5) - .11 * repair + .16 * eroded + .12 * split;
  `,
  grass: /* glsl */`
    vec2 ground = vMapUv;
    ${meadowSurface}
    vec3 bed = texture2D(outdoorGravel, scatter * .425 + .064 * tuft.rg).rgb;
    float soil = smoothstep(.61, .82, .52 * broad.b + .33 * tuft.g + .15 * grain.b);
    diffuseColor.rgb *= mix(lawn, bed * vec3(.34, .243, .152), soil);
    float outdoorHeight = .004 * grain.g + .014 * tuft.b + .0012 * grit.g + .003 * bed.g;
    float outdoorRough = .12 * (tuft.r - .5);
  `,
  concrete: /* glsl */`
    ${mineral}
    float stain = smoothstep(.42, .8, .53 * district.b + .47 * grain.r);
    diffuseColor.rgb *= swatch * (1. + .34 * chip - .28 * stain);
    float outdoorHeight = .0027 * chip + .0021 * swatch.g;
    float outdoorRough = .16 * (grit.r - .5);
  `,
  marking: /* glsl */`
    ${roadBed}
    float pigment = smoothstep(.22, .49, .29 * grain.r + .41 * grit.g + .3 * district.b + .24 * chip);
    diffuseColor.rgb *= mix(vec3(1.), swatch, .36) * (.22 + .78 * pigment);
    float outdoorHeight = .001 * pigment + .0008 * chip;
    float outdoorRough = .11 * (1. - pigment);
  `,
};

/** UVs are in metres. Bind the mesh to Outdoor lighting for the shared atmosphere and wear field. */
export function applyOutdoorGround(material: THREE.MeshStandardMaterial, assets: OutdoorAssets,
  kind: keyof typeof surfaces) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.map = kind === 'grass' ? assets.grass : assets.concrete;
  material.customProgramCacheKey = () => `${key}/outdoor-ground/${kind}`;
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.outdoorGain = { value: assets.concreteGain };
    shader.uniforms.outdoorLime = { value: assets.plaster };
    shader.uniforms.outdoorGravel = { value: assets.gravel };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */`
        uniform vec3 outdoorGain;
        uniform sampler2D outdoorLime, outdoorGravel;
        ${kind === 'asphalt' || kind === 'marking' ? roadSamples : ''}
        ${kind === 'asphalt' ? asphaltFeatures : ''}
        void main() {`)
      .replace('#include <map_fragment>', surfaces[kind])
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + outdoorRough, .34, 1.);
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        #include <normal_fragment_maps>
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 u = cross(dy, normal), v = cross(normal, dx);
        float area = dot(dx, u);
        vec3 slope = u * dFdx(outdoorHeight) + v * dFdy(outdoorHeight);
        normal = normalize(max(1e-10, abs(area)) * normal - sign(area) * slope);
      `);
  };
  material.needsUpdate = true;
}
