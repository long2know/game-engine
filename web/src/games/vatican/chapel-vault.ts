import type * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import { register } from './chapel-art';
import { apex, centre, half, north, painting, south, spring, surface } from './chapel-surfaces';

const lunetteRise = 3.06, segments = 32;

// The two arches on each short wall meet under the central prophet's plinth.
function endHeight(x: number) {
  const edge = Math.max(-.69, Math.abs(x) * 2 - 1);
  return spring + lunetteRise * Math.sqrt(1 - edge * edge);
}

export function paintedVault(b: DressingBatch, map: THREE.Texture, high: boolean) {
  // The fictive mouldings, ignudi and thrones are all part of the painting.
  // Keep a single skin, curving up over the windows and down at both ends.
  const shell = surface(high ? 64 : 48, 6 * segments, (u, v) => {
    const arc = 2 * u - 1, angle = arc * Math.PI / 2, x = Math.sin(angle);
    const barrel = spring + (apex - spring) * Math.cos(angle);
    const bay = 6 * v, f = bay - Math.floor(bay);
    const sail = lunetteRise * arc * arc * (4 * f * (1 - f)) ** (2.5 - 2 * Math.abs(arc));
    const end = Math.max(0, 1 - Math.min(bay, 6 - bay) / .86);
    const y = barrel + sail + (endHeight(x) - barrel) * end * end;
    return [centre + x * (half - .038), y, north + (south - north) * v];
  });
  b.add(painting('The Sistine Chapel ceiling', map, .29), shell);
}

// The lunettes are on the vertical walls, not the sloping spandrels. Crop
// around the real openings so the windows still light the room.
export function lunette(index: number, pitch: number, opening: number) {
  const [left, bottom, width, height] = register(index);
  const arch = surface(segments, 1, (u, v) => {
    const x = (u - .5) * pitch;
    const low = Math.sqrt(Math.max(0, opening ** 2 - x ** 2));
    const top = lunetteRise * Math.sqrt(4 * u * (1 - u));
    return [x, spring + (v ? top : low), 0];
  });
  const { position, uv } = arch.attributes;
  for (let i = 0; i < position.count; ++i)
    uv.setXY(i, left + width * uv.getX(i), bottom + height * (position.getY(i) - spring) / lunetteRise);
  return arch;
}

export function judgment(b: DressingBatch, map: THREE.Texture, details: THREE.Material) {
  // Only the lower middle of the reproduction is obscured by real candles.
  // A registered detail from the unobstructed WGA plate completes that strip.
  const bottom = 2.53, height = spring + lunetteRise - bottom, width = half - .025;
  const edge = 568 / 1920, trim = 33 / 2114, seam = 1 - 1735 / 2114;
  const split = bottom + height * (seam - trim) / (1 - trim);
  const main = painting('Altar wall', map, .17);
  const wall = surface(96, 1, (u, v) => {
    const x = 2 * u - 1;
    return [x * width, split + v * (endHeight(x) - split + .22), 0];
  });
  const { position, uv } = wall.attributes;
  for (let i = 0; i < position.count; ++i)
    uv.setY(i, trim + (1 - trim) * (position.getY(i) - bottom) / height);
  b.add(main, wall, [centre, 0, north + .113]);
  for (const left of [0, edge, 1 - edge]) {
    const patch = left === edge, w = patch ? 1 - 2 * edge : edge;
    b.add(patch ? details : main, surface(1, 1, (u, v) => [centre + (2 * (left + u * w) - 1) * width,
      bottom + v * (split - bottom), north + .113], patch ? register('foreground') : [left, trim, w, seam - trim]));
  }
}
