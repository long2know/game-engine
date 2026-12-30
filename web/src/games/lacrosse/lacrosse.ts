import { fieldAxes } from '../football/broadcast';
import { exhibition } from '../sideline/exhibition';
import { camera } from './camera';
import { field } from './field';
import { covePark } from './ground';
import { hud, read, type Bridge, type Frame } from './match';

exhibition<Bridge, Frame>('lacrosse', ({ scene, eye, low, clean, reduced }, bridge) => {
  const ground = covePark(scene, low);
  const follow = camera(eye, reduced);
  const players = field(scene, eye, low, clean, reduced);
  return {
    views: ['Sideline', 'End', 'Wide'],
    start: () => read(bridge.StartLacrosse()),
    step(right, forward, buttons, view) {
      const { x, z } = fieldAxes(view === 1 ? 'Line' : 'Sideline', true, right, forward);
      return read(bridge.LacrosseTick(x, z, buttons));
    },
    draw(a, b, alpha, view, dt, seconds, cut) {
      ground.update(b, seconds);
      follow(b, view, dt, cut);
      players(a, b, alpha, seconds);
    },
    hud, react: ground.react,
  };
});
