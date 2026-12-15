import type * as THREE from 'three';

// A frontage is at most 24 m long. With the phase offset it still fits
// in a signed short at just under 2 mm per unit.
export const frontageUnits = 512;

// Metres along the wall, above the sloping pavement and above the level
// threshold, then signed distance across the opening in half-widths.
export function weatherPlinths(walls: THREE.MeshStandardMaterial) {
  walls.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec4 footing;\nvarying vec4 vFoot;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vFoot = footing / ${frontageUnits}.;`);
    shader.fragmentShader = 'varying vec4 vFoot;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        if (vFoot.y < 6.) {
          float run = vFoot.x, height = vFoot.y, lip = vFoot.z;
          vec3 stone = vec3(.205, .165, .127) + .37 * vColor.rgb;
          if (lip < 0.) diffuseColor.rgb = stone;
          float pixel = max(fwidth(run), fwidth(height));
          float detail = 1. - smoothstep(.02, .064, pixel);
          if (detail > 0. && (height < 1. || abs(vFoot.w) > .96)) {
            // Use the daylight material's noise at two scales: capillary
            // damp tracks the street, but runoff falls from level courses.
            vec4 grit = texture2D(strata, vec2(run, height) * vec2(.34, .48));
            vec4 rain = texture2D(strata, vec2(run, lip) * vec2(.61, .049));
            float tooth = texture2D(mineral, vec2(run, height) * .52).r - .5;
            float wall = smoothstep(.96, 1.06, abs(vFoot.w));
            float drip = smoothstep(.48, .77, dot(rain, vec4(.19, .35, .31, .15)));
            float splash = 1. - smoothstep(.03, .18 + .46 * grit.r + .26 * rain.g, height);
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
              aged *= 1. - .23 * lime * spall - .35 * (1. - smoothstep(.002, .028, edge));
              float crown = smoothstep(.48, 1., fract(vMapUv.y * 6.));
              float reveal = 1. - smoothstep(.008, .032, abs(fract(vMapUv.x * 8. + .5) - .5));
              aged *= 1. - wall * drip * (.16 + .28 * crown) - .24 * reveal;
            }
            float dirt = 1. - smoothstep(.012, .16 + .17 * grit.g, height);
            aged *= 1. - .39 * dirt - splash * (.125 + .19 * drip);
            diffuseColor.rgb = mix(diffuseColor.rgb, aged, detail);
          }
        }
      `);
  };
}
