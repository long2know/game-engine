import { readFractures, type Fracture } from '../../../engine/breakables';
import { createStudio, position } from '../art';
import type { Scenery } from '../districts';
import { boxClipper } from '../perspective';
import type { Ride } from '../ride';
import { buildFleet, vehicleView } from '../rome/traffic';
import { level } from '../route';
import type { CommonSurfaces } from '../surfaces';
import { buildDebris } from './debris';
import { buildPieces } from './pieces';
import { pieces, stageZ, starts } from './plan';
import { buildYard } from './yard';

export { starts };
export { backlotSound } from './foley';

export async function buildBacklot(art: CommonSurfaces, high: boolean, hdr: boolean) {
  const { studio, objects } = createStudio(high);
  const street = position(studio, [0, level.street, 0]), set = position(street, [0, 0, stageZ]);
  const ground = () => 0;
  buildYard(set, art);
  for (const { id, at, size, yaw } of pieces) set.solid(id, at, size, yaw);
  const dressing = buildPieces(set, art, pieces);
  const debris = buildDebris(set, pieces);
  const traffic = await buildFleet(street, art.street.image, ground, [
    { kind: 'hatch', x: 0, z: stageZ + 31, yaw: 0 },
  ]);
  const vehicles = await vehicleView(street, ground, hdr, traffic);
  const collision = JSON.stringify({
    version: 1, zone: 'backlot', rules: 'exploration', units: 'meters', poses: starts, entrance: starts[0].id, objects,
    terrain: { minX: -100, minZ: stageZ - 100, columns: 2, spacing: 200, heights: Array(4).fill(level.street) },
    parking: traffic.parking, scooter: { at: [-5.6, level.street, stageZ + 31], yaw: 0 },
    breakables: pieces.map(({ id, resistance, supports }) => ({ id, resistance, supports })),
  });
  let hits = new Map<string, Fracture>(), previous: readonly number[] | undefined, broken = 0;
  let crack: typeof pieces[number] | undefined;
  const test = boxClipper(), cars = traffic.clip;
  traffic.clip = (from, to, radius) => {
    let clear = cars(from, to, radius);
    for (const { id, at: [x, y, z], size: [w, h, d], yaw } of pieces) {
      if (hits.get(id)?.damage === 1) continue;
      clear = Math.min(clear, test(from, to, radius, x, level.street + y - h / 2, stageZ + z, yaw, w, h, d));
    }
    return clear;
  };
  const scenery: Scenery = {
    id: 'rome', root: studio.root, traffic, collision, mirrors: vehicles.mirrors,
    update(camera, _time, frame, reduced, ride) {
      vehicles.update(camera, frame, ride, reduced);
      if (frame) debris(hits, frame[0] + frame[11], !!reduced);
    },
  };
  function sync(frame: readonly number[]) {
    const last = previous;
    if (last && frame.length === last.length && frame.every((n, i) => n === last[i])) return false;
    hits = readFractures(pieces, frame);
    previous = frame;
    broken = 0;
    crack = undefined;
    let lastCrack = 0;
    for (const piece of pieces) {
      const hit = hits.get(piece.id);
      if (hit?.damage === 1) broken++;
      else if (hit && hit.tick > lastCrack) { lastCrack = hit.tick; crack = piece; }
    }
    return dressing(hits);
  }
  function hint(ride: Ride) {
    const vehicle = ride.car?.driving ? ride.car : ride.riding ? ride : undefined;
    if (vehicle?.damage?.wreckTick) return 'Vehicle disabled. Reset the set in the Guide.';
    if (ride.car?.busy) return 'Studi Aurora · Closed film set';
    if (!vehicle) {
      if (ride.car?.available) return 'Enter the car and drive straight through the red bay.';
      if (ride.canMount) return 'Ride straight ahead for the crate and shuttered storefront.';
      return broken ? 'Walk through the opening or find another breakaway panel.' : 'The car and bike are parked on the starting marks.';
    }
    if (crack && vehicle.speed === 0 && Math.hypot(vehicle.x - crack.at[0], vehicle.z - stageZ - crack.at[2]) < 4)
      return 'Cracked, but still solid. Reverse for another run.';
    if (vehicle.z < stageZ - 31) return 'Brake, then turn back to inspect the set. Choose New take to rebuild it.';
    if (vehicle.z < stageZ - 9) return 'The crates and timber fence also break away. Brake before the end wall.';
    return 'Drive through a bay. A gentle bump cracks it; a faster hit opens a path.';
  }
  return {
    scenery, sync, hint,
    get hits() { return hits; },
    get counter() { return `${broken} of ${pieces.length} pieces down`; },
  };
}

export type Backlot = Awaited<ReturnType<typeof buildBacklot>>;
