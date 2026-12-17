import type * as THREE from 'three';
import { wetNormal } from '../dusk';

export const settFeatures = /* glsl */`
  ${wetNormal}

  float runoffFilm(float hollow, float crown, float pixel) {
    float edge = min(.11, .56 * pixel);
    float puddle = smoothstep(.513 - edge, .595 + edge, hollow + .043 * (1. - crown));
    float sheen = .083 + .182 * (1. - crown);
    return mix(sheen, .986, puddle);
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

export const rainRipple = /* glsl */`
  if (outbreak && closeUp > .0) {
    vec2 cell = via * 2.7;
    vec3 drop = viaSeed(floor(cell));
    float age = fract(weatherTime * 1.68 + drop.z);
    float radius = length(fract(cell) - .5 - .43 * (drop.xy - .5));
    float ring = 1. - smoothstep(.0, .037, abs(radius - .28 * age));
    viaHeight += .0014 * film * ring * closeUp * (1. - age);
  }
`;

// The sky and street lamps remain available outside the frame and on Low.
// The High contact pass also uses the inverse film weight in the alpha channel.
export const wetFinish = /* glsl */`
  if (film > .0) {
    vec3 reflection = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
    float sky = smoothstep(.14, .74, reflection.y + .12 * (grit.r - .5));
    float fresnel = pow(1. - clamp(dot(normalize(vViewPosition), normal), .0, 1.), 4.);
    vec3 gleam = mix(vec3(.15, .107, .067), vec3(.62, .79, 1.), sky);
    if (dusk) {
      vec3 eye = normalize(cameraPosition - tourPoint);
      vec3 wet = waterNormal(inverseTransformDirection(normal, viewMatrix), tourPoint.xz, film, pixel);
      reflection = reflect(-eye, wet);
      fresnel = pow(1. - saturate(dot(eye, wet)), 3.);
      // Low and disoccluded rays see the same open sky, attenuated where
      // the street's measured skyline hides it behind the opposite wall.
      vec2 ahead = (tourPoint.zx + 8. * reflection.zx - streetBounds.xy) / streetBounds.zw;
      float roofs = textureLod(streetSky, ahead, .0).r;
      float opening = smoothstep(.02, .85, reflection.y + .36 - .72 * roofs);
      gleam = mix(vec3(.072, .058, .051), eveningSky(reflection), opening);
      for (int i = 0; i < streetLights.length(); i++) {
        vec3 delta = streetLights[i].xyz - tourPoint;
        float d2 = dot(delta, delta);
        if (d2 > 900. || streetLights[i].w == .0) continue;
        vec3 direction = delta * inversesqrt(max(.001, d2));
        float stripe = dot(reflection.xz, direction.xz) / max(.001, length(reflection.xz) * length(direction.xz));
        float alignment = saturate(dot(direction, reflection));
        float streak = pow(saturate(stripe), 148. + 316. * film) * pow(alignment, 16. + 24. * film);
        float bulb = pow(alignment, 443. + 611. * film);
        gleam += vec3(1., .415, .123) * streetLights[i].w * (.71 * streak + 2.27 * bulb)
          * (1. - smoothstep(484., 900., d2)) / (1. + .052 * d2);
      }
    } else if (outbreak) {
      gleam = ashLight(reflection);
      float moon = pow(max(.0, dot(lightDirection, reflection)), 243.);
      gleam += vec3(.53, .74, 1.12) * moon;
      for (int i = 0; i < streetLights.length(); i++) {
        vec3 delta = streetLights[i].xyz - tourPoint;
        float energy = streetLights[i].w;
        vec3 colour = energy > .0 ? vec3(1., .183, .023) : vec3(.51, .72, 1.);
        float alignment = max(.0, dot(reflection, normalize(delta)));
        float streak = pow(alignment, 39. + 92. * film);
        gleam += colour * abs(energy) * streak / (1. + .067 * dot(delta, delta));
      }
    }
    outgoingLight = mix(outgoingLight, gleam, film * (.12 + .65 * fresnel));
  }
  #include <opaque_fragment>
  if (outbreak || dusk) gl_FragColor.a = 1. - viaPaved * film;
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
        float puddle = .57 * district.b + .31 * grain.r + .12 * grit.g + .087 * (1. - sett.crown);
        float viaPaved = 1., film = outbreak ? .28 + .67 * smoothstep(.48, .71, puddle) : .0;
        if (dusk) film = runoffFilm(.45 * district.b + .37 * grain.r + .15 * grain.g + .03 * grit.g, sett.crown, pixel);
        diffuseColor.rgb = sett.color * (1. - .47 * film);
        float viaHeight = sett.height * (1. - .87 * film);
        ${rainRipple}
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(sett.rough, .18, film);')
      .replace('#include <normal_fragment_maps>', settNormal)
      .replace('#include <opaque_fragment>', wetFinish);
  };
}
