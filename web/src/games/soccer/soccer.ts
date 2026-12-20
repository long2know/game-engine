import { sideline } from '../sideline/presentation';
import { followPlay, type CameraMode } from './camera';
import { soccerControls } from './controls';
import { soccerField } from './field';
import { soccerMatch, type Frame, type SoccerBridge } from './match';
import { createSoccerStadium } from './stadium';
import './soccer.css';

declare global {
  interface Window {
    soccer?: { snapshot(): Frame & { view: CameraMode; eye: number[]; paused: boolean; replaying: boolean } };
  }
}

sideline<SoccerBridge>(({ scene, eye, canvas, low, clean }, bridge) => {
  const stadium = createSoccerStadium(scene, low), direct = followPlay(eye);
  const match = soccerMatch(bridge), controls = soccerControls(match, canvas);
  const pitch = soccerField(scene, stadium.ball, low, clean);
  let shown = match.state, view = controls.view, wasReplay = false;
  return {
    get paused() { return controls.paused; },
    prepare(dt, seconds) {
      const { x, z, sprint } = controls.input();
      const { before, after, alpha } = match.advance(dt, x, z, sprint);
      const cut = wasReplay !== match.replaying || after.tick < shown.tick ||
        (after.phase === 'ready' && shown.phase !== after.phase);
      shown = after;
      view = controls.view;
      wasReplay = match.replaying;
      direct(after, view, dt, cut);
      stadium.update(seconds);
      pitch(before, after, alpha, seconds);
      controls.update(after);
    },
    review() {
      window.soccer = { snapshot: () => ({
        ...shown, view, eye: eye.position.toArray(), paused: controls.paused, replaying: wasReplay,
      }) };
    },
  };
});
