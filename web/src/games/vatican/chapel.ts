import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import type { Frescoes } from './fresco';
import { furnish } from './chapel-furnishings';
import { type Detail, register } from './chapel-art';
import { leading, pavement, pierRelief, tituli } from './chapel-ornament';
import { bay, centre, half, north, painting, south, spring, surface } from './chapel-surfaces';
import { judgment, lunette, paintedVault } from './chapel-vault';

const sill = 10.58, radius = 1.05;
const eaves = 21.03, ridge = 23.35;
const depth = .52, returnDepth = .24, width = 2 * (half + depth), span = south - north;
const mid = (north + south) / 2;

function elevation(b: DressingBatch, x: number, z: number, yaw: number) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const at = (u: number, h: number, relief: number): Vec3 => [x + u * cos + relief * sin, h, z - u * sin + relief * cos];
  return {
    at,
    box: (m: THREE.Material, u: number, h: number, relief: number, w: number, height: number, d: number) =>
      b.box(m, at(u, h, relief), [w, height, d], 0, yaw),
    plane: (m: THREE.Material, u: number, h: number, relief: number, w: number, height: number) =>
      b.plane(m, at(u, h, relief), [w, height], yaw),
    add: (m: THREE.Material, g: THREE.BufferGeometry, u: number, h: number, relief: number) =>
      b.add(m, g, at(u, h, relief), rotation),
  };
}

function masonry(s: Studio, b: DressingBatch) {
  const shell = s.finish('stone', '#b58a64'), stone = s.finish('stone'), roof = s.finish('roof');
  const outerZ = north - depth, entryZ = south + returnDepth, length = entryZ - outerZ, z = (entryZ + outerZ) * .5;
  b.box(shell, [centre, eaves / 2, north - depth / 2], [width, eaves, depth]);
  s.solid('sistine-altar-wall', [centre, eaves / 2, north - .15], [width, eaves, .74]);
  b.box(shell, [centre, (5 + sill) / 2, south + returnDepth / 2], [width, sill - 5, returnDepth]);
  s.solid('sistine-lintel', [centre, (5 + eaves) / 2, south], [width, eaves - 5, .52]);
  for (const sign of [-1, 1]) {
    const x = centre + sign * (half + depth / 2);
    b.box(shell, [x, sill / 2, mid], [depth, sill, span]);
    s.solid(`sistine-wall-${sign}`, [x - sign * .115, eaves / 2, z], [depth + .23, eaves, length]);
    const pier = (width - 3.8) / 2;
    const returnX = centre + sign * (pier / 2 + 1.9);
    b.box(shell, [returnX, 2.5, south + returnDepth / 2], [pier, 5, returnDepth]);
    s.solid(`sistine-entry-${sign}`, [returnX, 2.5, south - .02], [pier, 5, .52]);
    b.box(shell, [x, (sill + eaves) / 2, south + returnDepth / 2], [depth, eaves - sill, returnDepth]);
    const ext = centre + sign * (half + depth);
    for (const [y, h, w] of [[.56, 1.12, .25], [10.34, .28, .28], [18.32, .38, .24], [20.75, .43, .49]])
      b.box(stone, [ext, y, z], [w, h, length]);
    for (let i = 0; i <= 6; ++i) {
      // Split at the string course to avoid long, grazing triangles clipping through the vault on Low.
      b.box(shell, [ext, sill / 2, north + bay * i], [.38, sill, .63]);
      b.box(shell, [ext, (18.2 + sill) / 2, north + bay * i], [.38, 18.2 - sill, .63]);
      b.box(stone, [ext, 18.14, north + bay * i], [.52, .33, .79]);
    }
    for (let i = 0; i < 32; ++i) {
      const station = north + (i + .5) * span / 32;
      b.box(stone, [ext, 20.32, station], [.36, .43, .34]);
      if (i % 2) b.box(s.finish('bronze'), [ext, 19.32, station], [.018, .74, .31]);
    }
    const run = width / 2 + .39, slope = (ridge - eaves) / (width / 2);
    const rake = new THREE.BoxGeometry(run * Math.sqrt(1 + slope * slope), .23, length);
    rake.rotateZ(-sign * Math.atan(slope));
    b.add(roof, rake, [centre + sign * run / 2, ridge - run * slope / 2, z]);
    const cheek = new THREE.Shape();
    cheek.moveTo(-width / 2, 0);
    cheek.lineTo(width / 2, 0);
    cheek.lineTo(0, ridge - eaves);
    cheek.closePath();
    b.add(shell, new THREE.ExtrudeGeometry(cheek, { depth: .2, bevelEnabled: false }),
      [centre, eaves, sign < 0 ? outerZ : entryZ - .2]);
  }
  b.cylinder(roof, [centre, ridge + .09, z], .145, length, [0, 0, 1], 10);
  b.box(shell, [centre, -.123, z], [width, .24, length]);
  const floor = new THREE.PlaneGeometry(2 * half, span + returnDepth).rotateX(-Math.PI / 2);
  b.add(pavement(s.high), floor, [centre, 0, mid + returnDepth / 2]);
}

function archivolt(r: number, w: number, d: number) {
  const arch = new THREE.Shape();
  arch.absarc(0, 0, r + w, 0, Math.PI, false);
  arch.lineTo(-r, 0);
  arch.absarc(0, 0, r, Math.PI, 0, true);
  arch.closePath();
  return new THREE.ExtrudeGeometry(arch, { depth: d, curveSegments: 10, bevelEnabled: false });
}

function elevations(s: Studio, b: DressingBatch, art: Frescoes) {
  const shell = s.finish('plaster', '#c4bbaa'), marble = s.finish('marble'), stone = s.finish('stone');
  const gilt = s.finish('gold'), bronze = s.finish('bronze'), crimson = s.finish('granite');
  const ink = s.finish('paint', '#2e4149'), plinth = s.finish('granite', '#554035');
  const glass = leading(s.high), blind = glass.clone(), titles = tituli(s.high);
  blind.emissiveIntensity = .09;
  const walls = painting('Lunettes, entrance and painted wall details', art.registers, .17);
  const scenes = art.sides.map((map, i) => painting(`Moses and Christ ${i + 1}`, map, .155));
  for (let wall = 0; wall < 3; ++wall) {
    const entrance = wall === 2;
    const face = entrance ? elevation(b, centre, south, Math.PI)
      : elevation(b, centre + (wall ? half : -half), mid, wall ? -Math.PI / 2 : Math.PI / 2);
    const count = entrance ? 2 : 6, pitch = entrance ? half : bay;
    const length = count * pitch, d = entrance ? returnDepth : depth;
    const course = (m: THREE.Material, y: number, h: number, front: number) =>
      face.box(m, 0, y, front * .5, length, h, front);
    const detail = (i: number | Detail, x: number, y: number, relief: number, w: number, h: number, slot?: number) =>
      face.add(walls, surface(1, 1, (p, q) => [(p - .5) * w, (q - .5) * h, 0], register(i, slot)), x, y, relief);
    for (let i = 0; i < count; ++i) {
      const x = (i + .5 - count / 2) * pitch;
      const index = wall * 6 + (wall === 0 ? 5 - i : i);
      // The wall itself follows the opening, so that sunlight passes the
      // archivolt and mullions instead of hitting a wall behind the glass.
      const opening = new THREE.Shape();
      opening.moveTo(-pitch / 2, 0);
      opening.lineTo(-radius, 0);
      opening.absarc(0, spring - sill, radius, Math.PI, 0, true);
      opening.lineTo(radius, 0);
      opening.lineTo(pitch / 2, 0);
      opening.lineTo(pitch / 2, eaves - sill);
      opening.lineTo(-pitch / 2, eaves - sill);
      opening.closePath();
      face.add(shell, new THREE.ExtrudeGeometry(opening, { depth: d, curveSegments: 10, bevelEnabled: false }), x, sill, -d);
      face.add(walls, lunette(index, pitch, entrance ? 0 : radius + .074), x, 0, .041);
      for (const [r, w, f, size, mat] of [
        [1.035, .05, 0, .08, gilt], [1.085, .134, 0, .13, marble], [1.22, .054, 0, .096, bronze],
        [1.045, .16, -d - .086, .09, stone],
      ] as const) {
        if (entrance && f < 0) continue;
        if (!entrance) face.add(mat, archivolt(r, w, size), x, spring, f);
        for (const sign of [-1, 1]) face.box(mat, x + sign * (r + w / 2), (spring + sill) / 2,
          f + size / 2, w, spring - sill, size);
      }
      if (entrance) {
        face.box(shell, x, (spring + sill) / 2, -d / 2, radius * 2, spring - sill, d);
        face.plane(blind, x, (spring + sill) / 2, .035, radius * 2, spring - sill);
      } else {
        const glassHeight = spring + radius - sill;
        face.plane(glass, x, sill + glassHeight / 2, -d * .57, 2 * radius + .015, glassHeight + .015);
        face.box(bronze, x, (sill + spring) / 2, -d * .57 + .037, .046, spring - sill, .067);
        for (let j = 1; j <= 4; ++j)
          face.box(bronze, x, sill + j * (spring - sill) / 4, -d * .57 + .05, 2 * radius, .036, .078);
      }
      face.box(marble, x, sill - .055, .108, 2.73, .12, .216);
      for (const sign of [-1, 1]) {
        const u = x + sign * (pitch / 4 + .54), n = index * 2 + (sign > 0 ? 1 : 0);
        detail('pope', u, (spring + sill) / 2, .024, 1.69, spring - sill, n % 10);
        face.box(stone, u, sill + .043, .059, 1.70, .092, .16);
        face.box(marble, u, spring - .028, .059, 1.78, .093, .17);
        face.box(bronze, u, sill + .354, .315, .019, .804, .019);
      }

      const w = pitch - .55;
      face.box(ink, x, 7.58, .018, w + .32, 4.15, .052);
      if (entrance) detail(14 + i, x, 7.58, .076, w, 3.85);
      else face.plane(scenes[index], x, 7.58, .076, w, 3.85);
      for (const sign of [-1, 1]) {
        face.box(gilt, x + sign * (w / 2 + .018), 7.58, .086, .045, 3.93, .05);
        face.box(gilt, x, 7.58 + sign * 1.943, .086, w + .03, .043, .05);
      }
      face.add(titles, surface(1, 1, (u, v) => [(u - .5) * (w + .17), (v - .5) * .45, 0],
        [0, (13 - index) / 14, 1, 1 / 14]), x, 9.978, .093);
      if (entrance) {
        const u = Math.sign(x) * 4.385;
        face.box(ink, u, 2.58, 0, 4.08, 5.1, .066);
        face.box(plinth, u, .19, .096, 4.08, .38, .193);
        detail('drapery', u, 2.77, .085, 3.89, 4.71, 1);
      } else {
        face.box(ink, x, 2.59, 0, pitch, 5.16, .063);
        detail('drapery', x, 2.77, .085, pitch - .32, 4.71, (index + wall) % 2);
      }
    }
    for (let j = 0; j <= count; ++j) {
      const u = (j - count * .5) * pitch;
      face.box(stone, u, 9.52, .054, .46, 8.61, .108);
      detail('pilaster', u, 7.58, .114, .434, 3.95, 1);
      detail('pilaster', u, (sill + spring) / 2, .114, .434, spring - sill, 0);
      for (const sign of [-1, 1]) face.box(gilt, u + sign * .227, 9.52, .122, .026, 8.55, .054);
      for (const y of [5.52, 9.68, 10.47, spring]) face.box(marble, u, y, .117, .56, .146, .171);
      if (!entrance || j !== 1) {
        face.box(stone, u, 2.77, .064, .49, 4.7, .148);
        detail('pilaster', u, 2.77, .154, .467, 4.64, 2);
      }
    }
    if (entrance) {
      face.add(walls, surface(1, 1, (u, v) => [(u - .5) * (1.26 + 1.11 * v), 15.12 + v * 1.1, 0],
        register('zechariah')), 0, 0, .078);
    } else {
      course(plinth, .142, .284, .214);
      course(crimson, .318, .068, .184);
      course(stone, .402, .102, .223);
    }
    course(plinth, 5.178, .116, .185);
    course(stone, 5.302, .137, .235);
    course(crimson, 5.445, .167, .14);
    course(gilt, 5.54, .036, .182);
    course(stone, 9.698, .129, .144);
    course(marble, 10.228, .122, .188);
    course(plinth, 10.358, .133, .222);
    course(stone, 10.47, .101, .298);
    face.box(bronze, 0, sill + .755, .315, length, .025, .025);
    face.box(bronze, 0, sill + .312, .315, length, .012, .012);
  }
  const back = elevation(b, centre, north, 0);
  judgment(b, art.altar, walls);
  back.box(stone, 0, 2.504, .118, 12.84, .084, .142);
}

export function buildChapel(s: Studio, art: Frescoes) {
  const batch = new DressingBatch();
  masonry(s, batch);
  elevations(s, batch, art);
  paintedVault(batch, art.vault, s.high);
  furnish(batch, s, pierRelief(s.high));
  batch.finish(s.root, 'Cappella Sistina');
}
