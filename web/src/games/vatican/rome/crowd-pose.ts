import * as THREE from 'three';
import cast from './citizens.json';
import { phoneAngle, phoneCentre } from './figures-clothing-hands';
import { chest, head, pelvis, rowWidth, sides, type Joint } from './figures-mesh';

type Rig = typeof cast.rigs[number];
const skull = cast.joints.indexOf('Bip01_Head'), spine = cast.joints.indexOf('Bip01_Spine2');
const hips = cast.joints.indexOf('Bip01_Pelvis');
const caseGrip = [.59, .14, .23], caseFingers = [1.33, .87, .42];
// Middle joint, last joint and fingertip in the phone's frame (mm). The
// thumb comes round the screen side, the long fingers curl over the edge.
const phoneFrame = new THREE.Matrix4().makeRotationX(phoneAngle).setPosition(...phoneCentre);
const pads = [
  [[6, 57, 34], [-14, 34, 8], [-14, 13, -5]],
  [[15, 6, -4], [13, -13, -19], [11, -30, -30]],
  [[15, -15, 15], [13, -36, 0], [-3, -45, -6]],
  [[14, -15, 30], [12, -34, 17], [-2, -44, 11]],
  [[13, -13, 51], [12, -29, 38], [1, -43, 31]],
].map(finger => finger.map(v => new THREE.Vector3().fromArray(v).multiplyScalar(.001).applyMatrix4(phoneFrame)));
const arms = ['L', 'R'].map(side => {
  const index = (name: string) => cast.joints.indexOf(`Bip01_${side}_${name}`);
  return { shoulder: index('UpperArm'), elbow: index('Forearm'), wrist: index('Hand'),
    fingers: Array.from({ length: 5 }, (_, i) => ['', '1', '2'].map(j => index(`Finger${i}${j}`))) };
});

// The clip owns the torso and feet. Transfer only the live constraints (gaze,
// pointing, phone and case grips) from the gameplay rig into the clip frame.
export function crowdPose(data: Float32Array) {
  const toLocal = new THREE.Matrix4(), pose = new THREE.Matrix4(), basis = new THREE.Matrix4();
  const delta = new THREE.Vector3(), axis = new THREE.Vector3(), pole = new THREE.Vector3();
  const dual = new THREE.Quaternion(), real = new THREE.Quaternion(), turn = new THREE.Quaternion();
  const grip = new THREE.Quaternion(), curl = new THREE.Quaternion(), aim = new THREE.Quaternion();
  const upper = new THREE.Quaternion(), lower = new THREE.Quaternion();
  const origin = new THREE.Vector3(), elbow = new THREE.Vector3(), wrist = new THREE.Vector3();
  const bend = new THREE.Vector3(), goal = new THREE.Vector3();
  const point = new THREE.Vector3(), at = new THREE.Vector3(), last = new THREE.Vector3();
  const reverse = new THREE.Quaternion(0, 1, 0, 0);
  const angles = new THREE.Euler(), screen = new THREE.Vector3(), scale = new THREE.Vector3();
  const holder = new THREE.Matrix4();
  let row = 0;

  function read(j: number, rest: number[], rotation: THREE.Quaternion, out: THREE.Vector3) {
    const start = row + j * 8;
    rotation.fromArray(data, start);
    const scale = 2 / rotation.lengthSq();
    dual.fromArray(data, start + 4).multiply(turn.copy(rotation).conjugate());
    delta.set(dual.x, dual.y, dual.z).multiplyScalar(scale);
    out.fromArray(rest).applyQuaternion(rotation.normalize()).add(delta);
  }

  function write(j: number, rest: number[], rotation: THREE.Quaternion, to: THREE.Vector3, offset = 0) {
    const start = row + j * 8;
    rotation.toArray(data, start);
    delta.fromArray(rest, offset).applyQuaternion(rotation).sub(to).multiplyScalar(-.5);
    dual.set(delta.x, delta.y, delta.z, 0).multiply(rotation).toArray(data, start + 4);
  }

  function align(from: THREE.Vector3, to: THREE.Vector3, rotation: THREE.Quaternion) {
    turn.setFromUnitVectors(from.normalize(), to.normalize());
    rotation.premultiply(turn);
  }

  return (rig: Rig, world: THREE.Matrix4, start: number, source: Float32Array, instance: number,
    attention: number, side: number, phone: boolean, suitcase: boolean, gaze: number, reading: boolean) => {
    row = start;
    toLocal.copy(world).invert();
    function target(joint: Joint) {
      return pose.fromArray(source, instance * rowWidth * 4 + joint.index * 16).premultiply(toLocal);
    }
    read(skull, rig.head, real, origin);
    aim.setFromRotationMatrix(basis.extractRotation(target(head))).normalize().multiply(reverse);
    real.slerp(aim, phone ? 1 : .39 + .61 * attention);
    if (phone) {
      // Different eye heights need different sightlines to the same phone.
      const hand = sides[1].hand;
      screen.fromArray(phoneCentre).add(hand.at).applyMatrix4(target(hand));
      const follow = reading ? THREE.MathUtils.smoothstep(data[gaze + 1], .054, .177) : 1;
      point.set(0, rig.eye[1], rig.eye[2]).sub(delta.fromArray(rig.head));
      delta.subVectors(screen, origin).applyQuaternion(turn.copy(real).conjugate()).sub(point);
      const yaw = Math.atan2(delta.x, delta.z), pitch = -Math.atan2(delta.y, Math.hypot(delta.x, delta.z));
      real.multiply(turn.setFromEuler(angles.set(.66 * pitch * follow, .64 * yaw * follow, 0, 'YXZ')));
      data[gaze] = THREE.MathUtils.lerp(data[gaze], .36 * yaw, follow);
      data[gaze + 1] = THREE.MathUtils.lerp(data[gaze + 1], .34 * pitch, follow);
    }
    write(skull, rig.head, real, origin);

    // Reuse the fitted frames and bags, not a second set of accessories.
    const base = instance * rowWidth * 4;
    point.set(0, rig.eye[1] - .004, rig.eye[2] - .076).sub(delta.fromArray(rig.head)).applyQuaternion(real).add(origin);
    holder.compose(point, turn.copy(real).multiply(reverse), scale.setScalar(1)).multiply(head.inverse)
      .premultiply(world).toArray(source, base + head.index * 16);
    const shoulder = rig.arms[0].shoulder;
    read(spine, shoulder, real, origin);
    const width = shoulder[0] / .2;
    point.set(-shoulder[0], -.441, .025).applyQuaternion(real).add(origin);
    holder.compose(point, turn.copy(real).multiply(reverse), scale.set(.59 + .35 * width, 1, .39 + .63 * width))
      .premultiply(world).toArray(source, base + chest.index * 16);
    // The bag's lower strap follows the belt, not the counter-rotating shoulders.
    read(hips, shoulder, real, origin);
    point.set(-shoulder[0], -.441, .054).applyQuaternion(real).add(origin);
    holder.compose(point, turn.copy(real).multiply(reverse), scale.set(.56 + .34 * width, 1, .92))
      .premultiply(world).toArray(source, base + pelvis.index * 16);
    if (!side) return;

    const i = side < 0 ? 0 : 1, arm = arms[i], bind = rig.arms[i], hand = sides[i];
    read(arm.shoulder, bind.shoulder, upper, origin);
    read(arm.elbow, bind.elbow, lower, elbow);
    read(arm.wrist, bind.wrist, real, wrist);
    goal.copy(hand.hand.at).applyMatrix4(target(hand.hand));
    grip.setFromRotationMatrix(basis.extractRotation(pose)).normalize();
    pole.copy(hand.elbow.at).applyMatrix4(target(hand.elbow)).sub(origin);
    axis.subVectors(goal, origin);
    const first = elbow.distanceToSquared(origin), second = wrist.distanceToSquared(elbow);
    if (!suitcase && !phone) {
      axis.clampLength(0, Math.sqrt(first) + Math.sqrt(second) - .005);
      goal.copy(origin).add(axis);
    }
    const d = axis.lengthSq();
    const along = .5 * (1 + (first - second) / d);
    pole.addScaledVector(axis, -axis.dot(pole) / d).normalize();
    bend.copy(origin).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(.0004, first - d * along * along)));
    align(axis.subVectors(elbow, origin), pole.subVectors(bend, origin), upper);
    align(axis.subVectors(wrist, elbow), pole.subVectors(goal, bend), lower);
    write(arm.shoulder, bind.shoulder, upper, origin);
    write(arm.elbow, bind.elbow, lower, bend);
    real.fromArray(bind.align).premultiply(grip);
    write(arm.wrist, bind.wrist, real, goal);
    axis.set(0, 0, -side).applyQuaternion(grip);
    for (let k = 0; k < 5; k++) {
      const finger = bind.fingers[k];
      turn.copy(real);
      last.fromArray(bind.wrist);
      at.copy(goal);
      for (let j = 0; j < 3; j++) {
        point.fromArray(finger, j * 3);
        if (phone) {
          if (!j) at.add(delta.subVectors(point, last).applyQuaternion(real));
          else at.copy(pole);
          pole.copy(pads[k][j]).applyQuaternion(grip).add(goal);
          axis.fromArray(finger, j === 2 ? 3 : (j + 1) * 3).sub(point).applyQuaternion(real);
          if (j === 2) axis.negate();
          align(axis, delta.subVectors(pole, at), curl.copy(real));
          write(arm.fingers[k][j], finger, curl, at, j * 3);
          continue;
        }
        at.add(delta.subVectors(point, last).applyQuaternion(turn));
        last.copy(point);
        const fold = suitcase ? (k ? caseFingers : caseGrip)[j] : k === 1 ? -.08 : .34;
        turn.premultiply(curl.setFromAxisAngle(axis, fold));
        write(arm.fingers[k][j], finger, turn, at, j * 3);
      }
    }
  };
}
