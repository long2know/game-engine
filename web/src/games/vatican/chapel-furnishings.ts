import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import { pilasterRelief } from './chapel-ornament';
import { band, bay, centre, fill, half, line, north, oval, sheet, south, tempera, wash } from './chapel-surfaces';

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

function transenna(b: DressingBatch, s: Studio, relief: THREE.Material) {
  const white = s.finish('marble'), stone = s.finish('stone'), bronze = s.finish('bronze'), gold = s.finish('gold');
  const acanthus = pilasterRelief(s.high);
  const z = -110.55, pitch = 1.51, inner = 1.73, length = pitch * 3 + .4;
  for (const sign of [-1, 1]) {
    const axis = centre + sign * (inner + 1.5 * pitch);
    s.solid(`sistine-screen-${sign}`, [axis, 1.91, z], [length, 3.82, .5]);
    for (const [y, h, d, material] of [
      [.09, .18, .49, stone], [.21, .07, .44, white], [.54, .59, .28, white],
      [.86, .064, .353, stone], [.946, .11, .41, white], [1.014, .031, .34, gold],
      [3.32, .095, .36, white], [3.47, .22, .31, stone], [3.609, .06, .42, white],
      [3.736, .059, .45, gold], [3.81, .09, .505, white],
    ] as const) b.box(material, [axis, y, z], [length, h, d]);
    for (let i = 0; i < 34; ++i) b.box(white, [axis + (i - 16.5) * .143, 3.671, z], [.085, .071, .395]);
    for (let i = 0; i < 4; ++i) {
      const x = centre + sign * (inner + pitch * i);
      b.box(white, [x, 1.785, z], [.25, 3.3, .326]);
      for (const [y, h, w] of [[.235, .14, .36], [.93, .22, .357], [1.11, .12, .31],
        [3.07, .06, .31], [3.18, .16, .346], [3.32, .094, .418], [3.909, .108, .33]])
        b.box(white, [x, y, z], [w, h, w + .032]);
      for (const dir of [-1, 1]) {
        const shaft = x + dir * .113;
        b.cylinder(white, [shaft, 2.112, z], .072, 1.901, up, 10, .085);
        for (const y of [1.242, 3.013]) b.cylinder(gold, [shaft, y, z], .092, .046, up, 10);
        b.plane(acanthus, [x, 2.106, z + dir * .169], [.21, 1.855], dir > 0 ? 0 : Math.PI);
        b.cylinder(gold, [x + .084, 3.195, z + dir * .184], .048, .047, across, 12);
        b.cylinder(gold, [x - .084, 3.195, z + dir * .184], .048, .047, across, 12);
      }
      b.turned(white, [x, 3.96, z], up, [
        [.16, 0], [.16, .05], [.11, .067], [.082, .125], [.084, .164], [.147, .214], [.138, .246],
        [.086, .318], [.057, .38], [.066, .416], [.092, .439], [.057, .48], [.123, .555], [.139, .621],
        [.108, .661], [.137, .68], [.133, .724], [.045, .745],
      ], 12);
      b.turned(gold, [x, 4.7, z], up, [[.053, 0], [.074, .055], [.055, .13], [.011, .231], [0, .235]], 10);
      if (i === 3) continue;
      const u = x + sign * pitch / 2;
      for (const dir of [-1, 1]) {
        b.plane(relief, [u, .54, z + dir * .147], [1.23, .561], dir > 0 ? 0 : Math.PI);
        b.plane(relief, [u, 3.47, z + dir * .162], [1.24, .213], dir > 0 ? 0 : Math.PI);
      }
      for (let j = -4; j <= 4; ++j)
        b.box(bronze, [u + j * .136, 2.147, z], [j % 3 ? .022 : .039, 2.265, .035]);
      for (let j = 0; j <= 3; ++j) {
        const y = 1.075 + .715 * j;
        b.box(bronze, [u, y, z], [1.23, .043, .055]);
        if (j === 3) continue;
        for (const k of [-1, 0, 1]) {
          const a = u + k * .408;
          const hoop = new THREE.TorusGeometry(.116, .014, 5, 12);
          b.add(gold, hoop, [a, y + .3575, z]);
          b.cylinder(gold, [a, y + .3575, z], .045, .067, across, 8);
          for (const side of [-1, 1]) {
            for (const tip of [-1, 1]) {
              const rod = new THREE.BoxGeometry(.021, .417, .022).rotateZ(-side * tip * .517);
              b.add(bronze, rod, [a + side * .102, y + .3575 - tip * .17875, z]);
            }
          }
        }
      }
    }
  }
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
      b.box(oak, [u, 1.095, north + .162], [.673, 2.173, .042]);
      for (let j = 0; j < 3; ++j) {
        b.box(ebony, [u, .39 + .7 * j, north + .182], [.51, .559, .042]);
        b.box(oak, [u, .39 + .7 * j, north + .202], [.425, .462, .038]);
      }
      b.cylinder(gold, [u - .214 * dir, 1.08, north + .231], .044, .074, across, 12);
    }
    const bayX = centre + side * 2.947;
    for (const y of [.73, 1.893]) b.box(red, [bayX, y, north + .119], [2.41, .838, .041]);
    b.box(green, [bayX, 1.31, north + .14], [.24, 2.21, .036]);
    b.box(white, [bayX, 1.31, north + .159], [.054, 2.21, .021]);
    b.box(white, [bayX, 1.31, north + .161], [2.57, .054, .021]);
    for (const [r, m] of [[.621, green], [.511, red], [.398, green]] as const)
      b.cylinder(m, [bayX, 1.31, north + .266 - .105 * r], r, .048, across, 32);
  }
  for (let i = 0; i < 3; ++i) {
    const front = -132.44 - .377 * i, back = north + .2, top = (i + 1) * .14;
    const width = 8.62 - .77 * i;
    const at: Vec3 = [centre, top - .07, (front + back) / 2], size: Vec3 = [width, .14, front - back];
    b.box(white, at, size);
    s.solid(`sistine-altar-step-${i}`, at, size, 0, true);
    b.box(white, [centre, top - .024, front + .012], [width, .041, .024]);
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

export function furnish(b: DressingBatch, s: Studio, relief: THREE.Material) {
  const white = s.finish('marble'), red = s.finish('granite'), gold = s.finish('gold');
  const oak = s.finish('wood'), velvet = s.finish('cloth');
  transenna(b, s, relief);
  sanctuary(b, s);
  for (const side of [-1, 1]) {
    const x = centre + side * 2.165;
    b.box(white, [x, 2.5, south - .108], [.51, 5, .216]);
    b.cylinder(red, [x, 2.511, south - .235], .148, 4.43, up, 18, .186);
    for (const y of [.16, 4.83]) {
      b.box(white, [x, y, south - .212], [.529, .32, .417]);
      b.cylinder(gold, [x, y < 1 ? .36 : 4.641, south - .236], .217, .109, up, 18);
    }
    for (let i = 1; i <= 3; ++i) {
      const u = centre + side * (half - .54), z = north + (i + .5) * bay - (i === 3 ? .3 : 0);
      const length = i === 3 ? 5.1 : 5.72;
      b.box(oak, [u, .413, z], [.553, .102, length]);
      b.box(oak, [u + .229 * side, .718, z], [.101, .575, length]);
      b.box(oak, [u + .214 * side, 1.012, z], [.132, .057, length]);
      b.box(velvet, [u - .045 * side, .493, z], [.449, .061, length - .071], .018);
      s.solid(`sistine-stall-${side}-${i}`, [u, .52, z], [.556, 1.04, length]);
      for (let j = -2; j <= 2; ++j) b.box(oak, [u, .181, z + (length - .28) * j / 4], [.485, .362, .096]);
    }
  }
  b.box(white, [centre, 5.103, south - .191], [4.974, .206, .386]);
  const x = centre + half - .792, z = north + 2.5 * bay;
  b.box(white, [x, 3.61, z], [1.417, .174, 4.514]);
  b.box(white, [x - .584, 3.906, z], [.214, .428, 4.484]);
  b.box(white, [x - .584, 4.793, z], [.291, .133, 4.561]);
  for (let i = -2; i <= 2; ++i) {
    b.plane(relief, [x - .708, 3.905, z + i * .884], [.866, .408], -Math.PI / 2);
    const bracket = new THREE.BoxGeometry(1.369, .219, .168).rotateZ(-.47);
    b.add(white, bracket, [x + .092, 3.306, z + i * .995]);
  }
  for (let i = -8; i <= 8; ++i) {
    b.turned(white, [x - .57, 4.12, z + i * .267], up, [
      [.094, 0], [.114, .071], [.081, .119], [.104, .241], [.053, .321],
      [.046, .438], [.068, .47], [.056, .51], [.102, .543], [.102, .623],
    ], 10);
  }
  for (const sign of [-1, 1]) b.box(white, [x + .027, 4.25, z + sign * 2.192], [1.233, 1.113, .139]);
}
