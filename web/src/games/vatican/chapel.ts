import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import type { Frescoes } from './fresco';
import { niches, returnWalls } from './chapel-figures';
import { furnish } from './chapel-furnishings';
import { arras, leading, pavement, pierRelief, scrolls } from './chapel-ornament';
import { bay, centre, half, north, painting, south, spring, surface } from './chapel-surfaces';
import { paintedVault } from './chapel-vault';

// North to south (west first): six 1.6:1 histories and five square prophet
// portraits per long wall. The paired lunettes crown the altar wall.
const sill = 10.58, impost = 13.81, radius = 1.05;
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
      b.box(shell, [ext, 9.1, north + bay * i], [.38, 18.2, .63]);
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
  const shell = s.finish('stone', '#b58a64'), marble = s.finish('marble'), stone = s.finish('stone');
  const gilt = s.finish('gold'), bronze = s.finish('bronze'), crimson = s.finish('granite');
  const ink = s.finish('paint', '#2e4149'), plinth = s.finish('granite', '#554035');
  const pope = niches(s.high), glass = leading(s.high), weave = arras(s.high);
  const fret = scrolls(s.high), returns = returnWalls(s.high);
  const scenes = art.sides.map((map, i) => painting(`Moses and Christ ${i + 1}`, map, .155));
  for (let wall = 0; wall < 3; ++wall) {
    const entrance = wall === 2;
    const face = entrance ? elevation(b, centre, south, Math.PI)
      : elevation(b, centre + (wall ? half : -half), mid, wall ? -Math.PI / 2 : Math.PI / 2);
    const count = entrance ? 2 : 6, pitch = entrance ? half : bay;
    const length = count * pitch, d = entrance ? returnDepth : depth;
    const course = (m: THREE.Material, y: number, h: number, front: number) =>
      face.box(m, 0, y, front * .5, length, h, front);
    const curtain = (x: number, w: number) => {
      const phase = Math.sin(3 * x + wall);
      const drape = surface(48, 8, (u, v) => {
        const folds = Math.sin(24 * Math.PI * u + (1 - v) * 2.4 * Math.cos(3 * Math.PI * u + phase));
        const sag = (.12 + (.19 + .055 * phase) * v) * Math.sin(Math.PI * u);
        return [(u - .5) * w, .53 + v * 4.58 - sag + .018 * folds, .113 + (.032 + v * .023) * folds];
      });
      face.add(weave, drape, x, 0, 0);
      for (const sign of [-1, 1]) {
        const boss = new THREE.CylinderGeometry(.069, .08, .08, 14).rotateX(Math.PI / 2);
        face.add(gilt, boss, x + sign * (w / 2 - .074), 5.08, .164);
      }
    };
    for (let i = 0; i < count; ++i) {
      const x = (i + .5 - count / 2) * pitch;
      const index = wall * 6 + (wall === 0 ? 5 - i : i);
      // The wall itself follows the opening, so that sunlight passes the
      // archivolt and mullions instead of hitting a wall behind the glass.
      const opening = new THREE.Shape();
      opening.moveTo(-pitch / 2, 0);
      opening.lineTo(-radius, 0);
      opening.absarc(0, impost - sill, radius, Math.PI, 0, true);
      opening.lineTo(radius, 0);
      opening.lineTo(pitch / 2, 0);
      opening.lineTo(pitch / 2, eaves - sill);
      opening.lineTo(-pitch / 2, eaves - sill);
      opening.closePath();
      face.add(shell, new THREE.ExtrudeGeometry(opening, { depth: d, curveSegments: 10, bevelEnabled: false }), x, sill, -d);
      for (const [r, w, f, size, mat] of [
        [1.035, .05, 0, .08, gilt], [1.085, .134, 0, .13, marble], [1.22, .054, 0, .096, bronze],
        [1.045, .16, -d - .086, .09, stone],
      ] as const) {
        if (entrance && f < 0) continue;
        face.add(mat, archivolt(r, w, size), x, impost, f);
        for (const sign of [-1, 1]) face.box(mat, x + sign * (r + w / 2), (impost + sill) / 2,
          f + size / 2, w, impost - sill, size);
      }
      const glassHeight = impost + radius - sill;
      face.plane(glass, x, sill + glassHeight / 2, -d * .57, 2 * radius + .015, glassHeight + .015);
      for (let j = -2; j <= 2; ++j) {
        const u = j * .349;
        const h = impost - sill + Math.sqrt(radius ** 2 - u ** 2);
        face.box(bronze, x + u, sill + h / 2, -d * .57 + .037, j ? .029 : .059, h, .067);
      }
      for (let j = 1; j <= 4; ++j)
        face.box(bronze, x, sill + j * (impost - sill) / 4, -d * .57 + .05, 2 * radius, .048, .078);
      face.box(marble, x, sill - .055, .108, 2.73, .12, .216);
      face.box(marble, x, 15, .078, .27, .35, .18);
      face.box(gilt, x, 15.02, .176, .108, .21, .029);
      for (const sign of [-1, 1]) {
        const u = x + sign * (pitch / 4 + .55), n = index * 2 + (sign > 0 ? 1 : 0);
        const portrait = surface(1, 1, (p, q) => [(p - .5) * 1.63, (q - .5) * 4.33, 0],
          [(n % 7) / 7, .75 - Math.floor(n / 7) / 4, 1 / 7, .25]);
        face.add(pope, portrait, u, 12.81, .023);
        face.box(stone, u, 10.71, .059, 1.68, .155, .16);
        face.box(gilt, u, 10.81, .066, 1.57, .036, .138);
      }

      const w = pitch - .55;
      face.box(ink, x, 7.58, .018, w + .32, 4.15, .052);
      if (entrance) {
        face.add(returns, surface(1, 1, (p, q) => [(p - .5) * w, (q - .5) * 3.85, 0],
          [0, i / 2, 1, .5]), x, 7.58, .076);
      } else face.plane(scenes[index % scenes.length], x, 7.58, .076, w, 3.85);
      for (const sign of [-1, 1]) {
        face.box(gilt, x + sign * (w / 2 + .018), 7.58, .086, .045, 3.93, .05);
        face.box(gilt, x, 7.58 + sign * 1.943, .086, w + .03, .043, .05);
      }
      const vine = new THREE.PlaneGeometry(.37, w + .17).rotateZ(-Math.PI / 2);
      face.add(fret, vine, x, 9.978, .093);
      if (entrance) {
        const u = Math.sign(x) * 4.385;
        face.box(ink, u, 2.58, 0, 4.08, 5.1, .066);
        face.box(plinth, u, .19, .096, 4.08, .38, .193);
        curtain(u, 3.89);
      } else {
        face.box(ink, x, 2.59, 0, pitch, 5.16, .063);
        for (const sign of [-1, 1]) curtain(x + sign * 1.588, 3.167);
      }
    }
    for (let j = 0; j <= count; ++j) {
      const u = (j - count * .5) * pitch;
      face.box(stone, u, 10.17, .054, .4, 9.88, .108);
      face.plane(fret, u, 7.58, .114, .335, 3.95);
      face.plane(fret, u, 12.77, .114, .275, 4.26);
      for (const sign of [-1, 1]) face.box(gilt, u + sign * .185, 10.15, .122, .03, 9.64, .054);
      for (const y of [5.52, 9.68, 10.47, 14.98]) face.box(marble, u, y, .117, .56, .146, .171);
      if (!entrance || j !== 1) {
        face.box(stone, u, 2.77, .064, .33, 4.7, .148);
        face.plane(fret, u, 2.77, .154, .26, 4.64);
      }
    }
    if (!entrance) {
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
    course(ink, 15.184, .118, .129);
    course(gilt, 15.263, .051, .165);
    course(stone, 15.34, .106, .219);
  }
  const back = elevation(b, centre, north, 0);
  // End the reproduction above its foreground candles and cross. The actual
  // furnishings stand in front of this wall and must have their own parallax.
  const h = spring - 2.53, y = spring - h * .5;
  const altar = surface(1, 1, (u, v) => [(u - .5) * 12.46, (v - .5) * h, 0], [0, .15, 1, .85]);
  back.box(ink, 0, y, .04, 12.82, h + .19, .081);
  back.add(painting('Altar wall', art.altar, .21), altar, 0, y, .113);
  for (const sign of [-1, 1]) {
    back.plane(fret, sign * 6.32, y, .143, .176, h + .16);
    back.box(gilt, sign * 6.246, y, .15, .047, h + .12, .061);
    back.box(gilt, 0, y + sign * (h / 2 + .02), .15, 12.52, .052, .061);
  }
}

export function buildChapel(s: Studio, art: Frescoes) {
  const batch = new DressingBatch();
  masonry(s, batch);
  elevations(s, batch, art);
  paintedVault(batch, s, art);
  furnish(batch, s, pierRelief(s.high));
  batch.finish(s.root, 'Cappella Sistina');
}
