import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import { pierRelief, pilasterRelief } from './chapel-ornament';
import { band, bay, centre, fill, half, line, north, oval, sheet, south, surface, tempera, wash } from './chapel-surfaces';

const up: Vec3 = [0, 1, 0], across: Vec3 = [0, 0, 1];

function frontal(high: boolean) {
  const g = sheet(896, 256, high);
  band(g, 0, 0, 896, 256, '#eee1c6');
  for (const x of [224, 672]) {
    g.save();
    g.translate(x, 0);
    band(g, -186, 9, 372, 247, '#813c2c');
    band(g, -175, 17, 350, 239, '#b77047');
    const cusp = 'M-149 256V174Q-195 166 -157 133Q-162 88 -120 74Q-125 37 -76 37H76Q125 37 120 74Q162 88 157 133Q195 166 149 174V256Z';
    fill(g, cusp, wash(g, 0, 30, 0, 256, '#191b1a', '#3b2821', '#59342c', '#253a35'));
    line(g, cusp, '#f3dfbc', 10);
    line(g, cusp, '#d3aa62', 3);
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      line(g, 'M0 73Q28 39 55 50Q73 64 52 67Q40 63 49 54M9 62L0 82', '#e7cc94', 9);
      g.restore();
    }
    oval(g, 0, 54, 19, 22, '#d8ad6f');
    oval(g, -2, 51, 12, 16, '#fff0c4');
    g.restore();
  }
  return tempera(g, 'Twin marble arcades of the high altar', .048);
}

function carvings(high: boolean) {
  return { relief: pierRelief(high), garland: pierRelief(high, true), acanthus: pilasterRelief(high) };
}

function transenna(b: DressingBatch, s: Studio, { relief, garland, acanthus }: ReturnType<typeof carvings>) {
  const white = s.finish('marble'), stone = s.finish('stone'), brass = s.finish('bronze', '#d6ab68');
  const oak = s.finish('wood'), walnut = s.finish('wood', '#35231c'), gold = s.finish('gold');
  // The screen was moved one bay towards the entrance. Its architrave
  // continues over the open gate, not just over the six metal grilles.
  const z = north + 4 * bay, inner = .97, pitch = (half - inner - .21) / 3, length = pitch * 3 + .42;
  for (const [y, h, d, material] of [
    [3.184, .072, .382, white], [3.29, .14, .306, stone], [3.385, .055, .365, white],
    [3.43, .037, .405, stone], [3.492, .087, .455, white],
  ] as const) b.box(material, [centre, y, z], [2 * half, h, d]);
  for (let i = -44; i <= 44; ++i) b.box(white, [centre + i * .143, 3.429, z], [.082, .045, .431]);
  for (const sign of [-1, 1]) {
    const axis = centre + sign * (inner + 1.5 * pitch);
    s.solid(`sistine-screen-${sign}`, [axis, 1.77, z], [length, 3.54, .46]);
    for (const [y, h, d, material] of [
      [.095, .19, .46, white], [.215, .05, .389, stone], [.281, .082, .411, white],
      [.735, .826, .282, white], [1.175, .058, .354, stone], [1.258, .114, .409, white],
    ] as const) b.box(material, [axis, y, z], [length, h, d]);
    const leaf: Vec3 = [centre + sign * (inner - .145), 1.58, z - .557];
    b.box(walnut, leaf, [.083, 3.09, .795]);
    s.solid(`sistine-gate-${sign}`, leaf, [.14, 3.09, .795]);
    for (let j = 0; j < 4; ++j) {
      const y = .447 + j * .754;
      b.box(oak, [leaf[0], y, leaf[2]], [.111, .681, .65]);
      b.box(walnut, [leaf[0], y, leaf[2]], [.128, .579, .55]);
      b.box(oak, [leaf[0], y, leaf[2]], [.14, .51, .475]);
      b.box(brass, [leaf[0], y, leaf[2] + .361], [.115, .09, .09]);
    }
    for (let i = 0; i < 4; ++i) {
      const x = centre + sign * (inner + pitch * i);
      b.box(white, [x, 1.694, z], [.236, 2.938, .29]);
      for (const [y, h, w] of [[.34, .104, .361], [1.114, .094, .345], [1.355, .089, .312],
        [2.947, .052, .276], [3.044, .146, .313], [3.132, .065, .374], [3.586, .104, .333]])
        b.box(white, [x, y, z], [w, h, w + .045]);
      for (const dir of [-1, 1]) {
        b.box(white, [x + dir * .116, 1.668, z], [.035, 2.553, .327]);
        for (const [y, h] of [[.734, .672], [2.16, 1.514]])
          b.plane(acanthus, [x, y, z + dir * .151], [.193, h], dir > 0 ? 0 : Math.PI);
      }
      b.turned(white, [x, 3.636, z], up, [
        [.184, 0], [.167, .085], [.114, .099], [.092, .179], [.049, .243], [.093, .279],
        [.042, .332], [.063, .41], [.112, .493], [.102, .54], [.06, .651], [.089, .681],
        [.064, .723], [.148, .764], [.172, .843], [.154, .881], [.033, .89],
      ], 12);
      for (const [y, r] of [[3.685, .186], [3.926, .102], [4.147, .116], [4.48, .177]])
        b.cylinder(gold, [x, y, z], r, .036, up, 12);
      b.cylinder(brass, [x, 4.566, z], .012, .126, up, 8, .046);
      if (i === 3) continue;
      const u = x + sign * pitch / 2;
      for (const dir of [-1, 1])
        b.plane(i ? garland : relief, [u, .735, z + dir * .148], [pitch - .265, .802], dir > 0 ? 0 : Math.PI);
      const spacing = (pitch - .247) / 10;
      for (let j = -4; j <= 4; ++j)
        b.box(brass, [u + j * spacing, 2.227, z], [.026, 1.852, .033]);
      for (let k = 1; k < 12; ++k) {
        const y = 1.31 + .153 * k;
        b.box(brass, [u, y, z], [pitch - .219, .023, .034]);
        if (s.high) for (let j = -4; j <= 4; ++j)
          b.box(gold, [u + j * spacing, y, z], [.047, .043, .052]);
      }
    }
  }
}

function cantoria(b: DressingBatch, s: Studio, { relief, garland, acanthus }: ReturnType<typeof carvings>) {
  const white = s.finish('marble'), gold = s.finish('gold'), oak = s.finish('wood'), dark = s.finish('wood', '#35231c');
  const chased = s.finish('bronze').clone();
  chased.name = 'Cantoria / chased bronze';
  chased.map = chased.bumpMap = garland.map;
  chased.bumpScale = .023;
  chased.color.set('#97744e');
  // Fourth bay of the north (Christ) wall, under the Sermon on the Mount.
  // The dark lining stands in for the recess behind the projecting balcony.
  const z = north + 3.5 * bay, wall = centre + half, rail = wall - 1.13, pitch = 1.649;
  b.box(dark, [wall - .14, 3.494, z], [.087, 3.158, 4.974]);
  for (let j = -6; j <= 6; ++j) b.box(oak, [wall - .201, 3.493, z + .396 * j], [.044, 3.135, .046]);
  for (const [y, h, d, w, mat] of [
    [.135, .27, .61, 5.17, white], [.735, .935, .555, 5.12, white], [1.229, .096, .653, 5.16, white],
    [1.609, .684, 1.186, 5.065, white], [1.924, .095, 1.257, 5.211, gold], [2.031, .136, 1.292, 5.249, white],
    [3.449, .15, .303, 5.228, white], [3.548, .055, .326, 5.25, gold],
  ] as const) b.box(mat, [y < 3 ? wall - d / 2 : rail, y, z], [d, h, w]);
  s.solid('sistine-cantoria', [wall - .645, 1.05, z], [1.29, 2.1, 5.24]);
  for (let i = -1; i <= 1; ++i) {
    const u = z + i * pitch;
    b.plane(i ? relief : garland, [wall - .563, .759, u], [1.54, .869], -Math.PI / 2);
    b.plane(garland, [wall - 1.197, 1.588, u], [1.481, .543], -Math.PI / 2);
    for (let j = 0; j < 4; ++j) {
      const at = u + (j - 1.5) * .315;
      b.turned(white, [rail, 2.081, at], up, [
        [.115, 0], [.116, .066], [.074, .114], [.049, .162], [.10, .291], [.127, .424], [.093, .552],
        [.053, .619], [.055, .682], [.093, .739], [.127, .87], [.1, .992], [.048, 1.15], [.116, 1.218], [.116, 1.299],
      ], 10);
      b.cylinder(gold, [rail, 2.735, at], .079, .059, up, 10);
    }
  }
  for (let j = 0; j < 4; ++j) {
    const u = z + (j - 1.5) * pitch;
    b.box(white, [rail, 2.339, u], [.249, 2.17, .169]);
    b.plane(acanthus, [rail - .131, 2.737, u], [.153, 1.079], -Math.PI / 2);
    for (const y of [1.39, 1.787, 2.161, 3.313]) b.box(gold, [rail, y, u], [.27, .053, .195]);
    b.add(white, new THREE.BoxGeometry(.841, .157, .158).rotateZ(-.568), [wall - .782, 1.115, u]);
  }
  for (const side of [-1, 1]) {
    const end = z + side * 2.462, u = z + side * 1.593;
    b.box(white, [wall - .66, 2.74, end], [1.041, 1.46, .169]);
    b.box(dark, [wall - .64, 3.77, end], [1.064, .443, .134]);
    b.box(dark, [rail, 3.77, u], [.162, .437, 1.76]);
    b.plane(chased, [rail - .092, 3.77, u], [1.625, .381], -Math.PI / 2);
    for (const y of [3.582, 3.988]) {
      b.box(gold, [wall - .674, y, end], [1.132, .049, .212]);
      b.box(gold, [rail, y, u], [.217, .049, 1.84]);
    }
    for (const offset of [.732, 2.461]) b.box(gold, [rail, 3.787, z + side * offset], [.227, .401, .075]);
    b.pipe(gold, [[rail, 3.702, z], [rail, 3.73, z + side * .344], [rail, 3.96, z + side * .735]], .016, .16, 6);
  }
  b.turned(gold, [rail, 3.56, z], up, [[.205, 0], [.144, .098], [.118, .213], [.058, .287], [.125, .398]], 16);
  b.box(dark, [rail, 3.995, z], [.831, .096, 1.217]);
  const lectern = new THREE.Shape();
  lectern.moveTo(-.364, 0);
  lectern.lineTo(0, .606);
  lectern.lineTo(.364, 0);
  lectern.closePath();
  b.add(oak, new THREE.ExtrudeGeometry(lectern, { depth: 1.067, bevelEnabled: false }), [rail, 4.04, z - .5335]);
  for (const side of [-1, 1]) {
    const tilt = -side * Math.atan2(.606, .364);
    b.add(dark, new THREE.BoxGeometry(.739, .052, 1.121).rotateZ(tilt), [rail + side * .184, 4.347, z]);
    b.add(oak, new THREE.BoxGeometry(.632, .022, 1.023).rotateZ(tilt), [rail + side * .215, 4.366, z]);
  }
}

function presbytery(b: DressingBatch, s: Studio, inlay: THREE.Material) {
  const white = s.finish('marble'), oak = s.finish('wood'), walnut = s.finish('wood', '#35231c');
  const left = centre - half + .21, right = centre + half - .21;
  // The three sanctuary treads turn down the Moses wall below the papal seat.
  for (let i = 0; i < 3; ++i) {
    const top = (i + 1) * .14, front = north + 6.35 - .37 * i;
    const turn = left + 3.72 - .37 * i, end = north + 11.53 - .37 * i;
    const tread = (id: string, edge: number, start: number, stop: number, uv: [number, number, number, number]) => {
      const x = (edge + left) / 2, z = (start + stop) / 2, width = edge - left, depth = stop - start;
      const at: Vec3 = [x, top - .07, z], size: Vec3 = [width, .14, depth];
      b.box(white, at, size);
      s.solid(`sistine-${id}-step-${i}`, at, size, 0, true);
      b.box(white, [x, top - .024, stop + .012], [width, .041, .024]);
      if (i === 2) b.add(inlay, surface(1, 1, (u, v) => [(u - .5) * (width - .24), 0, (.5 - v) * (depth - .24)],
        uv), [x, top + .004, z]);
    };
    // Reuse the sanctuary and side-carpet fields of the mirrored floor plate.
    tread('altar', right, north + .2, front, [.036, .866, .928, .134]);
    tread('seat', turn, front, end, [.718, .17, .195, .166]);
    b.box(white, [turn + .012, top - .024, (front + end) / 2], [.024, .041, end - front]);
  }
  const x = left + .37, z = north + 7.37;
  b.box(walnut, [x, .812, z], [.55, .094, 5.65]);
  b.box(oak, [x - .226, 1.089, z], [.091, .541, 5.65]);
  b.box(walnut, [x - .213, 1.372, z], [.123, .064, 5.65]);
  for (let j = -2; j <= 2; ++j) {
    b.box(oak, [x, .608, z + j * 1.353], [.505, .382, .086]);
    b.box(walnut, [x - .184, 1.092, z + j * 1.353], [.089, .528, .069]);
  }
  s.solid('sistine-bench', [x, .913, z], [.555, .986, 5.65]);
}

function sanctuary(b: DressingBatch, s: Studio) {
  const white = s.finish('marble'), red = s.finish('granite'), green = s.finish('marble', '#41534a');
  const gold = s.finish('gold'), oak = s.finish('wood'), ebony = s.finish('wood', '#35231c');
  const bronze = s.finish('bronze'), wax = s.finish('plaster', '#fff1cb'), light = s.finish('glass', '#ffcb6d');
  const fire = new THREE.MeshBasicMaterial({ name: 'Cappella / candlelight', color: 0xffeda9, toneMapped: false });
  b.box(green, [centre, 1.236, north + .053], [12.74, 2.47, .111]);
  b.box(white, [centre, 2.404, north + .117], [12.8, .143, .209]);
  for (const side of [-1, 1]) {
    const x = centre + side * 5.104;
    b.box(ebony, [x, 1.16, north + .124], [1.57, 2.32, .08]);
    b.box(white, [x, 2.295, north + .126], [1.77, .128, .211]);
    b.box(gold, [x, 2.211, north + .167], [1.62, .052, .186]);
    for (const dir of [-1, 1]) {
      const u = x + dir * .354;
      b.box(white, [x + dir * .787, 1.085, north + .13], [.16, 2.17, .207]);
      b.box(oak, [u, 1.302, north + .162], [.673, 1.764, .042]);
      for (let j = 0; j < 3; ++j) {
        b.box(ebony, [u, .739 + .564 * j, north + .182], [.51, .465, .042]);
        b.box(oak, [u, .739 + .564 * j, north + .202], [.425, .378, .038]);
      }
      b.cylinder(gold, [u - .214 * dir, 1.303, north + .231], .044, .074, across, 12);
    }
    const bayX = centre + side * 2.947;
    for (const y of [.73, 1.893]) b.box(red, [bayX, y, north + .119], [2.41, .838, .041]);
    b.box(green, [bayX, 1.31, north + .14], [.24, 2.21, .036]);
    b.box(white, [bayX, 1.31, north + .159], [.054, 2.21, .021]);
    b.box(white, [bayX, 1.31, north + .161], [2.57, .054, .021]);
    for (const [r, m] of [[.621, green], [.511, red], [.398, green]] as const)
      b.cylinder(m, [bayX, 1.31, north + .266 - .105 * r], r, .048, across, 32);
  }
  const z = -135.28;
  s.solid('sistine-altar', [centre, 1.06, z], [4.14, 1.28, 1.46]);
  b.box(red, [centre, .49, z], [3.873, .14, 1.216]);
  b.box(green, [centre, .953, z], [3.71, .792, 1.116]);
  b.plane(frontal(s.high), [centre, .959, z + .584], [3.167, .769]);
  for (const side of [-1, 1]) {
    for (const x of [.061, 1.558, 1.795]) {
      b.cylinder(white, [centre + side * x, .943, z + .598], .058, .763, up, 12, .061);
      for (const y of [.601, 1.279]) b.cylinder(white, [centre + side * x, y, z + .598], .081, .094, up, 12);
    }
    for (let i = 0; i < 3; ++i) {
      const x = centre + side * (.558 + i * .515), stand = z - .311, h = 3.086;
      b.turned(bronze, [x, 1.653, stand], up, [
        [.162, 0], [.146, .061], [.079, .1], [.094, .166], [.052, .19], [.029, .284], [.039, .372],
        [.079, .412], [.048, .467], [.026, .489], [.048, 1.07], [.074, 1.13], [.038, 1.19],
        [.061, 1.325], [.129, 1.38], [.113, 1.433],
      ], 13);
      b.cylinder(wax, [x, h + .412, stand], .033, .824, up, 11);
      b.turned(light, [x, h + .824, stand], up, [[0, 0], [.024, .025], [.02, .042], [0, .099]], 8);
      b.add(fire, new THREE.SphereGeometry(.016, 9, 5).scale(1, 1.81, 1), [x, h + .853, stand + .016]);
    }
  }
  b.box(white, [centre, 1.381, z], [4.027, .148, 1.376]);
  b.box(green, [centre, 1.516, z], [3.951, .19, 1.347]);
  b.box(white, [centre, 1.638, z], [4.068, .069, 1.414]);
  for (let j = -1; j <= 1; ++j) {
    const x = centre + j * .955;
    b.cylinder(white, [x, 1.523, z + .681], .119, .027, across, 8);
    b.cylinder(red, [x, 1.523, z + .695], .082, .022, across, 8);
  }
  const axis = z - .313;
  b.turned(bronze, [centre, 1.654, axis], up, [[.243, 0], [.212, .08], [.126, .118], [.085, .287],
    [.117, .328], [.05, .379], [.05, .702], [.128, .746], [.081, .82]], 18);
  for (const [depth, w, material] of [[.042, .12, bronze], [.097, .091, ebony]] as const) {
    b.box(material, [centre, 3.446, axis + depth], [w, 2.09, .073]);
    b.box(material, [centre, 4.091, axis + depth], [1.427, w, .071]);
  }
}

export function furnish(b: DressingBatch, s: Studio, inlay: THREE.Material) {
  const white = s.finish('marble'), oak = s.finish('wood'), walnut = s.finish('wood', '#35231c');
  const stonework = carvings(s.high);
  transenna(b, s, stonework);
  cantoria(b, s, stonework);
  presbytery(b, s, inlay);
  sanctuary(b, s);
  for (const side of [-1, 1]) {
    const x = centre + side * 2.165;
    b.box(white, [x, 2.5, south - .108], [.51, 5, .216]);
    b.box(walnut, [x, 2.5, south - .227], [.452, 5, .141]);
    b.box(oak, [x, 2.5, south - .281], [.347, 5, .092]);
    for (let i = 0; i < 4; ++i) b.box(walnut, [x, .643 + i * 1.232, south - .329], [.236, 1.11, .037]);
    b.box(white, [x, .169, south - .212], [.529, .338, .417]);
  }
  b.box(white, [centre, 5.103, south - .191], [4.974, .206, .386]);
}
