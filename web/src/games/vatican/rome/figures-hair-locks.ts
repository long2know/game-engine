import { Vector3 } from 'three';
import { type Pattern, turn } from './figures-mesh';

// Millimetres in head space, from the loose end back into the roots.
export type Guide = (t: number) => { p: Vector3; out: Vector3 };
interface Lock {
  width: number;
  lift: number;
  bend: number;
  turns: number;
  coil?: boolean;
}

const { sin, cos, PI } = Math;

export function lock(b: Pattern, at: Guide, phase: number, { width, lift, bend, turns, coil }: Lock) {
  const wisp = width < 3, fine = width < 14;
  const columns = wisp ? 1 : b.n(fine ? 2 : 3, 2, 0);
  const rows = b.n(turns > 1.2 ? 12 : coil ? 11 : turns > .92 ? 9 : wisp ? 6 : fine ? 7 : 8,
    coil || turns > 1.2 ? 6 : 4, 0);
  const guides = Array.from({ length: rows + 1 }, (_, j) => at(j / rows));
  const across = new Vector3(), along = new Vector3();
  function frame(points: ReturnType<Guide>[], j: number) {
    along.subVectors(points[Math.min(rows, j + 1)].p, points[Math.max(0, j - 1)].p).normalize();
    across.crossVectors(points[j].out, along).normalize();
  }
  // Bend the spine first, then take the cross sections perpendicular to
  // the *bent* tangent. Ringlets roll out of the plane as they turn.
  const path = guides.map(({ p, out }, j) => {
    frame(guides, j);
    const v = j / rows, a = phase + turns * turn * v, arch = sin(PI * v);
    const wave = bend * (.56 + .44 * arch) * (1 - v ** 4);
    const centre = p.clone().addScaledVector(across, wave * sin(a));
    if (coil) centre.addScaledVector(along, -.57 * wave * cos(a)).addScaledVector(out, 3 * arch * cos(a));
    return { p: centre, out };
  });
  const warmth = .046 * sin(3.7 * phase), tone = .96 + .14 * cos(1.7 * phase);
  let length = 0;
  b.grid('hair', columns, rows, (u, v, j) => {
    const { p, out } = path[j];
    if (!u) {
      if (j) length += p.distanceTo(path[j - 1].p);
      frame(path, j);
      out.crossVectors(along, across);
    }
    const arch = sin(PI * v), twist = sin(2 * phase + turns * turn * v);
    const taper = .025 + .975 * sin(PI * Math.min(.5, .89 * v)) ** 1.47 * (1 - .69 * v ** 4);
    const side = 2 * u - 1, ridge = wisp ? 1 : (1 - side * side) * (1 + .25 * side * twist);
    const x = .5 * side * width * taper;
    const roll = x * (wisp ? .46 : .1 * twist);
    const puff = coil ? 1 + .2 * cos(phase + turns * turn * v) : 1;
    const rise = wisp ? lift : Math.min(lift, 1.5 + width * .28);
    const h = rise * arch * ridge * puff + roll + (fine ? 1.4 : .45) * (1 - v) ** 3
      - 1.8 * v ** 4 - (fine ? 0 : .85);
    const light = tone * (.73 + .35 * ridge + .09 * arch - .18 * v ** 3);
    // Constant U down each column makes the strand grain follow the bend
    // and converge at the tip instead of sliding sideways as the lock thins.
    return [(p.x + across.x * x + out.x * h) * .001, (p.y + across.y * x + out.y * h) * .001,
      (p.z + across.z * x + out.z * h) * .001, [light * (1 + warmth), light, light * (1 - warmth)],
      [.16 * sin(phase) + .0005 * side * width, .001 * length + .1 * cos(phase)]];
  }, false);
}
