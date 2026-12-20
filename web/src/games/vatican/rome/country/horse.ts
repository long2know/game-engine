import * as THREE from 'three';
import { blendCoat, buildCoat, dock, maneZ, neckWeight } from './horse-coat.ts';
import { buildHead } from './horse-head.ts';
import { ear, grip, HorseForm, type Joint, type Leg, seatHeight, sides, stirrup, tau } from './horse-mesh.ts';
import { buildTack } from './horse-tack.ts';

const { abs, sin, cos, max, min, PI } = Math;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

// Solve the upper arm/thigh and the folded lower pair in the sagittal
// plane. The elbow and hock point back; the stifle and carpus point forward.
function bend(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, first: number, last: number, pole: number) {
  const d = a.distanceToSquared(c), f = .5 * (1 + (first * first - last * last) / d);
  const h = Math.sqrt(max(0, first * first - d * f * f)) * pole / Math.hypot(c.y - a.y, c.z - a.z);
  b.lerpVectors(a, c, f);
  b.y += h * (c.z - a.z);
  b.z -= h * (c.y - a.y);
}

type Ground = (x: number, z: number) => number;

function legs(floor: Ground) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const fetlock = new THREE.Vector3(), coronet = new THREE.Vector3();
  const u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const across = new THREE.Vector3(1, 0, 0);
  function link(bone: Joint, from: THREE.Vector3, to: THREE.Vector3, start: THREE.Vector3, end: THREE.Vector3) {
    q.setFromUnitVectors(u.subVectors(to, from).normalize(), v.subVectors(end, start).normalize());
    bone.matrixWorld.makeRotationFromQuaternion(q).setPosition(u.copy(from).applyQuaternion(q).negate().add(start));
  }
  return (l: Leg, body: THREE.Matrix4, foot: THREE.Vector3, phase: number, stride: number, duty: number,
    move: number, trot: number, canter: number, turn: number) => {
    const { front, s, origin, joint, sole } = l;
    const swing = max(0, (phase - duty) / (1 - duty)), lift = sin(PI * swing);
    const gather = sin(PI * smoothstep(swing, 0, .84));
    // One metre backwards in the saddle's frame for each metre of
    // travel while planted. Ease through breakover and into heel strike.
    const step = (phase - .5 * duty - smoothstep(swing, 0, 1)) * stride;
    // Curl the hoof up sooner on the inward swing, clear of the other
    // shoe on the same side. Do not shorten the planted part of the step.
    const inward = front ? 1 : -1, reachLimit = step * inward > 0 ? .02 : .236;
    const extra = max(0, abs(step) - .5 * duty * stride);
    const swingBack = step - Math.sign(step) * (extra - reachLimit * Math.tanh(extra / reachLimit));
    const travel = swingBack * (1 - .047 * s * turn) - inward * (.063 + .017 * trot + .031 * canter);
    const reach = lerp(s * (front ? -.037 : .064), travel, move);
    const pitch = move * (-(.81 + .19 * trot) * gather + .187 * sin(PI * smoothstep(swing, .62, 1)));
    const height = (.116 + .057 * trot + .067 * canter) * (front ? 1 : .86);
    const clear = max(.091 * sin(pitch), -.08 * sin(pitch));
    // At a standstill the chest and haunches step in opposite directions
    // around the rider. The turning step adds no forward distance.
    const pivot = (1 - move) * turn;
    const sideStep = .31 * pivot * inward * (smoothstep(swing, 0, 1) - phase + .5 * duty);
    const x = sole.x + move * (s * .025 * lift + (front ? .046 : -.026) * turn) + sideStep;
    const z = sole.z + reach;
    const rise = move * height * (1 + .24 * cos(PI * swing)) + .119 * abs(pivot);
    foot.set(x, floor(x, z) + rise * lift + clear, z);
    coronet.subVectors(l.coronet, sole).applyAxisAngle(across, pitch).add(foot);
    fetlock.subVectors(l.fetlock, l.coronet).applyAxisAngle(across, .71 * pitch - .67 * reach).add(coronet);
    a.copy(origin).applyMatrix4(body);
    a.z += reach * (front ? .23 : .066);
    a.y -= abs(reach) * (front ? .073 : .031);
    const first = origin.distanceTo(l.bend), middle = l.bend.distanceTo(joint), last = joint.distanceTo(l.fetlock);
    const length = a.distanceTo(fetlock), limit = first + middle + last - .006;
    if (length > limit) a.lerp(fetlock, 1 - limit / length);
    const angle = front ? .205 + move * gather * (1.33 + .33 * trot)
      : .814 - .62 * reach + move * gather * (.84 + .15 * trot);
    const folded = Math.sqrt(middle * middle + last * last + 2 * middle * last * cos(angle));
    const span = min(middle + last - .001, max(folded, a.distanceTo(fetlock) - first + .004));
    bend(a, b, fetlock, first, span, front ? 1 : -1);
    bend(b, c, fetlock, middle, last, front ? -1 : 1);
    link(l.upper, origin, l.bend, a, b);
    link(l.lower, l.bend, joint, b, c);
    link(l.cannon, joint, l.fetlock, c, fetlock);
    link(l.pastern, l.fetlock, l.coronet, fetlock, coronet);
    link(l.hoof, sole, l.coronet, foot, coronet);
  };
}

/** Live root-local points in metres. Pairs are left (−X) then right;
 * hooves are front left/right, hind left/right, measured at the sole. */
export function createHorse(high: boolean) {
  const root = new THREE.Group(), b = new HorseForm(high);
  root.name = 'Campagna / cavallo';
  root.userData.cameraIgnore = true;
  buildCoat(b);
  buildHead(b);
  buildTack(b);
  const mesh = b.mesh();
  blendCoat(mesh.geometry);
  root.add(mesh);
  const seat = new THREE.Vector3(), poll = new THREE.Vector3();
  const grips = [new THREE.Vector3(), new THREE.Vector3()] as const;
  const stirrups = [new THREE.Vector3(), new THREE.Vector3()] as const;
  const hooves = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  const angles = new THREE.Euler(), arm = new THREE.Vector3(), offset = new THREE.Vector3();
  let ground: Ground | undefined;
  const step = legs((x, z) => {
    if (!ground) return 0;
    // The body follows the average grade. A hoof can reach across a
    // different pair of terrain triangles, especially entering a rut.
    const p = offset.set(x, 0, z).applyMatrix4(root.matrix);
    return (ground(p.x, p.z) - p.y) * root.matrix.elements[5];
  });
  const body = b.body.matrixWorld, neck = b.neck.matrixWorld, head = b.head.matrixWorld;
  const comb = b.mane.map((_, i) => neckWeight(maneZ(i / (b.mane.length - 1))));
  let cycle = 0, lastDistance = NaN, lastSeconds = 0, lead = 1, lastStride = 0, lastYaw = 0;

  function hinge(m: THREE.Matrix4, x: number, y: number, z: number, pitch: number, yaw: number, bank: number) {
    m.makeRotationFromEuler(angles.set(pitch, yaw, bank, 'YXZ'));
    arm.set(x, y, z);
    return m.setPosition(offset.copy(arm).applyMatrix4(m).negate().add(arm));
  }

  function update(seconds: number, distance: number, speed: number, turn: number, mounted = true, height?: Ground) {
    root.updateMatrix();
    ground = height;
    const t = seconds, pace = min(11, abs(speed)), move = smoothstep(pace, .026, .56);
    const trot = smoothstep(pace, 2.03, 3.14), canter = smoothstep(pace, 5, 6.47);
    const stride = lerp(lerp(1.35 + .186 * pace, 1.79 + .25 * pace, trot), 2.482 + .25 * pace, canter);
    const duty = min(.66, (1.023 - .045 * trot + .107 * canter) / stride);
    const delta = distance - lastDistance;
    const continuous = t >= lastSeconds && t - lastSeconds < .25 && abs(delta) < 2.8;
    const pivot = .83 * abs(root.rotation.y - lastYaw) * (1 - move);
    cycle = continuous ? cycle + 2 * delta / (stride + lastStride) + pivot : distance / stride;
    cycle -= Math.floor(cycle);
    lastSeconds = t; lastDistance = distance; lastStride = stride; lastYaw = root.rotation.y;
    turn = clamp(turn, -1, 1);
    if (!canter || !continuous) lead = turn < -.08 ? -1 : 1;

    const angle = tau * cycle, gallop = angle + (lead < 0 ? PI : 0);
    const walk = move * (1 - trot), jog = trot * (1 - canter);
    const breath = sin(1.51 * t + .28 * sin(.78 * t));
    const press = -cos(2 * angle - tau * duty);
    const lift = .005 * breath - .014 * walk * cos(2 * angle) + .039 * jog * press
      + .064 * canter * cos(gallop - .716);
    const sway = .009 * sin(.87 * t) + .024 * walk * sin(angle) + .011 * jog * cos(angle)
      + .019 * lead * canter * cos(gallop);
    const pitch = .021 * walk * sin(angle * 2) + .013 * jog * press + .076 * canter * sin(gallop);
    const roll = -.072 * turn * move + .019 * walk * cos(angle) + .012 * jog * sin(angle);
    hinge(body, 0, 1.12, 0, pitch, -.018 * walk * sin(angle), roll);
    body.elements[12] += sway + .052 * turn * move;
    body.elements[13] += lift;
    body.elements[14] += .019 * canter * sin(gallop);
    body.scale(offset.set(1 + .008 * breath, 1, 1));
    seat.set(0, seatHeight, 0).applyMatrix4(body);

    const nod = .056 * walk * cos(2 * angle + .82) - .019 * jog * press - .067 * canter * cos(gallop);
    const glance = (1 - move) * (.064 * sin(.86 * t) + .059 * sin(1.57 * t));
    const dip = .126 * (1 - move) * max(0, cos(.55 * t - 2.67)) ** 7;
    hinge(neck, 0, 1.334, -.47, nod - dip - .081 * canter + .017 * breath,
      glance - .201 * turn + .026 * walk * sin(angle), -.025 * turn).premultiply(body);
    hinge(head, 0, 1.811, -1.074, -.57 * nod + .061 * canter - .021 * sin(1.2 * t),
      .62 * glance - .128 * turn, .017 * sin(1.31 * t)).premultiply(neck);
    poll.set(0, 1.914, -1.062).applyMatrix4(head);
    const blink = .96 * max(0, cos(1.724 * t + 1.07 + .31 * sin(t))) ** 149;
    b.blink.matrixWorld.makeScale(1, 1 - blink, 1).setPosition(0, 1.798 * blink, 0).premultiply(head);
    hinge(b.forelock.matrixWorld, 0, 1.928, -1.068, -.084 * canter, .071 * sin(t * 3),
      .067 * sin(t * 2.8) + .116 * move * cos(angle)).premultiply(head);
    const reinsY = -.072 * nod + .007 * breath, reinsZ = -.046 * canter + .173 * nod;
    // When dismounted, drape the loop over the pommel instead of
    // suspending it at the absent rider's hand positions.
    const loop = b.reinLoop.matrixWorld;
    if (mounted) loop.makeTranslation(.036 * turn, reinsY, reinsZ);
    else loop.makeTranslation(0, -.006, .061);
    loop.premultiply(body);
    for (let i = 0; i < 2; i++) {
      const s = sides[i], flick = max(0, sin((1.94 + .22 * s) * t + 2 * s)) ** 13;
      hinge(b.ears[i].matrixWorld, ...ear(s), .42 * flick + .18 * canter + .053 * sin(t * 2 + s),
        .68 * flick * -s - .235 * turn, -.15 * flick * s + .045 * cos(s + t * 3)).premultiply(head);
      const hand = b.hands[i].matrixWorld;
      if (mounted) hand.makeTranslation(.036 * turn, reinsY, .031 * turn * s + reinsZ);
      else hand.makeTranslation(.069 * s, -.28, .142);
      hand.premultiply(body);
      grips[i].set(...grip(s)).applyMatrix4(hand);
      stirrups[i].set(...stirrup(s)).applyMatrix4(body);
    }
    for (let i = 0; i < b.mane.length; i++) {
      const roots = b.mane[i].roots.matrixWorld, ends = b.mane[i].ends.matrixWorld;
      const wave = sin(5.6 * t + .91 * i) + move * cos(2 * angle + i);
      for (let j = 0; j < 16; j++) roots.elements[j] = lerp(body.elements[j], neck.elements[j], comb[i]);
      ends.makeTranslation(.006 * wave, .006 * wave + .015 * canter, .044 * canter + .009 * wave).premultiply(roots);
    }
    for (let i = 0; i < b.tail.length; i++) {
      const v = i / (b.tail.length - 1);
      const swish = max(0, sin(.83 * t - .46 * v)) ** 8 * sin(6.46 * t - 3.4 * v);
      const aft = .348 * canter + .101 * trot + .061 * move * sin(angle - 3 * v);
      const side = .082 * sin(2.1 * t - 3.1 * v) + .34 * swish + .078 * move * sin(angle - 2 * v) - .172 * turn;
      hinge(b.tail[i].matrixWorld, ...dock, -aft * (.33 + .67 * v), 0, side * (.53 + .47 * v)).premultiply(body);
    }

    for (let i = 0; i < b.legs.length; i++) {
      const l = b.legs[i];
      // Lateral four-beat walk, paired diagonals in trot. Split one
      // diagonal in canter and keep its lead until the next transition.
      let strike = l.front ? .25 * (trot - l.s) : l.s > 0 ? .5 : 0;
      if (l.front === (l.s === lead)) strike += .272 * canter * (l.front ? -1 : 1);
      const phase = cycle - strike;
      step(l, body, hooves[i], phase - Math.floor(phase), stride, duty, move, trot, canter, turn);
    }
  }

  function reset() {
    cycle = lastSeconds = lastStride = lastYaw = 0;
    lastDistance = NaN;
    lead = 1;
  }

  update(0, 0, 0, 0);
  reset();
  return { root, seat, poll, grips, stirrups, hooves, update, reset };
}
