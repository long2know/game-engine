import * as THREE from 'three';

const poolCount = 6;

export function lightPools() {
  return Array.from({ length: poolCount }, () => new THREE.Vector4(0, 0, 0, 0));
}

// Fog on the actual surfaces also reaches Low, reflections and the Vespa mirrors.
export const ashHorizon = /* glsl */`
  vec3 ashLight(vec3 ray) {
    float scatter = pow(max(.0, dot(ray, lightDirection)), 7.);
    return vec3(.022, .034, .057) + vec3(.052, .073, .099) * scatter;
  }

  vec3 throughAsh(vec3 light, vec3 delta) {
    float d = max(.01, length(delta));
    vec3 ray = delta / d;
    float lum = dot(light, vec3(.2126, .7152, .0722));
    vec3 tone = mix(vec3(.74, .95, 1.16), vec3(1.), smoothstep(.024, .35, lum));
    vec3 surface = mix(lum * tone, light, .77 + .22 * smoothstep(.04, .27, light.r - light.b));
    vec2 p = cameraPosition.xz + ray.xz * min(63., .53 * d);
    vec3 dust = texture2D(strata, .0039 * p + vec2(-.0021, .00063) * weatherTime).rgb;
    float bank = dot(dust, vec3(.58, .32, .1));
    float density = (.0063 + .0087 * bank) * (1. - .58 * smoothstep(.08, .72, abs(ray.y)));
    float air = 1. - exp(-density * max(.0, d - 5.) * (.24 + .76 * smoothstep(8., 92., d)));
    return mix(surface, ashLight(ray), air);
  }
`;

// Signed intensities separate the warm fires from the cool lamps. Keep this
// bounded rather than compiling a light variant for every street corner.
export const ashLighting = /* glsl */`
  uniform vec4 streetLights[${poolCount}];
  void nightLight(vec3 p, vec3 n, vec3 ray, float rough, inout vec3 fill, inout vec3 specular) {
    if (dusk) {
      specular *= vec3(.237, .315, .487);
      specular += eveningSky(ray) * (.34 * smoothstep(.0, .37, ray.y));
    } else {
      specular *= vec3(.073, .102, .168);
      vec3 view = cameraPosition - p;
      float facing = max(.0, dot(n, normalize(view)));
      float centre = max(.0, (mat3(viewMatrix) * normalize(view)).z);
      float beam = pow(centre, 8.) / (1. + .113 * dot(view, view));
      fill += vec3(.036, .05, .071) + vec3(1.49, 1.78, 1.98) * (.23 + .77 * facing) * beam;
    }
    for (int i = 0; i < ${poolCount}; i++) {
      vec3 delta = streetLights[i].xyz - p;
      float power = streetLights[i].w;
      float d2 = dot(delta, delta);
      if (d2 > 484. || power == .0) continue;
      vec3 direction = delta * inversesqrt(max(.001, d2));
      vec3 colour = power > .0 ? vec3(1., .196, .028) : vec3(.56, .812, 1.);
      if (dusk) colour = vec3(1., .523, .221) / (1. + .017 * d2);
      vec3 incident = colour * abs(power) * (1. - smoothstep(164., 484., d2)) / (1. + .32 * d2);
      fill += incident * (.068 + .932 * max(.0, dot(n, direction)));
      float shine = pow(max(.0, dot(direction, ray)), mix(94., 13., rough));
      specular += incident * shine * (1. - .87 * rough);
    }
  }
`;

export const ashWater = /* glsl */`
  if (outbreak) {
    float wave = dot(gl_FragColor.rgb, vec3(.26, .55, .19));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(wave), .79) * vec3(.116, .164, .232);
  } else if (dusk) gl_FragColor.rgb *= vec3(.476, .528, .697);
`;

export const ashMasonry = /* glsl */`
  void scar(vec3 p, vec3 n, inout vec3 paint, inout float height) {
    vec3 a = abs(n);
    vec2 wall = a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy;
    wall.x += .31 * (a.x > a.z ? p.x : p.z);
    vec4 soot = texture2D(strata, wall * vec2(.029, .009));
    vec4 flake = texture2D(strata, wall * vec2(.138, .081));
    vec4 grit = texture2D(strata, wall * .84);
    float stain = dot(soot, vec4(.57, .28, .11, .04));
    float scorch = stain + .3 * (flake.g - .5) + .21 * (flake.b - .5) + .135 * (grit.b - .5);
    float cinder = smoothstep(.39, .79, scorch);
    float streak = texture2D(strata, wall * vec2(.36, .026)).g;
    paint *= (.85 - .57 * cinder) * (.78 + .38 * grit.g + .16 * streak);
    if (a.y > .66) {
      paint = mix(paint, vec3(.265, .224, .192), .43 * smoothstep(.36, .63, flake.r));
    } else if (finishId == 2. || finishId == .0) {
      // Lime has peeled away in patches, revealing the running bond beneath.
      float mortar = smoothstep(.666, .708, scorch);
      vec2 seam = wall + .014 * (grit.rg - .5);
      float row = seam.y / .114;
      float col = seam.x / .294 + floor(row) * .5;
      float edge = min(abs(fract(col + .5) - .5) * .294, abs(fract(row + .5) - .5) * .114);
      float brick = smoothstep(.003, .014 + .006 * grit.g, edge);
      float hue = fract(.317 * floor(row) + .523 * floor(col));
      vec3 body = vec3(.138, .065, .038) * (.46 + .62 * hue + .43 * grit.a);
      vec3 base = mix(vec3(.047, .039, .032), body, brick) * (.43 + .65 * flake.r);
      float rim = 1. - smoothstep(.0, .046, abs(scorch - .677));
      paint = mix(paint, base, mortar) * (1. - .61 * rim);
      height -= .011 * mortar + .005 * rim + .009 * (1. - brick) * mortar;
    }
  }
`;
