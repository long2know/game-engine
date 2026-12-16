import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { sheet } from '../basilica-masonry';
import { point, sides, stem, up } from '../piazza-stone';
import { figure } from './castel-figures';
import { cella } from './castel-mausoleum';
import { arch, landing, plaqueAt, stairs, wall, type Rooms } from './castel-passages';
import { arms, south } from './castel-stone';

const court = 22.68, hall = 28.44;
export const terraceX = -7.796, roof = 40.299;
const flight = (roof - hall) / 3;

// The diametrical route continues through the chamber, then turns left
// twice, emerging under the paired arches at the north end of the court.
export function ascent(g: Rooms) {
  stairs(g, [5.675, cella, 0], [14.5, 15.96, 0], 24);
  stairs(g, [16, 15.96, -1.5], [16, 20.76, -12.5], 30);
  stairs(g, [14.5, 20.76, -14], [10, court, -14], 12);
  for (const [y, z, sign] of [[15.96, 0, 1], [20.76, -14, -1]]) {
    landing(g, [16, y, z], 3, 3, 3.77);
    wall(g, [17.5, y, z], south, 3, 3.77, g.m.brick);
    wall(g, [16, y, z + 1.5 * sign], sign > 0 ? Math.PI : 0, 3, 3.77);
    arch(g, [14.5, y, z], -south, 3, 1.5, 2.58, .74, 3.77);
    arch(g, [16, y, z - 1.5 * sign], sign > 0 ? 0 : Math.PI, 3, 1.5, 2.58, .74, 3.77);
    g.lamp([17.411, y + .4, z], south);
  }
  g.light([10.51, court + 2.27, -14], 9, true);
  stairs(g, [-12, court, -10.5], [-12, hall, 2.3], 36);
  g.light([-12, court + 1.915, -10.7], 12, true);
  pianerottolo(g);
  for (const [j, x] of [-2, -5].entries()) {
    const y = hall + j * flight, sign = j % 2 ? -1 : 1;
    const start = -1.9 + sign * 4.2, end = -1.9 - sign * 4.2;
    stairs(g, [x, y, start], [x, y + flight, end], 24, 1.25);
    const z = end - sign * 1.25, h = y + flight, yaw = sign > 0 ? Math.PI : 0;
    landing(g, [x - 1.5, h, z], 5.5, 2.5, 3.66);
    wall(g, [x - 1.5, h, z - sign * 1.25], Math.PI - yaw, 5.5, 3.66, g.m.brick);
    wall(g, [x - 1.5, h, end], yaw, .5, 3.66);
    for (const side of sides) {
      wall(g, [x - 1.5 + side * 2.75, h, z], side * south, 2.5, 3.66);
      arch(g, [x - 1.5 + side * 1.5, h, end], yaw, 2.5, 1.25, 2.58, .74, 3.66);
    }
    g.lamp([x - 1.5, h + .397, z - sign * 1.142], Math.PI - yaw);
    g.light([x - 1.5, h + 2.85, z], 3.3, true);
  }
}

// This is a shortened connection past the papal residence, not a tour
// through the suites. The final stair has a real opening in the old roof.
function pianerottolo(g: Rooms) {
  const { b, m, hit } = g;
  landing(g, [-6.75, hall, 5.15], 13.5, 5.7, 5.54);
  arch(g, [-12, hall, 2.3], 0, 3, 1.5, 2.58, .74, 5.54);
  wall(g, [-6.875, hall, 2.3], 0, 7.25, 5.54, m.brick);
  arch(g, [-2, hall, 2.3], 0, 2.5, 1.25, 2.58, .74, 5.54);
  wall(g, [-.375, hall, 2.3], 0, .75, 5.54);
  wall(g, [-6.75, hall, 8], Math.PI, 13.5, 5.54, m.brick);
  wall(g, [-13.5, hall, 5.15], -south, 5.7, 5.54);
  wall(g, [0, hall, 5.15], south, 5.7, 5.54);
  plaqueAt(g, [-2, hall + 3.94, 2.39], 0, 'Terrazza dell’Angelo');
  plaqueAt(g, [-12, hall + 3.94, 2.39], 0, 'Cortile dell’Angelo');
  for (const x of [-11.25, -6.75, -2.25]) {
    b.box(g.sky, [x, hall + 2.953, 7.961], [1.556, 2.575, .106]);
    for (const y of [1.46, 4.4]) b.box(m.limestone, [x, hall + y, 7.85], [2.32, .288, .36]);
    for (const side of sides)
      b.box(m.pale, [x + side * .875, hall + 2.928, 7.9], [.216, 2.84, .3]);
    for (const y of [2.254, 3.102, 3.933]) b.box(m.iron, [x, hall + y, 7.875], [1.58, .053, .08]);
    b.box(m.bronze, [x, hall + 2.95, 7.855], [.081, 2.755, .081]);
    g.light([x, hall + 2.88, 6.94], 9, true);
    g.light([x, hall + 4, 3.43], 5.2);
  }
  for (const x of [-10, -6.75, -3.5]) {
    b.turned(m.marble, [x, hall, 6.378], up, [[.382, 0], [.382, .192], [.301, .34], [.294, .44],
      [.237, .502], [.212, 3.87], [.308, 3.92], [.31, 4.06], [.389, 4.195]], 16);
    hit('colonna', [x, hall + 2.1, 6.378], [.686, 4.2, .686]);
    b.box(m.pale, [x, hall + 4.28, 6.378], [.87, .223, .87]);
    b.box(m.sand, [x, hall + 4.66, 5.15], [.59, .56, 5.7]);
    b.box(m.gold, [x, hall + 4.421, 5.15], [.62, .05, 5.7]);
  }
  b.box(m.pale, [-6.75, hall + 4.6, 6.378], [13.5, .42, .67]);
  b.box(m.red, [-6.75, hall + 4.943, 2.37], [13.5, .388, .16]);
  arms(g, [-6.75, hall + 2.7, 2.35], 0, 2.82);
}

function gable(g: Rooms, at: Vec3, yaw: number) {
  const { b, m } = g, p = point(at, yaw), span = at[0] > 0 ? 4.242 : 3.19;
  for (const sign of sides) {
    const x = sign * span;
    b.box(m.pale, p(x, 3.248, .135), [.463, 6.496, .384], 0, yaw);
    g.hit('parasta', p(x, 3.248, .167), [.612, 6.496, .334], yaw);
    for (const y of [.31, 5.994]) b.box(m.limestone, p(x, y, .213), [.724, .518, .44], 0, yaw);
    stem(b, m.pale, p(sign * (span + .382), 6.723, .24), p(0, 7.775, .24), .15, .15, 8);
  }
  b.box(m.chalk, p(0, 6.445, .192), [2 * span + .812, .328, .469], 0, yaw);
  b.add(m.dusk, new THREE.CircleGeometry(.777, 24).rotateY(yaw), p(0, 4.952, .066));
  b.add(m.marble, new THREE.TorusGeometry(.79, .116, 7, 24).rotateY(yaw), p(0, 4.952, .116));
  b.add(m.pale, new THREE.IcosahedronGeometry(.299, 1).scale(.84, 1.18, .89), p(0, 5.1, .166));
  b.add(m.limestone, new THREE.IcosahedronGeometry(.342, 1).scale(1.52, .72, .9).rotateY(yaw), p(0, 4.65, .133));
}

export function cortile(g: Rooms) {
  const { b, m, hit } = g;
  landing(g, [-2.5, court, -15.75], 25, 10.5);
  wall(g, [-2.5, court, -21], 0, 25, 7.8, m.brick);
  wall(g, [-15, court, -15.75], -south, 10.5, 8.46, m.brick);
  arch(g, [10, court, -14], south, 5, 1.5, 2.58, .74, 8.46, m.brick);
  arch(g, [10, court, -18.75], south, 4.5, 1.5, 2.58, .74, 8.46, m.brick);
  wall(g, [10, court, -11], south, 1, 8.46, m.brick);
  wall(g, [10.177, court, -18.75], south, 3.62, 3.8, m.dark);
  for (let i = -6; i <= 6; i++) b.box(m.iron, [10.102, court + 1.727, -18.75 + i * .24], [.064, 3.454, .064]);
  for (const sign of sides) {
    const x = sign < 0 ? -15 : 10;
    gable(g, [x, court, sign < 0 ? -15.75 : -16.375], sign * south);
    b.box(m.pale, [x, court + 8.395, -15.75], [.517, .31, 10.936]);
  }
  b.box(g.s.finish('wood'), [-14.946, court + 1.726, -15.75], [.14, 3.452, 2.63]);
  for (const side of sides) {
    b.box(m.chalk, [-14.85, court + 1.735, -15.75 + side * 1.434], [.37, 3.47, .295]);
    for (let j = 0; j < 4; j++) b.box(m.dark, [-14.856, court + .5 + .8 * j, -15.75 + .651 * side], [.08, .602, .96]);
  }
  b.box(m.pale, [-14.815, court + 3.602, -15.75], [.407, .329, 3.566]);
  arch(g, [-12, court, -10.5], Math.PI, 6, 1.5, 2.58, .74, 4.06, m.brick);
  plaqueAt(g, [-9.4, court + 1.566, -10.584], Math.PI, 'Terrazza  →');
  plaqueAt(g, [9.925, court + 3.95, -14], south, 'Uscita  ↓');
  // The chamber's western light well surfaces behind the marble angel.
  arch(g, [0, court, -10.5], Math.PI, 4.8, 1.73, 1.986, .61, 4.06, m.brick);
  b.box(m.dark, [0, court + 1.25, -10.225], [3.53, 2.74, .26]);
  b.box(m.sand, [0, court + .299, -10.384], [3.651, .598, .91]);
  hit('inferriata', [0, court + 1.275, -10.504], [3.58, 2.55, .458]);
  for (let j = -6; j <= 6; j++) {
    const h = 1.986 + .61 * Math.sqrt(1 - (j * .266 / 1.73) ** 2);
    b.box(m.iron, [j * .266, court + h / 2, -10.454], [.039, h, .047]);
  }
  for (const y of [1.047, 1.786]) b.box(m.iron, [0, court + y, -10.471], [3.58, .053, .055]);
  for (const [x, width] of [[-5.7, 6.6], [6.2, 7.6]]) {
    wall(g, [x, court, -10.5], Math.PI, width, 4.06, m.brick);
    b.box(m.ashlar, [x, court + .212, -10.513], [width, .424, .112], 0, 0, [width / 8, .053]);
    b.box(m.sand, [x, court + .421, -10.535], [width, .083, .188]);
    b.box(m.dusk, [x, court + 2.125, -10.553], [1.79, 2.158, .135]);
    b.box(m.void, [x, court + 2.113, -10.621], [1.56, 1.88, .04]);
    for (let j = -3; j <= 3; j++)
      b.box(m.iron, [x + .217 * j, court + 2.113, -10.676], [.046, 1.932, .054]);
    for (const sign of sides) b.box(m.limestone, [x, court + 2.117 + 1.011 * sign, -10.611], [2.057, .174, .247]);
    hit('finestra', [x, court + 1.95, -10.59], [1.846, 2.54, .199]);
  }
  for (let i = 0; i < 6; i++) {
    const x = -12.8 + i * 4.08;
    for (const y of [court + 1.85, court + 5.594]) {
      b.box(m.dusk, [x, y, -20.961], [1.627, 2.2, .127]);
      b.box(m.void, [x, y, -20.872], [1.368, 1.966, .072]);
      for (const d of [-.59, -.295, 0, .295, .59])
        b.box(m.iron, [x + d, y, -20.782], [.048, 2, .079]);
      for (const sign of sides) b.box(m.sand, [x, y + 1.061 * sign, -20.832], [1.924, .223, .346]);
    }
    b.box(m.pale, [x, court + .008, -15.75], [.205, .022, 10.5]);
  }
  for (const h of [3.84, 7.757]) b.box(m.sand, [-2.5, court + h, -21.013], [25.69, .252, .684]);
  for (const z of [-20.01, -11.45]) b.box(m.pale, [-2.5, court + .014, z], [25, .016, .222]);

  const base: Vec3 = [0, court, -12.861];
  b.turned(m.limestone, base, up, [[1.141, 0], [1.141, .211], [.852, .297], [.852, 1.167],
    [1.067, 1.253], [1.067, 1.438], [0, 1.438]], 8);
  hit('Montelupo', [0, court + .97, -12.861], [2.18, 1.94, 2.18]);
  figure(g, 'montelupo', [0, court + 1.433, -12.861], 3.47, Math.PI);
}

export function belvedere(g: Rooms) {
  const { b, m, hit } = g;
  stairs(g, [-8, hall + 2 * flight, 2.3], [-8, roof, -6.1], 24, 1.25, true);
  // Keep three sides of the stairhead fenced, leaving the west end open.
  for (const sign of sides) {
    const x = -8 + sign * 1.25;
    b.add(m.brick, sheet(1, 1, (u, v) => {
      const t = sign < 0 ? u : 1 - u;
      return [x, v ? roof : hall + flight * (2 + t) - .15, 2.3 - t * 8.4];
    }, [1.04, .5]));
    stem(b, m.iron, [x - sign * .101, hall + 2 * flight + .95, 2.3], [x - sign * .101, roof + .95, -6.1], .035);
    hit('parapetto scala', [x + sign * .058, roof + .57, -2.95], [.174, 1.14, 6.3]);
    for (let i = 0; i <= 7; i++) b.box(m.iron, [x, roof + .559, .2 - .9 * i], [.076, 1.118, .076]);
    for (const y of [.211, .491, .773, 1.101])
      b.box(m.iron, [x, roof + y, -2.95], [.063, .054, 6.33]);
    hit('parapetto', [terraceX, roof + .596, sign * 8.849], [27.63, 1.192, 1.165]);
    hit('merli', [terraceX + sign * 13.196, roof + .596, 0], [1.232, 1.192, 18.2]);
    for (const h of [.271, .589, .909, 1.17]) {
      b.box(m.iron, [terraceX, roof + h, sign * 8.431], [26.45, .043, .055]);
      b.box(m.iron, [terraceX + sign * 12.712, roof + h, 0], [.055, .043, 17.32]);
    }
  }
  hit('parapetto scala', [-8, roof + .57, .245], [2.62, 1.14, .134]);
  for (const y of [.211, .491, .773, 1.101]) b.box(m.iron, [-8, roof + y, .2], [2.51, .054, .063]);
  hit('basamento', [terraceX - 13.196, roof + .896, 0], [1.296, 1.792, 5.12]);
  hit('pennone', [terraceX - 11.74, roof + 1.5, 0], [.25, 3, .25]);
  hit('campana', [terraceX - 11.68, roof + 1.4, -5.822], [1.407, 2.8, 1.811]);
  b.box(m.brick, [terraceX - 11.68, roof + .758, -5.822], [1.407, 1.516, 1.811], 0, 0, [.176, .19]);
}
