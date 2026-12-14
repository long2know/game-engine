import { surfaceGLSL } from '../../optics-caustics';
import { bathWindows } from './heritage-layout';
import { ballRadius, ringRadius } from './heritage-water-toys';

const fieldGLSL = /* glsl */`
  uniform vec4 pool;
  uniform vec2 levels;
  uniform float phase, waveStrength;
  ${surfaceGLSL}

  vec3 bathField(vec2 p) {
    return waveStrength * waterField(p - pool.xy, phase);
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
  uniform sampler2D tDiffuse;
  uniform mat4 textureMatrix;
  uniform vec3 toSun, sunColor;
  uniform vec2 ringAt, ballAt, stepSize;
  uniform vec4 windows[${bathWindows.length}];
  uniform float windowRises[${bathWindows.length}];
  uniform float eastWall, sunEnergy, bendOn, focusOn, reflectOn, giOn, sunOn;
  varying vec2 vXZ;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${fieldGLSL}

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
    float grain = rand(floor(grid * 13.0) + vec2(13.71, 2.34));
    grain = mix(grain, .5, smoothstep(.018, .10, max(aa.x, aa.y)));
    vec3 ivory = mix(vec3(.37, .49, .405), vec3(.54, .61, .49), tone);
    vec3 celadon = mix(vec3(.060, .137, .119), vec3(.098, .20, .174), tone);
    vec2 center = (cell + .5) * spacing + pool.xy;
    bool border = !upright && distanceToRim(center) < .24;
    bool nosing = !upright && meters.y < 4.0 * stepSize.x && mod(cell.y, 2.0) > .5;
    bool wallStripe = upright && p.y > -.31;
    vec3 ceramic = border || nosing || wallStripe ? celadon : ivory;
    ceramic *= .93 + .14 * grain;
    ceramic *= mix(.87, 1.0, smoothstep(.02, .10, min(joint.x, joint.y)));
    vec3 grout = vec3(.15, .20, .165) * (.92 + .16 * grain);
    return mix(grout, ceramic, glazed);
  }

  vec2 aperture(vec3 p) {
    float reach = (eastWall - p.x) / toSun.x;
    vec2 onWall = p.zy + reach * toSun.zy;
    float feather = .023 + .014 * reach;
    vec2 opening = vec2(-100.0, 0.0);
    for (int i = 0; i < ${bathWindows.length}; i++) {
      vec4 bay = windows[i];
      float dist = abs(onWall.x - bay.x);
      float across = dist / bay.y;
      float crown = bay.w - windowRises[i] * (1.0 - sqrt(max(0.0, 1.0 - across * across)));
      float edge = min(bay.y - dist, min(onWall.y - bay.z, crown - onWall.y));
      float bars = min(min(dist, abs(dist - .61 * bay.y)),
        min(abs(onWall.y - bay.z - .89), abs(onWall.y - bay.w + windowRises[i] + .05)));
      float glazing = smoothstep(-feather, feather, edge) * mix(.55, 1.0, smoothstep(.015, .032 + feather, bars));
      opening = max(opening, vec2(edge, glazing));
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

  float floatShade(vec2 p, float blur) {
    float ring = 1.0 - smoothstep(.092, .124 + blur, abs(length(p - ringAt) - ${ringRadius}));
    float ball = 1.0 - smoothstep(.17, ${ballRadius} + blur, length(p - ballAt));
    return max(ring, ball);
  }

  float windowLight(vec3 hit, vec3 sunRay, float footprint) {
    float depth = levels.x - hit.y;
    vec2 entry = hit.xz - sunRay.xz * depth / -sunRay.y;
    vec2 opening = aperture(vec3(entry.x, levels.x, entry.y));
    if (opening.x < -.27) return 0.0;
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
    float toyShadow = floatShade(entry + .11 * toSun.xz / toSun.y, .036 + .07 * depth);
    return density * inside * opening.y * (1.0 - .82 * toyShadow);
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

    vec3 illumination = vec3(.25, .26, .245) + giOn * vec3(.24, .30, .30);
    illumination *= (.67 + .33 * bedNormal.y) * (1.0 - .15 * floatShade(hit.xz, .21));
    vec3 sunRay = refract(-toSun, bathUp, airToWater);
    bool sunlit = sunOn > .5 && toSun.x > .01 && toSun.y > .01;
    if (sunlit) {
      float direct = max(0.0, dot(bedNormal, -sunRay)) * windowLight(hit, sunRay, footprint);
      illumination += sunColor * (.13 * sunEnergy * direct);
    }
    vec3 through = exp(-vec3(.74, .255, .17) * travel);
    vec3 radiance = albedo * illumination * through + vec3(.030, .15, .178) * (1.0 - through);
    radiance *= mix(.79, 1.0, smoothstep(0.0, .031, distanceToRim(vXZ)));

    if (reflectOn > .5) {
      vec3 mirrorNormal = normalize(mix(bathUp, n, .53));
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
      float sunVisible = aperture(water).y;
      float NoL = max(0.0, dot(n, toSun)), NoV = clamp(dot(n, -incoming), .04, 1.0);
      float NoH = max(0.0, dot(n, normalize(toSun - incoming)));
      float alpha2 = .003 + .004 * waveStrength;
      float lobe = 1.0 + NoH * NoH * (alpha2 - 1.0);
      float gleam = sunEnergy * (alpha2 * RECIPROCAL_PI / (lobe * lobe)) *
        fresnel(NoV) * NoL / (4.0 * NoV);
      radiance += sunColor * sunVisible * gleam / (1.0 + 1.8 * gleam);
    }
    gl_FragColor = vec4(radiance, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
