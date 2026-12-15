import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { column, half, ruin, tau, type Plot, type Tone } from './forum-yard';

function vesta(p: Plot) {
  const { m } = p;
  function arc(t: Tone, a: number, b: number, inner: number, outer: number, base: number, h: number) {
    const shape = new THREE.Shape();
    const n = Math.ceil((b - a) * 9);
    for (let j = 0; j <= n; j++) {
      const angle = a + j / n * (b - a);
      const x = outer * Math.sin(angle), y = -outer * Math.cos(angle);
      if (j) shape.lineTo(x, y);
      else shape.moveTo(x, y);
    }
    for (let j = n; j >= 0; j--) {
      const angle = a + j / n * (b - a);
      shape.lineTo(inner * Math.sin(angle), -inner * Math.cos(angle));
    }
    p.mesh(t, new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-half), 0, base, 0);
  }
  p.profile(m.tuff, 0, 0, 0, [[7.47, 0], [7.314, 2.491], [0, 2.491]], 40);
  for (let i = 0; i < 10; i++) {
    const f = p.at(0, 0, tau * i / 10);
    f.solid(0, 0, 4.12, 4.64, 2.493, 6.17);
  }
  const step = tau / 20;
  for (let j = -9; j <= 10; j++) {
    const a = j * step, f = p.at(0, 0, a);
    if (Math.abs(j) <= 1) {
      f.block(m.ivory, 0, 0, 7.354, 1.041, 2.782, .827);
      column(f, 0, 2.782, 6.151, 6.23, .322, m.ivory);
    } else {
      const h = .21 + p.rand() * 1.08;
      if (p.rand() < .54) f.profile(m.chalk, 0, 2.489, 6.151, [[.491, 0], [.48, .199], [.289, .29],
        [.286, h + .112], [0, h + .112]], 10);
      if (p.rand() < .48) f.block(m.chalk, 0, 0, 7.321, 1.596, 1.491 + p.rand(), .524);
    }
  }
  // The 1930 anastylosis re-erected just a short sector, not a complete tholos.
  arc(m.ivory, -.581, .564, 3.869, 7.623, 2.49, .292);
  arc(m.pale, -.529, .606, 3.91, 4.53, 2.782, 6.19);
  arc(m.pale, -.499, .447, 3.91, 4.53, 8.962, 1.183);
  arc(m.pale, -.43, .328, 3.94, 4.497, 10.112, .568);
  arc(m.ivory, -.551, .499, 5.603, 6.712, 9.012, .232);
  arc(m.pale, -.537, .467, 5.674, 6.599, 9.244, .667);
  arc(m.ivory, -.538, .412, 5.497, 6.871, 9.91, .258);
  arc(m.chalk, .661, 2.68, 3.91, 4.56, 2.48, .842);
  arc(m.rubble, -2.31, -1.075, 3.918, 4.56, 2.48, 1.376);
  for (let i = -2; i <= 2; i++) {
    const f = p.at(0, 0, i * .174);
    f.block(m.ivory, 0, 2.76, 4.479, .324, 7.816, .327);
    f.panel('frieze', 0, 9.559, 6.616, 1.18, .588);
  }
}

function statue(p: Plot, i: number) {
  const { m } = p, r = p.rand, h = 1.74 + r() * .264;
  p.pier(m.pale, 0, 0, 0, 1.137, .257, 1.165);
  p.pier(m.ivory, 0, .257, 0, .957, 1.15, .936);
  p.block(m.pale, 0, 1.407, 0, 1.06, .178, 1.072);
  if (i % 5 === 0) return;
  const robe = new THREE.CylinderGeometry(1, 1, h, 16, 4, true);
  const a = robe.getAttribute('position');
  for (let j = 0; j < a.count; j++) {
    const u = j % 17 * Math.PI / 8, k = Math.floor(j / 17);
    const width = [.239, .249, .243, .296, .34][k] * (1 + .17 * Math.sin(7 * u + .485 * k + i));
    a.setXYZ(j, Math.sin(u) * width + .055 * Math.sin(k * 1.731 + i), (1 - k / 4) * .817 * h,
      Math.cos(u) * width * .814 + Math.max(0, .115 * Math.sin(u + k)));
  }
  robe.computeVertexNormals();
  p.mesh(m.ivory, robe, 0, 1.541, 0);
  p.mesh(m.pale, new THREE.IcosahedronGeometry(1).scale(.329, .174, .267).rotateZ(.068), 0, 1.523 + .806 * h, 0);
  if (i % 3) p.mesh(m.ivory, new THREE.IcosahedronGeometry(1, 1).scale(.162, .276, .17), -.02, 1.57 + .928 * h, 0);
  p.mesh(m.pale, new THREE.IcosahedronGeometry(1).scale(.157, .336, .159).rotateZ(-1.134), .041, 1.493 + .713 * h, .216);
}

function atrium(p: Plot) {
  const { m } = p;
  p.floor(m.gravel, 0, .038, 0, 26.189, 57.78);
  p.floor(m.turf, 0, .046, 0, 12.982, 49.611);
  for (const z of [-15.702, 0, 15.702]) {
    const w = z ? 3.685 : 5.196, d = z ? 10.264 : 7.141;
    p.floor(m.pool, 0, .112, z, w * 2, d * 1.177);
    p.solid(0, 0, z, w * 2 + .216, .319, d * 1.177 + .216);
    for (const side of sides) {
      p.block(m.pale, side * w, 0, z, .442, .319, d * 1.177 + .327);
      p.block(m.pale, 0, 0, z + side * d * .585, w * 2, .319, .382);
    }
    for (let j = 0; j < 11; j++) {
      const r = .124 + p.rand() * .234;
      const disk = new THREE.CircleGeometry(r, 7, 0, tau * .903).rotateX(-half).rotateY(j * 1.76);
      p.mesh(m.pine, disk, (p.rand() * 2 - 1) * (w - .64), .125 + .001 * j, z + d * (.487 - p.rand()), 1.7);
    }
  }
  for (const side of sides) {
    const peristyle = p.at(0, 0, side * half);
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 6.31;
      statue(peristyle.at(x, -9.886), i + (side > 0 ? 1 : 3));
      if (i === 0 || i === 7 || (i === 3 && side < 0)) continue;
      const h = side > 0 ? 3 + 4.85 * p.rand() : 1.724 + 1.21 * p.rand();
      ruin(peristyle, m.brick, x - 1.58, -13.69, 3.182, h, 1.601);
      ruin(peristyle.at(x, -18.226, half), m.russet, 0, 0, 9.631, h * .829, 1.529);
      if (side > 0 || i % 2) ruin(peristyle, m.rubble, x, -22.571, 6.311, h * .664, 1.694);
    }
  }
  const end = p.at(0, 26.747);
  for (let i = -2; i <= 2; i++) {
    end.pier(m.brick, i * 5.38, 0, 0, 1.795, 6.34, 1.521);
    if (i > -2) end.arch(m.russet, (i - .5) * 5.38, 3.239, 0, 1.793, 6.34, 1.519);
  }
  ruin(end, m.rubble, 0, 0, 23.35, 1.428, 1.57, 6.338);
  const shrine = p.at(7.383, -26.286, Math.PI);
  shrine.pier(m.tuff, 0, 0, 0, 4.526, 1.687, 3.784);
  for (const side of sides) column(shrine, 1.374 * side, 1.687, .952, 4.233, .257, m.ivory, 'ionic');
  shrine.block(m.pale, 0, 5.919, .952, 4.318, .624, 1.156);
  shrine.extrusion(m.ivory, [[-2.241, 0], [0, .906], [2.241, 0]], 0, 6.542, .956, 1.15);
}

// Excavated shops and dwellings between Via Nova and Via Sacra: low walls
// stop at the door jambs; the cross paths are not one enormous collider.
function cells(p: Plot, rows: number, width: number, height: number) {
  const { m } = p;
  const d = width / rows;
  for (let i = 0; i <= rows; i++) {
    const x = (i - rows / 2) * d, h = height * (.38 + p.rand() * .702);
    const t = p.rand() < .42 ? m.rubble : m.brick;
    if (p.rand() < .84) ruin(p.at(x, 0, half), t, 0, 0, 8.698, h, .826);
    if (i === rows) break;
    if (p.rand() < .8) ruin(p, t, x + .5 * d, -4.174, d, .38 + h * 1.369, .892);
    if (p.rand() < .67) ruin(p, t, x + .31 * d, 4.19, .66 * d, h * .876, .821);
  }
}

function antiqua(p: Plot) {
  const { m } = p;
  p.pier(m.brick, 0, 0, 0, 24.78, 12.49, 23.613);
  p.extrusion(m.terra, [[-12.76, 0], [0, 3.996], [12.76, 0]], 0, 12.47, 0, 24.387);
  p.block(m.umber, 0, 0, 11.823, 5.167, 7.181, .123);
  p.rim(m.russet, 0, 7.15, 12.058, 2.531, .761, .646, 12);
  p.block(m.bark, 0, 0, 11.941, 3.719, 5.338, .175);
  for (const side of sides) {
    p.pier(m.tuff, side * 13.68, 0, 3.713, 3.551, 10.473, 25.973);
    ruin(p, m.rubble, side * 13.68, 3.71, 3.679, 2.24 + p.rand() * 3.446, 26.36, 10.46);
    for (let i = 0; i < 4; i++) p.pier(m.russet, side * 17.46, 0, 10.773 - 6.336 * i, 4.679, 7.283 + p.rand() * 3.59, 2.179);
    for (const x of [4.651, 8.932]) p.block(m.recess, side * x, 8.55, 11.843, 1.294, 2.667, .231);
  }
  const forecourt = p.at(0, 21.317);
  forecourt.floor(m.gravel, 0, .05, 0, 29.73, 19.626);
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const h = 1.5 + 3.53 * p.rand();
    forecourt.pier(m.chalk, i * 4.401, 0, 0, 1.948, .491, 1.949);
    forecourt.profile(m.rose, i * 4.401, .487, 0, [[.657, 0], [.561, h], [0, h]], 14);
    forecourt.solid(i * 4.401, .487, 0, 1.19, h, 1.19);
  }
}

export function vestals(p: Plot) {
  vesta(p.at(-44.358, 173.419, half -.291, 'Tempio di Vesta'));
  atrium(p.at(-54.24, 216.375, .143, 'Atrium Vestae'));
  antiqua(p.at(-132.45, 141.61, half + .148, 'Santa Maria Antiqua'));
  cells(p.at(-18.153, 177.43, half + .236, 'Regia'), 3, 19.4, 1.25);
  cells(p.at(-16.627, 227.42, -half + .267, 'Domus Publica'), 6, 33.481, 1.86);
  cells(p.at(-23.784, 293.72, -half + .116, 'Horrea'), 7, 48.793, 1.96);
  cells(p.at(-62.554, 298.41, half + .215, 'Via Nova'), 9, 65.293, 3.17);
  cells(p.at(-37.733, 328.738, .146, 'Horrea'), 4, 23.43, 1.297);
  cells(p.at(-107.52, 209.55, half + .058, 'Via Nova'), 9, 61.52, 4.71);
  cells(p.at(-112.22, 269.975, half + .148, 'Via Nova'), 6, 44.07, 3.15);
  cells(p.at(-130.969, 78.693, half - .12, 'Horrea Agrippiana'), 5, 38.418, 3.347);
}
