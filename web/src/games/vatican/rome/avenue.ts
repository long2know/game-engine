import type { Vec3 } from '../../../scene';
import { point, sides, stem, up, type Yard } from '../piazza-stone';

export function avenue({ b, s, m }: Yard) {
  const glass = s.finish('glass', '#afb9af'), bronze = s.finish('bronze', '#4e5950');
  const center = (z: number) => Math.max(0, (z - 324) * .042);
  const road = s.finish('granite', '#797068');
  for (const side of sides) {
    for (let i = 0; i < 27; i++) {
      const z = 302 + 17.17 * i;
      const foot: Vec3 = [center(z) + side * (i < 4 ? 14.22 : 12.27), 0, z];
      if (![4, 10, 15, 21].includes(i)) {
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
      const p = point([center(z), 0, z], z < 324 ? 0 : .042);
      for (const x of [4.71, 10.87, 13.35]) b.box(m.pale, p(side * x, .013), [.186, .012, 17.21], 0, z < 324 ? 0 : .042);
      b.box(road, p(side * 12.13, -.072), [2.41, .161, 17.21], 0, z < 324 ? 0 : .042);
      if (i % 3 === 1) for (let j = 0; j < 5; j++)
        b.box(m.limestone, p(side * (5.7 + j * 1.041), .016, 5.82), [.44, .018, 2.27]);
    }
  }
  b.finish(s.root, 'Roma / lampioni della Conciliazione');
}
