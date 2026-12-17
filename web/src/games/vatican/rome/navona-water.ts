import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { ashWater } from '../ash';
import { lightDirection } from '../daylight';
import type { Yard } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { skin, turn } from './navona-carving';

const shared = /* glsl */`
  uniform float time;
  uniform bool outbreak, dusk;
  uniform vec3 sun;
  varying vec2 vUv;
  varying vec3 vEye, vN, vP;
`;

const vertex = /* glsl */`
  void main() {
    vec3 p = position;
    vUv = uv;
    vN = mat3(modelMatrix) * normal;
    vP = p;
    #ifdef MIST
      float f = fract(uv.x + time * (1.45 + .76 * uv.y));
      float a = 263.2 * uv.x;
      p.y += (1. - f) * f * (.26 + uv.y);
      p.xz += f * (.09 + .34 * uv.y) * vec2(cos(a), sin(a));
      vUv.x = f;
    #elif defined(FALL)
      p.xz += uv.y * vec2(.011, .013) * sin(uv.y * 45. - time * 26. + p.z * 9.);
    #endif
    vec4 world = modelMatrix * vec4(p, 1.);
    vEye = cameraPosition - world.xyz;
    vec4 eye = viewMatrix * world;
    #ifdef MIST
      gl_PointSize = clamp((13. + 9. * uv.y) / -eye.z, 1., 4.);
    #endif
    gl_Position = projectionMatrix * eye;
  }
`;

const fragment = /* glsl */`
  uniform sampler2D eddies;

  vec3 pool(vec3 eye) {
    vec2 p = vec2(vUv.x, -vUv.y);
    float r = length(p), central = 1. - step(40., abs(vP.x)), upper = step(.7, vP.y);
    vec2 flow = vec2(.028, -.013) * time;
    vec2 marks = vec2(texture2D(eddies, p * .054 + flow).r, texture2D(eddies, p.yx * .083 - flow).g) - .5;
    vec2 q = p + .57 * marks;
    vec2 phase = mat2(8.31,-12.5,5.24,13.9) * q;
    vec2 ripple = sin(phase + vec2(1.47,-2.75) * time + 1.51 * sin(2.913 * p.yx))
                + .62 * cos(1.741 * phase.yx - time * 4.94 + sin(1.379 * phase));
    vec2 slope = .018 * ripple + .081 * marks;
    vec3 n = normalize(vec3(slope.x, 1., slope.y));
    vec3 ray = reflect(-eye, n);
    float wall = .29 + .31 * smoothstep(.1,.43,cos(31. * atan(ray.x, ray.z) + 2. * n.x));
    vec3 palace = vec3(.57, .34, .19) * wall + vec3(.062, .056, .045);
    vec3 sky = mix(vec3(.92, .84, .72),vec3(.31, .58, .94),smoothstep(.22,.73,ray.y));
    vec3 reflection = mix(palace, sky, smoothstep(.19,.45,ray.y));
    float facing = smoothstep(.57,.96,dot(ray.xz,-p/max(.01,r)));
    reflection = mix(reflection, vec3(.24,.21,.157) + .37 * marks.x, facing * (.62 + central * .21));
    vec2 bed = q + refract(-eye,n,.75).xz * .47;
    float caustic = .5 + .25 * sin(16. * bed.x + ripple.x + 4.3 * bed.y) + .25 * sin(17. * bed.y + 2.1 * ripple.y);
    float radius = length(p * vec2(.789 + .091 * central, 1.));
    float recess = mix(mix(4.37, .51, upper), 3.08, central);
    float rim = mix(mix(6.841, 4.061, upper), 7.3, central);
    float shade = .35 + .65 * smoothstep(recess - .21, recess + 1.25, radius);
    shade *= .6 + .4 * smoothstep(.0,.65,rim - radius);
    vec3 tint = mix(vec3(.129,.255,.211), vec3(.041,.234,.219), central);
    vec3 floorLight = tint * (.71 + .37 * caustic + .69 * pow(caustic, 9.)) * shade;
    float flash = pow(max(.0, dot(ray, sun)), 272.);
    float f = .029 + .84 * pow(1. - clamp(dot(n,eye),.0,1.), 4.);
    return mix(floorLight, reflection, f) + vec3(4.6, 3.8, 2.6) * flash;
  }
  void main() {
    vec3 eye = normalize(vEye);
    #ifdef MIST
      float edge = 1. - smoothstep(.19,.5,length(gl_PointCoord - .5));
      gl_FragColor = vec4(1.35,1.51,1.54,edge * .62 * sin(3.14159 * vUv.x));
    #elif defined(FOAM)
      vec2 p = 2. * vUv - 1.;
      float r = length(p), wave = 31. * r - 11. * time;
      float bubbles = sin(61. * p.x + wave) * sin(59. * p.y - wave);
      float foam = .45 + .21 * cos(wave + bubbles) + .13 * bubbles;
      gl_FragColor = vec4(.83,1.36,1.48,foam * (1. - smoothstep(.09,.97,r)));
    #elif defined(FALL)
      vec3 n = normalize(vN);
      float a = 6.283185 * vUv.x, phase = 51. * vUv.y - 26. * time;
      float chop = cos(3. * a + phase) + sin(2. * phase + 13. * a);
      float cut = 22. * a + 3.1 * sin(7. * a) + chop * .53;
      float filament = mix(pow(.5 + .5 * sin(cut), 4.), .271, smoothstep(.9,3.,fwidth(cut)));
      float edge = 1. - abs(dot(n,eye));
      float strength = .28 + .41 * filament + .24 * edge + .11 * chop;
      float flash = pow(max(0., dot(n,normalize(eye + sun))), 26.);
      gl_FragColor = vec4(mix(vec3(.049,.153,.153),vec3(1.47,1.77,1.8),strength) + flash,
        .25 + .53 * strength);
    #else
      gl_FragColor = vec4(pool(eye), 1.);
    #endif
    ${ashWater}
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function aqueduct({ s, b }: Yard, art: CommonSurfaces) {
  const time = { value: 0 };
  const water = (kind: string) => new THREE.ShaderMaterial({
    name: `Acqua Vergine / ${kind}`, defines: { [kind]: 1 },
    uniforms: { time, sun: { value: lightDirection }, eddies: { value: art.plaster }, outbreak: { value: false }, dusk: { value: false } },
    transparent: kind !== 'POOL', depthWrite: kind === 'POOL',
    vertexShader: shared + vertex, fragmentShader: shared + fragment,
  });
  const pool = water('POOL'), falling = water('FALL'), foam = water('FOAM');
  const positions: number[] = [], seeds: number[] = [];

  function fill(x: number, y: number, plan: Vec2[], ratio: number) {
    const outline = new THREE.Shape(plan.map(([u, v]) => new THREE.Vector2(u * ratio, -v * ratio)));
    b.add(pool, new THREE.ShapeGeometry(outline).rotateX(-Math.PI / 2), [x, y, 0]);
  }

  function spill(from: Vec3, to: Vec3, rise: number, width: number) {
    const [x, y, z] = from;
    const dx = to[0] - x, dy = to[1] - y, dz = to[2] - z, run = Math.hypot(dx, dz);
    const large = width > .1, n = large ? 10 : 5;
    const jet = skin(11, n, (i, u) => {
      const t = i / 10, pitch = Math.atan2(dy + rise * (1 - 2 * t), run);
      const r = width * (1 - .28 * t), w = r * Math.sin(turn * u), d = Math.min(r, .061) * Math.cos(turn * u);
      return [x + dx * t + (dz * w + dx * d * Math.sin(pitch)) / run,
        y + t * (dy + rise * (1 - t)) - d * Math.cos(pitch),
        z + dz * t + (dz * d * Math.sin(pitch) - dx * w) / run];
    }, true);
    b.add(falling, jet);
    const r = .39 + width * 1.63;
    b.add(foam, new THREE.CircleGeometry(r, 14).rotateX(-Math.PI / 2), [to[0], to[1] + .008, to[2]]);
    for (let j = 0; j < (s.high ? 42 : 17) * (large ? 3 : 1); j++) {
      const a = 2.399963 * j, d = Math.sqrt((j * .7236) % 1) * r * .46;
      positions.push(to[0] + d * Math.sin(a), to[1], to[2] + d * Math.cos(a));
      seeds.push((positions.length * .27679) % 1, (positions.length * .34687) % 1);
    }
  }

  function start() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(seeds, 2));
    const droplets = new THREE.Points(g, water('MIST'));
    droplets.name = 'Piazza Navona / spray';
    s.root.add(droplets);
    return (seconds: number) => { time.value = seconds; };
  }
  return { fill, spill, start };
}

export type Water = ReturnType<typeof aqueduct>;
