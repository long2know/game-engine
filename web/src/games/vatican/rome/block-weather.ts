import type * as THREE from 'three';

// A frontage is at most 24 m long. With the phase offset it still fits
// in a signed short at just under 2 mm per unit.
export const frontageUnits = 512;

const revealShadow = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
    // Reproject the aperture mask towards the sun. Its inner edge is
    // substantially narrower than a texel in the district shadow map.
    if (detail > .0 && exposure > .0) {
      vec2 sunSlope = vec2(dot(sun, across), dot(sun, upright)) / max(.23, exposure);
      vec2 cell = upper ? vec2(4., 3.) : vec2(8., 6.);
      vec2 corner = floor(vMapUv * cell) / cell;
      vec2 lookup = clamp(vMapUv + sunSlope * texels * .16, corner + .002, corner + 1. / cell - .002);
      float opening = 1. - textureGrad(map, lookup, atlasDx, atlasDy).a;
      frontSun *= mix(1., smoothstep(.03, .25, opening), detail * recess);
    }
  #endif
`;

const display = /* glsl */`
  // Fixed brass and timber in front of a contiguous image of the shop.
  // The door looks further into the room than the two display cases.
  vec2 bay = vec2(fract(vMapUv.x * 8.), 1. - fract(vMapUv.y * 6.)) * 512.;
  vec2 sheet = vec2(4096., -3072.);
  float door = step(174., bay.x) * step(bay.x, 337.);
  float centre = vFoot.x + (256. - bay.x) / max(1., sheet.x * texels.x);
  float variety = dusk ? .22 + .65 * vColor.a : .5 + .5 * cos(centre * 2.17);
  vec2 inside = bay + sight * texels * sheet * (.19 + .108 * variety + .29 * door) * detail;
  vec2 stop = clamp(inside, vec2(26., 92.), vec2(486., 482.));
  vec2 uv = vMapUv + (stop - bay) / sheet;
  vec3 room = textureGrad(map, uv, atlasDx, atlasDy).rgb;
  room *= 1. - .85 * smoothstep(.0, 12., length(inside - stop));
  vec2 edge = min(abs(bay - vec2(174., 155.)), abs(bay - vec2(337., 446.)));
  float rail = min(edge.x - 8., edge.y - 6.);
  float frame = 1. - smoothstep(-1.2, 1.2, rail);
  float grip = 1. - smoothstep(1.8, 3.5, max(abs(bay.x - 305.), abs(bay.y - 307.) - 31.));
  vec3 trim = mix(vec3(.021, .041, .038), vec3(.072, .026, .015), variety);
  trim += vec3(.154, .112, .061) * (1. - smoothstep(.0, 1.8, abs(rail + 2.)));
  room *= .56 + .44 * smoothstep(.0, 9., rail);
  vec3 shop = mix(mix(room, trim, frame), vec3(.58, .37, .142), grip) * vColor.rgb;
  diffuseColor.rgb = mix(diffuseColor.rgb, shop, frontGlass);
  frontGlass *= 1. - max(frame, grip);
  if (dusk) {
    vec3 lit = room * vec3(3.15, 1.94, .96) + vec3(.113, .042, .009);
    frontGlow = lit * frontGlass * vColor.a * smoothstep(.0, 5., rail);
  } else frontGlow = room * vec3(.51, .374, .245) * frontGlass * (.61 + .78 * variety);
`;

const rooms = /* glsl */`
  float light = vColor.a;
  if (upper) {
    // Place boundaries between the photographed bays, not across the panes.
    // Both casements and every pane of a sash share one integer room key.
    vec2 tile = vec2(vMapUv.x * 4., (1. - vMapUv.y) * 3.);
    float slot = dot(floor(tile), vec2(1., 4.));
    vec2 uv = fract(tile);
    float column = slot == 1. ? uv.x * 2. : slot == 2. ? uv.x * 6. - .31 :
      slot == 3. ? uv.x * 5. - .44 : slot == 4. ? uv.x * 7. + .18 : uv.x * 4.;
    float row = uv.y * (slot == 1. || slot > 4. ? 4. : 3.);
    float key = floor(255. * vColor.a + .5);
    float room = mod(key + 47. * floor(column) + 83. * floor(row), 251.);
    float pick = mod(room * room, 251.);
    light = pick < (key >= 128. ? 101. : 64.) ? .46 + .01 * mod(room * 19., 54.) : .0;
  }
  vec3 lamp = mix(vec3(1., .341, .072), vec3(1., .638, .283), light);
  float cloth = dot(sampledDiffuseColor.rgb, vec3(.27, .61, .12));
  frontGlow = lamp * (.39 + 1.23 * sqrt(cloth)) * light * frontGlass;
`;

const glass = /* glsl */`
  // A virtual opposite façade: project the reflected ray onto it, with
  // paving below and open sky above. Keep reflected light out of the albedo.
  vec2 opposite = vFoot.xy + 9.7 * sight;
  vec2 street = vec2(.754 + .242 * abs(fract(opposite.x / 36.) * 2. - 1.),
    .671 + .324 * clamp(opposite.y / 15., .0, 1.));
  vec3 oppositeWall = textureGrad(map, street, atlasDx * 1.3, atlasDy * 1.3).rgb;
  oppositeWall = oppositeWall * vec3(.66, .733, .81) * (1. - .59 * exposure) + vec3(.018, .026, .043);
  oppositeWall = mix(vec3(.092, .076, .064), oppositeWall, smoothstep(-.6, .94, opposite.y));
  oppositeWall = mix(oppositeWall, vec3(.58, .74, .98), smoothstep(14., 16., opposite.y));
  float glance = 1. - facing;
  frontReflection = vec4(oppositeWall, frontGlass * (.112 + .72 * pow4(glance)));
`;

// Metres along the wall, above the sloping pavement and above the level
// threshold, then signed distance across the opening in half-widths. Above
// the first storey the third coordinate measures down from the eaves.
export function weatherPlinths(walls: THREE.MeshStandardMaterial, high: boolean) {
  walls.customProgramCacheKey = () => `rome-fronts/${high}`;
  walls.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec4 footing;\nvarying vec4 vFoot;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vFoot = footing / ${frontageUnits}.;`);
    shader.fragmentShader = 'varying vec4 vFoot;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        float frontGlass = .0, frontSun = 1., frontWood = .0;
        vec4 frontReflection = vec4(.0);
        vec3 frontGlow = vec3(.0);
        vec2 atlasDx = dFdx(vMapUv), atlasDy = dFdy(vMapUv);
        vec2 footprint = fwidth(vFoot.xz);
        float pixel = max(footprint.x, footprint.y);
        float detail = 1. - smoothstep(${high ? '.035, .101' : '.019, .062'}, pixel);
        float glazing = dusk && vColor.a > .0 ? 1. - smoothstep(.086, .31, pixel) : detail;
        bool upper = vMapUv.y > .33333;
        if ((upper || (vFoot.y < 6. && vFoot.z >= .0)) && glazing > .0) {
          vec3 n = normalize(vNormal), upright = viewMatrix[1].xyz, across = cross(upright, n);
          float ledge = upper ? vFoot.z : (1. - fract(vMapUv.y * 6.)) * 4.;
          float exposure = .0;
          #if NUM_DIR_LIGHTS > 0
            vec3 sun = directionalLights[0].direction;
            exposure = dot(sun, n);
            float reach = (upper ? .421 : .213) * dot(sun, upright) / max(.22, exposure);
            frontSun = mix(1., smoothstep(reach - .074, reach + .074, ledge), detail);
          #endif
          diffuseColor.rgb *= 1. - .295 * detail * (1. - smoothstep(.045, .58, ledge));
          float finish = 1. - sampledDiffuseColor.a;
          float recess = smoothstep(.046, .268, finish);
          if (recess > .0) {
            vec2 texels = min(vec2(.06, .09), (abs(atlasDx) + abs(atlasDy)) / max(vec2(.0001), footprint));
            ${high ? revealShadow : ''}
            frontGlass = smoothstep(.36, .59, finish) * glazing;
            if (frontGlass > .0) {
              vec3 eye = normalize(vViewPosition);
              float facing = clamp(dot(eye, n), .0, 1.);
              vec2 sight = -vec2(dot(eye, across), dot(eye, upright)) / max(.18, facing);
              if (vMapUv.y > .16667 && !upper && vMapUv.x < .75) { ${display} }
              else if (dusk && vColor.a > .0) { ${rooms} }
              ${glass}
            }
            frontWood = recess * detail * (1. - frontGlass);
          }
          if (upper && detail > .0 && recess < .5) {
            vec4 leak = texture2D(strata, vFoot.xz * vec2(.34, .041));
            float flow = smoothstep(.49, .81, dot(leak, vec4(.38, .29, .21, .12)));
            diffuseColor.rgb *= 1. - flow * detail * (.092 + .159 * (1. - smoothstep(.12, 2.15, ledge)));
          }
        }
        if (!upper && vFoot.y < 6.) {
          float run = vFoot.x, height = vFoot.y, lip = vFoot.z;
          vec3 stone = vec3(.205, .165, .127) + .37 * vColor.rgb;
          if (lip < 0.) diffuseColor.rgb = stone;
          if (detail > 0. && (height < 1. || abs(vFoot.w) > .96)) {
            // Use the daylight material's noise at two scales: capillary
            // damp tracks the street, but runoff falls from level courses.
            vec4 grit = texture2D(strata, vec2(run, height) * vec2(.34, .48));
            vec4 rain = texture2D(strata, vec2(run, lip) * vec2(.61, .049));
            float tooth = texture2D(mineral, vec2(run, height) * .52).r - .5;
            float wall = smoothstep(.96, 1.06, abs(vFoot.w));
            float drip = smoothstep(.48, .77, dot(rain, vec4(.19, .35, .31, .15)));
            float wet = .105 + .42 * grit.r + .29 * rain.g + .091 * tooth;
            float splash = 1. - smoothstep(.024, wet, height);
            float fault = dot(grit, vec4(.16, .31, .27, .26)) + .14 * drip + .48 * tooth;
            float spall = smoothstep(.62, .76, fault);
            float chip = .008 * (grit.a - .5) + .021 * tooth;
            float edge = lip - wall * (.016 * spall + chip);
            vec3 aged = diffuseColor.rgb;
            if (edge < .0) {
              float bed = max(.0, chip - lip) / .24;
              float bond = run * 1.12 + .47 * floor(bed) + .057 * (rain.r - .5) + chip;
              float joint = min(abs(fract(bed + .5) - .5) * .24, abs(fract(bond + .5) - .5) * .89);
              float block = fract(.381 * floor(bond) + .617 * floor(bed));
              float cut = 1. - smoothstep(.002, .011 + .008 * spall + .36 * pixel, joint);
              float bevel = 1. - smoothstep(.009, .024, joint);
              aged = stone * (.79 + .24 * block + .18 * grit.b + .17 * bevel - .64 * cut + .58 * tooth);
            } else {
              float lime = wall * (1. - smoothstep(.05, .74, edge));
              float flake = smoothstep(.65, .71, fault + .09 * splash);
              aged = mix(aged, vec3(.31, .223, .149) * (.61 + .62 * grit.b + tooth), lime * flake * .77);
              float salt = 1. - smoothstep(.014, .086, abs(height - wet * .69));
              aged += vec3(.092, .084, .071) * salt * spall * wall;
              aged *= 1. - .23 * lime * spall - .35 * (1. - smoothstep(.002, .028, edge));
              float crown = smoothstep(.48, 1., fract(vMapUv.y * 6.));
              float reveal = 1. - smoothstep(.008, .032, abs(fract(vMapUv.x * 8. + .5) - .5));
              aged *= 1. - wall * drip * (.16 + .28 * crown) - .24 * reveal;
            }
            float dirt = 1. - smoothstep(.012, .16 + .17 * grit.g, height);
            float travertine = step(.5, vMapUv.x) * step(vMapUv.y, .16666);
            aged *= 1. - (.39 * dirt + splash * (.125 + .19 * drip)) * (1. - .61 * travertine);
            aged *= 1. - vec3(.13, .052, .102) * splash * drip * wall;
            diffuseColor.rgb = mix(diffuseColor.rgb, aged, detail);
          }
        }
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(mix(roughnessFactor, .416, frontWood), .168, frontGlass);
        if (dusk && vFoot.y < 8. && frontGlass < 1.) {
          vec4 stain = texture2D(strata, vFoot.xy * vec2(.62, .046));
          float rivulet = smoothstep(.49, .77, dot(stain, vec4(.41, .31, .19, .09)));
          float base = 1. - smoothstep(.0, .44 + .61 * stain.r, vFoot.y);
          float damp = (1. - frontGlass) * max(base, .76 * rivulet) * (1. - smoothstep(4., 8., vFoot.y));
          diffuseColor.rgb *= 1. - damp * vec3(.32, .285, .238);
          roughnessFactor = mix(roughnessFactor, .324, damp);
        }
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec3 frontColor = diffuseColor.rgb;
        #include <normal_fragment_maps>
        // Daylight adds plaster grain here. Glazing isn't pebbled stucco.
        if (frontGlass + frontWood > .0) {
          normal = normalize(mix(normal, nonPerturbedNormal, .94 * frontGlass + .49 * frontWood));
          diffuseColor.rgb = mix(diffuseColor.rgb, frontColor, frontGlass);
        }
      `)
      .replace('#include <lights_fragment_end>', /* glsl */`
        #include <lights_fragment_end>
        reflectedLight.directDiffuse *= frontSun * (1. - .82 * frontGlass);
        reflectedLight.directSpecular *= frontSun;
      `)
      .replace('#include <opaque_fragment>', /* glsl */`
        if (outbreak) {
          frontGlow *= .036;
          frontReflection.rgb *= vec3(.049, .075, .126);
        } else if (dusk) frontReflection.rgb *= vec3(.16, .225, .38);
        outgoingLight += frontGlow + .117 * frontWood * diffuseColor.rgb;
        outgoingLight = mix(outgoingLight, frontReflection.rgb, frontReflection.a);
        #include <opaque_fragment>
      `);
  };
}
