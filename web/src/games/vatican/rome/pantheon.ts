import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { half, sheet, turn } from '../basilica-masonry';
import { lightDirection } from '../daylight';
import { sides, up } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { fontana } from './pantheon-fountain';
import { interior } from './pantheon-interior';
import { portico } from './pantheon-portico';
import { arch, brickwork, detail, eye, face, modillion, origin, polar, radius, sector, stone, type Works } from './pantheon-stone';

const drum = 27.76;
const rim = radius + Math.sqrt(radius * radius - eye * eye);

// Along Via della Palombella the surviving wall of the Basilica of Neptune
// adjoins the drum. Its shell frieze breaks off above a recessed exedra.
function southWall(w: Works) {
  const { m, b } = w;
  const f = face(w, [-31.22, 0, 0], -half), r = 3.324, spring = 5.02;
  for (const side of sides) {
    f.box(m.brick, [side * (r + 6.875), 5.65, -2.52], [13.75, 11.3, 5.04], 'south wall');
    f.box(m.brick, [side * 13.518, 5.65, -6.929], [7.11, 11.3, 3.88], 'south return');
    const end = face(w, [-26.782, 0, side * 17.086], side < 0 ? Math.PI : 0);
    for (let k = 0; k < 3; k++) end.panel(m.front, [0, 1536, 768, 512], [0, 1.89 + 3.765 * k, 0], 8.9, 3.77);
    for (let j = 0; j < 3; j++) {
      const x = (5.603 + j * 4.58) * side;
      for (let k = 0; k < 3; k++)
        f.panel(m.front, [0, 1536, 768, 512], [x, 1.89 + 3.765 * k, .02], 4.584, 3.77);
      f.box(m.worn, [x, 3.79, .05], [2.89, 4.094, .119]);
      f.box(m.shadow, [x, 3.79, .119], [2.566, 3.87, .046]);
      f.box(m.brick, [x, 1.707, .215], [2.846, .249, .573]);
      f.box(m.brick, [x, 5.778, .21], [2.846, .168, .494]);
      for (const k of sides) {
        f.box(m.worn, [x + k * 1.368, 3.671, .199], [.178, 4.074, .58]);
        f.panel(m.front, [1680, 976, 368, 560], [x + k * 1.368, 3.675, .495], .177, 4.068);
      }
      f.panel(m.front, [768, 1536, 640, 512], [x, 3.758, .155], 2.553, 3.86);
      arch(face(w, f.toWorld(x, 0, 0), -half), 5.856, 1.299, .286, .184, m.worn);
      if (j === 1) continue;
      f.panel(m.front, j ? [1408, 1536, 640, 192] : [1408, 1728, 640, 320],
        [x, 10.036, .097], 4.583, j ? 1.473 : 2.437);
      f.box(m.stone, [x, 11.283, .105], [4.611, .309, .531]);
    }
  }
  f.box(m.brick, [0, 9.831, -1.518], [2 * r, 2.98, 2.949]);
  f.panel(m.front, [0, 1536, 768, 512], [0, 9.846, .016], 6.656, 2.996);
  f.add(m.brick, sheet(24, 1, (u, v) => [
    -r * Math.cos(u * Math.PI), spring + r * (v + (1 - v) * Math.sin(u * Math.PI)), 0,
  ]));
  arch(f, spring, r, .603, .172, m.worn);
  f.add(m.front, detail(m.front, [0, 1536, 768, 512], sheet(24, 1, (u, v) =>
    [-r * Math.cos(u * Math.PI), v * spring, -r * Math.sin(u * Math.PI)])));
  f.add(m.front, detail(m.front, [768, 1536, 640, 512], sheet(24, 7, (u, v) => [
    -r * Math.cos(u * Math.PI) * Math.cos(v * half), spring + r * Math.sin(v * half),
    -r * Math.sin(u * Math.PI) * Math.cos(v * half),
  ])));
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (i + .5) / 9;
    w.solid('south exedra', f.toWorld(-r * Math.cos(a), 2.5, -r * Math.sin(a)), [1.221, 5, .167], -a);
  }
  const fragment = f.toWorld(7.64, 0, .81);
  b.turned(m.cream, fragment, up, [[.709, 0], [.739, .329], [.557, .49], [.556, 4.75], [0, 4.865]], 14);
  w.solid('column fragment', f.toWorld(7.64, 2.44, .81), [1.354, 4.88, 1.354]);
}

function exterior({ b, m, solid }: Works) {
  // Leave the entire junction with the intermediate block open at ground level.
  for (let i = 0; i < 16; i++) {
    const start = (i - .5) * sector / 2;
    const wall = (upper: boolean, y: number, height: number) => brickwork(m.front, upper, i, (u, v, depth) =>
      polar(start + (1 - u) * sector / 2, drum - depth, y + v * height));
    b.add(m.front, wall(true, 18.375, 10.975));
    if (i < 2 || i === 15) continue;
    b.add(m.front, wall(false, -.05, 18.45));
    for (let j = 0; j < 4; j++) {
      const a = start + (j + .5) * sector / 8;
      solid('drum', polar(a, drum - .467, 14.52), [2.772, 29.04, .93], half - a);
    }
  }
  b.turned(m.stone, origin, up, [[drum, 18.17], [28.035, 18.275], [28.05, 18.518], [drum, 18.612]], 80);
  b.turned(m.shadow, origin, up, [[drum, 28.831], [27.932, 28.889], [27.932, 29.177]], 80);
  b.turned(m.stone, origin, up, [[drum, 28.934], [28.04, 29.277], [28.225, 29.32],
    [28.226, 29.65], [27.476, 29.715]], 80);
  const upper = modillion(.355, .393, .457), lower = modillion(.289, .477, .336);
  for (let i = 0; i < 176; i++) {
    const a = i * turn / 176;
    b.add(m.worn, upper.clone().rotateY(half - a), polar(a, 27.824, 29.051));
    if (i % 8 !== 0) b.add(m.worn, lower.clone().rotateY(half - a), polar(a, 27.81, 18.123));
  }
  const steps: Vec2[] = [[27.52, 29.53]];
  for (let i = 0; i < 7; i++) {
    const height = 30.56 + i * 1.007, r = 27.52 - i * 1.378;
    steps.push([r, height], [r - 1.378, height]);
  }
  b.turned(m.worn, origin, up, steps, 80);
  const outer = radius + 1.55;
  const a = Math.asin((36.36 - radius) / outer), stop = Math.acos(eye / outer);
  const cap = (u: number, v: number, lift = 0) => {
    const angle = a + v * (stop - a);
    return polar(-turn * u, outer * Math.cos(angle), radius + outer * Math.sin(angle) + lift);
  };
  b.add(m.grey, sheet(80, 8, cap));
  for (let i = 0; i < 40; i++) b.add(m.cream, sheet(1, 8, (u, v) => cap(i / 40 + .00145 * u, v, .055)));
}

function dome({ s, m, b }: Works) {
  // The five orders share every outer edge. Model successive returns *into*
  // the shell; the stepped reveals are eccentric when seen from the pavement.
  const levels = [.019, .237, .444, .638, .818, .986];
  const vertices: number[] = [], colors: number[] = [];
  function quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, shade: number) {
    vertices.push(...a, ...b, ...d, ...d, ...b, ...c);
    for (let k = 0; k < 6; k++) colors.push(shade, shade, shade);
  }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 28; i++) {
    const steps = j === 4 ? 3 : 4;
    const tone = .846 + .042 * Math.sin(i + j * 17) + .091 * j;
    function rectangle(edge: number, lower: number, upper: number, recess: number) {
      const p = (u: number, v: number) => {
        const a = (i + u - .5) * turn / 28;
        const lat = levels[j] + v * (levels[j + 1] - levels[j]);
        const r = radius + recess * (1 - j * .08);
        return polar(a, r * Math.cos(lat), radius + r * Math.sin(lat));
      };
      return [p(edge, lower), p(1 - edge, lower), p(1 - edge, 1 - upper), p(edge, 1 - upper)];
    }
    let ring = rectangle(0, 0, 0, 0);
    const profile = (next: Vec3[], depth: number, returnFace: boolean) => {
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        const occlusion = returnFace ? [.94, .637, .237, .544][k] : 1;
        quad(ring[k], ring[n], next[n], next[k], tone * occlusion * (1 - .38 * depth));
      }
      ring = next;
    };
    for (let k = 0; k < steps; k++) {
      const edge = .088 + k * .061, lower = .098 + k * .042, upper = .094 + k * .07;
      profile(rectangle(edge, lower, upper, .211 * k), k / steps, false);
      profile(rectangle(edge + .017, lower + .008, upper + .022, .211 * (k + 1)), k / steps, true);
    }
    quad(ring[0], ring[1], ring[2], ring[3], .667 * tone);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const plaster = s.finish('plaster', '#ddd1bf').clone();
  plaster.vertexColors = true;
  const soffit = new THREE.Mesh(geometry, plaster);
  soffit.name = 'Pantheon / 140 recessed coffers';
  soffit.receiveShadow = soffit.castShadow = true;
  s.root.add(soffit);
  for (const [a, stop, rows] of [[0, levels[0], 1], [levels[5], Math.acos(eye / radius), 6]]) {
    b.add(s.finish('plaster', '#ebdeca'), sheet(28, rows, (u, v) => {
      const lat = a + v * (stop - a);
      return polar((u - .5 / 28) * turn, radius * Math.cos(lat), radius * (1 + Math.sin(lat)));
    }));
  }
  b.turned(m.bronze, origin, up, [[eye + .26, rim + 1.755], [eye, rim + 1.755],
    [eye, rim + .041], [eye + .098, rim - .105], [eye + .389, rim - .085]], 56);
}

function sunshine(s: Studio) {
  const inv = s.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const dir = lightDirection.clone().applyQuaternion(inv);
  const slope = new THREE.Vector2(dir.x, dir.z).divideScalar(dir.y);
  const volume = sheet(72, 1, (u, v) => {
    const dy = (v - 1) * rim;
    return [eye * Math.cos(turn * u) + slope.x * dy, rim + dy, -eye * Math.sin(turn * u) + slope.y * dy];
  });
  // The directional shadow pass supplies the lit patch. Integrate a little
  // scattering along each visible chord of the same slant cylinder.
  const haze = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { slope: { value: slope }, hole: { value: eye }, radius: { value: radius }, outbreak: { value: false },
      dusk: { value: false } },
    vertexShader: /* glsl */`
      varying vec3 p, fromEye;
      void main() {
        p = position;
        fromEye = p - (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec2 slope;
      uniform float hole, radius;
      uniform bool outbreak, dusk;
      varying vec3 p, fromEye;
      void main() {
        if (outbreak || dusk) discard;
        if (length(vec3(p.xz, max(p.y - radius, .0))) > radius) discard;
        vec3 ray = normalize(fromEye);
        vec2 d = ray.xz - slope * ray.y;
        vec2 q = p.xz - slope * (p.y - ${rim.toFixed(4)});
        float chord = clamp(-2. * dot(q, d) / max(.002, dot(d, d)), 0., 23.);
        float soft = smoothstep(.0, .7, chord * length(d) / hole);
        float lit = .72 + .66 * smoothstep(13., 34., p.y);
        gl_FragColor = vec4(1., .843, .629, .011 * chord * soft * lit);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const shaft = new THREE.Mesh(volume, haze);
  shaft.name = 'Pantheon / daylight through the open oculus';
  s.root.add(shaft);
}

export async function buildPantheon(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const w = await stone(s, art);
  await pause?.();
  exterior(w);
  southWall(w);
  portico(w);
  w.b.finish(s.root, 'Pantheon / pronaos and drum');
  await pause?.();
  interior(w);
  await pause?.();
  dome(w);
  sunshine(s);
  w.b.finish(s.root, 'Santa Maria ad Martyres / rotunda');
  await pause?.();
  const water = fontana(w);
  w.b.finish(s.root, 'Piazza della Rotonda / Fontana del Pantheon');
  return water;
}
