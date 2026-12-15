import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Studio } from '../art';
import { lightDirection } from '../daylight';

// Keep one moving surface for the entire river, not a reflection pass per bend.
export function flowingWater(s: Studio, shape: THREE.BufferGeometry, y: number, river: boolean, hdr: boolean) {
  const shader = {
    name: river ? 'Tevere / current' : 'Trevi / Aqua Virgo',
    uniforms: {
      time: { value: 0 }, color: { value: null }, textureMatrix: { value: new THREE.Matrix4() },
      tDiffuse: { value: null }, sun: { value: lightDirection },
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
      uniform vec3 sun;
      uniform sampler2D tDiffuse;
      void main() {
        const bool river = ${river};
        vec2 q = world.xz * (river ? .63 : 1.32);
        float t = time * (river ? .82 : 1.54);
        float u = dot(q, vec2(3.26, 2.13)) + .41 * sin(q.y * 7.0 - t);
        float v = dot(q, vec2(-.67, 7.22)) + .39 * cos(q.x * 4.3 + 3.2 * t);
        vec2 slope = vec2(.031 * cos(u + 1.9*t) + .026 * sin(v - t),
          .032 * sin(1.87*u + t) - .035 * cos(1.73*v - 1.36*t));
        slope += .012 * sin(6.1 * vec2(v, u) + 2.7 * t) * (1.0 - smoothstep(.17, .45, fwidth(v)));
        float landing = length((local - vec2(.0, 10.16)) / vec2(1.0, .65)) - 4.05;
        float spray = river ? .0 : exp(-.87 * abs(landing)) * smoothstep(9.8, 10.3, local.y);
        slope += spray * .153 * cos(27.0 * landing - 9.0 * t);
        vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 view = normalize(cameraPosition - world);
        vec3 reflected = reflect(-view, normal);
        float f = pow(1.0 - clamp(dot(normal, view), .0, 1.0), 4.35);
        float crest = pow(clamp(dot(reflected, sun), .0, 1.0), 208.0);
        vec3 scene = mix(vec3(.41, .32, .21), vec3(.33, .57, .855), smoothstep(.11, .43, reflected.y));
        ${hdr ? `
        vec2 uv = mirror.xy / max(.001, mirror.w);
        vec2 edge = min(uv, 1.0 - uv);
        vec2 ripple = slope * vec2(.165, .67);
        scene = mix(scene, texture2D(tDiffuse, clamp(uv + ripple, .001, .999)).rgb,
          smoothstep(.0, .057, min(edge.x, edge.y)));
        ` : ''}
        float caustic = .5 + .25*cos(2.97*u + 37.0*slope.y) + .25*sin(1.85*v + 43.0*slope.x);
        vec3 bed = river ? vec3(.051, .122, .099) : vec3(.103, .439, .364) * (.78 + .37*caustic + .96*pow(caustic, 7.0));
        vec3 water = mix(bed, scene, (river ? .193 : .074) + .63*f);
        water += vec3(.87, 1.08, 1.19) * spray * (.35 + caustic) + crest * vec3(4.36, 3.92, 2.96);
        gl_FragColor = vec4(water, 1.0);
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
  const time = (surface.material as THREE.ShaderMaterial).uniforms.time;
  return (seconds: number) => { time.value = seconds; };
}
