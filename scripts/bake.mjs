import { spawnSync } from 'node:child_process';
import {
  bathWindows, baths, fixtures, gallery, galleryWindows, heritageGrids, heritageParts, heritageRooms, lampCenters, link,
  pool, southWindows, wash, washWindows,
} from '../web/src/games/lock-nine/heritage-layout.ts';

const rooms = { gallery, baths, wash, link };
const objects = heritageParts();
for (const [name, room] of Object.entries({ gallery, baths })) {
  // Close the two curved vaults with a coarse ceiling for diffuse transport only.
  objects.push({ id: `${name}-vault`, material: 'plaster',
    at: [0, room.height, (room.near + room.far) / 2], size: [room.right - room.left, .16, room.far - room.near] });
}
objects.push({ id: 'pool-return', material: 'water',
  at: [(pool.left + pool.right) / 2, pool.water - .01, (pool.near + pool.far) / 2],
  size: [pool.right - pool.left, .02, pool.far - pool.near] });

function windows(wall, sources, { x, z }) {
  return sources.map(({ center, width, bottom, top, rise }, i) => ({
    id: `${wall}-${i}`,
    at: [x ?? center, (bottom + top) / 2, z ?? center],
    halfU: z !== undefined ? [width / 2, 0, 0] : [0, 0, -Math.sign(x) * width / 2],
    halfV: [0, (top - bottom) / 2, 0], rise,
  }));
}

const heritage = {
  objects,
  openings: [
    ...windows('gallery-east', galleryWindows, { x: gallery.right + .18 }),
    ...windows('bath-east', bathWindows, { x: baths.right + .18 }),
    ...windows('bath-south', southWindows, { z: baths.far + .18 }),
    ...windows('wash-west', washWindows, { x: wash.left - .18 }),
  ],
  lamps: Object.keys(fixtures).flatMap(room =>
    lampCenters(room).map(at => ({ at, tint: fixtures[room].tint }))),
  grids: heritageRooms.map(room => heritageGrids[room]),
  bounds: Object.values(rooms).map(r => ({ min: [r.left, -.16, r.near], max: [r.right, r.height, r.far] })),
  // Average linear reflectance, not a second application of the detailed surface color.
  albedo: {
    limestone: [.55, .44, .29], plaster: [.62, .54, .40], terrazzo: [.51, .44, .33],
    teal: [.07, .23, .21], ivory: [.65, .64, .5], pedestal: [.40, .31, .21], water: [.06, .27, .29],
  },
};
const result = spawnSync('dotnet', ['run', '--project', 'src/Bake', '-c', 'Release', '--', '--with-heritage',
  ...process.argv.slice(2)], { stdio: ['pipe', 'inherit', 'inherit'], input: JSON.stringify(heritage) });
if (result.error) throw result.error;
if (result.signal) throw new Error(`Bake terminated by ${result.signal}`);
process.exitCode = result.status;
