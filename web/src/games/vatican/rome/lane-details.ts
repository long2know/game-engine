import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec3 } from '../../../scene';
import { position, type Studio } from '../art';
import { point, stem } from '../piazza-stone';
import type { Placement } from './furnishings-mesh';

function grate() {
  const lid = new THREE.Shape();
  lid.moveTo(-.235, -.185).lineTo(-.235, .185).lineTo(.235, .185).lineTo(.235, -.185);
  lid.closePath();
  for (const row of [-.082, .082]) for (let i = -3; i <= 3; i++) {
    const slot = new THREE.Path();
    slot.absarc(i * .058, row - .05, .014, Math.PI, 2 * Math.PI, false);
    slot.absarc(i * .058, row + .05, .014, 0, Math.PI, false);
    slot.closePath();
    lid.holes.push(slot);
  }
  return new THREE.ExtrudeGeometry(lid, {
    depth: .004, bevelThickness: .002, bevelSize: .002, bevelSegments: 1, curveSegments: 2,
  }).rotateX(-Math.PI / 2).translate(0, .003, 0);
}

export function buildLaneDetails(s: Studio, piers: readonly Placement[], ground: (x: number, z: number) => number) {
  if (!piers.length) return;
  const pier = (x: number, z: number) => piers.find(({ at }) => Math.hypot(at[0] - x, at[2] - z) < .35);
  const b = new DressingBatch(), lid = grate(), up = new THREE.Vector3(0, 1, 0);
  const iron = s.finish('bronze', '#686359').clone(), dark = s.finish('paint', '#191a19').clone();
  iron.userData.noShadow = dark.userData.noShadow = true;

  function drain(base: Placement | undefined, along = .16) {
    if (!base) return;
    const [x, , z] = point(base.at, base.yaw)(along, 0, .376);
    const at: Vec3 = [x, ground(x, z), z];
    const normal = new THREE.Vector3(ground(x - .2, z) - ground(x + .2, z), .4,
      ground(x, z - .2) - ground(x, z + .2)).normalize();
    const tilt = new THREE.Quaternion().setFromUnitVectors(up, normal)
      .multiply(new THREE.Quaternion().setFromAxisAngle(up, base.yaw));
    // Bury the frame in the setts; the dark seat shows through the slots.
    b.add(dark, new THREE.BoxGeometry(.494, .016, .394).translate(0, -.005, 0), at, tilt);
    b.add(iron, lid.clone(), at, tilt);
    for (const u of [-.21, .21]) for (const v of [-.16, .16])
      b.add(dark, new THREE.CylinderGeometry(.01, .012, .004, 6).translate(u, .009, v), at, tilt);
  }

  function bracket({ at: [x, , z], yaw }: Placement, height: number) {
    const p = point([x, ground(x, z) + height, z], yaw);
    b.box(iron, p(0, -.075, .157), [.106, .237, .038], 0, yaw);
    stem(b, iron, p(0, 0, .164), p(0, 0, .405), .018, .016);
    stem(b, iron, p(0, -.15, .164), p(0, 0, .372), .012);
    b.turned(iron, p(0, 0, .405), [0, 1, 0], [
      [.017, -.012], [.017, .018], [.043, .022], [.043, .036], [.028, .04],
      [.028, .069], [.043, .073], [.043, .087], [0, .087],
    ], 8);
    return new THREE.Vector3(...p(0, .054, .405));
  }

  function cable(from: Placement | undefined, to: Placement | undefined, start: number, end: number, sag: number) {
    if (!from || !to) return;
    const left = bracket(from, start), right = bracket(to, end);
    const control = left.clone().lerp(right, .5);
    control.y -= 2 * sag;
    const path = new THREE.QuadraticBezierCurve3(left, control, right);
    b.add(dark, new THREE.TubeGeometry(path, 18, .014, 6));
  }

  const near = pier(-190.6, 1062.6), far = pier(-190, 1100.9);
  drain(pier(-184.6, 1046.6), 5.5); // Street inlet beside the uninterrupted plinth.
  drain(near);
  drain(pier(-186.2, 1080));
  drain(far);
  drain(pier(-186.1, 1110.9));
  cable(near, pier(-185.4, 1063.3), 6.18, 5.89, .38);
  cable(far, pier(-186.1, 1095.4), 6.45, 6.81, .57);
  const { root } = position(s, [0, 0, 0]);
  root.userData.cameraIgnore = true;
  b.finish(root, 'Via dei Coronari / caditoie e cavi');
}
