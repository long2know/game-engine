import * as THREE from 'three';
import { barPivot, barYaw, gripRake, handleGrip } from '../ride';
import type { FigurePose } from './figures';
import type { Outfit } from './figures-clothes';
import { phoneAngle, phoneCentre } from './figures-clothing-hands';
import { chest, detailOffset, eyes, gazeOffset, head, type Joint, paletteOffset, pelvis, rowWidth, shadeOffset, sides, turn } from './figures-mesh';

const { cos, sin, PI } = Math;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const sole = .087;
const screen = new THREE.Vector3(.21, -.79, -.57).normalize();
const bottom = new THREE.Vector3().crossVectors(screen, new THREE.Vector3(.84, -.15, .52)).normalize();
const gripTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -phoneAngle);
const phoneGrip = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  screen, new THREE.Vector3().crossVectors(bottom, screen), bottom)).multiply(gripTilt);
const portraitGrip = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0))).multiply(gripTilt);
const grips = sides.map(({ s }) => {
  const { base, axis } = handleGrip(s);
  return new THREE.Vector3(...base).addScaledVector(new THREE.Vector3(...axis).normalize(), .099);
});
// A telescopic suitcase grip runs along the platform Z axis. Both hands
// approach from +X, with the thumb on the traveller's side of the handle.
const luggage = sides.map(({ s }) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, s, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -s))));

export function createGait(data: Float32Array, shadows: THREE.InstancedMesh) {
  const world = new THREE.Matrix4(), result = new THREE.Matrix4(), angles = new THREE.Euler();
  const bones = Array.from({ length: paletteOffset / 4 }, () => new THREE.Matrix4());
  const scale = new THREE.Vector3(), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0);
  const curl = new THREE.Quaternion(), rim = new THREE.Quaternion();
  const axis = new THREE.Vector3(), pole = new THREE.Vector3(), center = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const target = new THREE.Vector3(), palm = new THREE.Vector3(), shutter = new THREE.Vector3();
  const feet = sides.map(() => ({ at: new THREE.Vector3(), pitch: 0, yaw: 0, lift: 0 }));
  let row = 0, playerCycle = 0, lastDistance = NaN, lastTime = 0;

  function bind(joint: Joint, at: THREE.Vector3, x = 1, y = 1, z = x) {
    const bone = bones[joint.index];
    bone.compose(at, q, scale.set(x, y, z)).multiply(joint.inverse);
    result.multiplyMatrices(world, bone).toArray(data, row + joint.index * 16);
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

  function shade(x: number, z: number, yaw: number, w: number, d: number) {
    result.makeRotationY(yaw).scale(scale.set(w, 1, d)).setPosition(x, .009, z).premultiply(world);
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
    seed: number, style?: Outfit, reading = false, observer?: THREE.Vector3, shadeBody = false, retarget = false) => {
    row = instance * rowWidth * 4;
    const drive = pose.pose === 'drive', ride = pose.pose === 'ride', sit = drive || pose.pose === 'sit';
    const onFoot = !ride && !sit, vehicle = ride || drive, zombie = onFoot && pose.zombie;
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
    const walk = onFoot ? smoothstep(Math.abs(speed), .025, .68) * (1 - (hold || stun)) : 0;
    const run = walk * smoothstep(Math.abs(speed), 2.58, 3.5);
    const relaxed = vehicle || zombie ? 0 : (1 - action) * (1 - crouch);
    const waiting = onFoot ? relaxed * (1 - walk) : 0;
    const standing = pose.player ? 0 : waiting;
    const bag = standing ? pose.suitcase : undefined;
    const favor = sin(27 * seed), poise = sin(35 * seed);
    const time = seconds + seed * 41, slow = sin(.92 * time);
    const lungs = (1.47 + .49 * seed) * time;
    const breath = sin(lungs + .18 * relaxed * cos(lungs));
    const stride = zombie ? 1.13 + .13 * seed : pose.player ? 1.56 + .74 * run - .22 * crouch : 1.32 + .13 * seed;
    const distance = pose.distance ?? seconds * speed;
    let cycle = distance / (stride * height) + seed;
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
    const shift = (.031 - .009 * run) * support + .003 * sin(2 * angle);
    const sway = lerp((.032 + .029 * standing) * transfer + .006 * slow, shift, walk)
      + lead * (.018 * free - .048 * buckle) + .055 * wobble;

    q.setFromEuler(angles.set(vehicle ? pose.pitch ?? 0 : 0, -pose.yaw, vehicle ? pose.lean ?? 0 : 0, 'YXZ'));
    world.compose(center.set(pose.x, pose.y, pose.z), q, scale.setScalar(height));
    const doubleStep = cos(2 * angle - .16);
    const drop = lerp(.9 - .029 * doubleStep, .876 + .034 * doubleStep, run);
    const rest = lerp(.931 + .006 * transfer * transfer - .008 * waiting, drop, walk)
      - (.046 + .012 * poise) * free - .053 * buckle - .17 * stun;
    const py = ride ? .87 / height : sit ? .45 / height + .099 : lerp(rest, .49 - .017 * doubleStep * walk, crouch);
    center.set(ride || sit ? 0 : sway, py, ride ? .228 / height : sit ? 0 : .014 + .225 * crouch);
    const twist = lead * walk * cos(angle) * .11;
    const hipRoll = lerp(-.81 * sway, lerp(.053 * transfer, .041 * support, walk), relaxed);
    q.setFromEuler(angles.set(0, twist, ride || sit ? 0 : hipRoll, 'YXZ'));
    bind(pelvis, center, hips, 1, build);

    for (let i = 0; i < sides.length; i++) {
      const { s, hip, knee, ankle } = sides[i], foot = feet[i];
      a.copy(hip.at).applyMatrix4(bones[pelvis.index]);
      const drag = zombie && s !== lead;
      if (drive) {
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
        const phase = t - Math.floor(t);
        const stance = (zombie ? (drag ? .742 : .664) : pose.player ? .795 - .08 * run : .748) / stride;
        // On the pavement the foot travels exactly one metre backwards per
        // metre advanced. A Hermite return matches that velocity at both ends.
        const u = Math.max(0, (phase - stance) / (1 - stance));
        const travel = stride * (phase - smoothstep(u, 0, 1)) - (drag ? .281 : .328 - .112 * run);
        const roll = u > 0 ? -.49 + .68 * smoothstep(u, .25, .82) - (.15 + .44 * run) * sin(PI * u) :
          .19 * (1 - smoothstep(phase / stance, 0, .19)) - .49 * smoothstep(phase / stance, .68, 1);
        const pitch = foot.pitch = roll * walk * (drag ? .28 : 1);
        const toe = pitch < 0 ? -.172 : .064;
        const planted = zombie ? 0 : 1 - walk;
        foot.yaw = -s * ((drag ? .29 + .07 * poise : .09) + .14 * crouch + .033 * seed + planted * (.045 - .063 * s * favor));
        const arc = walk * sin(PI * u) ** 2;
        foot.lift = (drag ? .017 + .006 * poise : .081 + .164 * run) * arc * (1.48 - u);
        const dz = toe * (1 - cos(pitch)) + sole * sin(pitch);
        const stagger = zombie ? -lead * (.083 + .024 * poise) : .077 * favor + standing * (.05 * poise + .049 * (bag?.side ?? 0));
        c.set(s * ((.112 + .018 * poise * planted - .044 * walk) * hips + .053 * crouch + .017 * arc) + dz * sin(foot.yaw),
          sole * cos(pitch) + toe * sin(pitch) + foot.lift,
          lerp(s * stagger, travel, walk) + dz * cos(foot.yaw));
      }
      foot.at.copy(c);
      const kneeTurn = drag ? .16 * s : sit && !drive ? .04 * favor - .047 * s * poise : 0;
      bend(.433, .423, s * (ride ? .51 : .064 + .28 * crouch) + kneeTurn, 0, -1);
      link(hip, a, b, .433, hips);
      link(knee, b, c, .423, Math.sqrt(hips));
      q.setFromEuler(angles.set(foot.pitch, foot.yaw, 0, 'YXZ'));
      bind(ankle, c, Math.sqrt(hips), 1, 1);
    }

    if (!retarget && !vehicle) {
      shade(0, sit ? -.23 : -.047, 0, .417, .395);
      for (const foot of feet) {
        const w = 1 - smoothstep(foot.lift, 0, .19);
        if (w > .12) shade(foot.at.x, foot.at.z - .052, foot.yaw, .119 * w, .221 * w);
      }
    }

    const lean = ride ? .264 : drive ? .13 : sit ? .135 - .081 * poise + .013 * slow + (style === 'rucksack' ? .07 : 0)
      : .021 + .058 * walk + .146 * run + .67 * crouch + waiting * (.017 - .026 * poise)
      + (.246 + .061 * poise) * free + .117 * buckle + .21 * strike - .12 * windup - .48 * stun
      + hold * (rising ? .12 : .23 - .32 * lift);
    const shoulderYaw = vehicle ? (ride ? -.334 : -.15) * steer : sit ? .113 * favor + .022 * slow
      : -.095 * lead * walk * cos(angle - .19) + (.052 * transfer + .03 * slow) * (1 - walk) + standing * (.174 * favor - .076 * slow)
      + reachSide * (.111 + .107 * reach) * free + .45 * strike - .31 * windup + .2 * wobble;
    const counter = sit ? .055 * favor + .015 * slow :
      lerp(-.068 * transfer + .025 * poise - .092 * (bag?.side ?? 0), -.012 * support, walk);
    center.copy(chest.at).applyMatrix4(bones[pelvis.index]);
    const slump = lead * ((.11 + .039 * poise) * free + .093 * buckle);
    q.setFromEuler(angles.set(-lean + (.016 * relaxed - .009) * breath, shoulderYaw, lerp(.95 * sway, counter, relaxed) + slump, 'YXZ'));
    const pedestrian = pose.player || vehicle ? 0 : 1;
    bind(chest, center, build * (1 - pedestrian * .044 + .004 * relaxed * breath), 1 + (.004 + .003 * relaxed) * breath,
      build * (1 + .013 * relaxed * breath));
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
    const speech = pose.gesture === 'chat' ? Math.max(0, sin(1.9 * (seconds + seed * 37))) : 0;
    const nod = .016 * cos(time) + .156 * follow * up - walk * .015 * doubleStep + .058 * speech * sin(6.9 * time);
    const glance = reading ? 1 - .91 * Math.abs(follow) : 0;
    let tilt = lerp(-.036 + chin - .13 * crouch + nod + .56 * stun, -.55 + .026 * slow, glance);
    let turnTo = vehicle ? -.35 * steer : lerp(.46 * follow * across + .022 * slow - .023 * transfer + .215 * atRest * favor, -.19, glance);
    let attention = 0;
    const photo = pose.gesture === 'photo';
    const aim = photo ? smoothstep(sin((.68 + .31 * seed) * time), -.48, .42) : 0;
    if (zombie) {
      tilt -= (.092 + .065 * poise + .119 * lag) * free;
      turnTo += (.084 * favor - .11 * lead * lag) * free;
    } else if (photo) {
      // Pause to frame the landmark, then lower the phone to review the shot.
      shutter.set((retarget ? .136 : .074) + .018 * slow, -.234 + .213 * aim,
        retarget ? -.28 - .025 * aim : -.313 - .046 * aim).add(center);
      rim.setFromEuler(angles.set(-.58 + .72 * aim, -.146 + .08 * aim, .043 * slow, 'YXZ')).multiply(portraitGrip);
      shutter.sub(pole.fromArray(phoneCentre).multiplyScalar(Math.sqrt(build)).applyQuaternion(rim));
      tilt = -.555 + .496 * aim + .018 * breath;
      turnTo = (retarget ? -.317 : -.209) - .049 * slow;
    } else if (observer && !vehicle && !reading && !action && !zombie) {
      // A passer-by looks up briefly, only if the observer is in front.
      // Work in body space, including the pose of a seated passenger.
      target.copy(observer).applyMatrix4(result.copy(world).invert()).sub(center);
      const bearing = Math.atan2(target.x, -target.z);
      const range = Math.hypot(target.x, target.z), slope = Math.atan2(target.y, range);
      const dwell = smoothstep(cos((.84 + .34 * seed) * time + 7 * seed), -.19, .82);
      attention = (1 - smoothstep(range, .95, 3.32)) * (1 - smoothstep(Math.abs(bearing), .51, 1.24))
        * (1 - smoothstep(Math.abs(slope), .39, .93)) * (1 - .61 * walk) * dwell;
      if (sit || pose.gesture) attention *= .32;
      tilt = lerp(tilt, .68 * slope + .024 * slow - .038 * favor, attention);
      turnTo = lerp(turnTo, -.77 * bearing + .045 * poise, attention);
    }
    q.setFromEuler(angles.set(tilt, turnTo,
      .015 * slow + .052 * follow * across + .067 * atRest * poise + .063 * attention * favor
      + lead * (.161 + .074 * poise + .123 * lag) * free - .26 * wobble, 'YXZ'));
    const face = .61 + .39 * build + .036 * sin(47 * seed) + .048 * pedestrian;
    const depth = .91 + .09 * build + .037 * pedestrian, length = 1 + .037 * cos(31 * seed) + .035 * pedestrian;
    bind(head, center, face, length, depth);
    axis.copy(eyes.at).applyMatrix4(bones[head.index]);
    const lidTime = time % (3.5 + 1.8 * seed) - 2.48;
    const blink = smoothstep(Math.abs(lidTime), .012, lidTime < 0 ? .078 : .146);
    const squint = vehicle ? 0 : .056 + .041 * slow + .059 * look + .066 * glance + .056 * attention;
    const aperture = zombie ? .84 + .112 * poise + .028 * breath : blink * (1 - squint);
    const opening = .026 + .974 * aperture * (1 - stun);
    bind(eyes, axis, face, length * opening, depth);
    const gaze = row + gazeOffset * 4;
    data[gaze] = vehicle ? .31 * steer : across * (.37 * follow - .61 * look) + .027 * sin(4.1 * time);
    data[gaze + 1] = .055 + up * (.24 * look - .15 * follow) + .022 * breath - .52 * glance;
    data[gaze + 2] = opening;
    const near = row + detailOffset * 4;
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
      const wristRoll = handle ? .37 + .11 * slow : 0;
      const leading = s === reachSide;
      if (ride) {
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
        rim.setFromEuler(angles.set(-.34, 0, .337 * s - 2 * steer, 'XYZ'));
        c.set(.174 * s, -.031, .05).applyQuaternion(rim).add(target.set(0, .935, -.555)).divideScalar(height);
        bend(.305, .263, s * .48, -1, .3);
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
        const pad = .043 * Math.sqrt(build) * height;
        c.set(handle.x + .056 * cos(wristRoll) - pad * sin(wristRoll),
          handle.y + pad * cos(wristRoll) + .056 * sin(wristRoll), handle.z).applyMatrix4(result.copy(world).invert());
        bend(.305, .263, s * .23, -.76, .81);
      } else if (phone) {
        if (photo) c.copy(shutter);
        else c.set(.102 + .028 * poise, .218 + .094 * glance + .01 * slow,
          (retarget ? -.226 : -.328) - .013 * breath).applyMatrix4(bones[chest.index]);
        bend(.305, .263, photo ? .92 : .61, -1, .19);
      } else if (signal) {
        c.set(-.266 + .079 * sin(2.23 * time), .141 + (pointing ? .39 : .128) * gesture,
          -.27 - (pointing ? .213 : .079) * gesture).applyMatrix4(bones[chest.index]);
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
      if (ride) {
        q.setFromEuler(angles.set(1.43, s * 1.46, 0, 'XYZ')).premultiply(rim);
        fold = 1.14;
      } else if (drive) {
        q.setFromEuler(angles.set(2.07, 0, .32 * s, 'XYZ')).premultiply(rim);
        fold = 2.1;
      } else if (zombie) {
        if (leading) wrist(s, .17, -.72 + .36 * reach, 1, .96 + .33 * poise);
        else wrist(s, -.11, -1, .54, .19 + .27 * poise);
        fold = leading ? .78 - .62 * reach + .12 * poise : .48 + .15 * breath;
      } else if (handle) {
        q.setFromAxisAngle(pole.set(0, 1, 0), pose.yaw)
          .multiply(curl.setFromAxisAngle(pole.set(0, 0, 1), wristRoll)).multiply(luggage[i]);
        fold = 1.51;
      } else if (phone) {
        if (photo) q.copy(rim);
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
      const handLength = handle ? 1 / height : drive ? 1 : lerp(grip ? .9 : 1, clench ? .9 : 1, action);
      bind(hand, c, width, phone ? width : handLength);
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
