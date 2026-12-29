import * as THREE from 'three';
import type { SurfaceDetail } from '../../dressing-materials';
import { makeWeather } from '../../dressing-response';
import { directionalProbeGLSL } from '../../lighting-probes';
import type { RenderContext } from '../../scene';
import { paneGLSL } from './heritage-glass';
import {
  bathWindows, baths, gallery, galleryWindows, gardenDoors, leafProfile, pool, southWindows, type HeritageRoom,
} from './heritage-layout';
import type { heritageDaylight } from './heritage-lighting';
import { createWetSoles, wetSolesGLSL } from './heritage-wetness';

const finishes = {
  limestone: [0, '#c5b193', .77, .00],
  plaster: [1, '#e0cfac', .82, .00],
  terrazzo: [2, '#c7b8a1', .58, .00],
  teal: [3, '#4b827a', .49, .04],
  ivory: [3, '#d6d3bc', .52, .03],
  bronze: [4, '#a48149', .44, .54],
  pedestal: [5, '#a6957f', .62, .00],
  enamel: [4, '#354b46', .53, .28],
  salt: [3, '#9db7a5', .46, .06],
  ink: [1, '#526b70', .74, .00],
  porcelain: [3, '#f4e3bf', .44, .02],
  vinyl: [6, '#ffffff', .36, .00],
} as const;

export type HeritageFinish = keyof typeof finishes;

const shading = /* glsl */`
  varying vec3 hPosition;
  uniform vec3 hSun, hGleam, hLamps[4], hSkyTint, hGrainGain;
  uniform vec4 hWindows[4], hPoolBounds, hPlan;
  uniform vec2 hDoorTravel;
  uniform float hEast, hSouth;
  uniform sampler2D hWeather, hDetail, hPane, hContact;
  uniform highp sampler2DShadow hShadow;
  uniform mat4 hShadowMatrix;
  uniform vec2 hShadowTexel;
  uniform float hRise, hFinish, hBounce, hWash, hTime;
  ${directionalProbeGLSL}
  ${paneGLSL}
  ${wetSolesGLSL}

  float hHash(vec2 q) {
    vec3 n = fract(vec3(q.xyx) * vec3(.1031, .1199, .1379));
    n += dot(n, n.yzx + 33.33);
    return fract((n.x + n.y) * n.z);
  }

  float hJoint(vec2 p, vec2 spacing, float width) {
    vec2 cell = (fract(p / spacing + .5) - .5) * spacing;
    vec2 pixel = max(vec2(.001), fwidth(p));
    vec2 coverage = 1.0 - smoothstep(vec2(width) - .38 * pixel, vec2(width) + .66 * pixel, abs(cell));
    vec2 detail = 1.0 - smoothstep(.32, .78, pixel / spacing);
    return max(coverage.x * detail.x, coverage.y * detail.y);
  }

  float hAggregate(vec2 p) {
    vec2 footprint = fwidth(p);
    float blur = max(.022, max(footprint.x, footprint.y));
    vec2 cell = floor(p);
    float shade = hHash(cell);
    float cut = hHash(cell + vec2(38.7, 41.1));
    vec2 q = fract(p) - .5 + .27 * (vec2(shade, cut) - .5);
    vec2 basis = normalize(vec2(cut - .49, .18 + .23 * shade));
    q = abs(vec2(dot(q, basis), dot(q, vec2(basis.y, -basis.x))));
    float shape = max(q.x * .81 + q.y * .34, q.y + q.x * (.12 + .73 * cut));
    float chip = 1.0 - smoothstep(-.46 * blur, .46 * blur, shape - (.085 + .18 * cut));
    return chip * (shade - .5) * (1.0 - smoothstep(.28, 1.08, blur));
  }

  vec3 hWindow(vec2 at, float blur, bool south) {
    vec4 bay = hWindows[0];
    for (int i = 0; i < 4; i++) {
      vec4 win = hWindows[i];
      if (abs(at.x - win.x) < abs(at.x - bay.x)) bay = win;
    }
    if (south) {
      float spacing = ${southWindows[2].center.toFixed(3)};
      float centre = clamp(floor(at.x / spacing + .5), -1.0, 1.0) * spacing;
      bay = vec4(centre, ${(southWindows[0].width / 2).toFixed(3)},
        centre == .0 ? .0 : ${southWindows[0].bottom.toFixed(3)}, ${southWindows[0].top.toFixed(3)});
    }
    float u = abs(at.x - bay.x), r = u / max(.001, bay.y);
    float crown = bay.w - hRise * (1.0 - sqrt(max(0.0, 1.0 - r * r)));
    float shape = min(min(bay.y - u, crown - at.y), at.y - bay.z);
    float edge = smoothstep(-blur, blur, shape);
    if (edge <= 0.0) return vec3(0.0);
    if (bay.z == 0.0) {
      float head = south ? ${gardenDoors[1].height.toFixed(3)} : ${gardenDoors[0].height.toFixed(3)};
      if (at.y < head) {
        float halfWidth = south ? ${(gardenDoors[1].width / 2).toFixed(3)} : ${(gardenDoors[0].width / 2).toFixed(3)};
        float leaf = u - (halfWidth + ${leafProfile.recess}) * (south ? hDoorTravel.y : hDoorTravel.x);
        float gap = 1.0 - smoothstep(-blur, blur, leaf);
        float sash = min(leaf - ${leafProfile.meeting}, halfWidth - ${leafProfile.outer} - leaf);
        float pane = min(at.y - ${leafProfile.bottom}, head - ${leafProfile.top} - at.y);
        float glass = smoothstep(-blur, blur, min(sash, pane));
        float portal = smoothstep(-blur, blur, halfWidth - u);
        return edge * portal * mix(vec3(.61, .78, .77) * glass, vec3(1.0), gap);
      }
      if (at.y < head + ${leafProfile.header}) return vec3(.0);
    }
    vec2 uv = paneUV(at, bay, hRise);
    if (south) uv.x = 1.0 - uv.x;
    vec3 tint = textureLod(hPane, clamp(uv, .0, 1.0), log2(max(1.0, blur * 123.0))).rgb;
    return edge * tint;
  }

  vec3 hAperture(vec3 p) {
    float t = max(.0, (hEast + .055 - p.x) / hSun.x);
    return hWindow(p.zy + t * hSun.zy, .006 + .004 * t, false);
  }

  vec3 hDirect(vec3 n) {
    if (hRise <= 0.0 || dot(n, hSun) <= .0) return vec3(0.0);
    vec3 point = (hShadowMatrix * vec4(hPosition + .021 * n, 1.0)).xyz * .5 + .5;
    point.z -= .00036;
    vec2 d = .84 * hShadowTexel;
    float lit = .25 * (texture(hShadow, point + vec3( d.x,  d.y, .0))
                     + texture(hShadow, point + vec3( d.x, -d.y, .0))
                     + texture(hShadow, point + vec3(-d.x,  d.y, .0))
                     + texture(hShadow, point + vec3(-d.x, -d.y, .0)));
    return hAperture(hPosition) * lit;
  }

  vec3 hWindowReflection(vec3 ray, float rough) {
    if (hRise <= 0.0 || rough > .76) return vec3(0.0);
    float east = ray.x > .001 ? (hEast + .055 - hPosition.x) / ray.x : 1000.0;
    float south = hSouth > 0.0 && ray.z > .001 ? (hSouth + .055 - hPosition.z) / ray.z : 1000.0;
    float distance = min(east, south);
    if (distance <= .0 || distance > 28.0) return vec3(0.0);
    vec3 hit = hPosition + ray * distance;
    float spread = max(.025, distance * .46 * rough * rough);
    vec3 glass = hWindow(east < south ? hit.zy : hit.xy, spread, south < east);
    return glass * vec3(1.42, 1.87, 2.29) / (1.0 + spread * spread);
  }

  vec3 hPoolReturn(vec3 n) {
    if (hSouth <= 0.0 || hPosition.y < .65) return vec3(0.0);
    vec3 reflectedSun = vec3(-hSun.x, hSun.y, -hSun.z);
    float travel = (hPosition.y + .14) / reflectedSun.y;
    vec3 source = hPosition - reflectedSun * travel;
    vec2 gap = min(source.xz - hPoolBounds.xy, hPoolBounds.zw - source.xz);
    float inside = smoothstep(.04, .62, min(gap.x, gap.y));
    if (inside <= 0.0) return vec3(0.0);
    float a = sin(dot(source.xz, vec2(7.92, 3.9)) - hTime * 1.25);
    float b = sin(dot(source.xz, vec2(2.84, -8.13)) + hTime * 1.03);
    float ridge = a + .38 * b;
    float focus = exp(-12.0 * ridge * ridge);
    return vec3(.31, .83, .85) * hAperture(source) * inside * max(0.0, dot(n, -reflectedSun))
      * (.055 + .38 * focus) / (1.0 + .10 * travel);
  }
`;

const surface = /* glsl */`
  vec3 hNormal = inverseTransformDirection(normal, viewMatrix);
  vec3 hAxis = abs(hNormal);
  vec2 hPlane = hAxis.y > max(hAxis.x, hAxis.z) ? hPosition.xz
    : hAxis.x > hAxis.z ? hPosition.zy : hPosition.xy;
  vec3 hBlend = pow(hAxis, vec3(5.0));
  hBlend /= hBlend.x + hBlend.y + hBlend.z;
  vec4 hMineral = hBlend.x * texture2D(hWeather, hPosition.zy * vec2(.26, .27))
    + hBlend.y * texture2D(hWeather, hPosition.xz * vec2(.26, .27) + .36)
    + hBlend.z * texture2D(hWeather, hPosition.xy * vec2(.26, .27) - .17);
  float hGrain = texture2D(hWeather, hPlane * vec2(2.5, 3.3)).a;
  float hStreak = texture2D(hWeather, hPlane * vec2(1.8, .26) + .24).b;
  float hBase = 1.0 - smoothstep(.10, 1.0, hPosition.y);
  float hBump = .00064 * (hGrain - .5) + .0019 * (hMineral.b - .5);
  vec2 hSwatchUV = hPlane * (hFinish == 3.0 ? 1.94 : .72);
  vec3 hSwatch = texture2D(hDetail, hSwatchUV + .023 * hMineral.rg).rgb * hGrainGain;
  float hStipple = clamp(dot(hSwatch, vec3(.2126, .7152, .0722)) - 1.0, -.65, .62);
  float hGround = (1.0 - smoothstep(.022, .18, abs(hPosition.y))) * hAxis.y;
  vec2 hGap = max(hPoolBounds.xy - hPosition.xz, hPosition.xz - hPoolBounds.zw);
  float hPoolEdge = max(hGap.x, hGap.y);
  float hWet = .0;
  diffuseColor.rgb *= 1.0 + hStipple * (hFinish == 1.0 ? .63 : .31);
  hBump += .00048 * hStipple;

  if (hFinish < .5) {
    float row = floor((hPlane.y + .032) / .411);
    vec2 p = hPlane + vec2(.465 * mod(row, 2.0), .032);
    float seams = hJoint(p, vec2(.93, .411), .0045);
    float block = hHash(floor(p / vec2(.93, .411)));
    diffuseColor.rgb *= mix(vec3(.69, .76, .77), vec3(1.17, 1.10, 1.0), .64 * block + .36 * hMineral.g);
    diffuseColor.rgb *= (1.0 - .27 * seams) * (1.0 - .10 * hBase * hStreak);
    hBump -= .0017 * seams;
    roughnessFactor += .18 * seams;
  } else if (hFinish < 1.5) {
    float wear = smoothstep(.47, .79, .61 * hMineral.r + .27 * hStreak - .12 * hStipple) * (.48 + .52 * hBase);
    float wash = smoothstep(.42, .73, .42 * hStreak + .42 * hMineral.g + .16 * hGrain) * hBase;
    diffuseColor.rgb *= mix(vec3(.92, .91, .896), vec3(1.07, 1.04, 1.015), hMineral.g)
      * mix(vec3(1.0), vec3(.68, .72, .60), wear + .51 * wash) * (.96 + .08 * hGrain);
    hBump -= .002 * wear;
  } else if (hFinish < 2.5) {
    vec2 p = hPlane + vec2(.382, .38), pitch = vec2(.77, .76);
    float joints = hJoint(p, pitch, .0042);
    float worn = hJoint(p, pitch, .010 + .008 * hMineral.b) - joints;
    float speckle = hAggregate(hPlane * 58.0) + .68 * hAggregate(mat2(112.0, -55.0, 55.0, 112.0) * hPlane);
    float fragment = hHash(floor(p / pitch));
    float traffic = 1.0 - smoothstep(.54, 2.12, abs(hPosition.x + .31 * (hMineral.r - .5)));
    float polish = traffic * smoothstep(.24, .76, .43 * hMineral.r + .57 * hMineral.b);
    float lip = 1.0 - smoothstep(.19, 1.57, hPoolEdge + .27 * (hStreak - .5));
    float damp = .26 * hMineral.r + .32 * hMineral.g + .12 * hStreak + .17 * hMineral.b + .13 * hGrain;
    hWet = hGround * mix(.10 * traffic, .92, smoothstep(.65, .82, damp + .28 * lip));
    diffuseColor.rgb *= (.77 + .22 * hMineral.g + .16 * fragment + .65 * speckle)
      * (1.0 - .36 * joints + .15 * worn + .08 * polish);
    roughnessFactor += .27 * joints - .11 * worn + .06 * speckle - .10 * (traffic + polish) + .11 * (fragment - .5);
    hBump = (.63 - .17 * polish) * hBump - .0021 * joints - .0008 * worn;
  } else if (hFinish < 3.5) {
    vec2 stepSize = hAxis.y > .7 ? vec2(.147, .147) : vec2(.195, .116);
    vec2 p = hPlane + vec2(.041, .018);
    float joint = hJoint(p, stepSize, .0031);
    float variation = hHash(floor(p / stepSize));
    variation = mix(variation, .5, smoothstep(.15, .55, length(fwidth(p) / stepSize)));
    float wet = hWash * (1.0 - smoothstep(-11.42, -9.5, hPosition.x)) * hBase;
    hWet = wet * smoothstep(.31, .67, .36 * hMineral.r + .48 * hMineral.b + .16 * hGrain + .20 * hGround);
    float leak = hWash * (1.0 - smoothstep(-12.28, -11.95, hPosition.x))
      * (1.0 - smoothstep(.43, 1.91, hPosition.y)) * smoothstep(.42, .81, .62 * hStreak + .38 * hMineral.g);
    diffuseColor.rgb *= (.85 + .25 * variation + .13 * hGrain) * mix(1.0, .49 + .19 * hMineral.g, joint);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(.82, .91, .88), wet * (.6 + .4 * hStreak));
    diffuseColor.rgb *= mix(vec3(1.0), vec3(.65, .58, .41), leak);
    roughnessFactor += .36 * joint - .095;
    hBump = .31 * hBump - .00081 * joint;
  } else if (hFinish < 4.5) {
    float oxide = smoothstep(.46, .79, .67 * hMineral.g + .33 * hGrain - .08 * hStipple);
    diffuseColor.rgb *= mix(vec3(1.27, 1.10, .83), vec3(.70, .83, .67), oxide);
    roughnessFactor += .22 * oxide - .15;
    metalnessFactor *= 1.0 - .37 * oxide;
    hBump *= .28;
  } else if (hFinish < 5.5) {
    float vein = sin(dot(hPlane, vec2(4.5, 6.7)) + 3.7 * hMineral.g + 1.2 * hStreak);
    float marble = smoothstep(.56, .96, vein) * (.18 + .82 * hMineral.r);
    diffuseColor.rgb *= mix(vec3(1.05, 1.07, 1.10), vec3(.65, .60, .51), marble * .63)
      * (.95 + .13 * hGrain);
    roughnessFactor -= .09 * marble;
  } else {
    hBump *= .16;
    roughnessFactor += .048 * hStipple;
  }
  if (hSouth > .0 && hFinish <= 3.0 && hPosition.y < .06 && abs(hPoolEdge) < .53) {
    // Splash darkens the coping; evaporation leaves a broken mineral band just above the water.
    float rim = 1.0 - smoothstep(.035, .53, abs(hPoolEdge));
    float soak = .53 * hMineral.b + .27 * mix(hStreak, hMineral.a, hAxis.y) + .20 * hGrain - 1.7 * hPosition.y;
    float splash = rim * smoothstep(.24, .73, soak);
    float tide = hPosition.y - (${pool.water.toFixed(3)} + .034 + .032 * (hMineral.b - .5));
    float salt = rim * (1.0 - smoothstep(.004, .019, abs(tide))) * (.29 + .71 * hStreak);
    hWet = max(hWet, splash);
    diffuseColor.rgb += vec3(.088, .085, .062) * salt;
    roughnessFactor += .22 * salt - (hFinish < .5 ? .15 : .0) * splash;
    hBump += .0009 * salt;
  }
  if (hGround > .8 && hPrintCount > 0) {
    float mark = hTracks(hPosition.xz, hStipple);
    hWet = max(hWet, mark);
    diffuseColor.rgb *= 1.0 - .28 * mark;
  }
  diffuseColor.rgb *= mix(vec3(1.0), vec3(.61, .69, .67), hWet);
  roughnessFactor = clamp(roughnessFactor - hWet * .35, .125, 1.0);
  hBump *= 1.0 - .53 * hWet;
  vec3 hDx = dFdx(-vViewPosition), hDy = dFdy(-vViewPosition);
  vec3 hR = cross(hDy, normal), hS = cross(normal, hDx);
  float hDet = dot(hDx, hR);
  normal = normalize(max(.000000001, abs(hDet)) * normal -
    sign(hDet) * (dFdx(hBump) * hR + dFdy(hBump) * hS));
`;

const lighting = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight );\n\tdirectLight.color *= hDirect(hNormal);',
);

export function heritageMaterials(ctx: RenderContext, detail: SurfaceDetail, pane: THREE.Texture,
  daylight: ReturnType<typeof heritageDaylight>) {
  const weather = makeWeather(ctx.scene.seed ^ 23784, Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy()));
  const bounce = { value: 1 };
  const time = { value: 0 };
  const doorTravel = { value: new THREE.Vector2() };
  const poolBounds = new THREE.Vector4(pool.left, pool.near, pool.right, pool.far);
  const soles = createWetSoles();
  const cache = new Map<string, THREE.MeshStandardMaterial>();

  function bind(room: HeritageRoom, material: THREE.MeshStandardMaterial, kind: HeritageFinish) {
    const openings = room === 'gallery' ? galleryWindows : room === 'baths' ? bathWindows : [];
    const data = Array.from({ length: 4 }, (_, i) => {
      const w = openings[i];
      return w ? new THREE.Vector4(w.center, w.width / 2, w.bottom, w.top) : new THREE.Vector4(200, 0, 0, 0);
    });
    const finish = finishes[kind][0];
    const grain = finish === 4 ? detail.paint : finish === 3 || finish === 5 ? detail.tile : detail.concrete;
    const light = daylight.uniforms(room);
    material.name ||= `Heritage / ${room} / ${kind}`;
    material.customProgramCacheKey = () => 'heritage-surface';
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, light, soles.uniforms, {
        hEast: { value: room === 'gallery' ? gallery.right : baths.right },
        hSouth: { value: room === 'baths' ? baths.far : 0 },
        hDetail: { value: grain.map }, hGrainGain: { value: grain.gain }, hPane: { value: pane },
        hWindows: { value: data }, hWeather: { value: weather }, hRise: { value: openings[0]?.rise ?? 0 },
        hFinish: { value: finish }, hBounce: bounce, hWash: { value: Number(room === 'wash') },
        hTime: time, hPoolBounds: { value: poolBounds }, hDoorTravel: doorTravel,
      });
      shader.vertexShader = `varying vec3 hPosition;\n${shader.vertexShader}`.replace('#include <project_vertex>', `
        #include <project_vertex>
        hPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_pars_fragment>', `
        #include <normal_pars_fragment>
        ${shading}
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        ${surface}
      `).replace('#include <lights_fragment_begin>', lighting).replace('#include <lights_fragment_maps>', `
        #include <lights_fragment_maps>
        vec3 hN = inverseTransformDirection(normal, viewMatrix);
        vec3 hCell = (hPosition + .085 * hN - w1ProbeMin) * w1ProbeInverseSpan;
        vec4 hIncident = w1DirectionalSample(hCell, hN);
        vec3 hReturn = hSkyTint * hIncident.a + hBounce * hIncident.rgb;
        vec3 hReflected = reflect(normalize(hPosition - cameraPosition), hN);
        float hLamp = .0, hImage = .0;
        for (int i = 0; i < 4; i++) {
          vec3 lightPath = hLamps[i] - hPosition;
          float d2 = dot(lightPath, lightPath);
          if (d2 > 25.0) continue;
          vec3 L = lightPath * inversesqrt(max(.001, d2));
          float falloff = pow2(1.0 - d2 * .04);
          hLamp += max(0.0, dot(hN, L)) * 2.4 * falloff / (.68 + d2);
          float angular = max(0.0, dot(hReflected, L));
          float cone = .022 + d2 * pow4(material.roughness);
          hImage += falloff * .21 / cone * exp(-2.0 * d2 * (1.0 - angular) / cone);
        }
        vec2 hFloorUV = (hPosition.xz - hPlan.xy) * hPlan.zw;
        float hOcclusion = mix(texture2D(hContact, hFloorUV).r, 1.0, smoothstep(.01, .24, hPosition.y));
        hOcclusion = mix(hOcclusion, 1.0, .57 * (1.0 - hAxis.y));
        irradiance += hReturn + hLamp * hGleam + hBounce * hPoolReturn(hN);
        irradiance *= hOcclusion;
        vec4 hMirror = w1DirectionalSample(hCell, hReflected);
        radiance += hOcclusion * (.32 * (hMirror.a * hSkyTint + hBounce * hMirror.rgb) +
          hImage * hGleam + hWindowReflection(hReflected, material.roughness));
      `);
    };
    return material;
  }

  function make(room: HeritageRoom, kind: HeritageFinish, tint?: THREE.ColorRepresentation) {
    const key = `${room}/${kind}/${String(tint)}`;
    const existing = cache.get(key);
    if (existing) return existing;
    const [, color, roughness, metalness] = finishes[kind];
    const material = bind(room, new THREE.MeshStandardMaterial({
      color: tint ?? color, roughness, metalness, shadowSide: THREE.FrontSide,
    }), kind);
    cache.set(key, material);
    return material;
  }

  return {
    make, bind, soles,
    update(seconds: number, gi: boolean, doors: readonly number[]) {
      time.value = seconds;
      bounce.value = Number(gi);
      doorTravel.value.set(doors[0], doors[1]);
    },
  };
}

export type HeritageMaterials = ReturnType<typeof heritageMaterials>;
