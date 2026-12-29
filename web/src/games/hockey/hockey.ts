import * as THREE from 'three';
import { exhibition } from '../sideline/exhibition';
import { arena } from './arena';
import { broadcast } from './camera';
import { hud, readFrame, type Frame, type HockeyBridge } from './match';
import { skaters } from './skaters';

exhibition<HockeyBridge, Frame>('hockey', ({ scene, eye, low, clean, reduced }, bridge) => {
  const rink = arena(scene, low, reduced);
  const direct = broadcast(eye, reduced), team = skaters(scene, eye, low, clean, reduced);
  const puck = new THREE.Vector3();
  return {
    views: ['Sideline', 'End', 'Wide'],
    start: () => readFrame(bridge.StartHockey()),
    step(right, forward, buttons, view) {
      return readFrame(view === 1 ? bridge.HockeyTick(forward, right, buttons)
        : bridge.HockeyTick(right, -forward, buttons));
    },
    draw(a, b, alpha, view, dt, seconds, cut) {
      const blend = a.phase === b.phase ? alpha : 1;
      const { lerp } = THREE.MathUtils;
      puck.set(lerp(a.puckX, b.puckX, blend), lerp(a.puckY, b.puckY, blend), lerp(a.puckZ, b.puckZ, blend));
      direct(b, puck, view, dt, cut || (a.phase !== 'live' && b.phase === 'live'));
      team(a, b, blend, seconds, puck);
      rink.update(b);
    },
    hud, react: rink.react,
  };
});
