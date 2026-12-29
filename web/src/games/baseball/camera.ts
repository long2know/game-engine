import * as THREE from 'three';
import type { Frame } from './match';
import { firstRoof, thirdRoof } from './park';

export function broadcast(eye: THREE.PerspectiveCamera, reduced: boolean) {
  const focus = new THREE.Vector3(), target = new THREE.Vector3(), ball = new THREE.Vector3();
  let inPlay = false;
  return (s: Frame, view: number, dt: number, cut: boolean) => {
    const high = s.playTick > 6 || (s.ball === 'foul' && s.ballTick > 6);
    const width = Math.min(1, eye.aspect / 1.55);
    // The gantry sits above the nearer canopy. Cut away that side only.
    eye.layers.enable(firstRoof);
    eye.layers.enable(thirdRoof);
    if (high) {
      eye.layers.disable(view ? thirdRoof : firstRoof);
      // Cross to the opposite gantry for the reverse-angle replay.
      eye.position.set(22, 32, view ? -54 : 54);
      target.set(24, .9, view ? -4 : 4);
      if (s.ball !== 'walk') {
        const track = s.ball === 'homer' && s.ballTick > 26;
        const x = track ? s.players[9].x : s.ballX, z = track ? s.players[9].z : s.ballZ;
        ball.set(x, track ? 1 : s.ballY, z).sub(eye.position).setLength(target.distanceTo(eye.position));
        target.lerp(ball.add(eye.position), (reduced ? .42 : .53) + .34 * (1 - width));
      }
      eye.fov = 41 + (1 - width) * 30 + (reduced ? 9 : 0);
    } else if (view) {
      eye.position.set(-7.8, 3.2, 2.3 * width);
      target.set(5, .66, -.66);
      eye.fov = 38 + (1 - width) * 18;
    } else {
      eye.position.set(32, 2.1, -4.1 * width);
      target.set(6, .5, 1.08 * width);
      eye.fov = 13.8 + Math.max(0, 1 - eye.aspect) * 11;
    }
    if (!high || inPlay !== high || cut) focus.copy(target);
    else focus.lerp(target, 1 - Math.exp(-dt * 7));
    inPlay = high;
    eye.lookAt(focus);
    eye.updateProjectionMatrix();
  };
}
