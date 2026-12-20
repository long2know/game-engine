import type { Vec2 } from '../../../scene';
import { seed } from '../museums-paint';
import { Footpaths } from '../visitors';
import { cafeSeats, northSeats } from './cafes';
import type { StreetEdges } from './edges';
import { pair, type FigurePose } from './figures';
import { avenueAxis, castel, colosseum, constantine, navona, offset, pantheon, trevi, venezia, type Site } from './sites';
import { copingRadius, copingWidth, court, drop, ledges, sections, station } from './trevi-plan';

// Append these after the station paths so existing visitors retain their
// walk phases and identities. Keep the groups on the first row of shop
// windows and away from the parking and arcade approaches at the bend.
export function windowShoppers(crowd: Footpaths) {
  for (const side of [-1, 1]) {
    crowd.walk([side * 19.43, 312.6], [side * 19.43, 328.7], 3, .36);
    for (const z of [317.7 + .48 * side, 323.1 - 1.2 * side]) {
      pair(crowd.watch([17.68 * side, z], Math.PI - .36 * side, undefined, 'chat'),
        crowd.watch([18.07 * side, z + 1.11], -.39 * side, undefined, 'listen'));
    }
    crowd.watch([20.32 * side, 311.6 + side], 1.43 * side);
    crowd.watch([12.13 * side, 318.1], -.73 * side, undefined, side < 0 ? 'photo' : undefined);
    crowd.walk([12.02 * side, 319.6], [12.02 * side + avenueAxis(328), 328], 2, .47);
  }
}

function diners(crowd: Footpaths, seats: typeof cafeSeats) {
  let partner: FigurePose | undefined;
  for (const [i, { at: [x, y, z], yaw }] of seats.entries()) {
    const customer = i % 7 < 4 ? crowd.watch([x, z], Math.PI - yaw, y + .015, 'table') : undefined;
    if (i % 2) pair(partner, customer);
    else partner = customer;
  }
}

export function promenades(crowd: Footpaths) {
  // Keep the riverside walkway separate from the two bends of the 40.
  crowd.walk([-209, 632.33], [-175, 640.2], 5, .58);
  crowd.together([-179.4, 638.03], [-207.8, 631.54]);
  crowd.walk([-169.1, 641.76], [-149.4, 650.16], 3, .55);
  crowd.together([-186.4, 635.26], [-172.33, 638.46]);
  pair(crowd.watch([-180.15, 641.81], -1.68, undefined, 'chat'),
    crowd.watch([-181.21, 641.68], 1.13, undefined, 'listen'));
  crowd.watch([-176.38, 641.77], -2.48);
  crowd.watch([-192.58, 633.28], -.58);
  crowd.together([-187.28, 1064.37], [-186.96, 1049.91], .78);
  crowd.walk([-188.99, 1048.87], [-189.41, 1068.05], 2, .29);
  pair(crowd.watch([-186.16, 1056.27], 3.37, undefined, 'listen'),
    crowd.watch([-186.42, 1057.28], .07, undefined, 'chat'));
  // Groups crossing the open square, not another ring of stationary
  // observers at the monument. Leave the fountain basins and terraces free.
  crowd.together(offset(navona, 42.6, -16), offset(navona, 48.1, 14.61));
  crowd.together(offset(navona, 53, 8.72), offset(navona, 36, -4.2));
  crowd.walk(offset(navona, 31, 2.1), offset(navona, 56.31, 8.36), 4, 1.34);
  crowd.together(offset(pantheon, 51.6, -16.79), offset(pantheon, 59.98, -15.41));
  crowd.together(offset(colosseum, 7, -123), offset(colosseum, 47, -123.54), .96, .34);
  crowd.together(offset(colosseum, -24, -98.94), offset(colosseum, -7, -113), .83, -.44);
  crowd.together(offset(colosseum, -17, -131.5), offset(colosseum, -2.6, -118), 1.08, .55);
  crowd.together(offset(colosseum, 34.15, -102.8), offset(colosseum, 6.1, -107), .93, -.73);
  crowd.walk(offset(colosseum, -5.1, -131), offset(colosseum, -34.1, -114.2), 3, .86);
  const at = (x: number, z: number, yaw: number, gesture?: FigurePose['gesture']) =>
    crowd.watch(offset(colosseum, x, z), yaw - colosseum.turn, undefined, gesture);
  pair(at(8.57, -123.91, 1.85, 'listen'), at(9.33, -123.08, -.53, 'chat'));
  at(9.58, -124.35, -2.77, 'point');
  pair(at(-3.9, -128.6, -2.94, 'photo'), at(-4.91, -127.9, 2.26, 'listen'));
  at(2.6, -113.7, -2.54, 'read');
  at(-21.2, -108.4, .98, 'photo');

  // The streams along the outer travertine track pause for the cafe
  // entrances. Keep new diners after the earlier paths so IDs don't move.
  diners(crowd, northSeats);
  for (const side of [-1, 1]) {
    crowd.together(offset(navona, 27.3, 13.7 * side), offset(navona, 66, 12.1 * side), .87, -.83 * side);
    crowd.walk(offset(navona, 69, 9.4 * side), offset(navona, 23, 13.3 * side), 5, 1.08);
    crowd.together(offset(navona, -74, 14.3 * side), offset(navona, -36, 16.4 * side));
  }
  const atCafe = (x: number, z: number, yaw: number, gesture: FigurePose['gesture']) =>
    crowd.watch(offset(navona, x, z), yaw - navona.turn, undefined, gesture);
  const speaker = atCafe(40.11, 14.16, -2.81, 'point');
  const listener = atCafe(41.02, 15.08, -1.31, 'listen');
  const guide = atCafe(39.68, 15.13, .39, 'guide');
  const location = offset(navona, 39.82, 14.79);
  if (guide) {
    guide.companion = { x: speaker?.x ?? location[0], z: speaker?.z ?? location[1] };
    for (const person of [speaker, listener])
      if (person) {
        const partner = person === speaker ? guide : speaker ?? guide;
        person.companion = { x: partner.x, z: partner.z, map: guide };
      }
  }
  atCafe(46.5, 14.9, -.93, 'wave');
  pair(atCafe(52.78, -13.8, 1.94, 'chat'), atCafe(54, -13.33, -1.12, 'listen'));

  // People stop in a loose fan around a shared map. Leave a gap on
  // the arena side for a couple crossing behind the group.
  const reader = at(-3.82, -137.36, .35, 'guide');
  const map = offset(colosseum, -3.68, -137.74);
  if (reader) reader.companion = { x: map[0], z: map[1] };
  const visitor = (x: number, z: number, gesture?: FigurePose['gesture']) => {
    const p = at(x, z, Math.atan2(-3.68 - x, z + 137.74), gesture);
    if (p && reader) p.companion = { x: map[0], z: map[1], map: reader };
  };
  visitor(-4.33, -137.96, 'point');
  visitor(-3.22, -136.33, 'listen');
  visitor(-2.85, -138.07, 'chat');
  crowd.together(offset(colosseum, -7.44, -139.1), offset(colosseum, -18.45, -115.73), .97, -.57);
  crowd.together(offset(colosseum, -14.4, -133.8), offset(colosseum, 3, -127.11), .81, .73);
  crowd.photograph(offset(colosseum, 4.12, -138.02), offset(colosseum, .43, -134.63));
}

export function neighbours(edges: StreetEdges) {
  const crowd = new Footpaths(edges), random = seed(715);
  diners(crowd, cafeSeats);
  function path(site: Site, a: Vec2, b: Vec2, count: number, width?: number) {
    crowd.walk(offset(site, ...a), offset(site, ...b), count, width);
  }
  const passage = (court.radius - copingRadius - copingWidth / 2) / 2;
  const lane = court.radius - passage;
  const halfWidth = passage - .255;
  function seated(side: number, i: number, step: typeof ledges[number], gesture: FigurePose['gesture'], turn = 0) {
    const [x, z] = station(court.radius + step * court.tread + (turn ? .093 : .139), side < 0 ? i : sections - i);
    const yaw = Math.atan2(-x + side * court.half, z - court.straight) - trevi.turn;
    const heading = yaw + turn + (turn ? .078 : .296) * Math.sin(i * 2.9 + step);
    return crowd.watch(offset(trevi, x, z), heading, trevi.height - drop + step * court.rise, gesture);
  }
  function group(site: Site, x: number, z: number, targetX: number, targetZ: number, count: number) {
    const yaw = Math.atan2(targetX - x, z - targetZ);
    let previous: FigurePose | undefined;
    for (let i = 0; i < count; i++) {
      const nearPool = site === trevi;
      const across = (i - (count - 1) / 2) * (.78 + .24 * random());
      const behind = random() * (nearPool ? .21 : site === colosseum ? 3.18 : 1.67);
      const at = offset(site, x + across * Math.cos(yaw) - behind * Math.sin(yaw),
        z + across * Math.sin(yaw) + behind * Math.cos(yaw));
      const shift = 1.18 * (random() - .5);
      const talk = i < 2 && count > 2 && !nearPool;
      const photo = nearPool || (site === colosseum && (count === 4 || x < 0));
      const listener = nearPool && i === count - 2;
      const person = crowd.watch(at, yaw - site.turn + (talk ? (i ? -1 : 1) * 1.04 + .45 * shift : shift),
        undefined, talk ? i ? 'listen' : 'chat' : listener ? 'listen' : i === count - 1 ? (photo ? 'photo' : 'point')
          : site === colosseum ? x > 0 ? 'read' : 'guide' : undefined);
      if ((i === 1 && talk) || (nearPool && i === count - 1)) pair(previous, person);
      previous = person;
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
    const at = side * (court.half + lane);
    crowd.promenade(offset(trevi, at, 7.66), offset(trevi, at, 11.36), 3, halfWidth);
    crowd.promenade(offset(trevi, side * 8.45, 27.8), offset(trevi, side * 15.87, 26.77), 5, .85);
    group(trevi, side * 5.42, 21.06, 0, 5, 3);
    for (const i of [11, 13, 15.6, 18.3, 20, 22.2, 24.6, 26.6]) {
      const [x, z] = station(7.66 + .53 * random(), side < 0 ? i : sections - i);
      crowd.watch(offset(trevi, x, z), Math.atan2(-x, z - 5.91) - trevi.turn + .51 * (random() - .5));
    }
    // Set the resting heading when registering the path; collect() restores
    // it on each seek. Turning just the live yaw left every lap facing front.
    pair(seated(side, 16.8, 4, 'chat', -.4 * side), seated(side, 17.56, 4, 'rest', .23 * side));
    seated(side, 18.23, 1, 'rest');
    seated(side, 18.99, 1, 'read');
    seated(side, 20.3, 7, 'guide');
    seated(side, 22.1, 4, 'lean');
    pair(seated(side, 23.6, 7, 'listen', -.26 * side), seated(side, 24.32, 7, 'chat', .45 * side));
    pair(seated(side, 24.7, 1, 'chat', -.51 * side), seated(side, 25.48, 1, 'listen', .42 * side));
    path(venezia, [102, side * 8], [102, side * 46], 7);
    group(venezia, 94, side * 15, 0, 0, 4);
    if (side < 0) {
      path(colosseum, [-5, -117.1], [-43.4, -99.1], 3, 2.6);
      path(colosseum, [-38.2, -111.4], [-19, -98], 4, 1.43);
    } else {
      path(colosseum, [28.4, -128.3], [10.1, -99], 4, 1.86);
      path(colosseum, [6, -94.1], [43, -105], 3, 1.71);
    }
    if (side < 0) path(colosseum, [-2.8, -136], [-14.7, -92.31], 5, 1.23);
    else path(colosseum, [18.43, -105], [1.38, -130.88], 5, .96);
    group(colosseum, side * 17, side < 0 ? -121.75 : -107.3, 0, -89, 4);
    group(colosseum, side * 30, side < 0 ? -98.1 : -114.3, 0, -89, 3);
    path(constantine, [side * 18, -21], [side * 18, 19], 6);
    group(constantine, side * 6, 20, 0, 0, 3);
  }
  const crossing = court.straight + lane;
  crowd.promenade(offset(trevi, -1.83, crossing), offset(trevi, 1.83, crossing), 3, halfWidth);
  // Leave the central stair landing and its lookout clear. The upper
  // walk follows the shopfronts behind it, not the head of the steps.
  crowd.promenade(offset(trevi, -6.5, 32.36), offset(trevi, 6.14, 32.68), 3, .94);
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
    path(colosseum, [side * 3.14, -103.17], [side * 57, side < 0 ? -126.7 : -92.2], 6, 2.38);
    group(colosseum, side * (side < 0 ? 9 : 14.1), side < 0 ? -127 : -124, 0, -93, 3);
    group(colosseum, side * 22.3, -99, side * 12, -89, 2);
    // The three-riser seats end at section 26; beyond it there are only stairs.
    seated(side, 20.1, 4, 'fold');
    seated(side, 21.9, 7, 'read');
    seated(side, 24.8, 4, 'lean', -.16 * side);
    seated(side, 25.65, 4, 'guide', .21 * side);
    crowd.watch(offset(trevi, side * 2.81, 21.12), -.21 * side - trevi.turn, undefined, 'photo');
    crowd.watch(offset(trevi, side * 3.68, 21.03), -.52 * side - trevi.turn);
  }
  return crowd;
}
