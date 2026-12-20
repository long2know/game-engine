import * as THREE from 'three';
import type { Crowd } from '../crowd';
import { instances, type Placement } from '../furnishings-mesh';
import { Batch, carriage, type Kind } from './coach-build';
import { cabin } from './coach-cabin';
import { mechanisms } from './coach-drive';
import { finishes } from './coach-paint';
import { shell } from './coach-shell';

/** Local -Z is forward. Supply absolute door fraction and wheel travel in metres;
 * omit the headsign to keep the current destination. */
export function coach(kind: Kind, high: boolean, crowd: Crowd, boarding: readonly number[]) {
  const root = new THREE.Group(), c = carriage(kind, high), m = finishes(c);
  root.name = c.title;
  const signals = new Batch();
  shell(c, signals);
  const people = cabin(root, c, m.paint, crowd, boarding);
  const move = mechanisms(root, c, m);
  // Opposed driving cabs share one set of pressings and meet at the bellows.
  const cars: Placement[] = [{ at: [0, 0, 0], yaw: 0 }];
  if (!c.bus) cars.push({ at: [0, 0, c.next], yaw: Math.PI });
  instances(root, 'Cassa', c.body.geometry(), m.paint, cars);
  instances(root, 'Vetrate', c.panes.geometry(), m.glass, cars);
  instances(root, 'Luci e indicatori', c.lights.geometry(), m.light, cars);
  const lamps = new THREE.Mesh(signals.geometry(), m.light);
  lamps.name = 'Fari';
  root.add(lamps);
  function update(door: number, metres: number, headsign: string, seconds: number, eye: THREE.Vector3) {
    move(door, metres);
    m.headsign(headsign);
    people(seconds, eye);
  }
  return { root, update };
}
