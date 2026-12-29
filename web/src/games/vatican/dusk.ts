// The sky, distant mist and off-screen water reflections share the same
// horizon. Keep radiance linear until the camera resolves the frame.
export const duskHorizon = /* glsl */`
  vec3 eveningSky(vec3 ray) {
    float west = pow(max(.0, dot(ray, lightDirection)), 5.);
    float h = max(.0, ray.y);
    vec3 horizon = mix(vec3(.77, .392, .342), vec3(2.47, .931, .374), west);
    vec3 belt = mix(vec3(.319, .247, .441), vec3(.892, .414, .394), west);
    vec3 blue = mix(vec3(.098, .175, .395), vec3(.019, .053, .171), smoothstep(.21, .93, h));
    return mix(mix(horizon, belt, smoothstep(.0, .21, h)), blue, smoothstep(.09, .47, h));
  }

  vec3 throughMist(vec3 light, vec3 delta) {
    float range = max(.01, length(delta));
    vec3 ray = delta / range;
    float glow = pow(max(.0, dot(ray, lightDirection)), 8.);
    vec3 haze = mix(vec3(.157, .186, .266), vec3(.562, .326, .238), glow);
    float density = .0028 + .0011 * glow - .0017 * abs(ray.y);
    return mix(light, haze, 1. - exp(-density * max(.0, range - 4.)));
  }
`;

export const duskClouds = /* glsl */`
  // Separate the photographed cumulus from the blue between the clouds.
  // Let the low sun pick out their thin edges, not the entire overcast.
  float west = pow(mu, 4.);
  float height = max(ray.y, .0);
  float veil = 1. - smoothstep(.059, .76, (scan.b - scan.r) / max(.07, scan.b));
  float thickness = smoothstep(.081, .93, scan.r);
  vec2 drift = vec2(-.0018, .00043) * weatherTime;
  vec2 plane = ray.xz * (.183 / (.22 + height));
  vec4 low = texture2D(strata, plane + drift);
  float ragged = dot(low, vec4(.51, .29, .14, .06));
  float deck = smoothstep(.24, .91, ragged);
  vec3 clear = eveningSky(ray);
  float edge = thickness * (.87 + .28 * veil) * (1. - .46 * deck);
  float sunset = (1. - smoothstep(.071, .81, height)) * (.32 + .66 * west);
  vec3 base = mix(clear * .86, vec3(.057, .073, .149), deck);
  vec3 bank = base + edge * mix(vec3(.174, .201, .311), vec3(1.74, .634, .315), sunset);
  float cover = (veil + .48 * deck * (1. - veil)) * smoothstep(.003, .16, height);
  sky = mix(clear * (.84 + .27 * ragged), bank, cover);
  sky += vec3(1., .562, .249) * (.61 * pow(mu, 32.) + 2.6 * pow(mu, 490.)) * (1. - .87 * cover);
`;

export const viaSeed = /* glsl */`
  vec3 viaSeed(vec2 cell) {
    vec3 h = fract(cell.xyx * vec3(.1031, .1137, .0973));
    h += dot(h, h.yzx + 19.19);
    return fract((h.xxy + h.yzz) * h.zyx);
  }
`;

// Match the surface seen by a screen-space ray to the one reflecting the
// sky and nearby bulbs. The falling rings disappear before they go subpixel.
export const wetNormal = /* glsl */`
  ${viaSeed}
  vec3 waterNormal(vec3 surface, vec2 at, float film, float pixel) {
    float pool = smoothstep(.31, .95, film);
    vec2 tilt = textureLod(strata, at * .53, max(.0, log2(max(1., pixel * 136.)))).ba - .5;
    tilt *= mix(.108, .008, pool);
    if (pixel < .046 && pool > .0 && weatherTime > .0) {
      vec2 grid = at * 2.016;
      vec3 seed = viaSeed(floor(grid));
      float cycle = weatherTime * (.69 + .93 * seed.z) + seed.x;
      float age = fract(cycle);
      vec2 d = fract(grid) - .5 - .352 * (fract(seed.xy + floor(cycle) * vec2(.731, .417)) - .5);
      float r = max(.0001, length(d));
      float wave = r - .314 * age;
      float ring = exp(-1340. * wave * wave) * sin(84. * wave) * smoothstep(.0, .08, age) * (1. - age);
      tilt += (.052 * pool * ring * (1. - smoothstep(.009, .046, pixel))) * d / r;
    }
    vec3 n = mix(surface, vec3(.0, 1., .0), .958 * pool);
    return normalize(n + vec3(tilt.x, .0, tilt.y));
  }
`;
