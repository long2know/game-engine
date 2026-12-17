import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Studio } from '../art';
import { ashWater } from '../ash';
import { lightDirection } from '../daylight';

type Basin = 'river' | { eddies: THREE.DataTexture; half: number; straight: number; radius: number };

const shallows = /* glsl */`
  uniform sampler2D eddies;
  uniform vec3 basinShape;
  vec4 field(vec2 p) { return texture2D(eddies, (p + .5) / 128.); }

  vec3 poolFloor(vec3 eye, vec3 normal, vec2 chop, float t) {
    float rim = length(max(abs(local) - basinShape.xy, vec2(.0))) / basinShape.z;
    float depth = .64 - .46 * smoothstep(.78, 1., rim);
    vec3 ray = refract(-eye, normal, .751);
    vec2 bed = world.xz + ray.xz * depth / max(.35, -ray.y);
    vec4 stone = field(1.61 * bed);
    vec4 grit = field(27.2 * bed + .72 * stone.xy);
    vec2 focus = field(7.3 * bed + 1.84 * chop + stone.ba - vec2(.36, .67) * t).rg;
    float spread = abs(focus.x - focus.y);
    float pixel = length(fwidth(bed));
    float line = (1. - smoothstep(.006, .076 + .77 * pixel, spread)) * (1. - smoothstep(.02, .095, pixel));
    float sunlit = smoothstep(-4., 1.8, local.x + .36 * (local.y - 13.) + 1.4 * stone.g);
    vec3 mineral = mix(vec3(.059, .218, .218), vec3(.158, .245, .171), .59 * stone.b + .32 * grit.r);
    mineral *= .53 + .45 * grit.b + .34 * stone.r + .25 * grit.a;
    mineral += vec3(.224, .314, .268) * line * (.29 + 1.07 * grit.g) * sunlit;
    return mineral * (.63 + .37 * sunlit) * (1. - .57 * smoothstep(.957, .989, rim));
  }
`;

// Keep one moving surface for the entire river, not a reflection pass per bend.
export function flowingWater(s: Studio, shape: THREE.BufferGeometry, y: number, basin: Basin, hdr: boolean) {
  const river = basin === 'river';
  const shader = {
    name: river ? 'Tevere / current' : 'Trevi / Aqua Virgo',
    uniforms: {
      time: { value: 0 }, rearView: { value: false }, color: { value: null }, textureMatrix: { value: new THREE.Matrix4() },
      tDiffuse: { value: null }, sun: { value: lightDirection }, outbreak: { value: false }, dusk: { value: false },
    },
    vertexShader: /* glsl */`
      varying vec4 mirror;
      varying vec3 world;
      varying vec2 local;
      uniform mat4 textureMatrix;
      void main() {
        local = vec2(position.x, -position.y);
        mirror = textureMatrix * vec4(position, 1.0);
        world = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec4 mirror;
      varying vec3 world;
      varying vec2 local;
      uniform float time;
      uniform bool rearView, outbreak, dusk;
      uniform vec3 sun;
      uniform sampler2D tDiffuse;
      ${river ? '' : shallows}
      void main() {
        vec3 view = normalize(cameraPosition - world);
        ${river ? `
        vec2 q = world.xz * .63;
        float t = time * .82;
        float u = dot(q, vec2(3.26, 2.13)) + .41 * sin(q.y * 7.0 - t);
        float v = dot(q, vec2(-.67, 7.22)) + .39 * cos(q.x * 4.3 + 3.2 * t);
        vec2 slope = vec2(.031 * cos(u + 1.9*t) + .026 * sin(v - t),
          .032 * sin(1.87*u + t) - .035 * cos(1.73*v - 1.36*t));
        slope += .012 * sin(6.1 * vec2(v, u) + 2.7 * t) * (1.0 - smoothstep(.17, .45, fwidth(v)));
        ` : `
        float t = time * 1.36;
        vec4 waves = field(world.xz * 3.37 + vec2(.64, -1.07) * t);
        vec4 chop = field(world.xz * vec2(12.6, 17.4) + 1.73 * waves.xy + vec2(1.36, .87) * t);
        vec4 fleck = field(world.xz * 42. + 2.34 * chop.zw - t);
        float landing = length((local - vec2(.0, 10.16)) / vec2(1., .64)) - 4.09;
        float spray = exp(-2.6 * abs(landing)) * smoothstep(9.9, 10.72, local.y);
        vec2 slope = .117 * (waves.zw - .5) + .092 * (chop.xy - .5) + .051 * (fleck.ba - .5);
        slope += spray * .118 * cos(27. * landing + 4.7 * chop.xy - 9. * t);
        `}
        vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 reflected = reflect(-view, normal);
        float f = pow(1.0 - clamp(dot(normal, view), .0, 1.0), 4.35);
        float crest = pow(clamp(dot(reflected, sun), .0, 1.0), 208.0);
        vec3 scene = mix(vec3(.41, .32, .21), vec3(.33, .57, .855), smoothstep(.11, .43, reflected.y));
        ${hdr ? `
        if (!rearView) {
          vec2 uv = mirror.xy / max(.001, mirror.w);
          vec2 edge = min(uv, 1.0 - uv);
          vec2 ripple = slope * vec2(.165, .67);
          scene = mix(scene, texture2D(tDiffuse, clamp(uv + ripple, .001, .999)).rgb,
            smoothstep(.0, .057, min(edge.x, edge.y)));
        }
        ` : ''}
        ${river ? `
        vec3 water = mix(vec3(.051, .122, .099), scene, .193 + .63*f);
        ` : `
        vec3 bed = poolFloor(view, normal, chop.xy, t);
        vec3 water = mix(bed, scene, .049 + .48*f);
        water += vec3(.74, .86, .89) * spray * smoothstep(.36, .81, .55 * chop.b + .45 * fleck.r);
        `}
        if (!dusk) water += crest * vec3(4.36, 3.92, 2.96);
        gl_FragColor = vec4(water, 1.0);
        ${ashWater}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  };
  const surface = hdr ? new Reflector(shape, { textureWidth: 640, textureHeight: 360, clipBias: .00015, multisample: 0, shader })
    : new THREE.Mesh(shape, new THREE.ShaderMaterial(shader));
  surface.name = shader.name;
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = y;
  s.root.add(surface);
  const uniforms = (surface.material as THREE.ShaderMaterial).uniforms;
  if (surface instanceof Reflector) {
    // A reflection can see another body of water. Only the primary eye
    // needs a planar pass: never reflect a second copy of the entire city.
    surface.camera.userData.rearView = true;
    const reflect = surface.onBeforeRender;
    surface.onBeforeRender = function (...args) {
      uniforms.rearView.value = args[2].userData.rearView === true;
      if (!uniforms.rearView.value) reflect.apply(this, args);
    };
  }
  // Reflector clones its uniforms. Bind the actual spillway texture after that clone.
  if (!river) {
    uniforms.eddies = { value: basin.eddies };
    uniforms.basinShape = { value: new THREE.Vector3(basin.half, basin.straight, basin.radius) };
  }
  return (seconds: number) => { uniforms.time.value = seconds; };
}
