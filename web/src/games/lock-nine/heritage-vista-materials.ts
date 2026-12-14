import * as THREE from 'three';
import { airGLSL, airUniforms } from '../../atmosphere-air';
import type { SceneFile } from '../../scene';
import { baths, gallery } from './heritage-layout';

export const waterline = -.28;
export const crossing = {
  x: 22.1, z: 33.7, angle: .84, halfWidth: 1.17,
  span: 7.14, spring: .045, rise: 2.52,
  length: 10.05, crown: 3.23, fall: 2.75,
};

const viewBounds = /* glsl */`
  bool heritageView() {
    // The intake and its basin reflector never draw the addition.
    return cameraPosition.z > ${gallery.near.toFixed(2)} && cameraPosition.z < ${(baths.far + .3).toFixed(2)}
      && cameraPosition.x > ${(baths.left - .3).toFixed(2)} && cameraPosition.x < ${(baths.right + .2).toFixed(2)}
      && cameraPosition.y > -3.1 && cameraPosition.y < 7.0;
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

  vec3 gardenAir(vec3 color, vec3 point) {
    vec3 path = point - cameraPosition;
    float travel = max(length(path), .0001), interior = travel;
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
    float depth = outside * density + .52 * max(0.0, outside - 22.0);
    vec3 light = exp(-vec3(.024, .022, .020) * depth);
    vec3 scattered = horizonAir(ray) * vec3(.37, .39, .41);
    return light * color + (1.0 - light) * scattered;
  }
`;

const solidVertex = /* glsl */`
  ${viewBounds}
  attribute float finish;
  varying vec3 vWorld, vNormal, vTint;
  varying float vFinish;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = mat3(modelMatrix) * normal;
    vTint = color;
    vFinish = finish;
    gl_Position = heritageView() ? projectionMatrix * viewMatrix * world : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const solidFragment = /* glsl */`
  ${outdoorAir}
  ${noiseGLSL}
  uniform float sunEnergy;
  varying vec3 vWorld, vNormal, vTint;
  varying float vFinish;

  void main() {
    vec3 p = vWorld, n = normalize(vNormal), albedo = vTint;
    vec2 wall = vec2(abs(n.z) > .71 ? p.x : p.z, p.y);
    vec2 q = abs(n.y) > .68 ? p.xz : wall;
    float grain = noise(10.0 * q), blotch = noise(q * vec2(1.9, 2.9));
    float detail = 1.0 - smoothstep(.055, .23, length(fwidth(q)));
    if (vFinish > .5 && vFinish < 2.5) {
      float mineral = noise(3.8 * (q + vec2(.23, .0) * sin(4.7 * q.y)));
      float pores = noise(q * vec2(39.2, 34.8));
      float speckle = (1.0 - smoothstep(.009, .04, length(fwidth(q)))) * (.069 * pores - .12 * smoothstep(.62, .83, pores));
      albedo *= .82 + .19 * blotch + (.19 * grain + .09 * mineral) * detail + speckle;
      if (vFinish < 1.5 && abs(n.y) < .68) {
        vec2 grid = q * vec2(1.08, 2.33);
        grid.x += .5 * mod(floor(grid.y), 2.0);
        vec2 edge = min(fract(grid), 1.0 - fract(grid));
        float seam = smoothstep(.012, .041, min(edge.x, edge.y));
        albedo *= 1.0 + detail * (.19 * (hash(floor(grid)) - .5) - .30 * (1.0 - seam));
      }
      float wet = (1.0 - smoothstep(waterline + .05, waterline + .56, p.y)) * (1.0 - abs(n.y));
      albedo *= mix(vec3(1.0), vec3(.50, .64, .54), wet * (.55 + .3 * blotch));
    } else if (vFinish > 2.5 && vFinish < 3.5) {
      float gravel = hash(floor(p.xz * 29.0));
      albedo *= .75 + .25 * blotch + detail * (.28 * grain + .18 * gravel);
    } else if (vFinish > 3.5 && vFinish < 4.5) {
      vec2 leaves = p.xz * 7.3 + p.y * vec2(3.5, -4.7);
      float tufts = noise(leaves), spray = noise(leaves * 2.19 + vec2(2.6, 9.0));
      albedo *= (.74 + .30 * tufts + .14 * detail * spray)
        * mix(vec3(.94, 1.02, .92), vec3(1.13, 1.01, .86), smoothstep(.40, .78, tufts));
    } else if (vFinish > 4.5) {
      float tiles = 1.0 - smoothstep(.018, .10, fract(q.x * 5.1));
      albedo *= .87 + .26 * blotch - .25 * detail * tiles;
    }
    float up = .5 + .5 * n.y;
    vec3 ambient = mix(vec3(.34, .29, .20), .68 * airTint, up);
    float ndl = dot(n, toSun);
    float leafGlow = vFinish > 3.5 && vFinish < 4.5 ? .24 * max(0.0, -ndl) : 0.0;
    vec3 daylight = ambient + sunTint * sunEnergy * (.31 * max(0.0, ndl) + .18 * leafGlow);
    gl_FragColor = vec4(gardenAir(albedo * daylight, p), 1.0);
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
  ${noiseGLSL}
  uniform float time;
  uniform vec4 bridge, arch;
  uniform vec3 deck;
  varying vec2 vUV, vFlow;
  varying vec3 vWorld;

  float ripple(float phase) {
    return sin(phase) * (1.0 - smoothstep(.6, 2.2, fwidth(phase)));
  }

  float bridgeShade(vec3 point, vec3 ray) {
    vec2 axis = bridge.zw, side = vec2(-axis.y, axis.x);
    vec2 p = point.xz - bridge.xy;
    float v = dot(ray.xz, side), s = dot(p, side);
    if (abs(v) < .0001) return 0.0;
    float t = ((s < 0.0 ? -arch.w : arch.w) - s) / v;
    vec2 hit = p + t * ray.xz;
    float u = abs(dot(hit, axis));
    float y = point.y + t * ray.y;
    float intrados = arch.y + arch.z * sqrt(max(0.0, 1.0 - pow(u / arch.x, 2.0)));
    float top = deck.x - deck.y * pow(u / deck.z, 1.72) + .17;
    return step(0.0, t) * (1.0 - smoothstep(deck.z - .10, deck.z + .10, u))
      * smoothstep(intrados - .11, intrados + .12, y) * (1.0 - smoothstep(top - .14, top + .13, y));
  }

  void main() {
    vec2 ahead = normalize(vFlow), across = vec2(ahead.y, -ahead.x);
    float x = 9.0 * vUV.x, s = vUV.y;
    float drift = s - .57 * time;
    float broad = ripple(2.8 * drift + .92 * sin(1.36 * x + .19 * s));
    float shear = ripple(5.3 * drift - 1.47 * x + .68 * sin(1.17 * x + .38 * s));
    float chop = ripple(10.7 * s + 3.18 * x - 2.1 * time);
    vec2 disturbance = (.046 * broad + .023 * shear) * ahead + (.034 * shear + .013 * chop) * across;
    vec3 view = normalize(cameraPosition - vWorld);
    vec3 ray = reflect(-view, normalize(vec3(disturbance.x, 1.0, disturbance.y)));
    float fresnel = pow(1.0 - max(0.0, view.y), 4.3);
    float shore = dot(ray.xz, across), edge = min(vUV.x, 1.0 - vUV.x);
    float fetch = 8.8 * (shore > 0.0 ? 1.0 - vUV.x : vUV.x) / max(.05, abs(shore));
    float altitude = max(0.0, ray.y * fetch);
    float along = s + .77 * fetch * dot(ray.xz, ahead);
    float plants = noise(vec2(along * .69, shore > 0.0 ? 5.9 : 1.4));
    vec3 reflection = mix(vec3(.19, .23, .17), vec3(.39, .33, .22),
      (1.0 - smoothstep(.19, .83, altitude)) * (.63 + .37 * plants));
    float sky = smoothstep(.85, 2.2 + 3.9 * plants, altitude);
    reflection = mix(reflection, horizonAir(ray) * vec3(.59, .66, .72), sky);
    reflection = mix(reflection, vec3(.31, .23, .144) * (.81 + .19 * shear),
      .88 * bridgeShade(vWorld, ray));
    vec3 body = mix(vec3(.047, .134, .111), vec3(.095, .178, .132), 1.0 - smoothstep(.0, .22, edge));
    vec3 color = mix(body, reflection, .28 + .67 * fresnel);
    float glint = pow(max(0.0, dot(ray, toSun)), 23.0);
    color += sunTint * .27 * glint + vec3(.042, .072, .077) * (broad + .44 * chop);
    color += vec3(.091, .102, .067) * (1.0 - smoothstep(.004, .021, edge))
      * smoothstep(.50, .89, noise(vec2(drift * 2.6, x * 1.2)));
    gl_FragColor = vec4(gardenAir(color, vWorld), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function heritageMaterials(scene: SceneFile) {
  const air = airUniforms(scene);
  const solid = new THREE.ShaderMaterial({
    name: 'Heritage / weathered lime, iron and foliage',
    vertexColors: true, vertexShader: solidVertex, fragmentShader: solidFragment,
    uniforms: { ...air, waterline: { value: waterline }, sunEnergy: { value: scene.sun.intensity } },
  });
  const time = { value: 0 };
  const c = crossing;
  const water = new THREE.ShaderMaterial({
    name: 'Heritage / advected canal ripples',
    vertexShader: waterVertex, fragmentShader: waterFragment,
    uniforms: {
      ...air, waterline: { value: waterline }, time,
      bridge: { value: new THREE.Vector4(c.x, c.z, Math.cos(c.angle), Math.sin(c.angle)) },
      arch: { value: new THREE.Vector4(c.span, c.spring, c.rise, c.halfWidth) },
      deck: { value: new THREE.Vector3(c.crown, c.fall, c.length) },
    },
  });
  return { solid, water, time };
}
