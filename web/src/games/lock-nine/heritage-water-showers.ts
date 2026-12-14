import * as THREE from 'three';
import { showers } from './heritage-layout';

const sensorX = -10.63, sensorHalfWidth = .61;
const dropCount = 87;

export function showerAt(x: number, z: number) {
  return x < sensorX
    ? showers.findIndex(({ head }) => z >= head[2] - sensorHalfWidth && z <= head[2] + sensorHalfWidth)
    : -1;
}

const fallGLSL = /* glsl */`
  uniform float phase, height, calm;
  const float gravity = 9.81;
  float fallTime(float distance, float speed) {
    return 2.0 * distance / (speed + sqrt(speed * speed + 2.0 * gravity * distance));
  }
`;

const streamVertex = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  ${fallGLSL}
  attribute vec4 nozzle;
  varying vec2 vStream;
  varying float vTravel, vSeed;

  void main() {
    float fall = position.y * (height - .009);
    vec2 radial = vec2(cos(nozzle.x), sin(nozzle.x));
    float time = fallTime(fall, 2.28 + .54 * nozzle.w);
    vec2 path = radial * (nozzle.y + time * nozzle.z);
    path += vec2(.11, .0) * time;
    path += mix(.009, .002, calm) * position.y * vec2(sin(29.0 * time - 8.0 * phase + nozzle.x),
      sin(37.0 * time - 7.3 * phase + nozzle.x * 2.0));
    vec4 view = modelViewMatrix * vec4(path.x, -fall, path.y, 1.0);
    view.x += position.x * (.0037 + .0055 * position.y) * (.8 + .4 * nozzle.w);
    vStream = position.xy;
    vTravel = time;
    vSeed = nozzle.w;
    gl_Position = projectionMatrix * view;
    #include <logdepthbuf_vertex>
  }
`;

const streamFragment = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float phase, calm;
  varying vec2 vStream;
  varying float vTravel, vSeed;

  void main() {
    #include <logdepthbuf_fragment>
    float edge = 1.0 - smoothstep(.32, 1.0, abs(vStream.x));
    float core = exp(-12.0 * vStream.x * vStream.x);
    float cycle = fract(12.0 * (vTravel - phase) + 7.31 * vSeed);
    float bead = smoothstep(.04, .27, cycle) * (1.0 - smoothstep(.44, .86, cycle));
    bead *= smoothstep(.07, .27, vStream.y);
    float base = .12 * edge + .19 * core;
    float intensity = (base + core * mix(.31, .18, calm) * bead) * mix(1.0, .72, vStream.y);
    gl_FragColor = vec4(mix(vec3(.30, .44, .49), vec3(.76, .87, .84), core), intensity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const dropVertex = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  ${fallGLSL}
  attribute vec4 dropSeed;
  varying vec2 vDrop;
  varying float vFade, vSpark;

  void main() {
    float angle = PI2 * dropSeed.x;
    vec2 axis = vec2(cos(angle), sin(angle));
    float age = fract(phase * (.98 + .84 * dropSeed.y) + dropSeed.z);
    float size = mix(.004, .010, dropSeed.y);
    vec2 p;
    float y, stretch;
    if (dropSeed.w < .5) {
      float speed = mix(2.16, 3.2, dropSeed.y);
      float t = fallTime(height - .014, speed) * age;
      y = -(speed * t + .5 * gravity * t * t);
      p = (.077 * dropSeed.y + t * (.18 + .55 * dropSeed.z)) * axis + vec2(.12, 0.0) * t;
      stretch = 1.8 + 2.5 * age;
    } else {
      float launch = .78 + 1.05 * dropSeed.y;
      float t = age * 2.0 * launch / gravity;
      y = .013 - height + launch * t - .5 * gravity * t * t;
      p = (.12 + .245 * dropSeed.z + (.23 + .20 * dropSeed.y) * t) * axis + vec2(.047, 0.0);
      stretch = 1.0 + .5 * dropSeed.y;
    }
    vec4 view = modelViewMatrix * vec4(p.x, y, p.y, 1.0);
    view.xy += size * position.xy * vec2(1.0, stretch);
    vDrop = position.xy;
    vFade = smoothstep(0.0, .12, age) * (1.0 - smoothstep(.76, 1.0, age));
    vSpark = dropSeed.y;
    gl_Position = projectionMatrix * view;
    #include <logdepthbuf_vertex>
  }
`;

const dropFragment = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float calm;
  varying vec2 vDrop;
  varying float vFade, vSpark;

  void main() {
    #include <logdepthbuf_fragment>
    float body = 1.0 - smoothstep(.22, 1.0, dot(vDrop, vDrop));
    float glint = exp(-7.0 * length(vDrop - vec2(-.21, .29)));
    vec3 pearl = mix(vec3(.25, .42, .48), vec3(.94, 1.03, .94), glint + .31 * vSpark);
    gl_FragColor = vec4(pearl, vFade * body * (.38 + mix(.49, .24, calm) * glint));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const filmVertex = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vFilm;
  void main() {
    vFilm = 2.0 * uv - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

const filmFragment = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float phase;
  varying vec2 vFilm;

  float impact(vec2 p, float age) {
    float r = length(p);
    return (1.0 - smoothstep(.014, .069, abs(r - .42 * age))) *
      smoothstep(.0, .15, age) * (1.0 - age);
  }

  void main() {
    #include <logdepthbuf_fragment>
    float d = length(vFilm);
    float theta = atan(vFilm.y, vFilm.x + .00001);
    float edge = d + .042 * sin(theta * 5.0) + .043 * sin(theta * 9.0 + .4);
    float wet = 1.0 - smoothstep(.45, .90, edge);
    float ripple = min(1.0, 1.6 * (impact(vFilm - vec2(.21, -.09), fract(1.91 * phase + .37)) +
      impact(vFilm - vec2(-.31, .22), fract(2.46 * phase + .53)) +
      impact(vFilm - vec2(.06, .34), fract(2.17 * phase + .83))));
    gl_FragColor = vec4(mix(vec3(.028, .047, .044), vec3(.51, .67, .68), ripple), wet * (.24 + .27 * ripple));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function instancedStrip(rows: number, height: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  const positions: number[] = [], indices: number[] = [];
  for (let i = 0; i <= rows; i++) {
    positions.push(-1, i / rows, 0, 1, i / rows, 0);
    const a = i * 2;
    if (i < rows) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -height / 2, 0), Math.hypot(height / 2, .61));
  return geometry;
}

export function createShowers(world: THREE.Scene) {
  const effects = showers.map(({ head }, index) => {
    const group = new THREE.Group();
    group.name = `Heritage bath / shower ${index + 1} water`;
    const height = head[1] - .035;
    group.position.set(head[0], height, head[2]);
    group.visible = false;
    world.add(group);
    const phase = { value: 0 };
    const calm = { value: 0 };
    const surface = (name: string, vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({
      name, vertexShader, fragmentShader, uniforms: { phase, calm, height: { value: height } },
      side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    });

    const streamGeometry = instancedStrip(14, height);
    const nozzle: number[] = [];
    for (const [count, radius, fan] of [[1, 0, .025], [7, .044, .38], [15, .091, .69]]) {
      for (let i = 0; i < count; i++) {
        const seed = THREE.MathUtils.euclideanModulo((i + count + index) * .61803398875, 1);
        nozzle.push(2 * Math.PI * i / count + radius * 9, radius, fan * (.89 + .22 * seed), seed);
      }
    }
    streamGeometry.setAttribute('nozzle', new THREE.InstancedBufferAttribute(new Float32Array(nozzle), 4));
    streamGeometry.instanceCount = nozzle.length / 4;
    const stream = new THREE.Mesh(streamGeometry, surface('Shower / water jets', streamVertex, streamFragment));
    stream.renderOrder = 5;

    const dropGeometry = instancedStrip(1, height);
    dropGeometry.setAttribute('position',
      new THREE.Float32BufferAttribute([-1, 1, 0, 1, 1, 0, -1, -1, 0, 1, -1, 0], 3));
    const samples = new Float32Array(dropCount * 4);
    for (let i = 0; i < dropCount; i++) {
      const seed = i + 1 + index * dropCount;
      samples.set([seed * .61803398875 % 1, seed * .41421356237 % 1, seed * .23606797750 % 1, Number(i % 3 === 0)], i * 4);
    }
    dropGeometry.setAttribute('dropSeed', new THREE.InstancedBufferAttribute(samples, 4));
    dropGeometry.instanceCount = dropCount;
    const drops = new THREE.Mesh(dropGeometry, surface('Shower / pearl droplets', dropVertex, dropFragment));
    drops.renderOrder = 6;

    const film = new THREE.Mesh(new THREE.PlaneGeometry(1.11, 1.11),
      surface('Shower / floor impacts', filmVertex, filmFragment));
    film.rotation.x = -Math.PI / 2;
    film.position.set(.047, .006 - height, 0);
    film.renderOrder = 4;
    group.add(film, stream, drops);
    return { group, phase, calm };
  });

  return (active: number, time: number, reduced: boolean) => {
    for (const [i, fx] of effects.entries()) {
      fx.group.visible = i === active;
      if (!fx.group.visible) continue;
      fx.phase.value = time;
      fx.calm.value = Number(reduced);
    }
  };
}
