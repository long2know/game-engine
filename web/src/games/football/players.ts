import * as THREE from 'three';
import type { RunningFinish } from '../basketball/finish';
import type { between } from '../sideline/field';
import { pivotFoot } from '../../engine/footing';
import { sampleBlink, sampleBreath } from '../../engine/living-body';
import { solveTwoLink } from '../../engine/locomotion';
import { athleteBatch } from './athlete-batch';
import { courtAnimation } from './athlete-court';
import { athleteTravel, footwork, plant, runningContact, sightline, type BallPosition } from './athlete-motion';
import { accessory, crown, head, joints, limbs, pelvis, torso } from './athlete-model';
import type { Position } from './match';

export type AthleteMode = 'football' | 'soccer' | 'basketball';
export type UniformStyle = AthleteMode | 'hockey' | 'rugby' | 'volleyball' | 'lacrosse' | 'handball' | 'baseball';

export interface PlayerPose extends ReturnType<typeof between> {
  home: boolean;
  role: Position | 'GK' | 'DF' | 'MF' | 'FW' | 'PG' | 'SG' | 'SF' | 'PF' | 'C';
  number: number;
  pose: 'ready' | 'move' | 'block' | 'throw' | 'catch' | 'tackle' | 'down' | 'juke' | 'dive' | 'jump' | 'kick'
    | 'slide' | 'save' | 'throwIn' | 'challenge' | 'celebrate'
    | 'dribble' | 'gather' | 'shoot' | 'runner' | 'layup' | 'dunk' | 'chestPass' | 'guard' | 'steal' | 'contest' | 'rebound';
  /** Normalized action time, from anticipation (0) to follow-through (1). */
  progress: number;
  /** Lead side in the athlete's frame (-1 or +1); celebration: wings (0), fist pump (1), salute (2). */
  variant?: number;
  carrier: boolean;
  finish?: RunningFinish;
  turn?: { angle: number; progress: number };
  /** World-space center of the basketball while the hands control it. */
  ballTarget?: THREE.Vector3;
  /** Optional world-space wrist contacts for held equipment. */
  leftHandTarget?: THREE.Vector3;
  rightHandTarget?: THREE.Vector3;
  lift?: number;
}

const { sin, cos, PI } = Math;
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const tau = PI * 2;

// One two-step cycle: ankle advance, sole clearance and toe angle. Keep
// the planted part moving backwards at field speed, then recover heel first.
const gait = [
  [.31, 0, .06], [-.15, 0, 0], [-.59, 0, -.6], [-.745, .202, -1.12],
  [-.612, .435, -1.27], [-.182, .426, -.98], [.245, .317, -.43], [.516, .151, .071],
];
function step(phase: number, channel: number) {
  const u = (phase - Math.floor(phase)) * gait.length, i = Math.floor(u), t = u - i;
  const a = gait[(i + 7) % 8][channel], b = gait[i % 8][channel];
  const c = gait[(i + 1) % 8][channel], d = gait[(i + 2) % 8][channel];
  return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

function pulse(t: number, up: number, release: number) {
  return smoothstep(t, 0, up) * (1 - smoothstep(t, release, 1));
}
function arc(t: number) {
  return t > 0 && t < 1 ? 4 * t * (1 - t) : 0;
}

// Crown offset, depth, height and width. The same skull and hairline
// support a close crop, swept part, high brush and two lengths of curls.
const cuts = [
  [0, 0, .96, .78, .97], [.002, .022, 1.07, 1.1, 1.04], [.019, -.009, 1.06, 1.18, 1.01],
  [0, 0, 1.04, 1.08, 1.02], [0, 0, 1.12, 1.24, 1.14],
];

export function createPlayers(scene: THREE.Scene, low: boolean, mode: AthleteMode = 'football',
  sport: UniformStyle = mode, reduced = false) {
  return playerRig(athleteBatch(scene, low, mode, sport), reduced);
}

export function playerRig(batch: ReturnType<typeof athleteBatch>, reduced: boolean) {
  const { low, mode, sport, root, bind } = batch;
  const soccer = mode === 'soccer', basketball = mode === 'basketball', unpadded = mode !== 'football';
  const metres = sport === 'football' ? .9144 : 1;
  const ball = new THREE.Vector3(), carry = new THREE.Vector3();
  const leftHand = new THREE.Vector3(), rightHand = new THREE.Vector3(), skull = new THREE.Vector3();
  const leftFoot = new THREE.Vector3(), rightFoot = new THREE.Vector3(), inverse = new THREE.Matrix4();
  const hips = new THREE.Vector3(), shoulder = new THREE.Vector3(), socket = new THREE.Vector3();
  const hinge = new THREE.Vector3(), wrist = new THREE.Vector3();
  const upperBody = new THREE.Vector3();
  const sides = limbs.map(limb => ({ ...limb, ankle: new THREE.Vector3(), target: new THREE.Vector3(),
    wide: 0, pitch: 0, yaw: 0, lift: 0 }));
  const direction = new THREE.Vector3(), pole = new THREE.Vector3(), fingers = new THREE.Vector3();
  const court = basketball ? courtAnimation(carry, shoulder, wrist, pole, fingers) : null;
  const down = new THREE.Vector3(0, -1, 0), point = new THREE.Vector3();
  const angles = new THREE.Euler(), q = new THREE.Quaternion();
  const waist = new THREE.Quaternion(), chest = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const left = runningContact(0, 1, 0), right = runningContact(0, 1, 0);
  const travel = { speed: 0, forward: 0, across: 0 };
  const breath = { chest: 0, shoulders: 0, exhale: 0, effort: 0 };

  function segment(bone: number, from: THREE.Vector3, to: THREE.Vector3, radius: number, length: number) {
    direction.subVectors(to, from);
    const span = direction.length();
    q.setFromUnitVectors(down, direction.normalize());
    bind(bone, from, q, radius, span / length);
  }

  function pose(id: number, p: PlayerPose, focus?: BallPosition) {
    const kit = batch.begin(id, p);
    const { line, strong, height, width, depth, muscle, keeper, headScale, faceWidth } = kit;
    const seed = (kit.seed + 1) * .5;
    const { seconds } = p;
    sampleBreath(seconds, seed, p.distance * metres, p.exertion, breath);
    const closure = sampleBlink(seconds, seed);
    batch.face(reduced ? 0 : closure, reduced ? 0 : breath.exhale, breath.effort);
    athleteTravel(p, travel);
    const slot = id % 11, qb = p.role === 'QB';
    const lead = p.variant && p.pose !== 'celebrate' ? Math.sign(p.variant) : kit.lead;
    root.makeRotationY(-p.yaw).scale(point.setScalar(height)).setPosition(p.x, p.lift ?? 0, p.z);
    if (p.leftHandTarget || p.rightHandTarget) inverse.copy(root).invert();

    const ready = p.pose === 'ready' || (soccer && p.pose === 'move' && p.speed < .18);
    const handDown = ready && line && (p.role === 'DL' || slot === 8 || p.number % 3 === 0);
    const block = p.pose === 'block', pass = p.pose === 'throw', catchBall = p.pose === 'catch';
    const tackle = p.pose === 'tackle', fallen = p.pose === 'down';
    const save = p.pose === 'save', dive = p.pose === 'dive', throwIn = p.pose === 'throwIn';
    const t = clamp(p.progress, 0, 1), stretch = dive || save ? smoothstep(t, .03, .5) : 0;
    const fall = dive || save ? smoothstep(t, .5, .96) : tackle || fallen ? smoothstep(t, .02, .92) : 0;
    const load = pass || throwIn ? smoothstep(t, 0, .32) : 0, fire = pass || throwIn ? smoothstep(t, .31, .64) : 0;
    const follow = pass || throwIn ? smoothstep(t, .61, 1) : 0;
    const reach = catchBall ? smoothstep(t, 0, .59) * (1 - .75 * smoothstep(t, .76, 1)) : 0;
    const juke = p.pose === 'juke' ? pulse(t, .24, .65) : 0, feint = lead * juke * (2 * smoothstep(t, .23, .61) - 1);
    const slide = p.pose === 'slide' ? pulse(t, .41, .73) : 0;
    const challenge = p.pose === 'challenge' ? pulse(t, .39, .55) : 0;
    const kick = p.pose === 'kick' ? pulse(t, .26, .76) : 0;
    const windup = kick * (1 - smoothstep(t, .27, .53)), through = kick * smoothstep(t, .53, .76);
    const strike = kick - windup - through;
    const leap = p.pose === 'jump' ? arc((t - .13) / .74) : 0;
    const dip = p.pose === 'jump' ? pulse(t, .13, .87) - leap : 0;
    const cheer = p.pose === 'celebrate' ? smoothstep(t, 0, .23) : 0;
    const style = Math.floor(Math.abs(p.variant ?? id)) % 3;
    const hop = cheer && style === 1 ? arc((t - .15) / .5) : 0;
    const contact = block ? smoothstep(t, 0, .47) : 0;
    const cradle = qb && !fallen && !tackle && !dive ? 1 - smoothstep(p.speed, 4.1, 6.7) : 0;
    const drive = (ready && !basketball) || pass || throwIn || p.pose === 'celebrate' ? 0 : smoothstep(p.speed, .1, 2.8);
    const effort = drive * (.65 + .35 * smoothstep(p.speed, 2, 8));
    const strideLength = (3.68 - .32 * strong) * kit.cadence;
    const phase = p.stride / (strideLength * height) + id * .38197 + .23;
    const beat = phase * tau, swing = sin(beat), bounce = sin(beat * 2);
    const guard = p.pose === 'guard', braced = block || guard || keeper;
    const steps = !ready && (block || guard || p.pose === 'move' || p.pose === 'dribble')
      ? footwork(p, height, kit.cadence, id * .38197, braced, travel) : undefined;
    const shuffle = steps?.amount ?? 0;
    const bank = (p.pose === 'move' || p.pose === 'dribble') && !p.lift ? p.bank : 0;
    const cut = bank * (1 - shuffle) + .53 * feint + lead * (.26 * slide - .23 * kick - .19 * challenge);
    const motion = court?.begin(p, kit, root, t, lead, drive, beat, cut, reduced);
    const jump = motion?.jump ?? .127 * reach * reach + .56 * leap + .32 * hop;
    let lean = .082 + (unpadded ? .206 : .293) * effort + .045 * bounce * drive + .04 * strong;
    let twist = -.206 * drive * cos(beat + .69) * kit.swing;
    let y = 1.044 - drive * (.054 + .049 * bounce) - .128 * Math.abs(cut);
    let x = 0, shift = 0, glance = 0;
    if (motion?.settling) {
      x = motion.x * (1 - drive);
      y = lerp(motion.y, y, drive);
      lean = lerp(motion.lean, lean, drive);
      twist = lerp(motion.twist, twist, drive);
      shift = motion.shift * (1 - drive);
    } else if (motion) {
      ({ x, y, lean, twist, shift } = motion);
    } else if (ready) {
      // Three-point stances stay braced. Backs transfer weight over their
      // planted feet, pausing to scan either side on a separate cadence.
      const offset = id * 2.463 + p.number * .81;
      const sway = reduced ? 0 : sin(seconds * (1.02 + .17 * kit.seed) + 1.83 * offset);
      shift = (2 * smoothstep(sway, -.83, .83) - 1) * (handDown ? .21 : line ? .46 : 1);
      const look = reduced ? 0 : sin(seconds * (.91 + .15 * kit.seed) + 1.31 * offset);
      glance = (smoothstep(look, .67, .96) - smoothstep(-look, .72, .99)) * (qb ? .59 : line ? .12 : .31);
      y = (handDown ? .704 : line ? .786 : qb ? .977 : .883) + .023 * kit.seed + .016 * shift * shift;
      x = handDown ? -.425 : line ? -.277 : -.112;
      lean = (handDown ? 1.354 : line ? .88 : qb ? .2 : .55) + .047 * kit.seed + .037 * shift * lead;
      twist = lead * (line ? .057 : .23) + .044 * shift + .18 * glance;
      if (soccer) {
        y = (keeper ? .895 : 1.025) + .018 * kit.seed;
        x = keeper ? -.108 : -.03;
        lean = (keeper ? .43 : .14) + .049 * shift * lead;
        twist *= keeper ? .28 : .55;
      }
    } else if (block) {
      lean = .53 + .13 * contact + .055 * swing;
      y = .826 - .05 * contact + .027 * bounce;
      x = -.203;
      twist = -.12 * swing;
    } else if (pass) {
      twist = -.25 - .8 * load + 1.24 * fire + .42 * follow;
      lean = .12 - .26 * load + .31 * fire + .24 * follow;
      x = -.12 * load + .22 * fire;
      y = .956 + .046 * fire - .05 * follow;
    } else if (throwIn) {
      lean = -.09 - .27 * load + .54 * fire + .19 * follow;
      x = -.13 * load + .24 * fire;
      y = .995 + .032 * fire - .061 * follow;
    } else if (dive || save) {
      y = lerp(y, save ? 1.28 : 1.075, stretch) - (save ? 1.06 : .83) * fall;
      lean = lerp(lean, save ? 1.22 : 1.405, stretch);
      lean = lerp(lean, 1.51, fall);
      twist = lerp(twist, lead * (save ? .48 : -.135), stretch);
      x = -.145 * fall;
    } else if (slide || challenge) {
      lean = lerp(lean, -.86, slide) - .17 * challenge;
      twist = lerp(twist, lead * .64, slide + challenge);
      y = lerp(y, .213, slide) - .17 * challenge;
      x = -.163 * slide + .08 * challenge;
    } else if (kick) {
      twist = twist * (1 - kick) + lead * (.54 * windup - .31 * strike - .71 * through);
      lean = lean * (1 - kick) + .41 * windup + .02 * strike - .18 * through;
      y = lerp(y, .951, kick) - .039 * windup + .045 * through;
    } else if (juke) {
      y -= .117 * juke;
      lean += .17 * juke;
      twist = lerp(twist, -.43 * feint, juke);
      glance = -.32 * feint;
    } else if (p.pose === 'jump') {
      y -= .133 * dip;
      lean = lerp(lean, soccer ? -.2 + .53 * smoothstep(t, .41, .6) : .138, leap) + .18 * dip;
      twist *= 1 - .78 * leap;
    } else if (p.pose === 'celebrate') {
      if (basketball) {
        y = lerp(.952, y, cheer);
        x = -.064 * (1 - cheer);
        lean = .24;
      }
      lean = lerp(lean, style === 0 ? .28 : -.16, cheer);
      twist = lerp(twist, .22 * sin(t * tau) * lead, cheer);
    } else if (catchBall) {
      if (keeper) y = lerp(.968, y, reach);
      lean = lerp(keeper ? .196 : lean, .047, reach);
      twist *= 1 - reach;
    } else if (tackle || fallen) {
      lean = lerp(tackle ? .78 : .47, 1.511, fall);
      y = lerp(tackle ? .825 : .893, .249 * depth, fall);
      twist = lerp(twist, fallen ? -.33 : .19 * lead, fall);
      x = -.145 * fall;
    } else if (p.carrier) {
      twist = lerp(twist * .59, -.32, cradle);
      y -= .052 * cradle;
    }
    if (steps) {
      const weight = steps.weight * shuffle, shiftBeat = sin(steps.phase * tau);
      if (!block && !guard) {
        y = lerp(y, keeper ? .844 : .935, weight);
        lean = lerp(lean, keeper ? .406 : .135, weight);
        twist = lerp(twist, keeper ? 0 : -.28, weight);
      }
      y -= .033 * weight * shiftBeat ** 2;
      shift += weight * (.68 * shiftBeat + .48 * steps.across);
    }
    const tracking = focus && !p.carrier && (p.pose === 'move' || guard || catchBall || p.pose === 'jump' ||
      p.pose === 'contest' || p.pose === 'rebound' || (unpadded && ready)) ? sightline(p, focus, height) : undefined;
    if (tracking) twist += .23 * tracking.yaw;
    const breathe = reduced ? 0 : 1 - .84 * Math.max(fall, stretch, slide);
    const ribs = breathe * breath.chest, rise = 1 + .024 * breathe * breath.shoulders;
    const breadth = width * (1 + .018 * ribs);
    const bodyDrive = motion?.drive ?? drive;
    const pivot = !jump && !p.lift && sport !== 'hockey' && (guard || ready || p.pose === 'dribble' || p.pose === 'move')
      ? p.pivot : 0;
    const running = (p.pose === 'move' || motion?.dribble || p.finish) && !keeper
      ? bodyDrive * (1 - shuffle) : 0;
    const rightPitch = step(phase, 2) * effort, leftPitch = step(phase + .5, 2) * effort;
    if (running) {
      runningContact(phase, strideLength, rightPitch, right, travel);
      runningContact(phase + .5, strideLength, leftPitch, left, travel);
    }
    const support = running * (right.load - left.load);
    hips.set(x + .041 * shift * lead, y + jump - .029 * Math.abs(support),
      bodyDrive * .024 * cos(beat) + .066 * cut + .058 * shift + .086 * feint + .031 * support);
    const roll = Math.max(stretch, fall);
    waist.setFromEuler(angles.set(cut * .29 + .057 * support, bodyDrive * .126 * cos(beat + .69) * (1 - roll) + .028 * shift + .56 * pivot,
      -lean * .46 * (1 + roll), 'XZY'));
    chest.setFromEuler(angles.set(cut - .046 * swing * bodyDrive + .027 * shift - .041 * support, twist, -lean, 'XZY'));
    for (const leg of sides) {
      const { s, thigh, ankle } = leg;
      const cycle = phase + (s < 0 ? .5 : 0), leading = lead === s;
      let stride = lerp(-.095 * lead * s, step(cycle, 0), effort);
      let wide = lerp(.19, .124, drive) + .057 * Math.abs(cut), pitch = s < 0 ? leftPitch : rightPitch;
      let lift = Math.max(0, step(cycle, 1)) * effort;
      if (running) {
        const contact = s < 0 ? left : right;
        stride = lerp(stride, contact.stride - x, running);
        wide += running * s * contact.lateral / width;
        if (!contact.swing) lift *= 1 - running;
      }
      if (basketball && p.pose === 'celebrate' && !jump) {
        stride = -.141 * s * kit.lead - x;
        wide = .263;
      } else if (court && motion) {
        ({ stride, wide, lift, pitch } = court.leg(motion, s, stride, wide, lift, pitch));
      } else if (ready) {
        stride = -lead * s * (soccer ? .122 : line ? .165 : qb ? .113 : .245);
        wide = keeper ? .345 : line ? .288 : .208;
      } else if (block) {
        stride = -.092 - s * lead * .267 + .09 * s * swing;
        wide = .278;
        lift *= .15;
        pitch *= .24;
      } else if (pass || throwIn) {
        stride = -s * (.225 + .11 * load) - x;
        wide = .231;
        pitch = pass && s > 0 ? -.6 * fire : 0;
      } else if (kick) {
        // Keep the supporting foot under the hip. The opposite instep
        // passes the ball near the ground before the high follow-through.
        stride = stride * (1 - kick) + (leading ? -.69 * windup + .326 * strike + .9 * through : .077 * kick);
        lift = lift * (1 - kick) + (leading ? .39 * windup + (soccer ? .421 : .716) * through : 0);
        wide = lerp(wide, leading ? .202 : .116, kick);
        pitch = pitch * (1 - kick) - (leading ? 1.14 * windup + .43 * strike + .12 * through : 0);
      } else if (juke) {
        stride = lerp(stride, leading ? -.217 : .163, juke);
        wide = lerp(wide, leading ? .226 : .39, juke);
        lift = lerp(lift, leading ? .107 : 0, juke);
        pitch = lerp(pitch, leading ? -.56 : 0, juke);
      } else if (slide || challenge) {
        stride = lerp(stride, leading ? .937 : .266, slide);
        stride = lerp(stride, leading ? .707 : -.476, challenge);
        wide = lerp(wide, leading ? .169 : .294, slide + challenge);
        lift = lerp(lift, leading ? .039 : 0, slide + challenge);
        pitch = lerp(pitch, leading ? .99 * slide + .29 * challenge : -.42, slide + challenge);
      } else if (leap || dip || hop) {
        const tuck = leap + hop;
        stride = lerp(stride, leading ? .357 : -.391, tuck);
        lift = lift * (1 - tuck) * (1 - dip) + tuck * (leading ? .4 : .167);
        pitch = lerp(pitch, leading ? -.36 : -1.01, tuck);
      } else if (dive || save) {
        stride = lerp(stride, (leading ? -.915 : -.73) - (leading ? 0 : .16 * fall), stretch);
        wide = lerp(wide, .215 + .072 * fall, stretch);
        lift = lerp(lift, (1 - fall) * (leading ? .536 : .981) + .069 * fall, stretch);
        pitch = lerp(pitch, -1.29 + .2 * fall, stretch);
      } else if (tackle || fallen) {
        stride = lerp(stride, -.903 + s * lead * .029, fall);
        wide = lerp(.159, .268, fall);
        lift = lerp(lift, .056 + .054 * s * lead, fall);
        pitch = lerp(pitch, -1.111, fall);
      }
      if (steps) {
        const step = plant(steps, s);
        const base = block ? .29 : guard || keeper ? .4 : .245;
        const stance = sport === 'hockey' ? base :
          Math.max(base, .096 + steps.cycle * .25 * steps.weight * Math.abs(steps.across) / width);
        stride = lerp(stride, step.advance - lead * s * (block ? .194 : .092), shuffle);
        wide = lerp(wide, Math.max(.09, stance + s * step.lateral / width), shuffle);
        lift = lerp(lift, step.lift * (braced ? .091 : .155), shuffle);
        pitch = lerp(pitch, -.34 * step.lift, shuffle);
      }
      // At the end of a sprint, keep the loaded shoe at its last footprint
      // while the trailing foot recovers into the wider court stance.
      if (p.brake !== undefined && motion?.settling && !jump && !p.lift) {
        const distance = (p.stride - p.brake) / height;
        const start = cycle - distance / strideLength;
        const f = start - Math.floor(start);
        if (f < .25 && distance < .44) {
          const lock = 1 - smoothstep(distance, .22, .44);
          const planted = -.1 + (.125 - f) * strideLength - distance;
          stride = lerp(stride, Math.max(-.49, planted) - x, lock);
          wide = lerp(wide, .124, lock);
          lift *= 1 - lock;
        }
      }
      // Roll about the cleat tips until the toe of the shoe takes the load.
      const sole = .001 + Math.max((low || basketball ? .103 : .11) * cos(pitch) + (pitch < 0 ? -.195 : .065) * sin(pitch),
        .09 * cos(pitch) + (pitch < 0 ? -.226 : .092) * sin(pitch));
      ankle.set(x + stride, sole + lift + jump, s * wide * width - .162 * cut);
      if (p.turn && !jump) {
        pivotFoot(Math.sign(p.turn.angle) * p.turn.progress, s > 0, leg);
        leg.yaw *= Math.abs(p.turn.angle) / PI;
        ankle.y += .105 * leg.lift;
      } else leg.yaw = pivot;
      if (leg.yaw) ankle.applyAxisAngle(up, leg.yaw);
      leg.wide = wide;
      leg.pitch = pitch;
      // Fit the pelvis to both support legs before attaching anything above it.
      if (sport !== 'hockey' && !jump && !roll && !slide && (running || steps || ready || motion) && lift < .035) {
        socket.copy(joints[thigh]).multiplyScalar(width).applyQuaternion(waist);
        const dx = ankle.x - hips.x - socket.x, dz = ankle.z - hips.z - socket.z;
        const ceiling = ankle.y - socket.y + Math.sqrt(Math.max(0, .991 ** 2 - dx * dx - dz * dz));
        hips.y = Math.min(hips.y, ceiling);
      }
    }
    // Load a two-handed grip with the trunk, leaving a little reach in each
    // shoulder for the breath. Do not chase an out-of-range ball with the body.
    upperBody.copy(hips);
    if (p.leftHandTarget || p.rightHandTarget) {
      for (const { s, arm, target } of sides) {
        const grip = s < 0 ? p.leftHandTarget : p.rightHandTarget;
        if (!grip) continue;
        target.copy(grip).applyMatrix4(inverse);
        shoulder.copy(joints[arm]);
        shoulder.z *= width;
        shoulder.applyQuaternion(chest).add(upperBody);
        direction.subVectors(target, shoulder);
        const span = direction.length();
        if (span > .706) upperBody.addScaledVector(direction, (1 - .706 / span) * (1 - smoothstep(span, .93, 1.22)));
      }
      upperBody.sub(hips).clampLength(0, .15).add(hips);
    }
    bind(pelvis, hips, waist, depth, 1, width);
    bind(torso, upperBody, chest, depth * (1 + .046 * ribs), rise, breadth);
    const nod = motion?.nod ?? .044 + .046 * drive + .505 * fall - .26 * reach + .07 * Math.abs(glance)
      + (soccer ? .065 + .21 * kick + .42 * leap * smoothstep(t, .42, .62) : 0)
      - .31 * leap - .27 * cheer - .21 * (load - fire) + .023 * drive * cos(2 * beat + .23);
    const look = twist * .23 - cut * .65 + glance + fall * (fallen ? .43 : -.32 * lead) + .8 * (tracking?.yaw ?? 0);
    q.setFromEuler(angles.set(cut * .46, look, -nod + .72 * (tracking?.pitch ?? 0), 'XZY'));
    point.set(.023, .676, 0).applyQuaternion(chest).add(upperBody);
    direction.set(.027 + .093 * lean, .16 - .018 * lean, 0).applyQuaternion(q);
    bind(head, point.add(direction), q, headScale, headScale, faceWidth);
    skull.copy(point).applyMatrix4(root);
    if (unpadded) {
      const [dx, dz, d, h, w] = cuts[kit.cut];
      direction.set(dx, .058 * headScale, dz).applyQuaternion(q).add(point);
      bind(crown, direction, q, d * headScale, h * headScale, w * faceWidth);
      const curls = kit.cut === 4 ? 1.15 : kit.cut === 3 ? 1 : .1;
      bind(accessory, point, q, curls * headScale, curls * headScale, curls * faceWidth);
    } else {
      const hair = kit.cut === 4 ? 1 : .1, visor = kit.tinted ? 1 : .1;
      direction.set(0, .058 * headScale, 0).applyQuaternion(q).add(point);
      bind(crown, direction, q, hair * headScale, hair * headScale, hair * faceWidth);
      bind(accessory, point, q, visor * headScale, visor * headScale, visor * faceWidth);
    }

    if (!motion) {
      // The two-hand pocket grip opens into a high, outside-arm tuck.
      carry.set(lerp(.152 * depth, .304 * depth, cradle), lerp(.355, .449, cradle), lerp(.264 * width, .022, cradle))
        .applyQuaternion(chest).add(hips);
      if (catchBall) {
        carry.copy(hips).add(point.set(.351 + .443 * reach, .54 + .326 * reach, 0));
        // At rest the keeper cups the separately simulated ball in metres,
        // irrespective of the athlete's height.
        if (keeper) carry.lerp(point.set(.33 / height, 1.1 / height, 0), 1 - reach);
      }
      if (dive) carry.lerp(point.set(1.356, .17 - .188 * fall, .072).add(hips), stretch);
      carry.y = Math.max(.148, carry.y);
    }

    for (const { s, thigh, shin, foot, arm, forearm, hand, ankle, wide, pitch, yaw, target } of sides) {
      const leading = lead === s;
      socket.copy(joints[thigh]).multiplyScalar(width).applyQuaternion(waist).add(hips);
      pole.set(1 - roll, -.63 * roll + .83 * (slide + challenge), s * (wide - .062 + .344 * roll));
      solveTwoLink(socket, ankle, pole, .507, .488, hinge, ankle);
      hinge.y = Math.max(hinge.y, .137 * muscle);
      segment(thigh, socket, hinge, muscle, .507);
      segment(shin, hinge, ankle, muscle, .488);
      q.setFromEuler(angles.set(0, yaw - s * (ready || block || motion?.guard ? .185 : .054), pitch, 'YZX'));
      bind(foot, ankle, q, 1, 1, (unpadded ? .871 : .97) + .109 * strong);
      (s < 0 ? leftFoot : rightFoot).copy(ankle).applyMatrix4(root);

      shoulder.copy(joints[arm]);
      shoulder.z *= breadth;
      shoulder.y *= rise;
      shoulder.applyQuaternion(chest).add(upperBody);
      const pump = s * sin(beat + .06), upper = -.266 + effort * (1.067 * pump * kit.swing - .103);
      const lower = upper + (unpadded ? .626 : .764) + drive * (.86 + .276 * pump);
      wrist.copy(shoulder).add(point.set(.353 * sin(upper) + .298 * sin(lower),
        -.353 * cos(upper) - .298 * cos(lower), s * (.042 - .151 * Math.max(0, pump) * drive)));
      pole.set(sin(upper), -cos(upper), s * .22);
      fingers.set(0, 0, 0);
      const planted = handDown && leading;
      let open = keeper ? 1.13 : .84;
      if (court && motion) {
        court.arm(motion, s);
        open = 1.062;
      } else if (pass) {
        wrist.copy(carry).add(point.set(-.051, -.06, s * .124));
        if (s > 0) {
          wrist.lerp(point.set(-.28, .316, .113).add(shoulder), load)
            .lerp(point.set(.474, .302, -.081).add(shoulder), fire)
            .lerp(point.set(.31, -.296, -.437).add(shoulder), follow);
          pole.set(-.62 + .93 * fire, -.35 + .66 * load - fire, .846);
          fingers.set(.75 - .56 * load + .68 * fire, .48 + .53 * load - .92 * fire - .82 * follow, -.21);
        } else {
          wrist.lerp(point.set(.459, .04, -.051).add(shoulder), load)
            .lerp(point.set(.18, -.335, .083).add(shoulder), fire);
          pole.set(-.25, -.626, -.74);
          fingers.set(.86, .41, .37);
        }
      } else if (throwIn) {
        wrist.copy(shoulder).add(point.set(-.084 - .24 * load + .63 * fire + .203 * follow,
          .524 - .13 * load + .127 * fire - .585 * follow, -s * .111));
        fingers.set(.26 - .87 * load + 1.35 * fire, .77 - .86 * follow, -s * .42);
        pole.set(.49, .03, s * .93);
        open = 1.07;
      } else if (catchBall) {
        wrist.copy(carry).add(point.set(-.084, -.088, s * (keeper ? .16 : .122)));
        pole.set(-.42, -.85, s * .38);
        fingers.set(keeper ? .89 : .66, .82, -s * .33);
        open = 1.14;
      } else if (save || dive) {
        const high = save ? (leading ? .322 : .217) : .085;
        if (p.carrier && s > 0) wrist.copy(carry).add(point.set(.125 - .251 * stretch, -.066 + .054 * stretch, .062));
        else if (p.carrier) wrist.lerp(point.copy(carry).add(direction.set(-.126, -.012, -.078)), stretch);
        else wrist.lerp(point.set(.611, high - (high + .066) * fall, s * (save ? -.085 : .09)).add(shoulder), stretch);
        pole.set(-.25, -.87, s * .65);
        fingers.set(1, high - .17 * fall, -s * .17);
        open = 1.12;
      } else if (p.carrier && (s > 0 || cradle > .01 || fallen)) {
        if (s > 0) {
          wrist.copy(carry).add(point.set(lerp(.125, -.052, cradle), -.066, lerp(.05, .121, cradle)));
          fingers.set(.53, .847, -.36);
          pole.set(-.92, -.66, .564);
        } else {
          wrist.lerp(point.copy(carry).add(direction.set(-.052, -.065, -.123)), fallen ? 1 : cradle);
          pole.set(-.87, -.57, -.52);
          fingers.set(.736, .515, .419);
        }
      } else if (ready || (keeper && steps)) {
        if (soccer) {
          wrist.copy(shoulder).add(point.set(keeper ? .318 : .061 - .073 * s * lead,
            keeper ? -.33 : -.574, (keeper ? .211 : .059) * s));
          fingers.set(keeper ? .694 : .231, -.84, s * .22);
        } else if (planted) {
          const snap = slot === 8 && p.number < 80;
          if (snap) {
            wrist.set(.302, .228, s * .089);
            fingers.set(.81, -.61, -s * .2);
          } else {
            wrist.set(.265, low ? .169 : .184, s * .326);
            fingers.set(.214, -1, 0);
          }
          open = 1.05;
        } else if (handDown) {
          wrist.set(.19, .37, s * .446);
          fingers.set(.66, -.75, -.29 * s);
        } else if (qb) {
          wrist.copy(shoulder).add(point.set(.36, -.251 + .068 * s, -s * .14));
          fingers.set(.87, .429, -s * .321);
        } else {
          wrist.copy(shoulder).add(point.set(-.081 - .171 * s * lead + .03 * shift,
            -.473 - .041 * s * lead, .067 * s));
          fingers.set(.511, -.885, -.13 * s);
        }
        pole.set(-.79, -.53, s * .62);
      } else if (block) {
        wrist.copy(shoulder).add(point.set(.292 + .13 * contact + .062 * swing * s, -.098 + .092 * s * lead, -s * .093));
        pole.set(-.36, -.94, s * .612);
        fingers.set(.425, .97, -.17 * s);
        open = 1.04;
      } else if (tackle || fallen) {
        wrist.copy(shoulder).add(point.set(tackle ? .53 - .17 * fall : .193, -.261, s * (.229 - .344 * fall)));
        pole.set(-.35, -.82, s * .94);
        fingers.set(1, .24 - .37 * fall, -s * .55);
        open = 1.034;
      } else if (slide || challenge) {
        wrist.lerp(point.set(leading ? -.236 : .28, leading ? -.398 : .09, s * .364).add(shoulder), slide + challenge);
        pole.set(-.74, -.5, s * .43);
      } else if (kick || juke) {
        const balance = kick + juke;
        wrist.lerp(point.set(s * lead * (.32 * windup - .29 * through), leading ? -.273 : -.026,
          s * (leading ? .369 : .56)).add(shoulder), balance);
        pole.lerp(point.set(-.73, -.29, s * .88), balance);
      } else if (leap) {
        const high = !soccer && !p.carrier;
        wrist.lerp(point.set(high ? .238 : .287, high ? .59 : leading ? -.19 : .127, s * (high ? -.095 : .166))
          .add(shoulder), leap);
        pole.lerp(point.set(-.23, -.83, s * .73), leap);
        open += .22 * leap;
      } else if (cheer) {
        if (style === 0) point.set(-.153, .07 + s * .125 * sin(t * tau), .618 * s);
        else if (style === 1) point.set(.164, leading ? .426 - .17 * cos(2 * t * tau) : -.31, s * .128);
        else point.set(.07, .598, .24 * s);
        wrist.lerp(point.add(shoulder), cheer);
        pole.lerp(point.set(-.38, -.5, s * .76), cheer);
        open = style === 1 ? .63 : 1.06;
      }
      const grip = s < 0 ? p.leftHandTarget : p.rightHandTarget;
      if (grip) {
        wrist.copy(target);
        pole.set(-.53, -.74, s * .66);
        fingers.set(0, 0, 0);
        open = .76;
      }
      wrist.y = Math.max(.114, wrist.y);
      // Reach the last few centimetres of a fixed grip with the shoulder.
      // A free hand (or an attempted steal out of range) can stop short.
      if (grip || planted || p.ballTarget || p.carrier || catchBall) {
        const span = shoulder.distanceTo(wrist);
        if (span > .654) shoulder.lerp(wrist, Math.min(.068, span - .654) / span);
        else if (span < .058) {
          if (span) shoulder.lerp(wrist, 1 - .058 / span);
          else shoulder.x -= .058;
        }
      }
      solveTwoLink(shoulder, wrist, pole, .356, .302, hinge, wrist);
      hinge.y = Math.max(.101 * muscle, hinge.y);
      segment(arm, shoulder, hinge, muscle, .356);
      segment(forearm, hinge, wrist, muscle, .302);
      if (fingers.lengthSq() === 0) fingers.subVectors(wrist, hinge);
      if (court && motion && !motion.settling && !grip) court.hand(q, s);
      else q.setFromUnitVectors(down, fingers.normalize());
      bind(hand, wrist, q, keeper ? 1.24 : basketball ? .907 : soccer ? .838 : .98 + .067 * strong, open);
      (s < 0 ? leftHand : rightHand).copy(wrist).applyMatrix4(root);
      if (s > 0 && pass) carry.lerp(point.copy(wrist).addScaledVector(fingers, .151), load);
    }
    if (p.carrier) ball.copy(carry).applyMatrix4(root);
    batch.end(width);
  }

  // Read these world-space attachments immediately after each pose, before the next athlete.
  return { pose, finish: batch.finish, ball, head: skull, leftHand, rightHand, leftFoot, rightFoot } as const;
}
