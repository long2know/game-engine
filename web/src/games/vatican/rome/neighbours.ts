import type { Vec2 } from '../../../scene';
import { seed } from '../museums-paint';
import { Footpaths } from '../visitors';
import { cafeSeats } from './cafes';
import type { StreetEdges } from './edges';
import { avenueAxis, castel, colosseum, constantine, navona, offset, pantheon, trevi, venezia, type Site } from './sites';
import { court, drop, ledges, sections, station } from './trevi-plan';

export function neighbours(edges: StreetEdges) {
  const crowd = new Footpaths(edges), random = seed(715);
  for (const [i, { at: [x, y, z], yaw }] of cafeSeats.entries()) {
    if (i % 7 < 4) crowd.watch([x, z], Math.PI - yaw, y + .015, 'table');
  }
  function path(site: Site, a: Vec2, b: Vec2, count: number, width?: number) {
    crowd.walk(offset(site, ...a), offset(site, ...b), count, width);
  }
  function seated(side: number, i: number, step: typeof ledges[number], read = false) {
    const [x, z] = station(court.radius + step * court.tread + .139, side < 0 ? i : sections - i);
    const yaw = Math.atan2(-x + side * court.half, z - court.straight) - trevi.turn;
    crowd.watch(offset(trevi, x, z), yaw + .16 * Math.sin(i * 2.9 + step),
      trevi.height - drop + step * court.rise, read ? 'read' : undefined);
  }
  function group(site: Site, x: number, z: number, targetX: number, targetZ: number, count: number) {
    const yaw = Math.atan2(targetX - x, z - targetZ);
    for (let i = 0; i < count; i++) {
      const nearPool = site === trevi;
      const across = (i - (count - 1) / 2) * (.78 + .24 * random()), behind = random() * (nearPool ? .21 : 1.67);
      const at = offset(site, x + across * Math.cos(yaw) - behind * Math.sin(yaw),
        z + across * Math.sin(yaw) + behind * Math.cos(yaw));
      const shift = 1.18 * (random() - .5);
      const talk = i < 2 && count > 2 && !nearPool;
      const photo = nearPool || (site === colosseum && count === 4);
      crowd.watch(at, yaw - site.turn + (talk ? (i ? -1 : 1) * 1.04 + .45 * shift : shift),
        undefined, talk ? 'chat' : i === count - 1 ? (photo ? 'photo' : 'point') : undefined);
    }
  }
  for (const side of [-1, 1]) {
    for (const [a, b] of [[298, 360], [380, 465], [484, 553], [572, 651], [674, 729]]) {
      const walk = (z: number): Vec2 => [avenueAxis(z) + 15.46 * side, z];
      crowd.walk(walk(a), walk(b), 7, .75);
    }
    path(castel, [-222, side * 1.61], [-91.8, side * 1.61], 16, .63);
    group(castel, -119, side * 1.87, -113, 0, 2);
    path(castel, [-83, side * 4], [-83, side * 27], 5);
    path(castel, [-85, side * 3.3], [-48, side * 4.6], 6);
    group(castel, -50, side * 6.1, -44, 0, 3);
    path(navona, [-81, side * 11.3], [82, side * 11.3], 19, .81);
    for (const x of [-105, -52, -21, 24, 59, 106]) group(navona, x, side * 5.8, x - 8, 0, 2);
    path(navona, [side * 14, -10], [side * 14, 11], 4);
    group(navona, side * 4, -8.5, 0, 0, 4);
    path(pantheon, [51, side * 10], [88, side * 10], 7, .94);
    path(pantheon, [55, side * 13], [55, side * 3], 3, .81);
    for (const x of [53, 59, 66, 76]) group(pantheon, x, side * (2.5 + 5.3 * random()), 47, 0, 2 + (x % 3));
    group(pantheon, 72, side * 6.54, 72, 0, 3);
    path(trevi, [side * 16.87, 7.54], [side * 16.87, 14.02], 3, .34);
    path(trevi, [side * 8.45, 27.8], [side * 15.87, 26.77], 5, .57);
    group(trevi, side * 5.42, 21.06, 0, 5, 3);
    for (const i of [11, 13, 15.6, 18.3, 20, 22.2, 24.6, 26.6]) {
      const [x, z] = station(7.66 + .53 * random(), side < 0 ? i : sections - i);
      crowd.watch(offset(trevi, x, z), Math.atan2(-x, z - 5.91) - trevi.turn + .51 * (random() - .5));
    }
    for (const [i, step] of [[16.8, 4], [17.56, 4], [18.23, 1], [18.99, 1], [20.3, 7], [22.1, 4],
      [23.6, 7], [24.32, 7], [24.7, 1], [25.48, 1]] as const) seated(side, i, step);
    path(venezia, [102, side * 8], [102, side * 46], 7);
    group(venezia, 94, side * 15, 0, 0, 4);
    path(colosseum, [side * 4, -111], [side * 43, -111], 7);
    path(colosseum, [side * 2.2, -137], [side * 2.2, -101], 5);
    group(colosseum, side * 17, -117, 0, -89, 4);
    group(colosseum, side * 30, -113, 0, -89, 3);
    path(constantine, [side * 18, -21], [side * 18, 19], 6);
    group(constantine, side * 6, 20, 0, 0, 3);
  }
  path(trevi, [-8.97, 22.13], [8.97, 22.13], 6, .39);
  crowd.walk([-187.8, 1063], [-188.7, 1122], 6);
  crowd.walk([-190, 1157], [-194, 1221], 5);
  crowd.walk([-194.5, 1233], [-194.7, 1378], 11);
  crowd.walk([-300.7, 1776], [-314.5, 1661], 7);
  crowd.walk([-209.8, 2221], [-195, 2261], 6);
  crowd.walk([-277, 1974], [-250, 1999], 4);
  crowd.walk([-317, 2157], [-590, 2239], 24, 1.75);
  crowd.walk([-776, 2370], [-842, 2453], 12, 1.9);
  crowd.walk([-867, 2493], [-950, 2591], 15, 2.4);
  crowd.walk([-1012, 2680], [-1108, 2802], 16, 1.95);
  crowd.walk([-1105, 2805], [-1202, 2930], 12, 1.87);
  for (const side of [-1, 1]) {
    path(colosseum, [side * 12, -101], [side * 57, -93], 6, 1.52);
    group(colosseum, side * 9, -127, 0, -93, 3);
    group(colosseum, side * 22.3, -99, side * 12, -89, 2);
    // The three-riser seats end at section 26; beyond it there are only stairs.
    for (const [i, step] of [[20.1, 4], [21.9, 7], [24.8, 4], [25.65, 4]] as const) seated(side, i, step, step === 7);
    crowd.watch(offset(trevi, side * 2.81, 21.12), -.21 * side - trevi.turn, undefined, 'photo');
    crowd.watch(offset(trevi, side * 3.68, 21.03), -.52 * side - trevi.turn);
  }
  return crowd;
}
