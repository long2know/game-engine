import * as THREE from 'three';
import type { Frame } from './match';

export function broadcast(eye: THREE.PerspectiveCamera, reduced: boolean) {
  const { clamp, damp, radToDeg } = THREE.MathUtils;
  const aim = new THREE.Vector3();
  let span = 0, aspect = 0;
  return (s: Frame, puck: THREE.Vector3, view: number, dt: number, cut: boolean) => {
    const end = view === 1, wide = view === 2, goal = s.phase === 'goal';
    const portrait = clamp(1.26 - eye.aspect, 0, 1);
    const distance = wide ? 78 : end ? 30 : 36;
    const pitch = (wide ? .92 : end ? .52 : .56) + .21 * portrait;
    const focus = goal && !reduced, lead = s.puck === 'faceoff' || goal ? 0 : s.homePossession ? 1 : -1;
    const width = wide ? Math.max(74, 39 * eye.aspect) : Math.max(16, eye.aspect * (focus ? 11 : 17.5));
    const player = s.players[s.controlled], flight = s.owner < 0 && s.puck !== 'faceoff';
    // Keep the same attack direction through turnovers. Lead passes without
    // swinging the boom for the small forehand/backhand touches.
    const dx = clamp(player.x - puck.x, -8, 8), dz = clamp(player.z - puck.z, -6, 6);
    const reach = focus ? 25 : 22 + portrait * 3;
    const x = wide ? 0 : clamp(puck.x + lead * 1.8 + dx * .18 + s.puckVx * .1, -reach, reach);
    const z = wide ? 0 : (end ? 0 : 1) + puck.z * .76 + dz * .16 + s.puckVz * .095;
    if (cut || aspect !== eye.aspect) {
      aim.set(x, .72, z);
      span = width;
    } else {
      const pan = flight && !goal ? 10 : 6.4;
      aim.x = damp(aim.x, x, pan, dt);
      aim.z = damp(aim.z, z, pan, dt);
      span = damp(span, width, 4.4, dt);
    }
    const arm = distance * Math.cos(pitch);
    eye.position.set(aim.x - (end ? arm : 0), aim.y + distance * Math.sin(pitch), aim.z + (end ? 0 : arm));
    eye.lookAt(aim);
    eye.fov = 2 * radToDeg(Math.atan(span / (2 * eye.aspect * distance)));
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    aspect = eye.aspect;
  };
}
