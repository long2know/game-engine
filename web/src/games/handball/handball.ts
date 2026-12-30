import * as THREE from 'three';
import { exhibition } from '../sideline/exhibition';
import { arena } from './arena';
import { teams } from './teams';
import { hud, readFrame, type Bridge, type Frame } from './match';

function broadcast(eye: THREE.PerspectiveCamera, reduced: boolean) {
  const { clamp, damp, lerp, radToDeg } = THREE.MathUtils;
  const focus = new THREE.Vector3();
  let span = 0, aspect = 0;
  return (s: Frame, view: number, dt: number, cut: boolean) => {
    const end = view === 1, wide = view === 2, dir = s.homePossession ? 1 : -1;
    const goal = s.phase === 'goal', close = goal && !reduced;
    const p = s.players[s.owner];
    const x = p ? p.x + .16 * p.vx : s.ballX, z = p ? p.z : s.ballZ;
    const portrait = clamp((1.4 - eye.aspect) / .9, 0, 1);
    const pitch = (wide ? .71 : end ? .47 : .49) + .13 * portrait;
    const reach = wide ? 48 : end ? 21.5 : 25;
    const width = Math.max(wide ? 53 : end ? 17 : 19, eye.aspect * (wide ? 29.6 : close ? 12 : end ? 13.6 : 15));
    const target = clamp(x + dir * 2.9, 6.25, 33.75);
    const cx = wide ? 20 : goal ? 20 + dir * 16.6 : target;
    const cz = wide ? 2 : end ? z * .46 : 1.55 + z * .4;
    if (cut || aspect !== eye.aspect) {
      focus.set(cx, .96, cz);
      span = width;
    } else {
      const pan = s.ball === 'pass' ? 9 : 5.6;
      focus.x = damp(focus.x, cx, pan, dt);
      focus.z = damp(focus.z, cz, pan, dt);
      span = damp(span, width, 2.6, dt);
    }
    // A single near-side boom pans towards each goal so both posts read in profile.
    const ground = reach * Math.cos(pitch);
    const sweep = end ? Math.PI / 2 : clamp((focus.x - 20) * .036, -.56, .56);
    eye.position.set(focus.x - ground * Math.sin(sweep), focus.y + reach * Math.sin(pitch),
      focus.z + ground * Math.cos(sweep));
    eye.lookAt(focus);
    eye.fov = 2 * radToDeg(Math.atan(span / (2 * eye.aspect * reach)));
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    aspect = eye.aspect;
  };
}

exhibition<Bridge, Frame>('handball', ({ scene, eye, low, clean, reduced }, bridge) => {
  const hall = arena(scene, low, reduced);
  const athletes = teams(scene, eye.position, low, clean, reduced);
  const camera = broadcast(eye, reduced);
  return {
    views: ['Sideline', 'End', 'Wide'],
    start: () => readFrame(bridge.StartHandball()),
    step(right, forward, buttons, view) {
      return readFrame(view === 1 ? bridge.HandballTick(forward, right, buttons)
        : bridge.HandballTick(right, -forward, buttons));
    },
    draw(a, b, alpha, view, dt, _seconds, cut) {
      const restart = b.phase === 'live' && a.phase !== 'live';
      const blend = restart || a.phase !== b.phase ? 1 : alpha;
      camera(b, view, dt, cut || restart);
      athletes(a, b, blend);
      hall.update(b);
    },
    react: hall.react,
    hud,
  };
});
