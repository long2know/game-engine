import * as THREE from 'three';
import type { Frame } from './match';

export type CameraMode = 'Sideline' | 'End' | 'Wide';

export function followPlay(eye: THREE.PerspectiveCamera) {
  const { damp, clamp, radToDeg } = THREE.MathUtils;
  const aim = new THREE.Vector3();
  let lastMode: CameraMode | undefined, aspect = 0, width = 0;
  return (s: Frame, mode: CameraMode, dt: number, cut: boolean) => {
    const end = mode === 'End', wide = mode === 'Wide';
    const player = s.players[s.controlled], goal = s.phase === 'goal';
    const flight = s.owner < 0 && !goal;
    const dir = s.homePossession ? 1 : -1;
    const lead = goal ? 0 : flight ? s.ballVx * .2 : dir * 3 + player.vx * .15;
    // Favor the ball, but keep space behind it for the recovering player.
    const dx = clamp(player.x - s.ballX, -10, 10), dz = clamp(player.z - s.ballZ, -10, 10);
    const x = clamp(s.ballX + lead + (goal ? 0 : dx * .2), goal ? 3 : 8, goal ? 102 : 97);
    const z = clamp(s.ballZ * .86 + (flight ? s.ballVz * .2 : dz * .15), -29, 29);
    const portrait = clamp(1.35 - eye.aspect, 0, 1);
    const distance = (wide ? 62 : end ? 34 : 45) + portrait * 6;
    const pitch = (wide ? .76 : end ? .375 : .44) + .12 * portrait;
    const minWidth = goal ? 20 : wide ? 58 : end ? 34 : 29;
    const span = Math.max(minWidth, eye.aspect * (goal ? 15 : wide ? 44 : end ? 26 : 24));
    const pan = flight ? 10 : 6;
    if (cut || mode !== lastMode || aspect !== eye.aspect) {
      aim.set(x, .45, z);
      width = span;
    } else {
      aim.x = damp(aim.x, x, pan, dt);
      aim.z = damp(aim.z, z, pan, dt);
      width = damp(width, span, 4, dt);
    }
    const run = Math.cos(pitch) * distance;
    eye.position.set(aim.x - (end ? run : 0), aim.y + distance * Math.sin(pitch), aim.z + (end ? 0 : run));
    eye.lookAt(aim);
    eye.fov = radToDeg(2 * Math.atan(width / (2 * distance * eye.aspect)));
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    lastMode = mode;
    aspect = eye.aspect;
  };
}
