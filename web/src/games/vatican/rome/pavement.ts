import type * as THREE from 'three';
import { beams, headlights } from './headlights';
import { rainRipple, roadMarkings, settFeatures, settNormal, settScan, wetFinish } from './pavement-setts';
import { pantheon } from './sites';

export const asphaltFeatures = /* glsl */`
  // Stagger the rows and keep the full extent of each cut inside its own cell.
  vec2 viaLocal(vec2 p, float span, out vec3 seed) {
    vec2 q = p / span;
    q.x += .372 * floor(q.y);
    seed = viaSeed(floor(q));
    vec2 axis = normalize(seed.yz - vec2(.5001, .5));
    return mat2(axis.x, -axis.y, axis.y, axis.x) * (fract(q) - .5 + .23 * (seed.xy - .5)) * span;
  }

  float viaSplit(vec2 p, vec2 tip) {
    float t = clamp(dot(p, tip) / dot(tip, tip), .0, 1.);
    return length(p - t * tip) * (1. + 2.4 * t * t);
  }
`;

const features = /* glsl */`
  ${settFeatures}
  ${beams}
  ${asphaltFeatures}

  float fanRise(float across) {
    float lateral = mod(across + .854, 1.708) - .854;
    return sqrt(1.26 - lateral * lateral) - .729;
  }
`;

// Bend the courses, not the land-use or contact masks.
const courses = /* glsl */`
  vec2 via = vMapUv * 2.44;
  vec2 settUV = vMapUv;
  vec2 axis = vec2(${Math.cos(pantheon.turn)}, ${Math.sin(pantheon.turn)});
  vec2 piazza = mat2(axis, -axis.y, axis.x) * (via - vec2(${pantheon.x}, ${pantheon.z}));
  vec2 limits = vec2(25., 21.) - abs(piazza - vec2(74., .0));
  float border = min(limits.x, limits.y);
  float apron = step(.0, border);
  float axisX = via.x - .042 * max(.0, via.y - 324.);
  float fans = smoothstep(288., 294., via.y) * (1. - smoothstep(336., 368., via.y))
    * (1. - smoothstep(9.6, 10.78, abs(axisX)));
  if (apron > .0) {
    // Stagger along the arcs, not across them. Two straight courses around
    // the perimeter close the cut ends.
    settUV = (piazza + vec2(border > .244 ? .28 * fanRise(piazza.y) : .0, .0)).yx / 2.44;
  } else if (fans > .0) {
    // The fanned apron at Piazza Pio XII runs out under the straight
    // road. Keep the tyre wear, drains and parking lines in road space.
    // Follow the broad camber of the approach, not a repeating wave
    // across every wheel track. Patch edges stay in straight road space.
    settUV.y += fans * (.0061 * abs(axisX) + .019 * fanRise(axisX * .47));
  }
  float courseShift = mix(2.96, .82, max(apron, .72 * fans));
  ${settScan}
`;

const paving = /* glsl */`
  float viaPaved = 1. - smoothstep(.02, .62, cover.g);
  float viaHeight = .0, viaRough = roughness;
  float chip = texture2D(mineral, via.yx * 1.61).r - .5;
  float damp = viaPaved * smoothstep(.41, .7, district.b + .12 * grain.b);
  float waterline = -vSettlement + .013 * (grain.r - .5) + .005 * (grit.g - .5);
  float film = damp * smoothstep(.012, .019, waterline);

  if (viaPaved > .0) {
    // Blue distinguishes minor (.38) and arterial (.77+) roads. Old lanes
    // change surface by stretch, rather than showing stone joints through tar.
    Sett sett = weatherSetts(stone, grid, relief, district, grain, grit, chip, closeUp);
    float asphalt = (1. - apron) * smoothstep(.34, .45, cover.b + .35 * (district.r - .5)
      + .09 * (district.b - .5) + .075 * (grain.g - .5) + .04 * (grit.r - .5)
      + .06 * (sett.key.z - .5) * closeUp);

    // Utility cuts follow whole courses on stone. On asphalt a torn, oxidised
    // lip surrounds the newer binder, with loose aggregate at the join.
    vec3 cut;
    vec2 offset = sett.off / scale;
    if (apron > .0) offset = mat2(axis.x, -axis.y, axis.y, axis.x) * offset.yx;
    vec2 q = viaLocal(via - offset * (.122 * closeUp * (1. - asphalt)), 4.74, cut);
`;

// Utility cuts, branching cracks and binder weathering are independent of Rome's land-use mask.
export function asphaltWear(high: boolean) {
  return /* glsl */`
    vec3 work = fract(cut.zxy * vec3(7.71, 13.32, 9.61));
    q.x += .19 * (work.z - .5) * q.y;
    vec2 box = abs(q) - vec2(.19 + .43 * work.x, .41 + .76 * work.y);
    box.x += .19 * step(.61, work.y) * smoothstep(-.045, .045, q.y + .21);
    float edge = length(max(box, .0)) + min(.0, max(box.x, box.y)) - .033 - .17 * cut.x;
    edge += (.13 + .23 * cut.x) * (grain.g - .5) + .103 * (grain.b - .5) + .043 * (grit.b - .5) + .037 * chip;
    float cutIn = step(.21 + .61 * apron, work.z) * (1. - smoothstep(.11, .39, pixel));
    float repair = cutIn * (1. - smoothstep(-.012 - .5 * pixel, .012 + .5 * pixel, edge));
    float joint = cutIn * closeUp * (1. - smoothstep(.006, .026 + .4 * pixel, abs(edge)));
    float lip = cutIn * (1. - repair) * (1. - smoothstep(.023, .14, abs(edge)));

    // Warp a common frame for the trunk and its tapering forks so that the
    // branches stay attached even at the sharpest changes of direction.
    float split = .0, shoulder = .0;
    if (closeUp > .0) {
      vec2 drift = .28 * (grain.rg - .5) + .123 * (grain.gb - .5) + .046 * (grit.gb - .5) + .013 * (grit.ba - .5);
      vec3 fork;
      vec2 p = viaLocal(mat2(.839, -.544, .544, .839) * via + drift, 3.79, fork);
      vec2 up = vec2(.58 * (fork.r - .5), .48 + .68 * fork.g);
      vec2 down = vec2(.71 * (fork.g - .5), -.63 - .51 * fork.b);
      vec2 arm = vec2(-.26 - .52 * fork.b, .41 * fork.r + .08);
      vec2 elbow = p - up * (.16 + .38 * fork.b);
      float d = min(viaSplit(p, up), viaSplit(p, down));
      d = min(d, 1.37 * viaSplit(elbow, arm));
      d = min(d, 1.56 * viaSplit(p - .32 * down, vec2(.23 + .56 * fork.r, .74 * fork.b - .38)));
      ${high ? `d = min(d, 2.07 * viaSplit(elbow - .49 * arm, vec2(-.26, .28 * fork.g - .36)));
      d = min(d, 2.31 * viaSplit(p - .62 * down, vec2(.45 * fork.r - .39, -.23)));` : ''}
      float width = (.006 + .009 * fork.r + .006 * (grit.a - .5)) * (outbreak ? 3.4 : 1.);
      float exposed = closeUp * (1. - .86 * repair);
      split = exposed * (1. - smoothstep(.0, width * 1.7 + .45 * pixel, d)) * min(1., 2. * width / pixel);
      shoulder = exposed * (1. - smoothstep(.009, .057, d));
    }

    float eroded = smoothstep(.62, .8, dot(grain.gb, vec2(.28, .24)) + dot(grit.ra, vec2(.31, .17))
      + .17 * joint + .21 * shoulder + .13 * (district.g - .5));
    float fleck = smoothstep(.6, .86, grit.a + .81 * chip);
    float wear = smoothstep(.21, .79, .48 * district.g + .32 * district.b + .2 * grain.b);
    vec3 tar = road * mix(vec3(.61, .67, .77), vec3(1.38, 1.27, 1.15), wear);
    tar *= mix(vec3(1.), mix(vec3(.44, .49, .56), vec3(1.28, 1.18, 1.07), cut.z), repair);
    tar *= max(.12, 1. + .84 * chip + .29 * (grit.a - .5) + eroded * (1.12 * fleck - .28) - .52 * joint + .2 * lip);
    float tarHeight = .0017 * chip + .0011 * (grit.a - .5) + .003 * repair - .0032 * joint
      - .0037 * eroded * (1. - .7 * fleck);
`;
}

function wear(high: boolean) {
  return /* glsl */`
  ${paving}
  ${asphaltWear(high)}

    float missing = max(step(sett.key.y, .0014), step(sett.key.y, .028) * smoothstep(.69, .84, district.g));
    float broken = max(missing, eroded * (1. - smoothstep(.06, .26, sett.inset)));
    float cavity = sett.face * broken * (1. - .93 * repair);
    vec3 fill = vec3(.061, .046, .032) * (.55 + .73 * grit.g + 1.24 * fleck + chip)
      * (.48 + .52 * smoothstep(.065, .27, sett.inset));
    vec3 basalt = sett.color * (1. - .27 * joint + .12 * lip - .34 * (1. - smoothstep(.0, .026, abs(border - .244))));
    basalt *= mix(vec3(1.), mix(vec3(.49, .58, .72), vec3(1.33, 1.24, 1.085), cut.z), repair);
    basalt = mix(basalt, fill, cavity);
    float stoneHeight = mix(sett.height, -.013 + .002 * (grit.a - .5) + .002 * fleck, cavity);

    float fissure = split * mix(.38, 1., asphalt);
    vec3 worn = mix(basalt, tar, asphalt) * (1. + .14 * shoulder - .86 * fissure);
    float track = .0, traffic = .0, oil = .0;
    if (via.y > 288. && via.y < 754.) {
      float lateral = abs(axisX);
      if (lateral < 10.78) {
        // The outer lanes turn back at both ends of the boulevard. Fainter
        // through tracks continue across the stone apron onto the asphalt.
        float lane = mix(6.86, 5.45, smoothstep(375., 393., via.y));
        float cap = max(.0, max(297. - via.y, via.y - 729.));
        float loop = abs(length(vec2(lateral, cap)) - lane);
        float through = abs(lateral - 2.12 + .46 * (district.g - .5));
        track = min(loop, through) - .74;
        traffic = smoothstep(288., 292., via.y) * (1. - smoothstep(738., 754., via.y));
        traffic *= mix(.74, 1., step(loop, through));

        // Keep the kerb sediment, engine drips and worn parking marks out of
        // the cross streets between islands.
        float station = via.y + .042 * axisX - 302.;
        float crossing = mod(station + 9., 17.17);
        float island = floor((station + 9.) / 17.17);
        float open = min(min(abs(island - 4.), abs(island - 10.)), min(abs(island - 15.), abs(island - 21.)));
        float bay = step(.5, open) * smoothstep(.0, 1., crossing) * smoothstep(295., 297., via.y);
        float drips = abs(lateral - 9.33 + .37 * (grain.r - .5));
        oil = bay * (1. - smoothstep(.12, .85, drips)) * smoothstep(.51, .73, .47 * grain.g + .38 * grit.g + .15 * district.b);
        float gutter = bay * smoothstep(10.18, 10.78, lateral + .26 * (grit.r - .5));
        worn *= 1. - vec3(.28, .32, .39) * gutter * (.41 + .59 * grain.g);
        float chalk = abs(lateral - 7.89);
        float end = abs(fract((via.y - 304.) / 6.1) - .5) * 6.1;
        float notch = max(end, 7.84 - lateral);
        float paintEdge = min(chalk, notch) + .059 * (grit.r - .5);
        float stripe = 1. - smoothstep(.034, .065 + pixel * .33, paintEdge);
        float scuff = .28 * grain.r + .4 * grit.g + .31 * grit.b + .52 * chip;
        float pigment = smoothstep(.33, .59, scuff) * (.29 + .71 * mix(sett.crown, .84, asphalt)) * (1. - fissure);
        vec3 paint = mix(vec3(.62, .54, .383), vec3(.752, .429, .061), step(.55, district.r));
        worn = mix(worn, paint, stripe * pigment * bay * closeUp);
        ${roadMarkings}
        // Utility lids and their darker rings of replacement setts.
        float lidZ = z - 299.4;
        float part = floor((lidZ + 17.) / 34.);
        vec2 radial = vec2(axisX - mix(3.16, -3.63, mod(part, 2.)), mod(lidZ + 17., 34.) - 17.);
        float radius = length(radial);
        if (radius < .537 && part >= .0) {
          vec2 diamond = abs(fract(mat2(.82, -.57, .57, .82) * radial * 31.) - .5);
          float knurl = smoothstep(.21, .41, diamond.x + diamond.y) * (1. - smoothstep(.013, .039, pixel));
          float seat = 1. - smoothstep(.311 - aa, .311 + aa, radius);
          float gap = 1. - smoothstep(.003, .014 + aa, abs(radius - .283));
          float band = 1. - smoothstep(.014, .037 + aa, abs(radius - .251));
          vec3 iron = mix(vec3(.139, .092, .065), vec3(.041, .046, .049), grain.g);
          iron *= .67 + .59 * knurl + .33 * grit.a + .43 * band - .62 * gap;
          worn *= .43 + .57 * smoothstep(.32, .53, radius + .076 * (grit.g - .5));
          worn = mix(worn, iron, seat);
          oil = max(oil, seat * .83);
          float lid = seat * (.0021 * knurl - .006 * gap - .006);
          stoneHeight = mix(stoneHeight, lid, seat);
          tarHeight = mix(tarHeight, lid, seat);
        }
      }
    }
    // Bus 40 bends at its Termini stop. Match the inbound and outbound
    // tangents without introducing a second road mask.
    if (abs(via.y - 3665.) < 17. && abs(via.x + 68.) < 17.) {
      vec2 bus = via - vec2(-68., 3665.);
      float along = dot(bus, vec2(-.67, .742));
      float side = dot(bus, mix(vec2(.583, .812), vec2(.857, .515), smoothstep(-2., 3., along)));
      track = abs(side) - .93;
      traffic = asphalt * (1. - smoothstep(9., 15., abs(along)));
      oil = traffic * (1. - smoothstep(.13, .84, abs(side))) * smoothstep(.55, .77, .66 * grain.r + .34 * grit.g);
      float bay = abs(side) - 1.81;
      float line = min(max(abs(bay), abs(along) - 10.), max(abs(abs(along) - 10.), bay));
      float stripe = abs(fract((along + .75) * .94) - .5);
      float keepFree = max(abs(side - 2.7) - .72, max(stripe - .12, abs(along) - 9.76));
      float marking = min(line - .071, keepFree) + .074 * (grit.r - .5) + .032 * chip;
      float coverage = (1. - smoothstep(-.01 - .42 * pixel, .012 + .42 * pixel, marking))
        * smoothstep(.28, .58, .41 * grain.r + .37 * grit.b + .22 * district.b + .27 * chip);
      worn = mix(worn, vec3(.73, .454, .069), .82 * coverage * (1. - fissure));
    }
    float tyreWear = oil;
    if (traffic > .0 || oil > .0) {
      // A broad wheel-polished band remains between intermittent rubber
      // streaks. A fresh repair or recessed joint picks up much less rubber.
      float groove = abs(track + .27 * (district.b - .5) + .068 * (grain.r - .5));
      float contact = traffic * mix(.37 + .63 * sett.crown, 1., asphalt) * (1. - .67 * repair);
      float polish = contact * (1. - smoothstep(.09, .56, groove)) * (.64 + .36 * district.a);
      float tread = abs(groove - .051) + .017 * (grit.g - .5);
      float rubber = contact * closeUp * (1. - smoothstep(.012, .061 + .21 * pixel, tread))
        * smoothstep(.41, .71, .53 * district.a + .31 * grain.r + .16 * grit.r);
      worn *= (1. - .41 * polish - .38 * rubber) * (1. - .55 * oil);
      tyreWear = max(oil, polish);
    }
    if (dusk) {
      // Accumulate water in the same signed depressions the wheels follow.
      // Capillary darkening covers a larger area than the smooth water skin.
      float basin = dot(district.rb, vec2(.119, .243)) + dot(grain, vec3(.333, .18, .081)) + .044 * grit.g
        + .076 * tyreWear + .041 * fissure - 9.4 * vSettlement;
      film = runoffFilm(basin, mix(sett.crown, .73, asphalt), pixel);
      worn *= mix(vec3(.71, .736, .77), vec3(.29, .322, .36), film);
    } else if (outbreak) {
      // Runoff pools in the modeled dips. Soot collects between setts and
      // at the edge of the film, leaving the wheel tracks relatively clean.
      float drift = dot(district, vec4(.43, .25, .21, .11)) + .33 * (grain.g - .5) + .18 * (grit.b - .5);
      float bed = drift + .36 * shadow + .13 * (1. - sett.crown) - .32 * tyreWear - .29 * film;
      float ash = smoothstep(.47, .72, bed) * (1. - .84 * fissure);
      vec3 dust = vec3(.18, .153, .132) * (.67 + .54 * grit.g + .84 * chip);
      worn = mix(worn * (.46 + .45 * grain.b), dust, .72 * ash);
      worn *= 1. - .62 * smoothstep(.53, .73, district.b + .26 * (grain.r - .5));
      float puddle = .47 * district.b + .28 * grain.r + .19 * grain.g + .06 * grit.a
        - .16 * ash + 9. * waterline + .21 * tyreWear + .09 * (1. - sett.crown);
      film = max(film, .25 + .75 * smoothstep(.465, .64, puddle));
      worn *= 1. - .52 * film;
    }
    // Keep the narrow stone and tyre grooves legible in the lower
    // resolution buffer without sharpening silhouettes in the lens.
    ${high ? '' : `worn *= 1. + closeUp * (.29 * chip + .064 * (grit.g - .5))
      - .083 * fissure - .051 * (1. - sett.face) * closeUp * (1. - asphalt);`}
    // Apply a ratio so terrain's contact shading and dip tint survive.
    diffuseColor.rgb *= mix(vec3(1.), worn / max(mix(stone, road, cover.b), vec3(.01)), viaPaved);
    viaHeight = viaPaved * (mix(stoneHeight, tarHeight, asphalt) - .0041 * fissure);
    float stoneRough = mix(sett.rough, .94, cavity);
    viaRough = clamp(mix(stoneRough, .71 + .17 * wear - .11 * repair, asphalt)
      + .16 * eroded + .12 * fissure, .48, .98);
    viaRough = mix(viaRough, .43, tyreWear);
    viaRough = mix(viaRough, .17, film);
    viaHeight *= (1. - .92 * film) * (1. - .18 * tyreWear);
    ${rainRipple}
    diffuseColor.rgb *= 1. - .36 * damp * smoothstep(-.005, .013, waterline + .022 * shadow);
  }
`;
}

export function installPavement(surface: THREE.MeshStandardMaterial, high: boolean) {
  const compile = surface.onBeforeCompile, key = surface.customProgramCacheKey();
  const headlightsOnRoad = headlights();
  surface.customProgramCacheKey = () => `${key}/roma-pavement/${high}`;
  surface.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.headlights = { value: headlightsOnRoad.lamps };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${features}\nvoid main() {`)
      .replace('#include <map_fragment>', courses)
      .replace('#include <color_fragment>', `${wear(high)}\n#include <color_fragment>`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, viaRough, viaPaved);
      `)
      .replace('#include <normal_fragment_maps>', settNormal)
      .replace('#include <opaque_fragment>', /* glsl */`
        // Warm light returning from the lime and brick walls of the lanes.
        outgoingLight += viaPaved * diffuseColor.rgb * vec3(.205, .142, .081) * (outbreak ? .31 : dusk ? .47 : 1.);
        if (dusk) outgoingLight += viaPaved * dippedBeams(tourPoint, diffuseColor.rgb);
        ${wetFinish}
      `);
  };
  return headlightsOnRoad.update;
}
