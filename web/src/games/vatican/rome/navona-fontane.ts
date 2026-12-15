import * as THREE from 'three';
import { sides, type Yard } from '../piazza-stone';
import { Chisel, face, figure, skin, turn } from './navona-carving';
import { dolphin, horse } from './navona-beasts';
import { levels } from './navona-paving';
import type { Water } from './navona-water';

function conch(c: Chisel) {
  c.add(skin(6, 32, (i, t) => {
    const r = [.58, .979, 1, .898, .77, .215][i] + .073 * Math.sin(11 * t * turn);
    return [r * Math.sin(t * turn), i * .148 + .071 * Math.cos(8 * t * turn), r * .809 * Math.cos(t * turn)];
  }), c.w.m.pale);
}

function triton(c: Chisel, water: Water) {
  figure(c, {
    head: 'curls', gaze: [0, .104, -.067], shoulders: [0, 1.275, .241], tilt: -.025,
    arms: [[[-.937, .646, .571], [-.407, 1.514, 1.017]], [[.937, .646, .571], [.407, 1.514, 1.017]]],
  });
  for (const s of sides) {
    c.carve([[s * .147, -.062, -.063, .397], [s * .541, -.284, .381, .358],
      [s * .739, -.473, .394, .258], [s * .929, -.465, -.336, .214], [s * .857, .078, -1.045, .189],
      [s * .513, .206, -1.029, .105], [s * .544, .375, -.969, .018]], 7, c.w.m.pale);
    const horn = c.local(s * .126, 1.663, .562, s * .142, 1, .163);
    horn.carve([[0, 0, 0, .114], [0, 0, .32, .175], [0, 0, .59, .192],
      [0, 0, .638, .245], [0, 0, .736, .246], [0, 0, .742, .178]], 8, c.w.m.pale);
    horn.oval(0, 0, .72, .186, .186, .021, 8, c.w.m.recess);
    const [x, , z] = c.at(s * .466, 0, 5.083);
    water.spill(horn.at(0, 0, .745), [x, levels.basin, z], 2.027, .038);
  }
}

function mascaron(c: Chisel) {
  face(c, 'mask', false);
  for (const s of sides) {
    c.carve([[s * .23, -.402, -.156, .138], [s * .596, -.314, -.034, .314],
      [s * .731, -.073, .015, .183], [s * .521, .054, .114, .143], [s * .414, -.027, .211, .054]], 6);
    for (let j = 0; j < 3; j++) {
      c.carve([[s * .519, -.328, -.079, .101], [s * .819, -.072 - .123 * j, -.012, .13],
        [s * (1.186 - .068 * j), .073 - .262 * j, -.168, .017]], 5, c.w.m.pale);
    }
  }
}

function moro(c: Chisel, water: Water) {
  conch(c.local(0, levels.shell - .156, 0, .149, .932));
  const hero = c.local(0, 3.053, 0, .714, .658);
  figure(hero, {
    head: 'curls', gaze: [-1.219, .109, -.114], shoulders: [-.141, 1.351, -.045], tilt: .106,
    arms: [[[-.754, .445, .69], [-.056, .367, .821]], [[.793, .515, -.131], [.851, -.219, .544]]],
    legs: [[[-.452, -1.167, .255], [-.287, -2.426, -.249]], [[.357, -1.082, -.139], [.371, -2.34, .126]]],
  });
  const fish = hero.local(-.079, -1.377, .494, -.091, 1.283, .255);
  const mouth = dolphin(fish);
  hero.carve([[.094, .218, .214, .178], [-.066, .418, .818, .191],
    [.872, -.183, .556, .138], [1.117, -.112, .383, .025]], 8);
  const [x, , z] = hero.at(.101, 0, 4.842);
  water.spill(mouth, [x, levels.shell, z], .682, .052);
}

function nettuno(c: Chisel, water: Water) {
  for (let i = 0; i < 5; i++) {
    const a = i * turn / 5;
    c.add(new THREE.DodecahedronGeometry(1).scale(.567, .626, .478)
      .rotateY(a).translate(.474 * Math.sin(a), 1.034, .474 * Math.cos(a)), c.w.m.limestone);
  }
  const god = c.local(0, 3.184, 0, -.859, .703);
  figure(god, {
    head: 'beard', gaze: [.589, .543, -.371], shoulders: [-.312, 1.259, .225], tilt: -.364,
    arms: [[[-1.215, 2.067, .289], [-1.502, 2.789, .768]], [[.421, .504, .738], [-.415, 1.017, .913]]],
    legs: [[[-.354, -.923, .782], [-.912, -2.274, .417]], [[.672, -.977, -.115], [1.105, -2.232, -.73]]],
  });
  const bronze = c.w.m.iron;
  god.carve([[-1.891, 3.42, .716, .073], [1.181, -1.579, 1.124, .066]], 7, bronze);
  for (let i = -1; i < 2; i++)
    god.carve([[1.165, -1.551, 1.122, .079], [1.267 + .247 * i, -1.716 + .151 * i, 1.131, .052],
      [1.71 + .26 * i, -2.446 + .16 * i, 1.21, .013]], 6, bronze);

  const octopus = god.local(.313, -1.883, .598);
  octopus.oval(0, .211, .341, .601, .848, .612, 10);
  for (const s of sides) octopus.oval(s * .309, .294, .81, .154, .171, .161, 7, c.w.m.pale);
  for (let i = 0; i < 8; i++) {
    const a = turn * i / 8, curl = .516 + .361 * Math.sin(3.81 * i);
    const arm = octopus.local(0, 0, 0, a);
    const arc = new THREE.CatmullRomCurve3([[0, .061, .152], [.122, .234, .723], [.286, curl + .504, 1.103],
      [.472, curl + .616, 1.509], [.644, curl + .343, 1.828], [.394, -.124, 2.045],
      [.178, -.364, 2.346], [.391, -.251, 2.496], [.45, -.201, 2.354]].map(p => new THREE.Vector3(...p)));
    arm.carve(arc.getPoints(16).map(({ x, y, z }, j) => [x, y, z, .279 - .0168 * j]), 6);
  }
  for (const s of sides) {
    const [x, , z] = god.at(s * 2.818, 0, 3.491);
    water.spill(octopus.at(s * .185, .082, .859), [x, levels.shell, z], 2.616, .042);
  }
}

function nereid(c: Chisel) {
  figure(c, {
    head: 'curls', gaze: [-.586, .492, .164], shoulders: [.231, 1.227, -.213], tilt: -.231,
    arms: [[[-.631, .575, .338], [-.69, -.037, .956]], [[1.04, .188, .137], [.71, -.465, .577]]],
  });
  c.add(skin(11, 16, (i, t) => {
    const a = turn * t, v = i / 10, fold = .096 * Math.cos(8 * a + i * .7);
    return [.177 * v + (.679 + fold) * Math.sin(a), -.133 + 1.31 * v - .198 * Math.sin(a),
      -.166 * v + (.517 + fold) * Math.cos(a)];
  }), c.w.m.pale);
  c.carve([[0, -.179, 0, .552], [-.541, -.072, .484, .473], [-1.019, -.264, .383, .383],
    [-1.374, -.478, -.162, .323], [-1.261, -.407, -.689, .263], [-.957, .187, -1.327, .174],
    [-.478, .578, -1.462, .011]], 8);
  for (let i = 0; i < 5; i++) {
    c.carve([[.098, 1.814, -.455, .155], [.253 * i - .294, 1.492, -.428, .167],
      [.241 * i - .182, .946 + i * .117, -.544, .092], [.209 * i, .936, -.413, .01]], 5);
  }
}

// Della Porta's bowls share a plan, not a sculptural program: tritons
// and dragon masks at the Moro; hippocamps, nereids and dolphins north.
export function endGroups(w: Yard, water: Water, x: number) {
  const c = new Chisel(w, [x, 0, 0]);
  if (x < 0) moro(c, water);
  else nettuno(c, water);
  for (let i = 0; i < 4; i++) {
    const a = i * turn / 4, u = Math.sin(a), v = Math.cos(a);
    if (x < 0) triton(c.local(5.293 * u, 1.365, 3.921 * v, a, .474), water);
    else if (i % 2) nereid(c.local(4.897 * u, 1.312, 0, a - .31, .491));
    else {
      const seaHorse = c.local(0, 1.083, 3.003 * v, a + .216, .826);
      water.spill(horse(seaHorse, true), [x - v * .319, levels.basin, 5.957 * v], 3.151, .042);
    }
    const angle = a + turn / 8, dx = Math.sign(Math.sin(angle)), dz = Math.sign(Math.cos(angle));
    const spout = c.local(4.065 * dx, x < 0 ? 1.418 : 1.247, 3.028 * dz, angle, x < 0 ? .746 : .883);
    if (x < 0) mascaron(spout);
    const mouth = x < 0 ? spout.at(0, -.162, .391) : dolphin(spout);
    water.spill(mouth, [x + 5.317 * dx, levels.basin, 4.41 * dz], 1.101, x < 0 ? .041 : .064);
  }
}
