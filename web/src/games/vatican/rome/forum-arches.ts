import * as THREE from 'three';
import { sides } from '../piazza-stone';
import { column, half, type Plot } from './forum-yard';

// CIL VI 945 (towards the Colosseum); the other inscription commemorates
// Valadier's nineteenth-century replacement of the outer halves of the piers.
const dedication = ['SENATVS', 'POPVLVSQVE · ROMANVS', 'DIVO · TITO · DIVI · VESPASIANI · FILIO', 'VESPASIANO · AVGVSTO'];
const restoration = ['INSIGNE · RELIGIONIS · ATQVE · ARTIS · MONVMENTVM', 'VETVSTATE · FATISCENS',
  'PIVS · SEPTIMVS · PONTIFEX · MAXIMVS', 'NOVIS · OPERIBVS · PRISCVM · EXEMPLAR · IMITANTIBVS',
  'FVLCIRI · SERVARIQVE · IVSSIT', 'ANNO · SACRI · PRINCIPATVS · EIVS · XXIIII'];

function passage(p: Plot, r: number, spring: number, depth: number, top: number, n: number, rows: number, titus = false) {
  const { m } = p;
  p.arch(m.pale, 0, spring, 0, r, top, depth, n);
  const angle = Math.PI / n, across = 2 * r * Math.sin(angle / 2), radius = r * Math.cos(angle / 2) - .021;
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const a = angle * (i + .5) - half;
    const panel = new THREE.PlaneGeometry(across * .98, depth / rows * .98).rotateX(half).rotateZ(-a);
    // The central relief occupies nine squares, following the vault rather than a flat plaque.
    const u = i - (n - 1) / 2, v = j - (rows - 1) / 2;
    const center = titus && Math.abs(u) <= 1 && Math.abs(v) <= 1;
    if (center) {
      const uv = panel.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (u + 1 + uv.getX(k)) / 3, (v + 1 + uv.getY(k)) / 3);
    }
    p.carved(center ? 'eagle' : 'rose', panel, Math.sin(a) * radius, spring + Math.cos(a) * radius,
      v * depth / rows, .69 + .23 * p.rand());
  }
  const width = r * .17;
  for (const side of sides) {
    const face = p.at(0, side * depth / 2, side < 0 ? Math.PI : 0);
    face.rim(m.ivory, 0, spring, .048, r, width, .14, n);
    face.rim(m.pale, 0, spring, .155, r + width * .7, width * .53, .143, n);
    face.extrusion(m.ivory, [[-.097 * r, 0], [-.159 * r, width * 2.17],
      [.159 * r, width * 2.17], [.097 * r, 0]], 0, spring + r - .07, .226, .51);
    face.panel('key', 0, spring + 1.15 * r, .487, r * .234, .345 * r);
  }
}

function victories(p: Plot, r: number, cornice: number) {
  for (const side of sides) {
    p.panel('victory', side * r * .625, cornice - r * .548, .084, r * 1.062, r * 1.087, .91, side > 0);
  }
}

export function titus(p: Plot) {
  const { m } = p, depth = 4.75, r = 2.68;
  passage(p, r, 5.62, depth, 9.52, 13, 7, true);
  for (const side of sides) {
    const jamb = p.at(side * r, 0, -side * half);
    p.pier(m.pale, side * 3.64, 0, 0, 1.92, 9.52, depth);
    p.pier(m.ashlar, side * 5.675, 0, 0, 2.15, 9.52, depth - .035);
    jamb.block(m.pale, 0, .14, .047, depth, .78, .15);
    jamb.block(m.ivory, 0, 1, .077, depth, .21, .16);
    jamb.block(m.ashlar, 0, 1.39, .042, depth - .19, 3.71, .13);
    jamb.panel(side < 0 ? 'treasure' : 'triumph', 0, 3.29, .116, 4.39, 2.401);
    jamb.block(m.ivory, 0, 4.51, .124, depth - .08, .163, .156);
    jamb.block(m.pale, 0, 5.31, .089, depth + .25, .31, .23);
    jamb.panel('eggs', 0, 5.463, .211, depth, .29);
    const f = p.at(0, side * depth / 2, side < 0 ? Math.PI : 0);
    victories(f, r, 9.52);
    for (const u of sides) {
      f.pier(m.pale, u * 4.75, 0, .12, 4.08, 2.03, .56);
      f.block(m.ivory, u * 4.75, 2.03, .21, 4.17, .23, .56);
      f.block(m.ashlar, u * 4.74, .376, .414, 3.74, 1.45, .057);
      column(f, u * 3.58, 2.26, .147, 7.14, .383, m.ivory);
      column(f, u * 6.14, 2.26, .147, 7.14, .383, m.pale, 'plain');
    }
    if (side > 0) for (let i = -2; i <= 2; i++) f.panel('frieze', i * 2.36, 9.94, .306, 2.361, .533);
    f.block(m.ivory, 0, 11.51, .138, 10.396, 3.417, .293);
    f.block(m.pale, 0, 11.666, .287, 10.1, 3.105, .055);
    f.inscription(side > 0 ? dedication : restoration, 0, 13.24, .327, 8.91, 2.51);
  }
  p.block(m.ivory, 0, 9.39, 0, 13.65, .31, 5.98);
  p.block(m.pale, 0, 9.7, 0, 13.53, .53, 5.34);
  p.block(m.ivory, 0, 10.23, 0, 13.92, .29, 5.95);
  p.block(m.ashlar, 0, 10.52, 0, 13.93, .17, 6.05);
  p.block(m.ivory, 0, 10.69, 0, 14.29, .31, 6.28);
  p.block(m.pale, 0, 11, 0, 13.49, 4.13, 5.05);
  p.block(m.ivory, 0, 15.13, 0, 13.82, .27, 5.5);
}

function severanFront(p: Plot, east: boolean) {
  const { m } = p;
  victories(p, 3.5, 13.53);
  for (const side of sides) {
    const x = side * 7.95;
    p.block(m.pale, x, 8.39, .064, 4.91, 4.983, .176);
    p.panel((side > 0) === east ? 'siege' : 'campaign', x, 10.891, .165, 4.75, 4.826);
    p.block(m.ivory, x, 8.287, .11, 5.215, .16, .27);
    for (const u of [4.934, 10.963]) {
      const foot = p.at(u * side, 1.247);
      p.block(m.pale, u * side, .02, .09, 1.35, 13.63, .224);
      foot.pier(m.ashlar, 0, 0, -.158, 2.04, .485, 2.194);
      foot.pier(m.pale, 0, .485, -.158, 1.66, 2.813, 2.009);
      foot.block(m.ivory, 0, 3.297, -.135, 2.025, .318, 2.21);
      foot.panel(u < 6 ? 'captives' : 'procession', 0, 1.92, .86, 1.491, 2.586, .9, side > 0);
      for (const cheek of sides) foot.at(.841 * cheek, -.138, cheek * half)
        .panel(u < 6 ? 'procession' : 'captives', 0, 1.905, 0, 1.781, 2.538, .875);
      column(foot, 0, 3.615, 0, 9.942, .509, m.ivory);
      for (const [base, h, width, d] of [[13.55, .619, 1.98, 2.15], [14.169, .86, 1.88, 2.03],
        [15.029, .463, 2.476, 2.32], [15.492, .358, 2.776, 2.648]]) {
        foot.block(m.ivory, 0, base, -1.12 + d / 2, width, h, d);
      }
    }
  }
  for (let i = -3; i <= 3; i++) p.panel('eggs', i * 3.514, 14.61, .364, 3.517, .712);
  for (const side of sides) {
    p.block(m.ivory, side * 11.628, 16.24, .114, 1.31, 5.63, .637);
    p.block(m.pale, side * 11.628, 21.568, .16, 1.57, .403, .72);
  }
  p.panel('attic', 0, 19.064, .132, 21.769, 3.69);
  if (!east) p.block(m.recess, 0, 17.352, .152, .672, 1.469, .093);
}

export function severus(p: Plot) {
  const { m } = p, d = 7.6;
  passage(p, 3.5, 8.5, d, 13.6, 17, 11);
  for (const side of sides) {
    passage(p.at(7.95 * side, 0), 1.5, 6.3, d, 13.6, 11, 13);
    p.pier(m.pale, 10.975 * side, 0, 0, 3.05, 13.6, d);
    // The transverse vaulted passages of the two inner piers are open too.
    const crossing = p.at(side * 4.975, 0, half);
    for (const cheek of sides) {
      crossing.pier(m.pale, 2.643 * cheek, 0, 0, 2.314, 13.6, 2.95);
      crossing.block(m.ivory, 2.643 * cheek, 3.297, 0, 2.49, .211, 3.25);
    }
    passage(crossing, 1.486, 3.51, 2.95, 13.6, 9, 5);
    p.block(m.ivory, side * 4.945, 8.157, 0, 3.215, .34, d + .596);
    for (const x of [5.1, 10.975]) p.block(m.ivory, side * x, 6.012, 0, 3.16, .287, d + .35);
    severanFront(p.at(0, side * d / 2, side > 0 ? 0 : Math.PI), side > 0);
  }
  for (const [base, height, width, depth] of [[13.6, .48, 25.82, 8.75], [14.08, 1.01, 25.23, 8.28],
    [15.09, .41, 25.84, 8.56], [15.5, .56, 26.281, 9.17], [16.06, 1.1, 25.1, 7.92],
    [17.16, 3.805, 24.82, 7.8], [20.965, .56, 25, 8.21], [21.525, .436, 25.46, 8.559],
    [21.961, .46, 25.82, 8.932], [22.421, .579, 24.996, 8.03]]) {
    p.block(base === 14.08 ? m.ashlar : m.pale, 0, base, 0, width, height, depth);
  }
}
