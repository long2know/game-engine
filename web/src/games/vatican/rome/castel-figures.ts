import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { sheet, strand } from '../basilica-masonry';
import { plaque, point, sides, stem } from '../piazza-stone';
import { turn, type Masons } from './castel-stone';

// Hands, shoulder displacement, gaze and leading leg, in figure heights.
// The three views of each carving in Piperno's Passeggio di Ponte S. Angelo
// (romeartlover.it/Vasi85b.html) show how differently the two wings turn.
const studies = {
  peter:   [[-.17, .47, .097], [.129, .69, .127], -.012, .25, 1],
  paul:    [[-.19, .55, .16], [.147, .688, .132], .012, -.23, -1],
  cords:   [[.063, .639, .179], [.215, .786, .116], -.032, .46, 1],
  column:  [[-.229, .67, .155], [-.069, .658, .199], .036, -.53, -1],
  crown:   [[.099, .69, .211], [.207, .59, .148], -.051, -.52, -1],
  veil:    [[-.163, .662, .16], [.272, .889, .151], -.018, .6, 1],
  dice:    [[-.079, .645, .183], [.17, .704, .14], -.011, -.19, -1],
  nails:   [[-.286, .817, .157], [.218, .572, .143], -.039, -.55, 1],
  scroll:  [[-.225, .639, .163], [-.08, .742, .182], .035, .41, -1],
  cross:   [[-.207, .885, .164], [-.081, .548, .182], .041, -.33, -1],
  sponge:  [[-.107, .794, .18], [.236, .58, .157], .019, -.44, -1],
  reed:    [[-.211, .5, .156], [.223, .885, .178], -.028, .54, 1],
  michael: [[-.022, 1.17, .148], [.195, .481, .171], -.014, .49, -1],
  montelupo: [[-.211, .812, .136], [.147, .568, .184], .023, -.323, 1],
} satisfies Record<string, [Vec3, Vec3, number, number, number]>;
export type Subject = keyof typeof studies;
type Section = [number, number, number, number, number];

export function figure({ b, m, s }: Masons, subject: Subject, at: Vec3, h: number, yaw: number) {
  const [left, right, lean, look, step] = studies[subject];
  const saint = subject === 'peter' || subject === 'paul', marbleAngel = subject === 'montelupo';
  const bronze = subject === 'michael';
  const stone = bronze ? m.verdigris : m.marble, fold = bronze ? m.patina : m.folds;
  const phase = 35 * lean + 2 * look;
  const pose = point(at, yaw);
  const world = ([x, y, z]: Vec3) => pose(x * h, y * h, z * h);
  const add = (g: THREE.BufferGeometry, p: Vec3 = [0, 0, 0], mat = stone) =>
    b.add(mat, g.scale(h, h, h).rotateY(yaw), world(p));
  const ball = (p: Vec3, x: number, y: number, z: number, roll = 0, mat = stone, n = 6) => {
    const k = s.high ? n : Math.max(5, n - 2);
    add(new THREE.SphereGeometry(1, k, Math.max(3, Math.floor(k * .58))).scale(x, y, z).rotateZ(roll), p, mat);
  };
  const rod = (a: Vec3, c: Vec3, radius: number, end = radius, mat = stone) =>
    stem(b, mat, world(a), world(c), radius * h, end * h, s.high ? 7 : 5);
  const line = (points: Vec3[], radius: number, mat = stone, n = 6) =>
    add(strand(points, radius, s.high ? n : 4, 5), [0, 0, 0], mat);
  const block = (p: Vec3, size: Vec3, roll = 0, mat = stone) =>
    add(new THREE.BoxGeometry(...size).rotateZ(roll), p, mat);

  function loft(rows: Section[], n: number, fabric = false) {
    add(sheet(s.high ? n : Math.ceil(n * .72), rows.length - 1, (u, v) => {
      const [y, x, z, w, d] = rows[Math.round(v * (rows.length - 1))];
      const a = turn * u;
      const pleat = fabric && !(bronze && y > .55)
        ? 1 + .11 * Math.sin(8 * a - 8 * y + phase) + .12 * Math.cos(4 * a + 14 * y) : 1;
      const open = Math.max(0, 1 - v * 2);
      const lift = !fabric || saint || bronze ? 0 : open * (.034 * Math.cos(3 * a + phase)
        + (.161 + .064 * Math.sin(phase)) * Math.max(0, Math.cos(a - step * .57)) ** 4);
      return [x + Math.sin(a) * w * pleat, y + lift, z + Math.cos(a) * d * pleat];
    }), [0, 0, 0], fabric && !bronze ? fold : stone);
  }

  if (!saint) for (let i = 0; i < 5; i++) {
    const a = i * turn / 5;
    ball([.111 * Math.sin(a), .028 + .01 * Math.sin(a + phase), .041 * Math.cos(a)],
      .098, .064 + .023 * Math.sin(2 * a), .099, .4 * Math.sin(a), fold);
  }
  for (const sign of sides) {
    const fw = sign === step, foot = (fw ? .085 + .032 * Math.sin(phase) : .058) * sign;
    const z = fw ? .064 : -.028, knee = (fw ? .075 : .056) * sign - lean, bend = fw ? .114 : -.01;
    const y = saint ? .025 : .081;
    ball([foot, y, z + .041], .044, .032, .076, 0, stone, 8);
    if (!saint) loft([
      [y, foot, z, .033, .035], [.16, foot, z, .028, .032],
      [.238, (knee + foot) / 2, (bend + z) / 2, .045, .049],
      [.321, knee, bend, .045, .054], [.348, knee, bend, .052, .057],
      [.444, .063 * sign - lean, .036, .068, .075], [.527, .051 * sign - lean, 0, .062, .059],
    ], 9);
  }
  const hem = saint ? .022 : bronze ? .382 : .109;
  const skirt: Section[] = bronze
    ? [[hem, 0, .018, .166, .142], [.456, -lean, .015, .147, .125]]
    : [[hem, .012 * step, -.011, .146, .115], [hem + .065, -.02 * step, -.014, .172, .119],
      [.259, -.029 * step, .01, .151, .129], [.339, -lean, .027, .15, .123],
      [.418, -lean, .022, .144, .12], [.475, -lean * 1.22, .019, .154, .128]];
  loft([...skirt, [.517, -lean, .008, .138, .114], [.577, -lean, 0, .112, .085],
    [.616, 0, .01, .106, .083], [.682, lean * .6, .013, .133, .097],
    [.752, lean, .009, .147, .087], [.777, lean, 0, .134, .076],
    [.803, lean, -.003, .064, .052], [.819, lean, 0, .039, .043]], 32, true);

  // The overfolds run obliquely across the vertical pleats and break out of
  // the silhouette behind the raised knee. The apostles wear a longer pallium.
  for (const hip of bronze ? [true] : [true, false]) {
    add(sheet(s.high ? 19 : 13, s.high ? 7 : 5, (u, v) => {
      const t = 2 * u - 1, a = 1.87 * t;
      const r = .014 * Math.sin(v * 15 + 6 * u + phase) - .039 * t ** 4;
      const y = (hip ? .371 : .557) + (saint && hip ? -.13 : 0) + (.193 - .072 * t * t) * v
        + t * (hip ? .118 : -.071) * step + .043 * t * t - .033 * Math.sin(u * 6 + phase);
      return [(hip ? -lean : lean) + ((hip ? .155 : .139) + r) * Math.sin(a), y,
        .012 + ((hip ? .139 : .105) + r) * Math.cos(a)];
    }), [0, 0, 0], fold);
  }
  if (!saint) add(sheet(12, 7, (u, v) => {
    const t = 1 - v, edge = Math.sin(Math.PI * u);
    const puff = .042 * Math.sin(13 * u + 4 * v + phase);
    const billow = .13 + t * (.092 + .073 * Math.cos(phase)) + .044 * Math.sin(8 * t + phase);
    return [-lean - step * (.047 + edge * (billow + puff)),
      .562 - t * (.448 - .117 * u + .042 * Math.sin(10 * u)), .08 - .227 * u + puff];
  }), [0, 0, 0], fold);

  function plume(a: Vec3, tip: Vec3, width: number, bow: number, short: boolean) {
    const dx = tip[0] - a[0], dy = tip[1] - a[1], length = Math.hypot(dx, dy);
    add(sheet(s.high ? 5 : 4, short ? 3 : 5, (u, v) => {
      const theta = turn * u;
      const r = width * Math.sin((.09 + .91 * v) * Math.PI) ** .6;
      const q = Math.sin(theta) * r + bow * Math.sin(v * Math.PI);
      return [a[0] + dx * v + q * dy / length, a[1] + dy * v - q * dx / length,
        a[2] + (tip[2] - a[2]) * v + .54 * r * Math.cos(theta)];
    }), [0, 0, 0], marbleAngel ? m.patina : short ? fold : stone);
  }

  if (!saint) for (const side of sides) {
    const lift = .051 * side * Math.sin(phase) + .032 * Math.cos(phase);
    const spread = subject === 'nails' ? -.068 : subject === 'scroll' ? -.039
      : subject === 'veil' || subject === 'crown' ? .029 : .026 * Math.sin(phase + side);
    const wing = (v: number, row: number): Vec3 => {
      if (marbleAngel) return [
        side * (.076 + .273 * v + .094 * v * row),
        .735 + .36 * v - (.192 + .265 * v) * row,
        -.086 - .117 * v + .038 * row,
      ];
      if (bronze) return [
        side * (.074 + (.22 + .34 * row) * v + .079 * row),
        .727 + .102 * v - .17 * row * (1 - v) + (side < 0 ? .224 : -.089) * v,
        -.086 - .124 * row * v,
      ];
      const shoulder = Math.sin(v * Math.PI);
      return [.56 * lean + side * (.052 + (.196 + spread) * v + .096 * row + .026 * Math.cos(phase + v * 6)),
        .72 + (.164 + lift) * v + .083 * shoulder - row * (.12 + (.329 - spread) * v + .089 * shoulder),
        -.064 - v * (.14 + side * .047 - spread) - .022 * row + .022 * shoulder];
    };
    const n = s.high ? 10 : 7;
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      plume(wing(v, 0), wing(v, 1), .037, side * (bronze ? .047 : -.028) * v, false);
      if (i % 2 === 0) {
        const end = wing(v, .59);
        end[2] += .023;
        plume(wing(v, 0), end, .044, side * .034, true);
      }
    }
    line([wing(0, 0), wing(.56, 0), wing(.822, 0), wing(1, 0), wing(1, .24)], .028, marbleAngel ? m.patina : fold, 9);
  }

  rod([lean, .78, 0], [lean * 1.31, .9, .024], .054, .045);
  const head: Vec3 = [lean * 1.38, .907, .028];
  const direction = new THREE.Euler(bronze ? .39 : .096 - .26 * Math.sin(phase), look, -.55 * look, 'YXZ');
  const face = (x: number, y: number, z: number): Vec3 => {
    const v = new THREE.Vector3(x, y, z).applyEuler(direction);
    return [head[0] + v.x, head[1] + v.y, head[2] + v.z];
  };
  const mask = new THREE.SphereGeometry(1, s.high ? 15 : 10, s.high ? 9 : 6);
  const pos = mask.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const jaw = .061 * (1 + .15 * y - .16 * Math.min(y, 0) ** 2);
    pos.setXYZ(i, jaw * x, .082 * y, .069 * z - .013 * y);
  }
  mask.computeVertexNormals();
  add(mask.applyQuaternion(new THREE.Quaternion().setFromEuler(direction)), head);
  ball(face(0, -.012, .069), .011, .021, .015, -.49 * look);
  ball(face(0, -.037, .062), .019, .006, .008, -.49 * look, fold);
  for (const sign of sides) {
    ball(face(sign * .059, -.002, -.006), .013, .019, .014);
    ball(face(sign * .024, .008, .067), .018, .006, .009, -.55 * look, fold);
    ball(face(sign * .023, .018, .064), .021, .007, .012, -.55 * look + sign * .165);
  }
  ball(face(0, .034, -.024), .075, .065, .07, -.55 * look, fold, 9);
  const curls = s.high ? 13 : 8;
  for (let i = 0; i < curls; i++) {
    const a = i * turn / curls, d = Math.cos(a);
    const height = .018 + d * .053 + .009 * Math.sin(5 * a + phase);
    if (!saint || subject === 'peter' || d < .6)
      ball(face(.061 * Math.sin(a), height, .057 * d - .009), .021, .034, .023, a + phase, i % 2 ? fold : stone);
    if (saint && d > -.18)
      ball(face(.044 * Math.sin(a), -.057, d * .053), .022, .053, .023, .4 * Math.sin(a), fold);
  }

  for (const sign of sides) {
    const hand = sign < 0 ? left : right;
    const shoulder: Vec3 = [lean + sign * .11, .754, .005];
    const raised = hand[1] > .79;
    const elbow: Vec3 = bronze && sign < 0 ? [-.211, .967, .039]
      : [sign * (raised ? .195 : .142) + hand[0] * .234, hand[1] * .49 + (raised ? .302 : .278), .087];
    rod(shoulder, elbow, .059, .043, saint ? fold : stone);
    ball(shoulder, .064, .064, .062, 0, stone, 8);
    ball(elbow, .045, .045, .044);
    const forearm = elbow.map((v, i) => v * .67 + hand[i] * .33) as Vec3;
    rod(elbow, forearm, .042, .045);
    rod(forearm, hand, .045, .024);
    ball(hand, .031, .038, .026, -.51 * sign);
    if (s.high) for (let j = 0; j < 4; j++) {
      const [x, y, z] = hand;
      rod([x + .009 * sign, y + j * .01 - .014, z + .017],
        [x - .028 * sign, y + j * .01 - .012, z + .029], .006, .004);
    }
  }

  switch (subject) {
    case 'peter':
    case 'paul':
      block(right, [.118, .156, .051], -.24, fold);
      block([right[0], right[1], right[2] + .027], [.105, .14, .017], -.24);
      if (subject === 'peter') for (const sign of sides) {
        const x = left[0] + .018 * sign;
        add(new THREE.TorusGeometry(.022, .005, 5, 12), [x, .447, .112], m.bronze);
        rod([x, .428, .112], [x, .289, .112], .007, .007, m.bronze);
        block([x + sign * .014, .302, .112], [.025, .022, .011], 0, m.bronze);
      }
      else block([-.196, .652, .16], [.017, .278, .013], .041, fold);
      break;
    case 'cords':
      for (let j = 0; j < 4; j++) {
        const x = .165 + j * .013;
        line([[.062, .611 + j * .01, .176], [x, .766, .164], [x + .042, .774, .14],
          [x + .026, .526 + j * .018, .104]], .007, fold);
      }
      break;
    case 'column':
      add(new THREE.LatheGeometry([[0, 0], [.09, 0], [.091, .026], [.07, .044], [.043, .222], [.057, .247],
        [.055, .265]].map(([x, y]) => new THREE.Vector2(x, y)), 12).rotateZ(-.129), [-.154, .665, .137]);
      block([-.12, .939, .137], [.142, .022, .142], -.129, fold);
      break;
    case 'crown':
      for (const sign of sides)
        add(new THREE.TorusGeometry(.099, .012, 5, 17).rotateY(.55 + .147 * sign), [.181, .68, .171], fold);
      for (let j = 0; j < 16; j++) {
        const a = turn * j / 16;
        rod([.181 + .083 * Math.cos(a), .68 + .099 * Math.sin(a), .171 - .049 * Math.cos(a)],
          [.181 + .112 * Math.cos(a + .25), .68 + .129 * Math.sin(a + .25), .172 - .064 * Math.cos(a)], .009, .001);
      }
      break;
    case 'veil':
    case 'dice':
      add(sheet(15, 6, (u, v) => {
        const sag = Math.sin(u * Math.PI);
        return [left[0] + (right[0] - left[0]) * u, left[1] + (right[1] - left[1]) * u - .11 * sag
          - (1 - v) * (.17 + .064 * u), .179 + .02 * Math.cos(20 * u) + .041 * sag * v];
      }), [0, 0, 0], fold);
      if (subject === 'dice') {
        block([.045, .579, .23], [.042, .041, .043], .31);
        block([.097, .612, .217], [.041, .042, .041], -.19);
        for (const j of [-1, 0, 1])
          ball([.045 + .009 * j, .58 + .008 * j, .252], .003, .003, .002, 0, m.worn);
        ball([.097, .612, .239], .004, .004, .002, 0, m.worn);
      } else {
        ball([.052, .577, .206], .041, .053, .014, .267, stone, 9);
        ball([.062, .539, .21], .026, .031, .014, .267, stone, 9);
        for (const sign of sides) ball([.054 + .016 * sign, .582 + .007 * sign, .22], .013, .004, .004, .267, fold);
        line([[-.006, .547, .216], [-.006, .604, .209], [.038, .638, .218],
          [.094, .605, .207], [.104, .564, .218]], .009);
      }
      break;
    case 'nails':
      for (const hand of [left, right]) for (const k of hand === left ? [0] : [-1, 1])
        rod(hand, [hand[0] + k * .032, hand[1] + .086, hand[2]], .004, .008, m.bronze);
      break;
    case 'scroll': {
      const letters = plaque('Ponte / titulus', 256, 96, c => {
        c.font = 'bold 72px Georgia, serif';
        c.fillStyle = '#756554';
        c.fillText('I N R I', 17, 75, 219);
      });
      block([-.157, .692, .171], [.242, .114, .047], .212);
      for (const x of [-.28, -.034]) rod([x, .621, .19], [x - .022, .758, .19], .021, .021, fold);
      add(new THREE.PlaneGeometry(.195, .095).rotateZ(.212), [-.157, .692, .197], letters);
      break;
    }
    case 'cross':
      block([-.168, .769, .163], [.046, .7, .048], .36);
      block([-.261, 1.016, .163], [.274, .046, .049], .36);
      break;
    case 'sponge':
      rod([-.284, .903, .189], [.308, .532, .152], .012);
      ball([-.283, .904, .19], .036, .038, .037, .3, fold, 8);
      break;
    case 'reed':
      rod([-.274, .446, .153], [.346, .993, .187], .009);
      break;
    case 'michael':
    case 'montelupo':
      rod(left, [.178, marbleAngel ? .579 : .881, .192], .018, .003, m.bronze);
      rod(right, [.15, .179, .14], .022, .011, fold);
      for (let i = -3; i <= 3; i++) block([.045 * i, .486, .144 - .008 * i * i], [.043, .146, .016], .09 * i, fold);
      line([[-.147, .77, .046], [-.051, .657, .105], [.118, .6, .029]], .031, fold);
      ball([-.114, .731, .093], .031, .032, .026, 0, m.bronze);
      break;
  }
}
