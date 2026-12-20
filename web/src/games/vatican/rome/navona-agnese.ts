import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { plaque, saint, sides, stem, up, type Yard } from '../piazza-stone';
import { Chisel, skin, turn } from './navona-carving';
import { cartouche } from './navona-obelisk';

const { sin, cos, PI } = Math;
const towerX = 20.65, towerZ = -32.72, domeZ = -47.3;

function block(c: Chisel, m: THREE.Material, at: Vec3, size: Vec3, tilt = 0) {
  c.add(new THREE.BoxGeometry(...size).rotateZ(tilt).translate(...at), m);
}

function mould(c: Chisel, m: THREE.Material, outline: Vec2[], depth: number) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  c.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), m);
}

function gable(c: Chisel, width: number, rise: number, d: number) {
  const { m } = c.w, t = width * .023;
  mould(c, m.limestone, [[-width / 2, 0], [0, rise], [width / 2, 0]], d * .534);
  block(c, m.pale, [0, 0, d / 2], [width + t, t, d]);
  for (const s of sides) {
    const angle = -s * Math.atan2(rise, width / 2), len = Math.hypot(width / 2, rise) + t * .47;
    block(c, m.limestone, [s * width / 4, rise / 2, .429 * d], [len, t * 1.44, d * .86], angle);
    block(c, m.white, [s * width / 4, rise / 2 + t * .654, d / 2], [len, .511 * t, d], angle);
  }
}

function arch(c: Chisel, radius: number, rise: number, width: number, depth: number) {
  const curve = (d: number) => Array.from({ length: 13 }, (_, i): Vec2 => {
    const t = (i / 12 - .5) * PI;
    return [(radius + d) * sin(t), (rise + d) * cos(t)];
  });
  mould(c, c.w.m.pale, [...curve(0), ...curve(width).reverse()], depth);
}

function surround(c: Chisel, width: number, height: number, panel: THREE.Material, band: number) {
  const { m } = c.w;
  block(c, panel, [0, height / 2, 0], [width, height, .082]);
  for (const s of sides) {
    block(c, m.pale, [s * (width + band) / 2, height / 2, .078], [band, height + 2 * band, .343]);
    block(c, m.limestone, [s * (width / 2 + band), height / 2, .199], [.061, height + band * 2, .177]);
    block(c, m.pale, [0, height / 2 + s * (height + band) / 2, .13], [width + band * 2.6, band, .433]);
  }
}

function front(x: number) {
  const t = THREE.MathUtils.clamp((Math.abs(x) - 6.4) / 9.18, 0, 1);
  return -32.84 + 4.4 * t * t * (2 - t);
}

// Continue the principal courses around the exposed sides of the towers.
// The close stonework stays within the corner of the existing plinth.
function returns(w: Yard, sign: number) {
  const c = new Chisel(w).local(sign * 26, 0, -48.22, sign * PI / 2);
  const { m } = w;
  for (const [y, h, d] of [[.68, 1.36, .087], [1.42, .126, .119], [7.62, .21, .31],
    [13.92, .331, .81], [14.34, .513, 1.18], [15.18, 1.17, .82], [15.91, .37, 1.41],
    [16.23, .27, 1.61], [20.44, .39, .58], [20.71, .164, .73]])
    block(c, y < 1 ? m.sand : m.pale, [0, y, d * .5], [39.56, h, d]);
  for (let i = -3; i <= 3; i++) {
    const bay = c.local(5.52 * i, 0, .01);
    block(bay, m.limestone, [-2.57, 7.54, .059], [.64, 12.76, .15]);
    for (const y of [3.47, 8.21, 17.27]) {
      const h = y > 17 ? 1.89 : y > 8 ? 3.32 : 2.47;
      const panel = bay.local(0, y, 0);
      surround(panel, 2.11, h, i % 3 || y < 8 ? m.shade : m.recess, .154);
      block(panel, m.iron, [0, h / 2, .054], [.088, h, .077]);
      block(panel, m.iron, [0, h * .58, .058], [2.11, .07, .08]);
      if (y < 8) for (const u of [-.78, -.51, -.26, .26, .51, .78])
        block(panel, m.iron, [u, h / 2, .097], [.042, h, .039]);
      if (y > 8 && y < 17) gable(panel.local(0, h + .29, 0), 2.96, .49, .44);
    }
  }
}

function masonry(w: Yard) {
  const { b, m, s } = w;
  const wing = [6.4, 7.31, 8.23, 9.15, 10.07, 10.99, 11.91, 12.83, 13.75, 14.67, 15.58, 26];
  const x = [...wing.map(v => -v).reverse(), ...wing];
  const plan = x.map(u => new THREE.Vector2(u, -front(u)));
  plan.push(new THREE.Vector2(26, 68), new THREE.Vector2(-26, 68));
  const wall = new THREE.ExtrudeGeometry(new THREE.Shape(plan), { bevelEnabled: false, depth: 20.677 });
  b.add(s.finish('plaster', '#d9c9b1'), wall.rotateX(-PI / 2));
  s.solid('Navona / Sant’Agnese', [0, 10.3, -50.42], [52, 20.6, 35.16]);
  for (const sign of sides) {
    returns(w, sign);
    s.solid(`Navona / campanile ${sign}`, [sign * 20.79, 10.36, -30.39], [10.42, 20.72, 4.94]);
    for (let i = 0; i < 5; i++) {
      const u = wing[i * 2], v = wing[i * 2 + 2], d = front(v) - front(u);
      s.solid(`Navona / concave bay ${sign}/${i}`, [sign * (u + v) / 2, 8.5, (front(u) + front(v)) / 2 - .084],
        [Math.hypot(v - u, d) + .098, 17, .434], -sign * Math.atan2(d, v - u));
    }
  }
  // Carry all the lower cornice mouldings around the same concave plan.
  const band = (mat: THREE.Material, profile: Vec2[]) => {
    const g = skin(profile.length, x.length - 1, (i, u) => {
      const a = x[Math.round(u * (x.length - 1))], [y, d] = profile[i];
      return [a, y, front(a) + d];
    }, true).toNonIndexed();
    g.computeVertexNormals();
    b.add(mat, g);
  };
  band(m.limestone, [[13.752, -.02], [13.752, .987], [14.018, 1.042], [14.241, 1.222],
    [14.337, 1.27], [14.477, 1.244], [14.477, .93], [15.441, .93], [15.565, 1.19],
    [15.706, 1.199], [15.849, 1.413], [16.113, 1.461], [16.113, -.01]]);
  band(m.pale, [[16.106, -.012], [16.106, 1.626], [16.287, 1.632], [16.352, 1.506],
    [16.354, .634], [16.584, .634], [16.676, .311], [16.676, -.012]]);
  band(m.limestone, [[20.229, -.014], [20.229, .418], [20.527, .724], [20.727, .742],
    [20.783, .56], [20.783, -.009]]);
  b.box(m.limestone, [0, 14.962, -31.859], [13.142, 2.438, 2.076]);
  for (const [y, d, t] of [[14.327, 2.351, .11], [15.721, 2.366, .191], [16.118, 2.69, .24]])
    b.box(m.pale, [0, y, -32.831 + d / 2], [13.354, t, d]);
  for (let i = 0; i < 8; i++) {
    const depth = 7.021 - .426 * i, h = .154 * (i + 1), w = 29.072 - .161 * i;
    const center: Vec3 = [0, h / 2, -33.021 + depth / 2];
    const size: Vec3 = [w, h, depth];
    b.box(i % 2 ? m.limestone : m.pale, center, size);
    s.solid(`Navona / gradino ${i}`, center, size, 0, true);
  }
}

function giant(w: Yard, x: number, column: boolean) {
  const { b, s, m } = w;
  const z = front(x) + (column ? .996 : .318);
  const p: Vec3 = [x, 0, z];
  const width = column ? 1.887 : 1.342, depth = column ? 1.95 : .985;
  b.box(m.limestone, [x, 1.539, z], [width, 3.078, depth]);
  b.box(m.pale, [x, 2.986, z], [width + .112, .268, depth + .139]);
  s.solid(`Navona / giant order ${x}`, [x, 6.866, z], [width, 13.732, depth]);
  if (column)
    b.turned(m.pale, p, up, [[.858, 3.064], [.922, 3.187], [.907, 3.311], [.748, 3.419],
      [.803, 3.497], [.784, 3.569], [.708, 3.681], [.599, 12.325], [.667, 12.362],
      [.668, 12.477], [.609, 12.503], [.751, 13.319], [.867, 13.533]], 16);
  else {
    b.box(m.pale, [x, 7.976, z], [1.073, 9.949, .779]);
    b.box(m.limestone, [x, 12.977, z + .134], [1.281, 1.104, .679]);
    for (const y of [3.274, 12.384]) b.box(m.pale, [x, y, z], [1.281, .171, .941]);
  }
  const cap = new Chisel(w, [x, 12.477, z + (column ? .607 : .446)], column ? 1 : .86);
  for (let i = -2; i <= 2; i++) {
    const u = .248 * i, h = i % 2 ? .701 : .483;
    cap.carve([[u, 0, -.13, .081], [u, h * .761, .067, .161], [u * 1.131, h, .191, .115],
      [u * 1.193, h - .104, .294, .01]], 5);
  }
  for (const sign of sides) {
    cap.add(new THREE.TorusGeometry(.151, .086, 5, 8).translate(sign * .592, .945, .131));
    cap.carve([[sign * .054, .311, -.11, .071], [sign * .228, .844, .116, .118],
      [sign * .477, 1.023, .162, .087]], 5);
  }
  b.box(m.pale, [x, 13.577, z], [width, .231, depth]);
  b.box(m.limestone, [x, 13.741, z], [width + .102, .137, depth + .092]);
}

function portal(c: Chisel, main: boolean) {
  const { m } = c.w;
  const width = main ? 3.613 : 2.351, height = main ? 6.542 : 4.34;
  surround(c, width, height, m.shade, main ? .372 : .263);
  for (const s of sides) {
    const leaf = c.local(s * width / 4, 0, .109);
    block(leaf, m.iron, [0, height * .49, 0], [width * .47, height * .981, .116]);
    for (let j = 0; j < 4; j++) {
      const y = height * (.134 + j * .239);
      block(leaf, m.shade, [0, y, .068], [width * .381, height * .19, .063]);
      block(leaf, m.iron, [0, y, .128], [width * .31, height * .147, .104]);
      leaf.oval(0, y, .199, .079, .079, .057, 5, m.bronze);
    }
    leaf.add(new THREE.TorusGeometry(.123, .031, 5, 10).translate(-s * width * .161, 1.178, .189), m.bronze);
  }
  if (main) {
    gable(c.local(0, height + .788, -.012), 5.12, 1.031, .842);
    cartouche(c.local(0, height + 1.314, .741, 0, .637));
  } else {
    c.oval(0, 5.818, .078, .652, .91, .127, 12, m.shade);
    c.add(new THREE.TorusGeometry(.71, .134, 6, 18).scale(1, 1.275, 1).translate(0, 5.818, .137), m.pale);
    surround(c.local(0, 7.881, 0), 2.384, 2.03, m.limestone, .122);
  }
}

function balusters(w: Yard, x1: number, x2: number, y: number, z: (x: number) => number, n: number) {
  const { b, m } = w;
  for (let i = 0; i < n; i++) {
    const a = x1 + i * (x2 - x1) / n, d = x1 + (i + 1) * (x2 - x1) / n;
    const x = (a + d) / 2, yaw = -Math.atan2(z(d) - z(a), d - a);
    b.turned(m.pale, [x, y, z(x)], up, [[.145, 0], [.083, .181], [.14, .383],
      [.066, .714], [.137, .941]], 5);
    b.box(m.limestone, [x, y + .964, z(x)], [Math.hypot(d - a, z(d) - z(a)) + .039, .181, .404], 0, yaw);
  }
}

function dial() {
  return plaque('Sant’Agnese / orologio', 384, 384, c => {
    c.translate(192, 192);
    for (const [r, color] of [[188, '#ccaf81'], [178, '#617475'], [124, '#b99d74']] as const) {
      c.beginPath();
      c.arc(0, 0, r, 0, turn);
      c.fillStyle = color;
      c.fill();
    }
    c.font = '30px Georgia, serif';
    c.textAlign = 'center';
    c.fillStyle = '#ead7ab';
    for (const text of ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']) {
      c.fillText(text, 0, -139);
      c.rotate(PI / 6);
    }
    c.fillStyle = '#403729';
    for (const [angle, length] of [[.469, 149], [1.892, 99]]) {
      c.rotate(angle);
      c.fillRect(-6, -length, 12, length + 27);
      c.rotate(-angle);
    }
  });
}

function facade(w: Yard) {
  const c = new Chisel(w), { b, m, s } = w;
  masonry(w);
  portal(c.local(0, 1.232, front(0) + .083), true);
  s.solid('Navona / portale maggiore', [0, 4.47, front(0) + .221], [4.319, 6.759, .369]);
  gable(c.local(0, 16.367, -32.753), 13.494, 3.199, 2.753);
  cartouche(c.local(0, 20.803, -31.095, 0, 1.068));
  for (const x of [-1.41, 1.41]) b.box(m.recess, [x, 16.943, -31.248], [.967, .224, .073]);
  for (const sign of sides) {
    for (const x of [3.508, 5.641, 15.917, 17.379, 23.923, 25.153]) giant(w, sign * x, x < 6);
    const a = sign * 10.754;
    const yaw = -Math.atan((front(a + .01) - front(a - .01)) * 50);
    const door = c.local(a, 1.232, front(a) + .199, yaw);
    portal(door, false);
    s.solid(`Navona / portale ${sign}`, door.at(0, 2.151, .135), [2.884, 4.348, .421], yaw);
    balusters(w, 6.538 * sign, 15.671 * sign, 20.698, x => front(x) + .311, 19);
    const bay = c.local(sign * towerX, 0, front(towerX) + .064);
    surround(bay.local(0, 3.479, 0), 2.738, 3.04, m.shade, .234);
    mould(bay.local(0, 6.52, .037), m.shade, Array.from({ length: 13 }, (_, i) =>
      [1.369 * cos(PI * i / 12), 1.221 * sin(PI * i / 12)]), .09);
    arch(bay.local(0, 6.52, .013), 1.369, 1.221, .214, .366);
    for (let i = -4; i <= 4; i++) block(bay, m.iron, [.271 * i, 5.239, .183], [.051, 3.397, .054]);
    surround(bay.local(0, 8.165, 0), 2.724, 3.617, m.shade, .271);
    block(bay, m.iron, [0, 9.979, .112], [.114, 3.612, .114]);
    block(bay, m.iron, [0, 10.767, .109], [2.711, .124, .108]);
    gable(bay.local(0, 12.143, 0), 3.881, .934, .756);
    balusters(w, sign * towerX - 1.451, sign * towerX + 1.451, 8.073, () => -27.791, 8);
    block(bay, m.pale, [0, 8.07, .429], [3.695, .222, 1.049]);
    const clock = bay.local(0, 18.338, .332);
    clock.add(new THREE.TorusGeometry(1.334, .156, 6, 26), m.pale);
    if (sign < 0) clock.add(new THREE.PlaneGeometry(2.61, 2.61), dial());
    else {
      clock.add(new THREE.CircleGeometry(1.196, 24), m.shade);
      for (let j = 0; j < 8; j++) block(clock, m.iron, [0, 0, .044], [.066, 2.33, .08], j * PI / 8);
      clock.oval(0, 0, .043, .356, .356, .09, 8, m.bronze);
    }
    for (let j = -2; j <= 2; j += 2)
      block(bay, m.pale, [j * 1.983, 18.607, .109], [j ? .658 : 3.644, 3.747, .282]);
    b.box(m.limestone, [sign * 14.428, .851, -27.404], [1.043, 1.702, 2.718]);
    s.solid(`Navona / step end ${sign}`, [sign * 14.428, .851, -27.404], [1.043, 1.702, 2.718]);
  }
  for (const x of [-10.674, 0, 10.674]) {
    const span = x ? 3.835 : 2.858;
    c.carve(Array.from({ length: 23 }, (_, i) => {
      const t = i / 11 - 1, u = x + span * t;
      return [u, 12.103 + .957 * t * t, front(u) + .184, i % 2 ? .174 : .119];
    }), 6, m.limestone);
  }
  saint(w, [16.708, 20.727, -28.667], 2.197, -.204, 1);
}

function leadwork() {
  const lead = plaque('Sant’Agnese / lastre di piombo', 384, 512, c => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) {
      const x = 48 * i, y = 32 * j, k = Math.round(113 + 9 * sin(8.4 * i + 3.77 * j));
      c.fillStyle = `rgb(${k - 2},${k + 2},${k + 6})`;
      c.fillRect(x, y, 48, 32);
      c.fillStyle = '#49474b';
      c.fillRect(x, y, 48, 1);
      c.fillRect(x, y, 2, 32);
      c.fillStyle = '#a0988a';
      c.fillRect(x + 2, y, 2, 32);
      c.fillRect(x + 3, y + 28, 3, 3);
    }
  });
  lead.map!.wrapS = THREE.RepeatWrapping;
  lead.map!.repeat.x = 4;
  lead.roughness = .51;
  lead.metalness = .216;
  lead.userData.finish = 'roof';
  lead.userData.noShadow = false;
  return lead;
}

function finial(c: Chisel) {
  const { m } = c.w;
  c.oval(0, .244, 0, .474, .474, .474, 10, m.gold);
  block(c, m.iron, [0, 1.451, 0], [.096, 1.751, .095]);
  block(c, m.iron, [0, 1.754, 0], [1.339, .092, .095]);
  for (const x of [-.699, .699]) c.oval(x, 1.754, 0, .085, .139, .082, 5, m.gold);
}

function campanile(w: Yard, sign: number, lead: THREE.Material) {
  const { b, m } = w;
  const center: Vec3 = [sign * towerX, 0, towerZ], c = new Chisel(w, center);
  for (let i = 0; i < 4; i++) {
    const face = c.local(0, 0, 0, PI * i / 2);
    block(face, m.limestone, [2.595, 24.791, 2.595], [1.899, 8.312, 1.899]);
    block(face, m.pale, [2.595, 29.151, 2.595], [2.347, 1.212, 2.347]);
    block(face, m.limestone, [2.307, 34.001, 2.307], [1.571, 7.621, 1.571]);
    block(face, m.pale, [2.307, 37.927, 2.307], [1.983, .813, 1.983]);
    // Through-arched first storey, open rectangular bell chamber above.
    const opening: Vec2[] = Array.from({ length: 11 }, (_, j) => [1.661 * cos(j * PI / 10), 1.856 * sin(j * PI / 10)]);
    mould(face.local(0, 24.831, 1.622), m.limestone, [...opening, [-1.661, 4.002], [1.661, 4.002]], 1.917);
    arch(face.local(0, 24.838, 3.481), 1.66, 1.86, .208, .253);
    block(face, m.pale, [0, 21.728, 3.345], [3.373, .211, .431]);
    for (let j = -2; j <= 2; j++)
      b.turned(m.pale, face.at(j * .561, 20.631, 3.344), up,
        [[.176, 0], [.068, .324], [.144, .616], [.069, .916], [.166, 1.051]], 5);
    for (const s of sides) {
      block(face, m.pale, [s * 2.25, 24.801, 3.61], [.902, 7.707, .553]);
      block(face, m.white, [s * 2.25, 28.014, 3.66], [1.078, .526, .693]);
      block(face, m.pale, [s * 2.234, 24.731, 3.704], [1.227, .186, .586]);
      stem(b, m.pale, face.at(s * 1.994, 30.476, 3.112), face.at(s * 1.994, 37.197, 3.112), .427, .362, 9);
      block(face, m.pale, [s * 2.89, 34.062, 3.078], [.528, 6.607, .543]);
      block(face, m.white, [s * 2.284, 36.973, 3.145], [1.657, .432, .918]);
    }
    if (i === 0) {
      cartouche(face.local(0, 27.663, 3.841, 0, .745));
      for (const s of sides)
        face.carve([[s * .419, 27.618, 3.769, .164], [s * 1.106, 27.323, 3.751, .297],
          [s * 1.652, 26.569, 3.816, .076]], 6);
    }
  }
  b.turned(m.limestone, center, up, [[0, 28.747], [4.094, 28.747], [4.222, 29.092], [4.569, 29.36],
    [4.569, 29.745], [3.858, 29.779], [3.861, 30.378], [4.031, 30.536], [4.031, 30.783], [0, 30.783]], 24);
  b.turned(m.pale, center, up, [[0, 37.09], [3.801, 37.09], [4.083, 37.587], [4.281, 37.73],
    [4.281, 38.103], [3.184, 38.203], [2.925, 38.745], [3.071, 39.13], [2.946, 39.34]], 24);
  b.turned(lead, center, up, [[3.051, 39.282], [2.461, 39.801], [1.649, 40.364],
    [1.087, 41.229], [.741, 42.327], [.529, 43.169]], 16);
  b.turned(m.pale, center, up, [[.666, 43.027], [.661, 43.228], [.291, 43.537], [.162, 43.825]], 12);
  finial(c.local(0, 43.69, 0));
  const bell = c.local(0, 33.016, .691, 0, sign > 0 ? 1 : .847);
  block(c, m.iron, [0, 36.376, .691], [4.692, .349, .486]);
  block(c, m.iron, [0, 35.271, .691], [.254, 2.468, .279]);
  bell.add(new THREE.LatheGeometry([[1.019, .069], [1.33, 0], [1.329, .179], [.897, .683],
    [.661, 1.753], [.593, 2.021], [.119, 2.422]].map(([r, y]) => new THREE.Vector2(r, y)), 14), m.iron);
  bell.oval(0, .031, 0, .212, .359, .212, 8, m.bronze);
}

function cupola(w: Yard, lead: THREE.Material) {
  const { b, m } = w;
  const center: Vec3 = [0, 0, domeZ], c = new Chisel(w, center);
  b.turned(m.limestone, center, up, [[11.079, 20.117], [11.318, 21.644], [10.538, 21.726],
    [10.538, 31.466], [10.959, 31.671], [10.993, 32.021], [10.937, 32.149],
    [10.937, 32.957], [11.324, 33.227], [11.578, 33.689], [11.588, 34.048], [10.622, 34.094]], 48);
  const profile: Vec2[] = [[10.746, 34.01], [10.714, 35.246], [10.516, 36.652], [10.171, 37.962],
    [9.747, 39.305], [9.173, 40.492], [8.436, 41.724], [7.457, 43.008], [6.206, 44.223],
    [4.918, 45.357], [3.418, 46.336], [2.343, 46.881]];
  b.turned(lead, center, up, profile, 64);
  const rib = w.s.finish('bronze', '#9d9b92');
  for (let i = 0; i < 8; i++) {
    const bay = c.local(0, 0, 0, i * PI / 4), buttress = c.local(0, 0, 0, (i + .5) * PI / 4);
    surround(bay.local(0, 22.617, 10.564), 3.091, 7.26, m.shade, .302);
    for (const x of [-.711, 0, .711]) block(bay, m.iron, [x, 26.253, 10.626], [.063, 7.093, .047]);
    for (const y of [24.079, 25.537, 26.99, 28.478]) block(bay, m.iron, [0, y, 10.627], [3.072, .07, .049]);
    if (i % 2) gable(bay.local(0, 30.376, 10.262), 4.544, 1.107, 1.081);
    else arch(bay.local(0, 30.167, 10.248), 2.164, 1.134, .289, 1.043);
    for (const s of sides) {
      block(buttress, m.pale, [s * .756, 26.152, 10.646], [1.249, 10.017, 1.404]);
      block(buttress, m.white, [s * .756, 31.043, 10.756], [1.561, .766, 1.49]);
      stem(b, m.pale, bay.at(s * .814, 47.154, 2.461), bay.at(s * .814, 51.173, 2.461), .17, .148, 7);
    }
    block(buttress, m.limestone, [0, 32.066, 10.951], [3.704, 1.511, 1.462]);
    block(buttress, m.pale, [0, 33.615, 11.023], [4.132, .771, 1.77]);
    buttress.carve(profile.map(([r, y]) => [0, y, r, .23, .246]), 7, rib);
    block(bay, m.shade, [0, 49.249, 2.372], [.943, 2.986, .069]);
    arch(bay.local(0, 50.733, 2.239), .456, .413, .117, .275);
    bay.oval(0, 51.538, 2.678, .169, .551, .178, 6, m.pale);
  }
  b.turned(m.pale, center, up, [[2.734, 46.615], [2.784, 46.964], [2.559, 47.281], [2.35, 47.316],
    [2.35, 51.164], [2.842, 51.269], [2.866, 51.524], [2.511, 51.741]], 24);
  b.turned(lead, center, up, [[2.563, 51.607], [2.068, 52.176], [1.032, 52.676], [.466, 53.268], [.176, 53.574]], 16);
  finial(c.local(0, 53.698, 0, 0, 1.39));
}

export async function agnese(w: Yard, pause?: () => Promise<void>) {
  const lead = leadwork();
  facade(w);
  await pause?.();
  for (const sign of sides) campanile(w, sign, lead);
  cupola(w, lead);
}
