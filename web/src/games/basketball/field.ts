import * as THREE from 'three';
import { createPlayers } from '../football/players';
import { between, ink, ring } from '../sideline/field';
import type { Frame } from './match';

const durations = {
  ready: 1, move: 1, dribble: 32, gather: 36, shoot: 28, layup: 28, dunk: 28, chestPass: 19,
  guard: 1, steal: 17, contest: 30, rebound: 30, celebrate: 60,
};

export function courtView(scene: THREE.Scene, low: boolean, ball: THREE.Object3D, clean: boolean) {
  const players = createPlayers(scene, low, 'basketball');
  const selected = ring(.62, .076, 0xffcf54), edge = ring(.66, .16, 0x162b3e), target = ring(.54, .06, 0xf3fcff);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.15, 20).rotateX(-Math.PI / 2), ink(0x160f0a, .65));
  const axis = new THREE.Vector3();
  selected.renderOrder = 1;
  if (!clean) scene.add(selected, edge, target);
  scene.add(shadow);
  return (a: Frame, b: Frame, alpha: number, seconds: number) => {
    const blend = a.phase === b.phase ? alpha : 1;
    const { lerp } = THREE.MathUtils;
    const x = lerp(a.ballX, b.ballX, blend), y = lerp(a.ballY, b.ballY, blend), z = lerp(a.ballZ, b.ballZ, blend);
    const dx = x - ball.position.x, dz = z - ball.position.z;
    const roll = Math.hypot(dx, dz);
    if (roll > .0001 && roll < 4) {
      const spin = b.ball === 'shot' ? -.28 : .56;
      ball.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), roll * spin);
    }
    ball.position.set(x, y, z);
    shadow.position.set(x, .022, z);
    shadow.material.opacity = .62 / (1 + y * .74);
    shadow.scale.setScalar(1 + .22 * y);
    selected.visible = edge.visible = b.phase === 'live' || b.phase === 'ready';
    target.visible = b.homePossession && b.target >= 0 && b.phase === 'live';
    for (const [id, p] of b.players.entries()) {
      const pos = between(a.players[id], p, blend);
      const handler = b.owner === id;
      const progress = p.pose === 'gather' ? b.charge / b.release : p.poseTick / durations[p.pose];
      players.pose(id, {
        ...pos, home: p.home, role: p.role, number: p.number, pose: p.pose, speed: Math.hypot(p.vx, p.vz),
        progress: Math.min(1, progress), seconds, carrier: handler, ballTarget: handler ? ball.position : undefined,
      });
      if (id === b.controlled) {
        selected.position.set(pos.x, .035, pos.z);
        edge.position.set(pos.x, .03, pos.z);
      }
      if (id === b.target) target.position.set(pos.x, .04, pos.z);
    }
    players.finish();
  };
}
