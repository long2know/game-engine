import * as THREE from 'three';
import { brush, createStudio } from '../../art';
import type { Scenery } from '../../districts';
import type { CommonSurfaces } from '../../surfaces';
import type { FigurePose } from '../figures';
import { buildFarm } from './farm';
import { buildGround } from './ground';
import { buildGroves } from './groves';
import { hoofprints } from './hoofprints';
import { createHorse } from './horse';
import { seatHeight } from './horse-mesh';
import { buildMeadow } from './meadow';
import { centre, extent, fence, height, horseSpawn, mud, starts, terrain, trailMap, trails, yards } from './plan';
import { locationName, readHorse, ridingHint, type HorseFrame } from './riding';

export { starts };
export const chorus = [
  { kind: 'birds', x: 22, z: 654 }, { kind: 'birds', x: -75, z: 533 },
  { kind: 'birds', x: 116, z: 546 }, { kind: 'birds', x: -93, z: 695 },
  { kind: 'pines', x: 8, z: 701 }, { kind: 'pines', x: 24, z: 602 },
  { kind: 'pines', x: -105, z: 578 }, { kind: 'pines', x: 107, z: 596 },
] as const;

export async function buildCountry(art: CommonSurfaces, high: boolean) {
  const { studio, objects } = createStudio(high);
  const field = trailMap(), marks = hoofprints(studio);
  const [wind] = await Promise.all([buildGroves(studio, field), buildGround(studio, field, marks.ripples)]);
  buildFarm(studio, art, height);
  const meadow = buildMeadow(high, height, field.cover, field.crop);
  const model = createHorse(high);
  const { root, seat, grips, stirrups } = model;
  root.position.fromArray(horseSpawn.at);
  studio.root.add(meadow.root, root);
  const scenery: Scenery = {
    id: 'rome', root: studio.root,
    collision: JSON.stringify({
      version: 1, zone: 'country', rules: 'exploration', units: 'meters', poses: starts, entrance: starts[0].id,
      terrain, objects, horse: horseSpawn,
    }),
    update(camera, seconds, _frame, reduced) {
      wind(reduced ? 0 : seconds);
      meadow.update(camera.position, root.position, seconds, !!reduced);
    },
  };

  const rider: FigurePose = { id: 0, player: true, x: 0, y: 0, z: 0, yaw: 0, saddle: { seat, grips, stirrups } };
  let state: HorseFrame;
  function sync(frame: readonly number[]) { state = readHorse(frame); }
  function pose(camera: THREE.PerspectiveCamera, seconds: number, reduced: boolean, bodyMotion: boolean) {
    const { x, y, z, yaw, pitch, turn, speed, distance, riding } = state;
    const u = .41 * Math.cos(yaw), v = .41 * Math.sin(yaw);
    const roll = Math.atan2(height(x + u, z + v) - height(x - u, z - v), .82);
    root.position.set(x, y, z);
    root.rotation.set(pitch, -yaw, roll, 'YXZ');
    model.update(reduced ? 0 : seconds, distance, speed, turn, riding, height);
    marks.update(root, model.hooves, state, seconds, reduced);
    if (!riding) return;
    Object.assign(rider, { x, y, z, yaw, pitch, lean: roll, speed, distance, steer: turn });
    // Keep the eyes forward of the collar. Let the rider absorb some of the
    // saddle travel instead of attaching the camera directly to the horse.
    const rise = bodyMotion ? .48 * (seat.y - seatHeight) : 0;
    camera.position.set(bodyMotion ? seat.x : 0, 2.36 + rise, (bodyMotion ? seat.z : 0) - .18).applyMatrix4(root.matrix);
    if (!reduced) {
      camera.rotation.x += .57 * pitch;
      if (bodyMotion) camera.rotation.z = .26 * roll - .049 * turn * THREE.MathUtils.smoothstep(speed, 1, 10);
    }
    return rider;
  }
  function drawMap(canvas: HTMLCanvasElement, x: number, z: number, yaw: number) {
    const g = brush(canvas);
    g.save();
    const k = canvas.width / (2 * extent);
    g.setTransform(k, 0, 0, k, extent * k, (extent - centre) * k);
    g.fillStyle = '#22382f';
    g.fillRect(-extent, centre - extent, extent * 2, extent * 2);
    for (let i = -fence; i < fence; i += 2) for (let j = centre - fence; j < centre + fence; j += 2) {
      g.fillStyle = field.crop(i, j) > .5 ? '#8d7949' : `hsl(88 17% ${25 + 1.34 * height(i, j)}%)`;
      g.fillRect(i, j, 2, 2);
    }
    for (const path of trails) {
      g.beginPath();
      for (const p of path) g.lineTo(p.x, p.z);
      g.strokeStyle = '#efce8e';
      g.lineWidth = 3;
      g.stroke();
    }
    for (const { x, z, rx, rz, yaw } of mud) {
      g.beginPath();
      g.ellipse(x, z, rx, rz, yaw, 0, Math.PI * 2);
      g.fillStyle = '#593321';
      g.fill();
    }
    g.fillStyle = '#cf875f';
    for (const yard of yards)
      g.fillRect(yard.x - yard.halfX, yard.z - yard.halfZ, yard.halfX * 2, yard.halfZ * 2);
    g.font = '16px Georgia, serif';
    g.fillStyle = '#fff4cf';
    g.fillText('Stables', -84, 711);
    g.fillText('Casale', 53, 611);
    g.fillText('Poggio Alto', -39, 485);
    if (!state.riding) {
      g.beginPath();
      g.arc(state.x, state.z, 6, 0, Math.PI * 2);
      g.fillStyle = '#e98850';
      g.fill();
    }
    g.translate(x, z);
    g.rotate(yaw);
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(8, 7);
    g.lineTo(0, 4);
    g.lineTo(-8, 7);
    g.closePath();
    g.fillStyle = '#b9ffde';
    g.strokeStyle = '#18211f';
    g.stroke();
    g.fill();
    g.restore();
  }
  function reset() {
    marks.clear();
    model.reset();
  }
  return { scenery, pose, sync, reset, marks, drawMap, locationName, ridingHint, get horse() { return state; } };
}

export type Country = Awaited<ReturnType<typeof buildCountry>>;
