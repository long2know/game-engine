import * as THREE from 'three';
import { pivotFoot, sampleFooting, sampleStride, turnBank } from '../../../engine/footing';
import { sampleBlink, sampleBreath, type Breath } from '../../../engine/living-body';
import { solveTwoLink } from '../../../engine/locomotion';
import { fitSteps } from '../../../engine/walking-path';
import { barPivot, barYaw, gripRake, handleGrip } from '../ride';
import type { FigurePose } from './figures';
import type { Outfit } from './figures-clothes';
import { knuckles, phoneAngle, phoneCentre, wheelFrame, wheelWrist } from './figures-clothing-hands';
import { chest, detailOffset, expressionOffset, eyes, gazeOffset, head, type Joint, paletteOffset, pelvis, rowWidth, shadeOffset, sides, turn } from './figures-mesh';

export function driverPose(p: FigurePose) {
  return p.pose === 'drive' || p.pulled !== undefined || !!p.formerDriver;
}

export function figureBreath(p: FigurePose, seconds: number, seed: number, out: Breath) {
  const onFoot = !p.saddle && !p.zombie && (!p.pose || p.pose === 'stand');
  const effort = p.effort ?? (onFoot ? Math.abs(p.speed ?? 0) / 4 : 0);
  return sampleBreath(seconds, seed, onFoot ? p.distance ?? 0 : 0, effort, out);
}

const { cos, sin, PI } = Math;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const sole = .087;
const screen = new THREE.Vector3(.086, -.729, -.71).normalize();
const bottom = new THREE.Vector3().crossVectors(screen, new THREE.Vector3(.97, -.09, .16)).normalize();
const gripTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -phoneAngle);
const phoneGrip = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  screen, new THREE.Vector3().crossVectors(bottom, screen), bottom)).multiply(gripTilt);
const mapGrip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.36).multiply(phoneGrip);
const portraitGrip = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0))).multiply(gripTilt);
const grips = sides.map(({ s }) => {
  const { base, axis } = handleGrip(s);
  return new THREE.Vector3(...base).addScaledVector(new THREE.Vector3(...axis).normalize(), .099);
});
// Telescopic suitcase grips run along local Z. In the train, passengers
// approach the bar from the opposite side to those on the platform.
const luggage = sides.map(({ s }) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, s, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -s))));

export function photoPhase(seconds: number, seed: number, portrait?: FigurePose['portrait']) {
  if (portrait) {
    const { leg, phase, hold } = portrait;
    // One exposure after the subject has arrived and turned to face us.
    const left = 2 * leg - (seconds + phase * leg) % (2 * leg);
    return (turn + 4.61 - 4.97 * clamp((left - .06) / (hold - .86), 0, 1)) % turn;
  }
  return (.62 + .39 * seed) * (seconds + 41 * seed) % turn;
}

export function photoAim(seconds: number, seed: number, portrait?: FigurePose['portrait']) {
  return smoothstep(sin(photoPhase(seconds, seed, portrait)), -.16, .63);
}

export function speechBeat(seconds: number, seed: number) {
  return sin((1.37 + .81 * seed) * (seconds + 37 * seed));
}

export function lookPhase(seconds: number, seed: number) {
  return (.84 + .34 * seed) * (seconds + 41 * seed) + 7 * seed;
}

export function handleRoll(time: number) {
  return .093 + .123 * sin(1.26 * time - .51);
}

export function ticketLift(time: number) {
  return smoothstep(sin(time * .83), -.56, .66);
}

export function checkCall(time: number) {
  return smoothstep(cos(.533 * time), .64, .956);
}

export function guideBeat(seconds: number) {
  return sin(1.19 * seconds + .26 * sin(2.9 * seconds));
}

export function exchangeBeat(seconds: number, a: Pick<FigurePose, 'x' | 'z'>, b: Pick<FigurePose, 'x' | 'z'>) {
  return 1.47 * seconds + .059 * (a.x + b.x) - .055 * (a.z + b.z);
}

// Use the reader's live position even when the player has stepped into
// the group. The paper, pointing finger and eyelines share this target.
export function guideCentre(reader: Pick<FigurePose, 'x' | 'y' | 'z' | 'yaw'>, seconds: number, out: THREE.Vector3) {
  const show = smoothstep(guideBeat(seconds), -.67, .46);
  const distance = .374 + .052 * show + .011 * sin(seconds * 1.37);
  const across = .031 * cos(seconds * 1.63) - .025 * show;
  return out.set(reader.x + distance * sin(reader.yaw) + across * cos(reader.yaw),
    reader.y + 1.183 + .054 * show + .019 * cos(seconds * 1.93),
    reader.z - distance * cos(reader.yaw) + across * sin(reader.yaw));
}

export function createGait(data: Float32Array, shadows: THREE.InstancedMesh) {
  const world = new THREE.Matrix4(), result = new THREE.Matrix4(), angles = new THREE.Euler();
  const bones = Array.from({ length: paletteOffset / 4 }, () => new THREE.Matrix4());
  const scale = new THREE.Vector3(), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0);
  const curl = new THREE.Quaternion(), rim = new THREE.Quaternion(), inverse = new THREE.Quaternion();
  const axis = new THREE.Vector3(), pole = new THREE.Vector3(), center = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const target = new THREE.Vector3(), palm = new THREE.Vector3(), shutter = new THREE.Vector3();
  const feet = sides.map(() => ({
    at: new THREE.Vector3(), tilt: new THREE.Quaternion(), pitch: 0, yaw: 0, turn: 0, lift: 0, rise: 0,
  }));
  const pivotStep = { yaw: 0, lift: 0 };
  const stepTrack = { phase: 0, swing: 0, travel: 0 };
  const steps = { stride: 0, cycle: 0, offset: 0, second: false, lock: 0 };
  let row = 0, playerCycle = 0, lastDistance = NaN, lastTime = 0;

  function bind(joint: Joint, at: THREE.Vector3, x = 1, y = 1, z = x) {
    const bone = bones[joint.index];
    bone.compose(at, q, scale.set(x, y, z)).multiply(joint.inverse);
    result.multiplyMatrices(world, bone).toArray(data, row + joint.index * 16);
  }

  function digit(hand: Joint, finger: Joint, pivot: THREE.Vector3, frame: THREE.Quaternion,
    x: number, y: number, z: number) {
    q.setFromRotationMatrix(bones[hand.index]).multiply(inverse.copy(frame).invert())
      .multiply(curl.setFromEuler(angles.set(x, y, z, 'YXZ'))).multiply(frame);
    axis.copy(pivot).applyMatrix4(bones[hand.index]);
    axis.add(pole.subVectors(finger.at, pivot).applyQuaternion(q));
    bind(finger, axis);
  }

  // Two-link IK with a preferred bend plane. The contact point is fixed,
  // not inferred from the angle of a swinging limb.
  function bend(first: number, last: number, x: number, y: number, z: number) {
    axis.subVectors(c, a);
    const d = axis.lengthSq(), f = .5 * (1 + (first * first - last * last) / d);
    pole.set(x, y, z);
    pole.addScaledVector(axis, -axis.dot(pole) / d).normalize();
    b.copy(a).addScaledVector(axis, f).addScaledVector(pole, Math.sqrt(Math.max(0, first * first - d * f * f)));
  }

  function link(joint: Joint, from: THREE.Vector3, to: THREE.Vector3, length: number, width: number, roll = 0) {
    axis.subVectors(to, from);
    const span = axis.length();
    q.setFromUnitVectors(down, axis.multiplyScalar(1 / span));
    if (roll) q.multiply(curl.setFromAxisAngle(down, -roll));
    bind(joint, from, width, span / length);
  }

  // Start along the solved forearm. Limit the change of direction at the
  // wrist to about 30 degrees, even on a broad frame or a turned shoulder.
  function wrist(s: number, inward: number, rise: number, forward: number, roll: number, frame?: Joint) {
    pole.set(-s * inward, rise, -forward);
    if (frame) pole.transformDirection(bones[frame.index]);
    else pole.normalize();
    axis.lerp(pole, Math.min(.76, .5 / axis.distanceTo(pole))).normalize();
    q.setFromUnitVectors(down, axis).multiply(curl.setFromAxisAngle(down, -s * roll));
  }

  function shade(x: number, z: number, w: number, d: number, foot?: typeof feet[number]) {
    q.setFromEuler(angles.set(0, foot?.yaw ?? 0, 0));
    if (foot) q.premultiply(foot.tilt);
    result.makeRotationFromQuaternion(q).scale(scale.set(w, 1, d)).setPosition(x, .009 + (foot?.rise ?? 0), z).premultiply(world);
    shadows.setMatrixAt(shadows.count++, result);
  }

  // Store the centre and squared radius of each occluder, in the same
  // posed space as the vertices. Sharing the row avoids extra draw calls.
  function occluder(index: number, joint: Joint, y: number, z: number, radius: number) {
    const slot = row + (shadeOffset + index) * 4;
    target.set(joint.at.x, joint.at.y + y, joint.at.z + z)
      .applyMatrix4(bones[joint.index]).applyMatrix4(world).toArray(data, slot);
    data[slot + 3] = radius * radius;
  }

  return (pose: FigurePose, instance: number, seconds: number, height: number, build: number, hips: number,
    seed: number, breathing: Breath, style?: Outfit, reading = false, observer?: THREE.Vector3, shadeBody = false, retarget = false) => {
    row = instance * rowWidth * 4;
    const drive = pose.pose === 'drive', ride = pose.pose === 'ride', sit = drive || pose.pose === 'sit';
    const saddle = pose.saddle;
    const onFoot = !ride && !sit && !saddle, vehicle = ride || drive || !!saddle, zombie = onFoot && pose.zombie;
    const rising = onFoot && pose.pulled !== undefined;
    const help = onFoot ? pose.pulled ?? pose.pull ?? 0 : 0;
    const lift = smoothstep(help, .21, .8);
    const hold = smoothstep(help, 0, .21) * (1 - smoothstep(help, .8, 1));
    const stun = onFoot && !hold ? clamp(pose.stun ?? 0, 0, 1) : 0;
    const punch = onFoot && !hold && !stun ? pose.punch ?? 0 : 0;
    const guard = smoothstep(punch, 0, .16) * (1 - smoothstep(punch, .6, 1));
    const windup = guard * (1 - smoothstep(punch, .16, .4));
    const strike = smoothstep(punch, .16, .4) * (1 - smoothstep(punch, .44, .82));
    const action = hold || stun || guard;
    const crouch = onFoot ? Math.max(clamp(pose.crouch ?? 0, 0, 1), (rising ? 1 : .64 * hold) * (1 - lift)) : 0;
    const speed = pose.speed ?? 0, steer = vehicle ? pose.steer ?? 0 : 0;
    const pivot = onFoot ? pose.pivot ?? 0 : 0;
    const terrain = onFoot && !retarget ? pose.ground : undefined;
    const walk = onFoot ? smoothstep(Math.abs(speed), .025, .68) * (1 - (hold || stun)) : 0;
    const run = walk * smoothstep(Math.abs(speed), 2.58, 3.5);
    const relaxed = vehicle || zombie ? 0 : (1 - action) * (1 - crouch);
    const waiting = onFoot ? relaxed * (1 - walk) : 0;
    const standing = pose.player ? 0 : waiting;
    const bag = standing ? pose.suitcase : undefined;
    const reverseGrip = bag && sin(pose.yaw) > 0;
    const favor = sin(27 * seed), poise = sin(35 * seed);
    const time = seconds + seed * 41, slow = sin(.92 * time);
    const lungs = (1.47 + .49 * seed) * time;
    const breath = zombie || vehicle ? sin(lungs) : breathing.chest;
    const natural = zombie ? 1.13 + .13 * seed : pose.player ? 1.56 + .74 * run - .22 * crouch : 1.32 + .13 * seed;
    const plan = onFoot && !retarget && !pose.player && !zombie
      ? fitSteps(pose, natural * height, seed >= .5, steps) : undefined;
    const stride = plan ? plan.stride / height : natural;
    const distance = pose.distance ?? seconds * speed;
    let cycle = plan ? plan.cycle + .25 : distance / (stride * height) + seed;
    if (pose.player && !vehicle) {
      // Keep the current support leg when changing between walk, crouch and sprint.
      if (seconds >= lastTime && seconds - lastTime < .25 && Math.abs(distance - lastDistance) < .65)
        cycle = playerCycle + (distance - lastDistance) / (stride * height);
      lastTime = seconds;
      lastDistance = distance;
      playerCycle = cycle;
    }
    const step = cycle - Math.floor(cycle), angle = step * turn;
    // The short step catches the falling weight. The torso folds quickly,
    // then the head and reaching hand follow as the long leg recovers.
    const lead = zombie && favor < 0 ? -1 : 1, landing = .424 + .027 * poise;
    const reachSide = zombie ? (sin(49 * seed) < 0 ? -1 : 1) : 0;
    const free = zombie ? 1 - action : 0;
    const buckle = zombie ? free * lerp(.37 + .24 * sin(1.26 * time),
      smoothstep(step, landing - .034, landing + .089) * (1 - smoothstep(step, landing + .089, .94)), walk) : 0;
    const lag = zombie ? walk * smoothstep(step, landing + .04, landing + .197)
      * (1 - smoothstep(step, landing + .197, .99)) : 0;
    const reach = zombie ? .43 + .21 * breath + .36 * lag : 0;
    const wobble = stun ? stun * sin(8.1 * time) : 0;
    // The loaded hip rises, the opposite knee softens. Changing the load
    // never moves a waiting person's feet; their stagger belongs to the pose.
    const balance = sin((.31 + .13 * seed) * time) + waiting * (.24 * favor + .16 * slow);
    const transfer = bag ? .51 * bag.side + .32 * balance : smoothstep(balance, -.56, .56) * 2 - 1;
    const support = lead * sin(angle - .16);
    const curve = clamp(turnBank(speed, pose.curvature ?? 0), -.31, .31);
    const shift = (.031 - .009 * run) * support + .003 * sin(2 * angle) - .14 * curve;
    const sway = lerp((.032 + .029 * standing) * transfer + .006 * slow, shift, walk) - .044 * sin(4 * PI * pivot)
      + lead * (.018 * free - .048 * buckle) + .055 * wobble;

    q.setFromEuler(angles.set(vehicle ? pose.pitch ?? 0 : 0, -pose.yaw, vehicle ? pose.lean ?? 0 : 0, 'YXZ'));
    world.compose(center.set(pose.x, pose.y, pose.z), q, scale.setScalar(height));
    const doubleStep = cos(2 * angle - .16);
    const drop = lerp(.9 - .029 * doubleStep, .876 + .034 * doubleStep, run);
    const rest = lerp(.931 + .006 * transfer * transfer - .008 * waiting, drop, walk)
      - (.046 + .012 * poise) * free - .053 * buckle - .17 * stun;
    const py = ride ? .87 / height : sit ? .45 / height + .099 : lerp(rest, .49 - .017 * doubleStep * walk, crouch);
    center.set(ride || sit ? 0 : sway, py, ride ? .228 / height : sit ? 0 : .014 + .225 * crouch);
    if (saddle) {
      center.copy(saddle.seat).divideScalar(height);
      center.y += .092;
    }
    const twist = lead * walk * cos(angle) * .11;
    const hipRoll = lerp(-.81 * sway, lerp(.053 * transfer, .041 * support, walk), relaxed);
    q.setFromEuler(angles.set(0, twist, vehicle || sit ? 0 : hipRoll, 'YXZ'));
    bind(pelvis, center, hips, 1, build);

    for (let i = 0; i < sides.length; i++) {
      const { s } = sides[i], foot = feet[i];
      foot.rise = 0;
      foot.tilt.identity();
      const drag = zombie && s !== lead;
      if (saddle) {
        // Locate the ball of the boot on the iron, not the ankle joint.
        foot.pitch = .06;
        foot.yaw = -.12 * s;
        q.setFromEuler(angles.set(foot.pitch, foot.yaw, 0, 'YXZ'));
        c.set(0, sole, .108).applyQuaternion(q).add(saddle.stirrups[i]);
        foot.lift = 0;
      } else if (drive) {
        foot.pitch = .27;
        foot.yaw = -.04 * s;
        c.set(.112 * s / height, .393 / height, (-.548 - .032 * s) / height);
        foot.lift = 0;
      } else if (ride || sit) {
        foot.pitch = 0;
        foot.yaw = -s * (ride ? .078 : .14 - .063 * poise);
        c.set(ride ? .139 * s / height : s * (.131 - .029 * poise), sole + (ride ? .214 / height : 0),
          ride ? -.009 : -.401 + .078 * s * favor + .033 * poise);
        foot.lift = 0;
      } else {
        // The trailing shoe scuffs the ground and lands late without sliding the planted foot.
        const t = cycle + (zombie ? (drag ? 1 - landing : 0) : .5 * (1 - i));
        const plant = zombie ? (drag ? .742 : .664) : pose.player ? .795 - .08 * run : .748;
        const stance = plant / stride;
        const { phase, swing: u } = sampleStride(t, stance, stepTrack);
        const travel = stride * stepTrack.travel + .5 * plant - (drag ? .281 : .328 - .112 * run);
        const roll = u > 0 ? -.49 + .68 * smoothstep(u, .25, .82) - (.15 + .44 * run) * sin(PI * u) :
          .19 * (1 - smoothstep(phase / stance, 0, .19)) - .49 * smoothstep(phase / stance, .68, 1);
        // Mid-stance here is a quarter cycle after heel strike. Keep the
        // loaded foot on its idle mark as the root leaves or approaches it.
        const lock = plan && plan.second === (i === 0) ? plan.lock : 0;
        const weight = walk * (1 - lock);
        const pitch = foot.pitch = roll * weight * (drag ? .28 : 1);
        const toe = pitch < 0 ? -.172 : .064;
        const planted = zombie ? 0 : 1 - weight;
        foot.yaw = -s * ((drag ? .29 + .07 * poise : .09) + .14 * crouch + .033 * seed + planted * (.045 - .063 * s * favor));
        const arc = weight * sin(PI * u) ** 2;
        foot.lift = (drag ? .017 + .006 * poise : .081 + .164 * run) * arc * (1.48 - u);
        const dz = toe * (1 - cos(pitch)) + sole * sin(pitch);
        const stagger = zombie ? -lead * (.083 + .024 * poise) : .077 * favor + lerp(standing, 1, lock) * (.05 * poise + .049 * (bag?.side ?? 0));
        c.set(s * ((.112 + .018 * poise * planted - .044 * weight) * hips + .053 * crouch + .017 * arc) + dz * sin(foot.yaw),
          sole * cos(pitch) + toe * sin(pitch) + foot.lift,
          lerp(s * stagger, travel, weight) + dz * cos(foot.yaw) + lock * (plan?.offset ?? 0) / height);
        if (pivot) {
          pivotFoot(pivot, s > 0, pivotStep);
          c.applyQuaternion(q.setFromEuler(angles.set(0, pivotStep.yaw, 0)));
          foot.turn = pivotStep.yaw;
          foot.yaw += pivotStep.yaw;
          foot.lift = .069 * pivotStep.lift;
          c.y += foot.lift;
        }
        if (terrain) {
          const x = c.x - .052 * sin(foot.yaw), z = c.z - .052 * cos(foot.yaw);
          foot.rise = sampleFooting(world, x, z, terrain, foot.tilt);
          c.sub(target.set(x, 0, z)).applyQuaternion(foot.tilt).add(target);
          c.y += foot.rise;
        }
      }
      foot.at.copy(c);
    }
    if (terrain || pivot || plan) {
      // Lower the hips before solving either leg, even when only one foot
      // drops off a kerb. The other knee can fold without moving its shoe.
      let rise = .5 * (feet[0].rise + feet[1].rise);
      for (let i = 0; i < feet.length; i++) {
        a.copy(sides[i].hip.at).applyMatrix4(bones[pelvis.index]);
        axis.subVectors(feet[i].at, a);
        rise = Math.min(rise, axis.y + Math.sqrt(Math.max(0, .854 ** 2 - axis.x ** 2 - axis.z ** 2)));
      }
      center.y += rise;
      q.setFromEuler(angles.set(0, twist, hipRoll, 'YXZ'));
      bind(pelvis, center, hips, 1, build);
    }

    for (let i = 0; i < sides.length; i++) {
      const { s, hip, knee, ankle } = sides[i], foot = feet[i];
      a.copy(hip.at).applyMatrix4(bones[pelvis.index]);
      c.copy(foot.at);
      const drag = zombie && s !== lead;
      const kneeTurn = drag ? .16 * s : sit && !drive ? .04 * favor - .047 * s * poise : 0;
      if (terrain || pivot || plan) {
        pole.set(s * (.064 + .28 * crouch) + kneeTurn, 0, -1);
        if (pivot) pole.applyQuaternion(q.setFromEuler(angles.set(0, .59 * foot.turn, 0)));
        solveTwoLink(a, c, pole, .433, .423, b, c);
      } else bend(.433, .423, s * (saddle ? 1.03 : ride ? .51 : .064 + .28 * crouch) + kneeTurn, 0, -1);
      link(hip, a, b, .433, hips);
      link(knee, b, c, .423, Math.sqrt(hips));
      q.setFromEuler(angles.set(foot.pitch, foot.yaw, 0, 'YXZ')).premultiply(foot.tilt);
      bind(ankle, c, Math.sqrt(hips), 1, 1);
    }

    if (!retarget && !vehicle) {
      shade(0, sit ? -.23 : -.047, .417, .395);
      for (const foot of feet) {
        const w = 1 - smoothstep(foot.lift, 0, .19);
        if (w > .12) shade(foot.at.x - .052 * sin(foot.yaw), foot.at.z - .052 * cos(foot.yaw), .119 * w, .221 * w, foot);
      }
    }

    const lean = saddle ? .091 + .239 * smoothstep(speed, .9, 10) + .73 * (saddle.seat.y - 1.53)
      : ride ? .264 : drive ? .13 : sit ? .135 - .081 * poise + .013 * slow + (style === 'rucksack' ? .07 : 0)
      : .021 + .058 * walk + .146 * run + .67 * crouch + waiting * (.017 - .026 * poise)
      + (.246 + .061 * poise) * free + .117 * buckle + .21 * strike - .12 * windup - .48 * stun
      + hold * (rising ? .12 : .23 - .32 * lift);
    const shoulderYaw = vehicle ? (ride ? -.334 : -.15) * steer : sit ? .113 * favor + .022 * slow
      : -.095 * lead * walk * cos(angle - .19) + (.052 * transfer + .03 * slow) * (1 - walk) + standing * (.174 * favor - .076 * slow)
      + reachSide * (.111 + .107 * reach) * free + .45 * strike - .31 * windup + .2 * wobble - .23 * sin(PI * pivot);
    const counter = sit ? .055 * favor + .015 * slow :
      lerp(-.068 * transfer + .025 * poise - .092 * (bag?.side ?? 0), -.012 * support + .53 * curve, walk);
    center.copy(chest.at).applyMatrix4(bones[pelvis.index]);
    const slump = lead * ((.11 + .039 * poise) * free + .093 * buckle);
    const bank = saddle ? -.114 * steer * smoothstep(speed, 1, 8) : lerp(.95 * sway, counter, relaxed) + slump;
    q.setFromEuler(angles.set(-lean + (.021 * relaxed - .009) * breath, shoulderYaw, bank, 'YXZ'));
    const pedestrian = pose.player || vehicle ? 0 : 1;
    bind(chest, center, build * (1 - pedestrian * .044 + .007 * relaxed * breath),
      1 + .004 * breath + .012 * relaxed * breathing.shoulders, build * (1 + .023 * relaxed * breath));
    center.copy(head.at).applyMatrix4(bones[chest.index]);
    center.y -= pedestrian * (.013 + .003 * poise);
    center.z -= pedestrian * (.009 + .004 * favor);
    // The eyes find a point of interest first. Hold the look, then let the
    // head catch up and settle rather than continually panning side to side.
    const interval = 4.27 + 2.11 * seed, scan = Math.floor(time / interval), t = time - scan * interval;
    const notice = .56 + .32 * sin(3.79 * scan + 37 * seed), leave = 2.42 + .68 * cos(1.6 * scan + 31 * seed);
    const across = sin(2.41 * scan + 17 * seed), up = sin(4.11 * scan + 23 * seed);
    const interest = zombie ? 0 : (pose.player || vehicle ? .16 : 1 - .59 * walk) * (1 - action);
    const look = interest * smoothstep(t, notice, notice + .11) * (1 - smoothstep(t, leave, leave + .13));
    const follow = interest * smoothstep(t, notice + .09, notice + .61) * (1 - smoothstep(t, leave + .12, leave + .74));
    const atRest = pose.player ? 0 : sit ? relaxed : waiting;
    const chin = atRest * (.059 * poise - (sit ? .101 * (1 - poise) : 0));
    const speech = pose.gesture === 'chat' || pose.gesture === 'call' ? Math.max(0, speechBeat(seconds, seed)) : 0;
    const nod = .016 * cos(time) + .156 * follow * up - walk * .015 * doubleStep + .058 * speech * sin(6.9 * time);
    const glance = reading ? 1 - .91 * Math.abs(follow) : 0;
    let tilt = lerp(-.036 + chin - .13 * crouch + nod + .56 * stun, -.55 + .026 * slow, glance);
    if (pose.gesture === 'lean') tilt -= .26 + .17 * slow;
    let turnTo = vehicle ? -.35 * steer : .146 * (pose.curvature ?? 0) - .66 * sin(PI * pivot)
      + lerp(.46 * follow * across + .022 * slow - .023 * transfer + .215 * atRest * favor, -.19, glance);
    let attention = 0, lingering = 0;
    const photo = pose.gesture === 'photo';
    const aim = photo ? photoAim(seconds, seed, pose.portrait) : 0;
    if (zombie) {
      tilt -= (.092 + .065 * poise + .119 * lag) * free;
      turnTo += (.084 * favor - .11 * lead * lag) * free;
    } else if (photo) {
      // Pause to frame the landmark, then lower the phone to review the shot.
      const { portrait } = pose;
      const lap = portrait ? (seconds + portrait.phase * portrait.leg) % (2 * portrait.leg) : 0;
      const show = portrait ? 1 - smoothstep(Math.abs(lap - portrait.leg + portrait.hold / 2), 1.54, 3.34) : 0;
      // Leave a sightline over the top edge, including the shutter finger.
      shutter.set((retarget ? .048 : .074) + .018 * slow + .058 * show,
        retarget ? -.309 + .182 * aim - .021 * show : -.234 + .213 * aim,
        retarget ? -.245 - .032 * aim + .032 * show : -.313 - .046 * aim).add(center);
      const framing = retarget ? (.18 - .12 * aim) * sin(31 * seed) + .077 * sin(time * 1.42) : 0;
      const aimYaw = retarget ? (portrait ? .056 : .19 * sin(37 * seed)) + .061 * sin(time * .64) : 0;
      rim.setFromEuler(angles.set(-.58 + .61 * aim - .61 * show, -.146 + .08 * aim + aimYaw + .67 * show,
        .043 * slow + framing, 'YXZ')).multiply(portraitGrip);
      shutter.sub(pole.fromArray(phoneCentre).multiplyScalar(Math.sqrt(build)).applyQuaternion(rim));
      tilt = -.555 + (retarget ? .451 : .496) * aim + .018 * breath;
      turnTo = (retarget ? -.116 : -.209) - .049 * slow;
    } else if (pose.companion && (!reading || pose.gesture === 'guide') && !action) {
      const partner = pose.companion;
      const bearing = Math.atan2(partner.x - pose.x, pose.z - partner.z) - pose.yaw;
      const limit = 1.08 + (retarget ? .38 * walk : 0);
      const face = clamp(Math.atan2(sin(bearing), cos(bearing)), -limit, limit);
      // Walking companions share a beat but look up at different times.
      const exchange = sin(exchangeBeat(seconds + .26, pose, partner));
      const listening = pose.gesture === 'listen';
      const dwell = lerp(smoothstep(sin(time * (.72 + .31 * seed) + 23 * seed), -.95, -.23),
        smoothstep(listening ? -exchange : exchange, -.97, .34), retarget ? walk : 0);
      turnTo = lerp(turnTo, -.92 * face, dwell);
      tilt += dwell * ((pose.gesture === 'listen' ? .041 : .014) * sin(5.37 * time) - .042);
      if (reading) tilt = lerp(tilt, -.031, smoothstep(-guideBeat(seconds - .27), .34, .97));
    } else if (observer && !vehicle && !reading && !action && !zombie && pose.gesture !== 'call' && pose.gesture !== 'ticket') {
      // A passer-by looks up briefly, only if the observer is in front.
      // Work in body space, including the pose of a seated passenger.
      target.copy(observer).applyMatrix4(result.copy(world).invert()).sub(center);
      const bearing = Math.atan2(target.x, -target.z);
      const range = Math.hypot(target.x, target.z), slope = Math.atan2(target.y, range);
      const phase = lookPhase(seconds, seed);
      const near = (1 - smoothstep(range, .95, 3.32)) * (1 - smoothstep(Math.abs(bearing), .51, 1.24))
        * (1 - smoothstep(Math.abs(slope), .39, .93)) * (1 - .61 * walk) * (sit || pose.gesture ? .32 : 1);
      attention = near * smoothstep(cos(phase), -.19, .82);
      // The smile outlasts eye contact. Sample the same clock a little
      // earlier so looking away still works on a replay seek.
      lingering = Math.max(0, near * smoothstep(cos(phase - 1.05), -.19, .82) - attention);
      tilt = lerp(tilt, .68 * slope + .024 * slow - .038 * favor, attention);
      turnTo = lerp(turnTo, -.77 * bearing + .045 * poise, attention);
    }
    if (pose.gesture === 'rest') tilt -= .17;
    q.setFromEuler(angles.set(tilt, turnTo,
      .015 * slow + .052 * follow * across + .067 * atRest * poise + .063 * attention * favor + (pose.gesture === 'rest' ? .23 : 0)
      + lead * (.161 + .074 * poise + .123 * lag) * free - .26 * wobble, 'YXZ'));
    const face = .61 + .39 * build + .036 * sin(47 * seed) + .048 * pedestrian;
    const depth = .91 + .09 * build + .037 * pedestrian, length = 1 + .037 * cos(31 * seed) + .035 * pedestrian;
    bind(head, center, face, length, depth);
    axis.copy(eyes.at).applyMatrix4(bones[head.index]);
    // A larger gaze break can prompt a blink just ahead of the head turn.
    const dt = t - leave - .094;
    const lookAway = smoothstep(interest * Math.abs(across), .36, .81) * (1 - smoothstep(attention, .12, .65))
      * (1 - smoothstep(Math.abs(dt), .012, dt < 0 ? .078 : .146));
    const blink = 1 - Math.max(sampleBlink(seconds, seed), lookAway);
    const squint = vehicle ? 0 : .052 + .034 * slow + .047 * look + .061 * glance + .033 * attention;
    const aperture = zombie ? .84 + .112 * poise + .028 * breath : blink * (1 - squint);
    const opening = .026 + .974 * aperture * (1 - stun);
    bind(eyes, axis, face, length * opening, depth);
    const gaze = row + gazeOffset * 4;
    data[gaze] = vehicle ? .31 * steer : across * (.37 * follow - .61 * look) + .027 * sin(4.1 * time);
    data[gaze + 1] = .055 + up * (.24 * look - .15 * follow) + .022 * breath - .52 * glance;
    data[gaze + 2] = opening;
    const near = row + detailOffset * 4;
    data[row + expressionOffset * 4] = lingering;
    data[near + 1] = reading ? .128 : 0;
    if (zombie) {
      data[gaze] = -.084 * favor;
      data[gaze + 1] = .21 + .13 * lag;
    } else if (photo) {
      data[gaze] = .117 + .056 * slow;
      data[gaze + 1] = -.303 + .222 * aim;
      data[near + 1] = .143;
    } else if (attention > 0) {
      target.applyQuaternion(curl.copy(q).invert());
      const depth = Math.max(.22, -target.z - .116);
      data[gaze] = lerp(data[gaze], clamp(1.98 * target.x / depth, -.55, .55), attention);
      data[gaze + 1] = lerp(data[gaze + 1], clamp(1.98 * target.y / depth, -.39, .47), attention);
      data[near + 1] = attention * Math.min(.096, .043 / depth);
    }
    if (relaxed && !pose.player) {
      // Short fixations between head turns, not continuous eye oscillation.
      const beat = time * (1.7 + .5 * seed), shift = Math.floor(beat);
      const settle = smoothstep(beat - shift, 0, .11);
      const glanceStep = (a: number) => lerp(sin((shift - 1) * a), sin(shift * a), settle);
      data[gaze] += (.092 - .058 * attention) * glanceStep(2.283);
      data[gaze + 1] += (.056 - .037 * attention) * glanceStep(4.07);
    }

    const gathered = sit && !drive ? smoothstep(poise, .23, .72) : 0;
    for (let i = 0; i < sides.length; i++) {
      const { s, hip, shoulder, elbow, hand, fingers } = sides[i];
      a.copy(shoulder.at).applyMatrix4(bones[chest.index]);
      const over = s * favor < 0 ? gathered : 0;
      const pointing = pose.gesture === 'point', signal = s < 0 && (pointing || pose.gesture === 'chat');
      const gesture = pointing ? smoothstep(sin(.89 * time), -.56, .24) : speech;
      const tote = style === 'market' && s > 0;
      const strap = (style === 'rucksack' && seed > .26 && s * favor < 0) || tote;
      const camera = style === 'linen' && seed > .22 && (s * favor > 0 || seed > .66);
      const pocket = (style === 'blazer' || style === 'commuter') && seed > .37 && s * favor > 0;
      const satchel = style === 'breton' && seed < .62 && s < 0;
      const handle = bag?.side === s ? bag : undefined;
      const phone = (reading || photo) && s > 0;
      const shared = pose.gesture === 'guide' && !!pose.companion;
      const wristRoll = handle ? (retarget ? .247 + .028 * slow - (handle.turn ? handleRoll(time) : 0) : .37 + .11 * slow) : 0;
      const leading = s === reachSide;
      let slip = 0;
      if (saddle) {
        rim.setFromEuler(angles.set(1.31, .14 * s, -.18 * s, 'YXZ'));
        c.set(0, .068, 0).applyQuaternion(rim).add(saddle.grips[i]);
        bend(.305, .263, s * .44, -.82, .69);
      } else if (ride) {
        curl.setFromEuler(angles.set(0, barYaw(steer), 0));
        rim.setFromEuler(angles.set(0, barYaw(steer) - s * Math.atan(gripRake), 0));
        palm.copy(grips[i]).applyQuaternion(curl).add(target.set(...barPivot)).divideScalar(height);
        c.set(0, .043, .062).applyQuaternion(rim).add(palm);
        if (pose.firstPerson) {
          // Keep the elbows below the lens even at full lean. The close-up
          // hands are modeled about the grip, not the avatar's wrist joint.
          link(elbow, b.set(.38 * s, .91, .09), c, .263, 1);
          q.copy(rim);
          bind(hand, palm);
          bind(fingers, palm, 1, 1, pose.braking ? .78 : 1);
          continue;
        }
        bend(.305, .263, s * .54, -.84, .51);
      } else if (drive) {
        // Wrap the palms around the outside of the .17 m wheel in its tilted frame.
        const pressure = smoothstep(steer * s, -.27, .26);
        // Re-seat just the trailing palm when easing off. Stagger the
        // two short adjustments so there is always a hand under tension.
        const rest = (time + (s > 0 ? .31 : 4.67)) % 8.27;
        const relax = smoothstep(rest, .16, .84) * (1 - smoothstep(rest, 2.86, 3.53));
        const loose = 1 - smoothstep(Math.abs(steer), .04, .32);
        slip = loose * relax;
        const release = -.126 - .346 * s * slip;
        const ease = pose.player ? release + .203 * sin(steer * 3.4)
          + .058 * sin(.64 * time + 1.54 * s) + .186 * steer * (1 - pressure) : 0;
        rim.setFromEuler(angles.set(-.34, 0, .337 * s - 2 * steer + ease, 'XYZ'));
        if (pose.player) {
          // Roll the wrist about the contacted arc, not the forearm. The
          // upper hand pulls; the opposite palm slides round the rim.
          const roll = -.225 + .42 * pressure + .035 * sin(lungs + s) + .165 * slip;
          curl.setFromAxisAngle(axis.set(0, s, 0), roll);
          c.set((wheelWrist[0] - .17) * s, wheelWrist[1], wheelWrist[2]).applyQuaternion(curl);
          c.x += .17 * s;
          c.applyQuaternion(rim);
          rim.multiply(curl);
        } else c.set(.174 * s, -.031, .05).applyQuaternion(rim);
        c.add(target.set(0, .935, -.555)).divideScalar(height);
        bend(.305, .263, s * (.34 + .36 * pressure), -1, .28);
      } else if (zombie) {
        if (leading) {
          c.set(s * (.098 + .058 * favor - .025 * reach), -.206 + .271 * reach + .092 * poise, -.373 - .148 * reach);
        } else {
          const trail = .36 + .23 * sin(39 * seed) - .12 * breath + .28 * buckle;
          c.set(s * (.071 + .054 * reach), -.532 + .412 * trail, -.074 - .393 * trail);
        }
        c.add(a);
        bend(.305, .263, s * (leading ? .44 : .35 + .22 * reach), -1, leading ? .2 : .54);
      } else if (handle) {
        // Pivot about the bar, not the wrist: a broad palm or dropped
        // shoulder changes the wrist offset without dislodging the fingers.
        const pad = (retarget ? .0509 : .043) * Math.sqrt(build) * height;
        const reach = (reverseGrip ? -1 : 1) * (.056 * cos(wristRoll) - pad * sin(wristRoll));
        const turn = handle.turn ?? 0;
        const shift = handle.turn ? .033 * Math.tanh(1.59 * sin(1.26 * time)) : 0;
        c.set(handle.x + reach * cos(turn) + shift * sin(turn), handle.y + pad * cos(wristRoll) + .056 * sin(wristRoll),
          handle.z - reach * sin(turn) + shift * cos(turn)).applyMatrix4(result.copy(world).invert());
        const ease = retarget && handle.turn ? sin(1.26 * time - .51) : 0;
        bend(.305, .263, s * (.23 + .19 * ease), -.76 - .16 * ease, .81);
      } else if (phone) {
        if (photo) c.copy(shutter);
        else if (shared) {
          guideCentre(pose, seconds, c).applyMatrix4(result.copy(world).invert());
          c.sub(pole.fromArray(phoneCentre).applyQuaternion(mapGrip));
        } else if (pose.gesture === 'guide') c.set(.091 + .014 * slow, .299 + .025 * breath, -.283)
          .applyMatrix4(bones[chest.index]);
        else c.set((retarget ? .086 : .102) + .024 * poise, .213 + .108 * glance + .01 * slow,
          (retarget ? -.223 : -.328) - .013 * breath).applyMatrix4(bones[chest.index]);
        bend(.305, .263, photo ? .92 : .61, -1, .19);
      } else if (signal) {
        c.set(-.266 + .079 * sin(2.23 * time), .141 + (pointing ? .39 : .128) * gesture,
          -.27 - (pointing ? .213 : .079) * gesture).applyMatrix4(bones[chest.index]);
        if (!retarget && pointing && pose.companion?.map) {
          const map = pose.companion;
          target.set(map.x, pose.y + 1.244, map.z).applyMatrix4(result.copy(world).invert());
          c.lerp(target, .24 + .43 * gesture);
        }
        bend(.305, .263, -.47, -1, .2);
      } else if (sit) {
        // Rest on the actual thigh, not at a fixed height above the seat.
        // When the hands meet in the lap, layer one over the other.
        c.copy(hip.at);
        c.x += s * (.009 - .019 * poise - .018 * over);
        c.y -= .283 - .035 * poise + .034 * s * favor * (1 - gathered) - .01 * over;
        c.z -= .116 + .036 * over * Math.sqrt(build) / hips;
        c.applyMatrix4(bones[hip.index]);
        bend(.305, .263, s * .24, -1, .3);
      } else if (strap || camera || pocket || satchel) {
        if (camera) c.set(s * (.143 + .045 * (1 - build)), .156, -.136);
        else if (pocket) c.set(s * .187, -.021, -.072);
        else if (satchel) c.set(-.22, .148, -.184);
        else if (tote) c.set(.251, .243, -.08);
        else c.set(s * .204, .249, -.111);
        c.applyMatrix4(bones[(pocket || satchel ? pelvis : chest).index]);
        center.set(s * (pocket ? .17 : strap ? .34 : .26), -1, pocket ? .87 : .3).transformDirection(bones[chest.index]);
        bend(.305, .263, center.x, center.y, center.z);
      } else {
        const carry = sin(59 * seed + 1.2 * s);
        const beat = -walk * s * cos(angle - .26 + .08 * carry);
        const swing = -.144 + (.35 + .058 * carry + .32 * run) * beat + .034 * sin(time + s)
          + .105 * standing * carry + .38 * crouch - .25 * run;
        // Allow room for the thigh under the lowered shoulder. Only the
        // forward arm of a runner cuts in across the body.
        const clearance = Math.max(0, (.204 - .012 * waiting) * hips - s * (a.x - sway));
        const spread = .037 + .013 * carry + .015 * run + .055 * crouch + .44 * clearance;
        b.set(s * spread, -.302 * cos(swing), -.302 * sin(swing)).setLength(.305).add(a);
        const flex = swing + .36 + .84 * run + .63 * crouch + .107 * beat + .07 * carry + .036 * sin(.83 * time + 2 * s)
          + standing * (.09 + .096 * s * poise);
        const sweep = .006 + .6 * clearance - .08 * run * smoothstep(beat, .2, .88);
        c.set(s * sweep, -.261 * cos(flex), -.261 * sin(flex)).setLength(.263).add(b);
      }
      let clench = 0;
      if (action) {
        if (hold) {
          if (s === (rising ? -1 : 1)) {
            // Mirror a shared handhold in metres, independent of either person's height.
            target.set(.128 * s, .974 + .296 * lift + .014 * s, -.43 + s * (.085 * lift - .044))
              .multiplyScalar(1 / height);
            palm.set(0, -.18 * s, -1);
            clench = 1.04;
          } else {
            target.set(.216 * s, -.45, .172).add(a);
            palm.set(.29 * s, -1, .17);
          }
        } else if (stun) {
          target.set(.322 * s, .069 + .132 * s * wobble, -.33).add(a);
          palm.set(.8 * s, .82, -.4);
        } else {
          if (s > 0) {
            target.set(-.117 * strike, .078 * strike - .013, -.19 - .36 * strike + .04 * windup).add(a);
            palm.set(-.12, .9 - .76 * strike, -1);
          } else {
            target.set(.064, .036, -.226).add(a);
            palm.set(.35, 1, -.48);
          }
          clench = 1.91;
        }
        // Ease out of the actual starting pose, including pocket and strap grips.
        center.subVectors(b, a).normalize().lerp(pole.set(.62 * s, -1, .34), action);
        c.lerp(target, action);
        bend(.305, .263, center.x, center.y, center.z);
      }
      link(shoulder, a, b, .305, build);
      link(elbow, b, c, .263, Math.sqrt(build), sit && !drive ? (.59 + .2 * over) * s : 0);
      let fold: number;
      if (saddle) {
        q.copy(rim);
        fold = 1.71;
      } else if (ride) {
        q.setFromEuler(angles.set(1.43, s * 1.46, 0, 'XYZ')).premultiply(rim);
        fold = 1.14;
      } else if (drive && pose.player) {
        q.multiplyQuaternions(rim, wheelFrame[i]);
        fold = 0;
      } else if (drive) {
        q.setFromEuler(angles.set(2.07, 0, .32 * s, 'XYZ')).premultiply(rim);
        fold = 2.1;
      } else if (zombie) {
        if (leading) wrist(s, .17, -.72 + .36 * reach, 1, .96 + .33 * poise);
        else wrist(s, -.11, -1, .54, .19 + .27 * poise);
        fold = leading ? .78 - .62 * reach + .12 * poise : .48 + .15 * breath;
      } else if (handle) {
        q.setFromAxisAngle(pole.set(0, 1, 0), pose.yaw + (handle.turn ?? 0) + (reverseGrip ? PI : 0))
          .multiply(curl.setFromAxisAngle(pole.set(0, 0, 1), wristRoll)).multiply(luggage[i]);
        fold = 1.51;
      } else if (phone) {
        if (photo) q.copy(rim);
        else if (shared) q.copy(mapGrip);
        else q.setFromEuler(angles.set(.07 * slow, .04 * breath, .12 * (1 - glance))).multiply(phoneGrip);
        fold = -.075;
      } else if (signal) {
        wrist(s, .19 + .18 * cos(3 * time), .08 + .46 * gesture, 1, -.82 + .49 * gesture);
        fold = .17 + .13 * slow;
      } else if (sit) {
        pole.copy(down).transformDirection(bones[hip.index]);
        wrist(s, .19 + .13 * poise - s * pole.x + .24 * over, pole.y + .08 - .02 * over,
          -pole.z, 1.32 + .14 * poise + .31 * over);
        fold = .13 + .06 * s * favor;
      } else if (tote) {
        wrist(s, .47, .53, .49, -.2, chest);
        fold = 1.47;
      } else if (strap) {
        wrist(s, .59, .55, .46, .03, chest);
        fold = 1.26;
      } else if (camera) {
        wrist(s, .68, .05, .75, -.24, chest);
        fold = .41;
      } else if (pocket) {
        wrist(s, .16, -1, -.03, .14, pelvis);
        fold = .17;
      } else if (satchel) {
        wrist(s, .57, -.82, .14, .96, pelvis);
        fold = .76;
      } else {
        q.multiply(curl.setFromEuler(angles.set(-.083, s * (.21 + .078 * slow), (.145 - .04 * waiting) * s)));
        fold = .31 + .09 * standing + .068 * breath + .078 * s * poise + run * .51;
      }
      if (action) q.slerp(curl.setFromUnitVectors(down, palm.normalize()), action);
      const grip = vehicle || (!sit && !zombie && (camera || strap));
      const width = Math.sqrt(build) * (s > 0 ? 1 + .28 * strike : 1);
      const handLength = handle ? 1 / height : drive || saddle ? 1 : lerp(grip ? .9 : 1, clench ? .9 : 1, action);
      bind(hand, c, width, phone ? width : handLength);
      if (drive && pose.player) {
        // Rest the free index finger along the rim. Curl it back onto
        // the wheel on turn-in. Its pivot is the source metacarpal joint.
        const hold = smoothstep(Math.abs(steer), .03, .33);
        const loosen = (1 - .84 * hold) * (s > 0 ? .54 + .17 * slow : .22 - .13 * slow) + .42 * slip;
        digit(hand, fingers, knuckles[i].index, wheelFrame[i], .45 * loosen, -.25 * s * loosen, .3 * s * loosen);
        digit(fingers, sides[i].indexTip, knuckles[i].indexTip, wheelFrame[i],
          .19 * loosen, -.49 * s * loosen, .073 * s * loosen);
        const thumb = (.52 - .35 * hold) * (.78 + .22 * sin(.79 * time + s)) + .41 * slip;
        digit(hand, sides[i].thumb, knuckles[i].thumb, wheelFrame[i], .274 * thumb, .148 * s * thumb, -.145 * s * thumb);
        const flex = .15 + .201 * hold + .22 * slip + .124 * sin(1.67 * time + s);
        digit(sides[i].thumb, sides[i].thumbTip, knuckles[i].thumbTip, wheelFrame[i],
          -.38 * flex, .47 * s * flex, -.54 * s * flex);
        continue;
      }
      axis.copy(fingers.at).applyMatrix4(bones[hand.index]);
      q.multiply(curl.setFromEuler(angles.set(0, 0, -s * lerp(fold, clench, action))));
      bind(fingers, axis, width, phone ? width : drive ? .86 : 1);
    }
    if (shadeBody) {
      occluder(0, head, -.012, -.011, .098 * height);
      occluder(1, chest, .25, -.007, .158 * build * height);
      occluder(2, pelvis, .097, 0, .146 * hips * height);
      for (const [i, { hip, elbow, hand }] of sides.entries()) {
        occluder(3 + i * 3, hip, -.167, 0, .101 * hips * height);
        occluder(4 + i * 3, elbow, -.025, 0, .078 * build * height);
        occluder(5 + i * 3, hand, -.041, 0, .059 * height);
      }
    }
    return attention;
  };
}
