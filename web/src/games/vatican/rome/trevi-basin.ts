import * as THREE from 'three';
import { sheet } from '../basilica-masonry';
import { seed } from '../museums-paint';
import type { Yard } from '../piazza-stone';
import { skin, turn } from './navona-carving';
import { flowingWater } from './water';

const { sin, cos, PI } = Math;
const { smoothstep } = THREE.MathUtils;
const level = .484;
const falls = [
  { x: -.12, y: 3.65, z: 5.11, rx: 1.31, rz: 1.16, run: .23, landing: 3.04 },
  { x: .17, y: 3.04, z: 7.29, rx: 2.42, rz: 1.47, run: .28, landing: 2.46 },
  { x: 0, y: 2.46, z: 10.16, rx: 3.76, rz: 2.29, run: .34, landing: level },
  { x: -9.74, y: 1.61, z: 9.94, rx: .54, rz: .24, run: .19, landing: level },
  { x: 9.13, y: 1.78, z: 10.38, rx: .41, rz: .19, run: .21, landing: level },
];

function lip(f: typeof falls[number], x: number) {
  const dx = (x - f.x) / f.rx;
  return f.z + f.rz * Math.sqrt(Math.max(0, 1 - dx * dx)) + .061 * sin(3.63 * x + f.z) + .034 * sin(8.31 * x);
}

// Bring the registered wet rock out under the falls instead of hiding it behind a drum.
export function shelfDepth(x: number, y: number, z: number) {
  for (const f of falls) {
    const d = Math.abs(x - f.x) - f.rx;
    if (d > .72 || y > f.y + .05) continue;
    const undercut = .32 + .13 * sin(5.21 * y + 2.13 * x) + .07 * cos(13.3 * y - x);
    const face = lip(f, x) - undercut;
    z += Math.max(0, face - z) * smoothstep(f.y - y, -.05, .24) * (1 - smoothstep(d, -.21, .72));
  }
  return z;
}

function eddyTexture() {
  const random = seed(1763), data = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < data.length; i++) data[i] = 256 * random();
  const eddies = new THREE.DataTexture(data, 128, 128);
  eddies.wrapS = eddies.wrapT = THREE.RepeatWrapping;
  eddies.magFilter = THREE.LinearFilter;
  eddies.minFilter = THREE.LinearMipmapLinearFilter;
  eddies.generateMipmaps = true;
  eddies.needsUpdate = true;
  return eddies;
}

function cascades(time: { value: number }, eddies: THREE.DataTexture) {
  const material = new THREE.ShaderMaterial({
    name: 'Trevi / travertine spillways', transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time, eddies: { value: eddies } },
    vertexShader: /* glsl */`
      uniform float time;
      uniform sampler2D eddies;
      attribute vec3 current;
      varying vec2 stream;
      varying vec3 flow;
      void main() {
        stream = uv;
        flow = current;
        flow.y -= time;
        vec3 p = position;
        if (flow.z == 0.) {
          vec3 chop = texture2D(eddies, flow.xy * vec2(.032,.072)).rgb - .5;
          p.xz += .059 * chop.xy * (1. - uv.y);
          p.y += .067 * chop.z * (1. - smoothstep(.0,.091,abs(uv.y)));
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D eddies;
      varying vec2 stream;
      varying vec3 flow;
      void main() {
        if (flow.z > 0.) {
          float contact = 1. - smoothstep(.18,.5,length(stream - .5));
          gl_FragColor = vec4(.023,.043,.031,flow.z * contact);
        } else {
          float t = 1. - stream.y;
          vec4 surge = texture2D(eddies, flow.xy * vec2(.019,.038));
          float lane = flow.x + (.022 + .106 * t) * (surge.r - .5);
          vec4 ropes = texture2D(eddies, vec2(.109 * lane,.159 * flow.y));
          vec4 drops = texture2D(eddies, vec2(.241 * lane + .013 * ropes.r,.337 * flow.y));
          float feed = texture2D(eddies, vec2(.031 * flow.x,.38)).g;
          float flux = smoothstep(.11,.79,.67 * feed + .33 * surge.g);
          float bead = smoothstep(.54,.86,.67 * ropes.g + .33 * drops.b);
          float glint = smoothstep(.56,.83,.7 * drops.r + .3 * ropes.b);
          float light = .055 + .14 * surge.b + .57 * bead + .43 * glint;
          vec3 water = mix(vec3(.034,.059,.05), vec3(.98,1.13,1.17), light);
          float alpha = (.075 + .51 * light) * (.21 + .79 * flux);

          // The last rows curl onto the receiving surface. Let the whitewater
          // break into small islands rather than drawing a solid stripe.
          float air = .45 * surge.a + .31 * ropes.a + .24 * drops.g;
          float impact = smoothstep(.96,1.016,t + .133 * (air - .43));
          float foam = impact * (1. - smoothstep(.0,.22 + .21 * air,t - 1.));
          vec3 spray = mix(vec3(.29,.42,.39),vec3(1.33,1.54,1.55),air);
          float edge = smoothstep(.0,.077,min(stream.x,1. - stream.x));
          alpha = mix(alpha,foam * (.25 + .7 * air) * (.5 + .5 * flux),impact);
          gl_FragColor = vec4(mix(water,spray,foam),edge * alpha);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  material.addEventListener('dispose', () => eddies.dispose());
  return material;
}

function travertine(stone: THREE.MeshStandardMaterial, eddies: THREE.DataTexture) {
  const rock = stone.clone();
  rock.name = 'Trevi / wet outcrops';
  rock.color.set('#9b8a74');
  rock.onBeforeCompile = shader => {
    shader.uniforms.fissures = { value: eddies };
    shader.vertexShader = 'varying vec3 ledgePoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n ledgePoint = position;');
    shader.fragmentShader = 'varying vec3 ledgePoint;\nuniform sampler2D fissures;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
        #include <map_fragment>
        vec2 bed = vec2(ledgePoint.x + .41 * ledgePoint.z, ledgePoint.y + .13 * ledgePoint.x - .18 * ledgePoint.z);
        vec3 vein = texture2D(fissures,bed * vec2(.023,.095)).rgb;
        vec3 grit = texture2D(fissures,bed * vec2(.16,.35) + .016 * vein.rg).rgb;
        float fissure = 1. - smoothstep(.013,.057,abs(vein.b + .096 * grit.g - .55));
        float dry = smoothstep(.48,1.32,ledgePoint.y + .33 * (vein.g - .5));
        diffuseColor.rgb *= mix(vec3(.32,.39,.34),vec3(1.),dry);
        diffuseColor.rgb *= .58 + .49 * vein.r + .36 * grit.r - .34 * fissure;
      `).replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = .37 + .36 * dry + .105 * grit.b;
      `);
  };
  return rock;
}

export function basin({ s, b }: Yard, hdr: boolean) {
  const rx = 21.73, rz = 19.1;
  const time = { value: 0 }, eddies = eddyTexture(), spillway = cascades(time, eddies);
  const water = flowingWater(s, new THREE.CircleGeometry(1, 68, PI, PI).scale(rx, rz, 1), level, { eddies, rx, rz }, hdr);
  const stone = s.finish('plaster', '#c9bdac').clone();
  stone.name = 'Trevi / travertino';
  stone.vertexColors = true;
  stone.roughness = .68;
  function carve(g: THREE.BufferGeometry, colors: number[]) {
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    b.add(stone, g);
  }

  // One swept bullnose, with recessed joints where the coping blocks meet.
  const coping = [[.319, 0, .44], [.319, .078, .58], [.289, .11, .71], [.284, .518, .84],
    [.267, .55, .46], [.267, .577, .39], [.319, .602, .72], [.337, .652, .92], [.322, .713, .97],
    [.27, .749, .96], [-.274, .749, .9], [-.333, .702, .78], [-.31, .552, .53], [-.306, .365, .29]];
  const tones: number[] = [];
  carve(sheet(192, coping.length - 1, (u, v) => {
    const i = Math.round(192 * u), block = Math.floor(i / 4), joint = i % 4 === 0;
    const a = PI * (1 - (block + [0, .012, .5, .988][i % 4]) / 48);
    const [r, y, tint] = coping[Math.round(v * (coping.length - 1))];
    const k = tint * (joint ? .55 : 1 + .047 * sin(13.73 * block));
    tones.push(k, k * .97, k * .91);
    const offset = (r - (joint ? Math.sign(r) * .006 : 0)) / Math.hypot(rz * cos(a), rx * sin(a));
    return [(rx + offset * rz) * cos(a), y - (joint ? .006 : 0), (rz + offset * rx) * sin(a)];
  }), tones);
  for (let i = 0; i < 48; i++) {
    const a = PI * (i + .5) / 48, x = rx * cos(a), z = rz * sin(a);
    const yaw = Math.atan2(rz * cos(a), rx * sin(a));
    const length = Math.hypot(rx * sin(a), rz * cos(a)) * PI / 48;
    s.solid(`Trevi rim ${i}`, [x, .396, z], [length + .05, .792, .67], yaw);
  }

  function contact(x: number, z: number, w: number, d: number, yaw: number, strength: number) {
    const g = new THREE.CircleGeometry(1, 14).scale(w, d, 1).rotateX(-PI / 2).rotateY(yaw);
    const current = new THREE.BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3);
    for (let i = 0; i < current.count; i++) current.setZ(i, strength);
    b.add(spillway, g.setAttribute('current', current), [x, level + .006, z]);
  }
  contact(0, 10.16, 6.71, 4.32, 0, .63);

  const rock = travertine(stone, eddies);
  const courses = [[0, .97], [.47, 1], [.72, .89], [.93, .81], [1, .004]];
  function ledge(x: number, z: number, h: number, w: number, d: number, tilt: number, yaw: number) {
    const colors: number[] = [];
    const edge = (n: number) => Math.sign(n) * Math.abs(n) ** .57;
    const phase = 3.14 * z + 1.87 * x;
    const block = skin(courses.length, s.high ? 15 : 10, (i, u) => {
      const [lift, r] = courses[i], a = u * turn + .073 * sin(4 * u * turn + phase);
      const cleft = .137 * sin(3 * a + phase) + .097 * cos(7 * a - phase);
      const radius = r * (.95 + cleft + .083 * cos(11 * a + phase * i));
      const dx = w * edge(sin(a)) * radius, dz = d * edge(cos(a)) * radius;
      const y = .04 + lift * (h - .04 + .75 * tilt * dx + .17 * dz * cos(phase) + .56 * cleft * r);
      const k = .51 + .31 * lift + .53 * cleft + .129 * sin(phase);
      colors.push(k, k, k * .95);
      return [x + dx * cos(yaw) + dz * sin(yaw), y, z + dz * cos(yaw) - dx * sin(yaw)];
    });
    block.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const chipped = block.toNonIndexed(), smooth = chipped.getAttribute('normal').clone();
    block.dispose();
    chipped.computeVertexNormals();
    const facets = chipped.getAttribute('normal'), face = new THREE.Vector3(), corner = new THREE.Vector3();
    for (let i = 0; i < facets.count; i++) {
      face.fromBufferAttribute(facets, i).lerp(corner.fromBufferAttribute(smooth, i), .21).normalize();
      facets.setXYZ(i, face.x, face.y, face.z);
    }
    b.add(rock, chipped);
    contact(x, z, w + 1.06, d + .97, yaw, .48);
  }
  // Keep the seeded collision sequence, but leave the rear ledges to the
  // registered relief: isolated tips would poke through its sloping face.
  const random = seed(1762);
  for (let j = 0; j < 122; j++) {
    const x = (6 + random() * 16.5) * (j % 2 ? 1 : -1);
    const z = 1.2 + (1 - (x / 24) ** 2) * random() * 10.1;
    const h = (1 - z * .056) * (1.17 + random() * 2.59);
    const w = .52 + 1.6 * random(), d = .63 + random(), tilt = random() * .93 - .4;
    if (z > 8.8) ledge(x, z, .59 * h + .2, .78 * w, .88 * d, tilt, x);
    if (j % 4 === 0) s.solid(`Trevi ledge ${j}`, [x, .79, z], [2.12, 1.58, 1.968]);
  }
  s.solid('Trevi cliff', [0, 1.86, 2.36], [43, 3.72, 4.86]);
  ledge(-9.63, 9.07, 1.55, 1.48, 1.1, .13, -.17);
  ledge(9.04, 9.47, 1.65, 1.27, .92, -.19, .13);
  ledge(-4.93, 10.73, 1.34, 1.19, .88, .22, -.19);
  ledge(-6.13, 11.04, .78, .75, .56, -.22, .68);
  ledge(4.42, 10.92, 1.48, .82, .74, -.38, .57);
  ledge(5.66, 11.18, .73, .97, .64, .2, .13);
  ledge(7.28, 11.17, .74, .68, .46, .11, -.46);

  for (const f of falls) {
    const n = Math.ceil((s.high ? 14 : 9) * f.rx) + 6;
    const brow = [[.72, -.34, .29], [.138, -.19, .36], [.047, -.117, .64], [0, -.029, .52],
      [.18, -.022, .39], [f.rz + .68, -.046, .31]];
    const colors: number[] = [];
    carve(sheet(n, brow.length - 1, (u, v) => {
      const x = f.x + f.rx * (u * 2 - 1);
      const [inset, drop, shade] = brow[Math.round(v * (brow.length - 1))];
      const chip = .61 * sin(12.47 * x + f.z) + .39 * cos(23.3 * x);
      const k = shade * (1 + .24 * chip);
      colors.push(k, .84 * k, .64 * k);
      return [x, f.y + drop * (1 + .41 * chip), lip(f, x) - inset];
    }), colors);

    // The horizontal texture coordinate follows each parcel over the curved lip.
    // Travel time is linear along the mesh; height falls quadratically.
    const current: number[] = [], drop = f.y - f.landing, duration = Math.sqrt(2 * drop / 9.81);
    const veil = sheet(n, f.rx > 3 ? 15 : 9, (u, v) => {
      const a = (u - .5) * 2.87, x = f.x + f.rx * sin(a);
      const t = Math.min(1, (1 - v) * 1.5), foam = Math.max(0, 1 - 3 * v);
      const run = f.run * t + .48 * foam;
      current.push(f.x + f.z + f.rx * a, duration * t + .47 * foam, 0);
      const y = f.y - drop * t * t + .012 + .044 * smoothstep(t, .96, 1) * (1 - foam) ** 4;
      return [x + run * sin(a), y, lip(f, x) + run * cos(a)];
    }, [1, 1.5], [0, -.5]);
    b.add(spillway, veil.setAttribute('current', new THREE.Float32BufferAttribute(current, 3)));
  }
  return (seconds: number) => {
    time.value = seconds;
    water(seconds);
  };
}
