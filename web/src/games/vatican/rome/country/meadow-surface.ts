export const meadowSurface = /* glsl */`
  vec4 broad = texture2D(strata, ground * .0117);
  vec4 tuft = texture2D(strata, ground * .163 + .046 * broad.rb);
  vec2 scatter = mat2(.882, -.471, .471, .882) * ground;
  vec4 grain = texture2D(strata, scatter * .77 + .13 * broad.rg);
  vec4 grit = texture2D(strata, ground * 3.51 + .072 * grain.gb);
  float clump = tuft.b * .43 + tuft.g * .32 + grain.b * .25;
  float sunlit = smoothstep(.23, .81, .47 * broad.r + .28 * broad.b + .25 * tuft.g);
  vec3 lawn = texture2D(map, ground * .171 + .064 * tuft.rg).rgb;
  lawn *= mix(vec3(.21, .51, .28), vec3(.81, 1.08, .57), sunlit);
  lawn *= .62 + .7 * clump;
`;
