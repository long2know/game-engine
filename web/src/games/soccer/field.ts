import * as THREE from 'three';
import { createPlayers, type PlayerPose } from '../football/players';
import { between, ink, ring } from '../sideline/field';
import type { matchBall } from './ball';
import type { Frame } from './match';

const roles = { GK: 'GK', CB: 'DF', FB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', WG: 'FW', ST: 'FW' } as const;
const motion = {
  idle: 'ready', move: 'move', dribble: 'move', kick: 'kick', challenge: 'challenge', slide: 'slide',
  dive: 'save', save: 'save', fall: 'down', throwIn: 'throwIn', header: 'jump', celebrate: 'celebrate',
} as const;
const duration = { idle: 1, move: 1, dribble: 1, kick: 18, challenge: 16, slide: 43, dive: 30,
  save: 24, fall: 36, throwIn: 18, header: 18, celebrate: 45 };

export function soccerField(scene: THREE.Scene, ball: ReturnType<typeof matchBall>, low: boolean, clean: boolean) {
  const players = createPlayers(scene, low, 'soccer');
  const selected = ring(.82, .13, 0xdbff6a), edge = ring(.88, .26, 0x103637), receiver = ring(.65, .08, 0xffffff);
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(.18, .34, 4), ink(0xe2ff74, 1));
  pointer.rotation.z = Math.PI;
  selected.renderOrder = 1;
  if (!clean) scene.add(selected, edge, pointer, receiver);
  return (a: Frame, b: Frame, alpha: number, seconds: number) => {
    const blend = a.phase === 'live' && b.phase === 'live' ? alpha : 1;
    receiver.visible = b.homePossession && b.target >= 0 && b.phase === 'live';
    selected.visible = pointer.visible = edge.visible = b.phase === 'ready' || b.phase === 'live';
    for (const [id, p] of b.players.entries()) {
      const pos = between(a.players[id], p, blend);
      const pose: PlayerPose = {
        ...pos, home: p.home, role: roles[p.role], number: p.number, speed: Math.hypot(p.vx, p.vz),
        carrier: false, pose: motion[p.pose], progress: Math.min(1, p.poseTick / duration[p.pose]), seconds,
      };
      if (p.pose === 'dive') {
        pose.yaw = Math.atan2(p.vz, p.vx);
        pose.variant = Math.sign(p.vz);
      } else if (p.pose === 'save' && b.owner === id) {
        pose.pose = 'catch';
        pose.progress = 0;
      }
      if (b.restart === 'Throw-in' && b.owner === id) {
        pose.pose = 'throwIn';
        pose.progress = .24;
      }
      players.pose(id, pose, b);
      if (id === b.controlled) {
        selected.position.set(pos.x, .041, pos.z);
        edge.position.set(pos.x, .036, pos.z);
        pointer.position.set(pos.x, 2.32 + .04 * Math.sin(seconds * 4), pos.z);
      }
      if (id === b.target) receiver.position.set(pos.x, .04, pos.z);
    }
    players.finish();
    ball(a, b, alpha, seconds);
  };
}
