import * as THREE from 'three';
import { createPlayers } from '../football/players';
import { between, ring } from '../sideline/field';
import { finishAt, landingTurn } from './finish';
import type { Frame } from './match';
import { courtReflections } from './reflections';

const durations = {
  ready: 1, move: 1, dribble: 32, gather: 36, shoot: 28, layup: 28, dunk: 28, runner: 36, chestPass: 19,
  guard: 1, steal: 17, contest: 30, rebound: 30, celebrate: 60,
};

export function courtView(scene: THREE.Scene, low: boolean, ball: THREE.Object3D, clean: boolean, eye: THREE.Vector3,
  reduced: boolean) {
  const players = createPlayers(scene, low, 'basketball', 'basketball', reduced);
  const selected = ring(.62, .076, 0xffcf54), edge = ring(.66, .16, 0x162b3e), target = ring(.54, .06, 0xf3fcff);
  const reflections = courtReflections(scene, eye, low);
  const axis = new THREE.Vector3();
  selected.renderOrder = 1;
  if (!clean) scene.add(selected, edge, target);
  return (a: Frame, b: Frame, alpha: number) => {
    const blend = a.phase === b.phase || (a.phase === 'live' && b.phase === 'basket') ? alpha : 1;
    const action = finishAt(a, b, blend);
    const { lerp } = THREE.MathUtils;
    const x = lerp(a.ballX, b.ballX, blend), y = lerp(a.ballY, b.ballY, blend), z = lerp(a.ballZ, b.ballZ, blend);
    const dx = x - ball.position.x, dz = z - ball.position.z;
    const roll = Math.hypot(dx, dz);
    if (b.phase === 'ready') ball.quaternion.identity();
    else if (roll > .0001 && roll < 4) {
      const spin = b.ball === 'shot' ? -.28 : .56;
      ball.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), roll * spin);
    }
    ball.position.set(x, y, z);
    selected.visible = edge.visible = b.phase === 'live' || b.phase === 'ready';
    target.visible = b.homePossession && b.target >= 0 && b.phase === 'live';
    for (const [id, p] of b.players.entries()) {
      const pos = between(a, b, id, blend);
      const turn = landingTurn(b, id, pos);
      reflections.player(pos, p.home);
      const handler = b.owner === id, finish = b.finisher === id ? action : undefined;
      const progress = finish?.progress ?? (p.pose === 'gather' ? b.charge / b.release : p.poseTick / durations[p.pose]);
      players.pose(id, {
        ...pos, home: p.home, role: p.role, number: p.number, pose: finish?.kind ?? p.pose,
        progress: Math.min(1, progress), finish, turn, variant: finish?.hand, carrier: handler,
        ballTarget: handler || finish?.held ? ball.position : undefined,
      }, b);
      if (id === b.controlled) {
        selected.position.set(pos.x, .035, pos.z);
        edge.position.set(pos.x, .03, pos.z);
      }
      if (id === b.target) target.position.set(pos.x, .04, pos.z);
    }
    reflections.finish(ball.position);
    players.finish();
  };
}
