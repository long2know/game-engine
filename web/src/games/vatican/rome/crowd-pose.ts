import * as THREE from 'three';
import { pivotFoot, sampleFooting, turnBank } from '../../../engine/footing';
import { solveTwoLink } from '../../../engine/locomotion';
import cast from './citizens.json';
import { caseRail, guideEdge, handPoint, phoneAngle, phoneCentre, shutterButton } from './figures-clothing-hands';
import { checkCall, driverPose, exchangeBeat, guideBeat, guideCentre, handleRoll, lookPhase,
  photoAim, speechBeat, ticketLift } from './figures-gait';
import { chest, head, pelvis, rowWidth, shadeOffset, sides, strapBuckle, type Joint } from './figures-mesh';
import type { FigurePose } from './figures';

type Rig = typeof cast.rigs[number];
const skull = cast.joints.indexOf('Bip01_Head'), spine = cast.joints.indexOf('Bip01_Spine2');
const hips = cast.joints.indexOf('Bip01_Pelvis');
const ribs = cast.joints.indexOf('Bip01_Spine1');
const upperBody = cast.joints.flatMap((name, index) => /Pelvis|Thigh|Calf|Foot|Toe/.test(name) ? [] : [index]);
const wheelThumb = [.59, .14, .23], wheelFingers = [1.33, .87, .42];
// Offsets in mm from the near (thumb) or far edge of the luggage rail.
// The first knuckle approaches the top; the last two curl underneath.
const casePads = [
  [[22, 2], [19, -6], [4, -18]],
  [[13, -15], [5, -12], [-19, -17]],
  [[24, -14], [5, -8], [-27, -18]],
  [[21, -12], [5, -6], [-23, -14]],
  [[12, -12], [6, -1], [-14, -12]],
];
// Middle joint, last joint and fingertip in the phone's frame (mm). The
// thumb comes round the screen side, the long fingers curl over the edge.
const handset = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), phoneAngle);
const unmount = new THREE.Matrix4().makeTranslation(handPoint().negate());
const receiver = handset.clone().invert();
const otherEdge = new THREE.Quaternion(0, 0, 1, 0).multiply(handset.clone().invert());
const wristOnPhone = new THREE.Vector3(.0295, .103, .091);
const support = new THREE.Vector3(.0295, -.103, .033);
const handScale = .888;
const photoScale = .683;
const cradleScale = .669;
function contacts(points: number[][][], pivot: THREE.Vector3, inverse: THREE.Quaternion, scale: number) {
  return points.map(finger => finger.map(v => new THREE.Vector3().fromArray(v).multiplyScalar(.001)
    .sub(pivot).divideScalar(scale).applyQuaternion(inverse)));
}
const pads = contacts([
  [[-11, 66, 42], [-19, 38, 23], [-14, 18, 13]],
  [[23, 25, 19], [15, 7, 17], [12, -12, 19]],
  [[21, 16, 32], [15.7, -5, 30], [12.7, -21, 32]],
  [[19, 18, 45], [14, 1, 44], [12, -14, 46]],
  [[19, 27, 58], [14, 14, 57], [12, 5, 59]],
], wristOnPhone, handset, handScale);

// Rotating the handset under a reading grip folds the short fingers back
// through the knuckles. Wrap the palm around the short edge instead. The
// supporting hand sits lower on the camera side, clear of the two lenses.
const cameraWrist = new THREE.Vector3(-.019, .131, .033);
const cameraGrip = new THREE.Quaternion().setFromEuler(new THREE.Euler(.73, -.052, .984, 'ZXY'));
const cameraInverse = cameraGrip.clone().invert();
const cradle = new THREE.Vector3(-.042, .113, .065);
const cradleGrip = new THREE.Quaternion().setFromEuler(new THREE.Euler(.281, -.205, 1.233, 'ZXY'));
const cradleInverse = cradleGrip.clone().invert();
const cameraSupport = new THREE.Quaternion(0, 0, 1, 0)
  .multiply(new THREE.Quaternion(cradleGrip.x, -cradleGrip.y, -cradleGrip.z, cradleGrip.w));
const callWrist = new THREE.Vector3(.036, .019, .111);
const callGrip = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.17, .17, -.04, 'ZXY'));
const callPads = contacts([
  [[9, 49, 58], [-11, 37, 35], [-12, 25, 31]],
  [[15, 11, 7], [12, 16, -12], [12, 23, -24]],
  [[14, -8, 12], [12, -6, -10], [11, -8, -25]],
  [[15, -24, 28], [12, -26, 9], [12, -30, -4]],
  [[11, -36, 46], [11, -37, 31], [10, -37, 19]],
], callWrist, callGrip.clone().invert(), handScale);
const ticketWrist = new THREE.Vector3(.156, -.081, -.033);
const ticketGrip = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, -Math.PI / 2 - .49, 'ZYX'))
  .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.54)));
const ticketPads = contacts([
  [[124, -25, -19], [89, -13, -14], [69, -11, -12]],
  [[68, -7, 18], [49, 4, 11], [31, 9, 8]],
  [[51, -24, 21], [29, -13, 13], [14, -10, 10.6]],
  [[45, -47, 24], [28, -35, 21], [16, -26, 14]],
  [[48, -67, 13], [34, -60, 9], [27, -57, -3]],
], ticketWrist, ticketGrip.clone().invert(), 1);
const shutterPads = contacts([
  [[-22, 101, 8], [-17, 76, 10], [-14, 57, 6]],
  [[20, 84, -32], [10, 72, -44], [0, 1000 * shutterButton.y, 1000 * shutterButton.z - 5]],
  [[25, 75, -12], [14, 62, -12], [11.8, 49, -9]],
  [[22, 71, 3], [14, 61, 2], [11, 48, 3]],
  [[21, 69, 20], [13, 62, 17], [11, 55, 19]],
], cameraWrist, cameraInverse, photoScale);
const cradlePads = contacts([
  [[-24, 88, 21], [-16, 69, 12], [-12, 51, 10]],
  [[21, 84, 8], [14, 73, 1], [11, 63, 2]],
  [[23, 79, 21], [14, 65, 15], [11, 54, 14]],
  [[20, 72, 35], [13, 63, 30], [11, 53, 27]],
  [[8, 69, 54], [1, 61, 47], [-9, 56, 46]],
], cradle, cradleInverse, cradleScale);
const arms = ['L', 'R'].map(side => {
  const index = (name: string) => cast.joints.indexOf(`Bip01_${side}_${name}`);
  return { hip: index('Thigh'), knee: index('Calf'), ankle: index('Foot'), toe: index('Toe0'),
    clavicle: index('Clavicle'), shoulder: index('UpperArm'), elbow: index('Forearm'), wrist: index('Hand'),
    fingers: Array.from({ length: 5 }, (_, i) => ['', '1', '2'].map(j => index(`Finger${i}${j}`))) };
});
const trunk = ['Spine', 'Spine1', 'Spine2', 'Neck', 'L_Clavicle', 'R_Clavicle'].map(name =>
  cast.joints.indexOf(`Bip01_${name}`));
const reverse = new THREE.Quaternion(0, 1, 0, 0);

// The control rig starts with both arms and legs pointing down. The
// skinned rigs have splayed hands, different shoulder heights and toe-in.
function controlBind(rig: Rig) {
  const down = new THREE.Vector3(0, -1, 0);
  const link = (from: number[], to: number[]) => new THREE.Quaternion()
    .setFromUnitVectors(new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize(), down)
    .premultiply(reverse);
  const { shoulder } = rig.arms[0];
  return {
    centre: [0, rig.legs[0].hip[1], 0], shoulders: [0, shoulder[1], shoulder[2]],
    limbs: rig.legs.map(({ hip, knee, ankle }, i) => {
      const { shoulder, elbow, wrist } = rig.arms[i];
      return { thigh: link(hip, knee), shin: link(knee, ankle), arm: link(shoulder, elbow), forearm: link(elbow, wrist) };
    }),
  };
}
const controls = new Map(cast.rigs.map(rig => [rig, controlBind(rig)]));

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
  const angles = new THREE.Euler(), screen = new THREE.Vector3(), scale = new THREE.Vector3();
  const holder = new THREE.Matrix4();
  const phoneAxis = new THREE.Quaternion();
  const cradlePivot = new THREE.Vector3(0, -.052, .026);
  const fingertip = new THREE.Vector3();
  const incline = new THREE.Quaternion(), shift = new THREE.Quaternion(), product = new THREE.Quaternion();
  let row = 0;

  function read(j: number, rest: number[], rotation: THREE.Quaternion, out: THREE.Vector3, offset = 0) {
    const start = row + j * 8;
    rotation.fromArray(data, start);
    const scale = 2 / rotation.lengthSq();
    dual.fromArray(data, start + 4).multiply(turn.copy(rotation).conjugate());
    delta.set(dual.x, dual.y, dual.z).multiplyScalar(scale);
    out.fromArray(rest, offset).applyQuaternion(rotation.normalize()).add(delta);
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

  const balance = new THREE.Vector3(), waist = new THREE.Vector3(), shoulders = new THREE.Vector3();
  function walkingFrame(rig: Rig) {
    const bind = controls.get(rig);
    if (!bind) throw new Error('Missing walking bind pose.');
    read(hips, bind.centre, real, waist);
    read(arms[0].shoulder, rig.arms[0].shoulder, real, shoulders);
    read(arms[1].shoulder, rig.arms[1].shoulder, real, point);
    shoulders.sub(point);
    point.addScaledVector(shoulders, .5);
  }

  // The two captured walks start on opposite feet. Use the approaching
  // ankle and loaded foot to turn the pelvis, keeping the actual sockets
  // attached when the stance leg takes the weight.
  function rollHips(rig: Rig, counter: number, support: number, moving: number) {
    read(hips, rig.legs[0].hip, real, point);
    axis.subVectors(point, waist).normalize();
    const ahead = .089 * counter - .028 * support;
    const high = .051 * support + .022 * counter;
    pole.set(1, high, ahead).normalize();
    turn.setFromUnitVectors(axis, pole);
    incline.identity().slerp(turn, .81 * moving);
    rotateChain(hips, hips, waist);
  }

  const heel = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tracks = arms.map(({ ankle }) => ({
    sole: new THREE.Vector3(), heading: new THREE.Quaternion(), tilt: new THREE.Quaternion(),
    ankle, anchor: new THREE.Vector3(), flat: new THREE.Quaternion(), lock: 0, rise: 0, yaw: 0, lift: 0,
  }));
  function stepTarget(i: number, p: FigurePose, world: THREE.Matrix4, shorten: number, curvature: number, drop: number) {
    const mark = row + cast.joints.length * 8 + i * 4;
    const track = tracks[i], { sole, heading, tilt } = track;
    heel.fromArray(data, mark);
    sole.copy(heel);
    sole.z = (heel.z + data[mark + 3]) * (1 - shorten);
    // Before landing, recover under the body rather than straightening
    // and holding the boot ahead of the knee. The correction has fallen
    // to zero by contact, so the planted track is unchanged.
    const flight = THREE.MathUtils.smoothstep(drop, .004, .033);
    sole.z *= 1 - .41 * shorten * flight;
    sole.y -= Math.min(1, 6 * shorten) * drop;
    // Bend each track about the same centre, including when calculating
    // leg reach. On a tight turn the outside shoe travels farther.
    const angle = sole.z * curvature;
    if (Math.abs(curvature) > .001) {
      const radius = 1 / curvature;
      sole.z = (radius - heel.x) * Math.sin(angle);
      sole.x = radius - (radius - heel.x) * Math.cos(angle);
    }
    heading.setFromAxisAngle(up, angle);
    if (track.lock) {
      sole.lerp(track.anchor, track.lock);
      real.fromArray(data, row + track.ankle * 8).normalize().invert();
      heading.slerp(track.flat.multiply(real), track.lock);
    }
    if (p.pivot) {
      pivotFoot(p.pivot, i === 1, track);
      heading.setFromAxisAngle(up, track.yaw);
      sole.applyQuaternion(heading);
      sole.y += .069 * track.lift;
    }
    if (p.ground) {
      track.rise = sampleFooting(world, sole.x, sole.z, p.ground, tilt);
      // Rotate around the pavement, not the ankle or the toe joint.
      delta.set(0, sole.y, 0).applyQuaternion(tilt);
      sole.set(sole.x + delta.x, track.rise + delta.y, sole.z + delta.z);
      heading.premultiply(tilt);
    } else {
      track.rise = 0;
      tilt.identity();
    }
  }
  function shiftWeight(rig: Rig, p: FigurePose, world: THREE.Matrix4, stance: number, spread: number,
    swingDrop: THREE.Vector2, shorten: number, curvature: number) {
    for (let i = 0; i < 2; i++) stepTarget(i, p, world, shorten, curvature, swingDrop.getComponent(i));
    const floor = .5 * (tracks[0].rise + tracks[1].rise);
    if (p.speed !== undefined || p.pivot || p.ground) {
      // A shorter stride needs a higher pelvis, not a permanently bent
      // stance knee. Limit the rise by whichever leg reaches full extension
      // first. The swinging knee can still lift independently.
      let lift = floor + .043 * Math.min(1, 16 * shorten);
      for (let i = 0; i < 2; i++) {
        const { hip, knee, ankle } = rig.legs[i], bone = arms[i];
        read(bone.hip, hip, upper, origin);
        read(bone.knee, knee, lower, elbow);
        read(bone.ankle, ankle, real, wrist);
        const span = origin.distanceTo(elbow) + wrist.distanceTo(elbow);
        const { sole, rise, heading } = tracks[i];
        heel.fromArray(data, row + cast.joints.length * 8 + 4 * i);
        wrist.sub(heel).applyQuaternion(heading).add(sole);
        read(hips, hip, real, goal);
        const dx = wrist.x - goal.x - balance.x;
        const dz = wrist.z - goal.z - balance.z;
        // A fixed reach deficit locks the supporting knee at one angle:
        // the pelvis solver cancels any weight shift applied before it.
        // Absorb the landing, then extend as the hip passes over the shoe.
        const { smoothstep } = THREE.MathUtils;
        const load = smoothstep(dz, .0, .068) * (1 - smoothstep(dz, .08, .162))
          * (1 - smoothstep(sole.y - rise, .067, .096));
        const reach = span - .00174 - .0069 * load;
        const height = Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz));
        const limit = height + wrist.y - goal.y - balance.y;
        const overlap = Math.max(0, 1 - Math.abs(limit - lift) / .008);
        lift = Math.min(lift, limit) - .002 * overlap * overlap;
      }
      balance.y += lift - Math.max(0, lift - floor) * Math.min(1, .43 * Math.abs(curvature));
    }
    // Solve toward the planted ankles, or shorten the moving step in
    // metres before re-solving the knee. Never scale the actual shoe.
    read(hips, rig.legs[0].hip, real, point);
    point.add(balance);
    write(hips, rig.legs[0].hip, real, point);
    for (let i = 0; i < 2; i++) {
      const leg = rig.legs[i], bone = arms[i], side = i ? -1 : 1;
      read(bone.hip, leg.hip, upper, origin);
      read(bone.knee, leg.knee, lower, elbow);
      read(bone.ankle, leg.ankle, real, wrist);
      // Keep the source shin direction for the correction below.
      const thigh = elbow.distanceTo(origin), shin = last.subVectors(wrist, elbow).length();
      const mark = row + cast.joints.length * 8 + i * 4;
      const { sole, heading } = tracks[i];
      heel.fromArray(data, mark);
      wrist.sub(heel).applyQuaternion(heading).add(sole);
      read(hips, leg.hip, aim, goal);
      pole.set(side * spread - .16 * stance, 0, 1);
      if (p.pivot) pole.applyAxisAngle(up, .59 * tracks[i].yaw);
      point.copy(wrist);
      if (!solveTwoLink(goal, wrist, pole, thigh, shin, bend, wrist)) sole.add(delta.subVectors(wrist, point));
      sole.toArray(data, mark);
      write(bone.ankle, leg.ankle, real.premultiply(heading), wrist);
      read(bone.toe, leg.ankle, real, point);
      point.sub(heel).applyQuaternion(heading).add(sole);
      write(bone.toe, leg.ankle, real.premultiply(heading), point);
      align(axis.subVectors(elbow, origin), pole.subVectors(bend, goal), upper);
      align(last, pole.subVectors(wrist, bend), lower);
      write(bone.hip, leg.hip, upper, goal);
      write(bone.knee, leg.knee, lower, bend);
    }
  }

  // Rotate the whole torso about the waist before solving held props.
  function settle(start: number, p: FigurePose, seed: number, seconds: number, moving: number, response: number, rig: Rig,
    cycle: number, strideScale: number, size: number, swingDrop: THREE.Vector2, world: THREE.Matrix4) {
    row = start;
    const seated = p.pose === 'sit';
    const weight = seated ? 1 : .53 * (1 - moving);
    const beat = seconds * (.45 + .22 * seed) + 39 * seed;
    const relax = .5 + .5 * Math.sin(49.7 * seed);
    const stride = 2 * Math.PI * cycle;
    const load = p.suitcase?.side ?? 0;
    const framing = p.gesture === 'photo' ? photoAim(seconds, seed, p.portrait) : 0;
    const checking = p.gesture === 'call' ? checkCall(seconds + seed * 41) : 0;
    const onCall = Number(p.gesture === 'call') - checking;
    const reading = p.gesture === 'ticket' ? ticketLift(seconds + 41 * seed) : 0;
    const map = p.companion?.map ? THREE.MathUtils.smoothstep(guideBeat(seconds - .28 * seed), -.39, .63) : 0;
    const slouch = p.gesture === 'lean' ? .44 : p.gesture === 'rest' ? .31 :
      p.companion?.map ? (p.gesture === 'point' ? .189 : .076) + .337 * map :
      p.gesture === 'read' || p.gesture === 'guide' ? .167 : p.gesture === 'fold' ? .046 : .013;
    const pivot = seated ? 0 : p.pivot ?? 0;
    const resting = !seated && p.speed === undefined && !pivot;
    const brisk = THREE.MathUtils.smoothstep(p.pace ?? p.speed ?? 0, .85, 1.52);
    const bank = THREE.MathUtils.clamp(turnBank(p.speed ?? 0, p.curvature ?? 0), -.31, .31);
    const stance = Math.sin(seed * 76);
    const transfer = resting ? Math.tanh(2.46 * Math.sin(beat + seed * 11)) : 0;
    let counter = 0, support = 0, pitch = 0, turnBack = 0, level = 0;
    balance.set(0, 0, 0);
    if (resting) {
      if (load) {
        // Let the arm take some of the bag's weight, then rock back
        // onto the free leg. The luggage and the two feet stay fixed.
        const lean = Math.sin(1.26 * (seconds + 41 * seed) - .51);
        balance.set(-.027 * load * lean, -.006 - .006 * relax, .035 * lean);
      } else balance.set(.062 * transfer, -.002 - .008 * relax, stance * .023);
    } else if (pivot) {
      // Step toward the new heading while the other leg takes the load.
      support = Math.sin(4 * Math.PI * pivot);
      balance.set(.045 * support, -.012 * support * support, 0);
    } else if (moving > 0) {
      walkingFrame(rig);
      pitch = Math.atan2(point.z - waist.z, point.y - waist.y);
      turnBack = Math.atan2(shoulders.z, shoulders.x);
      level = Math.atan2(shoulders.y, shoulders.x);
      const feet = start + cast.joints.length * 8;
      const advance = data[feet + 2] - data[feet + 6];
      counter = Math.tanh(2.46 * advance);
      support = Math.tanh(15 * (data[feet + 5] - data[feet + 1]));
      rollHips(rig, counter, support, moving);
      const over = (.036 - .006 * brisk) * support + .009 * counter + .14 * bank;
      balance.set(over - .69 * waist.x, 0, .012 - .68 * waist.z + .003 * Math.sin(2 * stride)).multiplyScalar(moving);
      counter *= moving;
      support *= moving;
    }
    if (!seated) {
      const spread = THREE.MathUtils.lerp(.17 + .42 * relax, .057 + .105 * relax, moving);
      shiftWeight(rig, p, world, transfer, spread, swingDrop, (1 - strideScale) * moving, (p.curvature ?? 0) * size);
    }
    const tilt = weight * (slouch + (seated ? .166 : resting ? .08 : .063) * relax + .034 * Math.sin(beat))
      + moving * (.042 - .86 * pitch + .013 * relax + .037 * brisk + .014 * Math.sin(2 * stride))
      + .024 * Math.abs(load) + (seated ? 0 : .083 * response) + .096 * reading + .118 * checking
      + (p.gesture === 'photo' ? .093 - .148 * framing : 0);
    const partner = p.companion;
    const bearing = partner ? Math.atan2(partner.x - p.x, p.z - partner.z) - p.yaw : 0;
    const corner = .375 * (p.curvature ?? 0);
    const follow = partner?.map ? .53 : seated ? .56 : .31 + moving * (.13 + .15 * Math.sin(beat));
    const yaw = .19 * corner - .23 * Math.sin(Math.PI * pivot) + weight * ((.38 - .29 * response) * stance + .09 * Math.sin(beat * .71))
      - follow * Math.sin(bearing) + (.094 + .041 * brisk) * counter + .73 * moving * turnBack - .016 * support
      + .19 * framing - .137 * reading + .139 * checking + .115 * map * stance;
    const lean = weight * ((seated ? .119 : .067) * Math.sin(26 * seed) + .026 * Math.cos(beat)) + (load ? .026 : .074) * transfer
      + load * (.053 + .055 * Math.sin(beat)) - (p.gesture === 'rest' ? .163 : 0)
      + moving * (.014 * Math.cos(stride) - .68 * level - .53 * bank) - .032 * support
      + .076 * response * stance + onCall * (.018 + .017 * Math.sin(beat * 2.93))
      + .074 * framing;
    incline.setFromEuler(angles.set(tilt, yaw, lean, 'YXZ'));
    const waistHeight = seated ? .616 : .995;
    delta.set(0, -waistHeight, 0).applyQuaternion(incline);
    delta.y += waistHeight;
    delta.add(balance);
    shift.set(delta.x / 2, delta.y / 2, delta.z / 2, 0).multiply(incline);
    for (const index of upperBody) rotate(index);
    const pivotOffset = start + cast.joints.length * 8 + 8;
    point.fromArray(data, pivotOffset).applyQuaternion(incline).add(delta).toArray(data, pivotOffset);
    if (moving || reading || onCall) {
      // The ribcage follows the hips with a delay. Turn about the lower
      // ribs, so the shoulder line can move without dragging the belt.
      const breath = Math.sin((1.39 + .39 * seed) * seconds + 17 * seed);
      const lift = moving * (.057 * counter - .046 * support);
      const twist = moving * (.094 * counter + .065 * support);
      read(ribs, rig.spine, real, origin);
      incline.setFromEuler(angles.set(.013 * breath + .034 * checking, twist - .132 * reading,
        lift + (.023 * breath - .041) * onCall, 'YXZ'));
      rotateChain(ribs, cast.joints.length - 1, origin);
      point.fromArray(data, pivotOffset).sub(origin).applyQuaternion(incline).add(origin).toArray(data, pivotOffset);
    }
    if (moving || onCall || checking || framing || reading) {
      // The collar rises on the swing side and rolls forward with the
      // opposite leg. A supported arm follows the prop rather than matching
      // the free shoulder. Do this before solving the elbows and wrists.
      for (let i = 0; i < 2; i++) {
        const side = i ? -1 : 1;
        const phone = i ? onCall : 0, screen = i ? checking : reading;
        const free = side * (1 - .74 * Math.max(phone, screen));
        const protract = free * (.083 * support - .109 * counter) + .124 * framing + .207 * screen + .078 * phone;
        const shrug = -free * (.073 * support + .068 * counter) + .103 * framing + .169 * phone
          + .061 * screen + .029 * moving * Math.sin(beat * 3.1 + side);
        collar(rig, i, side * protract, side * shrug);
      }
    }
    if (moving > 0) {
      waist.add(balance);
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        const carry = Math.sin(seed * 83 + side * 1.87);
        const flex = moving * (.184 + .32 * Math.max(0, carry) ** 2 + .093 * side * support);
        const step = data[start + cast.joints.length * 8 + i * 4 + 2];
        const free = !i && p.gesture === 'call';
        const sweep = moving * ((.32 + .34 * brisk + (free ? .73 : 0)) * step + .073 * Math.sin(beat + side))
          - (free ? .083 * support : 0);
        swing(rig, i, sweep, flex, beat);
        if (p.gesture !== 'read' && p.gesture !== 'guide' && !(i && p.gesture === 'call')) {
          const lag = moving * side * (.69 * counter + .51 * support);
          relaxHand(rig, i, lag, moving * (.11 + .09 * carry));
        }
      }
      if (partner && (p.gesture === 'chat' || p.gesture === 'listen')) {
        const across = Math.sin(bearing);
        const lift = p.gesture === 'chat' ? THREE.MathUtils.smoothstep(speechBeat(seconds + .33, seed), -.67, .43)
          : .81 * THREE.MathUtils.smoothstep(Math.cos(exchangeBeat(seconds, p, partner)), .27, .93);
        explain(rig, Number(across > 0), moving * lift * THREE.MathUtils.smoothstep(Math.abs(across), .13, .62), beat);
      }
    }
  }

  function rotate(index: number) {
    const at = row + 8 * index;
    real.fromArray(data, at);
    product.multiplyQuaternions(shift, real);
    real.premultiply(incline).toArray(data, at);
    dual.fromArray(data, at + 4).premultiply(incline);
    dual.set(dual.x + product.x, dual.y + product.y, dual.z + product.z, dual.w + product.w).toArray(data, at + 4);
  }

  function rotateChain(first: number, last: number, from: THREE.Vector3) {
    delta.copy(from).applyQuaternion(incline).sub(from).multiplyScalar(-.5);
    shift.set(delta.x, delta.y, delta.z, 0).multiply(incline);
    for (let j = first; j <= last; j++) rotate(j);
  }

  // Rotate about the actual inner end of the clavicle. Translate the
  // arm by the socket displacement, keeping its captured swing in world axes.
  function collar(rig: Rig, i: number, forward: number, up: number) {
    const arm = arms[i], bind = rig.arms[i];
    read(arm.clavicle, bind.clavicle, real, origin);
    read(arm.shoulder, bind.shoulder, upper, elbow);
    incline.setFromEuler(angles.set(0, -forward, up, 'YXZ'));
    real.premultiply(incline);
    write(arm.clavicle, bind.clavicle, real, origin);
    delta.subVectors(elbow, origin).applyQuaternion(incline).add(origin).sub(elbow).multiplyScalar(.5);
    shift.set(delta.x, delta.y, delta.z, 0);
    incline.identity();
    for (let joint = arm.shoulder; joint <= arm.fingers[4][2]; joint++) rotate(joint);
  }

  function jacketClearance(p: THREE.Vector3, side: number) {
    return -side * (p.x - waist.x) + 3.7 * (p.z - waist.z) ** 2 + .47 * Math.max(0, p.y - waist.y - .068);
  }

  // Let the wrist follow the swing and the fingers uncurl at different
  // rates. Keep the captured hand shape and all the phalanx lengths.
  function relaxHand(rig: Rig, i: number, lag: number, curl: number) {
    const arm = arms[i], bind = rig.arms[i];
    read(arm.wrist, bind.wrist, real, wrist);
    incline.setFromEuler(angles.set(-.139 * lag, .071 * lag, 0));
    grip.fromArray(bind.align).invert().premultiply(real).premultiply(incline);
    rotateChain(arm.wrist, arm.fingers[4][2], wrist);
    axis.set(0, 0, i ? -1 : 1).applyQuaternion(grip);
    for (let k = 1; k < 5; k++) {
      const chain = arm.fingers[k];
      read(chain[0], bind.fingers[k], real, point);
      incline.setFromAxisAngle(axis, (.37 + .24 * k) * curl + (.067 + .021 * k) * lag);
      rotateChain(chain[0], chain[2], point);
    }
  }

  // Interpolating two takes in model space puts a flexing elbow on the
  // chord between poses. Restore the lengths from shoulder to fingertips
  // using the blended rotations and the walking shoulder socket.
  function speakingArm(rig: Rig, i: number) {
    const arm = arms[i], bind = rig.arms[i];
    read(arm.clavicle, bind.shoulder, real, origin);
    upper.fromArray(data, row + 8 * arm.shoulder).normalize();
    write(arm.shoulder, bind.shoulder, upper, origin);
    elbow.fromArray(bind.elbow).sub(last.fromArray(bind.shoulder)).applyQuaternion(upper).add(origin);
    lower.fromArray(data, row + 8 * arm.elbow).normalize();
    write(arm.elbow, bind.elbow, lower, elbow);
    wrist.fromArray(bind.wrist).sub(last.fromArray(bind.elbow)).applyQuaternion(lower).add(elbow);
    grip.fromArray(data, row + 8 * arm.wrist).normalize();
    write(arm.wrist, bind.wrist, grip, wrist);
    for (let k = 0; k < 5; k++) {
      const joints = arm.fingers[k], rest = bind.fingers[k];
      last.fromArray(bind.wrist);
      at.copy(wrist);
      turn.copy(grip);
      for (let j = 0; j < joints.length; j++) {
        point.fromArray(rest, 3 * j);
        at.add(axis.subVectors(point, last).applyQuaternion(turn));
        last.copy(point);
        turn.fromArray(data, row + 8 * joints[j]).normalize();
        write(joints[j], rest, turn, at, 3 * j);
      }
    }
  }

  // The shoulder follows the opposite foot; a conversational gesture
  // interrupts the pendulum without detaching the hand from the elbow.
  function swing(rig: Rig, i: number, sweep: number, flex: number, beat: number) {
    const arm = arms[i], bind = rig.arms[i], side = i ? 1 : -1;
    read(arm.shoulder, bind.shoulder, real, origin);
    incline.setFromEuler(angles.set(sweep, 0, -side * .21 * Math.abs(sweep), 'YXZ'));
    rotateChain(arm.shoulder, arm.fingers[4][2], origin);
    read(arm.elbow, bind.elbow, real, elbow);
    incline.setFromEuler(angles.set(-flex, side * flex * .23,
      side * flex * (.17 + .09 * Math.sin(beat)), 'YXZ'));
    rotateChain(arm.elbow, arm.fingers[4][2], elbow);

    // The arm can clear the leg in the original take but swing inside
    // the jacket after retiming. Roll the entire chain, not just the palm.
    read(arm.wrist, bind.wrist, real, wrist);
    read(arm.fingers[2][0], bind.fingers[2], real, point);
    const width = Math.abs(bind.shoulder[0]) + .041;
    const push = width - Math.min(jacketClearance(wrist, side), jacketClearance(point, side));
    if (push > 0) {
      axis.subVectors(wrist, origin);
      pole.copy(axis);
      pole.x -= side * push;
      incline.setFromUnitVectors(axis.normalize(), pole.normalize());
      rotateChain(arm.shoulder, arm.fingers[4][2], origin);
    }
  }

  function bendPoint(first: number, second: number, minimum: number) {
    const d = axis.lengthSq();
    const along = .5 * (1 + (first - second) / d);
    pole.addScaledVector(axis, -axis.dot(pole) / d).normalize();
    bend.copy(origin).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(minimum, first - d * along * along)));
  }

  function reach(rig: Rig, i: number, fixed: boolean, relax = false, wristLimit = .47) {
    const arm = arms[i], bind = rig.arms[i];
    read(arm.shoulder, bind.shoulder, upper, origin);
    read(arm.elbow, bind.elbow, lower, elbow);
    read(arm.wrist, bind.wrist, real, wrist);
    axis.subVectors(goal, origin);
    const first = elbow.distanceToSquared(origin), second = wrist.distanceToSquared(elbow);
    if (!fixed) {
      axis.clampLength(0, Math.sqrt(first) + Math.sqrt(second) - .005);
      goal.copy(origin).add(axis);
    }
    bendPoint(first, second, .0004);
    align(axis.subVectors(elbow, origin), pole.subVectors(bend, origin), upper);
    align(axis.subVectors(wrist, elbow), pole.subVectors(goal, bend), lower);
    write(arm.shoulder, bind.shoulder, upper, origin);
    write(arm.elbow, bind.elbow, lower, bend);
    if (relax) {
      // Limit free wrist extension in the actual forearm frame. A turn
      // toward the speaker must not fold the palm back through the cuff.
      axis.set(0, -1, 0).applyQuaternion(grip);
      pole.subVectors(goal, bend).normalize();
      const angle = axis.angleTo(pole);
      if (angle > wristLimit) {
        turn.setFromUnitVectors(axis, pole);
        grip.premultiply(curl.identity().slerp(turn, 1 - wristLimit / angle));
      }
    }
    real.fromArray(bind.align).premultiply(grip);
    write(arm.wrist, bind.wrist, real, goal);
  }

  // The chair take crosses the legs and occasionally lifts one thigh.
  // Anchor the palms after the torso lean, not to the moving shoulders.
  function lap(rig: Rig, i: number, gesture: FigurePose['gesture'], seed: number) {
    const arm = arms[i], leg = rig.legs[i], side = i ? 1 : -1;
    const folded = gesture === 'fold' || gesture === 'listen';
    const lean = gesture === 'lean';
    read(arm.hip, leg.hip, real, goal);
    read(arm.knee, leg.knee, real, point);
    goal.lerp(point, lean ? .93 : folded ? .52 : .58 + .09 * Math.sin(47 * seed + side));
    const top = folded && (i === 0) === (seed < .5);
    const over = lean ? side * Math.sin(51 * seed) : 0;
    goal.y += (lean ? .126 + .017 * over : folded ? .12 : .129) + (top ? .041 : 0);
    goal.x = folded ? -.105 * side : goal.x - (lean ? -.032 : .018) * side;
    if (folded) goal.z += top ? .039 : .013;
    if (lean) goal.z += .036 * over;
    axis.set(folded ? -side : side * (lean ? -.52 - .25 * over : -.24), lean ? .56 + .33 * over : folded ? .05 : .218,
      folded ? -.39 : -1).normalize();
    delta.set(0, side, 0).addScaledVector(axis, -side * axis.y).normalize();
    pole.crossVectors(delta, axis);
    grip.setFromRotationMatrix(basis.makeBasis(delta, axis, pole));
    pole.set(-side * .29, -1, -.23);
    reach(rig, i, false);
    fingers(rig, i, side, false, false, lean ? .211 + .107 * over : .034);
  }

  // A seated visitor resting their cheek on the curled fingers. Measure
  // from the animated eye, so the palm follows a nod rather than the chair.
  function rest(rig: Rig) {
    read(skull, rig.head, real, origin);
    goal.set(.077, rig.eye[1] - .152, rig.eye[2] - .017).sub(delta.fromArray(rig.head))
      .applyQuaternion(real).add(origin);
    grip.setFromEuler(angles.set(-.19, .25, 3.01, 'YXZ')).premultiply(real);
    pole.set(.14, -.79, .62);
    reach(rig, 0, false);
    fingers(rig, 0, -1, false, false, .233);
  }

  function freeArm(rig: Rig, i: number, phase: number) {
    const side = i ? 1 : -1, arm = rig.arms[i];
    // Let the unloaded wrist hang from the moving shoulder. Clear the
    // jacket hem rather than pinning splayed fingers to the hip.
    read(arms[i].shoulder, arm.shoulder, real, goal);
    const relax = .5 + .5 * Math.sin(phase);
    const reachDown = arm.shoulder[1] - arm.wrist[1];
    const hook = THREE.MathUtils.smoothstep(Math.sin(phase * .72 + 3.1), -.34, .71);
    goal.x = -side * THREE.MathUtils.lerp(Math.max(.226, .038 - side * goal.x), .195, hook);
    goal.y -= reachDown * (1.39 + .092 * relax) - .13 * hook;
    goal.z += .132 - .072 * relax + .027 * Math.cos(phase) + .084 * hook;
    // Bind aligns the wrist to the -Z control rig. A free hand is in
    // the +Z clip frame: thumb forward, fingers curling toward the hip.
    grip.setFromEuler(angles.set(.13 - .09 * relax + .139 * hook,
      side * (.11 + .27 * hook), side * (.049 + .09 * hook), 'YXZ')).premultiply(reverse);
    pole.set(-side * (.25 + .39 * hook), -.46, -1);
    reach(rig, i, false, true);
    fingers(rig, i, side, false, false, .118 + .086 * relax + .057 * hook);
  }

  function listener(rig: Rig, i: number, seed: number, time: number) {
    const side = i ? 1 : -1, shoulder = rig.arms[0].shoulder;
    read(spine, shoulder, real, origin);
    const breath = .5 + .5 * Math.sin(time * 1.37);
    // Lean on one hip or fold a forearm across the middle. The
    // shoulder and elbow move with the speaker, not with the camera.
    const fold = seed > .5;
    goal.set(-shoulder[0] + side * (fold ? .017 : -.206),
      (fold ? -.251 : -.425) + .021 * breath, fold ? .244 : .161);
    goal.applyQuaternion(real).add(origin);
    if (fold) {
      axis.set(-side, -.094, -.123).normalize();
      delta.set(0, 0, side).addScaledVector(axis, -side * axis.z).normalize();
      grip.setFromRotationMatrix(basis.makeBasis(delta, axis, pole.crossVectors(delta, axis)));
    } else grip.setFromEuler(angles.set(.37, side * .41, side * .17, 'YXZ')).premultiply(reverse);
    grip.premultiply(real);
    pole.set(-side * .69, -1, fold ? .17 : -.48);
    reach(rig, i, false, true);
    fingers(rig, i, side, false, false, .087 + .059 * breath);
  }

  function carryPack(rig: Rig, side: number, time: number, target: (joint: Joint) => THREE.Matrix4) {
    const i = side > 0 ? 1 : 0;
    // Use the same two matrices and quantized seam weight as the webbing.
    point.fromArray(strapBuckle);
    point.x *= side;
    const weight = Math.round(255 * THREE.MathUtils.smoothstep(point.y, .096, .425)) / 255;
    goal.copy(point).applyMatrix4(target(pelvis));
    goal.lerp(point.applyMatrix4(target(chest)), weight);
    const adjust = Math.sin(1.29 * time);
    aim.setFromRotationMatrix(basis.extractRotation(pose)).normalize();
    axis.set(.847 * side, -.446, .351 + .058 * adjust).normalize();
    delta.set(0, 0, -side).addScaledVector(axis, side * axis.z).normalize();
    pole.crossVectors(delta, axis);
    grip.setFromRotationMatrix(basis.makeBasis(delta, axis, pole)).premultiply(aim);
    goal.sub(delta.set(-.027 * side, -.089, .003).applyQuaternion(grip));
    pole.set(side * .51, -1, -.32).applyQuaternion(aim);
    reach(rig, i, true);
    fingers(rig, i, side, false, false, .59 + .067 * adjust);
  }

  // Start and end in the original take. Blend rotations, then
  // rebuild the chain from the clavicle so the arm never telescopes.
  const pointing = arms[0], restArm = new Float32Array(8 * (pointing.fingers[4][2] - pointing.shoulder + 1));
  function blendArm(rig: Rig, side: number, weight: number) {
    if (weight >= 1) return;
    const start = row + 8 * arms[side].shoulder;
    for (let i = 0; i < restArm.length; i += 8)
      real.fromArray(restArm, i).normalize().slerp(turn.fromArray(data, start + i), weight).toArray(data, start + i);
    speakingArm(rig, side);
  }

  // Let an open palm lead the phrase, then return the hand to the
  // walking swing. The near arm changes sides on the return leg.
  function explain(rig: Rig, i: number, weight: number, beat: number) {
    if (!weight) return;
    const start = row + 8 * arms[i].shoulder;
    if (weight < 1) restArm.set(data.subarray(start, start + restArm.length));
    const side = i ? 1 : -1, emphasis = Math.sin(beat * 6.1);
    read(arms[i].shoulder, rig.arms[i].shoulder, real, origin);
    goal.set(-side * (.096 + .056 * Math.cos(beat * 3.9)), -.218 + .082 * emphasis, .315 + .044 * emphasis).add(origin);
    axis.set(side * .39, -.12 - .24 * emphasis, -1).normalize();
    delta.set(-.46, -side, 0).addScaledVector(axis, -delta.dot(axis)).normalize();
    grip.setFromRotationMatrix(basis.makeBasis(delta, axis, pole.crossVectors(delta, axis)));
    pole.set(-side * .37, -1, -.16);
    reach(rig, i, false, true, .58);
    fingers(rig, i, side, false, false, .189 - .094 * emphasis);
    blendArm(rig, i, weight);
  }

  function indicate(rig: Rig, reader: Pick<FigurePose, 'x' | 'y' | 'z' | 'yaw'>, seconds: number, time: number) {
    const phrase = guideBeat(seconds);
    const weight = THREE.MathUtils.smoothstep(phrase, -.91, -.01);
    if (!weight) return;
    const press = THREE.MathUtils.smoothstep(phrase, .16, .79);
    const start = row + 8 * pointing.shoulder;
    if (weight < 1) restArm.set(data.subarray(start, start + restArm.length));
    const arm = rig.arms[0], index = arm.fingers[1];
    read(arms[0].shoulder, arm.shoulder, real, origin);
    guideCentre(reader, seconds, goal).applyMatrix4(toLocal);
    goal.x += .032 * Math.sin(2.3 * time);
    goal.y += .051 + .052 * (1 - press);
    axis.subVectors(origin, goal);
    axis.y = .29 * Math.hypot(axis.x, axis.z);
    goal.addScaledVector(axis.normalize(), .089 * (1 - press));
    delta.set(.92 - .48 * press, -1, .07).addScaledVector(axis, -delta.dot(axis)).normalize();
    grip.setFromRotationMatrix(basis.makeBasis(delta, axis, pole.crossVectors(delta, axis)));
    fingertip.fromArray(index, 6);
    fingertip.add(delta.subVectors(fingertip, point.fromArray(index, 3)).setLength(.019));
    goal.sub(fingertip.sub(point.fromArray(arm.wrist)).applyQuaternion(aim.fromArray(arm.align)).applyQuaternion(grip));
    // Retract above the paper before blending back to the idle take.
    const retract = 1 - THREE.MathUtils.smoothstep(phrase, -.16, .49);
    goal.lerp(delta.set(.191, -.134, .179).add(origin), retract);
    pole.set(.73, -.67, -.17);
    reach(rig, 0, false, true, .717);
    fingers(rig, 0, -1, false, false, undefined, 0, press);
    blendArm(rig, 0, weight);
  }

  // Keep the controller's wheel and pedal contacts, not its limb lengths.
  // The steering rig supplies the bend planes for the seated body.
  function seatedChain(parent: number, root: number, hinge: number, from: number[], mid: number[], end: number[],
    clavicle?: number[]) {
    upper.fromArray(data, row + 8 * root).normalize();
    read(hinge, mid, lower, elbow);
    read(parent, from, real, origin);
    point.fromArray(mid);
    const first = point.distanceToSquared(last.fromArray(from));
    const second = point.distanceToSquared(last.fromArray(end));
    if (clavicle) {
      // A short arm reaches the far side of the wheel by bringing the
      // shoulder forward, pivoting at the collar rather than stretching.
      read(parent, clavicle, real, point);
      axis.subVectors(origin, point);
      pole.subVectors(goal, point);
      const angle = axis.angleTo(pole);
      const relaxed = Math.sqrt(first) + Math.sqrt(second) - .029;
      const limit = (axis.lengthSq() + pole.lengthSq() - relaxed * relaxed) / (2 * axis.length() * pole.length());
      const reach = Math.acos(THREE.MathUtils.clamp(limit, -1, 1));
      turn.setFromUnitVectors(last.copy(axis).normalize(), pole.normalize());
      incline.identity().slerp(turn, THREE.MathUtils.clamp(1 - reach / Math.max(.001, angle), 0, .71));
      origin.copy(axis).applyQuaternion(incline).add(point);
      write(parent, clavicle, real.premultiply(incline), point);
    }
    axis.subVectors(goal, origin);
    pole.subVectors(elbow, origin);
    bendPoint(first, second, 0);
    axis.fromArray(mid).sub(last.fromArray(from)).applyQuaternion(upper);
    align(axis, pole.subVectors(bend, origin), upper);
    axis.fromArray(end).sub(last.fromArray(mid)).applyQuaternion(lower);
    align(axis, pole.subVectors(goal, bend), lower);
    write(root, from, upper, origin);
    write(hinge, mid, lower, bend);
  }

  // Use the actual control targets, including chassis slope, rather than
  // placing a chair animation over the driver's seat. Keep the same skin
  // when the player opens the door and the occupant steps out.
  function driver(rig: Rig, p: FigurePose, target: (joint: Joint) => THREE.Matrix4) {
    const bind = controls.get(rig);
    if (!bind) throw new Error('Missing driver bind pose.');
    function match(joint: Joint, index: number, rest: number[], align = reverse) {
      goal.copy(joint.at).applyMatrix4(target(joint));
      grip.setFromRotationMatrix(basis.extractRotation(pose)).normalize();
      write(index, rest, real.multiplyQuaternions(grip, align), goal);
    }
    match(pelvis, hips, bind.centre);
    point.set(0, .479, 0).applyMatrix4(target(chest));
    real.setFromRotationMatrix(basis.extractRotation(pose)).normalize().multiply(reverse);
    for (const j of trunk) write(j, bind.shoulders, real, point);
    point.copy(head.at).applyMatrix4(target(head));
    real.setFromRotationMatrix(basis.extractRotation(pose)).normalize().multiply(reverse);
    delta.set(0, rig.eye[1] - .004, rig.eye[2] - .076).sub(origin.fromArray(rig.head)).applyQuaternion(real);
    point.sub(delta).toArray(data, row + cast.joints.length * 8 + 8);
    write(skull, rig.head, real, point);
    for (let i = 0; i < 2; i++) {
      const side = sides[i], j = arms[i], leg = rig.legs[i], arm = rig.arms[i], limb = bind.limbs[i];
      match(side.hip, j.hip, leg.hip, limb.thigh);
      match(side.knee, j.knee, leg.knee, limb.shin);
      match(side.ankle, j.ankle, leg.ankle);
      write(j.toe, leg.ankle, real, goal);
      if (p.pose === 'drive') seatedChain(hips, j.hip, j.knee, leg.hip, leg.knee, leg.ankle);
      point.copy(side.ankle.at);
      point.z -= .056;
      point.applyMatrix4(pose).toArray(data, row + cast.joints.length * 8 + 4 * i);
      match(side.shoulder, j.shoulder, arm.shoulder, limb.arm);
      match(side.elbow, j.elbow, arm.elbow, limb.forearm);
      match(side.hand, j.wrist, arm.wrist, turn.fromArray(arm.align));
      fingers(rig, i, side.s, false, p.pose === 'drive', p.pulled !== undefined ? .31 : .88);
      if (p.pose === 'drive') seatedChain(j.clavicle, j.shoulder, j.elbow, arm.shoulder, arm.elbow, arm.wrist, arm.clavicle);
    }
  }

  function direct(rig: Rig, p: FigurePose, world: THREE.Matrix4, start: number, source: Float32Array, instance: number,
    attention: number, side: number, phone: boolean, gaze: number, reading: boolean, seconds: number, strap: number,
    fit: Pick<typeof cast.actors[number], 'ear' | 'lapel'>, response: number, observer?: THREE.Vector3) {
    row = start;
    toLocal.copy(world).invert();
    function target(joint: Joint) {
      return pose.fromArray(source, instance * rowWidth * 4 + joint.index * 16).premultiply(toLocal);
    }
    if (driverPose(p)) driver(rig, p, target);
    const seed = data[gaze - 1], time = seconds + 41 * seed;
    const ticket = p.gesture === 'ticket', checking = p.gesture === 'call' ? checkCall(time) : 0;
    const raised = ticket ? ticketLift(time) : 0;
    if (ticket) {
      read(arms[0].shoulder, rig.arms[0].shoulder, real, screen);
      screen.add(delta.set(-.181 - .062 * raised, -.242 + .206 * raised + .027 * Math.sin(2.2 * time), .327 + .124 * raised));
    } else if (checking) {
      read(arms[1].shoulder, rig.arms[1].shoulder, real, screen);
      screen.add(delta.set(.09, -.122 + .025 * Math.sin(2.1 * time), .392));
    }
    read(skull, rig.head, real, origin);
    aim.setFromRotationMatrix(basis.extractRotation(target(head))).normalize().multiply(reverse);
    const companion = !phone && p.companion;
    const facePartner = .82 + .11 * THREE.MathUtils.smoothstep(p.speed ?? 0, .025, .68);
    real.slerp(aim, phone ? 1 : companion ? facePartner : .37 + .52 * attention);
    if (p.gesture === 'call') {
      const listening = (1 - checking) * THREE.MathUtils.smoothstep(Math.sin(1.13 * time), -.34, .76);
      real.multiply(turn.setFromEuler(angles.set(.048 + .054 * listening * Math.sin(4.5 * time),
        .13 * Math.cos(1.69 * time), .094 * (1 - checking) + .091 * listening, 'YXZ')));
    } else if (attention > 0 && !phone) {
      const phase = lookPhase(seconds, seed);
      const listen = THREE.MathUtils.smoothstep(Math.cos(phase + .87), .71, .994);
      const tilt = (.094 * Math.sin(37 * seed + time * .56) + .112 * listen * Math.cos(47 * seed)) * attention;
      const nod = THREE.MathUtils.smoothstep(Math.cos(phase - .29), .89, .998);
      // The eyes can stay on a listener without the whole head posing
      // square to them. Turn back slightly when the nod settles.
      const glance = .172 * Math.sin(31 * seed + .97 * time) + .18 * Math.cos(1.61 * time);
      real.multiply(turn.setFromEuler(angles.set(attention * (.174 * nod - .049), attention * glance,
        tilt + .094 * response * Math.sin(phase + 27 * seed), 'YXZ')));
    }
    if (ticket) {
      const ready = 1 - ticketLift(time - .42);
      const glance = ready * Math.sin(.94 * time - 2.08);
      real.multiply(turn.setFromEuler(angles.set(.153 * ready, -.42 * glance, -.058 * glance, 'YXZ')));
      data[gaze] -= .149 * glance;
    } else if (p.suitcase && !p.companion) {
      const load = p.suitcase.side;
      const stretch = THREE.MathUtils.smoothstep(Math.sin(.73 * time + 9 * seed), .16, .94);
      // A traveller checking a platform sign can also glance down at
      // the bag, but not in the middle of eye contact with a passer-by.
      const check = THREE.MathUtils.smoothstep(Math.sin(.84 * time + 7 * seed), .57, .99);
      const free = 1 - THREE.MathUtils.smoothstep(attention, .16, .71);
      real.multiply(turn.setFromEuler(angles.set(free * (.28 * check - .14 * stretch + .061 * Math.cos(time)),
        free * load * (.13 + .31 * Math.sin(1.03 * time) - .32 * check), load * .041, 'YXZ')));
      data[gaze + 1] += .17 * check * free;
    }
    if (phone || ticket || checking || companion || (observer && attention > 0)) {
      // Measure both sightlines from this face, not the gameplay rig's
      // nominal eye height. Resolve any residual head turn in the eyes.
      if (phone) {
        const hand = sides[1].hand;
        screen.fromArray(phoneCentre).add(hand.at).applyMatrix4(target(hand));
      } else if (companion) {
        const glance = companion.map ? THREE.MathUtils.smoothstep(guideBeat(seconds - .23 * seed), -.81, .07) : 0;
        let targetHeight = p.pose === 'sit' ? 1.25 : 1.59;
        if (p.portrait && companion.photographer !== undefined) {
          const distance = Math.hypot(companion.x - p.x, companion.z - p.z);
          targetHeight -= .37 * (1 - THREE.MathUtils.smoothstep(distance, 1.2, 2.4));
        }
        screen.set(companion.x, p.y + targetHeight, companion.z);
        if (companion.map) screen.lerp(guideCentre(companion.map, seconds, point), glance);
        screen.applyMatrix4(toLocal);
      } else if (observer && !ticket && !checking) screen.copy(observer).applyMatrix4(toLocal);
      let follow = THREE.MathUtils.smoothstep(attention, .14, .63);
      if (ticket) follow = THREE.MathUtils.smoothstep(raised, .14, .89);
      if (checking) follow = THREE.MathUtils.smoothstep(checking, .16, .94);
      if (phone) follow = reading && !p.companion ? THREE.MathUtils.smoothstep(data[gaze + 1], .054, .177) : 1;
      const lookingUp = p.gesture === 'guide' && p.companion ?
        THREE.MathUtils.smoothstep(-guideBeat(seconds - .21), .19, .84) : 0;
      if (lookingUp && p.companion) screen.lerp(point.set(p.companion.x, p.y + 1.59, p.companion.z)
        .applyMatrix4(toLocal), lookingUp);
      point.set(0, rig.eye[1], rig.eye[2]).sub(delta.fromArray(rig.head));
      delta.subVectors(screen, origin).applyQuaternion(turn.copy(real).conjugate()).sub(point);
      const yaw = Math.atan2(delta.x, delta.z), pitch = -Math.atan2(delta.y, Math.hypot(delta.x, delta.z));
      if (companion) {
        const walking = THREE.MathUtils.smoothstep(p.speed ?? 0, .025, .68);
        follow = 1 - THREE.MathUtils.smoothstep(Math.abs(yaw), .45 + .19 * walking, 1.26 + .47 * walking);
      }
      const turnHead = ticket || checking ? .68 : phone ? .55 : companion ? .52 :
        .41 + .46 * THREE.MathUtils.smoothstep(Math.abs(yaw), .19, .57);
      real.multiply(turn.setFromEuler(angles.set(turnHead * pitch * follow, turnHead * yaw * follow, 0, 'YXZ')));
      delta.subVectors(screen, origin).applyQuaternion(turn.copy(real).conjugate()).sub(point);
      const range = Math.max(.178, delta.z);
      const left = Math.atan2(delta.x - rig.eye[0], range), right = Math.atan2(delta.x + rig.eye[0], range);
      const azimuth = delta.z < .178 ? Math.atan2(delta.x, delta.z) : .5 * (left + right);
      data[gaze] = THREE.MathUtils.lerp(data[gaze], azimuth, follow);
      data[gaze + 1] = THREE.MathUtils.lerp(data[gaze + 1], -Math.atan2(delta.y, Math.hypot(delta.x, delta.z)), follow);
      data[gaze + 2] = THREE.MathUtils.lerp(data[gaze + 2], .5 * (right - left), follow);
    }
    data[gaze] = THREE.MathUtils.clamp(data[gaze], -.39, .39);
    data[gaze + 1] = THREE.MathUtils.clamp(data[gaze + 1], -.38, .59);
    write(skull, rig.head, real, origin);

    // Reuse the fitted frames and bags, not a second set of accessories.
    const base = instance * rowWidth * 4;
    const photo = p.gesture === 'photo';
    const margin = p.gesture === 'guide' ? guideEdge - .038 : 0;
    point.set(0, rig.eye[1] - .004, rig.eye[2] - .076).sub(delta.fromArray(rig.head)).applyQuaternion(real).add(origin);
    holder.compose(point, turn.copy(real).multiply(reverse), scale.setScalar(1)).multiply(head.inverse)
      .premultiply(world).toArray(source, base + head.index * 16);
    if (p.gesture === 'call') {
      // Anchor the speaker to the moving ear, not a wrist sampled from
      // the walk. The mouthpiece arcs forward as the passenger listens.
      const pitch = -.826 + .057 * Math.sin(time * 1.49);
      phoneAxis.multiplyQuaternions(real, turn.setFromEuler(angles.set(pitch, -.085, Math.PI, 'ZXY')));
      point.set(-fit.ear - .006, rig.eye[1] - .018, rig.eye[2] - .073).sub(delta.fromArray(rig.head))
        .applyQuaternion(real).add(origin).add(delta.set(0, 0, .053).applyQuaternion(phoneAxis));
      if (checking) {
        // Clear the cheek before turning the display towards the eyes.
        axis.set(-.23, -.63, .76).normalize();
        pole.set(0, -1, -.61).addScaledVector(axis, -pole.dot(axis)).normalize();
        delta.crossVectors(pole, axis);
        turn.setFromRotationMatrix(basis.makeBasis(axis, delta, pole));
        phoneAxis.slerp(turn, THREE.MathUtils.smoothstep(checking, .24, .96));
        point.lerp(screen, checking);
        point.x -= .132 * Math.sin(Math.PI * checking);
      }
      screen.copy(point);
      grip.multiplyQuaternions(phoneAxis, receiver);
      holder.compose(screen, grip, scale.setScalar(1)).multiply(unmount).premultiply(world)
        .toArray(source, base + sides[1].hand.index * 16);
      screen.toArray(data, gaze + 20);
      data[gaze + 23] = .038;
      turn.copy(phoneAxis).conjugate().toArray(data, gaze + 24);
      grip.multiplyQuaternions(phoneAxis, callGrip);
      goal.copy(callWrist).applyQuaternion(phoneAxis).add(screen);
      goal.toArray(data, gaze + 12);
      data[gaze + 15] = handScale;
      pole.set(-.17 - .41 * checking, -1, .51 - .72 * checking);
      reach(rig, 1, true);
      fingers(rig, 1, 1, callPads, false);
    }
    const shoulder = rig.arms[0].shoulder;
    read(spine, shoulder, real, origin);
    const width = shoulder[0] / .2;
    point.set(-shoulder[0], -.454, .016).applyQuaternion(real).add(origin);
    holder.compose(point, turn.copy(real).multiply(reverse), scale.set(.56 + .35 * width, 1, .32 + .705 * width))
      .premultiply(world).toArray(source, base + chest.index * 16);
    // The bag's lower strap follows the belt, not the counter-rotating shoulders.
    read(hips, shoulder, real, origin);
    point.set(-shoulder[0], -.454, .038).applyQuaternion(real).add(origin);
    holder.compose(point, turn.copy(real).multiply(reverse), scale.set(.56 + .34 * width, 1, .92))
      .premultiply(world).toArray(source, base + pelvis.index * 16);
    if (phone) {
      // Readers brace both sides. For photos the left hand cups the lower
      // corner and the right index finger works the shutter.
      grip.setFromRotationMatrix(basis.extractRotation(target(sides[1].hand))).normalize();
      phoneAxis.multiplyQuaternions(grip, handset);
      if (margin && p.companion) screen.fromArray(phoneCentre).add(sides[1].hand.at).applyMatrix4(pose);
      screen.toArray(data, gaze + 20);
      data[gaze + 23] = margin ? guideEdge : photo ? .077 : .038;
      turn.copy(phoneAxis).conjugate().toArray(data, gaze + 24);
      goal.copy(support);
      goal.y -= margin;
      if (photo) {
        // As the camera comes down, turn the wrist under the corner,
        // keeping the index pad live on the back and clear of both lenses.
        const relax = 1 - photoAim(seconds - .16, seed, p.portrait);
        turn.setFromEuler(angles.set(-.037 + .139 * relax + .022 * Math.sin(1.37 * time), 0, 0));
        goal.set(cradle.x, -cradle.y, cradle.z).sub(cradlePivot).applyQuaternion(turn).add(cradlePivot);
        goal.y += .0078 * relax;
        goal.z += .0041 * relax;
        grip.multiplyQuaternions(phoneAxis, turn).multiply(cameraSupport);
      } else grip.multiplyQuaternions(phoneAxis, otherEdge);
      goal.applyQuaternion(phoneAxis).add(screen);
      goal.toArray(data, gaze + 16);
      data[gaze + 19] = photo ? cradleScale : handScale;
      pole.set(.64, -1, -.17);
      reach(rig, 0, true);
      fingers(rig, 0, -1, photo ? cradlePads : pads, false, undefined, 0,
        photo ? 1 - photoAim(seconds - .29, seed, p.portrait) : reading && !margin ? tap(time + 2.1) : 0);
    } else if (p.pose === 'sit' && p.gesture !== 'table' && p.gesture !== 'call') {
      if (p.gesture === 'rest') rest(rig);
      else if (side !== -1) lap(rig, 0, p.gesture, seed);
      if (side !== 1) lap(rig, 1, p.gesture, seed);
    }
    if (ticket) {
      // The right hand stays on the roller. Centre the print in the
      // same frame the passenger looked at, then solve the left wrist.
      phoneAxis.setFromEuler(angles.set(1.13 - .49 * raised, .29 + .103 * Math.sin(1.5 * time), -.27 + .18 * raised, 'YXZ'));
      holder.compose(screen, phoneAxis, scale.setScalar(1)).multiply(sides[0].hand.inverse)
        .premultiply(world).toArray(source, base + sides[0].hand.index * 16);
      grip.multiplyQuaternions(phoneAxis, ticketGrip);
      goal.copy(ticketWrist).applyQuaternion(phoneAxis).add(screen);
      pole.set(.55, -1, -.21);
      reach(rig, 0, true);
      fingers(rig, 0, -1, ticketPads, false);
    } else if (strap) {
      const arm = Number(strap > 0), start = row + 8 * arms[arm].shoulder;
      // Pull the strap back up between calls. While walking, leave that
      // hand free to balance the weight of the backpack and phone.
      const hold = p.gesture === 'call' ? (1 - THREE.MathUtils.smoothstep(p.speed ?? 0, .14, .73)) * (1 - checking) : 1;
      if (hold > 0) {
        if (hold < 1) restArm.set(data.subarray(start, start + restArm.length));
        carryPack(rig, strap, time, target);
        blendArm(rig, arm, hold);
      }
    } else if (p.suitcase && (seed < .69 || p.yaw > 0)) freeArm(rig, side < 0 ? 1 : 0, time * .65);
    else if (!p.suitcase && p.pose === 'stand' && p.speed === undefined && p.gesture === 'listen')
      listener(rig, Math.sin(19 * seed) > 0 ? 1 : 0, seed, time);
    if (response && !strap && !p.gesture && p.speed === undefined && p.pose !== 'sit' && side !== 1 && !driverPose(p)) {
      // A brief hand to the lapel instead of a palm in the observer's
      // face. The other hand can stay on the luggage.
      const phase = lookPhase(seconds, seed);
      const open = THREE.MathUtils.smoothstep(Math.cos(34 * seed), .24, .81);
      const hello = THREE.MathUtils.smoothstep(Math.cos(phase / 3), .923, .987);
      acknowledge(rig, target(chest), open * hello * response, Math.sin(phase), fit.lapel, gaze + 12);
    }
    if (!side) return;
    if (p.gesture === 'point' && p.companion?.map) return indicate(rig, p.companion.map, seconds, time);

    const i = side < 0 ? 0 : 1, hand = sides[i];
    goal.copy(hand.hand.at).applyMatrix4(target(hand.hand));
    grip.setFromRotationMatrix(basis.extractRotation(pose)).normalize();
    if (phone) {
      phoneAxis.multiplyQuaternions(grip, handset);
      goal.copy(wristOnPhone);
      goal.y += margin;
      if (photo) {
        goal.copy(cameraWrist);
        grip.multiplyQuaternions(phoneAxis, cameraGrip);
      }
      goal.applyQuaternion(phoneAxis).add(screen);
      goal.toArray(data, gaze + 12);
      data[gaze + 15] = photo ? photoScale : handScale;
    }
    read(arms[i].shoulder, rig.arms[i].shoulder, upper, origin);
    pole.copy(hand.elbow.at).applyMatrix4(target(hand.elbow)).sub(origin);
    reach(rig, i, !!p.suitcase || phone);
    if (p.suitcase) {
      // Use the same prop slot as the reading grip. Negative extent
      // means a rounded rail along the local Z axis instead of a card.
      const { x, y, z, turn: angle = 0 } = p.suitcase;
      point.set(x, y, z).applyMatrix4(toLocal).toArray(data, gaze + 20);
      data[gaze + 23] = -.5 * caseRail.width;
      turn.setFromRotationMatrix(basis.extractRotation(world))
        .premultiply(aim.setFromAxisAngle(up, -angle)).toArray(data, gaze + 24);
      return suitcase(rig, i, p.suitcase, Math.sin(p.yaw) > 0 ? 1 : -1, time, raised, world);
    }
    const shutter = photo ? .0024 * (1 - photoAim(seconds, seed, p.portrait) * Math.max(0, Math.cos(time * 1.42)) ** 4) : 0;
    fingers(rig, i, side, photo ? shutterPads : phone && pads, false, undefined, shutter,
      p.gesture === 'guide' ? 0 : tap(time));
  }

  // Aim around the bar, carrying the full length of each phalanx into
  // the next pivot and preserving the spread along the handle.
  function suitcase(rig: Rig, i: number, handle: NonNullable<FigurePose['suitcase']>, forward: number, time: number,
    reading: number, world: THREE.Matrix4) {
    const { wrist, fingers } = rig.arms[i];
    const angle = handle.turn ?? 0;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const roll = angle ? forward * handleRoll(time) : 0;
    const sweep = Math.sin(roll), lift = Math.cos(roll);
    // Lay the hand obliquely across the roller. The index leads the
    // change of grip, the two middle fingers keep carrying the load.
    const adjust = Math.max(Math.sin(1.73 * time + .61), reading);
    const release = handle.turn ? THREE.MathUtils.smoothstep(adjust, .456, .709) : 0;
    const raise = handle.turn ? THREE.MathUtils.smoothstep(adjust, .617, .85) : 0;
    const layFlat = handle.turn ? THREE.MathUtils.smoothstep(adjust, .776, .98) : 0;
    const ease = handle.turn ? Math.sin(1.26 * time - .51) : 0;
    bend.set(sin, 0, cos).transformDirection(toLocal);
    for (let k = 0; k < fingers.length; k++) {
      const finger = fingers[k], side = k ? forward : -forward;
      // Keep the middle fingers loaded. An occasional release rolls
      // the outer fingers away from the bar at different times.
      const free = k === 1 && !handle.turn ? 1.41 * Math.max(0, Math.sin(1.63 * time)) ** 4 :
        k === 4 ? (handle.turn ? .21 + .93 * reading : .86) * Math.max(0, Math.cos(1.33 * time - 2.51 * reading)) ** 5 : 0;
      const extend = k === 1 ? release : 0;
      last.fromArray(wrist);
      at.copy(goal);
      turn.copy(real);
      for (let j = 0; j < 3; j++) {
        point.fromArray(finger, 3 * j);
        at.add(delta.subVectors(point, last).applyQuaternion(turn));
        last.copy(point);
        const [x, y] = casePads[k][j];
        // Lift clear of the corner before resting the index lengthwise
        // on the rail. Interpolating straight to the top crosses the grip.
        const rest = k === 1 ? layFlat : 0;
        const across = side * THREE.MathUtils.lerp(.5 * caseRail.width + .001 * x + (.002 + .008 * j) * free
          + (.007 + .019 * j) * extend, .026 - .011 * j, rest);
        const height = THREE.MathUtils.lerp((j ? -.5 : .5) * caseRail.height + .001 * y + .003 * free
          + (k === 1 ? (.032 + .016 * j) * raise : 0), .031 - .004 * j, rest);
        if (handle.turn && k > 1 && j === 2) {
          // Aim the last phalanx along the tangent to the rounded corner,
          // including the thickness of the pad. A fixed target either
          // buries the longer fingertips or leaves the short ones hanging.
          fingertip.copy(at).applyMatrix4(world);
          const r = caseRail.radius;
          const u = side * ((fingertip.x - handle.x) * cos - (fingertip.z - handle.z) * sin) - .5 * caseRail.width + r;
          const v = -fingertip.y + handle.y - .5 * caseRail.height + r;
          const pad = k === 4 ? .0076 : .0086;
          const angle = Math.atan2(v, u) + Math.acos(Math.min(1, (r + pad) / Math.hypot(u, v))) - .21 * free;
          const reach = .02 * side * Math.sin(angle);
          pole.set(-reach * cos, -.02 * Math.cos(angle), reach * sin).add(fingertip);
        } else {
          const radial = across * lift - height * sweep;
          pole.set(handle.x + radial * cos, handle.y + height * lift + across * sweep, handle.z - radial * sin);
        }
        pole.applyMatrix4(toLocal);
        axis.fromArray(finger, j === 2 ? 3 : 3 * (j + 1)).sub(point).applyQuaternion(real);
        if (j === 2) axis.negate();
        delta.subVectors(pole, at);
        const fan = (2.5 - k) * (.0017 - .001 * ease) + .0037 * ease;
        const splay = reading * (k === 2 ? -.004 : k === 4 ? .009 : 0) * (j ? .33 : 1);
        const spread = k ? fan + splay + (k === 4 ? .003 : -.003) * free - (.02 - .002 * j) * extend : 0;
        delta.addScaledVector(bend, axis.dot(bend) - delta.dot(bend) + spread * (i ? 1 : -1) * forward);
        curl.setFromUnitVectors(axis.normalize(), delta.normalize());
        turn.multiplyQuaternions(curl, real);
        write(arms[i].fingers[k][j], finger, turn, at, 3 * j);
      }
    }
  }

  function acknowledge(rig: Rig, frame: THREE.Matrix4, weight: number, phase: number, lapel: number, hand: number) {
    if (weight <= 0) return;
    const start = row + 8 * arms[1].shoulder;
    restArm.set(data.subarray(start, start + restArm.length));
    const rise = .021 * phase;
    const standoff = lapel + .112;
    goal.set(.194 - rise, .282 + rise, -standoff - .055 * (1 - weight)).add(chest.at).applyMatrix4(frame);
    aim.setFromRotationMatrix(basis.extractRotation(frame)).normalize();
    axis.set(.93, -.83 - .17 * phase, -.62).normalize();
    delta.set(-.26, 1.03, -1).addScaledVector(axis, -delta.dot(axis)).normalize();
    grip.setFromRotationMatrix(basis.makeBasis(delta, axis, pole.crossVectors(delta, axis))).premultiply(aim);
    pole.set(.97, -1, -.31).applyQuaternion(aim);
    reach(rig, 1, false, true, .89);
    fingers(rig, 1, 1, false, false, .253 + .084 * phase);
    blendArm(rig, 1, weight);
    // With no wrist scaling, its unused XYZ can carry the moving
    // knuckles so the lapel darkens as the hand comes to rest.
    read(arms[1].fingers[3][1], rig.arms[1].fingers[3], real, point, 3);
    point.toArray(data, hand);
  }

  function tap(t: number) {
    return Math.max(0, Math.sin(t * 1.37)) ** 4 * (.5 + .5 * Math.sin(t * 9.1));
  }

  function fingers(rig: Rig, i: number, side: number, phone: typeof pads | false, driving: boolean, rest?: number, lift = 0, press = 0) {
    const arm = arms[i], bind = rig.arms[i];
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
          pole.copy(phone[k][j]);
          if (phone !== ticketPads) pole.x *= side;
          if (lift && k === 1) {
            fingertip.set(.39, -.3, -.94).multiplyScalar(lift * (j + 1) / 3).applyQuaternion(cameraInverse);
            pole.add(fingertip);
          }
          if (press && phone === cradlePads) {
            // Unload the little finger, then the ring finger. Leave the
            // index pad and thumb braced while the phone tilts down.
            const loosen = (k === 4 ? press : k === 3 ? press * press : .0) * (j + 1) / 3;
            fingertip.set(.012 - .003 * j, .004 * (j - 1), .001 + .003 * j)
              .multiplyScalar(loosen).applyQuaternion(cradleInverse);
            fingertip.x *= side;
            pole.add(fingertip);
          } else if (phone === shutterPads && k > 1) {
            const rock = .5 + .5 * Math.sin(2.79 * press + 1.7 * k + 412 * lift);
            fingertip.set(.0011 * rock, .003 * (k - 3) - .003 * rock, .0026 * (3 - k) * rock)
              .multiplyScalar((j + 1) / 3).applyQuaternion(cameraInverse);
            pole.add(fingertip);
          } else if (press && k === 0 && j > 0) {
            fingertip.set(.0011 * side, -.006, -.011).multiplyScalar(press * j / 2)
              .applyQuaternion(phone === shutterPads ? cameraInverse : handset);
            pole.add(fingertip);
          }
          pole.applyQuaternion(grip).add(goal);
          axis.fromArray(finger, j === 2 ? 3 : (j + 1) * 3).sub(point).applyQuaternion(real);
          if (j === 2) axis.negate();
          align(axis, delta.subVectors(pole, at), curl.copy(real));
          write(arm.fingers[k][j], finger, curl, at, j * 3);
          continue;
        }
        at.add(delta.subVectors(point, last).applyQuaternion(turn));
        last.copy(point);
        const fold = driving ? (k ? wheelFingers : wheelThumb)[j] :
          rest !== undefined ? rest * (.47 + .23 * k) :
            k === 1 ? .109 + .119 * (1 - press) : k ? .16 + .044 * k + .14 * press : .107;
        turn.premultiply(curl.setFromAxisAngle(axis, fold));
        write(arm.fingers[k][j], finger, turn, at, j * 3);
      }
    }
  }

  // The skinned body has its own occlusion. Use the accessory rig's nine
  // spare spheres for the actual fingers on the phone or paper instead.
  function coverHands(rig: Rig, world: THREE.Matrix4, source: Float32Array, instance: number, grips: number, gesture: FigurePose['gesture']) {
    let slot = 4 * (instance * rowWidth + shadeOffset);
    function pad(hand: number, digit: number, joint: number) {
      const grip = grips + (hand ? 0 : 4);
      const chain = rig.arms[hand].fingers[digit];
      const size = gesture === 'ticket' ? 1 : data[grip + 3];
      read(arms[hand].fingers[digit][joint], chain, real, point, 3 * joint);
      axis.fromArray(chain, 6).sub(last.fromArray(chain, 3)).setLength(.009);
      point.add(axis.applyQuaternion(real)).lerp(wrist.fromArray(data, grip), 1 - size);
      point.applyMatrix4(world).toArray(source, slot);
      const radius = (digit === 0 ? .013 : .011) * size;
      source[slot + 3] = radius * radius;
      slot += 4;
    }
    const hand = Number(gesture !== 'ticket');
    for (let k = 1; k <= 4; k++) {
      pad(hand, k, 2);
      if (gesture === 'call' || gesture === 'ticket') pad(hand, k, 1);
      else pad(0, k, 2);
    }
    pad(hand, 0, 2);
  }
  return { settle, direct, coverHands, tracks };
}
