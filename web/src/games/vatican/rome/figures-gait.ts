import * as THREE from 'three';
import type { FigurePose } from './figures';
import type { Outfit } from './figures-clothes';
import { chest, eyes, head, type Joint, paletteOffset, pelvis, rowWidth, sides, turn } from './figures-mesh';

const { cos, sin, PI } = Math;
const { lerp, smoothstep } = THREE.MathUtils;
const sole = .087;

export function createGait(data: Float32Array, shadows: THREE.InstancedMesh) {
  const world = new THREE.Matrix4(), result = new THREE.Matrix4(), angles = new THREE.Euler();
  const bones = Array.from({ length: paletteOffset / 4 }, () => new THREE.Matrix4());
  const scale = new THREE.Vector3(), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0);
  const curl = new THREE.Quaternion();
  const axis = new THREE.Vector3(), pole = new THREE.Vector3(), center = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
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
    const ride = pose.pose === 'ride', sit = pose.pose === 'sit';
    const crouch = ride || sit ? 0 : THREE.MathUtils.clamp(pose.crouch ?? 0, 0, 1);
    const speed = pose.speed ?? 0, steer = ride ? pose.steer ?? 0 : 0;
    const walk = ride || sit ? 0 : smoothstep(Math.abs(speed), .025, .68);
    const run = walk * smoothstep(Math.abs(speed), 2.58, 3.5);
    const time = seconds + seed * 41, breath = sin(2.18 * time), slow = sin(.92 * time);
    const stride = pose.player ? 1.56 + .74 * run - .22 * crouch : 1.32 + .13 * seed;
    const distance = pose.distance ?? seconds * speed;
    let cycle = distance / (stride * height) + seed;
    if (pose.player && !ride) {
      // Keep the current support leg when changing between walk, crouch and sprint.
      if (seconds >= lastTime && seconds - lastTime < .25 && Math.abs(distance - lastDistance) < .65)
        cycle = playerCycle + (distance - lastDistance) / (stride * height);
      lastTime = seconds;
      lastDistance = distance;
      playerCycle = cycle;
    }
    const angle = (cycle - Math.floor(cycle)) * turn;
    const sway = lerp((seed < .5 ? -.033 : .033) + .014 * slow, .027 * sin(angle - .21), walk);

    q.setFromEuler(angles.set(ride ? pose.pitch ?? 0 : 0, -pose.yaw, ride ? pose.lean ?? 0 : 0, 'YXZ'));
    world.compose(center.set(pose.x, pose.y, pose.z), q, scale.setScalar(height));
    const doubleStep = cos(2 * angle - .32);
    const drop = lerp(.904 - .031 * doubleStep, .876 + .034 * doubleStep, run);
    const rest = lerp(.937, drop, walk);
    const py = ride ? .87 / height : sit ? .45 / height + .099 : lerp(rest, .49 - .017 * doubleStep * walk, crouch);
    center.set(ride || sit ? 0 : sway, py, ride ? .228 / height : sit ? 0 : .014 + .225 * crouch);
    const twist = walk * cos(angle) * .103;
    q.setFromEuler(angles.set(0, twist, ride || sit ? 0 : -.81 * sway, 'YXZ'));
    bind(pelvis, center, hips, 1, build);

    for (let i = 0; i < sides.length; i++) {
      const { s, hip, knee, ankle } = sides[i], foot = feet[i];
      a.copy(hip.at).applyMatrix4(bones[pelvis.index]);
      if (ride || sit) {
        foot.pitch = 0;
        foot.yaw = -.078 * s;
        c.set(ride ? .139 * s / height : .134 * s, sole + (ride ? .214 / height : 0),
          ride ? -.009 : -.402 + s * (.024 + .064 * seed));
        foot.lift = 0;
      } else {
        const t = cycle + .5 * (1 - i);
        const phase = t - Math.floor(t), stance = (pose.player ? .82 - .1 * run : .748) / stride;
        // On the pavement the foot travels exactly one metre backwards per
        // metre advanced. A Hermite return matches that velocity at both ends.
        const u = Math.max(0, (phase - stance) / (1 - stance));
        const travel = stride * (phase - smoothstep(u, 0, 1)) - .345;
        const roll = u > 0 ? -.49 + .68 * smoothstep(u, .25, .82) - (.15 + .44 * run) * sin(PI * u) :
          .19 * (1 - smoothstep(phase / stance, 0, .19)) - .49 * smoothstep(phase / stance, .68, 1);
        const pitch = foot.pitch = roll * walk;
        const toe = pitch < 0 ? -.172 : .064;
        foot.yaw = -s * (.09 + .14 * crouch + .033 * seed);
        foot.lift = walk * (.081 + .164 * run) * sin(PI * u) ** 2 * (1.44 - u);
        const dz = toe * (1 - cos(pitch)) + sole * sin(pitch);
        c.set(s * ((.116 - .04 * walk) * hips + .053 * crouch) + dz * sin(foot.yaw),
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

    if (!ride) {
      shade(0, sit ? -.23 : -.047, 0, .417, .395);
      for (const foot of feet) {
        const w = 1 - smoothstep(foot.lift, 0, .19);
        if (w > .12) shade(foot.at.x, foot.at.z - .052, foot.yaw, .119 * w, .221 * w);
      }
    }

    const lean = ride ? .264 : sit ? .114 : .021 + .058 * walk + .146 * run + .67 * crouch;
    const shoulderYaw = ride ? -.334 * steer : -twist + .113 * slow * (1 - walk);
    center.copy(chest.at).applyMatrix4(bones[pelvis.index]);
    q.setFromEuler(angles.set(-lean - .009 * breath, shoulderYaw, .95 * sway, 'YXZ'));
    bind(chest, center, build, 1 + .004 * breath, build);
    center.copy(head.at).applyMatrix4(bones[chest.index]);
    const glance = .27 * sin(.62 * time) + .088 * cos(1.51 * time);
    q.setFromEuler(angles.set(-.038 - .13 * crouch + .041 * cos(time) - walk * .028 * doubleStep,
      ride ? -.35 * steer : glance * (pose.player ? .16 : 1 - .64 * walk), .028 * slow, 'YXZ'));
    const face = .59 + .44 * build;
    bind(head, center, face);
    axis.copy(eyes.at).applyMatrix4(bones[head.index]);
    const blink = smoothstep(Math.abs(time % (3.5 + 1.8 * seed) - 2.48), .012, .111);
    bind(eyes, axis, face, face * (.13 + .87 * blink));

    for (const { s, shoulder, elbow, hand, fingers } of sides) {
      a.copy(shoulder.at).applyMatrix4(bones[chest.index]);
      const strap = (style === 'rucksack' && seed > .26 && s < 0) || (style === 'market' && s > 0);
      const camera = style === 'linen' && seed > .22 && (s > 0 || seed > .66);
      const pocket = (style === 'blazer' && seed > .37 && s > 0) || (style === 'breton' && seed < .62 && s < 0);
      if (ride) {
        // Rotate the grip around the same steering pivot as scooter.ts.
        const wheel = -.52 * steer;
        c.set((.306 * s * cos(wheel) + .067 * sin(wheel)) / height, 1.117 / height,
          (-.432 - .306 * s * sin(wheel) + .067 * cos(wheel) + .062) / height);
        bend(.305, .263, s * .54, -.84, .51);
      } else if (sit || strap || camera || pocket) {
        if (sit) c.set(s * .135, py + .125, -.281 + .03 * s * slow);
        else if (camera) c.set(s * .133, .19, -.167).applyMatrix4(bones[chest.index]);
        else if (pocket) c.set(s * .153, .158, s > 0 ? -.103 : -.188).applyMatrix4(bones[pelvis.index]);
        else c.set(s > 0 ? .217 : -.191, .245, s > 0 ? -.081 : -.102).applyMatrix4(bones[chest.index]);
        bend(.305, .263, s * .47, -1, .3);
      } else {
        const beat = -walk * s * cos(angle - .12);
        const swing = -.138 + (.41 + .32 * run) * beat + .061 * sin(time + s) + .38 * crouch - .25 * run;
        b.set(s * (.036 + .015 * run + .055 * crouch), -.302 * cos(swing), -.302 * sin(swing)).add(a);
        const flex = swing + .34 + .84 * run + .63 * crouch + .079 * beat + .079 * sin(.83 * time + 2 * s);
        c.set(-s * (.013 + .075 * run), -.261 * cos(flex), -.261 * sin(flex)).add(b);
      }
      link(shoulder, a, b, .305, build);
      link(elbow, b, c, .263, Math.sqrt(build));
      if (ride) {
        q.setFromEuler(angles.set(1.43, s * 1.46, 0, 'XYZ'));
        q.premultiply(curl.setFromEuler(angles.set(0, -.52 * steer, 0)));
      } else if (sit) q.setFromEuler(angles.set(1.37, .4 * s, 0, 'YXZ'));
      else if (strap) q.setFromUnitVectors(down, axis.set(-s * .64, .72, -.38).normalize());
      else if (camera) q.setFromUnitVectors(down, axis.set(-s, -.21, -.31).normalize());
      else if (pocket) q.setFromUnitVectors(down, axis.set(-s * .4, -1, .08).normalize());
      const grip = ride || (!sit && (camera || strap));
      bind(hand, c, Math.sqrt(build), grip ? .9 : 1);
      axis.copy(fingers.at).applyMatrix4(bones[hand.index]);
      q.multiply(curl.setFromEuler(angles.set(0, 0, -s * (ride ? 1.14 : grip ? .69 : .21 + run * .62))));
      bind(fingers, axis, Math.sqrt(build));
    }
  };
}
