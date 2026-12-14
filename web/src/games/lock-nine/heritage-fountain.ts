import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import { bowl, fountain } from './heritage-gardens';

const vertex = /* glsl */`
  varying vec3 vLocal, vEye, vNormal;
  varying vec2 vUV;
  void main() {
    vLocal = position;
    vEye = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = mat3(modelMatrix) * normal;
    vUV = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */`
  uniform vec3 sun;
  uniform float time;
  varying vec3 vLocal, vEye, vNormal;
  varying vec2 vUV;
  void main() {
    vec3 view = normalize(vEye);
    #ifdef STREAM
      float rim = pow(1.0 - clamp(dot(view, normalize(vNormal)), 0.0, 1.0), 2.0);
      float bead = .5 + .5 * sin(vUV.x * 47.0 - time * 31.0 + 1.2 * sin(17.0 * vUV.x - time * 12.0));
      float glint = pow(max(.0, dot(normalize(vNormal), normalize(sun + view))), 18.0);
      gl_FragColor = vec4(mix(vec3(.05, .15, .149), vec3(1.4, 1.6, 1.46), .65 * rim + .35 * bead) + 2.6 * glint,
        .56 + .25 * rim + .17 * bead);
    #else
      vec2 p = vLocal.xz;
      vec2 slope = .026 * cos(vec2(17.0, 21.0) * p + vec2(-1.8, 1.6) * time);
      float foam = 0.0;
      for (int i = 0; i < 5; i++) {
        float a = float(i) * 1.256637;
        vec2 offset = p - .538 * vec2(cos(a), sin(a));
        float r = length(offset);
        float pulse = 46.0 * r - 10.0 * time + a;
        slope += .19 * exp(-4.1 * r) * cos(pulse) * offset / max(.025, r);
        float spray = sin(164.0 * offset.x + 94.0 * offset.y + pulse + 2.6 * cos(231.0 * offset.x
          + 176.0 * offset.y - time * 8.0) + 1.4 * sin(263.0 * offset.y - .6 * pulse));
        foam += (1.0 - smoothstep(.012, .104, r)) * (.37 + .19 * sin(pulse) + .67 * smoothstep(.28, .88, spray));
      }
      vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
      vec3 sky = reflect(-view, n);
      float fresnel = .025 + .93 * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.3);
      vec3 ray = refract(-view, n, 1.0 / 1.333);
      vec2 bed = p + ray.xz * ${(bowl.water - bowl.floor).toFixed(3)} / max(.05, -ray.y);
      vec2 tile = bed * 13.0, seam = abs(fract(tile) - .5);
      float grain = fract(sin(dot(floor(tile), vec2(17.71, 42.29))) * 1053.2);
      float joint = smoothstep(.417, .494, max(seam.x, seam.y)) * (1.0 - smoothstep(.1, .7, length(fwidth(tile))));
      float band = abs(length(bed) - .826);
      vec3 glaze = mix(vec3(.023, .172, .143), vec3(.25, .32, .18), 1.0 - smoothstep(.049, .075, band));
      glaze *= (.71 + .59 * grain - .34 * joint) * (.9 + 1.84 * length(slope));
      float nozzle = length(bed + clamp(-dot(bed, sun.xz), .0, .55) * sun.xz);
      glaze *= .29 + .71 * smoothstep(.095, .226, nozzle);
      vec3 air = mix(vec3(.086, .105, .056), vec3(.45, .69, .89), smoothstep(.06, .37, sky.y));
      vec3 water = mix(glaze, air, fresnel) * (.48 + .52 * smoothstep(.0, .18, ${bowl.inner} - length(p)));
      float glint = pow(max(0.0, dot(sky, sun)), 248.0);
      gl_FragColor = vec4(water + .71 * foam + vec3(1.0, .86, .6) * 3.8 * glint, 1.0);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function addCourtFountain(parent: THREE.Group, sun: THREE.Vector3) {
  const pool = new THREE.Group();
  pool.position.set(...fountain);
  const time = { value: 0 };
  const common = { uniforms: { time, sun: { value: sun } }, vertexShader: vertex, fragmentShader: fragment };
  const water = new THREE.Mesh(new THREE.CircleGeometry(bowl.inner + .005, 48).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ ...common, name: 'Garden Court / fountain surface' }));
  water.position.y = bowl.water;
  pool.add(water);
  const stream = new THREE.ShaderMaterial({
    ...common, name: 'Garden Court / fountain arcs', defines: { STREAM: 1 }, transparent: true, depthWrite: false,
  });
  const jets = new DressingBatch();
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * .4;
    const point = (r: number, y: number) => new THREE.Vector3(r * Math.cos(angle), y, r * Math.sin(angle));
    const curve = new THREE.QuadraticBezierCurve3(point(.098, .84), point(.318, .96), point(.538, bowl.water - .008));
    jets.add(stream, new THREE.TubeGeometry(curve, 18, .012, 8));
  }
  jets.finish(pool, 'Garden Court / falling water');
  parent.add(pool);
  return (seconds: number) => { time.value = seconds; };
}
