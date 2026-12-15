import * as THREE from 'three';
import { half, sheet, turn } from '../basilica-masonry';
import { sides, up } from '../piazza-stone';
import {
  arch, chord, clear, column, detail, eye, face, inside, pediment, pilaster, polar, radius, railing, sector,
  type Crop, type Face, type Plate, type Works,
} from './pantheon-stone';

const order = 11.64, spring = 13.34;
const reveal = Math.asin(clear / radius);

function pavement({ b, m }: Works) {
  // Broad, scuffed glints from the three biggest shapes: open sky, portal
  // and the rhythm of the great order. No second render pass over the city.
  m.floor.onBeforeCompile = shader => {
    const rays = 'varying vec3 pavementPoint, pavementRay;\n';
    shader.vertexShader = rays + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      pavementPoint = position;
      pavementRay = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
    `);
    shader.fragmentShader = rays + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      vec2 p = pavementPoint.xz;
      vec3 r = normalize(pavementRay * vec3(1.,-1.,1.));
      float scuff = .034 * sin(p.x * 3.1 + .57 * p.y) + .012 * cos(p.y * 44.);
      vec2 d = r.xz / max(.001, length(r.xz));
      float b = dot(d,p), reach = sqrt(max(.0, b*b + ${radius * radius} - dot(p,p))) - b;
      vec2 wall = p + d * reach;
      float h = reach * r.y / max(.001, length(r.xz));
      float portal = smoothstep(19., 21., wall.x) * (1. - smoothstep(1., 3., abs(wall.y) + 9. * scuff))
        * (1. - smoothstep(6., 8., h));
      float columns = smoothstep(.1, .93, cos(48. * atan(wall.y,wall.x) + 18. * scuff));
      float grazing = pow(max(.0, 1. - abs(r.y)), 4.);
      float oculus = length(p + r.xz * ${radius * 2} / max(.001, r.y));
      vec3 shine = vec3(1., .843, .719) * (.046 + columns * .121 + .55 * portal) * grazing;
      shine += vec3(.51, .68, 1.) * .44 * (1. - smoothstep(2.4, ${eye + 1.6}, oculus + scuff * 33.));
      outgoingLight = (outgoingLight + shine) * (1. - .33 * smoothstep(16., 22., length(p)));
      #include <opaque_fragment>
    `);
  };
  const g = new THREE.CircleGeometry(26.36, 96).rotateX(-half);
  const p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, .25 + p.getZ(i) / 8.9, .75 + p.getX(i) / 8.9);
  b.add(m.floor, g, [0, .009, 0]);
  b.add(m.stone, new THREE.PlaneGeometry(6.3, 8.9).rotateX(-half), [24.13, .006, 0]);
  for (const side of sides) {
    for (const x of [-.12, .12]) b.add(m.black, new THREE.CircleGeometry(.036, 10).rotateX(-half), [x, .012, side * .12]);
    for (const z of [-2.25, 2.25, 0]) for (const x of [-2.25, 0, 2.25]) {
      b.add(m.black, new THREE.CircleGeometry(.026, 8).rotateX(-half), [x + side * .106, .011, z - .247]);
    }
  }
}

function moulding(w: Works, m: Plate, a: number, span: number, y: number, h: number, depth: number) {
  w.b.add(m, sheet(Math.ceil(80 * span / turn), 3, (u, v) => {
    const r = v === 0 || v === 1 ? radius + .09 : radius - depth;
    return polar(a + span * u, r, y + (v < .5 ? 0 : h));
  }));
}

function principalOrder(w: Works) {
  const { m, b } = w;
  for (const start of [reveal, Math.PI + reveal]) {
    const span = Math.PI - 2 * reveal;
    for (const [y, h, depth, mat] of [
      [order, .39, .32, m.pale], [12.03, .49, .158, m.green], [12.52, .25, .31, m.cream],
      [12.77, .15, .41, m.worn], [12.92, .425, .64, m.pale], [13.345, .14, .74, m.cream],
    ] as const) moulding(w, mat, start, span, y, h, depth);
    b.add(m.cream, sheet(42, 1, (u, v) => polar(start + u * span, radius, 13.45 + v * (radius - 13.45))));
  }
  for (const a of [0, Math.PI]) {
    const f = inside(w, a, chord);
    f.add(m.cream, sheet(32, 1, (u, v) => {
      const x = -clear * Math.cos(u * Math.PI);
      const sill = spring + clear * Math.sin(u * Math.PI);
      return [x, sill + (radius - sill) * v, chord - Math.sqrt(radius ** 2 - x * x)];
    }));
    arch(f, spring, clear, .48, .081, m.pale);
    arch(f, spring, clear + .48, .11, .086, m.green);
    arch(f, spring, clear + .59, .12, .09, m.pale);
    f.box(m.pale, [0, 18.34, .09], [.86, .67, .26]);
    for (const sign of sides) {
      f.box(m.pale, [sign * 5.02, 13.08, .06], [1.95, .583, 2.37]);
      f.box(m.green, [sign * 5.065, 12.37, .07], [1.57, .88, 1.72]);
      f.box(m.pale, [sign * 5.065, 11.83, .09], [1.86, .39, 1.98]);
    }
  }
  for (const [y, h, depth, mat] of [
    [13.5, .29, .32, m.worn], [13.79, .32, .26, m.pale],
    [20.22, .18, .17, m.green], [20.4, .39, .27, m.cream],
    [20.79, .204, .395, m.worn], [20.994, .51, .53, m.pale], [21.504, .19, .65, m.cream],
  ] as const) {
    if (y > 20) moulding(w, mat, 0, turn, y, h, depth);
    else for (const a of [reveal, Math.PI + reveal]) moulding(w, mat, a, Math.PI - reveal * 2, y, h, depth);
  }
}

function attic(w: Works) {
  const { m } = w;
  for (let i = 0; i < 16; i++) {
    const a = i * sector / 2;
    const f = inside(w, a, radius - .12);
    const antique = i === 10;
    if (i % 8 === 0) {
      f.panel(m.relief, [0, 1024, 352, 512], [0, 19.355, .026], 5.61, 1.58);
      continue;
    }
    f.box(m.pale, [0, 16.74, .058], [3.4, 4.65, .28]);
    f.box(m.shadow, [0, 16.76, .205], [2.87, 4.16, .053]);
    if (i % 3 === 1 || antique) f.panel(m.relief, [352, 1024, 256, 512], [0, 16.75, .237], 2.695, 4.02);
    else {
      f.box(m.grey, [0, 16.117, .238], [2.69, 2.74, .014]);
      for (const h of [15.644, 16.639, 17.464]) f.box(m.green, [0, h, .251], [2.686, .045, .054]);
    }
    for (const side of sides) {
      f.box(antique ? m.porphyry : m.pale, [side * 1.564, 16.71, .29], [.223, 4.56, .32]);
    }
    f.box(m.cream, [0, 14.521, .26], [3.69, .24, .7]);
    if (antique) f.box(m.pale, [0, 19.055, .29], [3.58, .432, .63]);
    else pediment(f, 18.934, 3.79, .23);
    if (i % 8 === 7) continue;
    const panel = inside(w, a + sector / 4, radius - .18);
    if (i === 9 || i === 10) {
      for (const side of sides) {
        panel.box(m.porphyry, [side * 1.924, 17.148, .13], [.584, 6.183, .23]);
        panel.box(m.cream, [side * 1.924, 20.024, .14], [.818, .39, .38]);
        panel.box(m.cream, [side * 1.924, 14.22, .14], [.818, .31, .38]);
      }
      panel.panel(m.relief, [0, 1024, 352, 512], [0, 17.11, .11], 2.78, 4.12);
      for (const h of [14.616, 19.584]) panel.add(m.porphyry, new THREE.CircleGeometry(.37, 14), [0, h, .19]);
    } else panel.panel(m.relief, [0, 1024, 352, 512], [0, 17.157, .06], 4.44, 5.78);
  }
}

function aedicule(w: Works, i: number) {
  const { m, b, solid } = w;
  const a = (i + .5) * sector, span = sector - 2 * reveal;
  const f = inside(w, a, radius - .1);
  b.add(m.yellow, sheet(6, 1, (u, v) => polar(a + (u - .5) * span, radius, v * order)));
  for (let j = -1; j <= 1; j++) {
    const t = a + j * span / 3;
    solid('rotunda pier', polar(t, radius + .457, 5), [2.79, 10, .995], -half - t);
  }
  for (const h of [.55, 1.87, 7.3, 8.43, 11]) {
    moulding(w, m.green, a - span / 2, span, h, .178, .108);
    moulding(w, m.pale, a - span / 2, span, h + .18, .116, .111);
  }
  const base = 1.883;
  f.box(m.pale, [0, .88, .54], [3.81, 1.76, 1.33], 'aedicule');
  f.panel(m.relief, [1536, 1536, 512, 512], [0, .91, 1.214], 3.8, 1.55);
  f.panel(m.relief, [1536, 1280, 512, 88], [0, 11.126, .27], 6.65, .961);
  for (const h of [.17, 1.714]) f.box(m.cream, [0, h, .581], [4.02, .279, 1.493]);
  f.box(m.green, [0, 4.43, .183], [3.19, 5.26, .38]);
  f.box(m.pale, [0, 4.31, .385], [2.18, 4.89, .141]);
  f.box(m.green, [0, 4.18, .469], [1.824, 4.45, .058]);
  for (const y of [2.176, 6.362]) f.box(m.yellow, [0, y, .471], [1.945, .112, .103]);
  const pair = face(w, f.toWorld(0, base, 0), f.yaw);
  for (const sign of sides) {
    if (!((i === 3 && sign > 0) || (i === 4 && sign < 0))) pilaster(f, sign * 3.478, .395, order);
    column(pair, sign * 1.468, .937, 5.181, .267, i === 2 || i === 5 ? m.porphyry : i % 3 ? m.grey : m.cream);
    f.box(m.cream, [sign * .945, 4.27, .494], [.093, 4.144, .107]);
    const edge = inside(w, a + sign * .116, radius - .13);
    edge.box(m.green, [0, 4.47, .043], [.976, 3.54, .155]);
    edge.panel(m.relief, [1536, 1536, 512, 512], [0, 4.47, .126], .785, 3.299);
    if (i === 2 && sign < 0) edge.panel(m.relief, [1792, 512, 256, 326], [0, 4.58, .171], .82, 1.193);
    edge.panel(m.relief, [1536, 1368, 178, 168], [0, 9.681, .144], 1.58, 1.54);
  }
  f.box(m.pale, [0, 7.149, .67], [3.69, .238, 1.31]);
  f.box(m.green, [0, 7.48, .67], [3.62, .453, 1.156]);
  f.panel(m.front, [1520, 888, 528, 88], [0, 7.667, 1.362], 3.703, .105);
  pediment(f, 7.831, 4.226, 1.136, i % 4 === 1 || i % 4 === 2);
  const crop: Crop = [256 * (7 - i), 0, 256, 512];
  const carved = i > 0 && i < 6;
  if (carved) {
    f.box(m.pale, [0, 2.055, .746], [1.659, .311, .84]);
    const relief = sheet(10, 13, (u, v) => {
      const depth = Math.sin(Math.PI * u) * (.48 + .106 * Math.cos(21 * u + v));
      return [(u - .5) * 1.928, 2.18 + v * (i === 2 ? 3.06 : 3.979), .542 + depth];
    });
    f.add(m.relief, detail(m.relief, crop, relief));
  } else f.panel(m.relief, crop, [0, 4.203, .51], 1.784, 4.321);
  if (i === 2) {
    f.box(m.shadow, [0, .9, 1.244], [2.88, 1.15, .111]);
    f.box(m.pale, [0, .86, 1.369], [2.533, .817, .413], 'Raphael’s tomb');
    f.box(m.cream, [0, 1.31, 1.353], [2.664, .124, .53]);
    f.panel(m.relief, [1792, 838, 256, 186], [0, .865, 1.583], 2.35, .814);
    railing(f, 3.324, 2.021);
  }
}

function semicircle(f: Face, m: Plate, r: number, y: number, h: number, n = 24) {
  f.add(m, sheet(n, 1, (u, v) => [-r * Math.cos(u * Math.PI), y + h * v, -r * Math.sin(u * Math.PI)]));
}

function memorial(f: Face, east: boolean) {
  const { m } = f.w;
  semicircle(f, m.green, clear, 0, order);
  for (const y of [.39, 1.8, 8.35, 9.25, 11.19]) semicircle(f, m.cream, clear - .117, y, .295);
  for (let k = -3; k <= 3; k++) {
    const a = k * .45;
    const panel = face(f.w, f.toWorld(4.28 * Math.sin(a), 0, -4.28 * Math.cos(a)), f.yaw - a);
    panel.panel(m.relief, [0, 1024, 352, 512], [0, 5.413, .01], 1.61, 5.65);
    panel.box(m.cream, [.926, 5.5, .085], [.22, 6.8, .262]);
    if (Math.abs(k) === 2 && east) panel.panel(m.relief, [1152, 1024, 384, 512], [0, 5.108, .097], 1.52, 3.76);
  }
  f.box(m.bronze, [0, 4.299, -3.475], [4.73, 4.97, .983]);
  f.panel(m.relief, [east ? 1024 : 512, 512, 512, 512], [0, 4.42, -2.974], 4.67, 4.69);
  for (const sign of sides) {
    f.box(m.brass, [sign * 2.36, 4.39, -2.97], [.123, 4.73, .17]);
    f.box(m.bronze, [sign * 2.28, 1.02, -2.97], [.379, 1.885, .739]);
  }
  for (const h of [1.91, 6.87]) f.box(m.brass, [0, h, -3.093], [4.96, .153, .581]);
  f.box(m.porphyry, [0, .975, -3.164], [4.64, 1.95, .835]);
  f.box(m.pale, [0, .58, -2.173], [2.896, 1.16, 1.23]);
  f.box(m.cream, [0, 1.19, -2.173], [3.133, .175, 1.42]);
  f.w.b.turned(m.gold, f.toWorld(0, 0, -1.41), up, [[.029, 5.8], [.429, 6.385], [.36, 6.53],
    [.128, 6.61], [.021, 7.29], [.021, 11.67]], 10);
}

function chapel(f: Face, i: number) {
  const { m } = f.w;
  const raw = i === 3 || i === 5;
  f.box(m.worn, [0, 5.81, -4.384], [9.48, 11.64, .49]);
  for (const sign of sides) {
    f.box(m.stone, [sign * (clear + .291), 5.82, -2.11], [.59, 11.64, 4.26]);
    f.box(m.cream, [sign * 3.126, 5.04, -3.945], [.62, 10.1, .51]);
  }
  if (raw) f.panel(m.relief, [1024, 1536, 512, 512], [0, 5.82, -4.126], 8.889, 11.64);
  const slot = (i - 1) / 2;
  f.box(m.green, [0, 4.683, -3.931], [3.224, 6.212, .469]);
  f.box(m.cream, [0, 4.655, -3.642], [2.919, 5.94, .19]);
  f.panel(m.relief, [slot * 256, 1536, 256, 512], [0, 4.81, -3.525], 2.585, 5.113);
  f.box(m.pale, [0, .921, -2.729], [3.26, 1.842, 1.315]);
  f.box(m.cream, [0, 1.84, -2.729], [3.47, .21, 1.404]);
  f.box(m.porphyry, [0, .985, -2.065], [2.757, 1.229, .074]);
  if (!raw) pediment(f, 7.93, 3.863, -3.564, true);
}

function apse(f: Face) {
  const { m, b } = f.w;
  semicircle(f, m.yellow, clear, 0, spring);
  for (const [y, height, depth, mat] of [[9.95, .29, .1, m.green], [11.49, .45, .1, m.pale],
    [11.94, .65, .2, m.green], [12.59, .43, .34, m.cream], [13.02, .34, .38, m.pale]] as const) {
    semicircle(f, mat, clear - depth, y, height);
  }
  const bowl = sheet(24, 9, (u, v) => [
    -clear * Math.cos(Math.PI * u) * Math.cos(half * v), spring + clear * Math.sin(half * v),
    -clear * Math.sin(Math.PI * u) * Math.cos(half * v),
  ]);
  const p = bowl.getAttribute('position'), uv = bowl.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, .502 + .412 * p.getX(i) / clear, .181 + .732 * (p.getY(i) - spring) / clear);
  }
  f.add(m.yellow, bowl.clone(), [0, .035, -.034]);
  f.add(m.relief, detail(m.relief, [0, 512, 512, 384], bowl));
  for (const sign of sides) column(f, sign * 5.07, .903, order, .576, m.yellow);
  for (let i = -6; i <= 6; i++) {
    const a = i * Math.PI / 13;
    const chair = face(f.w, f.toWorld(4.027 * Math.sin(a), 0, -4.027 * Math.cos(a)), f.yaw - a);
    chair.box(m.wood, [0, 2.034, 0], [1.015, 4.069, .376], 'choir');
    chair.box(m.wood, [0, 1.47, .35], [1.004, .26, .67]);
    chair.panel(m.relief, [1576, 1063, 133, 188], [0, 3.17, .192], .963, 1.737);
    chair.add(m.wood, new THREE.ConeGeometry(.545, .61, 4).rotateY(sector), [0, 4.313, -.02]);
    if (i % 2) {
      chair.box(m.green, [0, 7.7, -.12], [.372, 7.245, .113]);
      chair.box(m.pale, [0, 7.59, -.032], [.19, 7.068, .11]);
    }
  }
  f.box(m.green, [0, 6.81, -4.125], [2.031, 2.969, .433]);
  f.box(m.gold, [0, 6.81, -3.9], [1.644, 2.51, .18]);
  const icon = m.relief.clone();
  icon.emissive.set('#fbd492');
  icon.emissiveIntensity = 1.18;
  icon.emissiveMap = icon.map;
  f.panel(icon, [1536, 512, 256, 512], [0, 6.81, -3.789], 1.534, 2.412);
  for (let j = 0; j < 3; j++) {
    const span = 11.1 - j * .78, depth = 6.881 - j * .427;
    f.box(m.cream, [0, .072 + j * .144, depth / 2 - 2.087], [span, .144, depth], 'sanctuary dais');
  }
  for (const [z, y] of [[-.683, .47], [2.408, .43]]) {
    f.box(m.pale, [0, y + .688, z], [3.94, 1.376, 1.27], 'high altar');
    f.box(m.cream, [0, y + 1.401, z], [4.089, .222, 1.443]);
    f.panel(m.relief, [0, 896, 512, 128], [0, y + .695, z + .648], 3.48, 1.05);
  }
  for (let i = -3; i <= 3; i++) {
    const at = f.toWorld(i * .582, 1.97, -.652);
    b.turned(m.gold, at, up, [[.168, 0], [.185, .193], [.063, .364],
      [.049, .798], [.129, .94], [.074, 1.169], [.19, 1.42]], 8);
    if (i === 0) {
      f.box(m.gold, [0, 4.27, -.66], [.114, 1.966, .16]);
      f.box(m.gold, [0, 4.682, -.66], [1.06, .11, .16]);
    } else {
      b.cylinder(m.pale, f.toWorld(i * .582, 3.921, -.652), .046, 1.151, up, 6);
      b.add(f.w.s.finish('glass', '#ffc369'), new THREE.OctahedronGeometry(.083).scale(.58, 1.38, .58),
        f.toWorld(i * .582, 4.57, -.652));
    }
  }
  railing(f, 11.26, 5.01);
}

function pews(w: Works) {
  const { m } = w;
  for (const side of sides) for (let i = 0; i < 5; i++) {
    const bench = face(w, [-13.916 + i * 1.414, 0, 3.584 * side], -half);
    bench.box(m.wood, [0, .481, 0], [4.72, .097, .62]);
    bench.box(m.wood, [0, .767, -.297], [4.72, .512, .095]);
    for (const y of [.534, 1.024]) bench.box(m.wood, [0, y, -.299], [4.84, .063, .155]);
    for (const x of [-2.243, 0, 2.243]) bench.box(m.wood, [x, .36, .006], [.108, .72, .625]);
    bench.hit('pew', [0, .495, 0], [4.72, .99, .676]);
  }
}

export function interior(w: Works) {
  pavement(w);
  principalOrder(w);
  attic(w);
  for (let i = 0; i < 8; i++) {
    aedicule(w, i);
    if (i === 0) continue;
    const f = inside(w, sector * i, chord);
    if (i === 4) {
      apse(f);
      continue;
    }
    const { m } = w;
    const royal = i % 2 === 0;
    if (royal) memorial(f, i === 2);
    else chapel(f, i);
    f.box(m.worn, [0, order, -2.15], [9.195, .21, 4.94]);
    for (const side of sides) column(f, side * 1.721, -.248, order, .568, royal ? m.pale : m.yellow);
    railing(f, 8.816, .806);
  }
  pews(w);
}
