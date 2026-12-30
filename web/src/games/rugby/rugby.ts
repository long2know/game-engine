import { exhibition } from '../sideline/exhibition';
import { broadcast } from './camera';
import { rugbyField } from './field';
import { rugbyGround } from './ground';
import { hud, readFrame, type Frame, type RugbyBridge } from './match';

exhibition<RugbyBridge, Frame>('rugby', ({ scene, eye, low, clean, reduced }, bridge) => {
  const ground = rugbyGround(scene, low), follow = broadcast(eye, reduced);
  const field = rugbyField(scene, eye, low, clean, reduced);
  return {
    views: ['Sideline', 'End', 'Wide'],
    start: () => readFrame(bridge.StartRugby()),
    step(right, forward, buttons, view, current) {
      if (current.phase === 'touch' && !(buttons & 1)) return current;
      const [x, z] = view === 1 ? [forward, right] : [right, -forward];
      return readFrame(bridge.RugbyTick(x, z, buttons));
    },
    draw(a, b, alpha, view, dt, seconds, cut) {
      follow(b, view, dt, cut);
      ground.clock.value = seconds;
      ground.score(b);
      field(a, b, alpha, seconds);
    },
    react: ground.react,
    hud,
  };
});
