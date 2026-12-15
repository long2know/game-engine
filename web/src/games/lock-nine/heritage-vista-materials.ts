import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { airGLSL, airUniforms } from '../../atmosphere-air';
import type { SceneFile } from '../../scene';
import { bridgeDoor, crossing } from './heritage-gardens';
import { baths, gallery } from './heritage-layout';
import { leafAtlas } from './heritage-vista-foliage';
import { gardenShadeGLSL } from './heritage-vista-shade';
import { starfallLanterns } from './starfall-architecture-layout';

export const waterline = -.28;

const viewBounds = /* glsl */`
  bool heritageView() {
    // The intake and its basin reflector never draw the addition.
    return cameraPosition.z > ${(gallery.near - 4.0).toFixed(2)};
  }
`;

const noiseGLSL = /* glsl */`
  float hash(vec2 p) {
    vec3 n = fract(vec3(p.xyx) * vec3(.1031, .11369, .13787));
    n += dot(n, n.yzx + 19.19);
    return fract((n.x + n.z) * n.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), u.x), u.y);
  }
`;

const outdoorAir = /* glsl */`
  ${airGLSL}
  uniform float waterline;
  const vec2 crossingAxis = vec2(${Math.cos(crossing.angle).toFixed(7)}, ${Math.sin(crossing.angle).toFixed(7)});
  vec2 bridgeFrame(vec3 p) {
    vec2 d = p.xz - vec2(${crossing.x}, ${crossing.z});
    return vec2(dot(d, crossingAxis), dot(d, vec2(-crossingAxis.y, crossingAxis.x)));
  }
  float valeAt(vec2 p) {
    return smoothstep(4.0, 17.0, p.x) * (1.0 - smoothstep(16.0, 27.0, abs(p.y)));
  }

  vec3 gardenAir(vec3 color, vec3 point) {
    vec3 path = point - cameraPosition;
    float travel = max(length(path), .0001);
    float east = cameraPosition.z < ${baths.near.toFixed(2)} ? ${gallery.right.toFixed(2)} : ${baths.right.toFixed(2)};
    float interior = cameraPosition.x >= east || cameraPosition.z >= ${baths.far.toFixed(2)} ? 0.0 : travel;
    vec3 ray = path / travel;
    if (ray.x > .0001) {
      float gallery = max(0.0, (${gallery.right.toFixed(2)} - cameraPosition.x) / ray.x);
      float bath = max(0.0, (${baths.right.toFixed(2)} - cameraPosition.x) / ray.x);
      if (cameraPosition.z + gallery * ray.z < ${baths.near.toFixed(2)}) interior = min(interior, gallery);
      else interior = min(interior, bath);
    }
    if (ray.z > .0001) interior = min(interior, max(0.0, (${baths.far.toFixed(2)} - cameraPosition.z) / ray.z));
    float outside = max(0.0, travel - interior - 1.2);
    float height = max(0.0, point.y - .48 * outside * ray.y - waterline);
    float density = .36 + .64 * exp(-height / 3.0);
    float depth = .78 * outside * density + .61 * max(0.0, outside - 28.0);
    float vale = max(valeAt(bridgeFrame(point)), valeAt(bridgeFrame(cameraPosition)));
    vec3 light = exp(-vec3(.024, .022, .020) * depth * (1.0 - .35 * vale));
    vec3 scattered = horizonAir(ray) * vec3(.32, .36, .41);
    scattered = mix(scattered, vec3(.119, .29, .312) + .12 * max(.0, ray.y), vale);
    float highland = smoothstep(12.0, 31.0, point.y) * smoothstep(26.0, 64.0, outside);
    scattered = mix(scattered, vec3(.369, .459, .635), highland);
    float mist = exp(-.32 * height) * (1.0 - exp(-.036 * outside));
    scattered += vec3(.112, .166, .15) * mist * vale;
    return light * color + (1.0 - light) * scattered;
  }
`;

const solidVertex = /* glsl */`
  ${viewBounds}
  varying vec3 vWorld, vNormal, vTint;
  #ifdef SPRAYS
    uniform float time;
    varying vec2 vAtlas;
  #else
    attribute float finish;
    varying float vFinish;
  #endif
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = mat3(modelMatrix) * normal;
    vTint = color;
    #ifdef SPRAYS
      vAtlas = uv;
      // The two rows of the atlas each run from a rigid stem base to a flexible tip.
      float tip = smoothstep(.05, .92, fract(2.0 * uv.y));
      float gust = sin(.63 * time + dot(position.xz, vec2(.22, -.148)));
      float flutter = sin(2.38 * time + dot(position, vec3(.73, 2.24, -.48)));
      float reach = .015 + .029 * smoothstep(.55, 3.4, position.y);
      world.xyz += reach * tip * (gust + .41 * flutter) * vec3(.85, .25, -.46);
    #else
      vFinish = finish;
    #endif
    vWorld = world.xyz;
    gl_Position = heritageView() ? projectionMatrix * viewMatrix * world : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const gardenLight = /* glsl */`
  ${outdoorAir}
  ${gardenShadeGLSL}
  uniform float sunEnergy;
  varying vec3 vWorld, vNormal, vTint;

  vec3 daylight(vec3 p, vec3 n, float translucent) {
    float shadow = sunBlocked(p, n), contact = contactShade(p);
    vec3 sky = mix(vec3(.32, .275, .19), .61 * airTint, .5 + .5 * n.y);
    vec2 court = bridgeFrame(p);
    float vale = valeAt(court);
    sky *= mix(vec3(1.0), vec3(.61, .77, .91), vale);
    float ndl = dot(n, toSun);
    float sun = .31 * max(0.0, ndl) + translucent * (.032 + .077 * max(0.0, -ndl));
    vec3 spring = vec3(29.0 - court.x, 2.1 - p.y, -7.82 - court.y);
    sky += vec3(.03, .41, .39) / (1.0 + .17 * dot(spring, spring));
    return sky * (1.0 - (.14 + .18 * vale) * shadow) * (1.0 - .72 * contact)
      + sunTint * sunEnergy * sun * (1.0 - shadow) * (1.0 - .36 * contact);
  }
`;

const sprayFragment = /* glsl */`
  ${gardenLight}
  ${noiseGLSL}
  uniform sampler2D leafAtlas;
  varying vec2 vAtlas;

  void main() {
    vec2 leaf = texture2D(leafAtlas, vAtlas).rg;
    vec2 q = 26.0 * (vWorld.xz + vWorld.y * vec2(.82, -.59));
    float detail = 1.0 - smoothstep(.47, 2.3, length(fwidth(q)));
    if (leaf.g < .36) discard;
    vec3 tint = vTint * (.43 + 1.18 * leaf.r / leaf.g) * (1.0 + detail * .87 * (noise(q) - .5));
    gl_FragColor = vec4(gardenAir(tint * daylight(vWorld, normalize(vNormal), 1.0), vWorld), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const solidFragment = /* glsl */`
  ${gardenLight}
  ${noiseGLSL}
  uniform vec3 lights[${starfallLanterns.length}];
  uniform float gateLift;
  varying float vFinish;

  // The grille moves independently of the fixed bridge shadow atlas.
  float grilleShade(vec2 local, float height) {
    float depth = (${crossing.gate.toFixed(3)} - local.x) / dot(crossingAxis, toSun.xz);
    if (depth <= .075 || depth > 10.0) return .0;
    float side = local.y + depth * dot(vec2(-crossingAxis.y, crossingAxis.x), toSun.xz);
    float y = height + depth * toSun.y - ${bridgeDoor.at[1].toFixed(3)} - gateLift;
    float bar = abs(fract(side / ${((bridgeDoor.width - .102) / 12).toFixed(6)} + .5) - .5);
    float metal = 1.0 - smoothstep(.08, .18, bar);
    float band = min(abs(y - 1.646), min(abs(y - .302), abs(y - 2.029)));
    metal = max(metal, 1.0 - smoothstep(.032, .063, band));
    metal = max(metal, 1.0 - smoothstep(.29, .333, length(vec2(side, y - 1.646))));
    return metal * smoothstep(.0, .074, y) * (1.0 - smoothstep(2.66, 2.74, y + .48 * side * side))
      * (1.0 - smoothstep(.91, .96, abs(side)));
  }

  vec3 lamplight(vec3 p, vec3 n, vec3 eye) {
    float energy = .0;
    for (int i = 0; i < ${starfallLanterns.length}; i++) {
      vec3 path = lights[i] - p;
      float d2 = dot(path, path);
      if (d2 > 22.0) continue;
      vec3 L = path * inversesqrt(max(.001, d2));
      float halo = max(.0, dot(L, n));
      float reflection = max(.0, dot(n, normalize(eye + L)));
      energy += (1.0 - d2 / 22.0) * (.075 + halo + .41 * pow(reflection, 22.0)) / (.34 + d2);
    }
    return energy * vec3(1.46, .744, .21);
  }

  void main() {
    vec3 p = vWorld, n = normalize(vNormal), albedo = vTint;
    vec3 view = normalize(cameraPosition - p);
    float glint = max(.0, dot(n, normalize(view + toSun)));
    float edgeLight = 1.0 - clamp(dot(n, view), .0, 1.0);
    vec3 gleam = vec3(.0);
    vec2 wall = vec2(abs(n.z) > .71 ? p.x : p.z, p.y);
    vec2 q = abs(n.y) > .68 ? p.xz : wall;
    float grain = noise(10.0 * q), blotch = noise(q * vec2(1.9, 2.9));
    float detail = 1.0 - smoothstep(.055, .23, length(fwidth(q)));
    bool flag = vFinish > 5.5 && vFinish < 6.5;
    bool leaves = vFinish > 3.5 && vFinish < 4.5;
    if ((vFinish > .5 && vFinish < 2.5) || flag) {
      float mineral = noise(3.8 * (q + vec2(.23, .0) * sin(4.7 * q.y)));
      float pores = noise(q * vec2(39.2, 34.8));
      float speckle = (1.0 - smoothstep(.009, .04, length(fwidth(q)))) * (.069 * pores - .12 * smoothstep(.62, .83, pores));
      albedo *= .82 + .19 * blotch + (.19 * grain + .09 * mineral) * detail + speckle;
      if (flag) {
        float fines = noise(q * vec2(27.3, 12.8) + .51 * mineral);
        float stain = smoothstep(.50, .88, .56 * mineral + .29 * grain + .15 * fines);
        albedo *= mix(vec3(.93, .94, .93), vec3(.62, .66, .59), stain)
          * (.59 + .41 * smoothstep(.12, .92, n.y));
        n = normalize(n + vec3(grain + fines - 1.0, 0.0, pores - mineral) * (.28 * detail));
      } else if (vFinish < 1.5 && abs(n.y) < .68) {
        vec2 grid = q * vec2(1.08, 2.33);
        grid.x += .5 * mod(floor(grid.y), 2.0);
        vec2 edge = min(fract(grid), 1.0 - fract(grid));
        float seam = smoothstep(.012, .041, min(edge.x, edge.y));
        albedo *= 1.0 + detail * (.19 * (hash(floor(grid)) - .5) - .30 * (1.0 - seam));
      }
      float wet = (1.0 - smoothstep(waterline + .05, waterline + .56, p.y)) * (1.0 - abs(n.y));
      albedo *= mix(vec3(1.0), vec3(.50, .64, .54), wet * (.55 + .3 * blotch));
    } else if (vFinish > 2.5 && vFinish < 3.5) {
      vec2 soil = mat2(.86, -.51, .51, .86) * p.xz + vec2(.12 * grain, .18 * blotch);
      float gravel = noise(43.4 * soil) + .57 * noise(91.2 * soil.yx);
      float pebbles = 1.0 - smoothstep(.008, .029, length(fwidth(p.xz)));
      albedo *= .73 + .33 * blotch + detail * .25 * grain +
        pebbles * (.23 * (gravel - .78) + .16 * smoothstep(1.07, 1.30, gravel));
    } else if (leaves) {
      vec2 leafCoord = p.xz * 7.3 + p.y * vec2(3.5, -4.7);
      float tufts = noise(leafCoord), spray = noise(leafCoord * 2.19 + vec2(2.6, 9.0));
      albedo *= (.36 + .63 * tufts + .27 * detail * spray)
        * mix(vec3(.94, 1.02, .92), vec3(1.13, 1.01, .86), smoothstep(.40, .78, tufts));
    } else if (vFinish > 4.5 && vFinish < 5.5) {
      float tiles = 1.0 - smoothstep(.018, .10, fract(q.x * 5.1));
      albedo *= .87 + .26 * blotch - .25 * detail * tiles;
    } else if (vFinish > 6.5 && vFinish < 7.5) {
      float ridges = noise(wall * vec2(51.0, 3.4) + .81 * grain);
      albedo *= .53 + .44 * blotch + .62 * detail * ridges;
    } else if (vFinish > 8.5 && vFinish < 10.5) {
      vec3 glow = vFinish < 9.5 ? vec3(1.0, .38, .037) : vec3(.045, .94, .735);
      float facet = .53 + .29 * dot(n, toSun) + .63 * edgeLight + .16 * grain;
      gleam = glow * (vFinish < 9.5 ? 1.24 : .63) * facet + albedo * .39;
    } else if (vFinish > 10.5 && vFinish < 11.5) {
      vec3 ray = reflect(-view, n);
      float highlight = pow(glint, 97.0) * (1.0 - sunBlocked(p, n));
      gleam = albedo * (.19 + .73 * smoothstep(-.1, .54, ray.y) + 1.47 * pow(edgeLight, 3.0))
        + vec3(3.25, 2.2, 1.05) * highlight;
      albedo *= .55 + .32 * blotch;
    } else if (vFinish > 11.5 && vFinish < 12.5) {
      vec2 tiles = vec2(dot(p.xz, vec2(-n.z, n.x)) * 4.6, p.y * 5.47);
      tiles.x += .5 * mod(floor(tiles.y), 2.0);
      vec2 seam = abs(fract(tiles) - .5);
      float lap = smoothstep(.405, .492, max(seam.x, seam.y)) * detail;
      albedo *= .76 + .45 * hash(floor(tiles)) * detail + .32 * blotch - .53 * lap;
      gleam = vec3(.14, .29, .316) * (.55 * pow(edgeLight, 2.0) + .84 * pow(glint, 24.0));
    } else if (vFinish > 12.5) {
      vec2 rock = vec2(p.x + .73 * p.z, p.y + dot(p.xz, vec2(.182, -.119)));
      float vein = noise(rock * vec2(.31, 1.15)) + .43 * noise(rock * vec2(1.8, 3.17));
      float bed = smoothstep(.22, .91, noise(rock * vec2(2.4, .32) + vein));
      float schist = rock.y * 3.7 + .61 * noise(rock * 1.7) + .17 * noise(rock * 13.0);
      float cleft = (1.0 - smoothstep(.03, .15, abs(fract(schist) - .5))) * detail;
      float moss = smoothstep(.58, 1.13, .6 * vein + .46 * n.y + .36 * grain) * (1.0 - smoothstep(5.1, 13.5, p.y));
      float snow = smoothstep(23.0, 31.0, p.y + n.y * 6.35 + vein * 3.5);
      albedo *= .56 + .6 * bed + .38 * vein + detail * (.61 * grain - .224 - .46 * cleft);
      albedo = mix(albedo, vec3(.098, .227, .066) * (.45 + .81 * bed + .47 * grain), moss);
      albedo = mix(albedo, vec3(.71, .86, .93) * (.71 + .38 * vein), snow);
      float spray = 1.0 - smoothstep(2.5, 6.9, length(bridgeFrame(p) - vec2(29.0, -9.4)));
      gleam += spray * (.028 + .111 * pow(edgeLight, 3.0)) * vec3(.42, .82, .96);
    }
    vec3 light = daylight(p, n, leaves || (vFinish > 7.5 && vFinish < 8.5) ? 1.0 : 0.0);
    vec2 court = bridgeFrame(p);
    if (p.y < 8.9 && court.x > 12.0 && court.x < 41.0 && abs(court.y) < 12.0) light += lamplight(p, n, view);
    if (court.x < ${crossing.gate.toFixed(3)} && court.x > -16.0 && abs(court.y) < 8.0)
      light *= 1.0 - .54 * grilleShade(court, p.y) * max(.0, dot(n, toSun));
    vec3 color = gardenAir(albedo * light + gleam, p);
    #ifdef LIGHT_SHAFTS
      // Integrate the pockets of sunlight through the trees and openwork above the path.
      float mist = valeAt(bridgeFrame(cameraPosition));
      if (mist > .0) {
        float reach = min(22.0, length(cameraPosition - p));
        vec3 stride = -view * reach / 16.0;
        float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        vec3 samplePos = cameraPosition + jitter * stride;
        float sunlit = .0;
        for (int j = 0; j < 16; j++) {
          vec2 pixel = (samplePos.xz - samplePos.y * toSun.xz / toSun.y - shadeOrigin) * shadePixels;
          float obstacle = texture2D(gardenShade, pixel / shadeSize).r * 255.0;
          float openSky = smoothstep(-.23, .12, samplePos.y - obstacle / shadeLevels + .5);
          sunlit += openSky * (1.0 - smoothstep(2.5, 8.0, samplePos.y));
          samplePos += stride;
        }
        float scatter = .000139 * reach * mist * sunlit * (.41 + 2.2 * pow(max(.0, dot(-view, toSun)), 3.0));
        color += sunTint * scatter;
      }
    #endif
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const waterVertex = /* glsl */`
  ${viewBounds}
  attribute vec2 flow;
  varying vec2 vUV, vFlow;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vUV = uv;
    vFlow = flow;
    gl_Position = heritageView() ? projectionMatrix * viewMatrix * world : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const waterFragment = /* glsl */`
  ${outdoorAir}
  ${gardenShadeGLSL}
  ${noiseGLSL}
  uniform float time, mirrorWeight;
  uniform sampler2D tDiffuse;
  uniform mat4 textureMatrix;
  varying vec2 vUV, vFlow;
  varying vec3 vWorld;

  float ripple(float phase) {
    return sin(phase) * (1.0 - smoothstep(.6, 2.2, fwidth(phase)));
  }

  vec2 waveSlope(vec2 p) {
    vec2 current = p - time * vec2(.024, .29);
    float bend = noise(vec2(.91, 1.37) * current);
    float wake = noise(current * vec2(2.3, 4.2) + 4.7 * bend);
    float swell = ripple(7.24 * p.y + 2.2 * p.x + 5.2 * bend - 2.29 * time);
    float crossWave = ripple(11.7 * p.x - 4.8 * p.y + 3.6 * bend + 2.56 * time);
    float chop = ripple(28.3 * p.y + 7.1 * p.x + 5.7 * wake - 4.26 * time);
    float wind = ripple(48.6 * p.x + 31.8 * p.y + 7.9 * wake + 5.43 * time);
    return vec2(.019 * crossWave + .008 * wind + .006 * chop,
      .022 * swell - .006 * crossWave + .016 * chop + .007 * wind) * (.51 + .88 * wake);
  }

  void main() {
    vec2 ahead = normalize(vFlow), across = vec2(ahead.y, -ahead.x);
    float x = 9.0 * vUV.x, s = vUV.y;
    vec2 slope = waveSlope(vec2(x, s));
    vec2 disturbance = slope.y * ahead + slope.x * across;
    vec3 n = normalize(vec3(disturbance.x, 1.0, disturbance.y));
    vec3 view = normalize(cameraPosition - vWorld);
    vec3 ray = reflect(-view, n);
    float fresnel = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.3);
    float shore = dot(ray.xz, across), edge = min(vUV.x, 1.0 - vUV.x);
    float fetch = 8.8 * (shore > 0.0 ? 1.0 - vUV.x : vUV.x) / max(.05, abs(shore));
    float altitude = max(0.0, ray.y * fetch);
    float along = s + .77 * fetch * dot(ray.xz, ahead);
    float plants = noise(vec2(along * .69, shore > 0.0 ? 5.9 : 1.4));
    vec3 reflection = mix(vec3(.19, .23, .17), vec3(.39, .33, .22),
      (1.0 - smoothstep(.19, .83, altitude)) * (.63 + .37 * plants));
    float sky = smoothstep(.85, 2.2 + 3.9 * plants, altitude);
    reflection = mix(reflection, horizonAir(ray) * vec3(.59, .66, .72), sky);
    if (mirrorWeight > .0) {
      vec3 hit = vWorld + 5.3 * ray;
      vec4 projected = textureMatrix * vec4(hit.x, -hit.z, hit.y - waterline, 1.0);
      vec2 uv = projected.xy / max(.001, projected.w);
      vec2 border = min(uv, 1.0 - uv);
      float coverage = smoothstep(.001, .035, min(border.x, border.y));
      reflection = mix(reflection, texture2D(tDiffuse, clamp(uv, .0, 1.0)).rgb, mirrorWeight * coverage);
    }
    vec3 body = mix(vec3(.022, .086, .086), vec3(.069, .144, .107), 1.0 - smoothstep(.0, .22, edge));
    float shade = sunBlocked(vWorld, vec3(0.0, 1.0, 0.0));
    body *= (1.0 - .57 * shade) * (.84 + .31 * noise(vWorld.xz * .58) + 3.7 * disturbance.x);
    vec3 color = mix(body, reflection, .089 + .87 * fresnel);
    float glint = max(0.0, dot(ray, toSun));
    color += sunTint * (.13 * pow(glint, 54.0) + 5.5 * pow(glint, 1080.0)) * (1.0 - shade);
    color += vec3(.091, .102, .067) * (1.0 - smoothstep(.004, .021, edge))
      * smoothstep(.50, .89, noise(vec2((s - .29 * time) * 2.6, x * 1.2)));
    gl_FragColor = vec4(gardenAir(color, vWorld), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function heritageMaterials(scene: SceneFile, channel: THREE.BufferGeometry, high: boolean) {
  const shade = { value: null as THREE.DataTexture | null };
  const air = { ...airUniforms(scene), waterline: { value: waterline }, gardenShade: shade };
  const sunEnergy = { value: scene.sun.intensity };
  const time = { value: 0 }, gateLift = { value: 0 };
  const atlas = leafAtlas(scene.seed ^ 0x351b427a);
  const solid = new THREE.ShaderMaterial({
    name: 'Heritage / weathered lime, iron and foliage',
    defines: high ? { LIGHT_SHAFTS: 1 } : {},
    vertexColors: true, vertexShader: solidVertex, fragmentShader: solidFragment,
    uniforms: { ...air, sunEnergy, gateLift, lights: { value: starfallLanterns.map(p => new THREE.Vector3(...p)) } },
  });
  const sprays = new THREE.ShaderMaterial({
    name: 'Heritage / leaf sprays',
    vertexColors: true, vertexShader: solidVertex, fragmentShader: sprayFragment,
    side: THREE.DoubleSide, defines: { SPRAYS: 1 },
    uniforms: { ...air, sunEnergy, time, leafAtlas: { value: atlas } },
  });
  // Reflector expects a local XY surface. Keep the curved banks and flow in world coordinates.
  const water = new Reflector(channel.translate(0, -waterline, 0).rotateX(Math.PI / 2), {
    textureWidth: high ? 768 : 320, textureHeight: high ? 432 : 180, multisample: 0, clipBias: .0002,
    shader: {
      name: 'Heritage / advected canal ripples',
      vertexShader: waterVertex, fragmentShader: waterFragment,
      uniforms: { tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null } },
    },
  });
  water.name = 'Heritage / flowing canal';
  water.rotation.x = -Math.PI / 2;
  water.position.y = waterline;
  const flow = { value: 0 }, mirrorWeight = { value: 0 };
  Object.assign((water.material as THREE.ShaderMaterial).uniforms, air, { time: flow, mirrorWeight });
  let reflect = true;
  const mirror = water.onBeforeRender;
  water.onBeforeRender = function (...args) {
    const [renderer, , camera] = args;
    const { x, z } = camera.position;
    const east = z < baths.near ? gallery.right : baths.right;
    // Blend in the live quay reflection near the glass. Never recurse through either indoor mirror.
    mirrorWeight.value = reflect && !renderer.getRenderTarget() && z >= gallery.near
      ? THREE.MathUtils.smoothstep(Math.max(x - east, z - baths.far), -1.45, .12) : 0;
    if (mirrorWeight.value > 0) mirror.apply(this, args);
  };
  return {
    solid, sprays, water, shade, atlas,
    update(windTime: number, waterTime: number, reflections: boolean, travel: number) {
      time.value = windTime;
      gateLift.value = bridgeDoor.height * travel;
      flow.value = waterTime;
      reflect = reflections;
    },
  };
}
