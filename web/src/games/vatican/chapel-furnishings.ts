import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import { pilasterRelief } from './chapel-ornament';
import { band, bay, centre, half, line, north, oval, sheet, south, star, tempera } from './chapel-surfaces';

const up: Vec3 = [0, 1, 0], across: Vec3 = [0, 0, 1];

function frontal(high: boolean) {
  const g = sheet(896, 256, high);
  band(g, 0, 0, 896, 256, '#8e3029');
  for (let j = 0; j < 9; ++j) {
    for (let i = 0; i < 30; ++i) star(g, i * 32 + (j % 2) * 16, j * 32, 11, '#daa07470', 6);
  }
  for (const y of [8, 236]) {
    band(g, 0, y, 896, 12, '#cc9848');
    band(g, 0, y + 6, 896, 3, '#fae097');
  }
  for (let i = -2; i <= 2; ++i) {
    const x = 448 + 183 * i;
    g.save();
    g.translate(x, 126);
    for (let j = 0; j < 12; ++j) {
      g.rotate(Math.PI / 6);
      oval(g, 64, 0, 24, 8, '#d9a054');
      oval(g, 66, 0, 15, 4, '#f5df9f');
    }
    oval(g, 0, 0, 61, 61, '#d89a45');
    oval(g, 0, 0, 56, 56, '#56422d');
    oval(g, 0, 0, 51, 51, '#792622');
    line(g, 'M0 -45V44M-33 -14H33', '#ce9444', 15);
    line(g, 'M0 -45V44M-33 -14H33', '#ffe3a0', 7);
    g.restore();
  }
  return tempera(g, 'Embroidered altar frontal', .1);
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

function sanctuary(b: DressingBatch, s: Studio, relief: THREE.Material) {
  const white = s.finish('marble'), red = s.finish('granite'), green = s.finish('marble', '#41534a');
  const gold = s.finish('gold'), oak = s.finish('wood'), ebony = s.finish('wood', '#35231c'), velvet = s.finish('cloth');
  const linen = s.finish('cloth', '#fff4d8'), wax = s.finish('plaster', '#fedf9b'), light = s.finish('glass', '#ffcb6d');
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
    const bayX = centre + side * 3.173;
    b.box(red, [bayX, 1.26, north + .124], [1.65, 1.76, .051]);
    b.plane(relief, [bayX, 1.305, north + .164], [1.43, .768]);
  }
  for (let i = 0; i < 3; ++i) {
    const front = -132.44 - .377 * i, back = north + .2, top = (i + 1) * .14;
    const width = 8.62 - .77 * i;
    const at: Vec3 = [centre, top - .07, (front + back) / 2], size: Vec3 = [width, .14, front - back];
    b.box(white, at, size);
    s.solid(`sistine-altar-step-${i}`, at, size, 0, true);
    b.box(red, [centre, top - .037, front + .009], [width, .032, .021]);
    b.box(velvet, [centre, top + .005, at[2]], [2.236, .013, size[2] + .025]);
    b.box(velvet, [centre, top - .06, front + .026], [2.236, .14, .011]);
    for (const side of [-1, 1]) b.box(gold, [centre + side * 1.044, top + .014, at[2]], [.031, .006, size[2]]);
  }
  const z = -135.28;
  s.solid('sistine-altar', [centre, 1.06, z], [4.14, 1.28, 1.46]);
  b.box(red, [centre, .49, z], [3.873, .14, 1.216]);
  b.box(green, [centre, .953, z], [3.71, .792, 1.116]);
  b.plane(frontal(s.high), [centre, .959, z + .584], [2.799, .769]);
  for (const side of [-1, 1]) {
    for (const x of [1.467, 1.755]) {
      b.cylinder(white, [centre + side * x, .943, z + .563], .091, .763, up, 14, .116);
      for (const y of [.601, 1.279]) b.cylinder(gold, [centre + side * x, y, z + .563], .132, .094, up, 14);
    }
    for (let i = 0; i < 3; ++i) {
      const x = centre + side * (.774 + i * .464), stand = z - .311, h = 2.409 - i * .072;
      b.turned(gold, [x, 1.653, stand], up, [
        [.162, 0], [.146, .061], [.079, .1], [.094, .166], [.052, .19], [.029, .284], [.039, .372],
        [.079, .412], [.048, .467], [.026, .489], [.061, h - 1.761], [.129, h - 1.7], [.113, h - 1.651],
      ], 13);
      b.cylinder(wax, [x, h + .186, stand], .044, .38, up, 11);
      b.turned(light, [x, h + .376, stand], up, [[0, 0], [.041, .042], [.035, .07], [0, .174]], 8);
      b.add(fire, new THREE.SphereGeometry(.032, 9, 5).scale(1, 1.81, 1), [x, h + .428, stand + .016]);
    }
  }
  b.box(white, [centre, 1.381, z], [4.027, .148, 1.376]);
  b.box(linen, [centre, 1.473, z], [4.091, .046, 1.436]);
  b.box(linen, [centre, 1.375, z + .692], [4.097, .213, .062]);
  b.box(gold, [centre, 1.308, z + .726], [4.09, .022, .013]);
  b.box(white, [centre, 1.578, z - .314], [3.827, .161, .445]);
  b.box(gold, [centre, 1.617, z - .081], [3.863, .037, .03]);
  const axis = z - .313;
  b.turned(gold, [centre, 1.654, axis], up, [[.243, 0], [.212, .08], [.126, .118], [.085, .287], [.117, .328], [.05, .379]], 18);
  for (let i = 0; i < 24; ++i) {
    const ray = new THREE.BoxGeometry(.013, i % 2 ? .572 : .72, .024).rotateZ(i * Math.PI / 24);
    b.add(gold, ray, [centre, 2.978, axis]);
  }
  for (const [depth, w, material] of [[.042, .119, gold], [.097, .062, ebony]] as const) {
    b.box(material, [centre, 2.761, axis + depth], [w, 1.582, .073]);
    b.box(material, [centre, 2.978, axis + depth], [1.026, w, .071]);
  }
  for (const [x, y] of [[-.52, 2.978], [.52, 2.978], [0, 3.57], [0, 2.978]])
    b.cylinder(gold, [centre + x, y, axis + .119], .092, .098, across, 8);
}

export function furnish(b: DressingBatch, s: Studio, relief: THREE.Material) {
  const white = s.finish('marble'), red = s.finish('granite'), gold = s.finish('gold');
  const oak = s.finish('wood'), velvet = s.finish('cloth');
  transenna(b, s, relief);
  sanctuary(b, s, relief);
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
