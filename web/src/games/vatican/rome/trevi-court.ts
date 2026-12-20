import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { point, sides, stem, up, workshop, type Yard } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { installSetts } from './pavement-setts';
import { copingRadius, court, drop, ledges, sections, station, streetRadius } from './trevi-plan';

function walk(yard: Yard, art: CommonSurfaces) {
  const map = art.paving.clone(), bumpMap = art.depth.clone();
  map.repeat.setScalar(1);
  bumpMap.repeat.copy(map.repeat);
  const paving = new THREE.MeshStandardMaterial({
    name: 'Trevi / wet sampietrini', color: '#f6e5d8', map, bumpMap, bumpScale: .036,
    roughness: .66, vertexColors: true,
  });
  installSetts(paving, 2.44, /* glsl */`
    float margin = ${(court.radius - copingRadius).toFixed(4)} - via.y + .29 * (grain.b - .5);
    float spray = 1. - smoothstep(.12, .87, margin + .38 * (district.a - .5));
    sett.color *= mix(vec3(1.), vec3(.62, .74, .82), spray);
    sett.rough = mix(sett.rough, .28, spray);
  `);
  const tones: number[] = [];
  const strips = [[court.radius, .31], [court.radius - .12, .69], [court.radius - .33, .99],
    [copingRadius + .67, .91], [copingRadius + .33, .51], [copingRadius, .19]];
  const apron = sheet(sections * 2, strips.length - 1, (u, v) => {
    const [r, k] = strips[Math.round(v * (strips.length - 1))];
    const [x, z] = station(r, u * sections);
    tones.push(k, k, k);
    return [x, 0, z];
  }, [26, 1]);
  const uv = apron.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const row = Math.floor(i / (sections * 2 + 1));
    uv.setY(i, (court.radius - strips[row][0]) / 2.44);
  }
  apron.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  yard.b.add(paving, apron);
}

function tiers({ b, s }: Yard) {
  const stone = s.finish('plaster', '#d2c5af').clone();
  stone.name = 'Trevi / worn travertine steps and seats';
  stone.vertexColors = true;
  stone.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`
      #include <normal_fragment_maps>
      vec3 p = tourPoint;
      vec3 n = inverseTransformDirection(normal, viewMatrix);
      vec2 course = vec2(p.x - .41 * p.z, p.z + .41 * p.x);
      vec2 face = abs(n.x) > abs(n.z) ? p.zy : p.xy;
      vec2 q = abs(n.y) > .6 ? course : face * vec2(1., 2.46);
      vec4 grit = texture2D(strata, q * vec2(.63, 1.11));
      vec4 vein = texture2D(strata, q * vec2(.103, .27));
      float stone = texture2D(mineral, q * vec2(.66, 1.64) + .008 * grit.rg).r - .5;
      float pit = smoothstep(.744, .99, grit.b + .21 * grit.r - .61 * stone);
      float damp = smoothstep(.49, .94, .52 * vein.b + .34 * vein.r + .3 * grit.g);
      float scuff = smoothstep(.28, .75, n.y) * smoothstep(.22, .67, vein.r);
      diffuseColor.rgb *= 1. + .67 * stone + .09 * (grit.a - .5) - .165 * pit;
      diffuseColor.rgb *= mix(vec3(1.), vec3(.79, .742, .66), damp);
      roughnessFactor = .742 - .18 * scuff + .088 * pit + .067 * (grit.g - .5);
      float relief = .0015 * stone - .00117 * pit;
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 nx = cross(dy, normal), ny = cross(normal, dx);
      float area = dot(dx, nx);
      normal = normalize(max(.000000001, abs(area)) * normal - sign(area) * (dFdx(relief) * nx + dFdy(relief) * ny));
    `);
  };
  const { radius, tread, steps, rise } = court;
  function course(start: number, end: number, r: number, base: number, width: number, h: number) {
    const tones: number[] = [];
    const profile = [[0, -.005, .26], [0, h - .044, .66], [-.024, h - .033, .72],
      [-.023, h - .014, .91], [-.007, h, 1], [.047, h, .94], [width - .042, h, .79], [width, h, .46]];
    const n = (end - start) * 4;
    const run = sheet(n, profile.length - 1, (u, v) => {
      const i = Math.round((1 - u) * n), block = start + Math.floor(i / 4);
      const [dr, y, shade] = profile[Math.round(v * (profile.length - 1))];
      const joint = i % 4 === 0, wear = .5 + .5 * Math.sin(block * 4.49 + 37 * r);
      const k = shade * (joint ? .413 : .88 + .17 * wear);
      tones.push(k, k * .98, k * .94);
      const seam = v === 1 && base + h >= drop - .001;
      const [x, z] = station(r + dr + (joint && !seam ? .004 : 0), block + [0, .011, .5, .989][i % 4]);
      return [x, base + y - (seam ? 0 : joint ? .006 : .003 * wear), z];
    });
    run.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
    b.add(stone, run);
    if (!start) return;
    for (let i = start; i < end; i++) {
      const [x, z] = station(r + width / 2, i), [u, v] = station(r + width / 2, i + 1);
      s.solid(`Trevi tier ${start}/${i}/${Math.round(base / rise)}`, [(x + u) / 2, base + h / 2, (z + v) / 2],
        [Math.hypot(u - x, v - z) + .029, h, width], Math.atan2(z - v, u - x), true);
    }
    for (const i of [start, end]) {
      const [x, z] = station(r, i), [u, v] = station(r + width, i);
      b.box(s.finish('plaster', '#af9d83'), [(x + u) / 2, base + h / 2, (z + v) / 2],
        [width + .017, h + .003, .071], .009, Math.atan2(z - v, u - x));
    }
  }
  for (let i = 0; i < steps; i++) course(0, sections, radius + i * tread, i * rise, i === steps - 1 ? .18 : tread, rise);
  // Keep ten low risers at the centre and at the sides. At the bends
  // groups of three risers form ledges with a full seat and footrest.
  for (const start of [16, sections - 26]) {
    for (const i of ledges) course(start, start + 10, radius + i * tread, i * rise, tread * 2, rise * 3);
  }
  for (const start of [10, sections - 16])
    course(start, start + 6, radius, 0, streetRadius - radius, drop);
}

function lamp({ b, s, m }: Yard, [x, y, z]: Vec3, id: number) {
  const iron = s.finish('bronze', '#4e4c43'), glass = s.finish('glass', '#857f70');
  glass.userData.lantern = true;
  const at: Vec3 = [x, y, z], n = s.high ? 16 : 10;
  b.turned(iron, at, up, [[.245, 0], [.245, .08], [.207, .13], [.214, .21], [.174, .24], [.165, .83],
    [.19, .86], [.18, .95], [.115, 1.02], [.081, 1.21], [.06, 3.07], [.14, 3.13], [.125, 3.31], [.062, 3.41],
    [.055, 4.03], [.101, 4.08]], n);
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n;
    b.cylinder(iron, [x + .165 * Math.sin(a), y + .55, z + .165 * Math.cos(a)], .012, .54, up, 4);
  }
  s.solid(`Trevi candelabrum ${id}`, [x, y + 1.61, z], [.381, 3.22, .381]);
  for (let i = 0; i <= 4; i++) {
    const p = point(at, .37 + i * Math.PI / 2), d = i ? .754 : 0, h = i ? 3.46 : 4.08;
    if (i) {
      b.pipe(iron, [p(0, 3.24), p(.239, 3.09), p(.56, 3.05), p(d, 3.2), p(d, h)], .033, .19, 7);
      b.pipe(iron, [p(.36, 3.26), p(.31, 3.4), p(.135, 3.37), p(.132, 3.2), p(.47, 3.08)], .021, .095, 6);
    }
    b.turned(iron, p(d, h), up, [[.059, -.069], [.102, .011], [.07, .076], [.155, .113], [.138, .157]], 8);
    b.cylinder(glass, p(d, h + .38), .202, .448, up, 8, .128);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4, c = Math.cos(a), t = Math.sin(a);
      stem(b, iron, p(d + .128 * t, h + .151, .128 * c), p(d + .217 * t, h + .627, .217 * c), .011);
    }
    b.turned(iron, p(d, h), up, [[.193, .58], [.247, .604], [.242, .657], [.215, .667],
      [.198, .72], [.083, .787], [.044, .86], [0, .904]], 8);
    b.cylinder(m.bronze, p(d, h + .639), .248, .024, up, 8);
    b.cylinder(m.bronze, p(d, h + .123), .156, .019, up, 8);
  }
}

function rails(yard: Yard) {
  const { b, s, m } = yard;
  const iron = s.finish('bronze', '#393a35');
  for (const side of sides) {
    const rail = (r: number, i: number, h: number): Vec3 => {
      const [x, z] = station(r, side < 0 ? i : sections - i);
      return [x, h, z];
    };
    for (const [from, to, r] of [[1, 5, streetRadius + .25], [10, 16, court.radius + .275], [16, 26, streetRadius + .25]]) {
      for (let i = from; i <= to; i++) {
        const p = rail(r, i, drop);
        b.turned(m.pale, p, up, [[.21, -.018], [.21, .08], [.18, .12], [.164, .73],
          [.19, .756], [.184, .838], [.144, .893], [.086, .917], [0, .921]], 12);
        if (i === to) break;
        const a = rail(r, i, drop + .693), c = rail(r, i + 1, drop + .693);
        stem(b, iron, a, c, .038, .038, 9);
        stem(b, iron, rail(r, i, drop + .232), rail(r, i + 1, drop + .232), .021);
        s.solid(`Trevi railing ${side}/${from}/${i}`, [(a[0] + c[0]) / 2, drop + .41, (a[2] + c[2]) / 2],
          [Math.hypot(c[0] - a[0], c[2] - a[2]) + .28, .82, .3], Math.atan2(a[2] - c[2], c[0] - a[0]));
      }
    }
    const x = side * 7.21, z = court.straight + court.radius;
    for (const i of [0, 3, 6, 9]) {
      const at: Vec3 = [x, i * court.rise, z + i * court.tread - .097];
      b.turned(iron, at, up, [[.079, 0], [.079, .071], [.038, .132], [.026, .766], [.047, .803], [.034, .9]], 9);
      s.solid(`Trevi handrail ${side}/${i}`, [x, at[1] + .45, at[2]], [.075, .9, court.tread * 3]);
    }
    stem(b, iron, [x, .83, z - .26], [x, drop + .853, z + court.steps * court.tread], .034, .034, 10);
    lamp(yard, rail(court.radius + 1.6 * court.tread, 20, court.rise * 4), side);
  }
}

export function treviCourt(s: Studio, art: CommonSurfaces) {
  const yard = workshop(s);
  walk(yard, art);
  tiers(yard);
  rails(yard);
  yard.b.finish(s.root, 'Piazza di Trevi / gradinate');
}
