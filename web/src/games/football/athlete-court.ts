import * as THREE from 'three';
import type { Outfit } from './athlete-kit';
import type { PlayerPose } from './players';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const { sin, cos, abs, max } = Math;

// Court clips supply contacts to the same two-link solves as the field sports.
// The ball belongs to the simulation, not to the animated hand.
export function courtAnimation(ball: THREE.Vector3, shoulder: THREE.Vector3,
  wrist: THREE.Vector3, pole: THREE.Vector3, fingers: THREE.Vector3) {
  const inverse = new THREE.Matrix4(), basis = new THREE.Matrix4();
  const palm = new THREE.Vector3(), across = new THREE.Vector3(), target = new THREE.Vector3();

  function begin(p: PlayerPose, kit: Outfit, root: THREE.Matrix4, t: number, lead: number,
    drive: number, beat: number, cut: number, reduced: boolean) {
    const settling = !p.carrier && (p.pose === 'move' || p.pose === 'ready');
    if (p.pose === 'celebrate' || p.pose === 'juke' || (settling && drive === 1)) return;
    const { height, seed } = kit;
    const dribble = p.pose === 'dribble', pass = p.pose === 'chestPass';
    const run = p.finish, runner = p.pose === 'runner';
    const dunk = p.pose === 'dunk', layup = p.pose === 'layup', finish = dunk || layup;
    const shot = p.pose === 'shoot' || finish || runner;
    const guard = p.pose === 'guard' || p.pose === 'steal';
    const steal = p.pose === 'steal' ? smoothstep(t, 0, .32) * (1 - smoothstep(t, .49, 1)) : 0;
    const contest = p.pose === 'contest', rebound = p.pose === 'rebound' || p.pose === 'jump';
    const gather = p.pose === 'gather' || (p.carrier && (p.pose === 'ready' || p.pose === 'move' || p.pose === 'catch'));
    const sway = reduced ? 0 : sin((p.seconds * (2.2 + .23 * seed) + p.number * 2.46) * .69);
    const swing = sin(beat);
    const push = pass ? smoothstep(t, 0, .27) * (1 - smoothstep(t, .5, 1)) : 0;
    const release = dunk ? 3.22 : runner ? 2.55 : run ? 2.62 : 2.6;
    if (p.ballTarget) ball.copy(p.ballTarget).applyMatrix4(inverse.copy(root).invert());
    // After separation keep the release point in the player's frame. Following
    // the live ball would pull the wrist along the shot or through the rim.
    else if (run) ball.set(dunk ? .52 : layup ? .55 : .41, release, lead * (dunk ? .05 : layup ? .23 : .13)).divideScalar(height);
    else if (dribble) ball.set(.36, .12 + 1.02 * abs(cos(t * Math.PI)), .4 * lead).divideScalar(height);
    else ball.set(shot || pass ? .41 : .36, shot ? release : pass ? 1.43 : 1.45 + .59 * t, 0).divideScalar(height);

    let x = -.064, y = .952, lean = .24, twist = .12 * lead + .053 * sway;
    let shift = .59 * sway, nod = .025, jump = 0, air = 0, advance = 0, across = 0;
    if (run) {
      const { plant, push, rise, follow, land, approach } = run;
      const coil = plant - push, extend = push * (1 - smoothstep(follow, .36, 1));
      const lift = smoothstep(rise, 0, .68), turn = smoothstep(rise, .16, .93);
      air = run.air;
      // The ball leaves at a fixed world height, but the guards need more
      // elevation to get there than the centers. Stop the run cycle at plant.
      jump = air * max(runner ? .25 : .32, release / height - (layup ? 2.28 : 2.23));
      x = lerp(-.081 + .068 * drive, -.072, plant) - .044 * coil + (runner ? .106 : .166) * extend;
      if (dunk) x -= .094 * smoothstep(follow, 0, .36) * (1 - smoothstep(follow, .62, 1));
      y = lerp(.928 + drive * (.041 - .045 * sin(2 * beat)), .954, plant)
        - (dunk ? .207 : .143) * coil + .176 * push * (1 - lift) + .092 * air - (dunk ? .189 : .132) * land;
      lean = lerp(.268 + .077 * drive, .235, plant) + (dunk ? .283 : .161) * coil
        - (.091 + (runner ? .204 : layup ? .11 : .079) * lift) * extend + .16 * land;
      twist = lead * (-.283 * coil + (runner ? .183 : layup ? .367 : .485) * turn * extend);
      shift = lead * (-.86 * coil - .4 * extend + .32 * turn * extend);
      nod = -.059 - .172 * plant - (dunk ? .19 : .29) * air + .17 * land;
      advance = (p.vx * cos(p.yaw) + p.vz * sin(p.yaw)) * approach / height;
      across = (p.vz * cos(p.yaw) - p.vx * sin(p.yaw)) * approach / (height * kit.width);
      drive *= 1 - plant;
    } else if (dribble) {
      const low = 1 - smoothstep(ball.y * height, .44, 1.14), side = clamp(ball.z * height / .36, -1, 1);
      x = -.081 + .068 * drive;
      y = .928 - .062 * low + drive * (.041 - .045 * sin(2 * beat)) - .092 * abs(cut);
      lean = .268 + .095 * low + .077 * drive;
      twist = -.207 * side - .116 * drive * cos(beat + .69);
      shift = .7 * side + .22 * sway;
      nod = .056 * low;
    } else if (guard) {
      x = -.124 + .258 * steal;
      y = .812 + .033 * drive * sin(beat * 2) - .069 * steal;
      lean = .322 + .153 * steal;
      twist = lead * (.216 + .412 * steal) + .067 * sway;
      shift = .88 * sway + .72 * drive * swing + lead * steal;
    } else if (gather) {
      const rise = smoothstep(t, .55, 1);
      x = -.071 + .075 * rise;
      y = .92 - .082 * sin(Math.PI * t) + .119 * rise;
      lean = .214 - .22 * rise;
      twist = -.127 * lead;
      nod = -.108 - .181 * t;
      jump = .134 * rise * rise;
      shift = 0;
    } else if (pass) {
      x = -.099 + .188 * push;
      y = .911 + .049 * push;
      lean = .183 + .1 * push;
      twist = lead * (.148 - .23 * push);
    } else if (shot || contest || rebound) {
      // Shot clips start at the release after a separate gather. Defenders
      // start on the ground and load their knees before leaving the court.
      const flight = shot ? (t - .152) / .703 : (t - .488) / .39;
      air = max(0, 1 - flight * flight);
      const reach = finish ? 2.315 : 2.235;
      const peak = shot ? max(.36, release / height - reach) : rebound ? .61 : .5;
      jump = peak * air;
      if (p.ballTarget && (shot || rebound)) {
        air = smoothstep(ball.y * height, 1.86, release);
        jump = clamp(max(.22 * air, ball.y - reach), 0, 1.24);
      }
      const land = (1 - air) * smoothstep(t, .68, .88) * (1 - smoothstep(t, .88, 1));
      x = lerp(-.085, finish ? .11 : .035, air);
      y = lerp(contest ? .815 : .936, 1.039, air) - .106 * land;
      lean = lerp(.26, finish ? .016 : -.065, air) + .106 * land;
      twist = lead * (finish ? .34 : .095) * air;
      nod = -.14 - .336 * air;
      shift = -lead * (finish ? .74 : .24) * air;
    }
    return { x, y, lean, twist, shift, nod, jump, air, sway, swing, drive, t, lead, height, settling,
      stance: kit.lead,
      dribble, guard, steal, gather, pass, push, shot, finish, dunk, contest, rebound, tracking: !!p.ballTarget,
      run, advance, across };
  }
  type Motion = NonNullable<ReturnType<typeof begin>>;

  const step = { stride: 0, wide: 0, lift: 0, pitch: 0 };
  function leg(a: Motion, s: number, stride: number, wide: number, lift: number, pitch: number) {
    const { drive, air, lead, steal } = a;
    const front = s === lead;
    if (a.run) {
      const { kind, gather, plant, push, rise, follow } = a.run;
      const runner = kind === 'runner', dunk = kind === 'dunk';
      const knee = smoothstep(rise, 0, dunk ? .74 : .56), open = smoothstep(follow, .12, .94);
      // Gather on the opposite shoe, rolling off the toe. Carry the same-side
      // knee up on a scoop; the hammer tucks both heels behind the hips.
      const roll = -.88 * push;
      const toeX = .195 * cos(roll) + .103 * sin(roll);
      const load = front ? -.29 + .26 * push : clamp(a.advance - toeX, -.31, .485);
      const clear = front ? .169 * smoothstep(gather, .3, 1) : .125 * smoothstep(a.advance, .61, .99);
      const swing = dunk ? .29 * sin(follow * Math.PI) : 0;
      const apex = (front ? (runner ? .213 : dunk ? .068 : .257) : (runner ? -.314 : dunk ? -.523 : -.46)) + swing;
      const reach = lerp(lerp(load, apex, knee), -s * a.stance * .141, open);
      const tuck = front ? (runner ? .218 : dunk ? .335 : .486) : (dunk ? .244 : .128);
      const toe = front ? (runner ? -.46 : dunk ? -.687 : -.29) : (runner ? -.83 : -1.17);
      stride = lerp(stride, reach - a.x, plant);
      wide = lerp(wide, lerp(clamp(.169 + s * a.across, .12, .34), .263, open), plant);
      lift = lerp(lift, lerp(clear, tuck, knee) * (1 - open), plant);
      pitch = lerp(pitch, lerp(roll, toe, knee) * (1 - open), plant);
    } else if (a.settling) {
      stride = lerp(-s * lead * .141 - a.x, stride, drive);
      wide = lerp(.263, wide, drive);
    } else if (a.guard) {
      stride = s * lead * (.112 + .224 * steal) + .09 * drive * s * a.swing;
      wide = .418 + .096 * drive * a.swing;
      lift *= .32;
      pitch *= .28;
    } else if (a.dribble) {
      stride += .106 * lead * s * (drive - 1);
      wide += .116 * (1 - drive);
    } else {
      const stagger = a.pass ? -.26 : a.shot || a.gather ? .115 : -.141;
      stride = lerp(s * lead * stagger, a.finish ? (front ? .314 : -.393) : (front ? .106 : -.072), air) - a.x;
      wide = lerp(a.contest ? .37 : .263, .186, air);
      lift = air * (a.finish ? (front ? .417 : .193) : .042);
      pitch = -air * (a.finish && !front ? 1.09 : .418) - (a.pass && front ? .49 * a.push : 0);
    }
    step.stride = stride;
    step.wide = wide;
    step.lift = lift;
    step.pitch = pitch;
    return step;
  }

  // Place the pad of the palm, not the wrist joint, on the leather. Palm
  // thickness is in bind units; the ball's radius is always 12 cm.
  function touch(height: number) {
    palm.normalize();
    fingers.projectOnPlane(palm).normalize();
    wrist.copy(ball).addScaledVector(palm, -(.12 / height + .029)).addScaledVector(fingers, -.09);
  }

  function arm(a: Motion, s: number) {
    const { lead, t, height, air, sway } = a, active = s === lead;
    const wave = .066 * sin(a.t * Math.PI + s * sway);
    if (a.settling) {
      wrist.lerp(target.set(.221 + s * lead * .079, -.451 + .035 * sway, .088 * s).add(shoulder), 1 - a.drive);
      pole.lerp(target.set(-.69, -.81, s * .51), 1 - a.drive);
      return;
    }
    pole.set(-.69, -.81, s * .51);
    palm.set(.12, -.25, -s);
    fingers.set(.73, -.63, -.1 * s);
    wrist.set(.221 + s * lead * .079, -.451 + .035 * sway, .088 * s).add(shoulder);
    if (a.run) {
      const { kind, gather, rise, follow } = a.run;
      const scoop = kind === 'layup', runner = kind === 'runner';
      const collect = smoothstep(gather, 0, .64), lift = smoothstep(rise, 0, .64);
      const extend = smoothstep(rise, .5, 1), down = smoothstep(follow, runner ? .57 : .37, 1);
      const hand = smoothstep(s * ball.z * height, -.22, .22);
      const high = smoothstep(ball.y * height, .52, 1.14);
      palm.set(.05 - .65 * (1 - high), -1, -.164 * s).lerp(target.set(.32, .14, -s), collect);
      fingers.set(1, -.61 * (1 - high), -.15 * s).lerp(target.set(.78, .49, -.14 * s), collect);
      if (active) {
        // Rotate from the side of the ball to a cocked shooting hand, a
        // palm-up finger roll, or over the top for a downward finish.
        const snap = smoothstep(follow, 0, a.dunk ? .32 : .51);
        const angle = lerp(scoop ? .09 + .11 * extend : runner ? 2.32 - .39 * extend : 2.11 - .8 * extend,
          scoop ? 1.17 : runner ? -.83 : -1.23, snap);
        const side = scoop ? -1 : 1;
        palm.lerp(target.set(sin(angle) * side, -cos(angle) * side, -s * (a.dunk ? .28 : .14)), lift);
        fingers.lerp(target.set(cos(angle), sin(angle), -.13 * s), lift);
        pole.set(-.72 + (a.dunk ? .84 : 1.24) * lift, -.93, s * (.57 - .32 * lift));
        touch(height);
        wrist.lerp(target.set(scoop ? .419 : runner ? .251 : .171,
          scoop ? .477 : .592, -s * (a.dunk ? .12 : .041)).add(shoulder), snap);
      } else {
        const open = smoothstep(rise, runner ? .37 : .04, runner ? .92 : .65);
        touch(height);
        wrist.lerp(target.set(runner ? .358 : a.dunk ? -.259 : .215,
          runner ? .204 : a.dunk ? -.336 : -.144, s * (runner ? .056 : .35)).add(shoulder), open);
        palm.lerp(target.set(.77, -.49, -.44 * s), open);
        fingers.lerp(target.set(.63, runner ? .82 : -.58, .29 * s), open);
      }
      wrist.y = max(wrist.y, shoulder.y - .57);
      wrist.lerp(target.set(.307, -.277, s * .192).add(shoulder), (1 - hand) * (1 - collect));
      wrist.lerp(target.set(.266, -.343, s * .16).add(shoulder), down);
      palm.lerp(target.set(.27, -.37, -s), down);
      fingers.lerp(target.set(.82, -.49, -.13 * s), down);
    } else if (a.dribble) {
      const high = smoothstep(ball.y * height, .52, 1.14), hand = smoothstep(s * ball.z * height, -.22, .22);
      palm.set(.05 - .65 * (1 - high), -1, -.164 * s);
      fingers.set(1, -.61 * (1 - high), -.15 * s);
      touch(height);
      // Release on the way down instead of stretching to chase a bounce.
      wrist.y = max(wrist.y, shoulder.y - .57);
      wrist.lerp(target.set(.307 + .074 * s * a.swing * a.drive, -.277 + wave, s * .192).add(shoulder), 1 - hand);
      palm.lerp(target.set(.64, -.54, -.44 * s), 1 - hand);
      fingers.lerp(target.set(.62, .59, .34 * s), 1 - hand);
      pole.set(-.88, -.69, s * .47);
    } else if (a.guard) {
      const reach = active ? a.steal : 0;
      wrist.set(.207 + .437 * reach - (active ? 0 : .35 * a.steal),
        (active ? -.224 : .063) + wave - .058 * reach, s * (.5 - .604 * reach)).add(shoulder);
      pole.set(-.48, -.8, s * .52);
      palm.set(1, .27 - reach, -.2 * s);
      fingers.set(.28 + .6 * reach, active ? -.36 : .73, s * (.8 - 1.24 * reach));
    } else if (a.pass || a.gather || a.shot || (a.rebound && a.tracking)) {
      const lift = smoothstep(ball.y * height, 1.49, 2.12);
      const scoop = a.finish && !a.dunk;
      palm.set(.32, .174, -s);
      fingers.set(.86 - .42 * lift, .43 + .47 * lift, -.21 * s);
      pole.set(-.53 + .69 * lift, -1, s * .53);
      if (active && scoop) {
        palm.set(-.24, .97, -.14 * s);
        fingers.set(.97, .24, -.13 * s);
      } else if (active && !a.pass && !a.rebound) {
        palm.lerp(target.set(.726, .718, -.14 * s), lift);
        fingers.lerp(target.set(-.44, .87, -.13 * s), lift);
      }
      touch(height);
      if (a.pass && !a.tracking) {
        wrist.lerp(target.set(.626, -.045, -s * .107).add(shoulder), a.push);
        fingers.lerp(target.set(.91, -.33, s * .49), a.push);
        palm.lerp(target.set(.48, -.71, s * .65), a.push);
        wrist.lerp(target.set(.267, -.362, s * .082).add(shoulder), smoothstep(t, .58, 1));
      } else if (a.shot && (!a.tracking || !active)) {
        const snap = smoothstep(t, 0, a.dunk ? .16 : .231), lower = smoothstep(t, .52, .985);
        if (active) {
          wrist.lerp(target.set(a.finish ? .275 : .221, .611 - .063 * snap, -.072 * s).add(shoulder), snap);
          const angle = scoop ? .24 + .78 * snap : lerp(2.36, a.dunk ? -1.1 : -.84, snap);
          fingers.set(cos(angle), sin(angle), -.13 * s);
          palm.set(sin(angle), -cos(angle), -.14 * s).multiplyScalar(scoop ? -1 : 1);
        } else {
          const open = a.finish ? .91 : .27 + .73 * snap;
          wrist.lerp(target.set(.292, a.finish ? -.252 : .321, s * (a.finish ? .28 : .074)).add(shoulder), open);
          fingers.lerp(target.set(.68, a.finish ? -.386 : .91, .22 * s), open);
        }
        wrist.lerp(target.set(.349, -.282, s * .116).add(shoulder), lower);
        fingers.lerp(target.set(.73, -.54, -.17 * s), lower);
      }
    } else if (a.contest || a.rebound) {
      const up = smoothstep(t, .016, .32) * (1 - smoothstep(t, .62, .965));
      const high = a.rebound || active;
      wrist.lerp(target.set(high ? .168 : .252, high ? .632 : .343, s * (a.rebound ? -.077 : high ? .068 : .374))
        .add(shoulder), up);
      pole.set(-.495, -.68, s * .66);
      fingers.set(.52 - .385 * air, .78, s * (a.rebound ? -.25 : .24));
      palm.set(1, -.18, -s * (a.rebound ? 1.39 : .36));
    }
  }

  function hand(q: THREE.Quaternion, s: number) {
    fingers.normalize().negate();
    palm.projectOnPlane(fingers).normalize().multiplyScalar(-s);
    across.crossVectors(fingers, palm);
    q.setFromRotationMatrix(basis.makeBasis(across, fingers, palm));
  }
  return { begin, leg, arm, hand };
}
