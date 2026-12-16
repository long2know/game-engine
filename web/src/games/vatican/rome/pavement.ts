import type * as THREE from 'three';
import { pantheon } from './sites';

const features = /* glsl */`
  vec3 viaSeed(vec2 cell) {
    vec3 h = fract(cell.xyx * vec3(.1031, .1137, .0973));
    h += dot(h, h.yzx + 19.19);
    return fract((h.xxy + h.yzz) * h.zyx);
  }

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

// Bend the courses, not the land-use mask. The colour and relief scans have
// twenty rows of sampietrini per tile; keep their sockets registered.
const courses = /* glsl */`
  vec2 via = vMapUv * 2.44;
  vec4 district = texture2D(strata, mat2(.0161, .0077, -.0077, .0161) * via);
  vec2 settUV = vMapUv;
  vec2 axis = vec2(${Math.cos(pantheon.turn)}, ${Math.sin(pantheon.turn)});
  vec2 piazza = mat2(axis, -axis.y, axis.x) * (via - vec2(${pantheon.x}, ${pantheon.z}));
  vec2 limits = vec2(25., 21.) - abs(piazza - vec2(74., .0));
  float border = min(limits.x, limits.y);
  float apron = step(.0, border);
  if (apron > .0) {
    // Bow the rows between shared spring lines. Both scans follow the same
    // arc; the two straight courses around the perimeter close the cut ends.
    float lateral = mod(piazza.y + .854, 1.708) - .854;
    float rise = sqrt(1.26 - lateral * lateral) - .729;
    settUV = (piazza + vec2(border > .244 ? rise : .0, .0)) / 2.44;
  }
  settUV += mix(.148, .041, apron) * (district.rg - .5) + .027 * (district.ba - .5);
  diffuseColor *= texture2D(map, settUV);
`;

function wear(high: boolean) {
  return /* glsl */`
  float viaPaved = 1. - smoothstep(.02, .62, cover.g);
  float viaHeight = .0, viaRough = roughness;
  float pixel = max(.001, length(fwidth(via)));
  float closeUp = 1. - smoothstep(.023, .092, pixel);
  float relief = texture2D(bumpMap, settUV).r;
  vec4 grit = texture2D(strata, mat2(.54, -.37, .37, .54) * via);
  float chip = ${high ? 'texture2D(mineral, via.yx * 1.61).r' : 'speckle'} - .5;
  float damp = viaPaved * smoothstep(.41, .7, district.b + .12 * grain.b);
  float waterline = -vSettlement + .013 * (grain.r - .5) + .005 * (grit.g - .5);
  float film = damp * smoothstep(.012, .019, waterline);

  if (viaPaved > .0) {
    // Blue distinguishes minor (.38) and arterial (.77+) roads. Old lanes
    // change surface by stretch, rather than showing stone joints through tar.
    float asphalt = (1. - apron) * smoothstep(.34, .45, cover.b + .35 * (district.r - .5)
      + .09 * (district.b - .5) + .052 * (grain.g - .5) + .023 * (grit.r - .5));
    vec2 sett = settUV * 20.;
    vec3 key = viaSeed(floor(sett));
    vec2 off = fract(sett) - .5;
    vec2 a = abs(off);
    float inset = .5 - max(max(a.x, a.y), .62 * (a.x + a.y)) + .053 * (grit.b - .5) + .051 * chip;
    float face = smoothstep(.008, .097, inset) * closeUp;
    float crown = smoothstep(.23, .49, relief);

    // Utility cuts follow whole courses on stone. On asphalt a torn, oxidised
    // lip surrounds the newer binder, with loose aggregate at the join.
    vec3 cut;
    vec2 q = viaLocal(via - off * (.122 * closeUp * (1. - asphalt)), 4.74, cut);
    vec3 work = fract(cut.zxy * vec3(7.71, 13.32, 9.61));
    vec2 box = abs(q) - vec2(.17 + .39 * work.x, .41 + .76 * work.y);
    float edge = length(max(box, .0)) + min(.0, max(box.x, box.y)) - .033 - .17 * cut.x;
    edge += (.13 + .16 * cut.x) * (grain.g - .5) + .081 * (grain.b - .5) + .034 * (grit.b - .5) + .037 * chip;
    float cutIn = step(.21 + .61 * apron, work.z) * (1. - smoothstep(.11, .39, pixel));
    float repair = cutIn * (1. - smoothstep(-.012 - .5 * pixel, .012 + .5 * pixel, edge));
    float joint = cutIn * closeUp * (1. - smoothstep(.006, .026 + .4 * pixel, abs(edge)));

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
      float width = .006 + .009 * fork.r + .006 * (grit.a - .5);
      float exposed = closeUp * (1. - .86 * repair);
      split = exposed * (1. - smoothstep(.0, width * 1.7 + .45 * pixel, d)) * min(1., 2. * width / pixel);
      shoulder = exposed * (1. - smoothstep(.009, .057, d));
    }

    float eroded = smoothstep(.62, .8, dot(grain.gb, vec2(.28, .24)) + dot(grit.ra, vec2(.31, .17))
      + .17 * joint + .21 * shoulder + .13 * (district.g - .5));
    float fleck = smoothstep(.6, .86, grit.a + .81 * chip);
    float wear = mix(district.g, district.b, .58);
    vec3 tar = road * mix(vec3(.67, .72, .82), vec3(1.37, 1.26, 1.14), wear);
    tar *= mix(vec3(1.), mix(vec3(.47, .53, .61), vec3(1.31, 1.22, 1.09), cut.z), repair);
    tar *= max(.12, 1. + .84 * chip + .29 * (grit.a - .5) + eroded * (1.12 * fleck - .28) - .42 * joint);
    float tarHeight = .0017 * chip + .0011 * (grit.a - .5) + .003 * repair - .0032 * joint
      - .0037 * eroded * (1. - .7 * fleck);

    float missing = max(step(key.y, .0014), step(key.y, .028) * smoothstep(.69, .84, district.g));
    float broken = max(missing, eroded * (1. - smoothstep(.06, .26, inset)));
    float cavity = face * broken * (1. - .93 * repair);
    vec3 fill = vec3(.061, .046, .032) * (.55 + .73 * grit.g + 1.24 * fleck + chip)
      * (.48 + .52 * smoothstep(.065, .27, inset));
    vec3 basalt = stone * mix(vec3(.73, .77, .85), vec3(1.26, 1.21, 1.14), mix(.5, key.x, face));
    basalt *= (.65 + .29 * wear + .14 * crown) * (1. - .22 * joint);
    basalt *= vec3(1.14, 1.04, .94) * (1. - .34 * (1. - smoothstep(.0, .026, abs(border - .244))));
    basalt *= mix(vec3(1.), mix(vec3(.62, .71, .83), vec3(1.31, 1.19, 1.07), cut.z), repair);
    basalt = mix(basalt, fill, cavity);
    float stoneHeight = mix(.74 * bumpScale * (relief - .37) + .003 * (key.z - .5) * face,
      -.013 + .002 * (grit.a - .5) + .002 * fleck, cavity);

    float fissure = split * mix(.38, 1., asphalt);
    vec3 worn = mix(basalt, tar, asphalt) * (1. + .14 * shoulder - .86 * fissure);
    float tyreWear = .0;
    if (via.y > 296. && via.y < 754.) {
      float axisX = via.x - .042 * max(0., via.y - 324.);
      float lateral = abs(axisX);
      if (lateral < 10.78) {
        // Tyre-polished tracks, oil near parked engines, broken pigment in
        // the crowns of the stones. Keep paint out of the open cross streets.
        float lane = mix(6.86, 5.45, smoothstep(375., 393., via.y));
        float groove = abs(abs(lateral - lane) - .74) + .27 * (district.b - .5);
        float polish = (1. - smoothstep(.09, .49, groove)) * smoothstep(333., 350., via.y);
        float forecourt = smoothstep(7.9, 8.6, lateral);
        float oil = forecourt * smoothstep(.59, .77, .47 * grain.r + .38 * grit.g + .15 * district.b);
        worn *= 1. - .22 * polish - .51 * oil;
        float station = via.y + .042 * axisX - 302.;
        float crossing = mod(station + 9., 17.17);
        float island = floor((station + 9.) / 17.17);
        float open = min(min(abs(island - 4.), abs(island - 10.)), min(abs(island - 15.), abs(island - 21.)));
        float chalk = abs(lateral - 7.89);
        float end = abs(fract((via.y - 304.) / 6.1) - .5) * 6.1;
        float notch = max(end, 7.84 - lateral);
        float paintEdge = min(chalk, notch) + .059 * (grit.r - .5);
        float stripe = 1. - smoothstep(.034, .065 + pixel * .33, paintEdge);
        float scuff = .28 * grain.r + .4 * grit.g + .31 * grit.b + .52 * chip;
        float pigment = smoothstep(.33, .59, scuff) * (.29 + .71 * crown) * (1. - fissure);
        vec3 paint = mix(vec3(.62, .54, .383), vec3(.752, .429, .061), step(.55, district.r));
        worn = mix(worn, paint, stripe * pigment * step(.5, open) * smoothstep(.0, 1., crossing) * closeUp);
        tyreWear = max(polish, oil);
      }
    }
    // Apply a ratio so terrain's contact shading and dip tint survive.
    diffuseColor.rgb *= mix(vec3(1.), worn / max(mix(stone, road, cover.b), vec3(.01)), viaPaved);
    viaHeight = viaPaved * (mix(stoneHeight, tarHeight, asphalt) - .0041 * fissure);
    float stoneRough = mix(.88 - .27 * crown, .94, cavity);
    viaRough = clamp(mix(stoneRough, .71 + .17 * wear - .11 * repair, asphalt)
      + .16 * eroded + .12 * fissure, .48, .98);
    viaRough = mix(viaRough, .43, tyreWear);
    viaRough = mix(viaRough, .17, film);
    viaHeight *= 1. - .92 * film;
    diffuseColor.rgb *= 1. - .36 * damp * smoothstep(-.005, .013, waterline + .022 * shadow);
  }
`;
}

export function installPavement(surface: THREE.MeshStandardMaterial, high: boolean) {
  const compile = surface.onBeforeCompile, key = surface.customProgramCacheKey();
  surface.customProgramCacheKey = () => `${key}/roma-pavement/${high}`;
  surface.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${features}\nvoid main() {`)
      .replace('#include <map_fragment>', courses)
      .replace('#include <color_fragment>', `${wear(high)}\n#include <color_fragment>`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, viaRough, viaPaved);
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        // The composite height already includes the sett scan. Keep daylight's
        // normal hook but don't emboss the unmodified scan over tar or grass.
        vec2 slope = vec2(dFdx(viaHeight), dFdy(viaHeight)) /
          max(vec2(.002), vec2(length(dFdx(vViewPosition)), length(dFdy(vViewPosition))));
        normal = perturbNormalArb(-vViewPosition, normal, clamp(slope, -.67, .67), faceDirection);
        #undef USE_BUMPMAP
        #include <normal_fragment_maps>
        #define USE_BUMPMAP
      `)
      .replace('#include <opaque_fragment>', /* glsl */`
        // Warm light returning from the lime and brick walls of the lanes.
        outgoingLight += viaPaved * diffuseColor.rgb * vec3(.205, .142, .081);
        if (film > .0) {
          vec3 reflection = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
          float sky = smoothstep(.14, .74, reflection.y + .12 * (grit.r - .5));
          float fresnel = pow(1. - clamp(dot(normalize(vViewPosition), normal), .0, 1.), 4.);
          vec3 gleam = mix(vec3(.15, .107, .067), vec3(.62, .79, 1.), sky);
          outgoingLight = mix(outgoingLight, gleam, film * (.12 + .65 * fresnel));
        }
        #include <opaque_fragment>
      `);
  };
}
