import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { plaque, relief, saint, sides, stem, up, type Yard } from './piazza-stone';

const piers = [4.49, 11.36, 15.48, 22.35];

// The orders project from a half-metre facing. Only the middle six metres
// are open, right down to the meeting of the two paving materials.
function wall({ b, m, s }: Yard) {
  for (const side of sides) {
    const x = side * 16.55;
    b.box(m.sand, [x, 4, .132], [27.1, 8, .264], 0, 0, [12, 4]);
    s.solid(`Maderno veneer ${side}`, [x, 4, .26], [27.1, 8, .52]);
    for (const [y, h, d, mat] of [
      [.24, .48, .57, m.grey], [.53, .1, .59, m.pale], [1.35, 1.55, .364, m.limestone],
      [2.15, .1, .442, m.pale], [6.129, .17, .426, m.pale],
    ] as const) b.box(mat, [x, y, d / 2], [27.1, h, d]);
    for (const u of [24.16, 29.18]) {
      const xx = side * u;
      b.box(m.limestone, [xx, 8.3, .457], [1.31, 16.6, .79], 0, 0, [1, 7]);
      for (const y of [1.74, 2, 15.35, 16.12, 16.48])
        b.box(m.white, [xx, y, .591], [1.58, .202, .872]);
      b.box(m.sand, [xx, .83, .556], [1.675, 1.66, 1.098]);
      s.solid(`Bell pier ${side}/${u}`, [xx, 2, .56], [1.675, 4, 1.1]);
    }
  }
  b.box(m.sand, [0, 13.75, .143], [60.2, 11.5, .286], 0, 0, [30, 5]);
  b.box(m.limestone, [0, 21.85, .279], [60.2, 4.92, .558], 0, 0, [30, 2.5]);
  for (const [y, h, d, mat] of [
    [9.29, .165, .644, m.dusk], [9.57, .4, .742, m.limestone], [9.839, .14, .963, m.white],
    [16.714, .26, 1.95, m.limestone], [16.963, .24, 2.027, m.pale],
    [17.193, .22, 2.18, m.white], [17.876, 1.15, 2.03, m.pale],
    [18.533, .173, 2.176, m.white], [18.817, .396, 2.027, m.sand],
    [19.123, .218, 2.343, m.white], [19.36, .264, 2.576, m.limestone],
    [19.59, .222, 2.663, m.pale], [20.009, .216, 1.067, m.white],
    [23.114, .19, 1.24, m.limestone], [23.33, .255, 1.626, m.white],
    [23.56, .21, 1.84, m.pale], [24.22, .221, 1.663, m.pale],
  ] as const) b.box(mat, [0, y, d / 2], [59.42 + d, h, d], 0, 0, [24, 1]);
  for (let i = -57; i <= 57; i++) b.box(m.limestone, [i * .526, 18.837, 2.131], [.26, .372, .282]);
  const text = plaque('Dedication of Paul V', 2048, 48, c => {
    c.font = 'bold 38px Georgia, serif';
    c.textAlign = 'center';
    const line = 'IN · HONOREM · PRINCIPIS · APOST · PAVLVS · V · BVRGHESIVS · ROMANVS · PONT · MAX · AN · MDCXII · PONT · VII';
    c.fillStyle = '#fff1c0';
    c.fillText(line, 1025, 38, 2036);
    c.fillStyle = '#62452a';
    c.fillText(line, 1024, 36, 2036);
  });
  b.plane(text, [0, 17.883, 2.046], [51.94, 1.053]);
}

function corinthian({ b, m, s }: Yard, x: number) {
  const z = Math.abs(x) < 12 ? 1.174 : 1.058;
  const p: Vec3 = [x, 0, z];
  s.solid(`Corinthian pier ${x}`, [x, 3, z], [2.07, 6, 2.07]);
  b.box(m.grey, [x, .138, z], [2.1, .276, 2.1]);
  b.box(m.limestone, [x, 1.04, z], [1.841, 1.59, 1.841]);
  b.box(m.pale, [x, 1.864, z], [2.045, .253, 2.045]);
  b.turned(m.white, p, up, [[.95, 1.954], [.96, 2.084], [.823, 2.137], [.778, 2.235],
    [.902, 2.3], [.81, 2.381], [.807, 2.462], [.763, 2.48]], 18);
  b.turned(m.pale, p, up, [[.77, 2.44], [.789, 5.7], [.656, 14.988]], 22);
  for (let i = 1; i < 7; i++) {
    const y = 2.5 + 1.746 * i;
    const r = .8 - Math.max(y - 5.7, 0) * .014;
    b.turned(m.limestone, p, up, [[r, y], [r, y + .027]], 22);
  }
  b.turned(m.limestone, p, up, [[.704, 14.893], [.756, 14.975], [.631, 15.065],
    [.697, 15.62], [.924, 16.12], [.954, 16.34]], 16);
  for (let j = 0; j < 16; j++) {
    if (j > 6 && j < 10) continue;
    const a = Math.PI * j / 8, upper = j % 2 === 1;
    const leaf = new THREE.PlaneGeometry(1, 1, 4, 5);
    const uv = leaf.getAttribute('uv'), pos = leaf.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const u = uv.getX(k) * 2 - 1, t = uv.getY(k);
      const spread = .073 + .217 * Math.sin(Math.PI * t);
      const height = .776 * t + .156 * Math.sin(Math.PI * t) - .119 * t ** 9;
      const flute = .054 * Math.cos(2 * Math.PI * u) - .086 * Math.abs(u);
      pos.setXYZ(k, u * spread, height, (upper ? .686 : .585) + .449 * t * t + flute);
    }
    leaf.computeVertexNormals();
    b.add(m.white, leaf.rotateY(a), [x, upper ? 15.384 : 15.04, z]);
  }
  for (const side of sides) {
    b.add(m.pale, new THREE.TorusGeometry(.167, .079, 5, 10), [x + side * .727, 16.079, z + .785]);
    b.box(m.white, [x + side * .812, 16.326, z], [.417, .23, 1.965]);
  }
  b.box(m.pale, [x, 16.478, z], [2.08, .253, 2.051]);
}

function arch({ b, m }: Yard, x: number, y: number, r: number, rise: number, band: number, z: number) {
  const curve = (a: number, extra = 0): Vec2 => [Math.cos(a) * (r + extra), Math.sin(a) * (rise + extra)];
  const arc = Array.from({ length: 27 }, (_, i) => curve(Math.PI * i / 26));
  relief(b, m.shade, [x, y, z], arc, .045);
  for (let i = 0; i < 13; i++) {
    const key = i === 6, w = key ? band * 1.49 : band;
    const l = Math.PI * i / 13 + .004, a = l + Math.PI / 26, u = l + Math.PI / 13 - .008;
    relief(b, key || i % 3 ? m.pale : m.limestone, [x, y, z],
      [curve(l), curve(a), curve(u), curve(u, w), curve(a, w), curve(l, w)], key ? .45 : .32);
    if (i % 2) {
      const [dx, dy] = curve(a);
      stem(b, m.bronze, [x, y, z + .068], [x + dx, y + dy, z + .068], .036);
    }
  }
  b.box(m.bronze, [x, y + .05, z + .087], [2 * r, .096, .075]);
}

function tympanum({ b, m }: Yard, x: number, y: number, z: number, w: number, rise: number) {
  const h = .039 * w;
  relief(b, m.sand, [x, y, z], [[-w / 2, 0], [w / 2, 0], [0, rise]], .34);
  b.box(m.white, [x, y + h * .21, z + .23], [w + h, h * .58, .63]);
  for (const side of sides) {
    const tilt = -side * Math.atan2(rise, w * .5), l = Math.hypot(rise, w / 2);
    for (const [dy, thickness, front, mat] of [
      [-.28, .42, .475, m.limestone], [.12, .34, .57, m.white], [.46, .4, .716, m.pale],
    ] as const) b.add(mat, new THREE.BoxGeometry(l + h * 1.15, thickness * h, front).rotateZ(tilt),
      [x + side * w / 4, y + rise / 2 + dy * h, z + front / 2]);
  }
}

function balcony({ b, m }: Yard, x: number, y: number, w: number, front: number) {
  const count = Math.floor(w / .367);
  for (const side of sides) {
    b.box(m.limestone, [x + side * (w * .5 - .282), y - .171, .535 * front],
      [.447, .8, front * .755]);
    b.box(m.white, [x + side * (w * .5 - .21), y + .594, front], [.347, .955, .415]);
  }
  b.box(m.pale, [x, y, front * .5 + .134], [w + .322, .274, front + .26]);
  b.box(m.white, [x, y + 1.036, front], [w + .17, .17, .431]);
  for (let j = 1; j < count; j++) {
    b.turned(m.pale, [x - w / 2 + w * j / count, y, front], up,
      [[.098, .12], [.073, .32], [.115, .48], [.055, .812], [.092, .966]], 6);
  }
}

function windowGrid({ b, m }: Yard, x: number, y: number, w: number, h: number, z: number) {
  b.box(m.recess, [x, y, z], [w + .155, h + .158, .104]);
  b.plane(m.shade, [x, y, z + .071], [w, h]);
  for (const side of sides) {
    b.box(m.pale, [x + side * (w / 2 + .167), y, z + .117], [.208, h + .394, .362]);
    b.box(m.pale, [x, y + side * (h / 2 + .178), z + .134], [w + .673, .228, .411]);
  }
  for (let i = -1; i <= 1; i++) {
    b.box(m.bronze, [x + i * w * .25, y, z + .1], [.066, h, .085]);
    b.box(m.iron, [x, y + i * h * .25, z + .113], [w, .073, .079]);
  }
}

function brocade({ b, m }: Yard) {
  const tapestry = plaque('Loggia / embroidered damask', 384, 256, c => {
    c.fillStyle = '#90232a';
    c.fillRect(0, 0, 384, 256);
    for (let x = 0; x < 400; x += 32) for (let y = 0; y < 275; y += 32) {
      c.beginPath();
      c.ellipse(x, y, 13, 16, 0, 0, 2 * Math.PI);
      c.lineWidth = 2;
      c.strokeStyle = '#7e1b24';
      c.stroke();
    }
    c.strokeStyle = '#e9b74e';
    for (const i of [5, 14, 26]) {
      c.lineWidth = i === 14 ? 9 : 2;
      c.strokeRect(i, i - 26, 384 - i * 2, 275 - i * 2);
    }
    c.fillStyle = '#f0cd64';
    c.fillRect(184, 34, 16, 164);
    c.fillRect(143, 86, 98, 16);
    c.beginPath();
    c.arc(192, 94, 32, 0, Math.PI * 2);
    c.lineWidth = 5;
    c.stroke();
    for (let j = 0; j < 36; j++) c.fillRect(12 + j * 10, 239, 3, 16);
  });
  for (const side of sides) {
    const drape = new THREE.PlaneGeometry(.842, 4.11, 12, 6);
    const uv = drape.getAttribute('uv'), pos = drape.getAttribute('position');
    for (let j = 0; j < pos.count; j++) {
      const u = uv.getX(j), t = uv.getY(j);
      pos.setXYZ(j, side * (2 - .473 * (t * t + .3)) + (u - .5) * (.41 + .63 * t),
        pos.getY(j), .062 * Math.sin(22 * u));
    }
    drape.computeVertexNormals();
    b.add(m.red, drape, [0, 12.081, .981]);
  }
  const sheet = new THREE.PlaneGeometry(2.612, 1.516, 28, 6);
  const uv = sheet.getAttribute('uv'), pos = sheet.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    pos.setXYZ(i, pos.getX(i), pos.getY(i) - .069 * Math.sin(u * Math.PI) * (1 - v),
      .076 * Math.sin(42 * u + .64 * v) * (1 - v * .57));
  }
  sheet.computeVertexNormals();
  b.add(tapestry, sheet, [0, 10.469, 2.933]);
}

function bronzePanel() {
  return plaque('Atrium / cast bronze rosettes', 256, 192, c => {
    c.translate(128, 96);
    c.lineWidth = 3.2;
    c.strokeStyle = '#855c31';
    c.strokeRect(-114, -81, 228, 162);
    for (let i = 0; i < 4; i++) {
      for (const side of sides) {
        c.beginPath();
        c.ellipse(side * 8, -47, 6, 22, side * .73, 0, Math.PI * 2);
        c.stroke();
      }
      c.rotate(Math.PI / 2);
    }
    c.strokeStyle = '#a1804a';
    for (const r of [27, 33, 65]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
  });
}

function portal(w: Yard, x: number, panel: THREE.Material) {
  const { b, m } = w;
  if (x === 0) {
    b.box(m.limestone, [0, 8.687, .555], [6.442, 1.374, 1.11]);
    arch(w, 0, 8, 3, 1.336, .336, 1.113);
    for (const side of sides) {
      for (const [u, r, z, material] of [[3.028, .056, 1.024, m.bronze], [3.25, .38, .89, m.pale],
        [3.502, .135, .792, m.white]] as const) b.box(material, [side * u, 4, z * .5], [r, 8, z]);
      for (const y of [.38, .57, 7.649, 7.91])
        b.box(m.white, [side * 3.309, y, .589], [.612, .161, 1.168]);
      w.s.solid(`Loggia jamb ${side}`, [side * 3.309, 4, .588], [.618, 8, 1.176]);
      b.turned(m.rose, [side * 2.565, 0, .99], up,
        [[.31, 10.139], [.293, 10.477], [.244, 10.625], [.201, 14.431], [.309, 14.58], [.338, 14.81]], 12);
    }
    windowGrid(w, 0, 12.096, 4.086, 4.06, .777);
    arch(w, 0, 14.116, 2.039, 1.616, .489, .848);
    balcony(w, 0, 10.037, 6.115, 2.572);
    brocade(w);
    return;
  }
  const width = 3.61;
  b.box(m.recess, [x, 3, .467], [width + .289, 6, .307]);
  for (const side of sides) {
    const u = x + side * width / 4;
    b.box(m.iron, [u, 2.929, .622], [width * .495, 5.858, .132]);
    for (let row = 0; row < 4; row++) {
      const y = .818 + row * 1.391;
      b.box(m.bronze, [u, y, .709], [1.541, 1.257, .104]);
      b.box(m.iron, [u, y, .766], [1.38, 1.118, .044]);
      b.plane(panel, [u, y, .795], [1.343, 1.074]);
      b.turned(m.bronze, [u, y, .789], [0, 0, 1], [[.144, 0], [.116, .073], [.076, .089], [0, .113]], 10);
    }
    b.add(m.gold, new THREE.TorusGeometry(.132, .026, 5, 14), [x + side * .205, 1.61, .826]);
    b.box(m.pale, [x + side * 2.05, 3, .585], [.367, 6, .86]);
    b.box(m.white, [x + side * 2.31, 3, .578], [.165, 6, .645]);
  }
  b.box(m.white, [x, 6.094, .733], [4.89, .377, .891]);
  b.box(m.limestone, [x, 6.378, .701], [5.12, .196, 1.177]);
  w.s.solid(`Bronze door ${x}`, [x, 3, .488], [4.718, 6, .976]);
  windowGrid(w, x, 7.882, 3.114, 1.744, .503);
  windowGrid(w, x, 12.365, 3.003, 4.364, .54);
  balcony(w, x, 10.074, 4.527, 1.723);
  tympanum(w, x, 14.94, .571, 4.912, 1.073);
}

function clockDial() {
  return plaque('Orologi / mosaic dial', 384, 384, c => {
    c.translate(192, 192);
    c.fillStyle = '#29414b';
    c.fillRect(-192, -192, 384, 384);
    c.strokeStyle = '#dab66c';
    for (const r of [91, 97, 165, 187]) {
      c.lineWidth = r === 91 ? 5 : 2;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = '#f6e5b0';
    for (let i = 0; i < 60; i++) {
      c.fillRect(-1.6, -183, 3.2, i % 5 ? 7 : 14);
      c.rotate(Math.PI / 30);
    }
    c.font = 'bold 39px serif';
    c.textAlign = 'center';
    for (const numeral of ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']) {
      c.fillText(numeral, 0, -119, 64);
      c.rotate(Math.PI / 6);
    }
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(-71, -46);
    c.lineTo(0, 0);
    c.lineTo(89, -79);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 17, 0, Math.PI * 2);
    c.fill();
  });
}

function attic(w: Yard) {
  const { b, m } = w;
  const dial = clockDial();
  for (const side of sides) {
    for (const u of [13.427, 18.917, 26.586]) windowGrid(w, side * u, 21.62, u > 16 ? 2.76 : 1.64, 1.912, .74);
    for (const u of [...piers.slice(1), 24.16, 29.18]) {
      b.box(m.pale, [side * u, 21.586, .742], [1.241, 3, .718]);
      b.box(m.white, [side * u, 22.923, .858], [1.476, .247, .859]);
    }
    const x = side * 26.657, y = 25.686;
    b.box(m.pale, [x, 24.178, 1.002], [4.89, 1.233, 1.284]);
    b.cylinder(m.limestone, [x, y, 1.292], 1.822, 1.541, [0, 0, 1], 32);
    b.add(dial, new THREE.CircleGeometry(1.44, 36), [x, y, 2.086]);
    b.add(m.gold, new THREE.TorusGeometry(1.456, .074, 6, 36), [x, y, 2.112]);
    b.add(m.white, new THREE.TorusGeometry(1.709, .133, 6, 32), [x, y, 2.086]);
    for (const sign of sides) {
      b.add(m.pale, new THREE.TorusGeometry(.404, .174, 6, 14), [x + sign * 2.035, y - .665, 1.584]);
      b.add(m.white, new THREE.IcosahedronGeometry(.24, 1), [x + sign * 1.77, y, 1.687]);
    }
    b.turned(m.white, [x, y + 1.664, 1.398], up,
      [[.633, 0], [.588, .136], [.283, .338], [.216, .638], [0, 1.102]], 10);
  }
  tympanum(w, 0, 19.595, 1.858, 23.843, 3.43);
  // Carved escutcheon, crossed keys and the three crowns.
  const shield: Vec2[] = [[-1.026, .99], [0, 1.132], [1.026, .99], [.79, -.417], [0, -.872], [-.79, -.417]];
  relief(b, m.white, [0, 20.924, 2.442], shield, .31);
  relief(b, m.rose, [0, 20.96, 2.735], shield.map(([x, y]) => [.801 * x, .78 * y]), .089);
  for (const side of sides) {
    b.add(m.gold, new THREE.TorusGeometry(.246, .083, 6, 16), [side * .434, 21.273, 2.928]);
    stem(b, m.gold, [side * .237, 21.153, 2.932], [-side * .47, 20.513, 2.934], .065);
    b.add(m.pale, new THREE.TorusGeometry(.482, .141, 6, 14), [side * 1.528, 20.852, 2.554]);
    for (let j = 0; j < 3; j++) {
      b.add(m.white, new THREE.OctahedronGeometry(1).scale(1.492, .227, .227).rotateZ(-side * (.199 - .189 * j)),
        [side * (2.673 + .337 * j), 20.968 - j * .32, 2.385]);
    }
  }
  b.turned(m.gold, [0, 21.91, 2.545], up, [[.64, 0], [.597, .12], [.448, .206], [.502, .311],
    [.283, .457], [.377, .537], [.22, .624], [0, .881]], 10);
  for (let i = -6; i <= 6; i++) {
    const x = i * 3.703;
    b.box(m.pale, [x, 24.057, 1.064], [1.261, 1.088, 1.267]);
    b.box(m.white, [x, 24.602, 1.064], [1.466, .16, 1.412]);
    saint(w, [x, 24.637, 1.065], i === 0 ? 3.253 : 2.893, -.12 * Math.sign(i), i === 0 ? 0 : i + 8);
    if (i < 6) for (let j = 0; j < 6; j++)
      b.turned(m.pale, [x + .871 + j * .392, 23.642, 1.138], up,
        [[.093, 0], [.122, .166], [.059, .34], [.082, .535]], 5);
  }
}

export function facade(w: Yard) {
  const { b, m, s } = w;
  const panel = bronzePanel();
  wall(w);
  portal(w, 0, panel);
  for (const side of sides) {
    for (const u of piers) corinthian(w, u * side);
    for (const u of [8.031, 18.859]) portal(w, u * side, panel);
    const end = 26.67 * side;
    windowGrid(w, end, 3.414, 3.511, 6.806, .644);
    s.solid(`Belfry gate ${side}`, [end, 3, .44], [4.097, 6, .88]);
    arch(w, end, 6.81, 1.75, 1.558, .334, .71);
    windowGrid(w, end, 12.11, 3.436, 4.202, .467);
    arch(w, end, 14.188, 1.7, 1.547, .341, .517);
    balcony(w, end, 10.05, 4.439, 1.29);
    for (const y of [4.332, 11.388]) {
      b.box(m.recess, [13.436 * side, y + 1.41, .397], [1.356, 2.811, .226]);
      arch(w, 13.436 * side, y + 2.817, .678, .616, .218, .532);
      b.box(m.pale, [13.436 * side, y, .613], [1.969, .26, .807]);
    }
    const x = side * 13.82, z = 8.87;
    for (const [width, y, h, stone] of [
      [2.866, .116, .232, m.grey], [2.531, .337, .213, m.sand], [2.182, .54, .223, m.limestone],
      [1.98, 1.298, 1.314, m.pale], [2.179, 2.042, .19, m.white], [1.756, 2.258, .261, m.limestone],
    ] as const) b.box(stone, [x, y, z], [width, h, width]);
    s.solid(`Apostle plinth ${side}`, [x, 1.16, z], [2.866, 2.32, 2.866]);
    const name = side < 0 ? 'S · PETRVS' : 'S · PAVLVS';
    const inscription = plaque(name, 512, 144, c => {
      c.font = 'bold 73px Georgia, serif';
      c.textAlign = 'center';
      c.fillStyle = '#ffedcc';
      c.fillText(name, 258, 102);
      c.fillStyle = '#76543a';
      c.fillText(name, 256, 100);
    });
    b.plane(inscription, [x, 1.309, z + 1], [1.691, .461]);
    saint(w, [x, 2.344, z], 3.188, -.234 * side, side < 0 ? 9 : 5);
  }
  attic(w);
}
