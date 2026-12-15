import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { GardenSeed, shoot } from './heritage-vista-foliage';
import { type Planting, surface, type VistaMesh } from './heritage-vista-mesh';
import { at, dial, floor, nave, sides, starfallLanterns } from './starfall-architecture-layout';

// Each ridge folds back around the court. The nearest one breaks into
// ledges at the cascade; the higher peaks are separated by bands of mist.
function ridgeLine(mesh: VistaMesh, layer: number, high: boolean) {
  const segments = high ? 320 : 152, rows = high ? 18 : 10;
  const vertices: number[] = [], faces: number[] = [];
  const radius = [25, 39, 60][layer];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    for (let i = 0; i <= segments; i++) {
      const a = -1.78 + 3.48 * i / segments, theta = a * (8 + layer) + 9.1 * layer;
      const ridge = 1 - Math.abs(Math.sin(theta * .66 + .37 * Math.sin(theta * 1.7)));
      const jag = Math.sin(theta * 3.61 + .53 * t) + .51 * Math.sin(theta * 9.74 - t);
      const saddle = .71 + .22 * Math.cos(theta * .41) + .105 * Math.sin(theta * .73);
      const taper = 1 - THREE.MathUtils.smoothstep(Math.abs(a), 1.22, 1.68);
      const top = (saddle + .26 * ridge + .037 * jag + .014 * Math.sin(16.73 * theta + 3.6)) * [10, 19, 31][layer] * taper;
      const r = radius + (t - .54) * 10 + 1.31 * jag + 1.5 * Math.cos(theta + 2 * t)
        + .9 * Math.cos(19 * t + .68 * theta) - 1.67 * ridge;
      const y = -1.7 + t * (top + 1.7) + .52 * Math.sin(theta * 3.7 + t * 9.23) * Math.sin(t * Math.PI);
      const reach = Math.max(19.6, r);
      vertices.push(...at(29 + reach * Math.cos(a), y, reach * Math.sin(a)));
      if (row && i) {
        const k = row * (segments + 1) + i, previous = k - segments - 1;
        faces.push(previous - 1, previous, k - 1, k - 1, previous, k);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  mesh.add(g, [0x697775, 0x65757e, 0x627087][layer], surface.crag, .103);
}

function fir(mesh: VistaMesh, plants: Planting, base: Vec3, height: number) {
  const [x, y, z] = base;
  const lean = plants.between(-.47, .47);
  mesh.stem(base, [x + lean, y + height * .9, z], .017 * height, .024, 0x40352c, 6, surface.bark);
  const vertices: number[] = [], faces: number[] = [];
  const sectors = 11;
  const tint = plants.pick([0x264443, 0x345952, 0x375344, 0x364948]);
  for (let i = 0; i < 7; i++) {
    const top = i / 9 + .34, bottom = top - .31, r = height * .17 * (1.17 - top);
    const start = vertices.length / 3;
    vertices.push(x + lean * top, y + top * height, z);
    for (let k = 0; k < sectors; k++) {
      const a = k * 2 * Math.PI / sectors + i * 2.4;
      const w = r * plants.between(.62, 1.12);
      const h = bottom + plants.between(-.045, .051);
      vertices.push(x + lean * h + w * Math.cos(a), y + h * height, z + w * Math.sin(a));
      faces.push(start, start + (k + 1) % sectors + 1, start + k + 1);
      const reach = r * .61;
      const tip: Vec3 = [x + lean * h + reach * Math.cos(a), y + (h + .115) * height, z + reach * Math.sin(a)];
      const length = (.14 - .012 * i) * height;
      plants.sprays.add(tip, 1.21 * r, length, a, -.94 + i * .14, k % 2 ? 0x568068 : tint, shoot.needle);
      if (i < 6) plants.sprays.add(tip, .81 * r, length * .86, a + .19, -.58 + .099 * i, 0x385448, shoot.narrow);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  mesh.add(g, tint, surface.leaf, .32);
}

function bower(mesh: VistaMesh, plants: Planting, u: number, v: number, h: number, copper: boolean) {
  const root = at(u, floor - .23, v), fork = at(u - .35, .46 * h, v);
  const crown = copper ? [0xc07330, 0xe5a43a, 0xaa542c, 0xf0ba57] : [0xad5970, 0xd58494, 0xeeb8ab, 0xf6cfbd];
  mesh.stem(root, fork, .056 * h, .032 * h, 0x544239, 11, surface.bark);
  for (let j = 0; j < 10; j++) {
    const a = j * 2.4 + v;
    const r = h * plants.between(.18, .46);
    const branch = at(u + r * .7 * Math.cos(a), h * plants.between(.54, .79), v + r * .65 * Math.sin(a));
    mesh.stem(fork, branch, .206, .095, 0x574032, 7, surface.bark);
    for (let i = 0; i < 3; i++) {
      const b = a + .29 * (i - 1);
      const leaf = at(u + r * Math.cos(b), h * plants.between(.73, 1.05), v + r * Math.sin(b));
      mesh.stem(branch, leaf, .094, .031, 0x684637, 5, surface.bark);
      const tint = plants.pick(crown);
      plants.tuft(mesh, leaf, 1.28, plants.between(.62, 1.23), tint, shoot.broad, 12);
      for (let k = 0; k < 6; k++) {
        const t = k * 2.4, d = plants.between(.36, 1.49);
        const tip: Vec3 = [leaf[0] + d * Math.cos(t), leaf[1] - .09 * k, leaf[2] + d * Math.sin(t)];
        mesh.clump(tip, [.67, .28, .58], plants.pick(crown), a + t, surface.leaf, 0);
        plants.sprays.add(tip, d, plants.between(.65, 1.42), t, plants.between(-1.4, .61), tint, shoot.broad);
      }
    }
  }
}

export function dressVale(mesh: VistaMesh, ridge: VistaMesh, plants: Planting, high: boolean) {
  for (let layer = 0; layer < 3; layer++) ridgeLine(ridge, layer, high);
  for (const side of sides) {
    for (let i = 0; i < 37; i++) {
      const u = plants.between(18.3, 53.6), v = side * plants.between(12.8, 22.5);
      const h = plants.between(5.4, 12.7) + Math.abs(v) * .27;
      if (side < 0 && Math.abs(u - 29) < 6 && v > -15.5) continue;
      fir(mesh, plants, at(u, .25, v), h);
    }
    for (let i = 0; i < 9; i++) {
      const u = 16.9 + 3.24 * i;
      if (side < 0 && Math.abs(u - 29) < 5.15) continue;
      const base = at(u, .46, side * plants.between(12.16, 13.15));
      plants.shrubs(mesh, ...base, 2.24, 1.32, plants.between(.92, 2.21), 8);
    }
  }
  for (let i = 0; i < 25; i++) {
    const v = plants.between(-13, 13);
    fir(mesh, plants, at(plants.between(45.7, 53.2), .38, v), plants.between(5.3, 13.3) + .36 * Math.abs(v));
  }
  bower(mesh, plants, 21.65, 12.6, 9.4, false);
  bower(mesh, plants, 20.1, -12.8, 10.7, true);
  bower(mesh, plants, 36.94, -12.26, 9.75, false);
  bower(mesh, plants, 37.57, 12.61, 11.53, true);
  bower(mesh, plants, 45.8, 4.9, 10.4, true);
}

const fireflyVertex = /* glsl */`
  uniform float seconds;
  attribute vec2 seed;
  varying vec3 tint;
  varying float glow, lamp;
  void main() {
    lamp = step(1.5, seed.y);
    vec3 p = position;
    float a = seed.x + seconds * (.43 + .41 * seed.y);
    if (lamp < .5) {
      p += vec3(.43 * sin(a + p.z), .29 * cos(a * .61) + .182 * sin(a * 1.62),
        .51 * sin(a * .794 + p.x));
    }
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    float depth = max(.01, -view.z);
    float flicker = .5 + .5 * sin(a * 2.6 + .64 * cos(a * 4.1));
    glow = mix(.13 + .87 * flicker * flicker, .64, lamp);
    glow *= smoothstep(.41, 1.25, depth) * (1.0 - smoothstep(13.0, 32.0 + lamp * 18.0, depth));
    gl_PointSize = clamp(mix(102.0 + 82.0 * seed.y, 440.0 * seed.y, lamp) / depth, 2.0, mix(32.0, 135.0, lamp));
    tint = color;
    gl_Position = glow > .0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const fireflyFragment = /* glsl */`
  varying vec3 tint;
  varying float glow, lamp;
  void main() {
    vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
    float d = dot(p, p);
    float halo = exp(-5.7 * d) * .26 + exp(-22.0 * d) * .37;
    float core = .98 * exp(-255.0 * d) + .17 * exp(-127.0 * min(p.x, p.y) - 8.0 * d);
    gl_FragColor = vec4(tint * 1.82, (halo + core * (1.0 - .67 * lamp)) * glow);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function starfallLights(parent: THREE.Group, seed: number, high: boolean) {
  const random = new GardenSeed(seed ^ 0x193d353b);
  const positions: number[] = [], colors: number[] = [], phases: number[] = [];
  const add = (point: Vec3, color: number, size: number) => {
    positions.push(...point);
    colors.push(...new THREE.Color(color).toArray());
    phases.push(random.between(0, Math.PI * 2), size);
  };
  for (const point of starfallLanterns) add(point, 0xffb044, 2);
  add(at(nave, 5.45, 0), 0x7bffeb, 3.7);
  add(at(dial.u, dial.top + 1.5, 0), 0x68fbe2, 2.8);
  for (let i = 0; i < (high ? 354 : 180); i++) {
    const u = random.between(9.3, 44), v = random.between(-1, 1) * THREE.MathUtils.clamp(u - 10, 1, 10);
    const y = random.between(1.15, 1.77) + 3.21 * random.between(0, 1) ** 2;
    add(at(u, y, v), random.pick([0x86ffe2, 0xf7e78b, 0xffda70, 0xd6ffa6]), random.between(.11, 1));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(phases, 2));
  const seconds = { value: 0 };
  const lights = new THREE.Points(geometry, new THREE.ShaderMaterial({
    name: 'Starfall / lantern bloom and fireflies',
    uniforms: { seconds }, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexShader: fireflyVertex, fragmentShader: fireflyFragment,
  }));
  lights.name = 'Starfall / light garden';
  parent.add(lights);
  return (time: number) => { seconds.value = time; };
}
