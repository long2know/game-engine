import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { crossing } from './heritage-gardens';
import { GardenSeed } from './heritage-vista-foliage';

export const poolLevel = 1.51;

const project = /* glsl */`
  vLight = exp(-.028 * max(length(mv.xyz) - 10.0, 0.0));
  gl_Position = cameraPosition.z > 7.6 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
`;

const liquid = /* glsl */`
  uniform float time;
  uniform sampler2D eddies;
  varying float vLight;
  vec2 field(vec2 p) { return texture2D(eddies, (p + .5) / 128.0).rg; }
  void shade(vec3 radiance, float alpha) {
    gl_FragColor = vec4(mix(vec3(.12, .29, .31), radiance, vLight), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const veilVertex = /* glsl */`
  uniform float time;
  attribute vec4 stream;
  varying float vLight;
  varying vec4 vFlow;
  varying vec2 vUV;
  varying vec3 vEye;
  void main() {
    vUV = uv;
    float lane = (uv.x - .5) * stream.x + stream.z;
    float transit = uv.y * stream.y - time;
    float swell = .008 + .067 * uv.y * uv.y;
    vec3 p = position;
    p.x += swell * (sin(7.2 * transit + stream.z) + .47 * sin(16.0 * transit + 3.4 * lane));
    p.z += swell * sin(19.3 * transit + lane * 6.4);
    vFlow = vec4(lane, transit, stream.z, stream.w);
    vEye = (cameraPosition - (modelMatrix * vec4(p, 1.0)).xyz) * mat3(modelMatrix);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    ${project}
  }
`;

const veilFragment = /* glsl */`
  ${liquid}
  varying vec4 vFlow;
  varying vec2 vUV;
  varying vec3 vEye;
  void main() {
    float t = vFlow.y, drop = max(vUV.y, 0.0);
    vec2 fold = field(vec2(4.7 * vFlow.x, 2.2 * t + vFlow.z));
    float x = vFlow.x + (.039 + .087 * drop) * (fold.x - .5);
    vec2 braid = field(vec2(18.0 * x, 4.1 * t));
    vec2 silk = field(vec2(64.0 * x + braid.x, 11.3 * t));
    float filaments = .44 * braid.y + .31 * silk.x + .25 * fold.y;
    float froth = smoothstep(.38, .79, filaments);
    #ifdef DETAIL
      vec2 fleck = field(vec2(122.0 * x, 31.0 * t + silk.y));
      froth += .31 * smoothstep(.66, .9, fleck.x) * braid.y;
    #endif
    float edge = abs(vUV.x * 2.0 - 1.0);
    float coverage = 1.0 - smoothstep(.48, 1.0, edge + .55 * (.5 - filaments));
    float lace = smoothstep(.08, .6, .68 * braid.x + .32 * silk.y);
    float crest = 1.0 - smoothstep(.01, .29, abs(vUV.y));
    float spray = smoothstep(.77, 1.0, drop);
    float glancing = pow(1.0 - abs(normalize(vEye).z), 2.0);
    vec3 under = mix(vec3(.018, .178, .31), vec3(.081, .61, .67), fold.x);
    under = mix(under, vec3(.39, .46, .86), glancing * .72);
    vec3 pearl = mix(vec3(.54, .92, 1.04), vec3(1.37, 1.58, 1.53), braid.x);
    vec3 color = mix(under, pearl, clamp(.8 * froth + .25 * crest + .41 * spray, 0.0, 1.0));
    color += vec3(.9, 1.02, 1.25) * smoothstep(.71, .94, .59 * silk.y + .41 * braid.x) * froth;
    shade(color, coverage * vFlow.w * (.25 + .72 * lace));
  }
`;

const poolVertex = /* glsl */`
  varying float vLight;
  varying vec3 vEye;
  varying vec2 vPoint;
  void main() {
    vPoint = position.xz - vec2(29.0, -8.62);
    vEye = (cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz) * mat3(modelMatrix);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    ${project}
  }
`;

const poolFragment = /* glsl */`
  ${liquid}
  varying vec3 vEye;
  varying vec2 vPoint;

  vec2 wave(vec2 offset, float phase) {
    float r = length(offset);
    return offset * cos(phase + 16.7 * r) / (.08 + r + r * r);
  }

  void main() {
    vec2 p = vPoint, left = p + vec2(2.19, -.38), right = p - vec2(1.92, .08);
    float front = min(3.23 - p.y, min(4.61 - abs(p.x), .707 * (6.73 - abs(p.x) - p.y)));
    float reach = length(vec2(max(abs(p.x - .08) - .86, 0.0), p.y));
    float impact = min(reach, min(length(left) + .16, length(right) + .27));
    vec2 wind = field(p * 2.8 - time * vec2(.32, .77));
    vec2 chop = field(p * vec2(9.1, 13.2) + 1.81 * wind + time * vec2(.74, -1.53));
    float phase = 3.74 * wind.x - time * 8.4;
    vec2 slope = .128 * wave(p, phase) + .087 * wave(left, phase * 1.23) + .071 * wave(right, phase * .87);
    slope += .046 * (chop - .5) + .057 * (wind - .5);
    vec3 n = normalize(vec3(slope.x, 1.0, slope.y)), eye = normalize(vEye);

    // Refract into a shallow mineral bed. The two moving fields focus into thin, pearly ridges.
    float depth = .22 + .41 * smoothstep(.0, 1.43, front);
    vec3 ray = refract(-eye, n, .75);
    vec2 bed = p + ray.xz * depth / max(-ray.y, .12);
    vec2 grain = field(3.1 * bed);
    vec2 caustic = field(5.41 * bed + 2.0 * wind + grain - time * .31);
    float line = abs(caustic.x - caustic.y);
    float focus = 1.0 - smoothstep(.012, .112, line);
    vec3 shell = .5 + .5 * cos(vec3(3.32, 0.0, 1.15) + 4.61 * grain.x + 1.98 * wind.y + 2.6 * dot(eye, n));
    vec3 color = mix(vec3(.012, .132, .206), vec3(.027, .417, .37), .46 * grain.y + .56 * (1.0 - depth));
    color += shell * vec3(.11, .101, .24) + vec3(.078, .216, .19) * focus;
    #ifdef DETAIL
      color *= .83 + .33 * field(bed * 44.0).x;
    #endif

    // Intersect the reflected ray with the raked veil, without rendering the scene a second time.
    vec3 sky = reflect(-eye, n);
    float travel = max(0.0, p.y) / max(.045, -sky.z - .26 * sky.y);
    vec2 hit = vec2(p.x, 0.0) + travel * sky.xy;
    float curtain = 1.0 - smoothstep(.72, 1.68, abs(hit.x - .24 + .057 * hit.y) + .7 * (wind.y - .5));
    curtain *= smoothstep(.0, .32, p.y) * (1.0 - smoothstep(5.7, 6.6, hit.y));
    vec3 reflected = mix(vec3(.038, .109, .151), vec3(.36, .53, .81), smoothstep(.24, .77, sky.y));
    reflected = mix(reflected, vec3(.38, .83, 1.04) * (.47 + .89 * chop.y), curtain);
    float fresnel = pow(1.0 - clamp(dot(eye, n), 0.0, 1.0), 3.7);
    color = mix(color, reflected, .13 + .73 * fresnel);
    color *= (.38 + .62 * smoothstep(.0, .49, front)) * (.46 + .54 * smoothstep(-1.72, -.4, p.y));

    float ripple = cos(impact * 21.2 + phase + 1.9 * chop.x);
    float crest = smoothstep(.82, .997, ripple) * smoothstep(.27, .75, chop.y);
    vec2 froth = field(33.0 * p + 3.7 * chop - time * vec2(1.93, 4.26));
    float foam = 1.0 - smoothstep(.09, .73, impact + .47 * (chop.y - .5) + .25 * (froth.x - .5));
    foam += .62 * crest * (1.0 - smoothstep(.3, 1.7, impact));
    color += vec3(.15, .28, .33) * crest + vec3(.97, 1.01, 1.23) * smoothstep(.79, .92, .56 * chop.x + .44 * froth.y);
    shade(mix(color, vec3(.72, 1.14, 1.25) * (.69 + .65 * froth.y), min(1.0, foam)), 1.0);
  }
`;

const sprayVertex = /* glsl */`
  uniform float time;
  attribute vec3 source;
  attribute vec4 seed;
  varying float vLight;
  varying vec2 vDisc;
  varying vec3 vPuff;
  void main() {
    bool mist = seed.w < .5;
    float age = fract(seed.x + time * (mist ? .26 + .19 * seed.y : 1.32 + 1.17 * seed.y));
    vec3 p = source;
    vec2 size;
    if (mist) {
      p.x += age * (1.52 * seed.z - .57) + .14 * sin(5.14 * age + seed.x);
      p.z += age * .63;
      p.y += age * (.51 + .86 * seed.z);
      size = (.38 + .79 * age) * vec2(1.17, .82);
    } else {
      p.xz += age * vec2(1.83 * seed.z - .93, .09 + .85 * seed.x);
      p.y += (.81 + 1.78 * seed.y) * age * (1.0 - age);
      size = (.009 + .016 * seed.x) * vec2(.76, 1.0 + 2.27 * abs(age - .5));
    }
    vPuff = vec3(age, seed.y, seed.w);
    vDisc = position.xy;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    mv.xy += position.xy * size;
    ${project}
  }
`;

const sprayFragment = /* glsl */`
  ${liquid}
  varying vec2 vDisc;
  varying vec3 vPuff;
  void main() {
    float age = vPuff.x;
    float alpha = (1.0 - smoothstep(.02, 1.0, dot(vDisc, vDisc))) * smoothstep(.0, .11, age)
      * (1.0 - smoothstep(.43, 1.0, age));
    if (vPuff.z < .5) {
      vec2 drift = field(vDisc * 2.1 + 46.0 * vPuff.y - age * 2.7);
      float tuft = field(vDisc * 4.6 + 1.8 * drift + age * 2.1).x;
      shade(vec3(.62, .93, 1.14), alpha * (.05 + .34 * drift.x * tuft));
    } else {
      shade(vec3(1.2, 1.55, 1.67), alpha * .86);
    }
  }
`;

function veils(high: boolean) {
  const pos: number[] = [], flow: number[] = [], uv: number[] = [], index: number[] = [];
  // Rows are evenly spaced in flight time, not height, so the folds accelerate under gravity.
  const sheet = (width: number, [u, y, v]: Vec3, [x, h, z]: Vec3, strength: number) => {
    const cols = Math.max(3, Math.ceil(width * (high ? 9 : 5))), rows = high ? 25 : 14;
    const seed = u * 2.54 + v * 8.6, seconds = Math.sqrt(2 * (y - h) / 9.81);
    for (let j = -1; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const t = j < 0 ? -.32 : j / rows, fall = Math.max(t, 0), f = i / cols - .5;
      const dx = width * f * (1 - .19 * Math.sin(Math.PI * fall) + .17 * fall * fall);
      const wrinkle = Math.sin(13.4 * dx + seed);
      const a = pos.length / 3;
      pos.push(u + (x - u) * t + dx, y - (y - h + .07) * fall * (.036 + .964 * fall)
        + .036 * wrinkle - .16 * f * f, v + (z - v) * t + .059 * wrinkle - .39 * f * f);
      flow.push(width, seconds, seed, strength);
      uv.push(i / cols, t);
      if (j < rows && i < cols) index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
    }
  };
  sheet(3.1, [29, 7.7, -10.46], [29.09, poolLevel, -8.79], .84);
  sheet(.71, [27.76, 7.66, -10.43], [27.24, 4.54, -9.56], .98);
  sheet(.63, [30.22, 7.68, -10.41], [30.94, poolLevel, -8.53], .87);
  sheet(1.21, [28.58, 7.69, -10.37], [29.27, poolLevel, -8.41], .79);
  sheet(.38, [29.83, 7.69, -10.38], [30.18, poolLevel, -8.23], .64);
  sheet(.32, [28.27, 7.71, -10.34], [27.92, poolLevel, -8.57], .76);
  sheet(1.07, [27.15, 4.63, -9.55], [26.77, poolLevel, -8.33], .94);
  sheet(.42, [27.51, 4.63, -9.54], [27.32, poolLevel, -8.09], .85);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('stream', new THREE.Float32BufferAttribute(flow, 4));
  g.setIndex(index);
  return g;
}

function spindrift(random: GardenSeed, high: boolean) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const source: number[] = [], seed: number[] = [];
  const count = high ? 256 : 120;
  for (let i = 0; i < count; i++) {
    const [x, y, z, r] = i % 8 === 0 ? [27.22, 4.58, -9.51, .41] :
      i % 4 === 1 ? [26.81, poolLevel, -8.24, .56] : i % 8 === 2 ? [30.94, poolLevel, -8.49, .36] :
        [29.12, poolLevel, -8.62, 1.14];
    source.push(x + random.between(-r, r), y, z + random.between(.025, .35));
    seed.push(random.between(0, 1), random.between(0, 1), random.between(0, 1), i < count * .2 ? 0 : 1);
  }
  g.setAttribute('source', new THREE.InstancedBufferAttribute(new Float32Array(source), 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
  g.instanceCount = count;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(29, 3.35, -8.6), 5.4);
  return g;
}

export function cascadeFlow(parent: THREE.Group, rim: Vec2[], high: boolean) {
  const random = new GardenSeed(0x8e135e1), pixels = new Uint8Array(128 * 128 * 2);
  for (let i = 0; i < pixels.length; i++) pixels[i] = random.between(0, 256);
  const noise = new THREE.DataTexture(pixels, 128, 128, THREE.RGFormat);
  noise.name = 'Starfall / two-channel eddies';
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = noise.needsUpdate = true;
  const uniforms = { time: { value: 0 }, eddies: { value: noise } };
  const group = new THREE.Group();
  group.position.set(crossing.x, 0, crossing.z);
  group.rotation.y = -crossing.angle;
  const add = (label: string, geometry: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, order: number) => {
    const name = `Starfall / ${label}`;
    const material = new THREE.ShaderMaterial({
      name, vertexShader, fragmentShader, uniforms, defines: high ? { DETAIL: 1 } : {},
      transparent: order > 0, depthWrite: !order, side: THREE.DoubleSide, forceSinglePass: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.renderOrder = order;
    group.add(mesh);
  };
  const water = new THREE.ShapeGeometry(new THREE.Shape(rim.map(([x, z]) => new THREE.Vector2(x, -z))));
  add('opal shallows', water.rotateX(-Math.PI / 2).translate(0, poolLevel, 0), poolVertex, poolFragment, 0);
  add('falling veils', veils(high), veilVertex, veilFragment, 3);
  add('mist and spray', spindrift(random, high), sprayVertex, sprayFragment, 4);
  parent.add(group);
  return (seconds: number) => { uniforms.time.value = seconds; };
}
