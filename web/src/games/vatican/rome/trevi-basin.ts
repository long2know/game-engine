import * as THREE from 'three';
import { ashWater } from '../ash';
import { sheet } from '../basilica-masonry';
import { seed } from '../museums-paint';
import { sides, up, type Yard } from '../piazza-stone';
import { skin, turn } from './navona-carving';
import { contour, copingRadius, copingWidth, court, poolLevel as level, sections, station } from './trevi-plan';
import { flowingWater } from './water';

const { sin, cos, PI } = Math;
const { smoothstep } = THREE.MathUtils;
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
    uniforms: { time, eddies: { value: eddies }, outbreak: { value: false }, dusk: { value: false } },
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
      uniform bool outbreak, dusk;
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
        ${ashWater}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  material.addEventListener('dispose', () => eddies.dispose());
  return material;
}

function travertine(stone: THREE.MeshStandardMaterial, eddies: THREE.DataTexture, plate: THREE.Texture) {
  const rock = stone.clone();
  rock.name = 'Trevi / wet outcrops';
  rock.color.set('#b8b3ae');
  rock.onBeforeCompile = shader => {
    shader.uniforms.fissures = { value: eddies };
    shader.uniforms.travertine = { value: plate };
    const varyings = 'varying vec3 ledgePoint, ledgeNormal;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n ledgePoint = position; ledgeNormal = normal;');
    shader.fragmentShader = varyings + 'uniform sampler2D fissures, travertine;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
        #include <map_fragment>
        // Keep all three projections in the rock's local frame: the entire
        // fountain is turned relative to the city and the camera can orbit.
        vec3 slope = ledgeNormal * ledgeNormal;
        slope *= slope;
        slope /= max(.001, slope.x + slope.y + slope.z);
        vec3 p = ledgePoint;
        p.y += .092 * p.x - .073 * p.z;
        vec3 vein = texture2D(fissures, p.zy * vec2(.018, .036)).rgb * slope.x
          + texture2D(fissures, p.xz * vec2(.021, .034)).rgb * slope.y
          + texture2D(fissures, p.xy * vec2(.023, .041)).rgb * slope.z;
        vec3 grit = texture2D(strata, p.zy * .52).rgb * slope.x
          + texture2D(strata, p.xz * .52).rgb * slope.y
          + texture2D(strata, p.xy * .52).rgb * slope.z;
        // The small rock crop supplies colour at arm's length, not the
        // surface relief. Read the full resolution lime scan for that.
        vec3 survey = abs(fract(.47 * p + .025 * vein) * 2. - 1.);
        vec2 origin = vec2(208., 139.) / vec2(1280., 777.);
        vec2 size = vec2(84., 55.) / vec2(1280., 777.);
        vec3 grain = texture2D(travertine, origin + size * survey.zy).rgb * slope.x
          + texture2D(travertine, origin + size * survey.xz).rgb * slope.y
          + texture2D(travertine, origin + size * survey.xy).rgb * slope.z;
        vec3 strataUV = p * vec3(.97, 1.47, .88) + .017 * grit.gbr;
        float tooth = texture2D(mineral, strataUV.zy).r * slope.x
          + texture2D(mineral, strataUV.xz).r * slope.y + texture2D(mineral, strataUV.xy).r * slope.z - .5;
        float fissure = 1. - smoothstep(.006,.042,abs(vein.b + .11 * grit.g + .063 * tooth - .55));
        float bed = p.y + .119 * grit.r + .044 * grit.g + .009 * tooth;
        float seam = abs(fract(bed * 4.7) - .5);
        float footprint = 4.7 * fwidth(bed);
        float flake = (1. - smoothstep(.013, .086 + .32 * footprint, seam)) * smoothstep(.31, .7, vein.r)
          * (1. - smoothstep(.08, .43, footprint));
        float dry = smoothstep(.48,1.32,ledgePoint.y + .33 * (vein.g - .5));
        float pore = smoothstep(.64, .86, grit.b + .19 * grit.r - .48 * tooth);
        float pitting = .0047 * tooth + .004 * grit.g - .0022 * pore - .006 * fissure - .0024 * flake;
        float patination = smoothstep(.55, .82, .56 * vein.g + .27 * grit.r + .29 * grit.b);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.76, .65, .52), patination) * (1. - .29 * pore);
        diffuseColor.rgb *= mix(vec3(.32,.39,.34),vec3(1.),dry);
        diffuseColor.rgb *= max(.13, .68 + .33 * vein.r + .26 * grit.r + .97 * tooth - .31 * fissure - .17 * flake);
        diffuseColor.rgb *= vec3(.68, .66, .64) + grain * vec3(.96, 1.07, 1.28);
      `).replace('#include <normal_fragment_maps>', /* glsl */`
        #include <normal_fragment_maps>
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 a = cross(dy, normal), b = cross(normal, dx);
        float det = dot(dx, a);
        vec3 pits = sign(det) * (dFdx(pitting) * a + dFdy(pitting) * b) / max(1e-9, abs(det));
        normal = normalize(normal - pits / (1. + 1.86 * length(pits)));
      `).replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = .37 + .36 * dry + .105 * grit.b;
      `);
  };
  return rock;
}

// The small twin drinking jets to the right of the great basin.
function lovers({ s, b, m }: Yard, spillway: THREE.ShaderMaterial) {
  const x = 17.13, z = 5.45;
  b.box(m.dusk, [x, .9, z - .28], [1.59, 1.84, .65], .089);
  b.box(m.limestone, [x, 1.31, z + .064], [1.5, .87, .15], .038);
  b.box(m.pale, [x, 1.751, z - .034], [1.72, .16, .52], .032);
  b.box(m.limestone, [x, .307, z + .32], [1.46, .638, .804], .093);
  b.box(m.sand, [x, .618, z + .31], [1.56, .157, .845], .037);
  b.box(s.finish('paint', '#4e756b'), [x, .702, z + .43], [1.27, .016, .494], .006);
  for (const side of sides) {
    const u = x + side * .263;
    b.cylinder(m.bronze, [u, 1.369, z + .173], .087, .17, [0, 0, 1], 12);
    b.cylinder(m.iron, [u, 1.369, z + .288], .034, .156, [0, 0, 1], 12);
    const flow: number[] = [];
    const stream = sheet(4, 13, (a, v) => {
      const t = 1 - v;
      flow.push(u + a * .46, .379 * t, 0);
      return [u + (a - .5) * .064 - side * t * .213, 1.38 - .715 * t * t, z + .35 + .262 * t];
    });
    b.add(spillway, stream.setAttribute('current', new THREE.Float32BufferAttribute(flow, 3)));
  }
  b.turned(m.limestone, [x, 1.803, z - .14], up, [[.25, 0], [.213, .123], [.137, .186],
    [.221, .249], [.219, .34], [0, .438]], 12);
  s.solid('Fontanella degli Innamorati', [x, .93, z + .08], [1.58, 1.86, 1.31]);
}

export function basin(yard: Yard, hdr: boolean, plate: THREE.Texture) {
  const { s, b } = yard;
  const time = { value: 0 }, eddies = eddyTexture(), spillway = cascades(time, eddies);
  lovers(yard, spillway);
  const outline = new THREE.Shape(contour(copingRadius).map(([x, z]) => new THREE.Vector2(x, -z)));
  const water = flowingWater(s, new THREE.ShapeGeometry(outline), level,
    { eddies, half: court.half, straight: court.straight, radius: copingRadius }, hdr);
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
  carve(sheet(sections * 4, coping.length - 1, (u, v) => {
    const i = Math.round(sections * 4 * u), block = Math.floor(i / 4), joint = i % 4 === 0;
    const [r, y, tint] = coping[Math.round(v * (coping.length - 1))];
    const k = tint * (joint ? .55 : 1 + .047 * sin(13.73 * block));
    tones.push(k, k * .97, k * .91);
    const [x, z] = station(copingRadius + r - (joint ? Math.sign(r) * .006 : 0), block + [0, .012, .5, .988][i % 4]);
    return [x, y - (joint ? .006 : 0), z];
  }), tones);
  for (let i = 0; i < sections; i++) {
    const [x, z] = station(copingRadius, i), [u, v] = station(copingRadius, i + 1);
    s.solid(`Trevi rim ${i}`, [(x + u) / 2, .375, (z + v) / 2],
      [Math.hypot(u - x, v - z) + .05, .75, copingWidth], Math.atan2(z - v, u - x));
  }

  function contact(x: number, z: number, w: number, d: number, yaw: number, strength: number) {
    const g = new THREE.CircleGeometry(1, 14).scale(w, d, 1).rotateX(-PI / 2).rotateY(yaw);
    const current = new THREE.BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3);
    for (let i = 0; i < current.count; i++) current.setZ(i, strength);
    b.add(spillway, g.setAttribute('current', current), [x, level + .006, z]);
  }
  contact(0, 10.16, 6.71, 4.32, 0, .63);

  const rock = travertine(stone, eddies, plate);
  const courses = [[0, .84], [.27, .88], [.45, .83], [.57, .99], [.72, 1], [.79, .92],
    [.83, .97], [.92, .81], [.97, .57], [1, .24], [.99, .004]];
  const shelves = [[0, .84], [.13, .85], [.29, .91], [.38, .88], [.43, .816], [.46, .84],
    [.54, .99], [.565, 1.014], [.64, .97], [.73, 1], [.78, .91], ...courses.slice(6)];
  function ledge(x: number, z: number, h: number, w: number, d: number, tilt: number, yaw: number) {
    const colors: number[] = [];
    const edge = (n: number) => Math.sign(n) * Math.abs(n) ** .81;
    const phase = 3.14 * z + 1.87 * x;
    const tall = h > 1.85, profile = s.high && tall ? shelves : courses;
    const segments = s.high ? (tall ? 46 : 26) : (tall ? 22 : 15);
    const block = skin(profile.length, segments, (i, u) => {
      const [lift, r] = profile[i], a = u * turn + .073 * sin(4 * u * turn + phase);
      const cleft = .147 * sin(3 * a + phase + lift) + .089 * cos(7 * a - phase);
      const broken = .05 * cos(11 * a + phase + 13 * lift) + .033 * sin(17 * a - phase - 19 * lift);
      const radius = r * (.95 + cleft + broken);
      const dx = w * (edge(sin(a)) * radius + lift * .18 * sin(phase)), dz = d * edge(cos(a)) * radius;
      const y = -.12 + lift * (h + .12 + .87 * tilt * dx + .27 * dz * cos(phase) + .88 * cleft * r);
      const k = Math.max(.085, .36 + .54 * lift + .81 * cleft + .123 * sin(phase) + .088 * cos(11 * lift + phase) + .65 * broken);
      colors.push(k, k, k * .95);
      return [x + dx * cos(yaw) + dz * sin(yaw), y, z + dz * cos(yaw) - dx * sin(yaw)];
    });
    block.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    b.add(rock, block);
    if (Math.abs(x) + w < court.half + copingRadius) contact(x, z, w + 1.06, d + .97, yaw, .48);
  }
  // Terminate the relief in solid, broken masses. The outer spurs sit
  // against the palace, not across the two narrow lower walks.
  const random = seed(1762);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 14; j++) {
      const x = 7.9 + random() * 6.8, z = 11.03 - .32 * (x - 8) - random() * 1.84;
      ledge(x * side, z, .57 + random() * .68, .63 + random(), .46 + random() * .83, random() - .5, x);
    }
    for (const [x, z, h, w, d] of [[13.7, 6.7, 2.82, 1.74, 1.75], [14.86, 5.27, 3.13, 1.49, 2.03],
      [15.3, 3.2, 3.64, 1.79, 1.63], [14.44, 8.19, 1.07, 1.53, 1.29], [17.2, 1.95, 2.72, 2.84, 2.41],
      [19.8, 2.48, 3.65, 2.41, 2.5], [21.98, 1.23, 5.13, 1.95, 1.62], [21.74, 3.16, 3.12, 1.71, 1.36],
      [20.8, 4.55, 2.58, 1.48, 1.07], [19.37, 4.87, 2.02, 1.37, .86], [22.69, 2.51, 2.59, 1.32, 1.52]])
      ledge(x * side, z, h + .34 * random(), w, d, side * (random() - .63), side * (.84 * random() - .42));
    for (const [x, z, h, w, d] of [[11.77, 7.04, 2.47, 2.84, 1.55], [12.48, 4.19, 3.63, 2.86, 1.91],
      [8.67, 4.56, 3.75, 1.56, 1.92], [7.18, 4.07, 3.21, 1.28, 1.41], [3.34, 4.41, 3.61, 1.35, 1.53]])
      ledge(x * side, z, h, w, d, side * .28, side * -.26);
    s.solid(`Trevi spur ${side}`, [side * 20.79, 1.79, 2.27], [5.94, 3.58, 4.68]);
    s.solid(`Trevi bank ${side}`, [side * 20, 1.18, 4.85], [4.51, 2.36, 1.03]);
    s.solid(`Trevi grotto ${side}`, [side * 15.63, 1.26, 5.05], [1.81, 2.52, 3.46]);
  }
  s.solid('Trevi cliff', [0, 1.86, 1.96], [36, 3.72, 4.06]);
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
