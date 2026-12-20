import { sideline } from '../sideline/presentation';
import { broadcast, type View } from './broadcast';
import { footballControls } from './controls';
import { fieldView } from './field';
import { createMatch, type FootballBridge, type Frame } from './match';
import { createStadium } from './stadium';
import './football.css';

declare global {
  interface Window {
    football?: { snapshot(): Frame & { view: View; eye: number[]; paused: boolean; replaying: boolean } };
  }
}

sideline<FootballBridge>(({ scene, eye, canvas, params, clean, low, reduced }, bridge) => {
  const direct = broadcast(eye, reduced), stadium = createStadium(scene, low);
  const match = createMatch(bridge, params.get('rules') === 'college');
  const athletes = fieldView(scene, bridge, eye, low, clean);
  const controls = footballControls(match, canvas);
  let shown = match.state, view = controls.view, wasReplay = false;
  return {
    get paused() { return controls.paused; },
    prepare(dt, seconds) {
      const { x, z, sprint } = controls.input(dt);
      const { before, after, alpha } = match.advance(dt, x, z, sprint);
      const cut = wasReplay !== match.replaying || shown.homeOffense !== after.homeOffense ||
        Math.abs(shown.lineX - after.lineX) > 15 || after.tick < shown.tick;
      shown = after;
      view = controls.view;
      wasReplay = match.replaying;
      direct(after, view, dt, cut);
      stadium.update(after.college, seconds);
      athletes(before, after, alpha, dt, seconds);
      controls.update(after, eye);
    },
    review() {
      window.football = { snapshot: () => ({
        ...shown, view, eye: eye.position.toArray(), paused: controls.paused, replaying: wasReplay,
      }) };
    },
  };
});
