import { exhibition } from '../sideline/exhibition';
import { bearing, broadcast } from './camera';
import { coast } from './coast';
import { court } from './court';
import { hud, readFrame, type Bridge, type Frame } from './match';
import { rally } from './rally';
import { beach } from './sand';

exhibition<Bridge, Frame>('volleyball', ({ scene, eye, low, clean, reduced }, bridge) => {
  const water = coast(scene, low);
  beach(scene, low);
  court(scene, low);
  const camera = broadcast(eye, reduced), players = rally(scene, eye, low, clean, reduced);
  return {
    views: ['Sideline', 'Endline', 'Wide'],
    start: () => readFrame(bridge.StartVolleyball()),
    step(right, forward, buttons, view) {
      const angle = bearing(view, eye.aspect), x = Math.cos(angle), z = Math.sin(angle);
      return readFrame(bridge.VolleyballTick(right * x + forward * z, right * z - forward * x, buttons));
    },
    draw(a, b, alpha, view, dt, seconds, cut) {
      water(seconds);
      camera(b, view, dt, cut || a.phase === 'point' && b.phase === 'live');
      players(a, b, alpha, dt, seconds);
    },
    hud,
  };
});
