import * as THREE from 'three';
import { solveTwoLink } from '../../engine/locomotion.ts';
import { plant } from '../football/athlete-motion.ts';
import { femur, fore, hipWidth, tibia, upper, type Fighter } from './boxer.ts';
import type { Pose } from './boxer-pose';
import { knuckles } from './gloves.ts';
import { sole } from './trunks.ts';

const { sin, cos, sqrt, max, min, abs } = Math;
const { lerp, clamp } = THREE.MathUtils;

export function rig(fighter: Fighter) {
  const { home, mesh, hip, chest, head, eyes, jaw, limbs, shoulder, width, skull } = fighter;
  const hips = new THREE.Vector3(), face = new THREE.Vector3(), ribs = new THREE.Vector3();
  const guard = limbs.map(() => new THREE.Vector3()), cover = limbs.map(() => new THREE.Vector3());
  const axis = new THREE.Vector3(), pole = new THREE.Vector3(), end = new THREE.Vector3();
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const basis = new THREE.Matrix4(), inverse = new THREE.Quaternion();
  const world = (p: THREE.Vector3) => p.applyQuaternion(mesh.quaternion).add(mesh.position);
  const local = (p: THREE.Vector3) => p.sub(mesh.position).applyQuaternion(inverse);

  // The shared bend plane gives both links the same roll. A third joint on
  // the angle bisector preserves elbow and knee volume in a tight guard.
  function bend(start: THREE.Bone, hinge: THREE.Bone, lower: THREE.Bone, a: number, b: number, leg: boolean) {
    // Leave a little bend at both limits without moving a planted boot.
    const goal = leg ? x : end;
    axis.subVectors(end, start.position).clampLength(abs(a - b) + .002, a + b - .0006);
    goal.addVectors(start.position, axis);
    solveTwoLink(start.position, goal, pole, a, b, hinge.position, goal);
    lower.position.copy(hinge.position);
    y.subVectors(start.position, hinge.position).normalize();
    z.crossVectors(axis, y).normalize();
    if (leg) z.negate();
    start.quaternion.setFromRotationMatrix(basis.makeBasis(x.crossVectors(y, z), y, z));
    y.subVectors(hinge.position, end).normalize();
    lower.quaternion.setFromRotationMatrix(basis.makeBasis(x.crossVectors(y, z), y, z));
    hinge.quaternion.slerpQuaternions(start.quaternion, lower.quaternion, .5);
  }

  function stance(p: Pose) {
    const { drop, flat, sit, turn, body, side, slip, hurt, relax, win, close, load, reach, tired } = p;
    const headShot = body ? 0 : hurt, gutShot = body ? hurt : 0;
    const recoil = headShot + .33 * p.block;
    const dip = .12 * slip + .102 * gutShot + .046 * p.lowGuard + .03 * tired
      + (body ? .118 : .014) * turn + (p.uppercut ? .123 : p.hook ? .057 : .023) * load;
    const shift = .021 * p.sway + .057 * side * slip - side * (.046 * hurt + .029 * turn);
    const drive = turn * (p.hook || p.uppercut ? .043 : -.018 + .191 * reach) - load * (p.jab ? .016 : .059);
    const lean = .159 - .053 * close + turn * (.105 * reach + (body ? .106 : 0)) + .069 * slip
      - .235 * recoil + .263 * gutShot + .065 * p.lowGuard + .085 * tired;
    const twist = lerp((home ? -.492 : -.341) + .067 * p.sway, side * (p.uppercut ? .54 : p.jab ? 1.01 : .84), turn)
      - side * (.19 * load + .32 * hurt - .23 * slip);
    const bank = .022 * p.sway + side * (.253 * slip - .132 * hurt - .103 * turn);
    const torsoTurn = win ? (home ? -.73 : .73) : lerp(twist, -.061, drop);
    const angle = lerp(win ? .092 : -lean + .047 * relax - .43 * sit, 1.575, flat);
    const sway = lerp(bank, home ? .068 : -.068, flat);
    mesh.rotation.y = -p.yaw;
    inverse.copy(mesh.quaternion).invert();
    // Reserve room for the crown and heels when the back hits the mat.
    const bound = (a: number, b: number) => 3.02 - max(.94 * abs(a) + .19 * abs(b), .75 * abs(b) + .53 * abs(a));
    const bx = bound(cos(p.yaw), sin(p.yaw)), bz = bound(sin(p.yaw), cos(p.yaw));
    mesh.position.set(lerp(p.x, clamp(p.x, -bx, bx), drop), 0, lerp(p.z, clamp(p.z, -bz, bz), drop));
    hip.position.set(lerp(-.039 + .028 * p.sway + drive - .089 * recoil, -.018, drop),
      lerp(.88 + .011 * p.bounce - dip + (win ? .052 : 0), .174, drop),
      shift * (1 - drop));
    hip.rotation.set(0, lerp(-.268 + .37 * (torsoTurn + .48), 0, drop), 1.29 * drop - .92 * sit, 'ZXY');

    for (const { s, boot, thigh } of limbs) {
      const front = s < 0, step = p.step && plant(p.step, s);
      const lift = step?.lift ?? 0, pivot = turn * (front ? (p.hook ? .33 : .07) : side > 0 ? .38 : .12);
      const pitch = lerp((front ? -.017 : -.16) - pivot - .21 * lift, front ? 1.13 : .17, p.legs);
      const toe = lerp((front ? -.06 : -.63) + .68 * pivot, front ? .18 : -.33, p.legs);
      const ankle = sole * cos(pitch) + max(-.189 * sin(pitch), .078 * sin(pitch));
      boot.rotation.set(0, toe, pitch, 'YXZ');
      boot.position.set(lerp((front ? .253 : -.274) + (step?.advance ?? 0), front ? .856 : .574, p.legs),
        ankle + .003 + .073 * lift, lerp(s * max(.109, .173 + s * (step?.lateral ?? 0)), front ? -.196 : .258, p.legs));
      thigh.position.set(0, 0, hipWidth * s).applyQuaternion(hip.quaternion);
      const dx = boot.position.x - hip.position.x - thigh.position.x, dz = boot.position.z - hip.position.z - thigh.position.z;
      hip.position.y = min(hip.position.y, boot.position.y + sqrt(max(0, (femur + tibia - .008) ** 2 - dx * dx - dz * dz)));
    }
    for (const { s, thigh, knee, shin, boot } of limbs) {
      thigh.position.add(hip.position);
      pole.set(1 - .88 * p.legs, p.legs, s * (s < 0 ? .24 : .49));
      end.copy(boot.position);
      bend(thigh, knee, shin, femur, tibia, true);
    }

    chest.position.copy(hip.position);
    chest.rotation.set(sway, torsoTurn, angle, 'ZXY');
    chest.scale.set(1 + .042 * p.chest, 1 + .006 * p.chest, 1 + .011 * p.chest);
    fighter.exertion.value = p.effort;
    head.position.set(.044, skull, 0).applyQuaternion(chest.quaternion).add(chest.position);
    head.position.y -= (.09 - .011 * p.settling) * flat;
    const chin = win ? .19 : -.079 - .114 * p.lowGuard - .129 * slip + .354 * headShot - .25 * gutShot - .38 * relax;
    const look = (home ? -1 : 1) * (p.intro ? .169 : .052);
    head.rotation.set(lerp(.36 * bank + side * hurt * .21, .27, flat),
      lerp(win ? torsoTurn : look + side * (.094 * slip + .465 * headShot), .17, flat), lerp(chin, 1.47, flat), 'ZXY');
    eyes.position.copy(head.position);
    eyes.quaternion.copy(head.quaternion);
    eyes.scale.y = max(.04, 1 - max(.92 * (hurt + flat), p.blink));
    jaw.position.set(0, -.008 * hurt - .004 * tired - .005 * turn - (win ? .008 : 0) - .004 * p.exhale, 0)
      .applyQuaternion(head.quaternion).add(head.position);
    jaw.quaternion.copy(head.quaternion);
    world(hips.copy(hip.position));
    world(face.copy(head.position));
    world(ribs.set(.041, .353, 0).multiply(chest.scale).applyQuaternion(chest.quaternion).add(chest.position));

    for (const [i, { s, arm }] of limbs.entries()) {
      arm.position.set(0, shoulder + .008 * p.shoulders, s * width)
        .multiply(chest.scale).applyQuaternion(chest.quaternion).add(chest.position);
      const lead = s < 0, tight = p.guard - p.lowGuard;
      const active = p.shot !== 'none' && s === side;
      const deflect = .042 * p.block, open = (active ? 0 : turn) * .69;
      const hand = guard[i].copy(head.position);
      const reach = lead ? .263 - .13 * close : home ? .048 : .084;
      const level = lead ? (home ? -.144 : -.113) : (home ? -.147 : -.094);
      hand.x += lerp(reach + (p.intro && lead ? .036 : 0), .116, open) + .018 * p.sway;
      hand.y += lerp(level - (p.intro ? .043 : 0), -.059, open) + .011 * p.shoulders - .073 * tired;
      hand.z += s * (lead ? .139 : .166);
      hand.lerp(x.set(.187 + (lead ? .01 : -.01) - deflect, -.021 + .022 * p.block, .089 * s).add(head.position), tight);
      hand.lerp(x.set(.311 - deflect, lead ? .463 : .436, .105 * s).add(chest.position), p.lowGuard);
      hand.x -= .097 * hurt;
      hand.y -= .182 * hurt;
      hand.z += s * .109 * hurt;
      hand.lerp(x.set(.172, -.553, .145 * s).add(arm.position), relax);
      if (win) hand.set(.069, .615 + .034 * s * p.shoulders, .217 * s).add(arm.position);
      hand.lerp(x.set(lead ? -.621 : -.187, .106 + .024 * p.settling, s * .598), drop);
      hand.lerp(x.set(lead ? .402 : -.076, lead ? .438 : .109, s * .348), sit);
      world(cover[i].copy(hand));
    }
  }

  function punch(p: Pose, other: Targets, defense: Pose) {
    const { side, hook, uppercut, extend, body, impact } = p;
    const blocked = impact === 'block' || (impact === 'none' && defense.guard >= .65 && !!defense.lowGuard === body);
    const evade = impact === 'slip' || (!body && impact === 'none' && defense.slip > .21);
    if (blocked) {
      local(x.copy(other.cover[side < 0 ? 1 : 0]));
      x.x -= hook ? .071 : .134;
      x.y -= uppercut ? .089 : 0;
      x.z += side * (hook ? .133 : .022);
    } else {
      local(x.copy(body ? other.ribs : other.face));
      x.x -= hook ? .095 : uppercut ? .119 : .175;
      x.y -= body ? 0 : uppercut ? .154 : .034;
      x.z += side * (hook ? (body ? .201 : .135) : body ? .047 : .019);
    }
    if (evade || impact === 'miss') {
      x.y = body ? 1.19 : 1.59;
      x.z = .038 * side;
      x.x += evade ? .174 : -.079;
    }
    // Limit tracking to the line the fighter committed to. A slip must
    // leave clear air, even when it starts halfway through a wind-up.
    x.z = clamp(x.z, hook ? -.51 : -.28, hook ? .51 : .28);
    const arc = sin(Math.PI * extend);
    end.x -= (p.jab ? .024 : .084) * p.load;
    end.y -= p.load * (uppercut ? .262 : body ? .15 : .037);
    end.z += side * p.load * (hook ? .179 : .047);
    end.lerp(x, extend);
    if (hook) {
      end.x += .06 * arc;
      end.y += .048 * arc;
      end.z += side * .166 * arc;
      pole.set(.16, -1 + .98 * extend, side * (.38 + extend));
    } else if (uppercut) {
      end.y -= .143 * arc;
      end.x += .071 * arc;
      pole.x = -.85 * extend;
    }
  }

  function hands(p: Pose, other: Targets, defense: Pose) {
    for (const [i, { s, arm, elbow, forearm, wrist }] of limbs.entries()) {
      const active = p.shot !== 'none' && s === p.side;
      const extend = active ? p.extend : 0;
      end.copy(guard[i]);
      pole.set(-.07, -1, s * (.39 - .21 * p.guard));
      if (active) {
        punch(p, other, defense);
        // The last few centimetres come from protraction of the shoulder,
        // never from stretching the arm or sliding the glove off the wrist.
        const span = arm.position.distanceTo(end);
        if (span > upper + fore + knuckles) {
          arm.position.lerp(end, min(.053, span - upper - fore - knuckles + .004) / span);
        }
      }
      if (p.win) pole.set(-.53, -.26, s);
      pole.lerp(x.set(s < 0 ? .92 : -.71, .07, s * .77), p.drop * (1 - .48 * p.sit));
      bend(arm, elbow, forearm, upper, fore + knuckles, false);
      y.subVectors(end, elbow.position).normalize();
      wrist.position.copy(end).addScaledVector(y, -knuckles);
      // Roll from a vertical guard to knuckles-down pronation, without
      // breaking the wrist or moving the solved contact point.
      const roll = p.uppercut ? 0 : extend;
      x.set(1 - roll, roll, s * (.61 + .41 * sin(Math.PI * roll))).projectOnPlane(y).normalize();
      wrist.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z.crossVectors(x, y)));
    }
  }
  return { stance, hands, hips, face, ribs, cover };
}
type Targets = ReturnType<typeof rig>;
