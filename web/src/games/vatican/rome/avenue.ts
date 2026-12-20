import type { Vec3 } from '../../../scene';
import { seed } from '../museums-paint';
import { point, relief, sides, stem, up, type Yard } from '../piazza-stone';
import { bayLength, islandHeight, islandSpan, islandWidth } from './curbs';
import { avenueAxis } from './sites';

export function avenue(w: Yard) {
  const { b, s, m } = w, random = seed(1949);
  const glass = s.finish('glass', '#afb9af'), bronze = s.finish('bronze', '#4e5950');
  glass.userData.lantern = true;
  const flags = ['#a39989', '#978c77', '#90887c', '#a29987', '#948e81'].map(c => s.finish('stone', c));
  const gutter = s.finish('stone', '#554f44');
  const grating = s.finish('bronze', '#443c32'), hole = s.finish('paint', '#211e1a');
  const enamel = s.finish('paint', '#24517c');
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
      const z = 302 + bayLength * i;
      const foot: Vec3 = [avenueAxis(z) + side * (i < 4 ? 14.22 : 12.27), 0, z];
      const island = ![4, 10, 15, 21].includes(i);
      if (island) {
        b.turned(m.pale, foot, up, [[.676, 0], [.676, .78], [.559, .94], [.382, 9.29], [.491, 9.45]], 4);
        b.turned(bronze, foot, up, [[.48, 9.45], [.48, 9.63], [.109, 9.75], [.104, 10.17]], 6);
        b.turned(glass, foot, up, [[.232, 10.16], [.472, 10.936]], 6);
        b.turned(bronze, foot, up, [[.53, 10.929], [.53, 11.015], [.157, 11.288], [0, 11.379]], 6);
        s.solid(`Via / lamp ${side}/${i}`, [foot[0], 4.76, z], [.96, 9.52, .96], Math.PI / 4);
        // Flush inspection covers on the obelisks. Parking markers use the
        // existing shafts, not additional posts in the pedestrian gaps.
        const angle = -side * Math.PI * (i % 3 ? .75 : .25), hatch = point(foot, angle);
        b.plane(i % 4 ? bronze : grating, hatch(0, .407, .479), [.271, .382], angle);
        if (s.high) b.plane(hole, hatch(.086, .423, .48), [.028, .062], angle);
        if (i === (side > 0 ? 1 : 2) || i === (side > 0 ? 8 : 12)) {
          const turn = side > 0 ? Math.PI : 0, at = point(foot, turn);
          b.box(m.pale, at(0, 2.996, .539), [.513, .673, .118], 0, turn);
          b.plane(enamel, at(0, 2.996, .601), [.474, .632], turn);
          for (const [u, v, w, h] of [[-.09, 0, .067, .43], [.022, .182, .194, .066],
            [.022, -.012, .194, .066], [.111, .082, .059, .194]])
            b.plane(m.pale, at(u, 2.996 + v, .606), [w, h], turn);
        }
        if (i === 0 || i === 2 || i === 7 || i === 14 || i === 24) {
          const turn = side > 0 ? 0 : Math.PI, at = point(foot, turn);
          b.box(bronze, at(-.56, 3.26, .291), [1.45, .069, .067], 0, turn);
          b.box(bronze, at(-1.19, 3.16, .36), [.776, .776, .081], 0, turn);
          b.plane(m.white, at(-1.19, 3.16, .404), [.748, .748], turn);
          b.plane(enamel, at(-1.19, 3.16, .407), [.712, .712], turn);
          const sign = point(at(-1.19, 3.16, .411), turn);
          relief(b, m.white, sign(0, 0), [[0, .294], [-.319, -.275], [.319, -.275]], .003, turn);
          b.cylinder(hole, sign(.024, .086, .006), .035, .006, [0, 0, side], 12);
          for (const [x, y, u, v] of [[-.1, -.047, .007, .022], [.007, .022, .081, -.072],
            [.012, .029, -.084, -.182], [-.04, -.079, .076, -.182]])
            stem(b, hole, sign(x, y, .007), sign(u, v, .007), .019);
          for (let k = -2; k <= 2; k++) b.plane(hole, sign(k * .099, -.231, .007), [.061, .028], turn);
          stem(b, bronze, at(0, 3.69, .36), at(-1.03, 3.27, .291), .024);
        }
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
        const span = islandSpan(side, z);
        const q = point([span.x, 0, z], span.yaw);
        const tile = span.length / 16;
        const bed = q(0, islandHeight - .108, span.offset);
        b.box(gutter, bed, [islandWidth, .2, span.depth], 0, span.yaw);
        s.solid(`Via / marciapiede ${side}/${i}`, bed, [islandWidth, .216, span.depth], span.yaw, 'curb');
        for (let k = 0; k < 16; k++) {
          const dz = (k - 7.5) * tile;
          b.box(stone(), q(0, islandHeight - .02, dz), [2.16, .04, tile - .008], 0, span.yaw);
          for (const edge of sides) {
            const height = random() < .075 ? .045 : .076 + random() * .017;
            b.box(stone(), q(edge * 1.208, height / 2, dz + .008 * random()),
              [.238 + random() * .023, height, tile - .029 + random() * .02], 0, span.yaw + .017 * (random() - .5));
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
    }
  }
  b.finish(s.root, 'Roma / lampioni della Conciliazione');
}
