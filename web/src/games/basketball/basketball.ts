import { sideline } from '../sideline/presentation';
import { createArena } from './arena';
import { courtside, type CameraMode } from './camera';
import { basketballControls } from './controls';
import { courtView } from './field';
import { basketballMatch, type BasketballBridge, type Frame } from './match';
import './basketball.css';

declare global {
  interface Window {
    basketball?: { snapshot(): Frame & { view: CameraMode; eye: number[]; paused: boolean; replaying: boolean } };
  }
}

sideline<BasketballBridge>(({ scene, eye, canvas, low, clean, reduced }, bridge) => {
  const arena = createArena(scene, low, reduced), direct = courtside(eye, reduced);
  const match = basketballMatch(bridge), controls = basketballControls(match, canvas);
  const court = courtView(scene, low, arena.ball, clean, eye.position, reduced);
  let shown = match.state, view = controls.view, wasReplay = false;
  return {
    controls,
    prepare(dt, seconds) {
      const { x, z, sprint } = controls.input();
      const { before, after, alpha } = match.advance(dt, x, z, sprint);
      const cut = wasReplay !== match.replaying || after.tick < shown.tick ||
        (shown.phase !== 'live' && after.phase === 'live');
      shown = after;
      wasReplay = match.replaying;
      view = controls.view;
      direct(after, view, dt, cut, wasReplay);
      const live = match.state;
      const threat = live.phase === 'live' && (live.ball === 'shot' || live.finish !== 'none');
      arena.react(seconds, live, threat ? (live.homePossession ? .44 : -.44) : 0);
      court(before, after, alpha);
      arena.update(before, after, alpha);
      controls.update(after, eye);
    },
    review() {
      window.basketball = { snapshot: () => ({
        ...shown, view, eye: eye.position.toArray(), paused: controls.paused, replaying: wasReplay,
      }) };
    },
  };
});
