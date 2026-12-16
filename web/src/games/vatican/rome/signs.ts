import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { line, sheet } from '../museums-paint';
import { point, sides, up, workshop } from '../piazza-stone';
import { grade, type Town } from './terrain';

// Normal points towards the approaching pedestrian. A blade turns relative
// to that view, so the return direction can differ on the opposite face.
const east = Math.PI, north = Math.PI / 2;
const signs: [Vec2, number, string, number, string, number][] = [
  [[14.68, 312], east, 'Castel Sant’Angelo', 0, 'San Pietro', 0],
  [[2, 469], east, 'Piazza Pia', 0, 'San Pietro', 0],
  [[27, 771], east, 'Castel Sant’Angelo', 0, 'San Pietro', 0],
  [[31, 923], east, 'Ponte Sant’Angelo', 1, 'San Pietro', 0],
  [[-127, 939], north, 'Piazza Navona', -1, 'Castel Sant’Angelo', 0],
  [[-180, 1020], north + .61, 'Via dei Coronari', -1, 'Ponte Sant’Angelo', 0],
  [[-199, 1495], east, 'Piazza Navona', 1, 'Via dei Coronari', 0],
  [[-342, 1513], north, 'Pantheon', -1, 'Fontana del Nettuno', 0],
  [[-319, 1558], -north, 'Pantheon', 1, 'Piazza Navona', 0],
  [[-323, 1829], east, 'Fontana di Trevi', 0, 'Pantheon', -1],
  [[-231, 2131], east, 'Fontana di Trevi', 0, 'Pantheon', 0],
  [[-239, 2138], 0, 'Piazza Venezia', -1, 'Fontana di Trevi', 0],
  [[-679, 2251], north, 'Vittoriano', 0, 'Via del Corso', 0],
  [[-746, 2321], north, 'Colosseo', -1, 'Piazza Venezia', 0],
  [[-937, 2567], 2.49, 'Foro Romano', 1, 'Piazza Venezia', 0],
  [[-1192, 2924], 2.49, 'Colosseo', 0, 'Fori Imperiali', 0],
  [[-1359, 2955], north, 'Palatino', 0, 'Colosseo', 1],
  [[-1451, 2937], north, 'Palatino', 1, 'Arco di Costantino', 0],
];

export function signposts(s: Studio, town: Town) {
  const { m, b } = workshop(s);
  const labels = sheet('Roma / itinerari pedonali', 1280, signs.length * 112, s.high, g => {
    signs.forEach(([, , a, f, b, r], row) => {
      for (const [i, [name, direction]] of ([[a, f], [b, r]] as const).entries()) {
        g.save();
        g.translate(i * 640, row * 112);
        g.fillStyle = '#763f2c'; g.fillRect(0, 0, 640, 112);
        g.strokeStyle = '#ede2c9'; g.lineWidth = 4; g.strokeRect(6, 6, 628, 100);
        g.font = 'bold 53px Georgia, serif'; g.fillStyle = '#fff6e4';
        g.fillText(name, 362, 59, 504);
        g.translate(55, 56); g.rotate(direction * Math.PI / 2);
        line(g, [[0, 29], [0, -29]], '#fff6e4', 9);
        line(g, [[-26, -3], [0, -29], [26, -3]], '#fff6e4', 9);
        g.restore();
      }
    });
  });
  labels.material.emissive.setRGB(.39, .34, .31);
  signs.forEach(([[x, z], yaw], row) => {
    const p = point([x, grade(town.terrain, x, z), z], yaw);
    b.turned(m.iron, p(0, 0), up, [[.16, -.07], [.16, .19], [.093, .26], [.065, .68],
      [.051, 2.323], [.076, 2.416], [.042, 3.018], [0, 3.099]], 10);
    s.solid(`Roma / segnavia ${row}`, p(0, 1.482), [.185, 3.084, .185]);
    b.box(m.iron, p(0, 2.664), [2.796, .524, .11], 0, yaw);
    for (const [i, side] of sides.entries()) {
      const plate = new THREE.PlaneGeometry(2.761, .496).rotateY(side > 0 ? yaw : yaw + Math.PI);
      b.add(labels.material, labels.cut(plate, [(1 - i) * 640, row * 112, 640, 112]), p(0, 2.664, side * .063));
    }
  });
  b.finish(s.root, 'Roma / indicazioni');
}
