import * as THREE from 'three';
import { createPlayers, type PlayerPose } from '../football/players';
import { between, ink, ring } from '../sideline/field';
import { gear, goalie, pole, short } from './gear';
import type { Frame, Runner } from './match';

const { sin, cos, PI } = Math;
const { lerp, smoothstep } = THREE.MathUtils;
const roles = { Keeper: 'DF', Defense: 'DF', Midfield: 'MF', Attack: 'FW' } as const;
const motion = {
  ready: 'ready', faceoff: 'tackle', run: 'move', cradle: 'move', protect: 'move', dodge: 'juke',
  pass: 'throw', shoot: 'throw', check: 'block', scoop: 'tackle', receive: 'catch', save: 'catch', celebrate: 'celebrate',
} as const;
const duration = {
  ready: 1, faceoff: 18, run: 1, cradle: 1, protect: 48, dodge: 24,
  pass: 18, shoot: 25, check: 18, scoop: 12, receive: 12, save: 24, celebrate: 45,
};

function yellowBall(scene: THREE.Scene, eye: THREE.PerspectiveCamera, clean: boolean) {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhongMaterial({
    color: 0xffed2c, emissive: 0xffc300, emissiveIntensity: .46, transparent: true,
    depthWrite: false, depthTest: clean, toneMapped: false,
  }));
  const edge = new THREE.Mesh(new THREE.RingGeometry(.94, 1.29, 28), ink(0x102819, .92));
  const wake = new THREE.Mesh(new THREE.CylinderGeometry(1, .03, 1, 7), ink(0xffeb6c, .7));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-PI / 2), ink(0x0a2633, .63));
  const loose = ring(.53, .077, 0xffed2c);
  const up = new THREE.Vector3(0, 1, 0), velocity = new THREE.Vector3();
  edge.material.depthTest = false;
  ball.renderOrder = 6;
  edge.renderOrder = 5;
  wake.renderOrder = 3;
  scene.add(ball, shadow, wake);
  if (!clean) scene.add(edge, loose);
  return (a: Frame, b: Frame, alpha: number, pocket: THREE.Vector3) => {
    const pos = ball.position;
    if (b.owner >= 0) {
      pos.copy(pocket);
      if (a.owner < 0) pos.lerp(velocity.set(a.ballX, a.ballY, a.ballZ), 1 - alpha);
    } else {
      pos.set(b.ballX, b.ballY, b.ballZ);
      if (a.owner < 0) pos.lerp(velocity.set(a.ballX, a.ballY, a.ballZ), 1 - alpha);
      else pos.lerp(pocket, 1 - alpha);
    }
    // Preserve a legible yellow core on a phone and in the tactical view.
    const height = 2 * eye.position.distanceTo(pos) * Math.tan(eye.fov * PI / 360);
    const radius = Math.max(.069, height * .0054);
    pos.y = Math.max(radius, pos.y);
    ball.scale.setScalar(radius);
    edge.position.copy(pos);
    edge.quaternion.copy(eye.quaternion);
    edge.scale.setScalar(radius);
    shadow.position.set(pos.x, .024, pos.z);
    shadow.scale.set(1.32 * radius, 1, 1.12 * radius);
    loose.visible = b.ball === 'loose';
    loose.position.set(pos.x, .036, pos.z);
    wake.visible = b.ball === 'shot' || b.ball === 'pass';
    if (wake.visible) {
      velocity.set(b.ballVx, b.ballVy, b.ballVz);
      const span = velocity.length() * (b.ball === 'shot' ? .053 : .038);
      wake.quaternion.setFromUnitVectors(up, velocity.normalize());
      wake.position.copy(pos).addScaledVector(velocity, -span / 2);
      wake.scale.set(.75 * radius, span, .75 * radius);
    }
  };
}

// The lower glove drives the shaft. Sliding the upper glove along it lets
// a defender poke, or a faceoff specialist rotate the open head flat.
function grip(r: Runner, pose: PlayerPose, time: number, tick: number, lo: THREE.Vector3, axis: THREE.Vector3) {
  const carry = pose.carrier, long = r.role === 'Defense', keeper = r.role === 'Keeper';
  const wave = sin(tick * .18 + r.number), beat = sin(pose.stride * 2.02 + r.number);
  const hand = r.hand, t = pose.progress;
  let twist = .32 + (carry ? .68 * wave : .08 * beat);
  lo.set(.32 + .065 * beat, 1.035 + .038 * beat, -.09);
  axis.set(.24 + .09 * beat, .68 - .12 * wave, .72 + .09 * wave);
  if (!carry) {
    axis.set(long ? .7 : .43, keeper ? .85 : long ? .33 : .55, .59);
    lo.y += keeper ? .12 : -.046;
    twist = .26;
  }
  if (r.pose === 'faceoff' || r.pose === 'scoop') {
    const set = r.pose === 'faceoff', rake = set ? smoothstep(time, 6, 14) : 0;
    const down = set ? 1 : 1 - smoothstep(t, .12, 1);
    pose.progress = .405 * down;
    pose.lift = -.049 * down;
    lo.set(lerp(lo.x, .19 - .057 * rake, down), lerp(lo.y, .59, down), lerp(lo.z, -.07, down));
    axis.set(lerp(axis.x, .78, down), lerp(axis.y, -.52, down), lerp(axis.z, .29 + .18 * rake, down));
    twist = lerp(twist, -1.32 + 1.1 * rake, down);
  } else if (r.pose === 'pass' || r.pose === 'shoot') {
    const release = r.pose === 'shoot' ? 8 : 5;
    const fire = smoothstep(time, release * .32, release), follow = smoothstep(time, release, release + 8);
    pose.progress = .62 * Math.min(1, time / release) + .38 * follow;
    lo.set(.24 + .08 * fire, 1.19 + .09 * fire - .31 * follow, -.055 - .08 * follow);
    axis.set(-.56 + 1.39 * fire, .73 - .23 * fire - .69 * follow, .48 - .29 * fire + .18 * follow);
    twist = -.34 + fire * 1.23;
  } else if (r.pose === 'protect' || r.pose === 'dodge') {
    const tuck = r.pose === 'protect' ? 1 : sin(PI * t);
    axis.set(.1, .85 + .08 * wave, .44);
    lo.set(.25, 1.02 - .13 * tuck, .056);
    twist = 1 + .65 * wave;
  } else if (r.pose === 'check') {
    const thrust = sin(PI * t);
    lo.set(.25 + .17 * thrust, 1.08, -.11);
    axis.set(.6 + .47 * thrust, .36 - .16 * thrust, .57 - .57 * thrust);
  } else if (r.pose === 'receive' || r.pose === 'save') {
    const reach = 1 - smoothstep(t, .16, 1);
    lo.set(.34, 1.07, -.12);
    axis.set(.27 + .56 * reach, .69 - .31 * reach, .74 - .45 * reach);
  } else if (r.pose === 'celebrate') {
    lo.set(.31, 1.29 + .27 * sin(t * PI), -.19);
    axis.set(.16, .88, .47);
  }
  const c = cos(pose.yaw), s = sin(pose.yaw);
  lo.set(pose.x + lo.x * c - hand * lo.z * s, lo.y, pose.z + lo.x * s + hand * lo.z * c);
  axis.set(axis.x * c - hand * axis.z * s, axis.y, axis.x * s + hand * axis.z * c).normalize();
  return twist;
}

export function field(scene: THREE.Scene, eye: THREE.PerspectiveCamera, low: boolean, clean: boolean) {
  const athletes = createPlayers(scene, low, 'soccer', 'lacrosse'), kit = gear(scene, low);
  const ball = yellowBall(scene, eye, clean);
  const selected = ring(.77, .11, 0xcefa86), border = ring(.82, .21, 0x0d303d), to = ring(.67, .082, 0xfcfbed);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(.17, .31, 4), ink(0xcefa86, 1));
  marker.rotation.z = PI;
  selected.renderOrder = 1;
  marker.renderOrder = 2;
  if (!clean) scene.add(selected, border, marker, to);
  const lo = new THREE.Vector3(), hi = new THREE.Vector3(), axis = new THREE.Vector3();
  const x = new THREE.Vector3(), z = new THREE.Vector3(), pocket = new THREE.Vector3();
  const transform = new THREE.Matrix4();
  return (a: Frame, b: Frame, alpha: number, seconds: number) => {
    const blend = a.phase === 'live' && b.phase === 'live' ? alpha : 1;
    const set = b.ball === 'draw';
    selected.visible = marker.visible = border.visible = b.phase !== 'goal' && b.phase !== 'final';
    to.visible = b.target >= 0 && b.homePossession;
    kit.begin();
    for (const [id, r] of b.players.entries()) {
      const pos = between(a.players[id], r, blend);
      const elapsed = Math.max(0, r.poseTick - 1 + blend);
      const pose: PlayerPose = {
        ...pos, home: r.home, role: roles[r.role], number: r.number, pose: motion[r.pose], carrier: id === b.owner,
        progress: Math.min(1, elapsed / duration[r.pose]), variant: r.hand, speed: Math.hypot(pos.vx, pos.vz), seconds,
      };
      const spec = r.role === 'Defense' ? pole : r.role === 'Keeper' ? goalie : short;
      const twist = grip(r, pose, elapsed, b.tick - 1 + blend, lo, axis);
      hi.copy(lo).addScaledVector(axis, spec.grip);
      pose.leftHandTarget = r.hand > 0 ? lo : hi;
      pose.rightHandTarget = r.hand > 0 ? hi : lo;
      athletes.pose(id, pose);
      const team = r.home ? 0 : 1;
      transform.makeRotationY(-pos.yaw).setPosition(athletes.head);
      kit.heads[team](transform);
      lo.copy(r.hand > 0 ? athletes.leftHand : athletes.rightHand);
      hi.copy(r.hand > 0 ? athletes.rightHand : athletes.leftHand);
      axis.subVectors(hi, lo).normalize();
      z.set(-sin(pos.yaw), 0, cos(pos.yaw)).applyAxisAngle(axis, twist * r.hand);
      x.crossVectors(axis, z).normalize();
      z.crossVectors(x, axis);
      transform.makeBasis(x, axis, z);
      kit.hands[team](transform.setPosition(lo));
      kit.hands[team](transform.setPosition(hi));
      kit.shafts.get(spec)!(transform.setPosition(lo.addScaledVector(axis, -spec.handle)));
      if (id === b.owner || (b.owner < 0 && id === a.owner))
        pocket.set(0, spec.shaft + .54 * spec.height, .035).applyMatrix4(transform);
      if (b.controlled === id) {
        selected.position.set(pos.x, .041, pos.z);
        border.position.set(pos.x, .036, pos.z);
        marker.position.set(pos.x, (set ? 1.46 : 2.34) + .04 * sin(seconds * 4), pos.z);
      }
      if (b.target === id) to.position.set(pos.x, .04, pos.z);
    }
    kit.finish();
    athletes.finish();
    ball(a, b, blend, pocket);
  };
}
