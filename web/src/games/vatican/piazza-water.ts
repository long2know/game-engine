import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { fountains, sides, up, type Yard } from './piazza-stone';
import { lightDirection } from './daylight';

const { x, z, r } = fountains;
const common = /* glsl */`
  uniform float seconds;
  varying vec3 vP, vEye, vN;
  varying vec2 vTex;
  uniform vec3 sun;
`;

const vertex = /* glsl */`
  vec3 centre(vec3 p) { return vec3(sign(p.x) * ${x.toFixed(5)}, 0., ${z.toFixed(5)}); }
  void main() {
    vec3 p = position - centre(position);
    float t = seconds + 2.37 * sign(position.x);
    vTex = uv;
    vN = normal;
    #ifdef SPILL
      float a = 6.283185 * uv.x;
      float fall = 1. - uv.y;
      float wave = sin(21. * a + 12. * fall - 16. * t) + .62 * cos(13. * a - 9. * t);
      p.xz *= 1. + .014 * wave * fall;
    #endif
    #ifdef JET
      p.y += .065 * sin(t * 6. + p.x * 21.) * sin(3.14159 * uv.x);
    #endif
    #ifdef SPRAY
      float dt = fract(uv.x + t * (.86 + .61 * uv.y));
      float plume = step(4., p.y);
      p.y += dt * (1. - dt) * (1.08 + uv.y * 1.61 + plume * 4.71);
      p.xz += normalize(p.xz) * dt * (.051 + .522 * uv.y + .446 * plume);
      vTex.x = dt;
    #endif
    vP = p;
    vec4 world = modelMatrix * vec4(p + centre(position), 1.);
    vEye = cameraPosition - world.xyz;
    vec4 eye = viewMatrix * world;
    #ifdef SPRAY
      gl_PointSize = clamp((11. + uv.y * 17.) / -eye.z, 1.1, 4.8);
    #endif
    gl_Position = projectionMatrix * eye;
  }
`;

const water = /* glsl */`
  vec4 basin(vec3 view) {
    vec2 p = vP.xz;
    float r = length(p), a = atan(p.x,p.y), small = step(1.,vP.y);
    float lip = mix(3.344,1.761,small), landing = mix(2.491,1.425,small);
    float t = seconds;
    float rings = 43. * r - t * 11. + 1.3 * cos(18. * a + t * 3.);
    float splash = exp(-5.2 * abs(r - landing));
    vec2 slope = .022 * sin(26. * p + vec2(-3.,4.) * t) +
      .019 * cos(19. * p.yx + vec2(1.7,-3.) * t);
    slope += (.034 + .146 * splash) * cos(rings) * p / max(.01, r);
    vec3 n = normalize(vec3(slope.x,1.,slope.y));
    vec2 bed = p + refract(-view,n,.75).xz * .502;
    float veins = .5 + .25 * cos(33. * bed.x + 52. * slope.x) + .25 * cos(27. * bed.y + 47. * slope.y);
    float lit = smoothstep(1.6,1.95,length(p + sun.xz * 2.7));
    vec3 floorLight = mix(vec3(.041,.133,.121),vec3(.115,.318,.301),lit);
    floorLight *= (.69 + .61 * veins + 1.31 * pow(veins,7.)) * (.41 + .59 * smoothstep(.0,.25,lip-r));
    vec3 ray = reflect(-view,n);
    vec3 sky = mix(vec3(.819,.736,.597),vec3(.255,.535,.876),smoothstep(.12,.88,ray.y));
    float column = smoothstep(.38,.58,cos(55. * atan(ray.z,ray.x)));
    vec3 horizon = mix(vec3(.165,.129,.094),vec3(.87,.644,.394),column);
    sky = mix(horizon,sky,smoothstep(.149,.24,ray.y));
    float fresnel = .024 + .91 * pow(1. - clamp(dot(view,n),0.,1.),4.1);
    float sparkle = pow(max(0.,dot(ray,normalize(sun))),248.);
    float foam = (.149 + .61 * veins) * splash * (.76 + .24 * sin(6. * rings));
    return vec4(mix(floorLight,sky,fresnel) + foam + vec3(3.8,3.4,2.2) * sparkle,1.);
  }
  // A stream narrower than a pixel contributes its average coverage. That
  // keeps highlights in the distant view without strobing during a walk.
  float strand(float phase) {
    float lit = pow(.5 + .5 * cos(phase),9.);
    return mix(lit,.185, smoothstep(.61,2.97,fwidth(phase)));
  }
  vec4 cascade(vec3 view) {
    float a = 6.283185 * vTex.x, fall = 1. - vTex.y;
    float t = seconds;
    float ripple = sin(46. * a + 97. * fall - 58. * t) + .65 * cos(87. * a + 26. * fall - 18. * t);
    float phase = 114. * a + 2.6 * sin(9. * a) + sin(27. * a) + .19 * ripple;
    float thread = strand(phase) + .66 * strand(2.14 * phase + .78 * ripple);
    float rill = strand(416. * a + 1.19 * sin(31. * fall - 19. * t) + 1.38 * ripple);
    float thin = .57 + .27 * cos(25. * a - .12 * ripple) + .14 * sin(43. * a + .33 * ripple);
    vec3 n = normalize(vN + vec3(cos(phase),ripple,sin(phase)) * .231);
    float rim = pow(1. - clamp(abs(dot(view,n)),0.,1.),2.9);
    float alpha = (.086 + .18 * rim + .16 * (1. - fall) + .32 * thread + .27 * rill) * thin;
    float fleck = .104 + .31 * rim + .48 * thread + .34 * rill + .072 * ripple;
    #ifdef JET
      n = normalize(vN);
      alpha = .53 + .23 * sin(vTex.x * 91. - t * 37.);
      fleck = .46 + .29 * rim + .16 * ripple;
    #endif
    float glint = pow(max(0.,dot(n,normalize(view + sun))),51.);
    vec3 colour = mix(vec3(.023,.067,.063),vec3(.87,1.18,1.26),clamp(fleck,0.,1.));
    return vec4(colour + vec3(3.1,2.66,1.81) * glint,min(.78,alpha + .2 * glint));
  }
  void main() {
    vec3 view = normalize(vEye);
    #ifdef POOL
      gl_FragColor = basin(view);
    #elif defined(SPRAY)
      float edge = 1. - smoothstep(.2,.5,length(gl_PointCoord - .5));
      float alpha = edge * (.18 + vTex.y * .48) * sin(vTex.x * 3.14159);
      gl_FragColor = vec4(1.66,1.79,1.87,alpha);
    #else
      gl_FragColor = cascade(view);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function masonry({ b, m, s }: Yard, side: number) {
  const base: Vec3 = [side * x, 0, z];
  const n = s.high ? 48 : 32;
  b.turned(m.sand, base, up, [[r, 0], [r, .107], [3.583, .169], [3.541, .256],
    [3.433, .257], [3.449, .445], [3.572, .529]], n);
  b.turned(m.grey, base, up, [[3.551, .51], [3.634, .583], [3.638, .677], [3.548, .76],
    [3.336, .761], [3.278, .699], [3.287, .446]], n);
  b.turned(m.rose, base, up, [[1.141, .51], [1.099, .839], [.944, .868], [.907, 1.417],
    [.98, 1.486], [.979, 1.574], [.597, 1.61]], 16);
  const bowl = new THREE.LatheGeometry([[.576, 1.559], [.617, 1.731], [.87, 1.84], [.943, 1.955],
    [1.491, 2.06], [1.702, 2.257], [1.759, 2.397]].map(([r, h]) => new THREE.Vector2(r, h)), 80);
  const pos = bowl.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const flute = .081 * Math.cos(Math.floor(i / 7) * Math.PI / 2) * Math.sin(Math.PI * (i % 7) / 6);
    pos.setY(i, pos.getY(i) - flute);
  }
  bowl.computeVertexNormals();
  b.add(m.pale, bowl, base);
  b.turned(m.grey, base, up, [[1.738, 2.354], [1.882, 2.418], [1.888, 2.522], [1.774, 2.594],
    [1.73, 2.579], [1.661, 2.406]], n);
  b.turned(m.limestone, base, up, [[.471, 2.515], [.475, 2.726], [.341, 2.816], [.227, 3.358],
    [.381, 3.49], [.313, 3.627], [.528, 3.78]], 24);
  b.turned(m.grey, base, up, [[.408, 3.717], [1.043, 3.763], [1.19, 3.872], [1.154, 3.966],
    [.941, 4.091], [.642, 4.176], [.19, 4.208], [.118, 4.26]], n);
  b.turned(m.bronze, base, up, [[.194, 4.19], [.212, 4.289], [.148, 4.346], [0, 4.34]], 12);
  for (let j = 0; j < 8; j++) {
    const a = Math.PI * j / 4;
    const boss: Vec3 = [side * x + .921 * Math.sin(a), 1.181, z + .921 * Math.cos(a)];
    b.add(m.bronze, new THREE.TorusGeometry(.213, .038, 5, 14).scale(1, 1.265, 1).rotateY(a), boss);
    b.add(m.bronze, new THREE.OctahedronGeometry(1, 1).scale(.157, .221, .111).rotateY(a), boss);
  }
  // Six rotated bars exactly fill a dodecagon without blocking its corners.
  for (let j = 0; j < 6; j++) s.solid(`Fontana ${side}/${j}`, [side * x, .385, z],
    [2 * r * Math.cos(Math.PI / 12), .77, 2 * r * Math.sin(Math.PI / 12)], Math.PI * j / 6);
}

export function fountainsAndWater(w: Yard) {
  const { b, s } = w;
  const seconds = { value: 0 };
  const material = (kind: string) => new THREE.ShaderMaterial({
    name: `Fontane / ${kind}`, uniforms: { seconds, sun: { value: lightDirection } }, defines: { [kind]: 1 },
    vertexShader: common + vertex, fragmentShader: common + water,
    transparent: kind !== 'POOL', depthWrite: kind === 'POOL',
    side: kind === 'SPILL' ? THREE.DoubleSide : THREE.FrontSide, forceSinglePass: true,
  });
  const pool = material('POOL'), stream = material('SPILL'), jet = material('JET');
  const drops: number[] = [], cycles: number[] = [];
  for (const side of sides) {
    masonry(w, side);
    const at: Vec3 = [side * x, 0, z];
    const segments = s.high ? 64 : 40;
    for (const [radius, y] of [[3.342, .609], [1.772, 2.567]])
      b.add(pool, new THREE.CircleGeometry(radius, segments).rotateX(-Math.PI / 2), [side * x, y, z]);
    // Equally spaced time samples, rather than equally spaced heights,
    // accelerate the travelling ripples as they pass each lip.
    b.turned(stream, at, up, [[2.499, .593], [2.385, 1.212], [2.263, 1.711], [2.153, 2.101],
      [2.04, 2.379], [1.932, 2.555], [1.814, 2.612], [1.71, 2.564]], segments);
    b.turned(stream, at, up, [[1.438, 2.551], [1.393, 3.046], [1.349, 3.429], [1.302, 3.709],
      [1.252, 3.902], [1.19, 3.978], [.965, 4.117], [.41, 4.214]], segments);
    for (let i = 0; i < 11; i++) {
      const a = i * 2 * Math.PI / 11;
      const p = (r: number, y: number) => new THREE.Vector3(side * x + r * Math.cos(a), y, z + r * Math.sin(a));
      const curve = new THREE.QuadraticBezierCurve3(p(.101, 4.317), p(.594, 6.742 + .381 * Math.sin(2 * a)),
        p(1.383, 2.556));
      b.add(jet, new THREE.TubeGeometry(curve, 19, .019 + .006 * Math.sin(a), 5));
    }
    for (let i = 0; i < (s.high ? 618 : 282); i++) {
      const high = i % 4 === 1, mid = i % 3 === 2, angle = i * 2.39996323;
      const r = high ? .074 : mid ? 1.364 : 2.464;
      drops.push(side * x + r * Math.sin(angle), high ? 4.26 : mid ? 2.576 : .619, z + r * Math.cos(angle));
      cycles.push((i * .7469) % 1, (i * .4213) % 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(drops, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(cycles, 2));
  const spray = new THREE.Points(g, material('SPRAY'));
  spray.name = 'Fountain spray';
  s.root.add(spray);
  return (elapsed: number) => { seconds.value = elapsed; };
}
