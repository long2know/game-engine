import { bindPress } from '../../engine/press';
import type { UniformStyle } from '../football/players';
import { byId, sidelineControls, text } from './controls';
import { recordMotion, type Track } from './field';
import { sideline, type Venue } from './presentation';
import { timeline } from './timeline';
import './exhibition.css';

export interface ExhibitionFrame {
  tick: number;
  hz: number;
  phase: string;
  phaseTick: number;
  clock: number;
  homeScore: number;
  awayScore: number;
  controlled: number;
  players: readonly Track[];
}

export interface MatchHud {
  home: boolean;
  rules: string;
  time?: string;
  action: string;
  e?: string;
  q?: string;
  c?: string;
  hint?: string;
  notice?: string;
  moving?: boolean;
  pressure?: number;
  meter?: { label: string; value: number; target: number; width: number };
}

interface Exhibition<F extends ExhibitionFrame> {
  views: readonly string[];
  start(): F;
  step(right: number, forward: number, buttons: number, view: number, current: F): F;
  draw(a: F, b: F, alpha: number, view: number, dt: number, seconds: number, cut: boolean): void;
  hud(frame: F, view: number): MatchHud;
  react?(seconds: number, frame: F, pressure: number): void;
}

const actions = { Space: 1, KeyE: 2, KeyQ: 4, KeyC: 8 };

function timingMeter() {
  const meter = byId('timing'), title = byId('timing-label');
  const target = byId('timing-target'), needle = byId('timing-needle');
  const clamp = (x: number) => Math.max(0, Math.min(x, 1));
  return (timing?: MatchHud['meter']) => {
    meter.hidden = !timing;
    if (!timing) return;
    text(title, timing.label);
    const left = clamp(timing.target - timing.width / 2), right = clamp(timing.target + timing.width / 2);
    target.style.left = `${left * 100}%`;
    target.style.width = `${(right - left) * 100}%`;
    needle.style.left = `${clamp(timing.value) * 100}%`;
    meter.toggleAttribute('data-on-target', timing.value >= left && timing.value <= right);
  };
}

export function exhibition<Bridge, F extends ExhibitionFrame>(id: UniformStyle,
  setup: (venue: Venue, bridge: Bridge) => Exhibition<F>) {
  sideline<Bridge>((venue, bridge) => {
    const game = setup(venue, bridge);
    const time = timeline(game.start(), 10, frame =>
      (frame.phase === 'goal' || frame.phase === 'point') && frame.phaseTick <= frame.hz * .7);
    const hint = byId('hint'), notice = byId('notice'), replay = byId('replay');
    const action = byId('action'), verb = byId('verb'), learn = byId('learn');
    const meter = timingMeter();
    const extras = (['e', 'q', 'c'] as const).map(name => {
      const button = byId(`action-${name}`);
      bindPress(button, () => key(`Key${name.toUpperCase()}`));
      return { name, button, label: button.querySelector('span')! };
    });
    let edges = 0, camera = 0, filmCamera = 0, shown = time.state, wasReplay = false, lastView = -1;
    const angle = () => time.replaying ? filmCamera : camera;
    function clear() {
      edges = 0;
      time.clear();
    }
    function toggleReplay() {
      if (!time.canReplay) return;
      if (!time.replaying) filmCamera = (camera + 1) % game.views.length;
      edges = 0;
      time.toggleReplay();
    }
    function key(code: string) {
      if (code === 'KeyB') {
        const next = (angle() + 1) % game.views.length;
        if (time.replaying) filmCamera = next;
        else camera = next;
      } else if (code === 'KeyR' || (time.replaying && code === 'Space')) toggleReplay();
      else if (!time.replaying && Object.hasOwn(actions, code)) edges |= actions[code as keyof typeof actions];
    }
    const controls = sidelineControls(venue.canvas, { key, clear });
    learn.onclick = () => controls.pause(true);
    bindPress(action, () => key('Space'));
    replay.onclick = toggleReplay;
    byId('new-match').onclick = () => {
      time.reset(game.start());
      controls.pause(false);
      lastView = -1;
    };
    return {
      controls,
      prepare(dt, seconds) {
        const { right, forward, sprint } = controls.input();
        const { before, after, alpha } = time.advance(dt, current => {
          const input = edges | (sprint ? 16 : 0);
          edges = 0;
          if ((current.phase === 'ready' || current.phase === 'final') && !(input & actions.Space)) return current;
          return recordMotion(current, game.step(right, forward, input, camera, current), id);
        });
        const film = time.replaying, view = angle();
        const cut = film !== wasReplay || view !== lastView || after.tick < shown.tick ||
          (after.phase !== shown.phase && (after.phase === 'live' || after.phase === 'ready'));
        const info = game.hud(after, view);
        if (!film) {
          controls.sound.update(after.phase, after.homeScore > shown.homeScore || after.awayScore > shown.awayScore);
        }
        game.react?.(seconds, time.state, film ? 0 : info.pressure ?? 0);
        game.draw(before, after, alpha, view, dt, seconds, cut);
        controls.display(after, info.home, film ? 'Replay' : info.rules, game.views[view],
          !film && (info.moving ?? after.phase === 'live'), false, info.time);
        meter(film ? undefined : info.meter);
        for (const { name, button, label } of extras) {
          button.hidden = film || !info[name];
          if (!button.hidden) text(label, info[name]!);
        }
        action.hidden = !film && !info.action;
        text(verb, film ? 'Exit replay' : info.action);
        learn.hidden = film || after.phase !== 'ready' || !!(info.e || info.q || info.c);
        replay.hidden = film || !time.canReplay;
        notice.hidden = film || !info.notice;
        text(notice, info.notice ?? '');
        hint.hidden = !film && !info.hint;
        text(hint, film ? 'Instant replay / Slow motion' : info.hint ?? '');
        shown = after;
        lastView = view;
        wasReplay = film;
      },
      review() {
        Object.assign(window, { [id]: { snapshot: () => ({
          ...shown, view: game.views[lastView], eye: venue.eye.position.toArray(), paused: controls.paused, replaying: wasReplay,
        }) } });
      },
    };
  });
}
