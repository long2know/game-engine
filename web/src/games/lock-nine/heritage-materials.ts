import * as THREE from 'three';
import { makeWeather } from '../../dressing-response';
import type { RenderContext } from '../../scene';
import { bathWindows, baths, gallery, galleryWindows, pool, type HeritageRoom } from './heritage-layout';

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
} as const;

export type HeritageFinish = keyof typeof finishes;

const shading = /* glsl */`
  varying vec3 hPosition;
  uniform vec3 hSun, hGleam, hRoom;
  uniform vec4 hWindows[4], hPoolBounds;
  uniform sampler2D hWeather;
  uniform float hRise, hFinish, hBounce, hWash, hTime;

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

  float hAperture(vec3 p) {
    if (hRise <= 0.0) return 0.0;
    float t = (hRoom.y - p.x) / hSun.x;
    vec2 at = p.zy + max(0.0, t) * hSun.zy;
    float soft = .028 + .020 * t;
    float visible = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 win = hWindows[i];
      float u = at.x - win.x, r = abs(u) / max(.001, win.y);
      float crown = win.w - hRise * (1.0 - sqrt(max(0.0, 1.0 - r * r)));
      float shape = min(min(win.y - abs(u), crown - at.y), at.y - win.z);
      float bar = min(abs(u), min(abs(at.y - win.w + hRise - .05), abs(at.y - win.z - .89)));
      visible = max(visible, smoothstep(-soft, soft, shape) * mix(.39, 1.0, smoothstep(.012, .032 + soft, bar)));
    }
    return visible;
  }

  vec3 hSkylight(vec3 n) {
    float distanceToGlass = max(.22, hRoom.y - hPosition.x);
    float reach = exp(-.145 * distanceToGlass);
    float area = .12;
    for (int i = 0; i < 4; i++) {
      vec4 win = hWindows[i];
      float z = max(.02, abs(hPosition.z - win.x) - .65 * win.y);
      area = max(area, exp(-.85 * z * z / (1.0 + .48 * distanceToGlass)));
    }
    float face = .26 + .74 * clamp(.82 * n.x + .26 * n.y, 0.0, 1.0);
    float tint = .17 + .81 * reach * face * area;
    float floorReturn = .07 + .22 * (1.0 - abs(n.y)) + .07 * max(-n.y, 0.0);
    return vec3(.66, .90, 1.19) * tint
      + hBounce * vec3(1.02, .87, .66) * floorReturn * (.28 + .72 * reach);
  }

  vec3 hShadeRoughness(vec3 n, float rough) {
    vec3 mirror = normalize(mix(n, vec3(1.0, .38, 0.0), .46));
    return .29 * hSkylight(mirror) * (1.0 - .61 * rough);
  }

  vec3 hPoolReturn(vec3 n) {
    if (hRoom.z != 2.0 || hPosition.y < .65) return vec3(0.0);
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
    return vec3(.38, .68, .69) * hAperture(source) * inside * max(0.0, dot(n, -reflectedSun))
      * (.013 + .12 * focus) / (1.0 + .045 * travel * travel);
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

  if (hFinish < .5) {
    float row = floor((hPlane.y + .032) / .411);
    vec2 p = hPlane + vec2(.465 * mod(row, 2.0), .032);
    float seams = hJoint(p, vec2(.93, .411), .0045);
    float block = hHash(floor(p / vec2(.93, .411) + .5));
    diffuseColor.rgb *= mix(vec3(.69, .76, .77), vec3(1.17, 1.10, 1.0), .64 * block + .36 * hMineral.g);
    diffuseColor.rgb *= (1.0 - .27 * seams) * (1.0 - .10 * hBase * hStreak);
    hBump -= .0017 * seams;
    roughnessFactor += .18 * seams;
  } else if (hFinish < 1.5) {
    float wear = smoothstep(.54, .82, .71 * hMineral.r + .29 * hStreak) * (.27 + .48 * hBase);
    diffuseColor.rgb *= mix(vec3(.92, .91, .896), vec3(1.07, 1.04, 1.015), hMineral.g)
      * mix(vec3(1.0), vec3(.84, .87, .80), wear) * (.96 + .08 * hGrain);
  } else if (hFinish < 2.5) {
    float joints = hJoint(hPlane + vec2(.382, .38), vec2(.77, .76), .0042);
    vec2 grid = hPlane * vec2(62.0, 57.0);
    float chips = hHash(floor(grid));
    float detail = 1.0 - smoothstep(.24, .81, max(fwidth(grid.x), fwidth(grid.y)));
    float speckle = (smoothstep(.72, .87, chips) - 1.18 * (1.0 - smoothstep(.10, .24, chips))) * detail;
    diffuseColor.rgb *= (.80 + .24 * hMineral.g + .22 * speckle) * (1.0 - .29 * joints);
    roughnessFactor += .21 * joints + .09 * speckle;
    hBump -= .0021 * joints;
  } else if (hFinish < 3.5) {
    vec2 stepSize = hAxis.y > .7 ? vec2(.147, .147) : vec2(.195, .116);
    vec2 p = hPlane + vec2(.041, .018);
    float joint = hJoint(p, stepSize, .0031);
    float variation = hHash(floor(p / stepSize + .5));
    variation = mix(variation, .5, smoothstep(.15, .55, length(fwidth(p) / stepSize)));
    float wet = hWash * (1.0 - smoothstep(-11.63, -10.41, hPosition.x)) * hBase;
    diffuseColor.rgb *= (.85 + .25 * variation + .13 * hGrain) * mix(1.0, .49 + .19 * hMineral.g, joint);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(.82, .91, .88), wet * (.6 + .4 * hStreak));
    roughnessFactor += .30 * joint - .23 * wet;
    hBump = .31 * hBump - .00081 * joint;
  } else if (hFinish < 4.5) {
    float oxide = smoothstep(.43, .73, .67 * hMineral.g + .33 * hGrain);
    diffuseColor.rgb *= mix(vec3(1.27, 1.10, .83), vec3(.70, .83, .67), oxide);
    roughnessFactor += .22 * oxide;
    metalnessFactor *= 1.0 - .37 * oxide;
    hBump *= .28;
  } else {
    float vein = sin(dot(hPlane, vec2(4.5, 6.7)) + 3.7 * hMineral.g + 1.2 * hStreak);
    float marble = smoothstep(.56, .96, vein) * (.18 + .82 * hMineral.r);
    diffuseColor.rgb *= mix(vec3(1.05, 1.07, 1.10), vec3(.65, .60, .51), marble * .63)
      * (.95 + .13 * hGrain);
    roughnessFactor -= .09 * marble;
  }
  vec3 hDx = dFdx(-vViewPosition), hDy = dFdy(-vViewPosition);
  vec3 hR = cross(hDy, normal), hS = cross(normal, hDx);
  float hDet = dot(hDx, hR);
  normal = normalize(max(.000000001, abs(hDet)) * normal -
    sign(hDet) * (dFdx(hBump) * hR + dFdy(hBump) * hS));
`;

const lighting = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight );\n\tdirectLight.color *= hAperture(hPosition);',
);

export function heritageMaterials(ctx: RenderContext) {
  const weather = makeWeather(ctx.scene.seed ^ 23784, Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy()));
  const sun = new THREE.Vector3(...ctx.scene.sun.toSun).normalize();
  const bounce = { value: 1 };
  const time = { value: 0 };
  const poolBounds = new THREE.Vector4(pool.left, pool.near, pool.right, pool.far);
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  const scenes = {
    gallery: { x: [gallery.left, gallery.right], rise: .88, openings: galleryWindows, glow: [1.32, .86, .39] },
    baths: { x: [baths.left, baths.right], rise: 1.24, openings: bathWindows, glow: [1.06, .82, .51] },
    link: { x: [-7.5, -3.9], rise: 0, openings: [], glow: [1.41, .83, .36] },
    wash: { x: [-12.6, -7.5], rise: 0, openings: [], glow: [.95, 1.09, .90] },
  } as const;

  function bind(room: HeritageRoom, material: THREE.MeshStandardMaterial, kind: HeritageFinish) {
    const config = scenes[room];
    const data = Array.from({ length: 4 }, (_, i) => {
      const w = config.openings[i];
      return w ? new THREE.Vector4(w.center, w.width / 2, w.bottom, w.top) : new THREE.Vector4(200, 0, 0, 0);
    });
    const range = new THREE.Vector3(config.x[0], config.x[1], room === 'gallery' ? 1 : room === 'baths' ? 2 : 0);
    material.name ||= `Heritage / ${room} / ${kind}`;
    material.customProgramCacheKey = () => 'heritage-surface';
    const glow = new THREE.Vector3(...config.glow);
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        hSun: { value: sun }, hGleam: { value: glow }, hRoom: { value: range },
        hWindows: { value: data }, hWeather: { value: weather }, hRise: { value: config.rise },
        hFinish: { value: finishes[kind][0] }, hBounce: bounce, hWash: { value: Number(room === 'wash') },
        hTime: time, hPoolBounds: { value: poolBounds },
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
        float fixtureZ = hRoom.z == 1.0
          ? 14.2 + 4.89 * clamp(floor((hPosition.z - 14.2) / 4.89 + .5), 0.0, 2.0)
          : hRoom.z == 2.0
            ? 28.5 + 4.17 * clamp(floor((hPosition.z - 28.5) / 4.17 + .5), 0.0, 4.0)
            : floor((hPosition.z - 22.8) / 3.72 + .5) * 3.72 + 22.8;
        vec3 hFixture = vec3(hRoom.x + .42, hRoom.z == 2.0 ? 2.94 : 2.62, fixtureZ) - hPosition;
        float hPool = dot(hFixture, hFixture);
        float hLambert = max(0.0, dot(hN, hFixture * inversesqrt(max(.002, hPool))));
        vec3 hLocal = hGleam * (hLambert + .22) / (1.18 + hPool);
        vec3 hAir = hRoom.z > 0.0 ? hSkylight(hN) : vec3(.25, .31, .30) * (.77 + .23 * hN.y);
        irradiance += hAir + hLocal * (2.31 + hBounce * .52) + hBounce * hPoolReturn(hN);
        radiance += hRoom.z > 0.0 ? hShadeRoughness(hN, material.roughness) : .064 * hGleam;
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
    make, bind,
    update(seconds: number, gi: boolean) { time.value = seconds; bounce.value = Number(gi); },
  };
}

export type HeritageMaterials = ReturnType<typeof heritageMaterials>;
