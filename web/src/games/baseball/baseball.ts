import { exhibition } from '../sideline/exhibition';
import { broadcast } from './camera';
import { onField } from './field';
import { type Bridge, type Frame, hud, readFrame } from './match';
import { beaconPark } from './park';

exhibition<Bridge, Frame>('baseball', ({ scene, eye, low, clean, reduced }, bridge) => {
  const react = beaconPark(scene, low), direct = broadcast(eye, reduced);
  const draw = onField(scene, eye, low, clean, reduced);
  return {
    views: ['Broadcast', 'Plate'],
    start: () => readFrame(bridge.StartBaseball()),
    step(right, forward, buttons, view, current) {
      if (current.phase !== 'live' && !(buttons & 15) && (current.batting || (!right && !forward))) return current;
      return readFrame(bridge.BaseballTick(view ? right : -right, forward, buttons));
    },
    draw(a, b, alpha, view, dt, seconds, cut) {
      direct(b, view, dt, cut);
      draw(a, b, alpha, seconds, cut);
    },
    hud,
    react,
  };
});
