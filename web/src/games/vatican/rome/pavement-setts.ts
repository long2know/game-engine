import type * as THREE from 'three';

export const settFeatures = /* glsl */`
  vec3 viaSeed(vec2 cell) {
    vec3 h = fract(cell.xyx * vec3(.1031, .1137, .0973));
    h += dot(h, h.yzx + 19.19);
    return fract((h.xxy + h.yzz) * h.zyx);
  }

  struct Sett {
    vec2 off;
    vec3 key;
    float inset, face, crown;
    vec3 color;
    float height, rough;
  };

  Sett weatherSetts(vec3 stone, vec2 grid, float relief, vec4 district, vec3 grain, vec4 grit, float chip, float detail) {
    Sett s;
    s.key = viaSeed(floor(grid));
    s.off = fract(grid) - .5;
    // Individual stones settle a little out of square. Buried edges and
    // chipped corners catch more sand than the polished centre of a sett.
    vec2 a = abs(s.off + .243 * (s.key.y - .5) * vec2(-s.off.y, s.off.x));
    float notch = smoothstep(.55, .83, grit.a + .34 * chip);
    s.inset = .497 - max(max(a.x, a.y), (.551 + .149 * s.key.z) * (a.x + a.y))
      + .096 * (grit.b - .5) + .074 * chip - .061 * notch;
    s.face = smoothstep(.012, .11, s.inset) * detail;
    s.crown = mix(.44, smoothstep(.255, .549, relief), detail);

    // Lots of bluer lava alternate with dusty, iron-stained runs. Keep these
    // changes in street metres, so they outlast the individual stones' mips.
    float lot = smoothstep(.27, .75, .42 * district.g + .36 * district.b + .22 * grain.r);
    float runoff = smoothstep(.52, .79, .49 * district.a + .34 * grain.g + .17 * grit.r);
    vec3 tone = mix(vec3(.60, .676, .776), vec3(1.21, 1.117, .985), lot);
    tone *= mix(vec3(.59, .67, .77), vec3(1.38, 1.29, 1.19), mix(.5, s.key.x, s.face));
    s.color = stone * tone * (.95 + .124 * s.crown - .24 * runoff);

    // Sand packs some joints almost flush; others wash out down to the bed.
    float seam = (1. - smoothstep(.014, .126, s.inset)) * (1. - .68 * s.crown) * detail;
    float sand = smoothstep(.29, .73, .38 * grain.b + .32 * district.a + .3 * grit.g + .27 * chip);
    vec3 bed = mix(vec3(.028, .024, .022), vec3(.185, .156, .122), sand);
    s.color = mix(s.color, bed * (.69 + .62 * grit.a + .43 * chip), .68 * seam);
    float cant = dot(s.key.xy - .5, s.off) * .009;
    s.height = .64 * bumpScale * (relief - .38) + (.0051 * (s.key.z - .5) + cant) * s.face
      - .0026 * seam * (1. - sand) + .00071 * chip;
    s.rough = clamp(.86 - .33 * s.crown + .1 * seam + .08 * runoff + .12 * (grit.a - .5), .47, .96);
    return s;
  }
`;

// Twenty stones per scan. Different widths and starting stones per course
// break the long sightlines; measure the footprint before the phase jump so
// the change of row doesn't pull a blurred mip into both sides of the joint.
export const settScan = /* glsl */`
  float pixel = max(.001, length(fwidth(via)));
  float closeUp = 1. - smoothstep(.023, .092, pixel);
  vec4 district = texture2D(strata, mat2(.0161, .0077, -.0077, .0161) * via);
  vec4 grit = texture2D(strata, mat2(.54, -.37, .37, .54) * via);
  vec2 grid = settUV * 20. + courseShift * (district.rg - .5) + .57 * (district.ba - .5)
    + vec2(.185, .082) * (grit.rg - .5);
  vec3 row = viaSeed(vec2(floor(grid.y), 83.));
  vec2 scale = vec2(.93 + .14 * row.x, 1.);
  vec2 dx = .05 * scale * dFdx(grid), dy = .05 * scale * dFdy(grid);
  grid.x = grid.x * scale.x + 20. * row.y;
  diffuseColor *= textureGrad(map, grid * .05, dx, dy);
  float relief = textureGrad(bumpMap, grid * .05, dx, dy).r;
`;

export const settNormal = /* glsl */`
  // Keep daylight's normal hook, but don't emboss the original grid over
  // the composite height, asphalt, travertine or grass.
  vec2 slope = vec2(dFdx(viaHeight), dFdy(viaHeight)) /
    max(vec2(.002), vec2(length(dFdx(vViewPosition)), length(dFdy(vViewPosition))));
  normal = perturbNormalArb(-vViewPosition, normal, clamp(slope, -.67, .67), faceDirection);
  #undef USE_BUMPMAP
  #include <normal_fragment_maps>
  #define USE_BUMPMAP
`;

export function installSetts(surface: THREE.MeshStandardMaterial, tile: number, inlay = '') {
  surface.customProgramCacheKey = () => `roma-setts/${surface.name}/${tile}`;
  surface.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${settFeatures}\nvoid main() {`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 via = vMapUv * ${tile.toFixed(3)};
        vec2 settUV = vMapUv;
        float courseShift = 2.36;
        ${settScan}
        vec3 grain = texture2D(strata, via * .1885).rgb;
        Sett sett = weatherSetts(diffuseColor.rgb, grid, relief, district, grain, grit, .45 * (grit.a - .5), closeUp);
        ${inlay}
        diffuseColor.rgb = sett.color;
        float viaHeight = sett.height;
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = sett.rough;')
      .replace('#include <normal_fragment_maps>', settNormal);
  };
}
