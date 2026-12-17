import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { ashWater } from '../ash';
import { half, sheet, turn } from '../basilica-masonry';
import { lightDirection } from '../daylight';
import { sides, stem, up } from '../piazza-stone';
import { detail, face, polar, sector, type Crop, type Face, type Works } from './pantheon-stone';

const center: Vec3 = [72, 0, 0];
const edge = 2.53, lobe = 1.286, poolHeight = 1.296;
const waterline = 14;

// Della Porta's basin is square with a semicircle let into each side.
// The broad travertine stairs and the water surface use that same outline.
function point(i: number, r: number): Vec2 {
  const j = i % waterline, a = Math.floor(i / waterline) * half;
  const t = (j - 1) * Math.PI / (waterline - 2);
  const x = j === 0 ? -r : -lobe * Math.cos(t), z = j === 0 ? r : r + lobe * Math.sin(t);
  return [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];
}

function basin(w: Works, water: THREE.Material) {
  const { b, m, solid } = w;
  const n = waterline * 4;
  const outline = (profile: Vec2[]) => sheet(n, profile.length - 1, (u, v) => {
    const [r, y] = profile[Math.round(v * (profile.length - 1))];
    const [x, z] = point(Math.round(u * n), edge + r);
    return [x, y, z];
  });
  function footprint(r: number, y: number, step: boolean) {
    const name = step ? 'fountain step' : 'basin lip';
    solid(name, [center[0], y / 2, 0], [2 * r, y, 2 * r], 0, step);
    for (let i = 0; i < 4; i++) {
      const [x, , z] = polar(i * half, r);
      for (let j = 0; j < 4; j++) solid(name, [center[0] + x, y / 2, z],
        [2 * lobe * Math.cos(sector / 2), y, 2 * lobe * Math.sin(sector / 2)], j * sector, step);
    }
  }
  for (let i = 0; i < 4; i++) {
    const offset = (4 - i) * .438, y = .143 * (i + 1);
    b.add(m.stone, outline([[offset, y - .164], [offset, y - .026], [offset - .027, y]]), center);
    b.add(m.stone, outline([[offset - .027, y], [offset - .438, y]]), center);
    footprint(edge + offset, y, true);
  }
  b.add(m.worn, outline([[.086, .56], [.079, .676], [-.061, .784], [-.101, .821]]), center);
  const coping = outline([[-.121, .763], [.018, .842], [.032, .93], [-.034, 1.016],
    [-.03, 1.26], [.053, 1.307], [.091, 1.379], [.054, 1.447], [-.139, 1.46], [-.217, 1.372], [-.21, 1.276]]);
  const uv = coping.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, Math.abs((uv.getX(i) * 8) % 2 - 1));
  b.add(m.fountain, detail(m.fountain, [256, 1152, 512, 384], coping,
    (_, v) => 1.46 + 1.55 * Math.exp(-167 * (v - .71) ** 2), new THREE.Color(.86, .94, 1.12)), center);
  footprint(edge + .066, 1.453, false);
  const contour = Array.from({ length: n }, (_, i) => {
    const [x, z] = point(i, edge - .18);
    return new THREE.Vector2(x, -z);
  });
  b.add(water, new THREE.ShapeGeometry(new THREE.Shape(contour)).rotateX(-half), [center[0], poolHeight, 0]);
}

function pedestal(w: Works) {
  const { b, m } = w;
  for (let i = 0; i < 13; i++) {
    const a = i * turn / 13;
    const rock = new THREE.IcosahedronGeometry(1, 2).scale(.671, .876 + .22 * Math.sin(i * 2), .749)
      .rotateZ(.39 * Math.cos(i)).rotateY(half - a);
    const p = rock.getAttribute('position'), uv = rock.getAttribute('uv');
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      const s = 1 + .2 * Math.cos(21 * x + i) * Math.sin(9 * z - 6 * y + i * 5);
      p.setXYZ(j, s * x, y * s + .12 * Math.cos(13 * x + i), z * s);
      uv.setXY(j, .5 + .42 * (z * Math.cos(a) - x * Math.sin(a)), .5 + y * .42);
    }
    rock.computeVertexNormals();
    const [x, , z] = polar(a, 1.427 + .093 * Math.sin(i * 3));
    b.add(m.fountain, detail(m.fountain, [1047, 1228, 489, 308], rock, (_, v) => .42 + 1.02 * v),
      [center[0] + x, 1.938 + .139 * Math.cos(i * 4), z]);
  }
  // The pedestal flares at the feet of the dolphins and recedes under the stepped cap.
  const plinth = [[1.44, 2.09], [1.44, 2.84], [1.54, 2.96], [1.55, 3.088], [1.41, 3.16],
    [1.174, 3.887], [1.076, 4.702], [1.091, 5.287], [1.226, 5.341], [1.229, 5.414],
    [1.317, 5.49], [1.336, 5.54], [1.313, 5.597], [1.416, 5.664], [1.416, 5.748],
    [1.358, 5.772], [.91, 5.772], [.843, 5.862], [.784, 5.913], [.767, 6.012],
    [.682, 6.067], [.685, 6.176], [.647, 6.192], [.646, 6.255], [0, 6.255]];
  b.add(m.pale, new THREE.LatheGeometry(plinth.map(([r, y]) => new THREE.Vector2(r * Math.SQRT2, y)), 4, sector), center);
}

function obelisk(w: Works) {
  const { b, m } = w;
  for (let j = 0; j < 4; j++) {
    const f = face(w, center, j * half);
    const side = sheet(1, 12, (u, v) => {
      const width = 1.207 - .317 * v;
      return [width * (u - .5), 6.241 + v * 5.72, width * .5];
    });
    f.add(m.fountain, detail(m.fountain, [0, 0, 256, 1536], side,
      (_, v) => .86 + .14 * Math.sin(24 * v + j), new THREE.Color(.88, 1.15, 1.51)));
  }
  b.add(m.porphyry, new THREE.ConeGeometry(.636, .62, 4).rotateY(sector), [center[0], 12.271, 0]);
  b.cylinder(m.bronze, [center[0], 13.482, 0], .052, 2.076, up, 8);
  b.box(m.bronze, [center[0], 14.066, 0], [.923, .11, .092], 0, half);
  for (const y of [12.55, 13.375, 14.465])
    b.add(m.brass, new THREE.IcosahedronGeometry(.119), [center[0], y, 0]);
  for (let i = 0; i < 8; i++) {
    const a = i * sector;
    stem(b, m.brass, [center[0], 12.997, 0], [center[0], 12.997 + .398 * Math.cos(a), .398 * Math.sin(a)], .101, .003, 4);
  }
}

function dolphins(f: Face) {
  const { m } = f.w;
  const spine = [[2.53, 2.109, .135], [2.715, 2.041, .344], [3.122, 1.905, .363],
    [3.286, 1.846, .221], [3.669, 1.816, .235], [4.003, 1.856, .26],
    [4.289, 1.748, .149], [4.616, 1.739, .083], [4.866, 1.816, .074]];
  f.add(m.pale, sheet(12, spine.length - 1, (u, v) => {
    const [y, reach, r] = spine[Math.round((spine.length - 1) * v)];
    return [r * Math.sin(u * turn) + .097 * Math.sin(12 * v), y, reach + r * Math.cos(u * turn)];
  }));
  for (const sign of sides) {
    const tail = sheet(10, 6, (u, v) => {
      const ribs = .026 * Math.cos(10 * u * Math.PI);
      return [(u - .5) * (.156 + .258 * v) + sign * (.065 + .176 * v),
        4.704 + .53 * v - .117 * v * Math.cos(Math.PI * u * 2), 1.78 + .162 * Math.sin(Math.PI * v) + ribs];
    });
    f.add(m.pale, tail);
    f.add(m.pale, new THREE.IcosahedronGeometry(1, 1).scale(.167, .086, .377).rotateZ(sign * .41),
      [sign * .29, 2.59, 2.041]);
    f.add(m.shadow, new THREE.IcosahedronGeometry(.085), [sign * .23, 2.944, 2.243]);
    f.add(m.pale, new THREE.IcosahedronGeometry(.065), [sign * .233, 2.958, 2.282]);
    const side = face(f.w, f.toWorld(sign * .214, 0, 1.944), f.yaw + half * sign);
    const veil = sheet(8, 8, (u, v) => [
      (u - .5) * 1.004, 2.589 + 1.573 * v, .138 - .174 * v + .092 * Math.sin(Math.PI * u),
    ]);
    const uv = veil.getAttribute('uv');
    if (sign > 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    side.add(m.fountain, detail(m.fountain, [768, 910, 280, 626], veil));
  }
  f.add(m.pale, new THREE.TorusGeometry(.137, .059, 6, 16).scale(1.32, 1, 1), [0, 2.732, 2.391]);
  f.add(m.shadow, new THREE.CircleGeometry(.126, 16).scale(1.33, 1, 1), [0, 2.732, 2.39]);
}

function mask(f: Face, crest: boolean) {
  const { m } = f.w;
  const panel = sheet(14, 12, (u, v) => {
    const bulge = .129 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
    const z = 1.089 + .312 * (1 - v) ** 3 + (crest ? .142 + bulge : .045);
    return [(u - .5) * (crest ? 1.684 : 2.061), 3.146 + v * (crest ? 2.542 : 2.111), z];
  });
  f.add(m.fountain, detail(m.fountain, crest ? [256, 384, 512, 768] : [256, 0, 512, 384], panel,
    (_, v) => crest ? 1.86 + .36 * Math.sin(v * Math.PI) : 1));
  f.box(m.stone, [0, 1.426, 2.353], [2.065, .386, .741]);
  f.box(m.pale, [0, 1.489, 2.443], [2.235, .16, .86]);
  for (const side of sides) {
    f.add(m.cream, new THREE.IcosahedronGeometry(1, 1).scale(.511, .238, .25).rotateZ(.368 * -side),
      [side * .566, 1.79, 2.308]);
    f.add(m.stone, new THREE.IcosahedronGeometry(1, 1).scale(.269, .242, .281),
      [side * .507, 1.929, 2.449]);
  }
  f.add(m.stone, new THREE.IcosahedronGeometry(1, 1).scale(.394, .524, .379), [0, 2, 2.493]);
  const crop: Crop = crest ? [768, 0, 768, 450] : [768, 450, 768, 460];
  const relief = sheet(18, 10, (u, v) => {
    const x = (u - (crest ? .477 : .534)) * 2.235;
    const cheek = .196 * Math.exp(-14 * x * x) + .18 * Math.exp(-30 * (Math.abs(x) - .536) ** 2);
    const z = 2.733 - x * x * .144 + .092 * Math.cos(x * 2.36) + cheek * Math.sin(Math.PI * v);
    return [x, 1.394 + v * 1.244, z];
  });
  f.add(m.fountain, detail(m.fountain, crop, relief, (_, v) => 1.13 + .95 * v));
}

const water = /* glsl */`
  uniform float time;
  uniform bool outbreak, dusk;
  uniform vec3 sun;
  varying vec3 p, eye;
  varying vec2 phase;
`;

const vertex = /* glsl */`
  void main() {
    vec3 v = position;
    phase = uv;
    #ifdef DROPS
      float t = fract(uv.x + time * (1.12 + uv.y));
      float a = uv.x * 735.;
      v.xz += vec2(cos(a), sin(a)) * t * (.33 + .12 * uv.y);
      v.y += (1. - t) * t * (.21 + 1.31 * uv.y);
      phase.x = t;
    #endif
    #ifdef JETS
      v.xz += .008 * sin(22. * uv.x - 14. * time) * sin(3.14159 * uv.x);
    #endif
    p = v - vec3(72., .0, .0);
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - v;
    vec4 view = modelViewMatrix * vec4(v, 1.);
    #ifdef DROPS
      gl_PointSize = clamp((9. + 15. * uv.y) / -view.z, 1., 4.);
    #endif
    gl_Position = projectionMatrix * view;
  }
`;

const fragment = /* glsl */`
  void main() {
    #ifdef DROPS
      float intensity = sin(phase.x * 3.14159) * (1. - smoothstep(.1, .5, length(gl_PointCoord - .5)));
      gl_FragColor = vec4(1.5, 1.87, 1.93, intensity * .68);
    #elif defined(JETS)
      float thread = sin(phase.x * 78. + 4. * sin(12.56 * phase.y) - time * 31.);
      float ripple = cos(phase.x * 37. - time * 11.);
      float gleam = .72 + .21 * thread + .77 * pow(.5 + .5 * sin(phase.y * 18.85 + ripple * 1.5), 3.);
      gl_FragColor = vec4(vec3(.57, .781, .84) * gleam, .49 + .13 * thread + .07 * ripple);
    #else
      vec2 q = abs(p.xz);
      float d = min(length(q - vec2(2.234)), length(vec2(max(q.x,q.y) - 3.476, min(q.x,q.y))));
      float splash = exp(-5.7 * d);
      float wave = cos(51. * d + 1.87 * sin(p.x * 25.) - time * 11.);
      vec2 slope = .061 * cos(21. * p.xz + vec2(-4.,3.) * time)
        + .042 * sin(p.zx * 34. + vec2(4.,1.) * time) + (.028 + .16 * splash) * wave;
      vec3 n = normalize(vec3(slope.x, 1., slope.y)), view = normalize(eye);
      vec3 r = reflect(-view, n);
      float fresnel = .034 + .88 * pow(1. - clamp(dot(view,n),.0,1.),4.7);
      float tint = .56 + .21 * cos(24. * p.z + 27. * n.x) + .208 * sin(25. * p.x + 29. * n.z);
      float shade = smoothstep(1.68, 2.56, length(p.xz + .761 * sun.xz));
      vec3 bed = vec3(.113,.337,.302) * (.48 + .63 * tint + 1.21 * pow(tint,9.)) * (.36 + .64 * shade);
      vec3 sky = mix(vec3(.66,.472,.269),vec3(.329,.636,.957),smoothstep(.13,.62,r.y));
      float glint = pow(max(.0,dot(r,sun)),192.);
      vec3 color = mix(bed,sky,fresnel) + glint * vec3(4.,3.2,2.3) + splash * (.49 + .46 * wave);
      gl_FragColor = vec4(color, 1.);
    #endif
    ${ashWater}
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function fontana(w: Works) {
  const { b, s } = w;
  w.m.fountain.vertexColors = true;
  w.m.fountain.roughness = .55;
  const time = { value: 0 };
  const sun = lightDirection.clone().applyQuaternion(s.root.getWorldQuaternion(new THREE.Quaternion()).invert());
  function material(kind: string) {
    return new THREE.ShaderMaterial({
      name: `Acqua Vergine / ${kind}`, defines: { [kind]: 1 },
      uniforms: { time, sun: { value: sun }, outbreak: { value: false }, dusk: { value: false } },
      transparent: kind !== 'POOL', depthWrite: kind === 'POOL', vertexShader: water + vertex, fragmentShader: water + fragment,
    });
  }
  basin(w, material('POOL'));
  pedestal(w);
  obelisk(w);
  const position: number[] = [], uv: number[] = [];
  const jets = material('JETS');
  for (let i = 0; i < 8; i++) {
    const f = face(w, center, i * sector);
    const dolphin = i % 2 !== 0, crest = i % 4 === 2;
    if (dolphin) dolphins(f);
    else mask(f, crest);
    const start = dolphin ? 2.437 : 2.979, y = dolphin ? 2.732 : crest ? 2.137 : 1.873;
    const landing = dolphin ? 3.159 : 3.476;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...f.toWorld(0, y, start)),
      new THREE.Vector3(...f.toWorld(0, y - .024, (start + landing) / 2)),
      new THREE.Vector3(...f.toWorld(0, poolHeight, landing)));
    b.add(jets, new THREE.TubeGeometry(curve, 15, dolphin ? .029 : .019, 6));
    for (let j = 0; j < (s.high ? 91 : 36); j++) {
      position.push(...f.toWorld(0, poolHeight, landing));
      uv.push(((j + 1) * .43917 + i * .621) % 1, ((i + j) * .75831) % 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const spray = new THREE.Points(g, material('DROPS'));
  spray.name = 'Piazza della Rotonda / spray';
  s.root.add(spray);
  return (seconds: number) => { time.value = seconds; };
}
