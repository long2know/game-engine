import * as THREE from 'three';
import type { Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { reproduction, seed } from '../museums-paint';
import { sides, up, workshop } from '../piazza-stone';
import source from './trevi.webp';
import { flowingWater } from './water';

function cascades(time: { value: number }) {
  return new THREE.ShaderMaterial({
    name: 'Trevi / travertine spillways', transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time },
    vertexShader: /* glsl */`
      uniform float time;
      varying vec2 stream;
      void main() {
        stream = uv;
        vec3 p = position;
        p.z += .037 * sin(8.0 * time + 37.0 * p.x) * (1.0 - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float time;
      varying vec2 stream;
      void main() {
        float t = time, x = stream.x, y = sqrt(max(0.0, 1.035 - stream.y));
        float thread = 1141.0 * x + 4.23 * sin(169.0 * x + t) + sin(30.0 * y - 23.0 * t);
        float froth = .5 + .5 * sin(131.0 * y - 41.0 * t + 2.2 * sin(thread * .4));
        float strand = .5 + .5 * sin(thread + 1.1 * froth);
        strand *= .51 + .49 * cos(1.7 * thread - 1.11 * t);
        float foam = smoothstep(.94, 1.0, y) * (.36 + .48 * froth);
        float mist = .11 + .44 * strand + .12 * froth + foam;
        vec3 color = mix(vec3(.063, .124, .113), vec3(.76, .85, .813), mist);
        gl_FragColor = vec4(color, min(.76, mist) * smoothstep(.0, .12, min(x, 1.0 - x)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export async function buildTrevi(s: Studio, hdr: boolean) {
  const { b, m } = workshop(s);
  const random = seed(1762), time = { value: 0 };
  const art = await reproduction(source, 'Trevi / Palazzo Poli', s.high);
  art.material.alphaTest = .48;
  art.material.emissive.setRGB(.171, .15, .125);
  art.material.map!.userData.caption = (uv: THREE.Vector2) => {
    const x = uv.x * 1280, y = (1 - uv.y) * 777;
    if (y > 426 && x > 552 && x < 683) return 'Oceanus / Pietro Bracci';
    if (x > 448 && x < 800 && y > 420 && y < 530) return 'Abundance and Salubrity / Filippo della Valle';
    return 'Trevi Fountain / Nicola Salvi and Giuseppe Pannini, 1732–62';
  };
  b.box(m.limestone, [0, 9.1, -5.01], [48.36, 18.2, 10]);
  b.box(m.pale, [0, 10.9, -3.86], [21.5, 21.8, 7.72]);
  b.box(m.sand, [0, 18.28, -4.92], [48.83, .38, 10.08]);
  b.box(m.pale, [0, 21.98, -3.86], [22.21, .34, 8.14]);
  s.solid('Palazzo Poli', [0, 9.1, -4.92], [48.45, 18.2, 10.16]);

  // Register the relief to the photograph. The apse sits behind the columns;
  // the shell, horses and lower rock shelf project successively into the pool.
  const mound = (x: number, y: number, w: number, h: number) => Math.exp(-(x * x / (w * w) + y * y / (h * h)));
  const facade = sheet(s.high ? 252 : 146, s.high ? 164 : 99, (u, v) => {
    const px = u * 1280, py = (1 - v) * 777, dx = px - 622;
    const x = dx * .0544, y = py < 540 ? 4.7 + (540 - py) * .043 : 4.7 - (py - 540) * .025;
    const cliff = THREE.MathUtils.smoothstep(py, 515, 691);
    let z = .115 + .009 * Math.cos(.078 * dx);
    z += .876 * THREE.MathUtils.smoothstep(228 - Math.abs(dx), 0, 35);
    z -= .51 * mound(dx, py - 403, 58, 156);
    for (const d of [90, 196]) z += .815 * mound(Math.abs(dx) - d, py - 422, 16, 277);
    z += 1.713 * mound(dx, py - 508, 36, 60) + 1.655 * mound(Math.abs(dx) - 137, py - 558, 59, 39);
    z += .667 * mound(Math.abs(dx) - 140, py - 478, 19, 41) + .83 * mound(dx, py - 107, 83, 42);
    z += cliff * (5.85 + 3.39 * mound(dx, 0, 268, 1) + .472 * Math.sin(dx * .062) + .178 * Math.cos(py * .17 + dx * .1));
    return [x, y, z];
  });
  b.add(art.material, facade);
  for (const side of sides) {
    for (const x of [5, 10.72]) {
      b.turned(m.pale, [side * x, 4.37, 1.13], up, [[.87, 0], [.87, .54], [.82, .79], [.657, .9],
        [.531, 9.27], [.634, 9.37], [.697, 9.87], [.826, 10.2]], 24);
      b.box(m.white, [side * x, 14.648, 1.21], [1.83, .212, 1.69]);
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * i / 6;
        b.add(m.white, new THREE.IcosahedronGeometry(.156, 1).scale(1, 2.13, 1),
          [side * x + .643 * Math.cos(a), 14.075, 1.215 + .658 * Math.sin(a)]);
      }
    }
    for (const y of [5.04, 10.55, 15.73, 16.19, 18.11]) {
      const w = 12.8, h = y === 15.73 ? .407 : .132;
      b.box(m.pale, [side * 17.917, y, .089], [w, h, .748]);
    }
  }
  for (const y of [16.12, 16.47, 21.95])
    b.box(m.pale, [0, y, .954], [22.34, .21, 1.311]);
  b.add(m.white, new THREE.TorusGeometry(3.745, .13, 6, 48, Math.PI), [0, 10.82, 1.272]);

  const rx = 21.73, rz = 19.1;
  const water = flowingWater(s, new THREE.CircleGeometry(1, 68, Math.PI, Math.PI).scale(rx, rz, 1), .484, false, hdr);
  for (let i = 0; i < 48; i++) {
    const a = Math.PI * (i + .5) / 48, x = rx * Math.cos(a), z = rz * Math.sin(a);
    const yaw = Math.atan2(rz * Math.cos(a), rx * Math.sin(a));
    const length = Math.hypot(rx * Math.sin(a), rz * Math.cos(a)) * Math.PI / 48;
    b.box(m.sand, [x, .326, z], [length + .035, .652, .62], 0, yaw);
    b.box(m.white, [x, .677, z], [length + .02, .16, .67], 0, yaw);
    s.solid(`Trevi rim ${i}`, [x, .396, z], [length + .05, .792, .67], yaw);
  }
  for (let j = 0; j < 122; j++) {
    const x = (6 + random() * 16.5) * (j % 2 ? 1 : -1);
    const z = 1.2 + (1 - (x / 24) ** 2) * random() * 10.1;
    const h = (1 - z * .056) * (1.17 + random() * 2.59);
    const rock = new THREE.DodecahedronGeometry(1, j % 3 ? 0 : 1);
    rock.scale(.52 + 1.6 * random(), .458 + .22 * h, .63 + random()).rotateZ(random() * .93 - .4).rotateY(x);
    b.add([m.sand, m.pale, m.limestone][j % 3], rock, [x, h * .61, z]);
    if (j % 4 === 0) s.solid(`Trevi ledge ${j}`, [x, .79, z], [2.12, 1.58, 1.968]);
  }
  s.solid('Trevi cliff', [0, 1.86, 2.36], [43, 3.72, 4.86]);
  const spillway = cascades(time);
  for (const [x, z, y, width, depth, drop] of [[0, 5.05, 3.988, 4.25, 1.82, .96],
    [0, 7.48, 3.16, 5.83, 2.164, .874], [0, 10.16, 2.442, 8.27, 2.376, 1.99],
    [-9.7, 9.21, 1.756, 3.21, 1.007, 1.3], [10.1, 8.14, 1.92, 2.48, 1.433, 1.465]]) {
    b.add(m.sand, new THREE.CylinderGeometry(1, .73, y, 32).scale(width * .502, 1, depth), [x, y / 2 - .087, z]);
    b.add(m.white, new THREE.CylinderGeometry(1, .975, .172, 32).scale(width * .51, 1, depth), [x, y - .13, z]);
    b.add(spillway, sheet(56, 16, (u, v) => {
      const a = (u - .5) * 2.897, t = 1 - v, r = .87 + .592 * t;
      return [x + width * .519 * Math.sin(a) * (.954 + .16 * t), y - drop * t * t,
        z + (depth * .94 + r - .832) * Math.cos(a) + .111 * t];
    }));
  }
  b.finish(s.root, 'Roma / Fontana di Trevi');
  return (seconds: number) => {
    time.value = seconds;
    water(seconds);
  };
}
