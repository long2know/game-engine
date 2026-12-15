import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { archway, Bay, effigy, half, inset, marbleColumn, oval, pilaster, revet, sheet } from './basilica-masonry';
import { chapelDetails, chapelSize } from './basilica-mosaic';

export function detail(f: Bay, subject: keyof typeof chapelDetails, part: THREE.BufferGeometry, at?: Vec3) {
  const [x, y, w, h] = chapelDetails[subject];
  f.add(f.works.m.shrines, inset(part, x, y, w, h, chapelSize), at);
}

export function candle(f: Bay, at: Vec3) {
  const { m, s } = f.works;
  f.turned(m.gold, at, [[.083, 0], [.087, .03], [.037, .07], [.022, .21], [.082, .25], [.082, .28]], 8);
  f.turned(m.cream, at, [[.025, .277], [.024, .63], [0, .641]], 8);
  f.boss(s.finish('glass', '#ffc067'), [at[0], at[1] + .666, at[2]], [.012, .036, .012], 5);
}

// Make a shallow side vault inside the existing envelope. The outer wall stays
// continuous; the visible communion rail or iron screen is the visitor limit.
export function recess(f: Bay, id: string, r: number, depth: number, gated = false) {
  const { m } = f.works;
  const front = new Bay(f.works, f.world([0, 0, depth]), f.yaw);
  archway(front, 5.31, r, 8.72, depth);
  for (const side of [-1, 1]) {
    const x = side * (r + .56);
    f.box(m.marble, [x, 4.36, depth / 2], [1.12, 8.72, depth]);
    pilaster(front, x, 8.69, .85);
    f.solid(`${id}-jamb-${side}`, [x, 1, depth / 2 + .25], [1.12, 2, depth + .5]);
    for (const face of [-1, 1]) {
      const wall = new Bay(f.works, f.world([x + side * face * .56, 0, depth / 2]), f.yaw + face * side * half);
      wall.box(m.verde, [0, .31, .058], [depth, .62, .12]);
      wall.box(m.ochre, [0, 2.87, .026], [1.06, 4.31, .06]);
      revet(wall, face < 0 ? 5 : 4, .96, 4.21, [0, 2.87, .062]);
      wall.box(m.cream, [0, 5.22, .06], [depth, .18, .16]);
      if (face > 0) {
        wall.box(m.shade, [0, 6.916, .04], [depth - .48, 2.79, .09]);
        wall.box(m.marble, [0, 6.916, .083], [depth - .63, 2.64, .103]);
        wall.add(m.panels, inset(oval(1.21, 1.565), 192 * (side + 1) + 21, 443, 150, 367), [0, 6.92, .143]);
      }
    }
  }
  front.box(m.marble, [0, 8.72, .13], [2 * r + 2.54, .32, .79]);
  front.box(m.gold, [0, 8.49, .24], [2 * r + 2.38, .094, .43]);
  f.box(m.marble, [0, .055, depth / 2], [2 * r, .11, depth]);
  const height = gated ? 5.31 : .64;
  f.solid(id, [0, height / 2, depth / 2 + .069], [r * 2, height, depth + .138]);
  if (!gated) {
    front.box(m.cream, [0, .075, 0], [2 * r, .15, .24]);
    front.box(m.marble, [0, .594, 0], [2 * r, .092, .275]);
    front.box(m.gold, [0, .538, 0], [2 * r, .023, .21]);
    const n = Math.floor(r / .225);
    for (const side of [-1, 1]) {
      for (const x of [.101, r - .115]) {
        front.box(m.marble, [side * x, .34, 0], [.203, .45, .21]);
        front.box(m.jasper, [side * x, .34, .11], [.102, .32, .016]);
      }
      for (let i = 0; i < n; i++) front.turned(m.jasper, [side * (.22 + (i + .5) * (r - .46) / n), .15, 0],
        [[.061, 0], [.039, .086], [.077, .16], [.041, .29], [.06, .381]], 7);
    }
  }
  return front;
}

export function pieta(f: Bay, id: string) {
  const { m, s } = f.works;
  recess(f, id, 1.95, 2.24);
  f.box(m.jasper, [0, 3.01, .17], [3.89, 6, .33]);
  f.box(m.verde, [0, 3.19, .345], [3.52, 5.33, .12]);
  for (const side of [-1, 1]) {
    for (const row of [-1, 1]) {
      detail(f, 'alabaster', sheet(1, 1, (u, v) => [1.67 * (u - .5), 2.54 * (v - .5), 0],
        [side, row], [(1 - side) / 2, (1 - row) / 2]), [side * .835, 3.19 + row * 1.27, .41]);
    }
    f.box(m.verde, [side * 1.377, 3.31, .42], [.052, 4.21, .04]);
    f.box(m.verde, [side * .91, 5.39, .42], [.99, .053, .04]);
    f.box(m.verde, [side * .435, 5.48, .42], [.064, .235, .04]);
    f.box(m.marble, [side * 1.786, 3.38, .41], [.096, 5.16, .21]);
    f.box(m.marble, [side * 1.575, 1.02, .49], [.52, .29, .38]);
  }
  f.box(m.verde, [0, 5.57, .42], [.86, .054, .04]);
  f.box(m.marble, [0, 4.063, .5], [.19, 2.174, .118]);
  f.box(m.marble, [0, 4.619, .502], [1.49, .194, .12]);
  f.arch(m.ochre, [0, 5.27, .48], 1.63, .096, .38);
  f.box(m.marble, [0, .67, .77], [1.64, 1.13, 1.02]);
  detail(f, 'jasper', new THREE.PlaneGeometry(1.61, .364), [0, .951, 1.283]);
  f.box(m.cream, [0, 1.176, .77], [1.78, .105, 1.12]);
  // Project the knees and the reclining figure beyond the more upright veil.
  detail(f, 'pieta', sheet(s.high ? 24 : 14, s.high ? 20 : 12, (u, v) => {
    const lap = Math.exp(-((v - .48) ** 2) * 37);
    const mantle = Math.sin(Math.PI * u) * (.23 + .18 * (1 - v));
    return [(u - .5) * 1.665, v * 1.665, .664 + mantle + .165 * lap];
  }), [0, 1.214, 0]);
  f.box(m.marble, [0, .432, 1.56], [2.55, .643, .59]);
  f.box(m.cream, [0, .735, 1.56], [2.75, .104, .74]);
  detail(f, 'jasper', new THREE.PlaneGeometry(1.76, .37), [0, .403, 1.861]);
  f.add(m.cream, oval(.45, .416), [0, .403, 1.875]);
  f.box(m.jasper, [0, .403, 1.884], [.042, .287, .019]);
  f.box(m.jasper, [0, .43, 1.885], [.22, .043, .019]);
  for (const x of [-1, 1]) candle(f, [x, .787, 1.5]);
}

export function sebastian(f: Bay, id: string) {
  const { m } = f.works;
  f.solid(id, [0, .55, .98], [4.17, 1.1, 1.96]);
  f.box(m.verde, [0, .55, .96], [3.88, 1.1, 1.74]);
  f.box(m.marble, [0, .5, 1.819], [2.83, .771, .11]);
  f.box(m.ochre, [0, .528, 1.878], [2.37, .741, .058]);
  detail(f, 'tomb', new THREE.PlaneGeometry(2.268, .652), [0, .528, 1.911]);
  f.box(m.marble, [0, .08, 1.067], [3.98, .16, 1.71]);
  f.box(m.gold, [0, .914, 1.036], [3.98, .076, 1.728]);
  f.box(m.cream, [0, 1.026, 1.035], [4.17, .15, 1.85]);
  f.box(m.jasper, [0, 1.196, .569], [3.49, .197, .609]);
  for (const side of [-1, 1]) {
    f.box(m.marble, [side * 1.604, .537, 1.849], [.417, .76, .14]);
    f.add(m.panels, inset(new THREE.PlaneGeometry(.388, .377), 1152, 0, 256, 256), [side * 1.604, .662, 1.921]);
    f.box(m.cream, [side * 1.87, 2.696, .442], [.46, 2.801, .292]);
    revet(f, 4, .321, 2.635, [side * 1.87, 2.678, .592]);
    candle(f, [side * 1.81, 1.105, 1.39]);
  }
}

export function gregorian(f: Bay, id: string) {
  const { m } = f.works;
  recess(f, id, 2.58, 2.21);
  f.box(m.shade, [0, 3.04, .24], [4.96, 6.08, .38]);
  f.box(m.ochre, [0, 3.12, .439], [2.66, 3.85, .18]);
  detail(f, 'succour', new THREE.PlaneGeometry(2.52, 3.73), [0, 3.12, .538]);
  const green = f.works.s.finish('marble', '#64715e');
  for (const side of [-1, 1]) {
    marbleColumn(f, side * 1.594, .695, .63, 4.61, .217, green);
    marbleColumn(f, side * 2.195, 1.541, .11, 5.36, .257, m.verde);
    f.box(m.jasper, [side * 1.594, .383, .695], [.61, .541, .61]);
    f.add(m.marble, new THREE.BoxGeometry(1.78, .139, .71).rotateZ(-side * .352), [side * 1.34, 5.78, 1.586]);
  }
  f.box(m.cream, [0, 5.25, 1.02], [4.998, .376, 1.765]);
  f.box(m.gold, [0, 5.425, 1.129], [5.103, .071, 1.753]);
  f.add(m.panels, inset(oval(1.367, 1.49), 774, 8, 182, 210), [0, 5.92, 1.357]);
  f.arch(m.marble, [0, 5.81, 1.719], .81, .157, .46);
  f.box(m.marble, [0, .434, 1.13], [3.54, .65, .811]);
  f.add(m.jasper, oval(2.04, .546), [0, .433, 1.549]);
  f.add(m.gold, new THREE.TorusGeometry(.27, .016, 5, 24).scale(3.73, 1, 1), [0, .433, 1.561]);
  f.box(m.cream, [0, .763, 1.097], [3.69, .112, 1.037]);
  f.box(m.jasper, [0, 1.034, .68], [2.81, .44, .68]);
  detail(f, 'jasper', new THREE.PlaneGeometry(2.74, .38), [0, 1.034, 1.028]);
  for (const x of [-1.356, -.908, .908, 1.356]) candle(f, [x, .821, 1.347]);
}

export function jerome(f: Bay, width: number) {
  const { m } = f.works;
  const depth = 2.16;
  f.box(m.stone, [0, 7.1, -depth / 2], [width, 14.2, depth], 'longinus-aisle-pier');
  const r = 1.021, sill = 3.992, base = 1.014;
  f.box(m.jasper, [0, 3.115, .066], [3.97, 6.23, .152]);
  f.arch(m.marble, [0, sill, .335], r + .051, .232, .22);
  f.arch(m.gold, [0, sill, .36], r, .06, .19);
  // Register the UVs to the arch's bounding rectangle so the figures don't bend.
  const panel = sheet(26, 1, (u, v) => {
    const t = u * Math.PI;
    return [-r * Math.cos(t), base + v * (sill + r * Math.sin(t) - base), .215];
  });
  const pos = panel.getAttribute('position'), uv = panel.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / (2 * r), (pos.getY(i) - base) / (sill + r - base));
  f.add(m.altarpieces, inset(panel, 768, 640, 384, 640, [1920, 1280]));
  for (const side of [-1, 1]) {
    f.box(m.gold, [side * (r + .03), 2.5, .266], [.058, 2.99, .185]);
    revet(f, 4, .181, 2.971, [side * 1.183, 2.504, .198]);
    marbleColumn(f, side * 1.567, .523, 0, 6.11, .234);
    f.solid(`jerome-shaft-${side}`, [side * 1.567, .682, .523], [.615, 1.364, .615]);
    f.add(m.marble, new THREE.BoxGeometry(2.096, .183, .691).rotateZ(-side * .339), [side * .982, 6.928, .484]);
  }
  f.box(m.cream, [0, 6.223, .417], [4.026, .452, .952]);
  f.box(m.jasper, [0, 6.264, .883], [3.902, .153, .059]);
  f.box(m.marble, [0, 6.488, .45], [4.162, .181, 1.043]);
  f.box(m.marble, [0, .437, .645], [2.337, .874, 1.29], 'jerome-altar');
  f.box(m.gold, [0, .421, 1.299], [2.052, .598, .053]);
  f.add(m.panels, inset(new THREE.PlaneGeometry(1.994, .547), 1152, 768, 256, 256), [0, .421, 1.329]);
  f.box(m.cream, [0, .926, .655], [2.47, .161, 1.377]);
  for (const x of [-.919, -.654, .654, .919]) candle(f, [x, 1.008, .865]);
  const passage = new Bay(f.works, f.world([width / 2, 0, -depth / 2]), half);
  passage.box(m.cream, [0, 3.87, .04], [1.688, 6.239, .092]);
  revet(passage, 4, 1.36, 5.91, [0, 3.87, .097]);
  passage.box(m.verde, [0, .312, .045], [depth, .624, .107]);
  const back = new Bay(f.works, f.world([0, 0, -depth]), Math.PI);
  for (const x of [-1.322, 1.322]) {
    pilaster(back, x, 12, .904);
    back.solid(`longinus-pilaster-${x}`, [x, 1, .28], [1.185, 2, .56]);
  }
  revet(back, 5, 1.19, 9.55, [0, 5.732, .022]);
}

function christina(f: Bay) {
  const { m } = f.works;
  for (const sign of [-1, 1]) pilaster(f, sign * 1.074, 8.93, .517);
  f.box(m.marble, [0, .526, .372], [1.41, 1.052, .728]);
  f.box(m.cream, [0, 1.036, .38], [1.556, .158, .804]);
  f.box(m.jasper, [0, 2.97, .086], [1.73, 3.93, .172]);
  f.box(m.shade, [0, 2.97, .145], [1.57, 3.69, .184]);
  detail(f, 'christina', oval(1.44, 1.684), [0, 3.309, .303]);
  f.add(m.gold, new THREE.TorusGeometry(.711, .045, 6, 24).scale(1, 1.161, 1), [0, 3.309, .3]);
  detail(f, 'scroll', sheet(14, 1, (u, v) => {
    const t = Math.PI * (u - .5);
    return [1.544 * (u - .5), 2.077 - .317 * Math.cos(t) + .591 * v, .316 + .13 * Math.cos(t)];
  }));
  f.add(m.panels, inset(new THREE.PlaneGeometry(1.27, .707), 1152, 256, 256, 256), [0, .536, .742]);
}

function monument(f: Bay, subject: 'leo' | 'matilda' | 'innocent' | 'gregory' | 'amici', width: number) {
  const { m, s } = f.works;
  const high = subject === 'leo' || subject === 'amici', base = high ? 2.32 : .824;
  const h = subject === 'leo' ? 3.93 : subject === 'amici' || subject === 'gregory' ? 3.096 : 4.191;
  f.box(m.marble, [0, base / 2, .249], [width, base, .497]);
  f.box(m.marble, [0, base + h / 2, .062], [width, h, .136]);
  for (const y of [.083, base - .073, base + h + .071]) {
    f.box(m.cream, [0, y, .303], [width + .123, .157, .654]);
  }
  if (high) {
    f.box(m.ebony, [0, 1.122, .509], [width * .729, 1.963, .055]);
    for (const side of [-1, 1]) for (let j = 0; j < 4; j++) {
      const x = side * width * .174, y = .399 + j * .481;
      f.box(m.ochre, [x, y, .55], [width * .285, .394, .031]);
      f.box(m.ebony, [x, y, .574], [width * .267, .361, .032]);
      f.boss(m.ochre, [x, y, .59], [.059, .07, .034]);
    }
  } else {
    f.box(m.ochre, [0, .466, .501], [width - .187, .455, .052]);
    detail(f, 'jasper', new THREE.PlaneGeometry(width - .243, .399), [0, .466, .534]);
  }
  detail(f, subject, sheet(s.high ? 14 : 8, 12, (u, v) => {
    const relief = Math.sin(Math.PI * u) * (.16 + .051 * Math.cos(13 * v));
    return [(u - .5) * width, base + h * v, .151 + relief];
  }));
  for (const side of [-1, 1]) {
    f.box(m.marble, [side * width * .5, base + h / 2, .181], [.078, h, .164]);
    f.box(m.ochre, [side * (width / 2 - .047), base + h / 2, .214], [.028, h, .104]);
    f.add(m.marble, new THREE.BoxGeometry(.525 * width, .127, .447).rotateZ(-side * .324),
      [side * width / 4, base + h + .2 + .082 * width, .245]);
  }
  f.solid(`monument-${subject}`, [0, .81, .318], [width + .12, 1.62, .636]);
}

// The recessed XIII and XIIII memorials face each other across the passage.
function gregoryXIV(f: Bay) {
  const { m } = f.works;
  f.box(m.cream, [0, 2.53, .08], [2.974, 5.06, .17]);
  f.arch(m.marble, [0, 2.951, .369], .905, .273, .236);
  f.arch(m.ochre, [0, 2.951, .389], .936, .044);
  f.box(m.marble, [0, 2.174, .199], [1.706, 1.97, .125]);
  f.box(m.cream, [0, 2.1, .237], [1.334, 1.823, .109]);
  f.box(m.marble, [0, 3.092, .304], [1.729, .094, .224]);
  f.box(m.cream, [0, 3.352, .185], [1.019, .451, .085]);
  f.add(m.marble, oval(.94, .542), [0, 3.473, .235]);
  f.add(m.panels, inset(oval(.537, .705), 774, 8, 182, 210), [0, 4.163, .39]);
  for (const side of [-1, 1]) {
    pilaster(f, side * 1.038, 2.96, .268, .188);
    f.box(m.marble, [side * 1.37, 2.53, .094], [.461, 5.06, .204]);
    f.plane(m.shade, [side * 1.37, 2.396, .203], [.45, 1.745]);
    f.box(m.cream, [side * 1.37, 1.496, .256], [.493, .118, .412]);
    for (const y of [.763, 4.061]) revet(f, 4, .404, 1.147, [side * 1.37, y, .21]);
    effigy(f, [side * 1.37, 1.551, .244], 1.739, side + 2, 'veil');
  }
  f.box(m.marble, [0, .574, .34], [1.773, 1.148, .68]);
  f.box(m.ochre, [0, 1.211, .34], [1.894, .138, .769]);
  f.box(m.ochre, [0, 1.362, .289], [1.582, .197, .625]);
  f.boss(m.marble, [0, .376, .484], [.962, .24, .311], 14);
  f.box(m.cream, [0, .218, .366], [1.868, .288, .774]);
  f.letters('epitaph', [0, .76, .683], [1.511, .191]);
  f.solid('monument-gregory-xiv', [0, .72, .388], [1.89, 1.44, .776]);
}

export function northAisle(f: Bay, index: number) {
  const opposite = new Bay(f.works, [21.5, 0, f.origin[2]], -half);
  if (index === 1) {
    christina(f);
    f.solid('christina', [0, 1, .39], [1.561, 2, .78]);
    monument(opposite, 'leo', 1.751);
  } else if (index === 2) {
    monument(f, 'matilda', 2.436);
    monument(opposite, 'innocent', 2.135);
  } else if (index === 3) {
    gregoryXIV(f);
    monument(opposite, 'gregory', 2.245);
  }
}

export function gregoryXVI(f: Bay, id: string) {
  monument(f, 'amici', 2.876);
  for (const side of [-1, 1]) {
    pilaster(f, side * 2.723, 8.74, .909);
    f.solid(`${id}-pilaster-${side}`, [side * 2.723, .76, .29], [1.19, 1.52, .58]);
    revet(f, 4, .513, 5.322, [side * 1.909, 3.49, .114]);
  }
  f.box(f.works.m.cream, [0, 8.749, .234], [6.88, .237, .646]);
}

export function bronzePeter(f: Bay) {
  const { m, s } = f.works;
  f.box(m.verde, [0, .081, .346], [1.43, .162, .684]);
  f.box(m.marble, [0, .432, .334], [1.271, .581, .648]);
  detail(f, 'porphyry', new THREE.PlaneGeometry(.161, 1.43).rotateZ(-half), [0, .081, .691]);
  detail(f, 'plinth', new THREE.PlaneGeometry(1.266, .554), [0, .419, .661]);
  f.box(m.cream, [0, .739, .361], [1.427, .133, .714]);
  detail(f, 'brocade', new THREE.PlaneGeometry(1.445, 2.506), [0, 1.952, .041]);
  f.box(m.bronze, [0, 3.17, .367], [1.518, .226, .72]);
  f.box(m.gold, [0, 3.292, .372], [1.56, .054, .794]);
  f.add(m.panels, inset(new THREE.PlaneGeometry(1.494, .25), 1152, 1024, 256, 180), [0, 3.071, .734]);
  detail(f, 'pius', oval(.96, 1.122), [0, 4.322, .231]);
  f.add(m.gold, new THREE.TorusGeometry(.498, .039, 6, 24).scale(1, 1.154, 1), [0, 4.322, .232]);
  f.box(m.bronze, [0, .817, .209], [.823, .058, .159]);
  // The seated bronze sits low enough for the worn projecting foot to be seen.
  detail(f, 'peter', sheet(s.high ? 16 : 10, s.high ? 20 : 12, (u, v) => {
    const legs = .18 * Math.exp(-((v - .392) ** 2) * 38);
    const foot = .426 * Math.exp(-(((u - .149) ** 2) + v * v) * 91);
    const reach = .232 + (.175 + legs) * Math.sin(Math.PI * u) + foot;
    return [(u - .5) * .971, 1.886 * v, reach];
  }), [0, .772, 0]);
}
