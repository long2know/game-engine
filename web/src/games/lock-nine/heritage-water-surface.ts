import { surfaceGLSL } from '../../optics-caustics';
import { directionalProbeGLSL } from '../../lighting-probes';
import { bathRail } from './heritage-dressing';
import { paneGLSL } from './heritage-glass';
import { bathWindows } from './heritage-layout';
import { ballRadius, ringRadius, ringScale, ringTube } from './heritage-water-toys';
import { wakeLimit, wakeWidth } from './heritage-water-wakes';

const fieldGLSL = /* glsl */`
  uniform vec4 pool;
  uniform vec2 levels, stepSize;
  uniform float phase, waveStrength;
  uniform int wakeCount;
  uniform vec4 wakeFronts[${wakeLimit}];
  ${surfaceGLSL}

  vec3 bathField(vec2 p) {
    vec3 field = waveStrength * waterField(p - pool.xy, phase);
    // Compact crest and trough with a continuous slope, shared with the toys' height samples.
    for (int i = 0; i < wakeCount; i++) {
      vec4 w = wakeFronts[i];
      vec2 d = p - w.xy;
      float r = sqrt(dot(d, d) + .0025);
      float u = (r - w.z) / ${wakeWidth};
      float q = 1.0 - u * u;
      if (q <= 0.0) continue;
      float a = w.w * q * q;
      float slope = a * 24.0 * u * (3.0 * u * u - 1.0) / (${wakeWidth} * r);
      field += vec3(a * q * (1.0 - 9.0 * u * u), slope * d);
    }
    // Only 25 mm of water cover the first step. Attenuate the swell there, including its gradient.
    float blend = clamp((p.y - pool.y - stepSize.x) / stepSize.x, 0.0, 1.0);
    float depthFactor = mix(.37, 1.0, blend * blend * (3.0 - 2.0 * blend));
    float slope = .63 * 6.0 * blend * (1.0 - blend) / stepSize.x;
    return depthFactor * field + vec3(0.0, 0.0, slope * field.x);
  }
`;

export const bathVertex = /* glsl */`
  varying vec2 vXZ;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  ${fieldGLSL}

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vXZ = world.xz;
    world.y += bathField(vXZ).x;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`;

export const bathFragment = /* glsl */`
  uniform sampler2D tDiffuse, pane, roundel, bathGlaze;
  uniform vec3 glazeGain;
  uniform mat4 textureMatrix;
  uniform vec3 toSun, sunColor, ringAt, ballAt, ringUp, skyTint;
  uniform vec4 windows[${bathWindows.length}];
  uniform float windowRises[${bathWindows.length}];
  uniform float eastWall, sunEnergy, bendOn, focusOn, reflectOn, giOn, sunOn;
  varying vec2 vXZ;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${fieldGLSL}
  ${directionalProbeGLSL}
  ${paneGLSL}

  const float airToWater = 1.0 / 1.333;
  const vec3 bathUp = vec3(0.0, 1.0, 0.0);

  float sideDistance(float p, float d, float lo, float hi) {
    return d > .00001 ? (hi - p) / d : d < -.00001 ? (lo - p) / d : 10000.0;
  }

  float bedHit(vec3 water, vec3 ray, out vec3 n) {
    float xWall = sideDistance(water.x, ray.x, pool.x, pool.z);
    float zWall = sideDistance(water.z, ray.z, pool.y, pool.w);
    float travel = min(xWall, zWall);
    // Mixed int/float constructors collide in ANGLE's D3D11 translation.
    n = xWall < zWall ? vec3(-sign(ray.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(ray.z));

    float rise = -1.0 / ray.y;
    float floorHit = (water.y - levels.y) * rise;
    if (floorHit < travel) {
      travel = floorHit;
      n = bathUp;
    }
    // The fourth tread is level with the main floor. Test the other treads and their risers.
    for (int i = 0; i < 3; i++) {
      float top = -stepSize.y * float(i + 1);
      float startZ = pool.y + stepSize.x * float(i);
      float endZ = startZ + stepSize.x;
      float t = (water.y - top) * rise;
      float z = water.z + ray.z * t;
      if (t < travel && z >= startZ && z <= endZ) {
        travel = t;
        n = bathUp;
      }
      if (ray.z < -.00001) {
        t = (endZ - water.z) / ray.z;
        float y = water.y + ray.y * t;
        if (t >= 0.0 && t < travel && y <= top && y >= top - stepSize.y) {
          travel = t;
          n = vec3(0.0, 0.0, 1.0);
        }
      }
    }
    return max(0.0, travel);
  }

  float distanceToRim(vec2 p) {
    vec2 d = min(p - pool.xy, pool.zw - p);
    return min(d.x, d.y);
  }

  float bedContact(vec3 p, vec3 n) {
    float z = p.z - pool.y;
    float tread = clamp(floor(z / stepSize.x + .0001), 0.0, 3.0);
    float gap = n.y > .5 ? min(distanceToRim(p.xz), z - tread * stepSize.x)
      : p.y + (tread + 1.0) * stepSize.y;
    return mix(.68, 1.0, smoothstep(.0, .115, gap));
  }

  // The opaque water shades its own bed. Continue the brass posts along the same refracted ray.
  float submergedRail(vec3 water, vec3 ray, float footprint, inout float travel, inout vec3 n, inout vec3 albedo) {
    const vec2 post = vec2(${bathRail.x.toFixed(3)}, ${bathRail.far.toFixed(3)});
    const float radius = ${bathRail.radius.toFixed(3)}, foot = ${bathRail.foot.toFixed(3)};
    vec2 offset = water.xz - vec2(water.x < .0 ? -post.x : post.x, post.y);
    float d2 = dot(offset, offset);
    if (d2 > pow2(travel + .16)) return 0.0;

    vec2 base = offset + travel * ray.xz;
    float r = length(base), aa = clamp(.46 * footprint, .001, .015);
    float bolt = 1.0 - smoothstep(.011 - aa, .011 + aa, length(abs(base) - vec2(${bathRail.bolt.toFixed(3)})));
    vec3 brass = vec3(.25, .135, .049), iron = vec3(.033, .057, .048);
    vec3 flange = mix(iron * (.66 + .72 * smoothstep(.04, foot, r)), brass, bolt);
    albedo *= mix(.53, 1.0, smoothstep(foot, .16, r));
    albedo = mix(flange, albedo, smoothstep(foot - aa, foot + aa, r));

    float b = dot(offset, ray.xz), c = d2 - radius * radius;
    float discriminant = b * b - dot(ray.xz, ray.xz) * c;
    if (c <= .0 || (b < .0 && discriminant > .0)) {
      float t = c <= .0 ? .0 : c / (sqrt(discriminant) - b);
      if (t < travel) {
        travel = t;
        vec2 radial = offset + ray.xz * t;
        n = normalize(vec3(radial.x, .00001, radial.y));
        float height = water.y + t * ray.y + stepSize.y * ceil((post.y - pool.y) / stepSize.x);
        float gleam = pow4(max(.0, reflect(ray, n).x));
        albedo = mix(iron, brass * (.55 + .42 * max(.0, dot(n, -ray)) + .64 * gleam), smoothstep(.054, .077, height));
      }
    }
    return 1.0 - smoothstep(radius, radius + .027, sqrt(d2));
  }

  vec3 glazedTiles(vec3 p, vec3 n) {
    vec2 meters = p.xz - pool.xy;
    bool upright = n.y < .5;
    vec2 spacing = vec2(.22, .5 * stepSize.x);
    vec2 grid = vec2(abs(n.x) > .5 ? meters.y : meters.x,
      upright ? p.y - levels.y : meters.y) / spacing;
    vec2 aa = clamp(fwidth(grid) * .67, vec2(.006), vec2(.26));
    vec2 cell = floor(grid);
    vec2 joint = .5 - abs(fract(grid) - .5);
    vec2 closure = smoothstep(.026 - aa, .026 + aa, joint);
    float glazed = closure.x * closure.y;
    float tone = rand(cell + vec2(3.13, 19.89));
    vec3 detail = textureGrad(bathGlaze, .59 * grid + vec2(tone, .37 * tone),
      .59 * dFdx(grid), .59 * dFdy(grid)).rgb * glazeGain;
    float grain = clamp(dot(detail, vec3(.2126, .7152, .0722)) - 1.0, -.56, .5);
    vec3 ivory = mix(vec3(.37, .49, .405), vec3(.54, .61, .49), tone);
    vec3 celadon = mix(vec3(.060, .137, .119), vec3(.098, .20, .174), tone);
    vec2 center = (cell + .5) * spacing + pool.xy;
    bool border = !upright && distanceToRim(center) < .24;
    // A raised mesh for this stripe would break through troughs over the shallow step.
    bool nosing = !upright && meters.y < 3.0 * stepSize.x && mod(meters.y, stepSize.x) > stepSize.x - .088;
    bool wallStripe = upright && p.y > -.31;
    vec3 ceramic = border || nosing || wallStripe ? celadon : ivory;
    ceramic *= 1.0 + .58 * grain;
    ceramic *= mix(.87, 1.0, smoothstep(.02, .10, min(joint.x, joint.y)));
    vec3 grout = vec3(.15, .20, .165) * (1.0 + .31 * grain);
    vec3 tile = mix(grout, ceramic, glazed);
    vec2 centerOffset = p.xz - (.5 * (pool.xy + pool.zw) + vec2(0.0, .51));
    float radius = length(centerOffset);
    vec2 footprint = fwidth(centerOffset);
    if (upright || radius > 2.64) return tile;
    // Small stone tesserae are sampled at the refracted floor hit, not the water UV.
    vec2 gridFine = centerOffset / .031;
    vec2 piece = floor(gridFine);
    float chips = rand(piece);
    float fade = 1.0 - smoothstep(.016, .063, length(footprint));
    vec2 uv = .5 + mix(centerOffset, (piece + .5) * .031, fade * .70) / 5.24;
    vec3 pigment = textureLod(roundel, uv, max(1.0, log2(195.0 * max(.001, length(footprint))))).rgb;
    vec2 edge = abs(fract(gridFine) - .5);
    float mortar = smoothstep(.36, .495, max(edge.x, edge.y));
    pigment *= 1.0 + fade * (.35 * (chips - .5) - .27 * mortar);
    return mix(pigment, tile, smoothstep(2.59, 2.64, radius));
  }

  vec4 aperture(vec3 p) {
    float reach = (eastWall - p.x) / toSun.x;
    vec2 onWall = p.zy + reach * toSun.zy;
    float feather = .023 + .014 * reach;
    vec4 opening = vec4(-100.0, 0.0, 0.0, 0.0);
    for (int i = 0; i < ${bathWindows.length}; i++) {
      vec4 bay = windows[i];
      float dist = abs(onWall.x - bay.x);
      float across = dist / bay.y;
      float crown = bay.w - windowRises[i] * (1.0 - sqrt(max(0.0, 1.0 - across * across)));
      float edge = min(bay.y - dist, min(onWall.y - bay.z, crown - onWall.y));
      float bars = min(min(dist, abs(dist - .61 * bay.y)),
        min(abs(onWall.y - bay.z - .89), abs(onWall.y - bay.w + windowRises[i] + .05)));
      if (edge > opening.x) {
        float glazing = smoothstep(-feather, feather, edge) * mix(.55, 1.0, smoothstep(.015, .032 + feather, bars));
        opening = vec4(edge, glazing, paneUV(onWall, bay, windowRises[i]));
      }
    }
    return opening;
  }

  vec3 waterNormal(vec3 field) {
    return normalize(vec3(-field.y, 1.0, -field.z));
  }

  vec2 sunLanding(vec2 entry, float depth) {
    vec3 field = bathField(entry);
    vec3 ray = refract(-toSun, waterNormal(field), airToWater);
    return entry + ray.xz * (depth + field.x) / max(.1, -ray.y);
  }

  float floatShade(vec2 p, vec2 slope, float blur) {
    vec2 toRing = p - ringAt.xz + slope * (ringAt.y - levels.x);
    vec2 toBall = p - ballAt.xz + slope * (ballAt.y - levels.x);
    float ring = 1.0 - smoothstep(.092, ${ringTube} + blur, abs(length(toRing) - ${ringRadius}));
    float ball = 1.0 - smoothstep(.17, ${ballRadius} + blur, length(toBall));
    return max(ring, ball);
  }

  float floatContact(vec3 water) {
    vec3 offset = water - ringAt;
    float rise = dot(offset, ringUp);
    float radial = length(offset - rise * ringUp) - ${ringRadius};
    float ring = length(vec2(radial, rise / ${ringScale})) - ${ringTube};
    float ball = distance(water, ballAt) - ${ballRadius};
    return 1.0 - smoothstep(0.0, .067, min(ring, ball));
  }

  vec3 windowLight(vec3 hit, vec3 sunRay, float footprint) {
    float depth = levels.x - hit.y;
    vec2 entry = hit.xz - sunRay.xz * depth / -sunRay.y;
    vec4 opening = aperture(vec3(entry.x, levels.x, entry.y));
    if (opening.x < -.27) return vec3(0.0);
    float density = 1.0;
    if (focusOn > .5 && waveStrength > 0.0 && depth > .04) {
      // One inverse displacement, then estimate the flux from the landing map's local area.
      entry += hit.xz - sunLanding(entry, depth);
      vec2 center = sunLanding(entry, depth);
      const float probeStep = .032;
      vec2 du = (sunLanding(entry + vec2(probeStep, 0.0), depth) - center) / probeStep;
      vec2 dv = (sunLanding(entry + vec2(0.0, probeStep), depth) - center) / probeStep;
      float area = du.x * dv.y - du.y * dv.x;
      density = mix(1.0, inversesqrt(area * area + .085), .76 * (1.0 - smoothstep(.04, .20, footprint)));
      opening = aperture(vec3(entry.x, levels.x, entry.y));
    }
    vec2 edge = min(entry - pool.xy, pool.zw - entry);
    float inside = smoothstep(-.018, .025, min(edge.x, edge.y));
    float toyShadow = floatShade(entry, toSun.xz / toSun.y, .036 + .07 * depth);
    vec3 pigment = textureLod(pane, opening.zw, 3.2).rgb;
    return pigment * (density * inside * opening.y * (1.0 - .82 * toyShadow));
  }

  float fresnel(float cosine) {
    float transmitted = sqrt(1.0 - airToWater * airToWater * (1.0 - cosine * cosine));
    float s = (airToWater * cosine - transmitted) / (airToWater * cosine + transmitted);
    float p = (cosine - airToWater * transmitted) / (cosine + airToWater * transmitted);
    return .5 * (s * s + p * p);
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 field = bathField(vXZ);
    vec3 water = vec3(vXZ.x, levels.x + field.x, vXZ.y);
    vec3 n = waterNormal(field);
    vec3 incoming = normalize(water - cameraPosition);
    vec3 ray = bendOn > .5 ? refract(incoming, n, airToWater) : incoming;
    ray.y = min(-.0001, ray.y);
    vec3 bedNormal;
    float travel = bedHit(water, ray, bedNormal);
    vec3 hit = water + ray * travel;
    vec3 albedo = glazedTiles(hit, bedNormal);
    float footprint = length(fwidth(hit.xz));
    float postContact = submergedRail(water, ray, footprint, travel, bedNormal, albedo);
    hit = water + ray * travel;
    float occlusion = bedContact(hit, bedNormal);

    vec3 cell = (vec3(hit.x, levels.x, hit.z) - w1ProbeMin) * w1ProbeInverseSpan;
    vec4 light = w1DirectionalSample(cell, bathUp);
    vec3 illumination = .10 + .75 * (skyTint * light.a + giOn * light.rgb);
    illumination *= occlusion * (.67 + .33 * bedNormal.y) * (1.0 - .15 * floatShade(hit.xz, vec2(0.0), .21));
    vec3 sunRay = refract(-toSun, bathUp, airToWater);
    bool sunlit = sunOn > .5 && toSun.x > .01 && toSun.y > .01;
    if (sunlit) {
      vec3 direct = max(0.0, dot(bedNormal, -sunRay)) * windowLight(hit, sunRay, footprint);
      illumination += sunColor * (.13 * sunEnergy * direct);
    }
    vec3 through = exp(-vec3(.74, .255, .17) * travel);
    vec3 radiance = albedo * illumination * through + vec3(.030, .15, .178) * (1.0 - through);
    radiance *= mix(.79, 1.0, smoothstep(0.0, .031, distanceToRim(vXZ)));

    float contact = max(postContact, floatContact(water));
    if (reflectOn > .5) {
      vec3 mirrorNormal = normalize(mix(bathUp, n, .53 - .41 * contact));
      vec3 mirror = water + 3.0 * reflect(incoming, mirrorNormal);
      vec2 center = .5 * (pool.xy + pool.zw);
      vec4 projected = textureMatrix * vec4(mirror.x - center.x, center.y - mirror.z, mirror.y - levels.x, 1.0);
      vec2 uv = projected.xy / max(.001, projected.w);
      vec2 edge = min(uv, 1.0 - uv);
      float weight = fresnel(clamp(dot(n, -incoming), 0.0, 1.0)) *
        smoothstep(0.0, .024, min(edge.x, edge.y));
      vec2 blur = vec2(.0031, .0019) * waveStrength;
      vec3 reflected = .6 * texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb +
        .2 * texture2D(tDiffuse, clamp(uv + blur, 0.0, 1.0)).rgb +
        .2 * texture2D(tDiffuse, clamp(uv - blur, 0.0, 1.0)).rgb;
      radiance = mix(radiance, reflected, weight);
    }

    if (sunlit) {
      vec4 window = aperture(water);
      vec3 sunVisible = window.y * textureLod(pane, window.zw, 2.2).rgb;
      float NoL = max(0.0, dot(n, toSun)), NoV = clamp(dot(n, -incoming), .04, 1.0);
      float NoH = max(0.0, dot(n, normalize(toSun - incoming)));
      float alpha2 = .003 + .004 * waveStrength;
      float lobe = 1.0 + NoH * NoH * (alpha2 - 1.0);
      float gleam = sunEnergy * (alpha2 * RECIPROCAL_PI / (lobe * lobe)) *
        fresnel(NoV) * NoL / (4.0 * NoV);
      radiance += sunColor * sunVisible * gleam / (1.0 + 1.8 * gleam);
    }
    gl_FragColor = vec4(radiance * (1.0 - .38 * contact), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
