import { detailOffset, expressionOffset, eyes, gazeOffset, head, pigments, sides } from './figures-mesh';

// Shared by the moving surface, the teeth and the roots of the whiskers.
// Keep the attached parts on their own pigments after moving them.
export const faceVertex = /* glsl */`
  bool globe = binding.w == ${pigments.indexOf('iris')}.0;
  bool eyelashOrEye = binding.x == ${eyes.index}.0;
  bool complexion = binding.w == ${pigments.indexOf('face')}.0;
  vec3 cornealNormal = vec3(.0);
  bool thumbTip = binding.y == ${sides[0].thumbTip.index}. || binding.y == ${sides[1].thumbTip.index}.;
  if (thumbTip || binding.y == ${sides[0].thumb.index}. || binding.y == ${sides[1].thumb.index}.) {
    vPortrait.xy = uv;
    vPortrait.w = thumbTip ? 1. : binding.z / 255.;
  }
  if (vAsh > .0 && binding.x == ${head.index}.0 && binding.w == ${pigments.indexOf('white')}.0 && uv.y == -1.) {
    // The coarse lid has no globe. Keep a sliver of coverage and use the
    // same iris-relative coordinates as the near reflection, not a billboard.
    vec2 offset = vec2(uv.x, position.y - ${head.at.y + .004});
    float opening = swatch(${gazeOffset}).z;
    rest.y += (2.1 * opening - 1.) * offset.y;
    vGarment.xy = offset / .0061;
    vPortrait.w = -opening;
  }
  if (binding.w == ${pigments.indexOf('skin')}.0 && binding.y == ${head.index}.0) {
    // The throat is a separate loft. Roll the shade up its front to
    // meet the underside of the jaw without putting a stripe on the nape.
    float throat = smoothstep(.016, .065, -position.z) *
      smoothstep(.542, .589, position.y - .37 * abs(position.x));
    vColor.rgb *= vec3(1.) - vec3(.32, .37, .38) * throat;
  }
  if (complexion || eyelashOrEye || any(notEqual(lift.xyz, vec3(.0))) || any(notEqual(part, vec3(.0)))) {
    vec3 p = position - vec3(.0, ${head.at.y}, ${head.at.z});
    vec4 mood = swatch(${expressionOffset});
    vec4 gaze = swatch(${gazeOffset});
    vec3 motion = swatch(${detailOffset}).xyz;
    float tile = mod(gaze.w, 8.);
    float tapered = step(4., tile);
    // The age order is the same in both rows of the portrait atlas.
    float age = vec4(.21, .54, .16, .96)[int(mod(tile, 4.))];
    float side = abs(p.x);
    float bias = (.65 * mood.y + .23 * mood.w) * clamp(p.x * 45., -1., 1.);
    // One pull per side, shared by mouth, cheek and lower lid. Keep
    // the large corner-puller target inside its fitted range.
    float smile = clamp(.057 + .82 * mood.x + (.26 + .12 * abs(mood.x)) * bias, -.34, .9);
    float raise = max(.0, smile);
    float press = max(.0, -smile);
    float squint = raise * (.72 + .38 * raise) + .51 * press;
    float orbit = 1. - smoothstep(.005, .018, abs(side - .031));
    if (binding.y == ${eyes.index}.0) {
      // Both copies of the aperture get exactly the same displacement.
      // The upper lid tracks a glance; a smile lifts the lower one.
      float follow = eyelashOrEye ? 1. : binding.z / 255.;
      float lid = orbit * follow * (1. - smoothstep(.006, .015, abs(p.y)));
      float upper = smoothstep(-.0035, .0035, p.y);
      float liftLid = .00103 * (mood.z + .64 * bias) + .00008 - .00033 * age;
      float outer = smoothstep(.029, .043, side);
      rest.y += lid * (.0015 * gaze.y + .00057 * raise * outer +
        mix(.00165 * squint, .00193 * gaze.y + liftLid - .0006 * squint, upper));
    }
    if (globe) {
      // Rotate the globe into its gaze frame rather than sliding a flat
      // disc across the socket. Radii here are in units of the iris.
      float opening = gaze.z;
      gaze.x -= sign(p.x) * motion.y;
      float y = uv.y + rest.y - position.y + (opening - 1.) * (rest.y - ${eyes.at.y});
      vec2 ball = vec2(uv.x, y) / .0061;
      vec3 axis = normalize(vec3(gaze.xy + vec2(.0, .046), 1.98));
      float depth = sqrt(max(.46, 3.9204 - dot(ball, ball)));
      vec2 iris = ball - axis.xy * (depth + dot(ball, axis.xy) / (1. + axis.z));
      mat4 world = modelMatrix * pose;
      vec3 view = (cameraPosition - (world * vec4(rest, 1.)).xyz) * mat3(world);
      view.y /= opening;
      vGarment.xy = iris - .139 * (normalize(view).xy - axis.xy);
      vPortrait = vec4(sign(p.x) * uv.x / .0061, uv.y / .0061, 2. * color.r, opening);
      // Near accommodation constricts both pupils together.
      vCut.w = .447 - .47 * motion.y + .017 * mood.z - .024 * age;
      vColor.rgb = dye.rgb;
      // A steeper central dome sits on the globe. Undo the eye joint's
      // vertical compression for lighting, even in the middle of a blink.
      vec2 n = .505 * ball + .245 * iris * (1. - smoothstep(.67, 1.25, length(iris)));
      cornealNormal = vec3(n.x, n.y * opening, -sqrt(max(.13, 1. - dot(n, n))));
    } else if (!eyelashOrEye) {
      float front = smoothstep(.044, .082, -p.z);
      float jaw = (1. - smoothstep(-.091, -.024, p.y)) * smoothstep(.0, .055, -p.z);
      float brow = front * smoothstep(.006, .016, p.y) * (1. - smoothstep(.021, .036, p.y));
      float cheek = front * smoothstep(.014, .031, side) * (1. - smoothstep(.045, .065, side))
        * (1. - smoothstep(.006, .02, abs(p.y + .031 - .004 * raise)));
      float laugh = front * smoothstep(.034, .046, -p.y) * (1. - smoothstep(.058, .076, -p.y))
        * (1. - smoothstep(.0007, .006, abs(side - .016 + .41 * (p.y + .038))));
      float corner = front * (1. - smoothstep(.001, .009, abs(side - .025)))
        * (1. - smoothstep(.002, .012, abs(p.y + .066)));
      float nose = smoothstep(.093, .109, -p.z) * (1. - smoothstep(.002, .021, abs(p.y + .034)));
      float parting = motion.x - (.079 + .16 * press) * (1. - motion.x);
      rest += .0001 * (lift.xyz * smile + part * parting);
      rest.y += .0001 * lift.w * (.86 * mood.z + .62 * bias - .16 * squint);
      rest.y += .0027 * brow * (1. - smoothstep(.009, .033, side)) * (.86 + mood.z + bias);
      rest.y += brow * orbit * (tapered * (.0019 - .18 * (p.y - .017)) - .0017 * age);
      rest.x += mood.w * p.x * .041 * jaw + .0016 * mood.y * (nose - jaw);
      rest.z -= .0027 * jaw * mood.w + .0043 * mood.y * nose;
      float fullness = .0026 * cheek * (raise + mood.w + .47 * bias - .57 * age);
      if (vAsh > .0) {
        float hollow = front * smoothstep(.022, .044, side) * (1. - smoothstep(.004, .026, abs(p.y + .051)));
        fullness -= .004 * hollow;
        rest.x -= .0031 * sign(p.x) * hollow;
      }
      float tuck = raise * (.00081 * laugh + .00124 * corner);
      rest.z += tuck - fullness;
      rest.y += .0045 * cheek * (raise - .57 * age) + .0011 * laugh * raise;
      rest.x += sign(p.x) * (.00135 * cheek * raise + .00093 * corner * smile);
      if (complexion) {
        // The packed normals describe the neutral face. Carry this
        // displacement into the existing surface-gradient lighting too.
        vCut.w = .54 * fullness - .67 * tuck;
        vPortrait.xy = (vec2(mod(tile, 4.), 1. - floor(tile / 4.)) + uv) * vec2(.25, .5);
        vGarment.xy = uv * vec2(3.75, 5.625) + mood.wy;
        float jawline = smoothstep(.016, .077, side);
        float chin = 1. - smoothstep(-.094 + .076 * jawline, -.067 + .079 * jawline, p.y);
        float whiskers = (1. - smoothstep(.002, .009, abs(p.y + .054 + 11. * side * side)))
          * (.47 + .53 * smoothstep(.0, .005, side)) * (1. - smoothstep(.021, .03, side));
        float stubble = (.29 + .15 * age + .08 * mood.w) * max(chin, .74 * whiskers);
        vPortrait.w = step(8., gaze.w) * max(chin, whiskers) * smoothstep(.009, .045, -p.z)
          + step(gaze.w, 3.) * stubble * front;

        // The lip outline follows the atlas through speech and smiles.
        // Ears and lips never overlap, so share one signed varying.
        vec2 mouth = (uv - vec2(.638, .4968)) * vec2(18., 19.);
        float lip = 1. - smoothstep(.59, 1.18, dot(mouth, mouth));
        float ear = smoothstep(.062, .079, side) * (1. - smoothstep(.022, .062, -p.z));
        vPortrait.z = ear - lip;
        float socket = front * orbit * (1. - smoothstep(.004, .019, abs(p.y - .003)));
        float fold = p.y - .0087 + 24. * (side - .032) * (side - .032);
        float crease = socket * (1. - smoothstep(.0002, .0026, abs(fold)));
        float under = socket * (1. - smoothstep(.001, .005, abs(p.y + .0084)));
        float margin = socket * smoothstep(.324, .347, uv.x) * (1. - smoothstep(.369, .39, uv.x));
        float exertion = 4. * fract(motion.z);
        float blood = (.51 + .31 * tapered + .23 * smile + .55 * exertion) * cheek + .59 * nose + .83 * ear + .36 * under;
        vColor.rgb = mix(vColor.rgb, dye.rgb * vec3(.72, .59, .55), .45 * margin);
        vColor.rgb *= vec3(1.) + vec3(.081, -.157, -.103) * blood;
        vColor.rgb *= vec3(1.) - vec3(.035, .29, .191) * lip * (.73 + .27 * tapered);
        float underside = jaw * smoothstep(.074, .117, -p.y + .38 * side);
        float furrow = under * (.02 + .086 * age + .071 * squint) + crease * (.068 + .082 * age)
          + laugh * (.04 + .084 * age + .094 * raise) + corner * (.128 * raise + .063 * press);
        vColor.rgb *= 1. - .33 * smoothstep(.038, .073, p.y) - .064 * socket - furrow - .128 * underside;
        float bridge = front * (1. - smoothstep(.002, .012, side)) * (1. - smoothstep(.01, .032, abs(p.y + .018)));
        float forehead = front * smoothstep(.014, .033, p.y) * (1. - smoothstep(.015, .055, side));
        vGarment.w += .021 + .048 * jaw - .132 * max(nose, bridge) - .089 * cheek
          - .151 * lip - .071 * margin - (.055 + .077 * exertion) * forehead;
      }
    }
  }
`;

export const skinSurface = /* glsl */`
  float fleck = smoothstep(.31, .47, grain.r) * smoothstep(.09, .3, grain.g);
  diffuseColor.rgb *= 1. + .116 * grain.r - .19 * fleck;
  roughnessFactor += .134 * grain.r;
  if (!face) {
    vec4 skinGrain = texture2D(strata, vGarment.xy * vec2(.71, .41)) - .5;
    float vein = exp(-291. * pow2(skinGrain.r + .153 * skinGrain.g)) * smoothstep(-.22, .09, skinGrain.b);
    float pore = texture2D(strata, vGarment.xy * vec2(1.13, 1.84) + .019 * skinGrain.rg).b - .5;
    float grainFade = 1. - smoothstep(.021, .059, pixel);
    diffuseColor.rgb *= vec3(1.) + vec3(.186, -.112, -.138) * skinGrain.g
      + .184 * skinGrain.a - vec3(.183, .038, .019) * vein + .179 * grainFade * pore;
    relief = .00011 * grain.g + .000103 * skinGrain.a + .000271 * vein + .000134 * grainFade * pore;
    roughnessFactor += .105 * skinGrain.a - .046;
    if (vPortrait.w > .0) {
      vec2 p = abs(vPortrait.xy) / vec2(.00546, .00813);
      float dist = length(max(p - vec2(.47, .51), .0)) - .51;
      float aa = clamp(.61 * fwidth(dist), .067, .42);
      float nail = (1. - smoothstep(-aa, aa, dist)) * smoothstep(.61, .91, vPortrait.w);
      float rim = exp(-23. * dist * dist) * smoothstep(.6, .94, vPortrait.w);
      float tip = smoothstep(.0051, .0074, vPortrait.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.13, .94, .98)
        + vec3(.05, .037, .037) + vec3(.134, .149, .133) * tip, nail) * (1. - .21 * rim);
      roughnessFactor = mix(roughnessFactor, .287, nail);
      relief += .00048 * nail - .00026 * rim;
    }
  }
  if (face) {
    vec3 detail = texture2D(portraitAtlas, vPortrait.xy).rgb - .502;
    detail *= mix(vec3(4.72), vec3(1.95), step(vec3(.0), detail));
    // Keep the folds and pigment of the scan, without treating the
    // highlights of a different complexion as pale skin or raised pores.
    float tone = dot(detail, vec3(.25, .6, .15));
    vec3 tint = clamp(detail - tone, vec3(-.32), vec3(.3));
    float lip = max(.0, -vPortrait.z);
    diffuseColor.rgb *= exp((min(tone, .45) + tint) * (.96 - .44 * lip));
    // Mottling spans several millimetres; the much finer pores mostly
    // affect roughness. Both stay registered to the animated skin.
    vec4 mottle = texture2D(strata, .79 * vGarment.xy + .009 * grain.gg) - .5;
    float flush = .64 * mottle.r + .47 * mottle.g + .28 * grain.g;
    float pigment = .13 * mottle.b - .17 * smoothstep(.21, .46, mottle.b + .27 * grain.r);
    diffuseColor.rgb *= vec3(1.) + vec3(.073, -.129, -.095) * flush + vec3(.73, .89, 1.) * pigment;
    float growth = smoothstep(.0, 1., vPortrait.w * (1. + .62 * grain.r + .39 * grain.g));
    diffuseColor.rgb *= mix(vec3(1.), vec3(.19, .215, .246) * (1. + .82 * grain.r), growth);
    roughnessFactor = clamp(roughnessFactor + .116 * mottle.a - .064 * tone + .17 * growth, .344, .86);
    relief = vCut.w + (.036 * grain.r + .071 * mottle.a + .107 * clamp(tone, -.6, .5) + .14 * growth * grain.r) * .001;
  }
  if (vAsh > .0) {
    // The far head has no atlas. Locate the orbital shadows, cheek planes
    // and mouth in the same rest frame on both meshes, clear of the throat.
    vec3 p = vCut.xyz - vec3(.0, ${head.at.y}, ${head.at.z});
    vec3 dust = texture2D(strata, (p.xy + vec2(.58, -.26) * p.z) * 2.27 + vAsh).rgb - .5;
    float mottling = .53 * dust.g + .36 * dust.b + .18 * grain.g;
    float front = smoothstep(.036, .073, -p.z);
    float side = abs(p.x);
    vec2 eye = vec2(side - .032, p.y + .003 - .19 * (side - .032)) * vec2(32., 44.);
    vec2 cheek = vec2(side - .048, p.y + .048 - .52 * (side - .048)) * vec2(39., 51.);
    vec2 mouth = vec2(p.x, p.y + .065 + p.x * (vAsh - 1.5) * .27) * vec2(44., 87.);
    float socket = (1. - smoothstep(.09, 1.44, dot(eye, eye) + .38 * mottling)) * (.96 + .24 * dust.r);
    float hollow = (1. - smoothstep(.02, 1.24, dot(cheek, cheek) + .5 * mottling)) * (.7 + .4 * fract(4.2 * vAsh));
    float lip = face ? max(.0, -vPortrait.z) : 1. - smoothstep(.23, 1.24, dot(mouth, mouth));
    float grey = dot(diffuseColor.rgb, vec3(.24, .62, .14));
    diffuseColor.rgb = mix(vec3(grey), diffuseColor.rgb, .59) * (.94 + .39 * mottling + .21 * dust.r);
    diffuseColor.rgb *= vec3(1.) - front * (vec3(.69, .77, .66) * socket
      + vec3(.43, .49, .46) * hollow + vec3(.58, .65, .56) * lip);
    roughnessFactor = clamp(roughnessFactor + .17 + .15 * mottling, .56, .89);
  }
`;

export const eyeSurface = /* glsl */`
  vec2 p = vGarment.xy;
  float r = length(p), aa = clamp(.39 * pixel, .055, .51);
  float fibre = texture2D(figureFibres, vec2(atan(p.y, p.x + .00001) * .31831, r * .36)).b;
  float rim = 1. - .45 * smoothstep(.69, 1., r);
  vec3 iris = diffuseColor.rgb * rim * (.93 + .99 * fibre - .47 * p.y);
  iris += vec3(.053, .032, .017) * (1. - smoothstep(.42, .75, r));
  iris = mix(vec3(.005, .004, .003), iris, smoothstep(vCut.w - aa, vCut.w + aa, r));
  // The tear ducts, lid shadow and lower meniscus belong to the socket,
  // not to the moving iris. Fade the film as the aperture closes.
  float edge = smoothstep(.53, 1., vPortrait.z);
  float lid = smoothstep(-.29, .67, vPortrait.y);
  float duct = smoothstep(1.28, 1.97, -vPortrait.x);
  vec3 white = mix(vec3(.371, .332, .299), vec3(.274, .114, .091), max(.46 * edge, duct));
  diffuseColor.rgb = mix(iris, white, smoothstep(.969 - aa, .969 + aa, r));
  if (vAsh > .0) {
    float haze = smoothstep(.17, .48, r) * (1. - smoothstep(.81, 1.13, r));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.234, .268, .241) * (.73 + .52 * fibre), .12 + .71 * haze);
  }
  diffuseColor.rgb *= (1. - .26 * edge) * (1. - .54 * lid);
  wet = (1. - smoothstep(.28, .85, pixel)) * smoothstep(.07, .62, vPortrait.w)
    * (1. - .59 * edge) * (1. - .36 * lid);
`;

export const skinLighting = /* glsl */`
  float rim = 1. - saturate(dot(normal, geometryViewDir));
  float thin = max(.0, vPortrait.z);
  vec3 wrap = vec3(.32, .136, .076) * (.72 * rim * rim + thin);
  float sky = smoothstep(-.64, .65, vcN.y);
  reflectedLight.indirectDiffuse *= vec3(1.152, 1.076, 1.037) + .117 * sky + wrap;
  vec3 bounce = mix(vec3(.175, .122, .095), vec3(.107, .172, .245), sky);
  reflectedLight.indirectDiffuse += bounce * sqrt(max(vec3(.0), diffuseColor.rgb)) *
    (.216 - .17 * smoothstep(.19, .91, irradiance.g) + (face ? .0 : .19 * sky));
  float oil = 1. - smoothstep(.37, .61, roughnessFactor);
  reflectedLight.directSpecular *= .35 + .44 * oil;
  reflectedLight.indirectSpecular *= .37 + .51 * oil;
  #if NUM_DIR_LIGHTS > 0
    // Scatter some of the light into the terminator, without
    // illuminating people in tunnels or behind a shadow caster.
    float facing = dot(normal, directionalLights[0].direction);
    float scatter = 1. - smoothstep(.0, .56, abs(facing));
    reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color *
      (vec3(.038, .014, .009) * scatter + .087 * wrap * max(.0, -facing));
  #endif
`;

export const eyeLighting = /* glsl */`
  // A broad opening to the sky and the much smaller key light move
  // independently over the dome. Filter both by the projected iris size.
  vec3 rayEye = reflect(-geometryViewDir, normal);
  float sky = smoothstep(.19, .86, inverseTransformDirection(rayEye, viewMatrix).y);
  vec3 aperture = normalize(vec3(-.36, .212, .89) + .15 * viewMatrix[1].xyz);
  vec3 delta = rayEye - aperture;
  float pane = 1. - smoothstep(.038, .31 + .44 * pixel, length(delta * vec3(.74, 1.49, 1.)));
  float spark = 1. - smoothstep(.036, .166 + .42 * pixel, length(delta));
  float line = smoothstep(.72, .96, vPortrait.z) * (1. - smoothstep(-.78, -.17, vPortrait.y));
  vec3 reflectedSky = sqrt(max(vec3(.0), irradiance));
  reflectedLight.indirectDiffuse += .051 * reflectedSky * diffuseColor.rgb;
  reflectedLight.indirectSpecular = wet * (.48 * reflectedLight.indirectSpecular
    + reflectedSky * (.019 * sky + .156 * pane + .312 * spark + .046 * line));
  reflectedLight.directSpecular *= .066 * wet;
  if (vAsh > .0) {
    // Broaden the off-centre glint as the iris drops below a pixel. It
    // reflects available light and fades at grazing angles or closed lids.
    vec2 radius = vec2(.21, .11) + vec2(1., .64) * min(1.28, .53 * pixel);
    vec2 offset = (vGarment.xy - vec2(-.19, .13)) / radius;
    float coverage = vPortrait.w < .0 ? .44 : 1.;
    float glint = coverage * exp(-dot(offset, offset)) * smoothstep(.08, .6, abs(vPortrait.w))
      * smoothstep(.27, .81, dot(normal, geometryViewDir)) * (1. - smoothstep(4., 9., pixel));
    reflectedLight.indirectSpecular += min(reflectedSky, vec3(.74)) * vec3(.41, .49, .52) * glint;
  }
  #if NUM_DIR_LIGHTS > 0
    float key = 1. - smoothstep(.022, .134 + .32 * pixel, length(rayEye - directLight.direction));
    reflectedLight.directSpecular += wet * .047 * key * directLight.color;
  #endif
`;
