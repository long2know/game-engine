import type { Vec3 } from '../../../scene';
import { seed } from '../museums-paint';
import { point, sides, stem, up, type Yard } from '../piazza-stone';
import { avenueAxis } from './sites';

export function avenue(w: Yard) {
  const { b, s, m } = w, random = seed(1949);
  const glass = s.finish('glass', '#afb9af'), bronze = s.finish('bronze', '#4e5950');
  const flags = ['#a39989', '#978c77', '#90887c', '#a29987', '#948e81'].map(c => s.finish('stone', c));
  const gutter = s.finish('stone', '#554f44');
  const grating = s.finish('bronze', '#443c32'), hole = s.finish('paint', '#211e1a');
  for (const side of sides) {
    // Continue the shared rail past the gap as far as the first palazzi.
    const x = side * 34;
    for (let z = 272; z < 300; z += 4) {
      b.box(m.iron, [x, 0, z], [.129, 2.47, .129]);
      b.box(m.iron, [x, 1.091, z + 2], [.117, .13, 4.125]);
      b.box(m.iron, [x, .48, z + 2], [.108, .083, 4.125]);
      s.solid(`Piazza Pio XII side ${side}/${z}`, [x, .492, z + 2], [.143, 1.448, 4.159]);
    }
    for (let i = 0; i < 27; i++) {
      const z = 302 + 17.17 * i;
      const foot: Vec3 = [avenueAxis(z) + side * (i < 4 ? 14.22 : 12.27), 0, z];
      const island = ![4, 10, 15, 21].includes(i);
      if (island) {
        b.turned(m.pale, foot, up, [[.676, 0], [.676, .78], [.559, .94], [.382, 9.29], [.491, 9.45]], 4);
        b.turned(bronze, foot, up, [[.48, 9.45], [.48, 9.63], [.109, 9.75], [.104, 10.17]], 6);
        b.turned(glass, foot, up, [[.232, 10.16], [.472, 10.936]], 6);
        b.turned(bronze, foot, up, [[.53, 10.929], [.53, 11.015], [.157, 11.288], [0, 11.379]], 6);
        s.solid(`Via / lamp ${side}/${i}`, [foot[0], 4.76, z], [.96, 9.52, .96], Math.PI / 4);
        for (let k = 0; k < 6; k++) {
          const q = point(foot, k * Math.PI / 3);
          stem(b, m.iron, q(0, 10.112, .23), q(0, 10.956, .483), .039);
        }
      }
      const yaw = z < 324 ? 0 : .042;
      const p = point([avenueAxis(z), 0, z], yaw);
      const stone = () => flags[Math.floor(random() * flags.length)];
      // Raised islands beside the carriageway, interrupted at side streets.
      if (island) {
        const x = side * 12.11;
        b.box(gutter, p(x, -.036), [2.68, .168, 17.15], 0, yaw);
        s.solid(`Via / marciapiede ${side}/${i}`, p(x, -.026), [2.68, .216, 17.16], yaw, true);
        for (let k = 0; k < 16; k++) {
          const dz = (k - 7.5) * 17.17 / 16;
          b.box(stone(), p(x, .059, dz), [2.16, .035, 1.065], 0, yaw);
          for (const edge of sides) {
            const height = random() < .075 ? .045 : .076 + random() * .017;
            b.box(stone(), p(x + edge * 1.208, height / 2, dz + .008 * random()),
              [.238 + random() * .023, height, 1.044 + random() * .02], 0, yaw + .017 * (random() - .5));
          }
        }
        if (i % 2 === 0) {
          const a = side * 10.515, d = random() * 12 - 6;
          b.box(grating, p(a, .005, d), [.446, .022, .758], 0, yaw);
          b.box(hole, p(a, .014, d), [.371, .012, .681], 0, yaw);
          for (let k = -6; k <= 6; k++)
            b.box(grating, p(a, .022, d + k * .053), [.38, .014, .021], 0, yaw);
          b.box(grating, p(a, .021, d), [.027, .016, .696], 0, yaw);
        }
      }
      for (let k = 0; k < 12; k++) {
        const dz = (k - 5.5) * 17.17 / 12;
        b.box(random() < .1 ? stone() : m.pale, p(side * 4.71, .004, dz),
          [.16 + random() * .025, .016, 1.39 + random() * .036], 0, yaw);
      }
      if (i % 3 === 1) for (let j = 0; j < 5; j++)
        b.box(j === 1 ? m.sand : m.limestone, p(side * (5.7 + j * 1.041), .008, 5.82), [.44, .018, 2.27], 0, yaw);
    }
  }
  b.finish(s.root, 'Roma / lampioni della Conciliazione');
}
