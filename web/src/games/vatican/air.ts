import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { ashHorizon } from './ash';
import { fountainLayer, skinTag, skyPlate, streetShadowLayer, type Weather } from './daylight';
import { duskClouds, duskHorizon, wetNormal } from './dusk';
import { lens, lowLens } from './lens';
import { underground } from './rome/transit/layout';
import { chapel, portico, wing } from './route';

export function addSky(scene: THREE.Scene, weather: Weather) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 24), new THREE.ShaderMaterial({
    name: 'Rome / sky', side: THREE.BackSide, depthWrite: false,
    uniforms: weather,
    vertexShader: /* glsl */`
      varying vec3 bearing;
      void main() {
        bearing = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float weatherTime;
      uniform bool outbreak, dusk;
      uniform vec3 lightDirection;
      uniform sampler2D clouds, strata;
      varying vec3 bearing;
      ${skyPlate}
      ${ashHorizon}
      ${duskHorizon}
      void main() {
        vec3 ray = normalize(bearing);
        float mu = max(0.0, dot(ray, lightDirection));
        vec2 uv = cloudUv(ray, lightDirection, weatherTime, mu);
        // A raw derivative across the longitude seam selects the coarsest mip.
        vec2 du = vec2(dFdx(uv.x), dFdy(uv.x));
        du -= round(du);
        vec3 scan = textureGrad(clouds, uv, vec2(du.x, dFdx(uv.y)), vec2(du.y, dFdy(uv.y))).rgb;
        vec3 sky = daylightSky(scan, uv.y);
        sky += vec3(1.0, .88, .69) * (.21 * pow(mu, 11.0) + 1.19 * pow(mu, 214.0)
          + 4.0 * pow(mu, 945.0) + 11.0 * smoothstep(.999936, .99997, mu));
        if (dusk) {
          ${duskClouds}
        } else if (outbreak) {
          vec2 drift = vec2(-.0017, .00053) * weatherTime;
          vec2 deck = ray.xz * (.175 / (.16 + max(.0, ray.y)));
          vec4 low = texture2D(strata, deck + drift);
          vec4 high = texture2D(strata, deck * 1.71 + .083 * low.rg + .54 * drift);
          float layer = dot(low, vec4(.38, .21, .09, .04)) + dot(high, vec4(.15, .08, .04, .01));
          float gap = smoothstep(.24, .81, layer - .23 * scan.g);
          vec3 ceiling = mix(vec3(.003, .007, .013), vec3(.051, .082, .129), gap);
          float glare = .22 * pow(mu, 9.) + .71 * pow(mu, 155.) + 1.09 * pow(mu, 735.);
          ceiling += vec3(.61, .79, 1.) * glare * (.036 + .79 * gap);
          sky = mix(ashLight(ray), ceiling, smoothstep(.0, .29, ray.y));
          vec4 maria = texture2D(strata, ray.xy * 3.7);
          float lunar = dot(maria, vec4(.46, .26, .18, .1));
          sky += vec3(1.09, 1.47, 1.93) * smoothstep(.99943, .99957, mu) * (.19 + .91 * gap) * (.47 + lunar);
        }
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.name = 'Sky over the colonnade';
  sky.frustumCulled = false;
  sky.renderOrder = 12;
  sky.layers.enable(fountainLayer);
  scene.add(sky);
}

const finish = /* glsl */`
  uniform sampler2D image, depth, strata, streetMirror;
  uniform highp sampler2DShadow sunDepth;
  uniform highp sampler2DShadow movingDepth;
  uniform mat4 toMoving;
  uniform mat4 toWorld, toShadow, toMirror;
  uniform vec2 scale, clip;
  uniform float lensRise;
  uniform bool metro, outbreak, dusk, hasMirror;
  uniform float weatherTime, waterline, shadowStep;
  uniform vec3 sunlight;
  varying vec2 vUv;
  ${wetNormal}

  float movingVisibility(vec3 q, vec2 tap) {
    return .25 * (texture(movingDepth, q + vec3(tap, .0)) + texture(movingDepth, q - vec3(tap, .0))
      + texture(movingDepth, q + vec3(-tap.x, tap.y, .0)) + texture(movingDepth, q + vec3(tap.x, -tap.y, .0)));
  }

  float skinCoverage(float alpha) {
    // A resolved edge has 0, 1, 2, 3 or 4 skin samples. Each adds two
    // units, leaving the lower interval free for the mean direct light.
    return .25 * floor(max(.0, (alpha - .5) * ${4 / skinTag}));
  }

  // Movable silhouettes only occlude the direct sun, not covered arcades
  // or the building shadows already in the district atlas.
  float streetShade(vec3 world, vec3 normal, float alpha) {
    vec3 q = (toMoving * vec4(world, 1.)).xyz * .5 + .5;
    float border = max(abs(q.x - .5), abs(q.y - .5));
    if (metro || border >= .5 || q.z < .0 || q.z > 1.) return .0;
    vec3 n = mat3(toWorld) * normal;
    // Skin, fabric and vehicle paint store the direct light fraction
    // above 1. A depth derivative straddling a thin rim is not its normal.
    float skin = skinCoverage(alpha);
    float facing = alpha > 1. ? clamp(alpha - ${skinTag}. * skin - 1.01, .0, 1.) : smoothstep(.06, .64, dot(n, sunlight));
    if (facing <= .0) return .0;
    vec3 sun = (toShadow * vec4(world + .115 * (alpha > 1. ? sunlight : n), 1.)).xyz;
    q.z -= .00016 + .00046 * (1. - facing);
    vec2 texel = 1. / vec2(textureSize(movingDepth, 0));
    if (alpha > 1. && skin < .5) {
      // A filter tap can land on the same door or bonnet, one light
      // texel uphill. Account for that rise on grazing receivers.
      float slope = abs(dot(n, sunlight));
      q.z -= shadowStep * min(3.5, .23 + sqrt(max(.0, 1. - slope * slope)) / max(.1, slope));
    }
    float light;
    if (skin >= .5) {
      // On skin the visibility bake supplies the contact shadow within
      // a few centimetres. Ease in the live cast over depth too, or the
      // coarse back of a shirt cuts hard bands across the neck above it.
      light = .35 * movingVisibility(q - vec3(.0, .0, .00045), .36 * texel)
        + .42 * movingVisibility(q - vec3(.0, .0, .001), .82 * texel)
        + .23 * movingVisibility(q - vec3(.0, .0, .0017), 1.29 * texel);
    } else light = movingVisibility(q, .73 * texel);
    // Lit receivers already report the fraction left after the district
    // shadow. A second depth test here stamps the coarse atlas into it.
    float visible = alpha > 1. ? 1. : texture(sunDepth, sun);
    return (1. - light) * visible * facing * (1. - smoothstep(.39, .5, border));
  }

  float distanceAt(vec2 uv) {
    float d = textureLod(depth, uv, .0).x;
    return clip.x / max(.00001, clip.y - d);
  }
  vec3 samplePoint(vec2 uv) {
    return vec3((uv * 2.0 - 1.0 + vec2(.0, lensRise)) * scale, -1.0) * distanceAt(uv);
  }
  vec2 projectPoint(vec3 p) {
    return .5 - .5 * (p.xy / (p.z * scale) + vec2(.0, lensRise));
  }
  // Short diffusion profile in metres, not a blur of the whole picture.
  // Do not bleed across the eyes, hair or an intervening hand.
  vec3 scatterSkin(vec3 colour, float depthHere) {
    vec2 radius = .00194 / (scale * depthHere);
    vec3 sum = colour, total = vec3(1.);
    for (int i = 0; i < 8; i++) {
      float a = 2.39996 * float(i);
      float r = .32 + .13 * float(i);
      vec2 uv = vUv + radius * vec2(cos(a), sin(a)) * r;
      vec4 tap = textureLod(image, uv, .0);
      float weight = skinCoverage(tap.a) * (1. - smoothstep(.002, .009, abs(distanceAt(uv) - depthHere)));
      vec3 w = weight * exp(-r * r * vec3(1.63, 4.61, 7.6));
      sum += tap.rgb * w;
      total += w;
    }
    return mix(colour, sum / total, vec3(.73, .57, .43) * (1. - smoothstep(1.04, 2.46, depthHere)));
  }
  // Trace polished stone and moving carriage floors in the same depth
  // buffer. At a crossing, bisect the interval before testing thickness.
  vec3 floorReflection(vec3 colour, vec3 p, vec3 world, vec3 normal, float alpha) {
    bool aisle = alpha < .0;
    float level = metro ? -16.95 : .8;
    float distance = -p.z;
    float facing = dot(normal, vec3(.0, 1., .0) * mat3(toWorld));
    float platform = world.x - (metro ? 1800. : 3500.);
    if (distance > 20. || facing < .97) return colour;
    if (!aisle && (abs(world.y - level) > .009 || platform < 1.56 || platform > 16.4)) return colour;
    vec3 view = normalize(p);
    vec3 up = vec3(.0, 1., .0) * mat3(toWorld);
    if (aisle && facing < .999) up = normal;
    vec3 ray = reflect(view, up);
    float graze = pow(1. - max(.0, -dot(view, up)), 3.);
    float finish = aisle ? clamp(-alpha, .0, 1.) : .49 + .74 * textureLod(strata, world.xz * vec2(.22, .091), 1.).r;
    float reach = aisle ? .087 : .14;
    vec3 point = p;
    for (int i = 0; i < FLOOR_TAPS; i++) {
      vec3 last = point;
      point += reach * ray;
      if (point.z > -.1) break;
      vec2 uv = projectPoint(point);
      vec2 margin = min(uv, 1. - uv);
      float border = min(margin.x, margin.y);
      if (border <= .0) break;
      float gap = -point.z - distanceAt(uv);
      if (gap > .0) {
        for (int j = 0; j < 4; j++) {
          vec3 mid = .5 * (last + point);
          if (-mid.z > distanceAt(projectPoint(mid))) point = mid;
          else last = mid;
        }
        uv = projectPoint(point);
        gap = -point.z - distanceAt(uv);
        float confidence = (1. - smoothstep(.09, .24 + .31 * reach, gap)) * smoothstep(.0, .064, border);
        // A polished aisle reflects nearby legs and rails. The much
        // broader ceiling strips already have an analytic reflection.
        float travel = length(point - p);
        if (aisle) confidence *= 1. - smoothstep(1.23, 3.27, travel);
        vec2 width = vec2(.0017, .0041) * (1.82 - finish + .53 * travel);
        vec3 imageLight = 2. * textureLod(image, uv, .0).rgb;
        imageLight += textureLod(image, uv + width, .0).rgb + textureLod(image, uv - width, .0).rgb;
        width.x = -width.x;
        imageLight += textureLod(image, uv + width, .0).rgb + textureLod(image, uv - width, .0).rgb;
        float reflectance = (aisle ? .092 + .21 * graze : .085 + .31 * graze) * confidence * finish;
        return mix(colour, min(vec3(1.41), imageLight / 6.), reflectance * (1. - smoothstep(12., 20., distance)));
      }
      reach *= 1.42;
    }
    return colour;
  }
  vec3 wetStreet(vec3 colour, vec3 p, vec3 world, vec3 normal, float film, float pixel) {
    vec3 up = vec3(.0, 1., .0) * mat3(toWorld);
    if (dot(normal, up) < .8 || -p.z > 55.) return colour;
    vec3 n;
    if (dusk) {
      n = waterNormal(mat3(toWorld) * normal, world.xz, film, pixel) * mat3(toWorld);
    } else {
      vec3 noise = texture2D(strata, world.xz * .19).gba - .5;
      n = normalize(normal + noise * mix(.084, .016, film));
    }
    vec3 ray = reflect(normalize(p), n);
    float facing = clamp(dot(-normalize(p), n), .0, 1.);
    float fresnel = dusk ? .216 + .729 * pow(1. - facing, 2.31) : .18 + .69 * pow(1. - facing, 3.);
    float blend = film * fresnel * (1. - smoothstep(28., 55., -p.z));
    // A second view catches the sky, windows and wires above the screen.
    // Use it only on the local level; on slopes trace the actual road instead.
    float level = 1. - smoothstep(.019, .10, abs(world.y - waterline));
    if (hasMirror && level > .0) {
      vec3 travel = mat3(toWorld) * (ray - reflect(normalize(p), up));
      vec4 q = toMirror * vec4(world + travel * min(7., -.82 * p.z), 1.);
      vec2 uv = .5 + .5 * q.xy / max(.001, q.w);
      vec2 margin = min(uv, 1. - uv);
      level *= smoothstep(.0, .04, min(margin.x, margin.y));
      vec3 reflection = textureLod(streetMirror, uv, .0).rgb;
      vec2 spread = vec2(.91, 2.11) * (1.19 - film) / vec2(textureSize(streetMirror, 0));
      vec3 blur = textureLod(streetMirror, uv + spread, .0).rgb + textureLod(streetMirror, uv - spread, .0).rgb;
      reflection = mix(reflection, .5 * blur, .66 - .52 * film);
      colour = mix(colour, reflection * .91, blend * level);
      if (level >= .999) return colour;
      blend *= 1. - level;
    }
    #ifndef STREET_REFLECTIONS
    return colour;
    #else
    vec3 from = p + .056 * n;
    float stepSize = .112 + .024 * abs(p.z);
    for (int i = 0; i < 25; i++) {
      vec3 to = from + stepSize * ray;
      if (to.z > -.11) break;
      vec2 uv = projectPoint(to);
      vec2 margin = min(uv, 1. - uv);
      if (min(margin.x, margin.y) < .0) break;
      float behind = -to.z - distanceAt(uv);
      if (behind > .0) {
        // Resolve the first crossing. Reject disocclusions instead of
        // stretching a foreground car or a passer-by across the street.
        for (int j = 0; j < 4; j++) {
          vec3 mid = .5 * (from + to);
          if (-mid.z > distanceAt(projectPoint(mid))) to = mid;
          else from = mid;
        }
        uv = projectPoint(to);
        float gap = -to.z - distanceAt(uv);
        margin = min(uv, 1. - uv);
        float confidence = smoothstep(.0, .069, min(margin.x, margin.y))
          * (1. - smoothstep(.26, .63 + .11 * stepSize, gap));
        vec3 bounce = textureLod(image, uv, .0).rgb;
        return mix(colour, bounce * .84, confidence * blend);
      }
      from = to;
      stepSize *= 1.18;
    }
    return colour;
    #endif
  }
  float contact(vec3 p, vec3 n, inout vec3 light) {
    float radius = clamp(-p.z * .078, .062, .82);
    // Cover both the fold at a contact and the softer, wider penumbra.
    // Interleave directions spatially, never with the frame clock.
    float phase = 2.39996 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    vec2 dir = vec2(cos(phase), sin(phase));
    float sum = .0;
    vec3 bounce = vec3(.0);
    for (int i = 0; i < CONTACT_TAPS; i++) {
      float t = (float(i) + .5) / float(CONTACT_TAPS);
      vec2 uv = vUv + dir * (.047 + t * t) * radius / (-2.0 * scale * p.z);
      vec3 delta = samplePoint(clamp(uv, .0, 1.0)) - p;
      float d = max(.0001, length(delta));
      float visible = max(.0, (dot(delta, n) - .009 * radius) / d - .06);
      float weight = visible * (1.0 - smoothstep(.0, radius * 1.6, d));
      sum += weight;
      // Reuse the contact samples to return a little of the neighbouring
      // surface colour. A disoccluded sky or a specular pin cannot light a wall.
      if (i % 2 == 0 && weight > .001) {
        vec3 source = max(vec3(.0), textureLod(image, uv, .0).rgb);
        bounce += weight * min(source, vec3(1.64));
      }
      dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
    }
    float near = 1. - smoothstep(32.0, 72.0, -p.z);
    light += near * .54 * bounce * sqrt(max(vec3(.0), light)) / float(CONTACT_TAPS);
    return exp(-3.94 * sum / float(CONTACT_TAPS) * near);
  }
  vec3 airborne(vec3 world, vec3 eye, vec3 light) {
    vec3 delta = world - eye;
    float range = length(delta);
    vec3 ray = delta / range;
    float indoor = 1.0 - smoothstep(${(portico - 1.3).toFixed(2)}, ${(portico + 1.2).toFixed(2)}, eye.z);
    if (eye.x >= 60.0) indoor *= 1.0 - smoothstep(${wing.gate - 2}.0, ${wing.gate}.0, eye.x);
    #ifdef LIGHT_SHAFTS
    if (indoor > .0) {
      // Integrate only the lit parts of the eye ray through the actual apertures.
      float reach = min(65.0, range);
      if (ray.z > .001) reach = min(reach, max(.0, (${portico}.0 - eye.z) / ray.z));
      if (eye.x > 60.0) {
        reach = min(reach, 19.0);
        if (eye.x >= ${wing.south}.0 && eye.x <= ${wing.libraryEnd}.0 && abs(ray.z) > .001)
          reach = min(reach, max(.0, (${wing.axis}.0 + sign(ray.z) * 3.2 - eye.z) / ray.z));
        if (eye.x < 81.0 && eye.z < ${chapel.door}.0 && abs(ray.x) > .001)
          reach = min(reach, max(.0, (${chapel.axis}.0 + sign(ray.x) * 6.44 - eye.x) / ray.x));
      }
      vec3 stepPos = (toShadow * vec4(ray, .0)).xyz * reach / 36.0;
      float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec3 samplePos = (toShadow * vec4(eye, 1.0)).xyz + stepPos * jitter;
      float lit = .0;
      for (int i = 0; i < 36; i++) {
        lit += texture(sunDepth, samplePos);
        samplePos += stepPos;
      }
      float glow = .000235 * reach * lit * indoor;
      light += vec3(1.0, .806, .489) * glow * (.54 + .86 * pow(max(.0, dot(ray, sunlight)), 3.0));
    }
    #endif
    if (metro) {
      return mix(light, vec3(.042, .047, .053), 1. - exp(-max(.0, range - 9.) * .005));
    }
    float scatter = pow(max(.0, dot(ray, sunlight)), 5.);
    float horizon = 1. - smoothstep(.0, .6, abs(ray.y));
    float air = 1.0 - exp(-max(range - 6.0, .0) * mix(.00041 + .00043 * horizon + .00061 * scatter, .00065, indoor));
    vec3 daylight = mix(vec3(.391, .503, .718), vec3(.97, .824, .635), .19 * horizon + .81 * scatter);
    vec3 haze = mix(daylight, vec3(.144, .132, .172), indoor);
    return mix(light, haze, air);
  }

  void main() {
    vec3 p = samplePoint(vUv);
    vec3 dx = dFdx(p), dy = dFdy(p);
    vec3 normal = cross(dx, dy);
    normal *= inversesqrt(max(dot(normal, normal), 1e-18));
    vec4 surface = texture2D(image, vUv);
    vec3 color = surface.rgb;
    float occlusion = 1.;
    if (texture2D(depth, vUv).x < 1.0) {
      float skin = skinCoverage(surface.a);
      if (skin > .0 && -p.z < 2.46) color = mix(color, scatterSkin(color, -p.z), skin);
      vec3 world = (toWorld * vec4(p, 1.0)).xyz;
      // A derivative across a silhouette is not a usable surface normal.
      float seam = smoothstep(.009, .043, (abs(dx.z) + abs(dy.z)) / -p.z);
      vec3 incident = color;
      if (-p.z < 72. && seam < 1.) {
        occlusion = mix(contact(p, normal, incident), 1., seam);
        color = mix(incident, color, seam);
      }
      // The face already carries a short-range visibility bake. A second
      // full-strength depth kernel imprints its sampling grid on the cheeks.
      occlusion = mix(.48 * skin, 1., occlusion);
      color *= 1. - streetShade(world, normal, surface.a) * (surface.a > 1. ? 1. : 1. - seam) * vec3(.74, .70, .61);
      if (world.x > 1400. || surface.a < .0) color = floorReflection(color, p, world, normal, surface.a);
      if (!outbreak && !dusk) color = airborne(world, toWorld[3].xyz, color);
      else if (surface.a >= .0 && surface.a < .94 && seam < .3)
        color = wetStreet(color, p, world, normal, 1. - surface.a, length(dx) + length(dy));
    }
    gl_FragColor = vec4(color, occlusion);
  }
`;

// CPU rasterizers can advertise float colour and MSAA but stall for seconds
// per frame on the depth, shadow and lens passes. Keep Low on the direct path.
export function softwareRasterizer(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return /swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver/i.test(name);
}

export function presentation(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.PerspectiveCamera,
  sun: THREE.DirectionalLight, full: boolean, weather: Weather, world: THREE.Group, floatingPoint: boolean) {
  if (!floatingPoint) {
    const resolve = lowLens(renderer, scene, eye, weather);
    if (!renderer.getContext().getContextAttributes()?.antialias) return resolve;
    return () => weather.lensRain.value ? resolve() : renderer.render(scene, eye);
  }
  const gl = renderer.getContext();
  const handheld = !full && matchMedia('(pointer: coarse)').matches;
  let samples = 0;
  if (gl instanceof WebGL2RenderingContext) {
    const colour: Int32Array = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
    const depth: Int32Array = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES);
    const budget = handheld ? 2 : 4;
    samples = colour.find(n => n <= budget && depth.includes(n)) ?? 0;
  }
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const surface = new THREE.WebGLRenderTarget(1, 1, { depthTexture: depth, type: THREE.HalfFloatType, samples });
  const shaded = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType,
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const px = new THREE.Vector2(), scale = new THREE.Vector2(), size = new THREE.Vector2();
  const clip = new THREE.Vector2(), metro = { value: false }, lensRise = { value: 0 };
  const sunDepth = { value: null as THREE.DepthTexture | null };
  const streetMirror = { value: null as THREE.Texture | null }, waterline = { value: 0 }, hasMirror = { value: false };
  const toMirror = new THREE.Matrix4();
  let puddles: Reflector | undefined;
  function reflectStreet(height: number) {
    // Share one mirrored camera across all the damp patches, not a
    // Reflector per road mesh. The resolve pass alone reads this target.
    if (!puddles) {
      puddles = new Reflector(undefined, { multisample: 0 });
      puddles.rotation.x = -Math.PI / 2;
      puddles.camera.userData.rearView = true;
      streetMirror.value = puddles.getRenderTarget().texture;
    }
    const scale = Math.min(full ? .6 : handheld ? .34 : .46,
      (full ? 864 : handheld ? 288 : 576) / Math.max(size.x, size.y));
    puddles.getRenderTarget().setSize(Math.max(1, Math.round(size.x * scale)), Math.max(1, Math.round(size.y * scale)));
    puddles.position.y = height + .018;
    puddles.updateMatrixWorld();
    if (!(puddles.material instanceof THREE.ShaderMaterial)) throw new Error('Missing street reflection material.');
    puddles.onBeforeRender(renderer, scene, eye, puddles.geometry, puddles.material, world);
    toMirror.multiplyMatrices(puddles.camera.projectionMatrix, puddles.camera.matrixWorldInverse);
    waterline.value = height;
  }
  // Reuse the animated vertices and instance poses, never redraw the city
  // into the shadow map for a passing car. Aim part of the patch ahead,
  // keeping the near field covered on turns and the touch budget unchanged.
  const span = full ? 23 : handheld ? 10 : 16;
  const moving = new THREE.OrthographicCamera(-span, span, span, -span, .1, 96);
  moving.layers.set(streetShadowLayer);
  let axis: THREE.Vector3 | undefined;
  const inverseLight = new THREE.Quaternion(), forward = new THREE.Vector3();
  const resolution = full ? 1536 : handheld ? 512 : 768, texel = (moving.right - moving.left) / resolution;
  const movingDepth = new THREE.DepthTexture(resolution, resolution, THREE.UnsignedIntType);
  movingDepth.compareFunction = THREE.LessEqualCompare;
  movingDepth.magFilter = movingDepth.minFilter = THREE.LinearFilter;
  const dynamic = new THREE.WebGLRenderTarget(resolution, resolution, { format: THREE.RedFormat, depthTexture: movingDepth });
  const toMoving = new THREE.Matrix4();
  const pass = new THREE.ShaderMaterial({
    name: 'Travertine / contact shading and shafts',
    depthTest: false, depthWrite: false,
    defines: { CONTACT_TAPS: full ? 16 : 8, FLOOR_TAPS: full ? 12 : 8, LIGHT_SHAFTS: full, STREET_REFLECTIONS: full },
    uniforms: {
      image: { value: surface.texture }, depth: { value: depth }, sunDepth,
      movingDepth: { value: movingDepth }, toMoving: { value: toMoving },
      shadowStep: { value: 1.82 * texel / (moving.far - moving.near) },
      toWorld: { value: eye.matrixWorld }, toShadow: { value: sun.shadow.matrix },
      sunlight: weather.lightDirection, metro, outbreak: weather.outbreak, dusk: weather.dusk,
      weatherTime: weather.weatherTime, strata: weather.strata, scale: { value: scale }, lensRise,
      streetMirror, waterline, hasMirror, toMirror: { value: toMirror }, clip: { value: clip },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, .0, 1.0);
      }
    `,
    fragmentShader: finish,
  });
  const photo = lens(shaded.texture, depth, scale, clip, px, weather, full, samples);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass);
  return (closeFocus = true, streetHeight?: number) => {
    renderer.getDrawingBufferSize(size);
    surface.setSize(size.x, size.y);
    shaded.setSize(size.x, size.y);
    clip.set(eye.far * eye.near, eye.far).divideScalar(eye.far - eye.near);
    px.set(1 / size.x, 1 / size.y);
    scale.set(1 / eye.projectionMatrix.elements[0], 1 / eye.projectionMatrix.elements[5]);
    lensRise.value = eye.projectionMatrix.elements[9];
    renderer.setRenderTarget(surface);
    renderer.render(scene, eye);
    hasMirror.value = false;
    if (streetHeight !== undefined && eye.position.y > streetHeight + .12 && eye.position.y < streetHeight + 13) {
      reflectStreet(streetHeight);
      hasMirror.value = true;
    }
    metro.value = underground(eye.position.x);
    if (!metro.value) {
      if (axis !== weather.lightDirection.value) {
        axis = weather.lightDirection.value;
        moving.position.copy(axis);
        moving.lookAt(0, 0, 0);
        inverseLight.copy(moving.quaternion).invert();
      }
      moving.position.copy(eye.position).addScaledVector(eye.getWorldDirection(forward), .41 * span).applyQuaternion(inverseLight)
        .multiplyScalar(1 / texel).round().multiplyScalar(texel).applyQuaternion(moving.quaternion)
        .addScaledVector(axis, 48);
      renderer.setRenderTarget(dynamic);
      renderer.render(scene, moving);
      toMoving.multiplyMatrices(moving.projectionMatrix, moving.matrixWorldInverse);
    }
    sunDepth.value = sun.shadow.map?.depthTexture ?? null;
    renderer.setRenderTarget(shaded);
    quad.material = pass;
    renderer.render(quad, camera);
    renderer.setRenderTarget(null);
    photo.closeFocus.value = closeFocus;
    quad.material = photo.material;
    renderer.render(quad, camera);
  };
}
