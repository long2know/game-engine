import {
  AmbientLight, Color, HemisphereLight, MathUtils, PlaneGeometry, ShaderMaterial,
  Vector2, Vector3, Vector4, type Texture,
} from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { heritageRoomAt } from './games/lock-nine/heritage-layout';
import { createBasinInlet, inletSurfaceGLSL } from './hydraulics-inlet';
import type { Diagnostics, RenderContext } from './scene';
import { basinLevelAtFill, createCaustics, surfaceGLSL } from './optics-caustics';
import type { loadLightmaps } from './optics-lightmap';

const vertexShader = /* glsl */`
  uniform float phase, waveStrength;
  varying vec2 vWorldXZ;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  ${surfaceGLSL}
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldXZ = world.xz;
    world.y += waveStrength * waterField(vWorldXZ, phase).x;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`;

const fragmentShader = /* glsl */`
  uniform sampler2D tDiffuse, caustics, indirect, tileDetail, surfaceSun;
  uniform mat4 textureMatrix;
  uniform vec4 indirectRect, sunMaskRect;
  uniform vec2 basinMin, basinSpan, basinCenter;
  uniform float fullLevel, liveWater;
  uniform float waterLevel, floorLevel, eta, phase, waveStrength, bounceOn, bendOn, reflectOn, sunOn, sunEnergy;
  uniform vec3 sunlight, ambient, skyTint, tile, iron, toSun, sunColor;
  varying vec2 vWorldXZ;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${surfaceGLSL}

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7))) + vec4(0.0, 127.1, 311.7, 438.8)) * 43758.5453);
    return mix(mix(h.x,h.y,u.x), mix(h.z,h.w,u.x), u.y);
  }

  ${inletSurfaceGLSL}

  float segment(vec2 p, vec2 a, vec2 b, float edge) {
    vec2 r = b - a, q = p - a;
    float d = length(q - r * clamp(dot(q, r) / dot(r, r), 0.0, 1.0));
    return 1.0 - smoothstep(.019 - edge, .019 + edge, d);
  }

  float digit(vec2 p, float n, float edge) {
    float bits = n < 1.0 ? 63.0 : n < 2.0 ? 6.0 : n < 3.0 ? 91.0 : n < 4.0 ? 79.0 :
      n < 5.0 ? 102.0 : n < 6.0 ? 109.0 : n < 7.0 ? 125.0 : n < 8.0 ? 7.0 : n < 9.0 ? 127.0 : 111.0;
    vec2 tl = vec2(-.063, .125), tr = vec2(.063, .125), l = vec2(-.063, 0), r = vec2(.063, 0);
    vec2 bl = vec2(-.063, -.125), br = vec2(.063, -.125);
    float d = mod(bits, 2.0) * segment(p, tl, tr, edge);
    d = max(d, mod(floor(bits / 2.0), 2.0) * segment(p, tr, r, edge));
    d = max(d, mod(floor(bits / 4.0), 2.0) * segment(p, r, br, edge));
    d = max(d, mod(floor(bits / 8.0), 2.0) * segment(p, bl, br, edge));
    d = max(d, mod(floor(bits / 16.0), 2.0) * segment(p, bl, l, edge));
    d = max(d, mod(floor(bits / 32.0), 2.0) * segment(p, l, tl, edge));
    return max(d, mod(floor(bits / 64.0), 2.0) * segment(p, l, r, edge));
  }

  vec3 floorAlbedo(vec2 meters) {
    vec2 grid = meters * 4.0;
    vec2 cell = floor(grid), local = fract(grid), edge = min(local, 1.0 - local);
    float checker = mod(cell.x + cell.y, 2.0);
    float polished = mix(.76, 1.22, checker);
    float grain = noise(meters * 10.1);
    float pitting = noise(meters * 53.0);
    vec2 shift = fract(vec2(dot(cell, vec2(.271, .692)), dot(cell, vec2(.519, .238))));
    vec3 glaze = texture2D(tileDetail, grid + shift).rgb / vec3(.389, .382, .278);
    vec3 surface = tile * polished * (.90 + .13 * grain + .06 * pitting) * mix(vec3(1.0), glaze, .42);
    float seam = smoothstep(.018, .046, min(edge.x, edge.y));
    surface = mix(vec3(.101, .115, .101) * (.8 + .2 * pitting), surface, seam);

    // Numbered 25 cm tiles, read from the western walk.
    float serial = mod(1.0 + cell.x + ceil(basinSpan.x * 4.0) * cell.y, 100.0);
    vec2 stencil = local.yx - .5;
    float antialias = clamp(length(fwidth(grid)) * .5, .006, .045);
    float ink = max(digit(stencil + vec2(.095, 0), floor(serial / 10.0), antialias),
      digit(stencil - vec2(.095, 0), mod(serial, 10.0), antialias));
    vec3 stencilColor = mix(vec3(.71, .70, .54), vec3(.033, .048, .045), checker);
    return mix(surface, stencilColor, ink * (.92 + .08 * grain));
  }

  float timeToSide(float p, float ray, float lo, float hi) {
    if (ray > .00001) return (hi - p) / ray;
    if (ray < -.00001) return (lo - p) / ray;
    return 10000.0;
  }

  float reflectance(float cosIn) {
    float cosOut = sqrt(1.0 - eta * eta * (1.0 - cosIn * cosIn));
    float s = (eta * cosIn - cosOut) / (eta * cosIn + cosOut);
    float p = (cosIn - eta * cosOut) / (cosIn + eta * cosOut);
    return .5 * (s * s + p * p);
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 field = waveStrength * waterField(vWorldXZ, phase);
    vec3 water = vec3(vWorldXZ.x, waterLevel + field.x, vWorldXZ.y);
    vec3 normal = normalize(vec3(-field.y, 1.0, -field.z));
    vec3 incoming = normalize(water - cameraPosition);
    vec3 ray = bendOn > .5 ? refract(incoming, normal, eta) : incoming;
    float tFloor = (water.y - floorLevel) / max(.0001, -ray.y);
    vec2 basinMax = basinMin + basinSpan;
    float tSide = min(timeToSide(water.x, ray.x, basinMin.x, basinMax.x),
      timeToSide(water.z, ray.z, basinMin.y, basinMax.y));
    float tHit = min(tFloor, tSide);
    vec2 meters = clamp(water.xz + tHit * ray.xz - basinMin, vec2(0), basinSpan - .00001);
    vec2 uvFloor = meters / basinSpan;
    vec4 floorLight = texture2D(indirect, indirectRect.xy + indirectRect.zw * uvFloor);
    vec3 irradiance = ambient + bounceOn * floorLight.rgb + skyTint * floorLight.a;
    vec3 albedo;

    if (tFloor <= tSide) {
      albedo = floorAlbedo(meters);
      if (sunOn > .5) irradiance += sunlight * texture2D(caustics, uvFloor).r;
    } else {
      float depth = clamp(-tHit * ray.y / (waterLevel - floorLevel), 0.0, 1.0);
      float sediment = smoothstep(.34, 1.0, depth + .09 * noise(meters * 16.0));
      albedo = tile * mix(vec3(.67, .78, .74), vec3(.34, .43, .32), sediment)
        * (.86 + .22 * noise(meters * 19.0));
      irradiance *= .49;
    }

    float tGrate = (water.y - floorLevel - .012) / max(.0001, -ray.y);
    vec2 grate = water.xz + tGrate * ray.xz - basinMin;
    if (tGrate < tHit && grate.x > basinSpan.x - .32 && grate.x < basinSpan.x - .055 &&
        grate.y > .09 && grate.y < basinSpan.y - .09) {
      float rail = min(grate.x - basinSpan.x + .32, basinSpan.x - .055 - grate.x);
      float slat = abs(fract(grate.y / .062) - .5) * .062;
      if (rail < .025 || slat < .0105) {
        albedo = iron * (.68 + .48 * noise(grate * 96.0));
        tHit = tGrate;
      }
    }

    vec3 transmittance = exp(-vec3(.69, .29, .15) * tHit);
    vec3 scattered = vec3(.032, .155, .172) * ambient;
    vec3 transmitted = irradiance * albedo * RECIPROCAL_PI * transmittance + scattered * (1.0 - transmittance);
    if (reflectOn > .5) {
      vec3 viewNormal = normalize(mix(vec3(0, 1, 0), normal, .68));
      vec3 mirrorRay = reflect(incoming, viewNormal);
      vec3 p = water + 3.0 * mirrorRay;
      vec4 projected = textureMatrix * vec4(p.x - basinCenter.x, basinCenter.y - p.z, p.y - waterLevel, 1.0);
      vec2 uv = projected.xy / projected.w;
      float border = min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y));
      float fresnel = reflectance(clamp(dot(normal, -incoming), 0.0, 1.0));
      vec3 reflected = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb;
      if (waveStrength > 0.0) {
        float grazing = 1.0 - clamp(dot(viewNormal, -incoming), 0.0, 1.0);
        vec2 spread = min(fwidth(uv) * .36, vec2(.004))
          + mix(.003, .009, grazing) * waveStrength * vec2(.62, 1.0);
        reflected = .25 * reflected
          + .125 * (texture2D(tDiffuse, uv + spread * vec2(1.0, .32)).rgb
          + texture2D(tDiffuse, uv - spread * vec2(1.0, .32)).rgb
          + texture2D(tDiffuse, uv + spread * vec2(-.37, 1.0)).rgb
          + texture2D(tDiffuse, uv - spread * vec2(-.37, 1.0)).rgb
          + texture2D(tDiffuse, uv + spread * vec2(.66, -.66)).rgb
          + texture2D(tDiffuse, uv - spread * vec2(.66, -.66)).rgb);
      }
      transmitted = mix(transmitted, reflected, fresnel * smoothstep(0.0, .018, border));
    }
    if (sunOn > .5) {
      vec3 halfVector = normalize(toSun - incoming);
      float NoH = max(0.0, dot(normal, halfVector));
      float NoV = clamp(dot(normal, -incoming), .04, 1.0);
      float NoL = max(0.0, dot(normal, toSun));
      float alpha2 = .0042 + .0035 * waveStrength;
      float d = NoH * NoH * (alpha2 - 1.0) + 1.0;
      float ggx = RECIPROCAL_PI * alpha2 / (d * d);
      vec2 sunUV = (water.xz - basinMin) / basinSpan;
      if (liveWater > .5) {
        vec2 onFull = water.xz - (water.y - fullLevel) * toSun.xz / toSun.y;
        sunUV = (onFull - sunMaskRect.xy) * sunMaskRect.zw;
      }
      float visibleSun = texture2D(surfaceSun, sunUV).r;
      float glint = sunEnergy * visibleSun * min(1.0, ggx * reflectance(NoV) * NoL / (4.0 * NoV));
      if (liveWater > .5) glint /= 1.0 + glint / .55;
      transmitted += sunColor * glint;
    }
    transmitted = inletSurface(transmitted, water.xz, phase);
    gl_FragColor = vec4(transmitted, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function ambientIrradiance(ctx: RenderContext) {
  const ambient = new Color(0, 0, 0), sample = new Color(), up = new Vector3();
  ctx.world.traverseVisible(object => {
    if (object instanceof AmbientLight) ambient.add(sample.copy(object.color).multiplyScalar(object.intensity));
    if (object instanceof HemisphereLight) {
      object.getWorldPosition(up).normalize();
      ambient.add(sample.copy(object.groundColor).lerp(object.color, up.y * .5 + .5).multiplyScalar(object.intensity));
    }
  });
  return ambient;
}

export function createWater(ctx: RenderContext, lightmaps: Awaited<ReturnType<typeof loadLightmaps>>, tileDetail: Texture) {
  const { basin, materials, sun: source } = ctx.scene;
  const caustics = createCaustics(ctx.scene);
  const inlet = createBasinInlet(ctx);
  const span = new Vector2(basin.max[0] - basin.min[0], basin.max[1] - basin.min[1]);
  const center = new Vector2(...basin.min).addScaledVector(span, .5);
  const sunCosine = Math.sqrt(1 - (1 - caustics.sun.y ** 2) / basin.ior ** 2);
  const surfaceIrradiance = new Color(...source.color)
    .multiplyScalar(source.intensity * caustics.sun.y * caustics.sunTransmission);
  const sunlight = new Color();
  function absorbSunlight(level: number) {
    const travel = (level - basin.floor) / sunCosine;
    sunlight.setRGB(surfaceIrradiance.r * Math.exp(-.69 * travel),
      surfaceIrradiance.g * Math.exp(-.29 * travel), surfaceIrradiance.b * Math.exp(-.15 * travel));
  }
  absorbSunlight(basin.level);

  const value = <T>(v: T) => ({ value: v });
  const geometry = new PlaneGeometry(span.x, span.y, Math.ceil(span.x * 24), Math.ceil(span.y * 24));
  const high = ctx.renderer.getPixelRatio() >= 1;
  const water = new Reflector(geometry, {
    textureWidth: high ? 960 : 448,
    textureHeight: high ? 540 : 252,
    multisample: 0,
    clipBias: .0001,
    shader: {
      name: 'LockNineWater',
      uniforms: {
        tDiffuse: value(null), color: value(null), textureMatrix: value(null),
        caustics: value(null), indirect: value(null), indirectRect: value(new Vector4()), tileDetail: value(tileDetail),
        surfaceSun: value(caustics.surfaceSun), sunMaskRect: value(caustics.sunMaskRect),
        basinMin: value(new Vector2(...basin.min)), basinSpan: value(span), basinCenter: value(center),
        waterLevel: value(basin.level), floorLevel: value(basin.floor), eta: value(1 / basin.ior),
        fullLevel: value(basin.level), liveWater: value(0), inletFlow: value(0), inletImpact: value(null),
        phase: value(0), waveStrength: value(0), bounceOn: value(1),
        bendOn: value(1), reflectOn: value(1), sunOn: value(1),
        sunlight: value(null), ambient: value(ambientIrradiance(ctx)), skyTint: value(lightmaps.skyTint),
        toSun: value(caustics.sun), sunColor: value(new Color(...source.color)), sunEnergy: value(source.intensity),
        tile: value(new Color(...materials.tile.albedo)), iron: value(new Color(...materials.iron.albedo)),
      },
      vertexShader, fragmentShader,
    },
  });
  const uniforms = (water.material as ShaderMaterial).uniforms;
  // Bind the live values after Reflector clones its initial uniforms.
  uniforms.sunlight.value = sunlight;
  uniforms.inletImpact.value = inlet.impact;
  uniforms.indirectRect.value.copy(lightmaps.floorRect);
  uniforms.indirect.value = lightmaps.textures.blue;
  uniforms.caustics.value = caustics.update(0, 0);
  water.name = `${ctx.scene.zone}/${basin.id}-water`;
  water.rotation.x = -Math.PI / 2;
  water.position.set(center.x, basin.level, center.y);
  const renderMirror = water.onBeforeRender;
  let reflections = true;
  water.onBeforeRender = function (...args) {
    const [renderer, , camera] = args;
    // The water is still visible through the intake passage on the walk back from the gallery.
    const room = heritageRoomAt(camera.position.x, camera.position.z);
    const visible = reflections && !renderer.getRenderTarget() &&
      (room === 'works' || room === 'gallery' || room === 'link');
    uniforms.reflectOn.value = Number(visible);
    if (visible) renderMirror.apply(this, args);
  };
  ctx.world.add(water);

  let relayStart: number | null = null;
  let inletFlow = 0;
  return {
    get level() { return water.position.y; },
    get inletFlow() { return inletFlow; },
    update(seconds: number, pumpOn: boolean, d: Diagnostics, fill: number) {
      const live = d.phase === null && !d.flat;
      const level = live ? basinLevelAtFill(basin, fill) : basin.level;
      if (level !== water.position.y) {
        water.position.y = uniforms.waterLevel.value = level;
        absorbSunlight(level);
      }
      inletFlow = live && pumpOn ? 1 - .63 * MathUtils.smoothstep(fill, .86, 1) : 0;
      inlet.update(level, seconds, live, inletFlow);
      uniforms.liveWater.value = Number(live);
      uniforms.inletFlow.value = inletFlow;
      uniforms.surfaceSun.value = live ? caustics.sunMask : caustics.surfaceSun;

      const phase = d.phase ?? seconds;
      relayStart = pumpOn ? relayStart ?? seconds : null;
      const elapsed = relayStart === null ? 0 : MathUtils.clamp((seconds - relayStart) / .64, 0, 1);
      const strength = d.flat ? 0 : d.phase !== null ? 1 : .1 + .9 * elapsed * elapsed * (3 - 2 * elapsed);
      uniforms.phase.value = phase;
      uniforms.waveStrength.value = strength;
      uniforms.indirect.value = lightmaps.textures[d.bake];
      uniforms.bounceOn.value = Number(d.gi);
      uniforms.bendOn.value = Number(d.bend);
      reflections = d.reflect;
      uniforms.sunOn.value = Number(d.waterSun);
      if (d.waterSun) uniforms.caustics.value = caustics.update(phase, d.focus ? strength : 0, level);
    },
  };
}
