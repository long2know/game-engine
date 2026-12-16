import * as THREE from 'three';
import { barPivot, barYaw, gripRake, handleGrip } from '../ride';
import type { FigurePose } from './figures';
import type { Outfit } from './figures-clothes';
import { chest, eyes, gazeOffset, head, type Joint, paletteOffset, pelvis, rowWidth, sides, turn } from './figures-mesh';

const { cos, sin, PI } = Math;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const sole = .087;
const grips = sides.map(({ s }) => {
  const { base, axis } = handleGrip(s);
  return new THREE.Vector3(...base).addScaledVector(new THREE.Vector3(...axis).normalize(), .099);
});

export function createGait(data: Float32Array, shadows: THREE.InstancedMesh) {
  const world = new THREE.Matrix4(), result = new THREE.Matrix4(), angles = new THREE.Euler();
  const bones = Array.from({ length: paletteOffset / 4 }, () => new THREE.Matrix4());
  const scale = new THREE.Vector3(), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0);
  const curl = new THREE.Quaternion(), rim = new THREE.Quaternion();
  const axis = new THREE.Vector3(), pole = new THREE.Vector3(), center = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const target = new THREE.Vector3(), palm = new THREE.Vector3();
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

  function link(joint: Joint, from: THREE.Vector3, to: THREE.Vector3, length: number, width: number) {
    axis.subVectors(to, from);
    const span = axis.length();
    q.setFromUnitVectors(down, axis.multiplyScalar(1 / span));
    bind(joint, from, width, span / length);
  }

  function shade(x: number, z: number, yaw: number, w: number, d: number) {
    result.makeRotationY(yaw).scale(scale.set(w, 1, d)).setPosition(x, .009, z).premultiply(world);
    shadows.setMatrixAt(shadows.count++, result);
  }

  return (pose: FigurePose, instance: number, seconds: number, height: number, build: number, hips: number,
    seed: number, style?: Outfit) => {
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
    const time = seconds + seed * 41, breath = sin((1.47 + .49 * seed) * time), slow = sin(.92 * time);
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
    const angle = (cycle - Math.floor(cycle)) * turn;
    const lurch = zombie ? lerp(.48 * sin(1.86 * time), sin(angle - .42), walk) : 0;
    const wobble = stun ? stun * sin(8.1 * time) : 0;
    const transfer = smoothstep(sin((.31 + .13 * seed) * time), -.47, .47) * 2 - 1;
    const sway = lerp(.032 * transfer + .006 * slow, .026 * sin(angle - .21) + .003 * sin(2 * angle), walk)
      + .046 * lurch + .055 * wobble;

    q.setFromEuler(angles.set(vehicle ? pose.pitch ?? 0 : 0, -pose.yaw, vehicle ? pose.lean ?? 0 : 0, 'YXZ'));
    world.compose(center.set(pose.x, pose.y, pose.z), q, scale.setScalar(height));
    const doubleStep = cos(2 * angle - .32);
    const drop = lerp(.904 - .031 * doubleStep, .876 + .034 * doubleStep, run);
    const rest = lerp(.937 - .006 * (1 - transfer * transfer), drop, walk) - (zombie ? .051 + .037 * lurch : 0) - .17 * stun;
    const py = ride ? .87 / height : sit ? .45 / height + .099 : lerp(rest, .49 - .017 * doubleStep * walk, crouch);
    center.set(ride || sit ? 0 : sway, py, ride ? .228 / height : sit ? 0 : .014 + .225 * crouch);
    const twist = walk * cos(angle) * .103;
    q.setFromEuler(angles.set(0, twist, ride || sit ? 0 : -.81 * sway, 'YXZ'));
    bind(pelvis, center, hips, 1, build);

    for (let i = 0; i < sides.length; i++) {
      const { s, hip, knee, ankle } = sides[i], foot = feet[i];
      a.copy(hip.at).applyMatrix4(bones[pelvis.index]);
      if (drive) {
        foot.pitch = .27;
        foot.yaw = -.04 * s;
        c.set(.112 * s / height, .393 / height, (-.548 - .032 * s) / height);
        foot.lift = 0;
      } else if (ride || sit) {
        foot.pitch = 0;
        foot.yaw = -.078 * s;
        c.set(ride ? .139 * s / height : .134 * s, sole + (ride ? .214 / height : 0),
          ride ? -.009 : -.402 + s * (.024 + .064 * seed));
        foot.lift = 0;
      } else {
        // The trailing shoe scuffs the ground and lands late without sliding the planted foot.
        const drag = zombie && !i, t = cycle + (zombie ? .57 : .5) * (1 - i);
        const phase = t - Math.floor(t);
        const stance = (zombie ? (drag ? .78 : .664) : pose.player ? .82 - .1 * run : .748) / stride;
        // On the pavement the foot travels exactly one metre backwards per
        // metre advanced. A Hermite return matches that velocity at both ends.
        const u = Math.max(0, (phase - stance) / (1 - stance));
        const travel = stride * (phase - smoothstep(u, 0, 1)) - (drag ? .241 : .345);
        const roll = u > 0 ? -.49 + .68 * smoothstep(u, .25, .82) - (.15 + .44 * run) * sin(PI * u) :
          .19 * (1 - smoothstep(phase / stance, 0, .19)) - .49 * smoothstep(phase / stance, .68, 1);
        const pitch = foot.pitch = roll * walk * (drag ? .28 : 1);
        const toe = pitch < 0 ? -.172 : .064;
        foot.yaw = -s * ((drag ? .29 : .09) + .14 * crouch + .033 * seed);
        const arc = walk * sin(PI * u) ** 2;
        foot.lift = (drag ? .021 : .081 + .164 * run) * arc * (1.44 - u);
        const dz = toe * (1 - cos(pitch)) + sole * sin(pitch);
        c.set(s * ((.112 - .044 * walk) * hips + .053 * crouch + .017 * arc) + dz * sin(foot.yaw),
          sole * cos(pitch) + toe * sin(pitch) + foot.lift,
          lerp(s * (.041 + .035 * seed), travel, walk) + dz * cos(foot.yaw));
      }
      foot.at.copy(c);
      bend(.433, .423, s * (ride ? .51 : .064 + .28 * crouch), 0, -1);
      link(hip, a, b, .433, hips);
      link(knee, b, c, .423, Math.sqrt(hips));
      q.setFromEuler(angles.set(foot.pitch, foot.yaw, 0, 'YXZ'));
      bind(ankle, c, Math.sqrt(hips), 1, 1);
    }

    if (!vehicle) {
      shade(0, sit ? -.23 : -.047, 0, .417, .395);
      for (const foot of feet) {
        const w = 1 - smoothstep(foot.lift, 0, .19);
        if (w > .12) shade(foot.at.x, foot.at.z - .052, foot.yaw, .119 * w, .221 * w);
      }
    }

    const lean = ride ? .264 : drive ? .13 : sit ? .114 : .021 + .058 * walk + .146 * run + .67 * crouch
      + (zombie ? (.23 + .094 * lurch) * (1 - action) : 0) + .21 * strike - .12 * windup - .48 * stun
      + hold * (rising ? .12 : .23 - .32 * lift);
    const shoulderYaw = vehicle ? (ride ? -.334 : -.15) * steer : -twist + (.052 * transfer + .03 * slow) * (1 - walk)
      + .14 * lurch + .45 * strike - .31 * windup + .2 * wobble;
    center.copy(chest.at).applyMatrix4(bones[pelvis.index]);
    q.setFromEuler(angles.set(-lean - .009 * breath, shoulderYaw, .95 * sway, 'YXZ'));
    bind(chest, center, build, 1 + .004 * breath, build);
    center.copy(head.at).applyMatrix4(bones[chest.index]);
    // The eyes find a point of interest first. Hold the look, then let the
    // head catch up and settle rather than continually panning side to side.
    const interval = 4.27 + 2.11 * seed, scan = Math.floor(time / interval), t = time - scan * interval;
    const interest = sin(2.41 * scan + 17 * seed) * (pose.player ? .16 : 1 - .59 * walk) * (1 - action);
    const look = interest * smoothstep(t, .51, .63) * (1 - smoothstep(t, 2.22, 2.38));
    const follow = interest * smoothstep(t, .6, 1.14) * (1 - smoothstep(t, 2.35, 2.98));
    q.setFromEuler(angles.set(-.029 - .13 * crouch + .021 * cos(time) - .04 * follow - walk * .023 * doubleStep + .56 * stun,
      vehicle ? -.35 * steer : .36 * follow + .047 * slow - .027 * transfer,
      .019 * slow + .048 * follow + (zombie ? .17 + .085 * lurch : 0) - .26 * wobble, 'YXZ'));
    const face = .61 + .39 * build + .036 * sin(47 * seed), depth = .91 + .09 * build;
    const length = 1 + .037 * cos(31 * seed);
    bind(head, center, face, length, depth);
    axis.copy(eyes.at).applyMatrix4(bones[head.index]);
    const blink = smoothstep(Math.abs(time % (3.5 + 1.8 * seed) - 2.48), .012, .109);
    const opening = .026 + .974 * blink * (1 - stun);
    bind(eyes, axis, face, length * opening, depth);
    const gaze = row + gazeOffset * 4;
    data[gaze] = vehicle ? .31 * steer : .33 * follow - .57 * look + .038 * sin(4.1 * time);
    data[gaze + 1] = .06 - .12 * look + .037 * breath;
    data[gaze + 2] = opening;

    for (let i = 0; i < sides.length; i++) {
      const { s, shoulder, elbow, hand, fingers } = sides[i];
      a.copy(shoulder.at).applyMatrix4(bones[chest.index]);
      const strap = (style === 'rucksack' && seed > .26 && s < 0) || (style === 'market' && s > 0);
      const camera = style === 'linen' && seed > .22 && (s > 0 || seed > .66);
      const pocket = (style === 'blazer' && seed > .37 && s > 0) || (style === 'breton' && seed < .62 && s < 0);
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
        c.set(s * (.067 + .043 * lurch), .047 - .096 * s + .102 * s * lurch,
          -.472 - .061 * s * cos(angle + .36)).add(a);
        bend(.305, .263, s * .59, -1, .2);
      } else if (sit || strap || camera || pocket) {
        if (sit) c.set(s * .135, py + .125, -.281 + .03 * s * slow);
        else if (camera) c.set(s * .133, .19, -.167).applyMatrix4(bones[chest.index]);
        else if (pocket) c.set(s * .153, .158, s > 0 ? -.103 : -.188).applyMatrix4(bones[pelvis.index]);
        else c.set(s > 0 ? .217 : -.191, .245, s > 0 ? -.081 : -.102).applyMatrix4(bones[chest.index]);
        bend(.305, .263, s * .47, -1, .3);
      } else {
        const beat = -walk * s * cos(angle - .12);
        const swing = -.138 + (.36 + .073 * seed + .32 * run) * beat + .041 * sin(time + s) + .38 * crouch - .25 * run;
        b.set(s * (.036 + .015 * run + .055 * crouch), -.302 * cos(swing), -.302 * sin(swing)).add(a);
        const flex = swing + .34 + .84 * run + .63 * crouch + .079 * beat + .079 * sin(.83 * time + 2 * s);
        c.set(-s * (.013 + .075 * run), -.261 * cos(flex), -.261 * sin(flex)).add(b);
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
      link(elbow, b, c, .263, Math.sqrt(build));
      if (ride) {
        q.setFromEuler(angles.set(1.43, s * 1.46, 0, 'XYZ')).premultiply(rim);
      } else if (drive) {
        q.setFromEuler(angles.set(2.07, 0, .32 * s, 'XYZ')).premultiply(rim);
      } else if (zombie) {
        q.setFromUnitVectors(down, axis.set(-.13 * s, -.66 + .3 * s * lurch, -1).normalize());
      } else if (sit) q.setFromEuler(angles.set(1.37, .4 * s, 0, 'YXZ'));
      else if (strap) q.setFromUnitVectors(down, axis.set(-s * .64, .72, -.38).normalize());
      else if (camera) q.setFromUnitVectors(down, axis.set(-s, -.21, -.31).normalize());
      else if (pocket) q.setFromUnitVectors(down, axis.set(-s * .4, -1, .08).normalize());
      else q.multiply(curl.setFromEuler(angles.set(-.083, s * (.21 + .078 * slow), -.044 * s)));
      if (action) q.slerp(curl.setFromUnitVectors(down, palm.normalize()), action);
      const grip = vehicle || (!sit && !zombie && (camera || strap));
      const fold = drive ? 2.1 : ride ? 1.14 : grip ? .69 : zombie ? .38 : .35 + .057 * breath + run * .56;
      const width = Math.sqrt(build) * (s > 0 ? 1 + .28 * strike : 1);
      bind(hand, c, width, drive ? 1 : lerp(grip ? .9 : 1, clench ? .9 : 1, action));
      axis.copy(fingers.at).applyMatrix4(bones[hand.index]);
      q.multiply(curl.setFromEuler(angles.set(0, 0, -s * lerp(fold, clench, action))));
      bind(fingers, axis, width, drive ? .86 : 1);
    }
  };
}
