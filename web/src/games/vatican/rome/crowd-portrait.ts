// Work in the undeformed head frame. The globe stays seated in the socket;
// only its optical axis turns. A rotating half-sphere exposes the cut edge
// through the lids during a blink or a downward glance.
export const portraitVertex = /* glsl */`
  float side = sign(position.x);
  float pull = smoothstep(-.024, .024, position.x) * 2. - 1.;
  vec3 local = position - vec3(.0, eye.yz);
  float wide = (.227 + .148 * gaze.w + .072 * pull * tension.z - .31 * socket.w) * (1. - face.x);
  float down = max(.0, gaze.y) * 1.12 * (1. - face.x);
  float up = max(.0, -gaze.y) * 1.27 * (1. - face.x);
  vec3 rest = position;
  float lidShift = .29 * gaze.w + .23 * pull * tension.z - .66 * socket.w + .28 - .53 * face.y;
  if (region.x == 1. || region.x == 2.) {
    vec3 delta = vec3(.0), slope = vec3(.0);
    bool upper = local.y > -.024;
    float lag = pull * (.028 * tension.z + .091 * face.x * (1. - face.x));
    float lift = face.y * (1. + pull * tension.z * .29);
    shape(smile, lift, delta, slope);
    if (upper) {
      shape(blink, face.x + lag * (1. - face.x), delta, slope);
      shape(jaw, wide, delta, slope);
      shape(brow, gaze.w + .48 * pull * tension.z, delta, slope);
      shape(squint, tension.x * (1. + .39 * pull * tension.z), delta, slope);
      shape(press, down, delta, slope);
      shape(furrow, socket.w * (1. - pull * tension.z), delta, slope);
      shape(rounding, up, delta, slope);
    } else {
      // Release the lower lip independently of the jaw. The dimple
      // deepens late in the smile, not when speaking a rounded vowel.
      float grin = smoothstep(.25, .94, lift);
      float parted = smoothstep(.019, .21, face.z);
      shape(blink, .48 * grin * (1. - .72 * tension.w), delta, slope);
      shape(jaw, face.z, delta, slope);
      shape(brow, (.137 + .24 * parted) * grin, delta, slope);
      shape(squint, .21 * grin * smoothstep(.024, .042, -local.y), delta, slope);
      shape(press, tension.y, delta, slope);
      shape(furrow, (.087 + .059 * grin) * parted, delta, slope);
      shape(rounding, tension.w, delta, slope);
    }
    rest += .0004 * delta;
    objectNormal = normalize(objectNormal + slope / 72.);
  }
  float tail = .0;
  if (pivot.w > .0 && region.x != .0) {
    // The tie and scalp stay on the skull. The gathered ends fall
    // farther under their own weight and lag the steps.
    tail = smoothstep(.173, .195, -local.z);
    if (region.x != 4.) {
      // Keep the solid nape inside the lock bundle. Only the ribbons
      // extend past it, so the gaps between their ends stay open.
      float gather = tail * smoothstep(-.047, .091, -local.y);
      rest.x *= 1. - .84 * gather;
      rest.z -= .84 * gather * (local.z + .234);
    } else {
      float fall = max(.0, -floor(blink.y / 256.) / 127.);
      vec2 lock = floor(jaw.xy / 256.) / 127.;
      float lag = 3. * pivot.w - 4.3 * fall;
      float loose = max(.0, floor(blink.z / 256.) / 127.);
      vec2 drift = vec2(sin(lag), cos(lag));
      rest.xz += fall * fall * ((.003 + .002 * loose) * lock * dot(lock, drift) + .011 * drift);
    }
    float swing = tail * (1. - smoothstep(-.17, .022, rest.y - eye.y));
    vec3 gravity = turnBy(vec3(.0, -1., .0), vec4(-rotation.xyz, rotation.w));
    rest.xz += swing * clamp(.094 * gravity.xz, vec2(-.036), vec2(.033));
    rest.x += swing * ((pivot.w - 2.) * .038 + .006 * sin(34. * local.y));
    rest.z -= swing * (.004 * cos(29. * (rest.y - eye.y)) + .026 * (pivot.w - 2.));
  }
  vFeatures = vec4(local, face.y);
  if (region.x == 1.) {
    // Carry the crease under the eye out onto the cheek. The corner
    // puller alone moves the lips but barely moves the lower eyelid.
    vec2 cheek = (vec2(abs(local.x), local.y) - vec2(.039, -.031)) * vec2(41., 43.);
    float effort = .64 * face.y + .97 * tension.x;
    float lift = exp(-dot(cheek, cheek)) * smoothstep(-.014, .009, local.z) * effort * (1. + .26 * pull * tension.z);
    vec3 push = vec3(.0035 * side, .0065, .0061);
    rest += push * lift;
    // Carry the shading normal around the raised cheek. Sliding the old
    // flat lighting upward misses the change of shape during a smile.
    vec3 gradient = vec3(cheek * vec2(-82. * side, -86.), .0) * lift;
    objectNormal = normalize(objectNormal - gradient * dot(push, objectNormal) / (1. + dot(gradient, push)));
    // The outer cheek travels up towards the temple. This changes the
    // silhouette under the eye, not just the colour of the smile line.
    vec2 malar = (vec2(abs(local.x), local.y) - vec2(.052, -.026)) * vec2(55., 48.);
    float bulge = exp(-dot(malar, malar)) * smoothstep(-.041, -.008, local.z) * effort;
    rest += vec3(.0039 * side, .0031, .0021) * bulge;
    vec2 corner = (vec2(abs(local.x), local.y) - vec2(.021, -.064)) * vec2(89., 96.);
    float smileLine = exp(-dot(corner, corner)) * smoothstep(.006, .018, local.z) * face.y;
    // The mouth morph already raises the corners. Draw them back into
    // the cheeks rather than bending the entire lip into a crescent.
    rest += vec3(.0032 * side, .0035 + .0024 * pull * tension.z, -.0029) * smileLine;
    float lips = exp(-dot(corner * vec2(.58, .67), corner * vec2(.58, .67))) * smoothstep(.013, .023, local.z);
    rest.x += .0014 * tension.z * lips;
    rest.z += .0019 * tension.y * lips;
    vec2 island = (fract(uv * 6.) * 64. - 1.) / 62.;
    // The lower arch follows the jaw morph. Let the upper lip clear
    // the stationary incisors instead of stretching a dark line wider.
    float centre = 1. - smoothstep(.009, .022, abs(local.x));
    float grin = centre * smoothstep(.26, .82, face.y) * smoothstep(.0, .17, face.z);
    if (island.x > .102 && island.x < .142 && island.y > .714 && island.y < .91)
      rest.y -= .00157 * grin;
    float bow = exp(-pow2((island.y - .398) * 105.)) * (1. - smoothstep(.021, .061, abs(island.x - .5)));
    rest.y += .00146 * grin * bow * (.78 + .39 * smoothstep(.001, .007, abs(local.x)));
  }
  if ((region.x == 1. || region.x == 2.) && local.y > -.024) {
    // The lid and lash card must travel together. Vary the opening on
    // opposite sides as the cheeks rise instead of opening both eyes wide.
    float lid = clamp(-floor(blink.y / 256.) / 21., .0, 1.);
    rest.y += .001 * lid * lidShift * (1. - face.x);
    float lower = exp(-pow2((local.y + .0046) * 269.)) * (1. - smoothstep(.005, .014, abs(abs(local.x) - eye.x)));
    rest.y += .00051 * lower * max(.0, face.y) * smoothstep(.003, .011, local.z);
  }
  bool tall = eye.x > .031;
  float globeRadius = .0;
  vec2 lids = vec2(.0);
  if (region.x == 3.) {
    vCostume.w = side * (1. + vCostume.w);
    // Original UV centre and depth, measured separately on both eyes.
    vec3 optical = floor(smile / 256.);
    globeRadius = optical.z * .00025;
    vec2 globe = local.xy - vec2(side * eye.x, .0) - optical.xy / 32000.;
    // The visual axis passes slightly nasal to the optical axis. Keep
    // the converging sightlines even for a phone held near the face.
    float kappa = tall ? .016 : .023;
    vec2 angles = gaze.xy + vec2(side * (kappa - gaze.z), .0);
    vec2 axis = vec2(sin(angles.x) * cos(angles.y), -sin(angles.y));
    vFeatures = vec4(axis, globe / .006);
    // Distances from the two lid margins in mm. Use the measured
    // aperture, not a circular vignette centred on the moving pupil.
    vec2 aperture = floor(blink.xy / 256.) * .25;
    float narrow = tension.x * (1. + .39 * pull * tension.z);
    aperture.x += lidShift + 1.93 * wide + (tall ? 2.34 : 3.51) * up - .28 * down - narrow;
    aperture.y += 1.93 * face.y + 2.07 * narrow - 2.39 * down;
    aperture.x = mix(aperture.x, aperture.y, face.x);
    lids = (aperture - local.y * 1000.) * vec2(1., -1.);
  }
`;

// A cornea spans only a handful of the source triangles. Resolve its
// curvature at the pixel, rather than moving a glint from facet to facet.
export const cornealNormal = /* glsl */`
  vec3 right = normalize(vScalp);
  vec3 front = normalize(cross(right, vBrush));
  vec3 up = cross(front, right);
  vec2 globe = vFeatures.zw * vTailor.x;
  float dome = 1. - smoothstep(.79, 1.25, radius);
  vec2 slope = globe + .17 * iris * dome;
  normal = normalize(right * slope.x + up * slope.y + front * sqrt(max(.015, 1. - dot(globe, globe))));
`;

// Put the original face texels back on the mesh without increasing the
// colour atlas size. Inverse sampling is in art-source/crowd-maps.py.
export const portraitMap = /* glsl */`
  bool eye = vCostume.x == 3.;
  bool face = vCostume.x == 1.;
  bool strand = vCostume.x == 4.;
  bool hair = vCostume.x == 2. || strand;
  vec2 cell = vMapUv * 6.;
  vec2 art = (fract(cell) * 64. - 1.) / 62.;
  vec2 portrait = .39 * art + .61 * smoothstep(vec2(.291, .115), vec2(.709, .565), art);
  vec2 atlas = face ? (floor(cell) + (1. + 62. * portrait) / 64.) / 6. : vMapUv;
  bool oral = face && art.x < .153 && art.y > .715 && art.y < .91 && vFeatures.z > .0 && abs(vFeatures.x) < .043;
  float bias = hair ? 1. : .85 + .15 * smoothstep(2.2, 5.3, length(vViewPosition));
  vec2 atlasDx = bias * dFdx(atlas), atlasDy = bias * dFdy(atlas);
  vec4 albedo = textureGrad(map, atlas, atlasDx, atlasDy);
  vec4 relief = textureGrad(normalMap, atlas, atlasDx, atlasDy);
  if (oral) {
    vec2 uv = clamp((art - vec2(.0, .70)) * 1.5, .003, .327);
    vec3 enamel = texture2D(normalMap, (floor(cell) + vec2(1.024, .024) + uv) / 6.).rgb;
    albedo.rgb = pow(enamel, vec3(2.2));
  }
  diffuseColor *= albedo;
  if (hair && !strand && vFeatures.z > .0 && abs(vFeatures.y) < .016) {
    // The lower fringe is painted into the lid scan. A second alpha
    // card there breaks into displaced black dots at conversation range.
    diffuseColor.a *= smoothstep(-.0019, .0012, vFeatures.y) * (1. - smoothstep(.31, .87, vCostume.z));
  }
`;

export const portraitSurface = /* glsl */`
  vec2 iris = vec2(.0);
  if (eye) {
    // Rotate the ray on the sphere per pixel. Interpolating a projected
    // pupil across the source triangles deforms it during sideways glances.
    vec2 axis = vFeatures.xy, p = vFeatures.zw * vTailor.x;
    float depth = sqrt(max(.0, 1. - dot(p, p)));
    float front = sqrt(max(.0, 1. - dot(axis, axis)));
    vec3 view = normalize(vViewPosition);
    vec2 sight = vec2(dot(view, normalize(vScalp)), dot(view, normalize(vBrush)));
    iris = (p - axis * (depth + dot(axis, p) / (1. + front))) * (.992 / vTailor.x);
    iris -= .21 * (sight - axis);
  }
  float radius = length(iris);
  float pixel = min(1.4, length(fwidth(iris)));
  float wet = .0, oil = .0, orbit = .0, furrows = .0;
  if (eye) {
    vec2 socket = vFeatures.zw;
    float aa = clamp(pixel * .32, .054, .46);
    vec2 sampleAt = floor(cell) + vec2(1.5, .5) + clamp(iris * .0975, -.112, .112);
    vec3 pigment = texture2D(normalMap, sampleAt / 6.).rgb;
    // Preserve light coming back through brown irises. The lower half
    // sees the key through the cornea; the upper half is shaded by the lid.
    float umber = smoothstep(.021, .118, pigment.r - pigment.g);
    vec3 stroma = pow(pigment, vec3(2.03 - .74 * umber));
    stroma *= mix(vec3(1.21, .88, .73), vec3(.78, 1., 1.17), abs(vCostume.w) - 1.);
    float spokes = atan(iris.y, iris.x + .0001);
    float fleck = (.127 * sin(41. * spokes + 9. * radius) + .158 * sin(19. * spokes - radius * 4.))
      * (1. - smoothstep(.13, .375, pixel));
    float collarette = exp(-pow2((radius - .54 + .067 * sin(spokes * 5.)) * 9.));
    float rim = smoothstep(.79, .977, radius + .023 * sin(14. * spokes + radius * 3.));
    // Light crosses the iris from the side opposite the key. Retain a
    // shadow band across the upper iris, even below an open eyelid.
    vec2 incoming = vec2(dot(normalize(vScalp), viewMatrix[1].xyz), dot(normalize(vBrush), viewMatrix[1].xyz));
    float pupilDepth = 1. - smoothstep(.28, 1., radius);
    float shadow = smoothstep(.09, 4.14, vTailor.y - .93 * pupilDepth);
    stroma *= (1.59 + fleck - 1.15 * dot(iris, incoming)) * (.56 + .44 * shadow) * (1. - .69 * rim);
    stroma += vec3(.065, .041, .021) * collarette * (1. + fleck) * (.42 + .58 * shadow);
    float stationX = cameraPosition.x - dot(viewMatrix[0].xyz, vViewPosition);
    bool sheltered = coachDeck > .0 || (stationX > 1400. && stationX < 2500.);
    float pupil = .317 + .032 * cos(27. * vCostume.y) + (dusk || outbreak ? .137 : sheltered ? .12 : .0);
    vec3 colour = mix(vec3(.0041, .0029, .0026), stroma, smoothstep(pupil - aa, pupil + aa, radius));
    float corner = smoothstep(1.09, 2.28, abs(socket.x));
    float duct = smoothstep(1.36, 2.02, -sign(vCostume.w) * socket.x - .38 * abs(socket.y + .17));
    vec3 white = mix(vec3(.458, .424, .396), vec3(.324, .232, .188), corner);
    white = mix(white, vec3(.373, .112, .081), duct);
    float capillary = .09 * sin(socket.x * 4.7 + 22. * vCostume.y) + socket.y;
    float red = exp(-213. * pow2(capillary + .23 * (corner - .36))) * smoothstep(.9, 1.77, abs(socket.x));
    white *= vec3(1.) - vec3(.0, .21, .17) * red * (1. - smoothstep(.23, .54, pixel));
    white *= (.83 + .17 * smoothstep(.93, 1.46, radius)) * (1. - .18 * corner);
    vec2 gap = vTailor.yz;
    float lid = 1. - smoothstep(.12, 3.39, gap.x);
    float lower = 1. - smoothstep(.03, 1.22, gap.y);
    diffuseColor.rgb = mix(colour, white, smoothstep(.919 - aa, 1.081 + aa, radius));
    diffuseColor.rgb *= (1. - vec3(.45, .53, .59) * lid) * (1. - vec3(.19, .28, .33) * lower);
    float meniscus = exp(-pow2((gap.y - .294) / (.28 + .97 * pixel)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.281, .129, .089), .36 * meniscus);
    float lashShadow = (1. - smoothstep(.07, .68 + 1.38 * pixel, gap.x)) * (1. - .51 * corner);
    diffuseColor.rgb *= 1. - lashShadow * .46;
    roughnessFactor = mix(.342, .49, corner);
    wet = (1. - .58 * lid) * (1. - .82 * corner) * (1. - vCostume.z) * (1. - .69 * lower);
    if (sheltered) wet *= .47;
  } else if (face) {
    vec3 p = vFeatures.xyz;
    float side = abs(p.x);
    float front = smoothstep(-.024, .012, p.z);
    orbit = (1. - smoothstep(.009, .026, length(vec2(side - .031, 1.45 * p.y)))) * front;
    vec2 cheek = (vec2(side, p.y) - vec2(.044, -.024)) / vec2(.024, .027);
    float flush = exp(-dot(cheek, cheek)) * front;
    float nose = smoothstep(.026, .036, p.z) * (1. - smoothstep(.01, .022, side));
    vec2 mouth = (art - vec2(.50, .404)) * vec2(16., 45.);
    float lip = 1. - smoothstep(.76, 1.12, length(mouth));
    float brow = smoothstep(.015, .058, p.y) * (1. - smoothstep(.053, .09, p.y)) * front;
    float exertion = vCostume.w;
    oil = max(max(nose, .78 * lip), (.57 + .83 * exertion) * brow + .52 * flush);
    vec4 pore = texture2D(strata, atlas * 59. + .004 * thread.rg) - .5;
    float grain = .062 * thread.r + .046 * pore.b + .059 * pore.a;
    float spot = smoothstep(.21, .41, pore.a + .45 * pore.g + .45 * thread.b);
    float warm = ((.49 + .934 * vFeatures.w + .73 * exertion) * flush + .64 * nose + .51 * thread.g + .32 * pore.g) * (1. - lip);
    float tone = .5 + .5 * sin(62. * vCostume.y);
    float freckle = smoothstep(.28, .44, thread.g + .89 * pore.r + .51 * thread.b);
    float speck = (1. - smoothstep(.00084, .0024, length(fwidth(p.xy)))) * (flush + nose) * freckle;
    diffuseColor.rgb *= vec3(1. + .48 * grain - .057 * spot) + vec3(.055, -.116, -.069) * warm
      - speck * (.18 + .21 * tone) * vec3(.49, .84, 1.);
    float lowerLip = exp(-pow2(4.2 * (mouth.y - .33))) * lip;
    float cupid = exp(-pow2(4.4 * (mouth.y + .25))) * lip;
    float parting = exp(-pow2(9. * (mouth.y - .092 * mouth.x * mouth.x + .019 * cos(7. * mouth.x)))) * lip;
    diffuseColor.rgb *= 1. - .132 * parting - .057 * cupid + .045 * lowerLip;
    diffuseColor.rgb *= mix(vec3(1.), vec3(1.012, .921, .918), lip);
    float fold = p.y + .0095 + .36 * (side - .03) - 28. * pow2(side - .032);
    float lower = exp(-pow2(fold * 556.)) * smoothstep(.012, .022, side) * (1. - smoothstep(.034, .047, side));
    float laugh = side - .019 + .52 * (p.y + .043) + 9. * pow2(p.y + .043);
    float corner = exp(-pow2(laugh * 416.)) * smoothstep(-.079, -.059, p.y) * (1. - smoothstep(-.049, -.038, p.y));
    float dimple = exp(-pow2((side - .026) * 278.) - pow2((p.y + .064) * 213.));
    float age = .5 + .5 * sin(vCostume.y * 83.);
    float temple = smoothstep(.039, .055, side) * (1. - smoothstep(.055, .067, side));
    float crease = exp(-pow2(492. * (p.y + .002 + .15 * (side - .043))));
    crease += .72 * exp(-pow2(581. * (p.y + .004 + .44 * (side - .043))));
    float chin = exp(-pow2((p.y + .077 - .12 * side) * 329.)) * (1. - smoothstep(.004, .024, side));
    // Transfer high frequencies only from the common CC0 skin scans.
    // Do not replace this person's features, makeup or complexion.
    vec2 tile = vec2(floor(4. * fract(31. * vCostume.y)), step(1.65, vTailor.x - p.y));
    vec2 scanUv = vec2(.354 - 4. * p.y, .497 + 2.667 * p.x);
    vec2 sampleAt = (tile + clamp(scanUv, .01, .99)) * vec2(.25, .5);
    vec3 grainMap = texture2D(portraitAtlas, sampleAt).rgb - textureLod(portraitAtlas, sampleAt, 3.16).rgb;
    float detailRange = 1. - smoothstep(.0014, .0041, length(fwidth(p.xy)));
    float mask = front * (1. - max(orbit, max(lip, nose))) * (1. - smoothstep(.05, .071, side));
    float pores = clamp(dot(grainMap, vec3(.25, .63, .12)), -.124, .14) * mask * detailRange;
    vec3 mid = albedo.rgb - textureLod(map, atlas, 1.84).rgb;
    diffuseColor.rgb *= 1. + detailRange * front * clamp(mid, -.12, .18) * (.64 + .58 * orbit);
    furrows = front * ((.098 + .133 * age + .209 * vFeatures.w) *
      (lower + corner + temple * crease * (.31 + vFeatures.w)) + .16 * chin +
      smoothstep(.31, .91, vFeatures.w) * (.274 * corner + .27 * dimple + .15 * lower)) - 1.93 * pores;
    diffuseColor.rgb *= 1. - furrows;
    float falloff = 1. - smoothstep(.0, .85, vCostume.z);
    // The narrow strip of skin above the lashes stretches over the
    // whole eye on a blink. Filter that strip and follow the closing lid.
    float closed = smoothstep(.43, .97, vCostume.z) * orbit;
    if (closed > .0) {
      float slit = vTailor.y + .0033 - 12. * pow2(side - .03);
      vec3 lid = textureLod(map, atlas, 2.1).rgb * vec3(1.09, .98, .94);
      diffuseColor.rgb = mix(diffuseColor.rgb, lid, .71 * closed) * (1. - .63 * closed * exp(-pow2(819. * slit)));
    }
    float margin = exp(-pow2((p.y - .0052 + 23. * pow2(side - .03)) * 767.)) * orbit;
    float creaseTop = exp(-pow2((p.y - .0096 + 17. * pow2(side - .031)) * 738.)) * orbit;
    diffuseColor.rgb *= 1. - (.23 * margin + .154 * creaseTop) * falloff;
    // The inside of the upper rim is in shade. The lower one catches
    // a broken reflection beneath the iris, rather than a uniform outline.
    float upper = smoothstep(.001, .003, p.y) * (1. - smoothstep(.0054, .008, p.y)) * orbit;
    float lashes = .43 + .32 * sin(1754. * side + 739. * p.y) + .27 * thread.a;
    diffuseColor.rgb *= 1. - upper * (.16 + .19 * lashes);
    float rim = orbit * exp(-pow2(890. * (p.y + .0049 - 16. * pow2(side - .031))));
    diffuseColor.rgb *= 1. + vec3(.247, -.078, -.092) * rim;
    oil = max(oil, .87 * rim);
    roughnessFactor = clamp(roughnessFactor + .053 - .09 * oil + .08 * pore.b + .68 * pores - .041 * lowerLip, .454, .79);
  }
`;

export const cornea = /* glsl */`
  vec3 ray = reflect(-geometryViewDir, normal);
  vec3 reflected = inverseTransformDirection(ray, viewMatrix);
  float sky = smoothstep(.22, .81, reflected.y);
  // The concourse skylight and the open sky are fixed in world space,
  // not a white spot painted over the pupil or attached to the camera.
  vec3 key = lightDirection;
  float panel = .0;
  if (tourPoint.x > 1400.) {
    bool metro = tourPoint.x < 2500.;
    float bearing = metro ? 1802.54 : 3502.56;
    float height = metro ? -13.49 : 5.326;
    key = normalize(vec3(bearing - tourPoint.x, height - tourPoint.y, .93));
    vec2 hit = tourPoint.xz + (height - tourPoint.y) * reflected.xz / max(.039, reflected.y);
    float width = .12 + .83 * pixel;
    float strip = min(abs(hit.x - bearing), abs(hit.x - bearing - (metro ? 3.37 : 3.23)));
    panel = (1. - smoothstep(.0, width, strip)) * smoothstep(.16, .326, reflected.y)
      * (1. - smoothstep(.39, .5, abs(fract(hit.y / (metro ? 4. : 8.)) - .5)));
  }
  vec3 delta = reflected - key;
  float footprint = .058 + .39 * pixel;
  float glint = exp(-dot(delta, delta) / (footprint * footprint));
  float pane = 1. - smoothstep(.06, .31, length(delta * vec3(.69, 1.61, 1.)));
  float rim = exp(-pow2((vTailor.z - .43) / (.25 + 1.16 * pixel))) / (1. + 3. * pixel);
  float opening = smoothstep(.026, .34, reflected.y) * (1. - smoothstep(.51, .78, reflected.y));
  opening *= smoothstep(.27, .38, abs(reflected.x)) * (.66 + .34 * sin(14. * reflected.z));
  vec3 incoming = min(vec3(1.16), sqrt(max(vec3(.0), irradiance)));
  float roof = smoothstep(.087, .48, reflected.y);
  float window = smoothstep(.31, .38 + pixel, -reflected.x) * (1. - smoothstep(.55, .73, reflected.y));
  float glass = roof * window * (1. - smoothstep(.52, .79, abs(reflected.z)));
  // A broken reflection of the glazed opening beside the face. Keep
  // the pupil dark and distinct from the moisture on the lid margin.
  vec3 frame = tourPoint.x > 2500. ? normalize(vec3(-.69, .39, -.635))
    : tourPoint.x > 1400. ? normalize(vec3(-.75, .293, -.566)) : normalize(vec3(-.31, .67, -.52));
  vec3 arc = reflected - frame;
  vec3 paneRight = normalize(cross(frame, vec3(.0, 1., .0)));
  vec2 openingUv = vec2(dot(arc, paneRight), dot(arc, cross(paneRight, frame)));
  vec2 width = vec2(.145, .043) + .27 * pixel;
  vec2 offset = abs(openingUv) / width;
  float shine = (1. - smoothstep(.29, 1.24, max(offset.x, offset.y))) * smoothstep(.68, .95, dot(reflected, frame));
  float crossbar = smoothstep(.014, .051 + .13 * pixel, abs(openingUv.x + .027));
  float catchlight = shine * (.067 + .78 * crossbar) * .043 / (width.x * width.y);
  if (tourPoint.x > 1400. && tourPoint.x < 2500.) {
    // In the tunnel only the narrow diffusers reach the cornea. A broad
    // cool reflection across the pupil reads like a second glass lens.
    catchlight *= .18;
    panel *= 2.16;
  }
  float exposure = smoothstep(.28, 1.92, vTailor.y) * (1. - .79 * smoothstep(.77, 1.23, radius));
  float transmit = smoothstep(.27, .9, radius) * smoothstep(.0, 2.34, vTailor.y);
  float returnLight = (1. - smoothstep(.81, 1.14, radius)) * smoothstep(.24, .54, radius) * transmit;
  // Integrate the bright core over the pixel's solid angle. Without
  // this the canopy and strip lights disappear in the edge resolve.
  bool tunnel = tourPoint.x > 1400. && tourPoint.x < 2500.;
  float core = glint * (tunnel ? .0051 : tourPoint.x > 2500. ? .026 : .013) / pow2(footprint);
  float highlight = min(tunnel ? .24 : 1.21, max(core, .68 * catchlight)) * exposure;
  reflectedLight.indirectDiffuse += (.094 + .066 * transmit + .19 * returnLight) * incoming * diffuseColor.rgb;
  reflectedLight.indirectSpecular = wet * (.013 * reflectedLight.indirectSpecular
    + incoming * vec3(.93, .976, 1.) * (.001 * sky + .003 * pane + .082 * rim + .002 * opening
      + highlight + (.044 * panel + .002 * glass) / (1. + 3. * pixel)));
  reflectedLight.directSpecular *= .061 * wet;
  if (dusk && tourPoint.x < 1400. && coachDeck == .0) {
    // The wet street and the open sky also illuminate the eye under
    // the brow. Keep the reflected horizon separate from the iris.
    float open = clamp(streetBounce.b, .33, 1.);
    vec3 horizon = eveningSky(normalize(vec3(vcN.x, .117, vcN.z)));
    vec3 duskFill = vec3(.19, .18, .241) + open * horizon * .42;
    reflectedLight.indirectDiffuse += duskFill * sqrt(max(vec3(.0), diffuseColor.rgb)) * (.34 + .07 * transmit);
    vec3 moisture = mix(vec3(.09, .06, .081), eveningSky(reflected), smoothstep(-.05, .22, reflected.y));
    reflectedLight.indirectSpecular += wet * open * moisture * (.063 + .31 * rim + .134 * opening);
  }
`;
