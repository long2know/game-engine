import type { Pose, Vec2 } from '../../../scene';
import { islandHeight } from './curbs.ts';
import { avenueAxis, castel, colosseum, constantine, navona, offset, palatine, pantheon, roadBridges, trevi, venezia, type Site } from './sites.ts';
import { drop } from './trevi-plan.ts';

// The marked route is one suggestion, not a corridor: the surrounding network
// is traversable independently, and the two bridges make a return loop.
export const pilgrimage: Vec2[] = [
  [0, 250], [0, 324], [5, 374], [9, 481], [15, 660], [18, 757], [26, 838], offset(castel, -80, 0),
  offset(castel, -234, 0), [-127, 977], [-186, 1021], [-187, 1041], [-189.2, 1153.5],
  [-193.7, 1221.8], [-194.6, 1252], [-194.7, 1379.9], [-196.3, 1407], [-198.8, 1442.2], [-197, 1499],
  [-237.4, 1499], [-253, 1499], [-282, 1499], [-345, 1506], [-345, 1517], [-343, 1552],
  [-344, 1557], [-316, 1556], [-315, 1637], [-314, 1661], [-300.7, 1775.5], [-310, 1784], [-326, 1786],
  [-345, 1786], [-347, 1819], [-325, 1829], [-319.3, 1840.4], [-307.8, 1898.4], [-299, 1932.7],
  [-287.7, 1948.8], [-282.8, 1961.6], [-277.2, 1959], [-271, 1966], [-261, 1980.5],
  [-251.2, 1998.4], [-249.6, 2032.6], [-251.8, 2051.1], [-246.3, 2105.4], [-240.7, 2131.2], [-234.7, 2134.6],
];
export const muratte: Vec2[] = [pilgrimage[pilgrimage.length - 1], [-211.4, 2216.3], [-194.3, 2268.9],
  [-167.3, 2325.3], [-161.1, 2340.3], offset(trevi, 0, 26)];
export const corso: Vec2[] = [muratte[0], [-316, 2156.5], [-595.3, 2240.5], [-616.8, 2247.6],
  [-684, 2265], offset(venezia, 106, 0), [-742, 2324], [-761, 2367], [-799, 2396], [-847, 2460],
  [-949.1, 2594.1], [-1010, 2682.2], [-1107.5, 2804.9], [-1201.6, 2928.4], offset(colosseum, 0, -125),
  offset(constantine, 0, 19), offset(constantine, 0, -21), [-1460, 2933], offset(palatine, 60, 169), offset(palatine, 60, 80)];

const severus = { x: palatine.x + 476, z: palatine.z - 242, turn: -Math.atan2(466, 742), height: 4 };
const sacredWay: Vec2[] = [[89, 63], [0, 63], [0, 0], [0, 63], [0, 196], [4, 246], [.5, 268],
  [-6.13, 311], [-18, 345], [-36.99, 379], [-33.85, 397.362], [-29.12, 425], [-17.7, 471], [-5.02, 532], [3, 579]]
  .map(([u, v]) => offset(severus, u, v));
export const sacra = [corso[10], ...sacredWay, corso[14]];
export const bridgeLoop: Vec2[] = [pilgrimage[8], [-116, 930], [-130, 879], [-146, 835],
  [-169, 813], roadBridges[0].east, roadBridges[0].west, [-61, 722], [-31, 752], [-7, 781], [23, 781], pilgrimage[5]];

export function romanForum(x: number, z: number) {
  const u = x - severus.x, v = z - severus.z;
  const across = Math.cos(severus.turn) * u - Math.sin(severus.turn) * v;
  const along = Math.sin(severus.turn) * u + Math.cos(severus.turn) * v;
  return across >= -180 && across <= 81 && along >= -65 && along < 512;
}

export function cityGuide(street: number) {
  const half = Math.PI / 2;
  function pose(id: string, site: Site, x: number, z: number, yaw: number, pitch: number, rise = 0): Pose {
    const [u, v] = offset(site, x, z);
    return { id, eye: [u, street + site.height + rise + 1.65, v], yaw: yaw - site.turn, pitch };
  }
  const avenue: Site = { x: 0, z: 296, height: 0, turn: 0 };
  const stops = [
    { ...pose('via', avenue, 0, 0, Math.PI + .044, -.204), name: 'Via della Conciliazione', italian: 'Piazza Pio XII', photo: 7,
      note: 'Choose a bike below, then ride past the obelisk lamps to Piazza Pia and the Tiber. Park to change bikes or enter St. Peter’s Square.' },
    { ...pose('castel', castel, -219, 0, half, .163), name: 'Castel Sant’Angelo', italian: 'Ponte Sant’Angelo', photo: 8,
      note: 'Walk across the bridge and through the open gate. Follow the spiral ramp through Hadrian’s mausoleum to the Angel Courtyard and climb to the roof.' },
    { ...pose('navona', navona, 32, 12, -1.226, .298), name: 'Piazza Navona', italian: 'Fontana dei Quattro Fiumi', photo: 9,
      note: 'Three fountains mark the axis of Domitian’s stadium. Bernini’s Four Rivers faces Sant’Agnese in Agone. Leave east through Corsia Agonale.' },
    { ...pose('pantheon', pantheon, 89, 9, -1.46, .24), name: 'Pantheon', italian: 'Piazza della Rotonda', photo: 10,
      note: 'Pass through the granite columns and look up through the open oculus. From the square, Via dei Pastini leads towards Trevi.' },
    { ...pose('trevi', trevi, 0, 26, 0, .229), name: 'Trevi Fountain', italian: 'Fontana di Trevi', photo: 11,
      note: 'Walk down the central steps to the water. Follow the curve past the stone seats to the side stairs beneath Palazzo Poli.' },
    { ...pose('venezia', venezia, 106, 0, -half, .279), name: 'Piazza Venezia', italian: 'Vittoriano', photo: 12,
      note: 'Climb the white marble steps and look back over Piazza Venezia. Via dei Fori Imperiali runs southeast from the square towards the Colosseum.' },
    { ...pose('forum', palatine, 460, -216.6, .56, .205), name: 'Roman Forum', italian: 'Foro Romano · Via Sacra', photo: 13,
      note: 'From the Arch of Septimius Severus, follow the broad, dark stones of the Via Sacra east to the Arch of Titus.' },
    { ...pose('colosseum', colosseum, 0, -144, Math.PI, .328), name: 'Colosseum', italian: 'Anfiteatro Flavio', photo: 14,
      note: 'Go through the western arch and up to the overlook above the hypogeum. Outside, the Arch of Constantine stands southwest of the amphitheater.' },
    { ...pose('palatine', palatine, 60, 174, 0, .125), name: 'Palatine Hill', italian: 'Palatino · Via di San Gregorio', photo: 15,
      note: 'Climb the garden steps from Via di San Gregorio. The imperial residences, stadium and views over the Forum are on the upper terraces.' },
  ];
  // Street-height compositions use the game's landmark axes. Keep the nine
  // Guide starts stable for existing bookmarks, shortcuts and input logs.
  const viewpoints = [
    pose('car', avenue, avenueAxis(354) + 12.88, 58.4, -half, -.25, islandHeight),
    pose('driver', avenue, 12.88, 11.4, -half, -.25, islandHeight),
    pose('beetle', avenue, -12.23, 9.02, 2.21, -.273, islandHeight),
    pose('microbus', avenue, avenueAxis(547) + 12.36, 253.86, -.839, -.196, islandHeight),
    pose('pantheon-front', pantheon, 83, -8, -1.87, .31),
    pose('pantheon-corner', pantheon, 58, 26, -.89, .47),
    pose('trevi-pool', trevi, 3, 22.41, -.102, .172, -drop),
    pose('trevi-steps', trevi, 20.62, 16.9, -1.542, -.057),
    pose('trevi-square', trevi, 0, 30.4, 0, .181),
    pose('trevi-right', trevi, 17.04, 10.38, -.154, -.053, -drop),
    pose('trevi-seats', trevi, -4.3, 21.17, 2.201, .067, -drop),
    pose('coronari', avenue, -187, 753, Math.PI + .027, .121),
    pose('coronari-door', avenue, -187, 754, 4.05, -.184),
    pose('avenue', avenue, 10, 210, .03, .127),
    pose('castel-gate', castel, -58, 0, half, .17),
    pose('castel-ramp', castel, -20, 0, Math.PI, .12, .12),
    pose('castel-chamber', castel, -2.98, .42, 1.45, .29, 12.12),
    pose('castel-court', castel, 5, -17.6, -2.3, .17, 22.68),
    pose('castel-terrace', castel, -10.55, -6.17, -.054, -.038, 40.299),
    pose('arena-overlook', colosseum, -1.2, -42.2, Math.PI - .19, -.10, 8.64),
    pose('navona-cafe', navona, 43, 13, 2.437, -.13),
  ];
  const views = [
    pose('pio', avenue, 8, -31, Math.PI + .317, .105),
    pose('pia-pia', avenue, 18, 443, Math.PI - .068, .156),
    pose('angels', castel, -160, 0, half, .176),
    pose('tevere', castel, -164, -3.79, -.23, -.134, .074),
    pose('fiumi', navona, 2, 17, -.14, .257),
    pose('agnese', navona, -8.25, 23.4, .211, .419),
    pose('coffee', navona, 43, 13, 2.437, .018),
    pose('espresso', navona, 46.60144, 18.63414, 2.66379, -.61889),
    pose('rotunda-cafe', pantheon, 62, -11, -.37, .02),
    pose('gelato', pantheon, 63.25552, -15.66655, -.91434, -.3242),
    pose('oculus', pantheon, 0, 0, 0, 1.34),
    pose('sunlit', pantheon, -5, 5, 1.028, 1.025),
    pose('rotunda', pantheon, 17.9, 0, -1.57, .293),
    pose('portico-rome', pantheon, 5, 0, half, .143),
    pose('oceanus', trevi, 0, 21.2, 0, .205, -drop),
    pose('vittoriano', venezia, 23, 0, half, -.17, 10.56),
    pose('trajan', palatine, 762, -284, 1.66, .334),
    pose('augustus', palatine, 581.9, -77.51, 1.735, .145),
    pose('fori', palatine, 511, -19, -2.55, .087),
    pose('massenzio', palatine, 305.43, 18.12, 2.111, .224),
    pose('titus', palatine, 228.82, 95.18, .367, .28),
    pose('costantino', constantine, 0, -36, Math.PI, .21),
    pose('arena', colosseum, 1.6, -39.16, 2.958, .01, 8.64),
    pose('flavian', colosseum, 94, -81, -2.29, .236),
    pose('palazzo', palatine, 60, 74, 0, .09, 26.4),
    pose('farnese', palatine, 85.13, -144, 1.355, -.16, 26.4),
    pose('palatine-terrace', palatine, 83, 74, 2.806, -.058, 26.4),
    pose('stadium', palatine, -6.06, 46.392, -.886, -.249, 26.4),
  ];
  return { stops, viewpoints, views };
}
