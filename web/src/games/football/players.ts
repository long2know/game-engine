import * as THREE from 'three';
import { athleteBatch } from './athlete-batch';
import { head, joints, limbs, pelvis, torso } from './athlete-model';
import type { Position } from './match';

export interface PlayerPose {
  home: boolean;
  role: Position;
  number: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  stride: number;
  pose: 'ready' | 'move' | 'block' | 'throw' | 'catch' | 'tackle' | 'down';
  progress: number;
  carrier: boolean;
  seconds?: number;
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
  const u = phase * gait.length, i = Math.floor(u), t = u - i;
  const a = gait[(i + 7) % 8][channel], b = gait[i % 8][channel];
  const c = gait[(i + 1) % 8][channel], d = gait[(i + 2) % 8][channel];
  return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

export function createPlayers(scene: THREE.Scene, low: boolean) {
  const batch = athleteBatch(scene, low);
  const { root, bind } = batch;
  const ball = new THREE.Vector3(), carry = new THREE.Vector3();
  const hips = new THREE.Vector3(), shoulder = new THREE.Vector3(), socket = new THREE.Vector3();
  const hinge = new THREE.Vector3(), ankle = new THREE.Vector3(), wrist = new THREE.Vector3();
  const direction = new THREE.Vector3(), pole = new THREE.Vector3(), fingers = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0), point = new THREE.Vector3();
  const angles = new THREE.Euler(), q = new THREE.Quaternion();
  const waist = new THREE.Quaternion(), chest = new THREE.Quaternion();
  const tracks = new Map<number, { stride: number; yaw: number; bank: number }>();

  // Curvature rather than a per-frame yaw delta: a paused pose does not
  // settle, and restarting a play or rewinding the replay clears the lean.
  function bank(id: number, p: PlayerPose) {
    let last = tracks.get(id);
    if (!last) {
      last = { stride: p.stride, yaw: p.yaw, bank: 0 };
      tracks.set(id, last);
    }
    const distance = p.stride - last.stride;
    if (distance < 0 || distance > 1.5 || p.speed < .7 || p.pose !== 'move') last.bank = 0;
    else if (distance > .0001) {
      const a = p.yaw - last.yaw;
      const turn = Math.atan2(sin(a), cos(a)) / distance;
      const target = clamp(turn * p.speed * p.speed / 13, -.43, .43);
      last.bank = lerp(last.bank, target, 1 - Math.exp(-distance * 2.9));
    }
    last.stride = p.stride;
    last.yaw = p.yaw;
    return last.bank;
  }

  function segment(bone: number, from: THREE.Vector3, to: THREE.Vector3, radius: number, length: number) {
    direction.subVectors(to, from);
    const span = direction.length();
    q.setFromUnitVectors(down, direction.normalize());
    bind(bone, from, q, radius, span / length);
  }

  // Solve against contacts, not vice versa. The pole selects which way the
  // knee or elbow bends and the two links retain their own rest lengths.
  function bend(a: THREE.Vector3, end: THREE.Vector3, upper: number, lower: number, planted = true) {
    direction.subVectors(end, a);
    let distance = Math.max(.06, direction.length());
    direction.normalize();
    if (!planted && distance > upper + lower) {
      distance = upper + lower;
      end.copy(a).addScaledVector(direction, distance);
    }
    pole.projectOnPlane(direction).normalize();
    const reach = .5 * (distance + (upper * upper - lower * lower) / distance);
    hinge.copy(a).addScaledVector(direction, reach)
      .addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - reach * reach)));
  }

  function pose(id: number, p: PlayerPose) {
    batch.begin(id, p.home, p.number);
    const slot = id % 11, qb = p.role === 'QB';
    const line = p.role === 'OL' || p.role === 'DL';
    const box = p.role === 'LB' || p.role === 'TE';
    const strong = line ? 1 : box ? .61 : p.role === 'RB' ? .42 : .13;
    const seed = sin(2.71 * id + 1.73 * p.number), lead = seed < 0 ? -1 : 1;
    const height = 1 + .027 * seed + .025 * strong - (p.role === 'RB' ? .033 : 0);
    const width = .953 + .227 * strong + .03 * seed, depth = .954 + .272 * strong;
    const muscle = .94 + .21 * strong - .03 * seed;
    root.makeRotationY(-p.yaw).scale(point.setScalar(height)).setPosition(p.x, 0, p.z);

    const ready = p.pose === 'ready', handDown = ready && line && (p.role === 'DL' || slot === 8 || p.number % 3 === 0);
    const block = p.pose === 'block', pass = p.pose === 'throw', catchBall = p.pose === 'catch';
    const tackle = p.pose === 'tackle', fallen = p.pose === 'down';
    const t = p.progress, fall = tackle || fallen ? smoothstep(t, .02, .92) : 0;
    const load = pass ? smoothstep(t, 0, .32) : 0, fire = pass ? smoothstep(t, .31, .64) : 0;
    const follow = pass ? smoothstep(t, .61, 1) : 0;
    const reach = catchBall ? smoothstep(t, 0, .59) * (1 - .75 * smoothstep(t, .76, 1)) : 0;
    const jump = .127 * reach * reach, contact = block ? smoothstep(t, 0, .47) : 0;
    const cradle = qb && !fallen && !tackle ? 1 - smoothstep(p.speed, 4.1, 6.7) : 0;
    const drive = ready || pass ? 0 : smoothstep(p.speed, .1, 2.8);
    const effort = drive * (.65 + .35 * smoothstep(p.speed, 2, 8));
    const phase = p.stride / ((3.68 - .32 * strong) * height) + id * .38197 + .23;
    const beat = phase * tau, swing = sin(beat), bounce = sin(beat * 2);
    const cut = bank(id, p);
    let lean = .095 + .286 * effort + .045 * bounce * drive;
    let twist = -.206 * drive * cos(beat + .69);
    let y = 1.044 - drive * (.054 + .049 * bounce) - .128 * Math.abs(cut);
    let x = 0, breath = 0, shift = 0, glance = 0;
    if (ready) {
      // Three-point stances stay braced. Backs transfer weight over their
      // planted feet, pausing to scan either side on a separate cadence.
      const seconds = p.seconds ?? 0, offset = id * 2.463 + p.number * .81;
      breath = sin(seconds * (2.23 + .32 * seed) + offset);
      const sway = sin(seconds * (1.02 + .17 * seed) + 1.83 * offset);
      shift = (2 * smoothstep(sway, -.83, .83) - 1) * (handDown ? .21 : line ? .46 : 1);
      const look = sin(seconds * (.91 + .15 * seed) + 1.31 * offset);
      glance = (smoothstep(look, .67, .96) - smoothstep(-look, .72, .99)) * (qb ? .59 : line ? .12 : .31);
      y = (handDown ? .704 : line ? .786 : qb ? .977 : .883) + .023 * seed
        + (line ? .006 : .014) * breath + .016 * shift * shift;
      x = handDown ? -.425 : line ? -.277 : -.112;
      lean = (handDown ? 1.354 : line ? .88 : qb ? .2 : .55) + .047 * seed + .037 * shift * lead - .014 * breath;
      twist = lead * (line ? .057 : .23) + .044 * shift + .18 * glance;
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
    } else if (catchBall) {
      lean = lerp(lean, .047, reach);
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
    const rise = 1 + .013 * breath;
    hips.set(x + .041 * shift * lead, y + jump, drive * .024 * cos(beat) + .066 * cut + .058 * shift);
    waist.setFromEuler(angles.set(cut * .29, drive * .126 * cos(beat + .69) * (1 - fall) + .028 * shift,
      -lean * .46 * (1 + fall), 'XZY'));
    chest.setFromEuler(angles.set(cut - .046 * swing * drive + .027 * shift, twist, -lean, 'XZY'));
    bind(pelvis, hips, waist, depth, 1, width);
    bind(torso, hips, chest, depth * rise, rise, width);
    const nod = .044 + .046 * drive + .505 * fall - .26 * reach - .023 * breath + .07 * Math.abs(glance);
    const look = twist * .23 - cut * .65 + glance + fall * (fallen ? .43 : -.32 * lead);
    q.setFromEuler(angles.set(cut * .46, look, -nod, 'XZY'));
    point.set(.023, .676 * rise, 0).applyQuaternion(chest).add(hips);
    direction.set(.027 + .093 * lean, .16 - .018 * lean, 0).applyQuaternion(q);
    bind(head, point.add(direction), q, .985 + .036 * strong);

    // The two-hand pocket grip opens into a high, outside-arm tuck.
    carry.set(lerp(.152 * depth, .304 * depth, cradle), lerp(.355, .449, cradle), lerp(.264 * width, .022, cradle))
      .applyQuaternion(chest).add(hips);
    if (catchBall) carry.copy(hips).add(point.set(.351 + .443 * reach, .54 + .326 * reach, 0));
    carry.y = Math.max(.148, carry.y);

    for (const { s, thigh, shin, foot, arm, forearm, hand } of limbs) {
      const cycle = phase + (s < 0 ? .5 : 0);
      let stride = lerp(-.095 * lead * s, step(cycle, 0), effort);
      let wide = lerp(.19, .124, drive) + .057 * Math.abs(cut), pitch = step(cycle, 2) * effort;
      let lift = Math.max(0, step(cycle, 1)) * effort;
      if (ready) {
        stride = -lead * s * (line ? .165 : qb ? .113 : .245);
        wide = line ? .288 : .208;
      } else if (block) {
        stride = -.092 - s * lead * .267 + .09 * s * swing;
        wide = .278;
        lift *= .15;
        pitch *= .24;
      } else if (pass) {
        stride = -s * (.225 + .11 * load) - x;
        wide = .231;
        pitch = s > 0 ? -.6 * fire : 0;
      } else if (tackle || fallen) {
        stride = lerp(stride, -.903 + s * lead * .029, fall);
        wide = lerp(.159, .268, fall);
        lift = lerp(lift, .056 + .054 * s * lead, fall);
        pitch = lerp(pitch, -1.111, fall);
      }
      // Roll about the cleat tips until the toe of the shoe takes the load.
      const sole = .001 + Math.max((low ? .103 : .11) * cos(pitch) + (pitch < 0 ? -.195 : .065) * sin(pitch),
        .09 * cos(pitch) + (pitch < 0 ? -.226 : .092) * sin(pitch));
      ankle.set(x + stride, sole + lift + jump, s * wide * width - .162 * cut);
      socket.copy(joints[thigh]).multiplyScalar(width).applyQuaternion(waist).add(hips);
      pole.set(1 - fall, -.63 * fall, s * (wide - .062 + .344 * fall));
      bend(socket, ankle, .507, .488);
      hinge.y = Math.max(hinge.y, .137 * muscle);
      segment(thigh, socket, hinge, muscle, .507);
      segment(shin, hinge, ankle, muscle, .488);
      q.setFromEuler(angles.set(0, -s * (ready || block ? .185 : .054), pitch, 'YZX'));
      bind(foot, ankle, q, 1, 1, .97 + .109 * strong);

      shoulder.copy(joints[arm]);
      shoulder.z *= width;
      shoulder.y *= rise;
      shoulder.applyQuaternion(chest).add(hips);
      const pump = s * sin(beat + .06), upper = -.266 + effort * (1.067 * pump - .103);
      const lower = upper + .764 + drive * (.86 + .276 * pump);
      wrist.copy(shoulder).add(point.set(.353 * sin(upper) + .298 * sin(lower),
        -.353 * cos(upper) - .298 * cos(lower), s * (.042 - .151 * Math.max(0, pump) * drive)));
      pole.set(sin(upper), -cos(upper), s * .22);
      fingers.set(0, 0, 0);
      const planted = handDown && s === lead;
      let open = .84;
      if (pass) {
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
      } else if (catchBall) {
        wrist.copy(carry).add(point.set(-.084, -.088, s * .122));
        pole.set(-.42, -.85, s * .38);
        fingers.set(.66, .82, -s * .33);
        open = 1.14;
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
      } else if (ready) {
        if (planted) {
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
          wrist.set(.19, .37 + .021 * breath, s * .446);
          fingers.set(.66, -.75, -.29 * s);
        } else if (qb) {
          wrist.copy(shoulder).add(point.set(.36, -.251 + .068 * s + .019 * breath, -s * .14));
          fingers.set(.87, .429, -s * .321);
        } else {
          wrist.copy(shoulder).add(point.set(-.081 - .171 * s * lead + .03 * shift,
            -.473 - .041 * s * lead + .02 * breath, .067 * s));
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
      }
      wrist.y = Math.max(.114, wrist.y);
      bend(shoulder, wrist, .356, .302, planted);
      hinge.y = Math.max(.101 * muscle, hinge.y);
      segment(arm, shoulder, hinge, muscle, .356);
      segment(forearm, hinge, wrist, muscle, .302);
      if (fingers.lengthSq() === 0) fingers.subVectors(wrist, hinge);
      q.setFromUnitVectors(down, fingers.normalize());
      bind(hand, wrist, q, .98 + .067 * strong, open);
      if (s > 0 && pass) carry.lerp(point.copy(wrist).addScaledVector(fingers, .151), load);
    }
    if (p.carrier) ball.copy(carry).applyMatrix4(root);
    batch.end(width);
  }

  return { pose, finish: batch.finish, ball } as const;
}
