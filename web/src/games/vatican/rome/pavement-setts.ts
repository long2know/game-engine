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
    float lot = smoothstep(.32, .68, .42 * district.g + .36 * district.b + .22 * grain.r);
    float runoff = smoothstep(.52, .79, .49 * district.a + .34 * grain.g + .17 * grit.r);
    vec3 tone = mix(vec3(.69, .74, .803), vec3(1.12, 1.06, .96), lot);
    tone *= mix(vec3(.69, .74, .819), vec3(1.286, 1.22, 1.146), mix(.5, s.key.x, s.face));
    // Worn paths bleach in coherent patches, not stone by stone. Break
    // the uniform highlight on the cut faces with the surviving pits.
    float path = smoothstep(.26, .67, .62 * district.a + .38 * grain.r);
    float pit = smoothstep(.49, .87, grit.g + .84 * chip) * s.face;
    s.color = stone * tone * (.72 + .36 * path + .116 * s.crown - .31 * runoff - .18 * pit);

    // Sand packs some joints almost flush; others wash out down to the bed.
    float seam = (1. - smoothstep(.014, .126, s.inset)) * (1. - .68 * s.crown) * detail;
    float sand = smoothstep(.29, .73, .38 * grain.b + .32 * district.a + .3 * grit.g + .27 * chip);
    vec3 bed = mix(vec3(.028, .024, .022), vec3(.185, .156, .122), sand);
    s.color = mix(s.color, bed * (.69 + .62 * grit.a + .43 * chip), .55 * seam);
    // The filtered scan keeps the lower shoulders in shade even when the
    // cut edges disappear. Only exposed, unpitted stone takes a polish.
    float recess = (1. - smoothstep(.04, .42, relief)) * (1. - .55 * sand);
    float polish = s.crown * s.face * (1. - pit) * (.45 + .55 * path);
    s.color *= 1. + .13 * polish - .55 * recess;
    float cant = dot(s.key.xy - .5, s.off) * .009;
    s.height = .32 * bumpScale * (relief - .38) + (.0024 * (s.key.z - .5) + .43 * cant) * s.face
      - .0021 * seam * (1. - sand) + .00059 * chip - .0015 * pit - .0023 * recess;
    s.rough = clamp(.82 - (.16 + .26 * path) * s.crown + .1 * seam + .08 * runoff
      + .12 * (grit.a - .5) + .135 * pit - .086 * polish, .42, .96);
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
  vec2 scale = vec2(.86 + .25 * row.x, 1.);
  vec2 dx = .05 * scale * dFdx(grid), dy = .05 * scale * dFdy(grid);
  grid.x = grid.x * scale.x + 20. * row.y;
  diffuseColor *= textureGrad(map, grid * .05, dx, dy);
  float relief = textureGrad(bumpMap, grid * .05, dx, dy).r;
`;

// Keep crossings aligned with the breaks between parked cars, including
// when the avenue is still the distant view from St Peter's Square.
export const roadMarkings = /* glsl */`
  float z = via.y + .042 * axisX * step(324., via.y);
  float walk = min(abs(z - 302.6), abs(z - 335.1));
  walk = min(walk, min(abs(z - 429.), min(abs(z - 541.), abs(z - 721.2))));
  float aa = .017 + pixel * .47;
  float bar = abs(fract(axisX / 1.03 + .5) - .5) * 1.03;
  float zebra = max(bar - .237, walk - 1.31);
  float divider = max(abs(lateral - 4.71) - .074, max(294. - z, z - 756.));
  divider = max(divider, max(1.86 - walk, abs(fract(z / 5.36) - .5) - .37));
  float edge = min(zebra, divider) + .071 * (grit.a - .5) + .04 * chip;
  float chalking = 1. - smoothstep(-aa, aa, edge);
  float loss = .29 * grain.r + .41 * grit.g + .3 * district.b + .24 * chip - .059 * repair;
  float paintWear = smoothstep(.29, .58, loss) * mix(.19 + .81 * sett.crown, 1., asphalt);
  worn = mix(worn, vec3(.73, .677, .564), chalking * (.169 + .76 * paintWear) * (1. - fissure));
`;

export const settNormal = /* glsl */`
  // Keep daylight's normal hook, but don't emboss the original grid over
  // the composite height, asphalt, travertine or grass.
  vec2 slope = vec2(dFdx(viaHeight), dFdy(viaHeight)) /
    max(vec2(.002), vec2(length(dFdx(vViewPosition)), length(dFdy(vViewPosition))));
  normal = perturbNormalArb(-vViewPosition, normal, slope * inversesqrt(1. + 5.6 * dot(slope, slope)), faceDirection);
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

// Flush iron gratings in the low courses at the edge of a piazza. Keep
// the discoloured replacement bed on the stones, not on the metal.
export const drainage = /* glsl */`
  void drain(inout Sett sett, vec2 d, vec4 grit, float pixel) {
    if (max(abs(d.x), abs(d.y)) > 1.14) return;
    vec2 edge = abs(d) - vec2(.276, .18);
    float box = max(edge.x, edge.y);
    float aa = min(.11, .004 + .41 * pixel);
    float rim = 1. - smoothstep(-aa, aa, box);
    float seat = 1. - smoothstep(.009, .176, box + .061 * (grit.r - .5));
    float slots = abs(fract(d.x * 21.5 + .5) - .5) / 21.5;
    float cut = max(slots - .012, max(box + .035, .018 - abs(d.y)));
    float gap = 1. - smoothstep(-aa, aa, cut);
    float seam = 1. - smoothstep(.005, .012 + aa, abs(box + .017));
    vec3 iron = mix(vec3(.042, .047, .05), vec3(.181, .109, .059), grit.b * grit.a);
    iron *= (.73 + .46 * grit.r) * (1. - .87 * gap) * (1. - .69 * seam);
    float stain = 1. - smoothstep(.13, 1., length(d * vec2(1.1, .78)) + .26 * (grit.g - .5));
    sett.color = mix(sett.color * (1. - .35 * stain - .23 * seat), iron, rim);
    sett.height = mix(sett.height, -.007 * gap - .004 * seam, rim) - .005 * seat;
    sett.rough = mix(sett.rough, .39, max(rim, .74 * stain));
  }
`;

export function installSetts(surface: THREE.MeshStandardMaterial, tile: number, inlay = '', courses = '', helpers = '') {
  surface.customProgramCacheKey = () => `roma-setts/${surface.name}/${tile}`;
  surface.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${settFeatures}\n${helpers}\nvoid main() {`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 via = vMapUv * ${tile.toFixed(3)};
        vec2 settUV = vMapUv;
        float courseShift = 2.36;
        ${courses}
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
