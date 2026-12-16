import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { point, sides, stem, up } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { ramparts } from './castel-bastions';
import { ponte } from './castel-bridge';
import { figure } from './castel-figures';
import { mausoleumVisit } from './castel-mausoleum';
import { ascent, belvedere, cortile, roof, terraceX } from './castel-palace';
import { rooms, type Rooms } from './castel-passages';
import { arms, circuit, corbels, drum, masons, south, turn, type Masons } from './castel-stone';

const centre: Vec2 = [0, 0];

// Platner & Ashby, Mausoleum Hadriani and Pons Aelius: 64 m drum,
// 18.39 m main spans, 10.95 m bridge. Modern elevations follow the
// Museo Nazionale di Castel Sant'Angelo and Turismo Roma river views.
function mausoleum(w: Masons) {
  const { b, m, s } = w, p = circuit(32);
  const n = s.high ? 112 : 80;
  b.add(m.core, sheet(n, s.high ? 6 : 4, (u, v) => {
    const a = turn * u;
    const scar = (.176 * Math.cos(19 * a + v * 8) + .091 * Math.sin(49 * a - v * 14)) * (1 - v);
    return p(32 * a, 10.365 + 8.331 * v, scar + .131 * Math.sin(v * 4));
  }, [6, 1]));
  for (let i = -20; i < 22; i++) {
    if (i % 11 > 4 || i % 13 === 1 || i % 14 === 0) continue;
    const d = Math.cos(5 * i), a = -.47 + i * .035;
    b.box(i % 3 ? m.worn : m.sand, p(a * 32, 15.811 + .103 * d, .162),
      [1.075, .446 + .166 * d, .535], 0, south + a);
  }
  drum(w, m.brick, centre, 18.546, 25.59, 32, 32, n);
  for (const [y, h, r] of [[18.541, .274, 32.21], [19.942, .184, 32.182],
    [25.576, .175, 32.895], [26.976, .157, 32.977]]) {
    drum(w, m.limestone, centre, y - h / 2, y + h / 2, r, r, n);
    for (const sign of sides)
      b.add(m.limestone, new THREE.RingGeometry(29.27, r, n).rotateX(sign * south), [0, y + sign * h / 2, 0]);
  }
  corbels(w, p, 32 * turn, 228, 25.51, 1.732, .828);
  drum(w, m.brick, centre, 25.602, 26.972, 32.819, 32.819, n);
  for (const a of [-2.267, -1.582, -.923, -.431, .431, .987, 1.684, 2.307, Math.PI]) {
    const r = a === Math.PI ? 1.082 : .427;
    b.add(m.void, new THREE.CircleGeometry(r, 16).rotateY(a + south), p(32 * a, 21.682, .078));
    b.add(m.pale, new THREE.RingGeometry(r * .945, r * 1.266, 16).rotateY(a + south), p(32 * a, 21.682, .131));
  }
  for (let j = 0; j < 38; j++) {
    const a = (j + .5) * turn / 38;
    b.box(m.sand, p(32 * a, 26.283, .886), [.433, .508, .209], 0, south + a);
    b.plane(m.dark, p(32 * a, 26.28, 1.004), [.245, .313], south + a);
  }
  const face = point([-32, 0, 0], south);
  b.box(m.limestone, face(0, 21.613, .107), [2.274, 3.34, .469], 0, south);
  b.box(m.pale, face(0, 19.276, .114), [3.357, .95, .262], 0, south);
  b.box(m.chalk, face(0, 23.334, .221), [2.612, .213, .693], 0, south);
  arms(w, face(0, 21.712, .347), south, 2.065);
  for (const sign of sides) {
    b.box(m.pale, face(1.377 * sign, 21.111, .117), [.512, 2.222, .394], 0, south);
    b.add(m.chalk, new THREE.IcosahedronGeometry(.29), face(1.384 * sign, 21.881, .385));
    stem(b, m.chalk, face(1.43 * sign, 20.094, .356), face(1.276 * sign, 21.73, .402), .174, .254);
  }
}

// The outer walk is a succession of real reveals: small infilled bays to
// the west, broad segmental openings to the east, Paul III's loggia at rear.
function gallery(w: Masons) {
  const { b, m } = w;
  const count = 52, step = turn / count, radius = 32.093;
  const bay = 2 * radius * Math.tan(step / 2);
  const p = circuit(radius);
  drum(w, m.dark, centre, 26.856, 30.527, 29.282);
  for (let j = -25; j <= 26; j++) {
    if (Math.abs(j) < 3) continue;
    const a = j * step, yaw = south + a, q = point(p(radius * a, 0), yaw);
    const loggia = Math.abs(j) >= 24;
    const broad = loggia || (j > 6 && j < 12) || j === -15 || j === 19;
    const top = loggia ? 31.707 : 30.611;
    const width = broad ? (loggia ? 3.205 : 2.945) : j % 4 === 0 ? .536 : 1.203;
    const spring = loggia ? 29.575 : broad ? 28.643 : 28.207;
    const rise = loggia ? width / 2 : broad ? .62 : j % 4 === 0 ? 0 : .298;
    const n = loggia ? 12 : broad ? 7 : 4;
    const arch = (u: number, border = 0) => [-(width / 2 + border) * Math.cos(Math.PI * u),
      spring + (rise + border) * Math.sin(Math.PI * u)];
    const outer = loggia ? m.plaster : m.brick;
    for (const sign of sides) {
      const span = (bay - width) / 2;
      b.box(outer, q(sign * (bay + width) / 4, (top + 26.81) / 2, -.647),
        [span + .027, top - 26.81, 1.294], 0, yaw, [span / 8, (top - 26.81) / 8]);
      if (loggia) b.box(m.pale, q(sign * (width + .263) / 2, 28.282, .146),
        [.229, 2.778, .317], 0, yaw);
    }
    b.add(outer, sheet(n, 1, (u, v) => {
      const [x, y] = arch(u);
      return q(x, v ? top : y);
    }, [width / 8, (top - spring) / 8]));
    b.add(m.soffit, sheet(n, 1, (u, v) => {
      const [x, y] = arch(u);
      return q(x, y, v * 1.455 - 1.455);
    }));
    b.box(m.sand, q(0, top + .033, -.622), [bay + .136, .146, 1.60], 0, yaw);
    if (loggia) {
      b.add(m.chalk, sheet(n, 1, (u, v) => {
        const [x, y] = arch(u, .229 * v);
        return q(x, y, .157);
      }));
      b.box(m.plaster, q(0, 33.437, -1.252), [bay, 3.327, 2.67], 0, yaw);
      b.box(m.chalk, q(0, 35.085, -1.283), [bay + .128, .238, 3.074], 0, yaw);
      b.plane(m.dark, q(0, 33.52, .14), [.864, 1.746], yaw);
    } else {
      b.plane(m.dark, q(-1.092, 29.752, .068), [.172, .212], yaw);
      if (!broad) b.box(m.sand, q(0, spring + rise + .096, .047), [width + .32, .139, .214], 0, yaw);
    }
  }
}

function windowBay({ b, m }: Masons, at: Vec3, yaw: number, balcony = false) {
  const q = point(at, yaw);
  b.box(m.soffit, q(0, 0, .053), [1.389, 2.284, .137], 0, yaw);
  b.plane(m.dark, q(0, 0, .132), [1.137, 2.127], yaw);
  b.plane(m.iron, q(0, .569, .141), [1.128, .845], yaw);
  b.box(m.bronze, q(0, 0, .155), [.066, 2.14, .05], 0, yaw);
  b.box(m.bronze, q(0, .13, .155), [1.136, .068, .055], 0, yaw);
  b.box(m.sand, q(0, -1.169, .133), [1.643, .117, .362], 0, yaw);
  if (!balcony) return;
  b.box(m.worn, q(0, -1.258, .341), [1.889, .183, .884], 0, yaw);
  for (const y of [-1.093, -.39]) b.box(m.iron, q(0, y, .796), [1.813, .057, .071], 0, yaw);
  for (let j = -4; j <= 4; j++) b.box(m.iron, q(.211 * j, -.764, .791), [.04, .76, .047], 0, yaw);
  for (const sign of sides) {
    b.box(m.iron, q(sign * .879, -.391, .421), [.055, .067, .821], 0, yaw);
    stem(b, m.worn, q(sign * .592, -1.772), q(sign * .592, -1.29, .589), .099, .14);
  }
}

function residence(w: Rooms) {
  const { b, m } = w;
  const p = point([-29.782, 0, 0], south);
  // Retain the stepped exterior of the palace around the stairwell. Only
  // the western end of the last flight needs to penetrate the roof.
  function frame(mat: THREE.Material, x: number, y: number, width: number, h: number, d: number, deck = false) {
    const [left, right, west, east] = deck ? [-9.25, -6.75, -6.1, .2] : [-14.2, .4, -9.32, 8.3];
    function strip(a: number, end: number, z: number, far: number) {
      const at: Vec3 = [(a + end) / 2, y, (z + far) / 2], size: Vec3 = [end - a, h, far - z];
      b.box(mat, at, size, 0, 0, [size[0] / 8, h / 8]);
      if (deck) {
        w.hit('terrazza', at, size, 0, true);
        b.add(m.ashlar, sheet(1, 1, (u, v) => [u ? end : a, roof + .004, v ? z : far],
          [size[0] / 6, size[2] / 6], [a / 6, -far / 6]));
      }
    }
    strip(x - width / 2, left, -d / 2, d / 2);
    strip(right, x + width / 2, -d / 2, d / 2);
    strip(left, right, -d / 2, west);
    strip(left, right, east, d / 2);
  }
  frame(m.brick, -8.682, 31.536, 37.289, 10.041, 20.962);
  b.box(m.brick, [12.083, 31.876, -1.415], [11.875, 9.055, 16.677], 0, 0, [1.91, 1.13]);
  for (const sign of sides) {
    b.box(m.brick, p(sign * 7.015, 31.546, -1.582), [6.932, 10.035, 3.163], 0, south, [.87, 1.251]);
    b.box(m.pale, p(sign * 3.579, 28.598, -.378), [.282, 3.642, 2.977], 0, south);
    b.box(m.chalk, p(sign * 1.164, 28.598, 1.044), [.205, 3.638, .255], 0, south);
    b.plane(m.void, p(sign * 7.562, 27.498, .037), [1.254, 1.076], south);
    for (const y of [30.082, 33.483]) windowBay(w, p(7.416 * sign, y), south, true);
    windowBay(w, p(2.327 * sign, 33.483, .987), south, true);
    for (let j = 0; j < 7; j++)
      windowBay(w, [-24.199 + j * 5.09, 33.597, 10.489 * sign], sign > 0 ? 0 : Math.PI, j === 2);
  }
  // The river-facing Loggia di Giulio II has three rectangular lights.
  b.plane(m.void, p(0, 28.69, -2.411), [7.182, 3.712], south);
  b.box(m.brick, p(0, 33.419, -1.094), [7.112, 6.256, 4.161], 0, south, [.889, .782]);
  for (const y of [27.042, 30.374])
    b.box(m.chalk, p(0, y, .083), [7.626, .27, 2.428], 0, south);
  for (const [y, h, extra] of [[31.524, .11, .06], [33.869, .106, .075],
    [35.79, .112, .131], [36.191, .246, .302], [36.55, .16, .432]]) {
    frame(m.sand, -10.214, y, 39.158 + extra * 2, h, 20.975 + extra * 2);
    b.box(m.sand, p(0, y, .969), [7.221 + extra, h, extra * 2 + .141], 0, south);
  }
  b.box(m.pale, p(0, 32.496, 1.129), [1.323, 1.973, .371], 0, south);
  arms(w, p(0, 32.488, 1.333), south, 1.526);
  frame(m.brick, -3.37, 37.282, 38.78, 3.095, 19.626);
  frame(m.sand, -3.37, 38.866, 39.167, .186, 19.938);
  frame(m.terra, terraceX, 39.557, 27.386, 1.259, 18.779);
  frame(m.sand, terraceX, 40.187, 27.865, .224, 19.184, true);
  for (const sign of sides) {
    b.plane(m.dark, [-22.799, 37.379, sign * 4.067], [1.213, 1.179], south);
    for (let j = -2; j <= 2; j++) {
      b.box(m.terra, [terraceX + j * 5.537, roof + .49, sign * 8.849], [4.32, .98, 1.165]);
      for (let k = -2; k <= 2; k++)
        b.box((k + j) % 3 ? m.pale : m.limestone, [terraceX + j * 5.537 + k * .883, roof + 1.01, sign * 8.849],
          [.875, .112, 1.21], .009);
    }
    for (let j = -1; j <= 1; j++) {
      const x = terraceX + sign * 13.196, h = !j && sign < 0 ? 1.73 : 1.04;
      b.box(m.brick, [x, roof + h / 2, j * 6.307], [1.232, h, 5.032], 0, 0, [.629, h / 8]);
      b.box(m.pale, [x, roof + h, j * 6.307], [1.295, .122, 5.122]);
      if (j !== 0) {
        b.box(m.worn, [x, 41.662, j * 8.333], [.866, .711, .866]);
        b.cylinder(m.worn, [x, 42.257, j * 8.333], .279, .505, up, 8);
      }
    }
  }
}

function terrace(w: Masons) {
  const { b, m } = w;
  const x = terraceX - 13, bell = x + 1.32;
  b.turned(m.limestone, [x, 42.021, 0], up, [[1.156, 0], [1.16, .134], [.933, .314], [.886, 1.854],
    [1.102, 1.932], [1.108, 2.08], [0, 2.08]], 8);
  b.box(m.pale, [x - .934, 41.174, 0], [.323, 1.647, .884]);
  figure(w, 'michael', [x, 44.114, 0], 4.632, south);
  b.turned(m.bronze, [bell, 41.817, -5.822], up,
    [[.663, 0], [.674, .119], [.447, .373], [.368, .929], [.178, 1.051], [0, 1.075]], 10);
  for (const sign of sides) {
    stem(b, m.iron, [bell, 41.858, -5.821 + sign * .866], [bell, 43.282, -5.821], .062);
    for (const side of sides) {
      const anchor: Vec3 = [terraceX - (sign < 0 ? 2 : 1) * 5.537, roof + 1.068, side * 8.62];
      b.add(m.iron, new THREE.TorusGeometry(.078, .025, 5, 12), anchor);
      stem(b, m.iron, [x + 1.26, 59.36, 0], anchor, .014, .014, 3);
    }
  }
  stem(b, m.iron, [x + 1.26, 40.136, 0], [x + 1.26, 60.417, 0], .074, .029);
}

export async function buildCastel(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const work = await masons(s, pause);
  await pause?.();
  await ponte(work, art, pause);
  work.b.finish(s.root, 'Ponte Sant’Angelo');
  await pause?.();
  await ramparts(work, pause);
  await pause?.();
  mausoleum(work);
  gallery(work);
  await pause?.();
  const visit = rooms(work);
  residence(visit);
  await pause?.();
  terrace(work);
  belvedere(visit);
  cortile(visit);
  work.b.finish(s.root, 'Castel Sant’Angelo');
  await pause?.();
  await mausoleumVisit(visit, pause);
  await pause?.();
  ascent(visit);
  await pause?.();
  await visit.enclose(pause);
}
