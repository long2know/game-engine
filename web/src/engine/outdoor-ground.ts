import type * as THREE from 'three';
import { wetNormal } from '../games/vatican/dusk';
import { meadowSurface } from '../games/vatican/rome/country/meadow-surface';
import { asphaltFeatures, asphaltWear } from '../games/vatican/rome/pavement';
import type { OutdoorAssets } from './outdoor-assets';

const mineral = /* glsl */`
  vec2 via = vMapUv;
  vec4 district = texture2D(strata, mat2(.0161, .0077, -.0077, .0161) * via);
  vec3 grain = texture2D(strata, via * .1885).rgb;
  vec4 grit = texture2D(strata, mat2(.54, -.37, .37, .54) * via);
  vec3 swatch = clamp(texture2D(map, via / 1.53 + .043 * grain.rg).rgb * outdoorGain, vec3(.16), vec3(2.7));
  float chip = texture2D(outdoorLime, via.yx * 1.61).r - .5;
`;

const surfaces = {
  asphalt: /* glsl */`
    ${mineral}
    float pixel = max(.001, length(fwidth(via)));
    float closeUp = 1. - smoothstep(.023, .092, pixel);
    float apron = .0;
    vec3 road = mix(vec3(1.), swatch, .68) * (.51 + .51 * chip + .36 * grain.r);
    vec3 cut;
    vec2 q = viaLocal(via, 4.74, cut);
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
    ${mineral}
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
        ${kind === 'asphalt' ? wetNormal + asphaltFeatures : ''}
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
