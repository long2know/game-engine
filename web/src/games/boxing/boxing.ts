import { sideline } from '../sideline/presentation';
import { arena } from './arena';
import { ringside } from './camera';
import { spray } from './contact';
import { boxingControls } from './controls';
import { fighters } from './fighters';
import { boxingMatch, type Bridge } from './match';
import './boxing.css';

sideline<Bridge>(({ scene, eye, canvas, low, reduced }, bridge) => {
  const venue = arena(scene, eye, low, reduced), camera = ringside(eye, reduced);
  const boxers = fighters(scene, low, reduced), mist = spray(scene, low, reduced);
  const match = boxingMatch(bridge), controls = boxingControls(match, canvas, reduced);
  let shown = match.state, view = controls.view, replaying = false;
  return {
    controls,
    prepare(dt, seconds) {
      const { right, forward, held } = controls.input();
      const { x, z } = camera.axes(right, forward);
      const { before, after, alpha } = match.advance(dt, x, z, held);
      const cut = replaying !== match.replaying || view !== controls.view || after.tick < shown.tick ||
        (shown.phase !== 'live' && after.phase === 'live');
      shown = after;
      view = controls.view;
      replaying = match.replaying;
      camera.frame(before, shown, alpha, view, dt, seconds, cut);
      venue(seconds, shown);
      boxers(before, shown, alpha, seconds, cut);
      mist(shown, boxers.heads);
      controls.update(shown);
    },
    review() {
      Object.assign(window, { boxing: { snapshot: () => ({
        ...shown, view, eye: eye.position.toArray(), paused: controls.paused, replaying, roundsScored: match.rounds,
      }) } });
    },
  };
});
