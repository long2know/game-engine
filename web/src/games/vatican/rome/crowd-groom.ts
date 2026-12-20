// Interpolate the rest-frame comb tangent. Screen gradients of a coarse
// scalp would give every triangle a different direction of reflection.
export const combDirection = /* glsl */`
  float style = floor(uv.y * 6.) * 2. + step(.5, uv.x);
  vec3 direction = cross(radial, vec3(1., .12, .0));
  if (style == .0 || style == 10.) {
    direction = mix(vec3(-local.x, .042 - local.y, -.185 - local.z), vec3(.0, -.117, -.027), tail);
  } else if (mod(style, 2.) == .0) {
    vec2 d = local.yz + vec2(.023, .073);
    float side = style == 4. || style == 6. ? -1. : 1.;
    vec2 part = vec2(d.y, -d.x) * (.086 / max(.0001, dot(d, d)));
    direction = cross(radial, vec3(side * (.43 + .396 * cos(18. * local.x)), part));
  }
  vBrush = normalMatrix * (axes * turnBy(direction, rotation));
`;

// The loose locks store their colour, root-to-tip coordinate and comb
// tangent in the channels used for skinning expressions on the face.
export const looseHair = /* glsl */`
  if (strand) {
    float angle = abs(dot(normalize(vScalp), normalize(vViewPosition)));
    float fall = abs(vTailor.w);
    float w = vFeatures.w;
    vec2 tile = vec2(w * .106 + vTailor.r, .087 * fall + vTailor.g);
    vec2 split = texture2D(strata, tile).ba - .5;
    float width = 1. - smoothstep(.28, .99, abs(w) + .083 * split.y);
    float contour = smoothstep(.18, .56, angle);
    float comb = smoothstep(.03, .23, fall) * (1. - smoothstep(.68, .97, fall));
    float coverage = vTailor.w < .0 ? (1.23 + .074 * split.x) * (1. - smoothstep(.756, .998, fall))
      : (.71 + .14 * split.x) * comb * contour;
    if (vCostume.w < .0) coverage = 1.; // The elastic is solid.
    if (vCostume.w > .5) {
      coverage = .88 * (1. - smoothstep(.63, .992, fall)) * smoothstep(.0, .16, fall);
      width = 1. - smoothstep(.51, 1.09, abs(w));
    } else if (vTailor.w >= .0) coverage *= 1. - smoothstep(.53, 1.09, fwidth(w));
    else width = 1. - smoothstep(.51 - .12 * fall, 1.05, abs(w) + .095 * split.y);
    diffuseColor = vec4(pow(vTailor.rgb, vec3(2.14)) * (1. + .53 * split.x + .115 * split.y),
      min(1., width * coverage));
  } else if (hair) {
    // Taper the coverage of the old opacity cards at grazing angles.
    // Isolated dark flecks there stand out against a backlit forehead.
    if (vFeatures.y > .016 || vFeatures.z < -.027) {
      float angle = abs(dot(normalize(vNormal), normalize(vViewPosition)));
      diffuseColor.a *= smoothstep(.042, .36, angle) * smoothstep(.21, .56, albedo.a);
    }
    if (cell.y > 5. && cell.x < 3. && vFeatures.z < -.146) {
      // The gathered locks already form the silhouette at the nape.
      diffuseColor.a *= 1. - smoothstep(.146, .163, -vFeatures.z);
    }
  }
`;

export const groom = /* glsl */`
  float cut = floor(cell.y) * 2. + step(3., cell.x);
  bool blonde = cut == .0;
  float coverage = max(smoothstep(.019, .071, vTailor.y), smoothstep(.079, .153, -vFeatures.z));
  float pigment = 1. - smoothstep(.063, .216, albedo.r);
  float crown = face ? coverage * (blonde ? max(pigment, smoothstep(.045, .085, vTailor.y)) : pigment) : .0;
  if (cut == 2. && face) {
    // The bob is solid behind a fringe of darker cards. Its lightest
    // streaks are hair, not exposed skin. Follow the temple at the join.
    float temple = -.052 + .049 * smoothstep(-.023, .036, vFeatures.y);
    float side = 1. - smoothstep(temple - .015, temple + .008, vFeatures.z);
    crown = max(crown, side * smoothstep(-.116, -.084, vFeatures.y));
  }
  float coat = hair ? 1. : crown;
  float comb = .0;
  if (strand) {
    roughnessFactor = .61;
    if (vTailor.w < .0) {
      float shade = .93 + .17 * cos(14.7 * vTailor.r + 2.4 * vTailor.w);
      float light = .5 + .5 * sin(27.1 * vTailor.r + 4.6 * vTailor.w);
      float tip = smoothstep(.41, .93, -vTailor.w);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.057, .027, .016) * shade, .43);
      diffuseColor.rgb *= 1.04 + .39 * light + tip * vec3(.42, .32, .24);
    }
    comb = .36 * (texture2D(strata, vec2(.163 * vFeatures.w + vTailor.r, .061 * vTailor.w)).b - .5);
  } else if (coat > .0) {
    vec3 p = vFeatures.xyz;
    bool pulled = blonde || cut == 10.;
    float tail = pulled ? smoothstep(.169, .195, -p.z) : .0;
    // Comb towards the tie, away from a part, or up from the temples.
    // The same field crosses the solid head and the cutout cards.
    float slope = (cut == 4. || cut == 6. ? -1. : 1.);
    vec2 flow = vec2(p.x + .12 * slope * p.y, p.y - .93 * p.z);
    if (pulled) {
      flow = vec2(.09 * atan(p.x, p.y - .029), p.z - .36 * p.y);
      flow = mix(flow, vec2(.034 * atan(p.x, p.z + .217), p.y), tail);
    } else if (mod(cut, 2.) == .0) {
      flow = vec2(.086 * atan(p.y + .023, p.z + .073) + slope * (.43 * p.x + .022 * sin(18. * p.x)),
        p.x - .56 * slope * p.y);
    }
    vec4 wave = texture2D(strata, flow * vec2(1.17, .93) + vCostume.y) - .5;
    flow.x += (cut == 3. ? .026 : pulled ? .0053 : .012) * (wave.r + .29 * wave.g);
    if (cut == 9.) flow = vec2(p.x, p.z - .48 * p.y) * vec2(.97, 9.7);
    vec4 clump = texture2D(strata, flow * vec2(5.18, .69)) - .5;
    vec4 fibre = texture2D(strata, flow * vec2(16.4, 1.36) + clump.r * .032) - .5;
    comb = .29 * clump.b + .39 * clump.a + .72 * fibre.b + .61 * fibre.a;
    vec3 tint = pow(max(albedo.rgb, vec3(.001)), vec3(.88));
    if (hair) tint = mix(tint, blonde ? vec3(.48, .361, .242) : vec3(.026, .016, .013), .181);
    if (cut == 2.) {
      float value = dot(tint, vec3(.24, .63, .13));
      float highlight = smoothstep(.016, .19, value);
      vec3 base = vec3(.032, .018, .012) * (.78 + 1.19 * highlight);
      tint = mix(tint, base, .67 + .24 * highlight);
    } else if (cut == 10.) {
      // The scan has separate patches for the crown and nape, with a
      // baked-in rectangular highlight. Carry one dye across that join.
      float back = smoothstep(.058, .11, -p.z);
      vec3 base = vec3(.041, .019, .011) * (1. + .53 * clump.g + .39 * wave.r);
      tint = mix(tint, base, (.88 - .09 * tail) * back);
    } else if (cut == 1.) {
      vec3 silver = vec3(.193, .156, .131) * (1. + .33 * clump.g);
      tint = mix(tint, silver, .69 * smoothstep(.021, .078, p.y - .33 * p.z));
    }
    tint *= 1. + .23 * wave.g + .154 * clump.r + .92 * comb;
    diffuseColor.rgb = mix(diffuseColor.rgb, tint, coat);
    roughnessFactor = mix(roughnessFactor, .68 + .09 * wave.r - .19 * comb, coat);
  }
`;

export const sheen = /* glsl */`
  vec3 tangent = strand ? vFeatures.xyz : vBrush;
  tangent -= normal * dot(normal, tangent);
  tangent *= inversesqrt(max(1e-10, dot(tangent, tangent)));
  vec3 fibre = sqrt(max(vec3(.0), diffuseColor.rgb));
  vec3 key = normalize(geometryViewDir + viewMatrix[1].xyz);
  float tilt = abs(dot(tangent, key)) + .136 * comb;
  float lobe = exp(-27. * tilt * tilt);
  float scatter = exp(-18. * pow2(tilt - .21));
  float sky = smoothstep(-.39, .73, vcN.y);
  float shine = (.054 * lobe + .051 * scatter) * (.22 + .78 * sky) * (cut == 9. ? .21 : 1.);
  reflectedLight.directSpecular *= 1. - .79 * coat;
  reflectedLight.indirectSpecular *= 1. - (.78 - .36 * lobe) * coat;
  reflectedLight.indirectDiffuse += coat * fibre * irradiance * (.014 + .039 * edge + shine) * max(.27, 1. + comb);
  #if NUM_DIR_LIGHTS > 0
    vec3 h = normalize(geometryViewDir + directionalLights[0].direction);
    float band = abs(dot(h, tangent)) + .16 * comb;
    float sun = exp(-79. * pow2(band - .086)) * saturate(.23 + dot(normal, directionalLights[0].direction));
    reflectedLight.directSpecular += sun * directLight.color * (.004 + .012 * fibre) * coat;
  #endif
`;
