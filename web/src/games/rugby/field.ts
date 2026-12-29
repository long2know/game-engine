import * as THREE from 'three';
import { createPlayers, type PlayerPose } from '../football/players';
import { between, ink, ring } from '../sideline/field';
import { rugbyBall, scrumCaps } from './kit';
import type { Frame } from './match';

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const motion = {
  ready: 'ready', run: 'move', pass: 'move', catch: 'catch', kick: 'kick', step: 'juke',
  tackle: 'tackle', down: 'down', bind: 'block', dive: 'dive', cheer: 'celebrate', throwIn: 'throwIn', jump: 'catch',
} as const;
const length = {
  ready: 1, run: 1, pass: 18, catch: 10, kick: 24, step: 24,
  tackle: 23, down: 23, bind: 24, dive: 42, cheer: 60, throwIn: 23, jump: 35,
};

function markers(scene: THREE.Scene) {
  const selected = ring(.83, .145, 0xffdf5d), edge = ring(.894, .271, 0x073735);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(.2, .36, 4), ink(0xffe464, 1));
  const danger = ring(.72, .092, 0xff7357), landing = ring(1.16, .11, 0xfff7ce);
  const track = new THREE.Mesh(new THREE.RingGeometry(.24, .282, 36), ink(0xfffbda, .87));
  const support = new THREE.InstancedMesh(new THREE.RingGeometry(.52, .608, 32).rotateX(-Math.PI / 2),
    ink(0x8cffe5, .79), 6);
  const matrix = new THREE.Matrix4();
  support.frustumCulled = false;
  support.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marker.rotation.z = Math.PI;
  selected.renderOrder = 2;
  scene.add(selected, edge, marker, danger, landing, track, support);
  return {
    player(id: number, p: PlayerPose, s: Frame, seconds: number) {
      if (id === 0) support.count = 0;
      if (p.home && s.players[id].eligible)
        support.setMatrixAt(support.count++, matrix.makeTranslation(p.x, .033, p.z));
      if (s.controlled === id) {
        selected.position.set(p.x, .048, p.z);
        edge.position.set(p.x, .042, p.z);
        marker.position.set(p.x, 2.35 + .052 * Math.sin(5 * seconds), p.z);
      }
      if (s.owner === id) danger.position.set(p.x, .041, p.z);
    },
    ball(s: Frame, pos: THREE.Vector3, eye: THREE.Camera) {
      support.instanceMatrix.needsUpdate = true;
      const live = s.phase === 'live' && s.ball !== 'grounded';
      marker.visible = selected.visible = edge.visible = live || s.phase === 'ready' || s.phase === 'touch';
      danger.visible = live && s.owner >= 0 && !s.homePossession;
      landing.visible = live && (s.ball === 'punt' || s.ball === 'kickoff');
      landing.position.set(s.targetX, .031, s.targetZ);
      track.visible = s.owner < 0 && pos.y > 1.6 && s.ball !== 'ruck';
      track.position.copy(pos);
      track.quaternion.copy(eye.quaternion);
    },
  };
}

export function rugbyField(scene: THREE.Scene, eye: THREE.Camera, low: boolean, clean: boolean) {
  const players = createPlayers(scene, low, 'soccer', 'rugby');
  const caps = scrumCaps(scene, low), ball = rugbyBall(scene, low), ui = clean ? undefined : markers(scene);
  const left = new THREE.Vector3(), right = new THREE.Vector3(), center = new THREE.Vector3();
  const forward = new THREE.Vector3(), side = new THREE.Vector3();
  const { position, rotation } = ball.mesh;

  function hold(p: PlayerPose, push: number, across: number, y: number, both: boolean) {
    forward.set(Math.cos(p.yaw), 0, Math.sin(p.yaw));
    side.set(-forward.z, 0, forward.x);
    center.set(p.x, y, p.z).addScaledVector(forward, push).addScaledVector(side, across);
    p.rightHandTarget = right.copy(center).addScaledVector(forward, -.048).addScaledVector(side, .129);
    right.y -= .05;
    if (both) {
      p.leftHandTarget = left.copy(right).addScaledVector(side, -.258);
    }
  }

  return (a: Frame, b: Frame, alpha: number, seconds: number) => {
    const blend = a.phase === b.phase ? alpha : 1;
    const tick = a.ball === b.ball ? lerp(a.ballTick, b.ballTick, blend) : b.ballTick;
    position.set(lerp(a.ballX, b.ballX, blend), lerp(a.ballY, b.ballY, blend), lerp(a.ballZ, b.ballZ, blend));
    const heading = Math.atan2(b.ballVz, b.ballVx);
    if (b.ball === 'pass' || b.ball === 'lineout') {
      const pitch = Math.atan2(b.ballVy, Math.hypot(b.ballVx, b.ballVz));
      rotation.set(.55 * tick, -heading, pitch, 'YZX');
    } else rotation.set(.3, -heading, b.ball === 'ruck' ? .04 : -.26 * tick, 'YZX');
    for (const [id, p] of b.players.entries()) {
      const pos = between(a.players[id], p, blend);
      const time = a.players[id].pose === p.pose ? lerp(a.players[id].poseTick, p.poseTick, blend) : p.poseTick;
      const grip = id === b.owner;
      const pose: PlayerPose = {
        ...pos, role: p.number < 4 ? 'DF' : p.number > 5 ? 'FW' : 'MF', number: p.number, home: p.home,
        speed: Math.hypot(pos.vx, pos.vz), variant: p.variant, pose: motion[p.pose],
        progress: clamp(time / length[p.pose], 0, 1), carrier: grip, seconds,
      };
      if (p.pose === 'down' || p.pose === 'tackle') {
        if (b.ball === 'ruck') pose.progress *= 1 - smoothstep(tick, 80, 96);
        else pose.progress *= 1 - smoothstep(time, 23, 37);
      } else if (p.pose === 'kick') {
        pose.progress = .49 + .51 * pose.progress;
      } else if (p.pose === 'pass') {
        // A flat two-hand push across the body rather than an overarm throw.
        const extension = 1 - smoothstep(time, 3, 18);
        pose.yaw += p.variant * .86 * extension;
        hold(pose, .35 + .16 * extension, .19 * p.variant * extension, 1.21, true);
        if (b.ball === 'pass' && id === b.lastTouch) position.lerp(center, 1 - smoothstep(tick, 0, 3));
      } else if (p.pose === 'jump') {
        pose.lift = .31 * smoothstep(time, 3, 21);
        hold(pose, .36, 0, 1.46 + pose.lift * 2, true);
      } else if (p.pose === 'throwIn') {
        pose.progress = grip ? .27 : .42 + .58 * pose.progress;
      } else if (p.pose === 'dive') {
        pose.carrier = true;
      } else if (grip) {
        const run = smoothstep(pose.speed, 3, 7);
        const landing = p.pose === 'catch' && p.variant ? 1 - pose.progress : 0;
        pose.lift = .28 * landing;
        const height = 1.22 + .42 * landing - .076 * run + Math.sin(pos.stride * 3.6) * run * .037;
        hold(pose, .345 - .078 * run, .18 * run, height, run < .63);
        position.copy(center);
        rotation.set(.12, -pose.yaw - (1 - run) * .94, .32 * run, 'YZX');
      }
      players.pose(id, pose, b);
      if (p.pose === 'dive') {
        position.copy(players.ball);
        rotation.set(.19, -pose.yaw, .3 * (1 - pose.progress), 'YZX');
      } else if (p.pose === 'throwIn' && grip) {
        position.lerpVectors(players.leftHand, players.rightHand, .5);
        position.y += .086;
        rotation.set(.1, -pose.yaw, .11, 'YZX');
      } else if (p.pose === 'kick' && id === b.lastTouch && b.owner < 0) {
        position.lerp(players.rightFoot, 1 - smoothstep(tick, 0, 3));
        position.y = Math.max(.18, position.y);
      }
      if (p.number <= 2) caps.wear(players.head, pose.yaw, p.home);
      ui?.player(id, pose, b, seconds);
    }
    players.finish();
    caps.finish();
    ball.shadow();
    ui?.ball(b, position, eye);
  };
}
