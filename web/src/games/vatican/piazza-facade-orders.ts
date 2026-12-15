import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { dial, shaft, type Front } from './piazza-facade-art';
import { plaque, relief, sides, stem, up } from './piazza-stone';

// The inner four carry the pediment; the next pair stands almost against its returns.
const axes = [3.093, 7.064, 9.356, 14.615];
const roof = [0, ...axes, 21.018, 29.245];
export const innerBay = (axes[0] + axes[1]) / 2, outerBay = (axes[2] + axes[3]) / 2;

export function arch({ b, m }: Front, [x, y, z]: Vec3, radius: number, rise: number,
  band: number, depth: number, fill?: THREE.Material) {
  // Circular segments for the hoods, full semicircles for the reveals below.
  const r = (radius * radius + rise * rise) / (2 * rise);
  const angle = Math.asin(radius / r);
  const curve = (d: number): Vec2[] => Array.from({ length: 17 }, (_, i) => {
    const a = (i / 8 - 1) * angle;
    return [(r + d) * Math.sin(a), (r + d) * Math.cos(a) + rise - r];
  });
  if (fill) relief(b, fill, [x, y, z], curve(0), .032);
  relief(b, m.limestone, [x, y, z], [...curve(0), ...curve(band).reverse()], depth);
  relief(b, m.pale, [x, y, z + depth - .012], [...curve(.68 * band), ...curve(band).reverse()], .064);
}

export function frame({ b, m }: Front, [x, y, z]: Vec3, w: number, h: number, indent: THREE.Material) {
  b.box(indent, [x, y, z], [w, h, .074]);
  for (const side of sides) {
    b.box(m.limestone, [x + side * (w / 2 + .082), y, z + .131], [.164, h + .26, .344]);
    b.box(m.pale, [x + side * (w / 2 + .168), y, z + .224], [.074, h + .31, .209]);
    b.box(m.pale, [x, y + side * (h / 2 + .082), z + .147], [w + .316, .164, .356]);
    b.box(m.white, [x, y + side * (h / 2 + .172), z + .214], [w + .533, .066, .358]);
  }
}

export function gable({ b, m }: Front, [x, y, z]: Vec3, width: number, rise: number) {
  const h = width > 6 ? .385 : .117, depth = h * 1.71;
  relief(b, m.sand, [x, y, z], [[-width / 2, 0], [width / 2, 0], [0, rise]], depth);
  b.box(m.white, [x, y, z + depth * .75], [width + h, h * .68, depth * 1.5]);
  for (const side of sides) {
    const tilt = -side * Math.atan2(rise, width * .5);
    const length = Math.hypot(rise, width / 2) + h * .49;
    for (const [dy, thickness, d, mat] of [
      [-.56, .42, 1.21, m.limestone], [-.19, .38, 1.34, m.pale],
      [.21, .48, 1.61, m.limestone], [.56, .25, 1.77, m.white],
    ] as const) b.add(mat, new THREE.BoxGeometry(length, h * thickness, depth * d).rotateZ(tilt),
      [x + side * width / 4, y + rise / 2 + dy * h, z + depth * d / 2]);
  }
}

function capital({ b, m, sculpture }: Front, x: number, z: number, flat: boolean) {
  const p: Vec3 = [x, 0, z];
  if (flat) b.box(m.limestone, [x, 14.02, z + .26], [1.394, 1.28, .95]);
  else b.turned(m.limestone, p, up, [[.638, 13.321], [.691, 13.38], [.69, 13.463],
    [.613, 13.473], [.65, 14.066], [.817, 14.513], [.861, 14.627]], 18);
  for (let j = -5; j <= 5; j++) {
    if (Math.abs(j) < 3) continue;
    const a = Math.PI * j / 8, upper = j % 2 !== 0;
    const leaf = new THREE.PlaneGeometry(1, 1, 4, 5);
    const uv = leaf.getAttribute('uv'), pos = leaf.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const u = uv.getX(k) * 2 - 1, t = uv.getY(k);
      const spread = .032 + .23 * Math.sin(Math.PI * t * .88);
      const height = .822 * t + .12 * Math.sin(Math.PI * t) - .204 * t ** 9;
      const flute = .051 * Math.cos(2 * Math.PI * u) - .073 * Math.abs(u);
      pos.setXYZ(k, u * spread, height, (upper ? .644 : .557) + .397 * t * t + flute);
    }
    leaf.computeVertexNormals();
    b.add(m.white, leaf.rotateY(a), [x, upper ? 13.837 : 13.408, z]);
  }
  for (const side of sides) {
    stem(b, m.white, [x + side * .32, 13.992, z + .579], [x + side * .632, 14.607, z + .609], .078);
    b.box(m.white, [x + side * .756, 14.728, z], [.448, .105, 1.912]);
  }
  b.box(m.pale, [x, 14.836, z], [1.961, .153, 1.763]);
  sculpture('capital', [x, 14.106, z + .752], [2.181, 1.658], .364);
}

function order(w: Front, x: number, z: number) {
  const { b, m, s } = w, p: Vec3 = [x, 0, z];
  s.solid(`Corinthian pier ${x}`, [x, 3, z], [2.07, 6, 2.07]);
  b.box(m.limestone, [x, .228, z], [2.048, .456, 2.048]);
  b.box(m.pale, [x, .498, z], [1.906, .121, 1.906]);
  b.turned(m.white, p, up, [[.913, .553], [.95, .638], [.893, .713], [.788, .745],
    [.739, .829], [.833, .907], [.847, .972], [.773, 1.05], [.734, 1.137]], 22);
  shaft(w, x, z);
  capital(w, x, z, false);
}

function pilaster(w: Front, x: number) {
  const { b, m, s } = w;
  const front = Math.abs(x) < 22 ? 1.31 : 1.09;
  b.box(m.pale, [x, 7.047, front * .414], [1.428, 14.094, front * .823]);
  for (const [y, h, width, d] of [[.244, .488, 1.78, front], [.564, .145, 1.792, front + .074],
    [.737, .203, 1.659, front], [.936, .146, 1.64, front + .034], [13.408, .123, 1.647, front]])
    b.box(m.white, [x, y, d / 2], [width, h, d]);
  s.solid(`Bell pier ${x}`, [x, 2, front / 2], [1.775, 4, front]);
  capital(w, x, front - .678, true);
}

// The inscription steps forward with the columns; the clock-tower wings are blank.
const courses: [number, number, number, string][] = [
  [-30.1, -22.105, 1.33, ''], [-22.105, -20.217, 1.84, 'IN'], [-20.217, -15.601, 1.617, 'HONOREM'],
  [-15.601, -8.024, 2.051, 'PRINCIPIS·APOST'], [-8.024, 8.024, 2.371, 'PAVLVS·V·BVRGHESIVS·ROMANVS'],
  [8.024, 15.601, 2.051, 'PONT·MAX·AN·MD'], [15.601, 20.217, 1.617, 'CXII·PONT'],
  [20.217, 22.105, 1.84, 'VII'], [22.105, 30.1, 1.33, ''],
];

function entablature({ b, m, sculpture }: Front) {
  const text = plaque('Paul V / 1612', 2560, 64, c => {
    c.font = '51px "Times New Roman", serif';
    c.letterSpacing = '2px';
    c.textAlign = 'center';
    for (const [left, right, , label] of courses) {
      if (!label) continue;
      const x = 1280 + (left + right) * 27, width = Math.min((right - left - .446) * 54, label.length * 36);
      c.save();
      c.translate(x, 49);
      c.scale(width / c.measureText(label).width, 1);
      c.fillStyle = '#fff6de';
      c.fillText(label, 1, 1.6);
      c.fillStyle = '#373231';
      c.fillText(label, 0, 0);
      c.restore();
    }
  });
  for (const [left, right, front, label] of courses) {
    const x = (left + right) / 2, width = right - left;
    for (const [lo, hi, offset, mat] of [
      [14.902, 15.17, -.123, m.limestone], [15.17, 15.365, -.071, m.pale],
      [15.365, 15.629, .029, m.limestone], [15.629, 15.779, .147, m.pale],
      [15.779, 15.872, .201, m.white], [15.872, 16.96, 0, m.limestone],
      [16.96, 17.085, .123, m.pale], [17.085, 17.347, .166, m.limestone],
      [17.347, 17.488, .391, m.pale], [17.488, 17.73, .608, m.limestone],
      [17.73, 17.94, .745, m.white],
    ] as const) {
      const depth = front + offset;
      b.box(mat, [x, (lo + hi) / 2, depth / 2], [width, hi - lo, depth]);
    }
    const eggs = Math.round(width / 1.76);
    for (let i = 0; i < eggs; i++)
      sculpture('eggs', [left + (i + .5) * width / eggs, 17.213, front + .184], [width / eggs, .232]);
    if (!label) continue;
    const letters = new THREE.PlaneGeometry(width, 1.036);
    const uv = letters.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, .5 + (left + width * uv.getX(i)) * 54 / 2560);
    b.add(text, letters, [x, 16.415, front + .022]);
  }
}

function bellRoom(w: Front, x: number) {
  const { b, m, s } = w;
  frame(w, [x, 20.382, .586], 2.105, 2.807, x < 0 ? m.recess : m.dusk);
  for (const side of sides) {
    b.box(m.white, [x + side * 1.349, 20.37, .879], [.215, 3.17, .405]);
    b.box(m.pale, [x + side * 1.349, 21.575, 1.026], [.37, .628, .44]);
    b.box(m.white, [x + side * 1.349, 21.281, 1.083], [.414, .134, .526]);
  }
  b.box(m.pale, [x, 22.031, 1.022], [3.28, .18, .679]);
  b.box(m.iron, [x, 19.318, .988], [2.18, .053, .067]);
  for (let i = -5; i <= 5; i++) b.box(m.iron, [x + i * .186, 19.153, .981], [.034, .345, .045]);
  if (x < 0) {
    const bell = s.finish('bronze', '#829080');
    for (const [dx, y, r] of [[0, 19.774, .589], [-.784, 20.86, .183], [.786, 20.861, .189]]) {
      const p: Vec3 = [x + dx, y, 1.052];
      b.turned(bell, p, up, [[.82 * r, .08], [r, 0], [r, .078], [.81 * r, .301 * r],
        [.58 * r, r], [.499 * r, 1.271 * r], [0, 1.469 * r]], 16);
      b.box(m.iron, [x + dx, 21.277, .836], [.115, 1.087, .189]);
      b.add(bell, new THREE.IcosahedronGeometry(r * .136, 1), [x + dx, y - .048, 1.052]);
    }
  } else {
    for (const u of [-.831, -.367, .367, .831]) b.box(m.pale, [x + u, 19.923, .827], [.075, 1.772, .173]);
    for (const sign of sides) stem(b, m.pale, [x + sign * .451, 18.996, .931],
      [x - sign * .451, 19.956, .931], .047);
    b.box(m.pale, [x, 19.971, .898], [2.064, .103, .104]);
  }
}

function clock({ b, m, sculpture }: Front, side: number) {
  const x = side * 25.496, y = 25.427;
  b.box(m.limestone, [x, 23.631, 1.218], [7.071, 1.041, 1.427]);
  b.box(m.white, [x, 24.087, 1.305], [7.259, .239, 1.615]);
  b.box(m.pale, [x, 23.419, 1.239], [7.407, .165, 1.678]);
  b.cylinder(m.pale, [x, y, 1.29], 1.339, 1.463, [0, 0, 1], 32);
  b.turned(m.white, [x, y + 1.178, 1.622], up, [[.723, 0], [.531, .518], [.254, 1.096],
    [.314, 1.374], [.192, 1.737], [0, 1.87]], 10);
  sculpture(side < 0 ? 'south' : 'north', [x, y + .705, 2.115], [6.722, 4.923], .219);
  b.turned(m.pale, [x, y, 2.359], [0, 0, 1],
    [[1.162, 0], [1.137, .056], [1.076, .07], [1.052, .148], [1.029, .156]], 40);
  b.add(dial(side > 0), new THREE.CircleGeometry(1.036, 48), [x, y, 2.482]);
}

function attic(w: Front) {
  const { b, m, sculpture } = w;
  b.box(m.pale, [0, 20.355, .26], [60.2, 4.842, .52]);
  for (const [y, h, d] of [[18.075, .253, 1.227], [18.278, .167, .901],
    [22.731, .221, 1.129], [22.925, .178, 1.464], [23.127, .225, 1.852], [23.338, .202, 1.596]])
    b.box(m.white, [0, y, d * .5], [60.2, h, d]);
  for (const side of sides) {
    const x = side * outerBay;
    for (const u of [innerBay, 17.973]) {
      frame(w, [side * u, 20.549, .552], 1.467, 1.49, m.dusk);
      b.box(m.recess, [side * u - .19, 21.008, .61], [.249, .324, .05]);
    }
    frame(w, [x, 20.529, .561], 2.315, 1.543, m.dusk);
    gable(w, [x, 21.537, .753], 4.54, .878);
    sculpture('shell', [x, 22.037, 1.156], [1.496, 1.309], .181);
    for (const sign of sides) {
      const u = x + sign * 1.654;
      b.box(m.white, [u, 20.463, .783], [.212, 2.171, .442]);
      b.box(m.limestone, [u, 21.138, 1.036], [.368, .587, .368]);
    }
    bellRoom(w, side * 25.599);
    clock(w, side);
    for (const [i, axis] of roof.entries()) {
      const u = side * axis, z = i < 3 ? 1.405 : 1.202;
      if (i > 0) {
        b.box(m.white, [u, 20.492, .706], [1.063, 4.491, .842]);
        b.box(m.limestone, [u, 22.139, 1.101], [.698, .741, .411]);
        b.box(m.white, [u, 22.555, 1.224], [.957, .176, .58]);
        sculpture('corbel', [u, 21.871, 1.353], [1.038, 1.451], .172);
      }
      if (i > 0 || side > 0) {
        b.box(m.pale, [u, 23.792, z], [1.105, .968, 1.273]);
        b.box(m.white, [u, 24.218, z], [1.39, .183, 1.394]);
        w.statue(6 + i * side, [u, 24.284, z]);
      }
      if (i >= roof.length - 2) continue;
      const span = roof[i + 1] - axis, n = Math.floor((span - .99) / .262);
      const cx = side * (axis + span / 2);
      b.box(m.pale, [cx, 23.494, 1.329], [span, .122, .594]);
      b.box(m.white, [cx, 24.153, 1.339], [span, .146, .573]);
      for (let j = 0; j < n; j++) b.turned(m.white, [u + side * (.54 + (j + .5) * (span - 1.08) / n),
        23.543, 1.342], up, [[.077, 0], [.094, .154], [.051, .398], [.074, .551]], 5);
    }
  }
  gable(w, [0, 17.945, 1.928], 16.646, 3.742);
  sculpture('arms', [0, 19.665, 2.746], [2.836, 2.96], .308);
}

export function orders(w: Front) {
  for (const side of sides) {
    for (const [i, u] of axes.entries()) order(w, side * u, i < 2 ? 1.314 : 1.073);
    for (const u of [20.376, 21.943, 29.18]) pilaster(w, side * u);
  }
  entablature(w);
  attic(w);
}
