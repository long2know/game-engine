import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { sides } from '../piazza-stone';
import { half, ruin, type Plot } from './forum-yard';

function facets(xyz: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(xyz.length / 3 * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

function bevel(xyz: number[], a: Vec3[], b: Vec3[]) {
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    xyz.push(...a[i], ...a[j], ...b[j], ...a[i], ...b[j], ...b[i]);
  }
}

// Unroll each north-aisle vault onto the octagon/square tiling, then bend
// both the lip and the recessed well around the cylinder at different radii.
function barrel(p: Plot) {
  const { m } = p, faces: number[] = [], wells: number[] = [];
  const spring = 12.78, r = 11.72, n = 11, q = Math.SQRT2 - 1;
  const corners = [[1, -q], [1, q], [q, 1], [-q, 1], [-1, q], [-1, -q], [-q, -1], [q, -1]];
  p.arch(m.rubble, 0, spring, -8, 12.22, 27.63, 16, 33);
  p.rim(m.brick, 0, spring, -.084, r, .83, .53, 33);
  p.rim(m.russet, 0, spring, -15.804, r, .82, .4, 33);
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) {
    if (p.rand() < .038) continue;
    const ring = (width: number, radius: number): Vec3[] => corners.map(([u, v]) => {
      const a = (i + .5 + u * width) * Math.PI / n - half;
      return [radius * Math.sin(a), spring + radius * Math.cos(a), 3.106 * (j + v * width - 2) - 8];
    });
    const rim = ring(.385, r), edge = ring(.325, r + .29);
    bevel(faces, ring(.5, r), rim);
    bevel(wells, rim, edge);
    bevel(faces, edge, ring(.245, r + .31));
  }
  p.mesh(m.tuff, facets(faces), 0, 0, 0, .88);
  p.mesh(m.russet, facets(wells), 0, 0, 0, .54);
}

// Two orders of actual through-windows admit light on either side of the tribunal.
function clerestory(p: Plot) {
  const { m } = p, depth = 2.36;
  p.pier(m.brick, 0, 0, 0, 24.44, 1.02, depth);
  for (const side of sides) {
    p.block(m.brick, 10.46 * side, 1.02, 0, 3.52, 26.61, depth);
    p.block(m.brick, 3.234 * side, 1.02, 0, 1.526, 26.61, depth);
  }
  for (const x of [-6.35, 0, 6.35]) {
    const r = x ? 2.353 : 2.476;
    for (const [spring, top] of [[8.19, 11.54], [x ? 16.82 : 18.94, 27.63]]) {
      p.arch(m.brick, x, spring, 0, r, top, depth);
      p.rim(m.russet, x, spring, 1.244, r, .437, .167);
    }
  }
}

function apse(p: Plot, r: number, y: number, diamonds = false) {
  const { m } = p, count = diamonds ? 14 : 8, step = Math.PI / count;
  for (let i = 0; i < count; i++) {
    const a = (i + .5) * step - half, w = 2 * (r + 1.68) * Math.tan(step * .5);
    const f = p.at((r + .85) * Math.sin(a), -(r + .85) * Math.cos(a), -a);
    f.pier(m.brick, 0, 0, 0, w, y, 1.72);
    if (!diamonds) for (const base of [1.65, 7.68]) {
      f.block(m.ashlar, 0, base, .881, 2.685, 3.87, .1);
      f.block(m.recess, 0, base + .12, .95, 2.255, 3.57, .091, .66);
      f.block(m.russet, 0, base + .12, 1.01, 1.96, 3.17, .05, .39);
      f.block(m.chalk, 0, base - .06, .96, 2.762, .156, .56);
    }
    f.block(diamonds ? m.rubble : m.ashlar, 0, y - .46, .86, w - .18, .44, .58);
    f.block(m.chalk, 0, 0, .857, w - .15, .67, .637);
  }
  const dome = new THREE.SphereGeometry(r, 36, 12, Math.PI, Math.PI, 0, half);
  const index = dome.getIndex()!;
  for (let i = 0; i < index.count; i += 3) {
    const t = index.getX(i);
    index.setX(i, index.getX(i + 2));
    index.setX(i + 2, t);
  }
  dome.computeVertexNormals();
  p.mesh(m.tuff, dome, 0, y, 0, diamonds ? .52 : .83, [7, 4]);
  p.mesh(m.brick, new THREE.SphereGeometry(r + 1.72, 28, 9, Math.PI, Math.PI, 0, half), 0, y, 0, 1, [8, 5]);
  p.rim(m.rubble, 0, y, 0, r - .08, 1.812, .528, 26);
  if (!diamonds) return;
  const mouldings: number[] = [], shadows: number[] = [];
  for (let row = 0; row < 6; row++) for (let i = 0; i < count - row % 2; i++) {
    const u = i + .5 + row % 2 * .5;
    const ring = (s: number, radius: number): Vec3[] => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, h]) => {
      const a = (u + s * x / 2) * step - half, b = (.81 + row + s * h) * .218;
      return [radius * Math.cos(b) * Math.sin(a), radius * Math.sin(b), -radius * Math.cos(b) * Math.cos(a)];
    });
    const lip = ring(.733, r - .446);
    bevel(mouldings, ring(1, r - .412), lip);
    bevel(shadows, lip, ring(.5, r - .158));
  }
  p.mesh(m.chalk, facets(mouldings), 0, y, 0);
  p.mesh(m.tuff, facets(shadows), 0, y, 0, .67);
}

function spur(p: Plot, i: number) {
  const { m } = p;
  const side = p.at(0, -8, half);
  for (const sign of sides) side.pier(m.brick, 5.78 * sign, 0, 0, 4.44, 27.63, 2.96);
  side.arch(m.brick, 0, 8.11, 0, 3.56, 27.63, 2.96);
  side.rim(m.russet, 0, 8.11, 1.53, 3.56, .49, .16);
  p.pier(m.rubble, 0, 0, 1.38, 3.57, 12.48, 2.76);
  p.block(m.brick, 0, 12.48, 1.082, 3.26, 14.83, 2.17);
  p.block(m.chalk, 0, 12.04, 1.91, 3.74, .63, 2.448);
  const summit = i === 0 ? 32.8 : i === 1 ? 31.3 : 28.9;
  p.extrusion(m.tuff, [[-1.68, 0], [-1.69, 7.4], [-2.29, 10.19], [-3.2, 11.57], [-3.61, summit - 18.1],
    [-.37, summit - 17.8], [1.125, summit - 18.25], [3.29, summit - 18.18], [2.13, 9.378], [1.39, 5.19],
    [1.12, 0]], 0, 17.8, 1.66, 3.51);
  p.block(m.pale, .67, 17.99, 3.41, 1.91, .51, .8);
  p.block(m.ivory, .778, 18.51, 3.473, 2.238, .39, .96);
  p.pier(m.tuff, .1, 0, 3.336, 3.92, 1.28, 2.137);
  p.block(m.chalk, .18, 1.28, 3.387, 3.26, .357, 1.98);
  for (let hole = 0; hole < 16; hole++) p.block(m.recess, p.rand() * 2.65 - 1.29,
    2 + p.rand() * 9.6, 2.776, .1 + p.rand() * .27, .14 + p.rand() * .18, .072);
}

function westApse(p: Plot) {
  const { m } = p;
  for (let j = 0; j < 12; j++) {
    const a = (j + .5) * Math.PI / 12 - half;
    const h = 5.3 + 9.5 * Math.cos(a) + p.rand() * 2;
    const f = p.at(11.11 * Math.sin(a), -11.11 * Math.cos(a), -a);
    f.pier(m.brick, 0, 0, 0, 3.193, h, 2.18);
    f.block(m.tuff, 0, h - .63, 0, 3.188, .869, 2.25);
    f.block(m.ashlar, 0, 0, 1.1, 2.872, 1.125, .448);
  }
}

export async function maxentius(p: Plot, pause?: () => Promise<void>) {
  const { m } = p;
  p.floor(m.gravel, 0, .052, 8, 91, 53.72, .92);
  for (let i = -1; i <= 1; i++) {
    const bay = p.at(i * 27.4, 0);
    barrel(bay);
    if (i) clerestory(bay.at(0, -17.18));
    else {
      bay.arch(m.russet, 0, 12.34, -17.17, 10.04, 27.63, 2.37, 24);
      for (const side of sides) bay.pier(m.brick, 11.13 * side, 0, -17.17, 2.18, 27.63, 2.37);
      apse(bay.at(0, -18.35), 10.04, 12.34);
      bay.pier(m.chalk, 0, 0, -25, 5.8, .833, 3.43);
    }
    for (let j = 0; j < 18; j++) {
      const a = .082 + j * (Math.PI - .164) / 17, radius = 12.69 + bay.rand() * .257;
      bay.mesh(m.russet, new THREE.BoxGeometry(.68 + p.rand() * .855, .34 + p.rand() * .93, .251).rotateZ(-a),
        Math.sin(a - half) * radius, 12.78 + Math.cos(a - half) * radius, .042);
    }
    ruin(bay, m.rubble, 0, -7.81, 27.44, 1.19, 16.39, 27.22);
  }
  await pause?.();
  for (let i = -2; i < 2; i++) {
    const x = (i + .5) * 27.4;
    spur(p.at(x, 0), i);
    const pier = p.at(x, 25.95);
    ruin(pier, m.rubble, 0, 0, 4.122, 1.75 + p.rand() * 4.87, 4.369);
    pier.block(m.chalk, 0, .31, -2.12, 3.72, .35, .459);
  }
  westApse(p.at(-40.44, 13.4, half));
  const vestibule = p.at(41.11, 13.4, -half);
  for (let i = 0; i <= 4; i++) {
    const h = 21.87 - 3 * i, x = i * 6.24 - 12.48;
    vestibule.pier(m.brick, x, 0, 0, 2.26, h, 3.13);
    if (i < 4) {
      vestibule.arch(m.russet, x + 3.12, h - 6.19, 0, 1.99, h - 3, 3.13);
      vestibule.rim(m.brick, x + 3.12, h - 6.19, 1.62, 1.99, .39, .279);
    }
  }
  for (const side of sides) {
    ruin(p, m.brick, 25.7 * side, 32.27, 15.83, 1.95, 1.53);
    for (const offset of [6.63, 11.43]) {
      const h = 1.37 + p.rand() * 1.51, x = side * offset;
      p.pier(m.chalk, x, 0, 32, 2.31, .51, 2.37);
      p.profile(m.porphyry, x, .51, 32, [[.85, 0], [.81, h], [0, h]], 16);
      p.solid(x, .51, 32, 1.6, h, 1.6);
    }
  }
}

export function venus(p: Plot) {
  const { m } = p;
  for (let i = 0; i < 3; i++)
    p.pier(m.chalk, 0, i * .149, 17, 61 - i, .149, 90 - i, true);
  p.floor(m.gravel, 0, .456, 18, 54, 85);
  for (const side of sides) {
    const cella = p.at(0, 11.83 * side, side > 0 ? 0 : Math.PI);
    apse(cella, 10.27, 10.54, true);
    cella.arch(m.tuff, 0, 10.54, -.65, 10.27, 24.1, 1.29, 23);
    for (const u of sides) {
      cella.pier(m.brick, u * 12.196, 0, -5.927, 3.855, 23.57, 11.86);
      cella.block(m.tuff, u * 12.21, 23.57, -6.031, 3.876, .824, 11.95);
      ruin(cella.at(u * 12.98, 5.327, half), m.rubble, 0, 0, 10.71, 6.87, 2.52);
      cella.block(m.pale, u * 11.737, .456, .092, 2.63, 1.193, .446);
      cella.block(m.tuff, u * 11.737, 1.649, .094, 2.603, 8.395, .342);
      cella.block(m.ashlar, u * 11.737, 10.044, .124, 2.916, .427, .479);
      const flank = cella.at(u * 14.117, -11.814, u * half);
      for (let j = 0; j < 5; j++) {
        flank.block(m.russet, u * (j + .5) * 2.333, .424, .023, 2.214, 1.146 + Math.cos(j) * .82, .287);
      }
      if (side < 0) continue;
      for (let j = 0; j < 6; j++) {
        const x = u * 16.387, z = j * 5.022 + 3.83;
        cella.pier(m.chalk, x, .447, z, 2.173, .341, 2.171);
        const h = .383 + 1.231 * Math.abs(Math.cos(11.71 * j + u));
        cella.profile(m.pale, x, .788, z, [[.976, 0], [.947, .218], [.706, .38], [.671, h], [0, h]], 12);
        cella.solid(x, .788, z, 1.375, h, 1.375);
      }
    }
    for (let i = 0; i < 17; i++) {
      const z = -21.06 + i * 4.812, x = side * 26.37;
      const h = i < 2 || (i + side) % 7 === 0 ? 1.21 + 2.18 * p.rand() : 8.68 + p.rand() * 2.17;
      p.pier(m.pale, x, .447, z, 2.187, .384, 2.179);
      p.profile(m.grey, x, .83, z, [[.943, 0], [.903, .284], [.746, .372], [.663, h], [0, h]], 12);
      p.solid(x, .827, z, 1.41, h, 1.41);
    }
  }
}
