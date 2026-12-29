import { pad } from '../../engine/gamepad';
import { bindPress } from '../../engine/press';
import { byId, sidelineControls } from '../sideline/controls';
import { views, type View } from './camera';
import { buttons, punchStick, type Match } from './match';
import { fightDisplay } from './display';

const strikes: Record<string, number> = {
  Space: buttons.jab, KeyE: buttons.cross, KeyQ: buttons.hook, KeyC: buttons.uppercut, KeyF: buttons.slip,
};

export function boxingControls(match: Match, canvas: HTMLCanvasElement, reduced: boolean) {
  let liveView = 0, filmView = 1;
  const view = (): View => views[match.replaying ? filmView : liveView];
  const flick = punchStick();
  const guard = byId('guard'), body = byId('body'), power = byId('power');
  let pointer: number | undefined, low = false, heavy = false, latch = false;
  function release() {
    low = heavy = latch = false;
    pointer = undefined;
  }
  function modifiers() {
    const held = ui.pad.held;
    const shield = pointer !== undefined || latch || ui.held('ShiftLeft') || ui.held('ShiftRight') || (held & pad.rt);
    return (shield ? buttons.guard : 0) | (low || ui.held('KeyZ') || (held & pad.lt) ? buttons.body : 0) |
      (heavy || ui.held('KeyX') || (held & pad.rb) ? buttons.power : 0);
  }
  function replay() {
    if (!match.replaying) filmView = liveView === 1 ? 0 : 1;
    match.replay();
  }
  function strike(action: number) {
    // Latch modifiers with the press even if the keys come up before the next tick.
    match.press(action | modifiers());
  }
  const ui = sidelineControls(canvas, {
    clear() { release(); match.clear(); },
    key(code) {
      if (code === 'KeyB') {
        if (match.replaying) filmView = (filmView + 1) % views.length;
        else liveView = (liveView + 1) % views.length;
      } else if (code === 'KeyR') replay();
      else if (Object.hasOwn(strikes, code)) strike(strikes[code]);
    },
  });
  const display = fightDisplay(ui, match, reduced);
  byId('learn').onclick = () => ui.pause(true);
  byId('new-match').onclick = () => { match.restart(); ui.pause(false); };
  byId('replay').onclick = replay;
  for (const [id, action] of Object.entries({
    action: buttons.jab, cross: buttons.cross, hook: buttons.hook, uppercut: buttons.uppercut, slip: buttons.slip,
  })) bindPress(byId(id), () => strike(action));
  bindPress(body, () => { low = !low; });
  bindPress(power, () => { heavy = !heavy; });
  guard.onpointerdown = event => {
    if (event.button !== 0 || pointer !== undefined) return;
    event.preventDefault();
    guard.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
  };
  guard.onpointerup = guard.onlostpointercapture = guard.onpointercancel = event => {
    if (pointer === event.pointerId) pointer = undefined;
  };
  guard.onclick = event => { if (event.detail === 0) latch = !latch; };

  return {
    get paused() { return ui.paused; },
    get view() { return view(); },
    poll() {
      ui.poll();
      if (ui.paused) return;
      const action = flick(ui.pad.yaw, ui.pad.pitch);
      if (match.state.phase !== 'live' || match.replaying) return;
      if (ui.pad.pressed & pad.lb) strike(buttons.slip);
      else if (action) strike(action);
    },
    input() {
      const { right, forward } = ui.input();
      return { right, forward, held: modifiers() };
    },
    update(frame: Match['state']) {
      if (frame.phase !== 'live' || match.replaying) release();
      const held = modifiers();
      guard.setAttribute('aria-pressed', String(!!(held & buttons.guard)));
      power.setAttribute('aria-pressed', String(!!(held & buttons.power)));
      body.setAttribute('aria-pressed', String(!!(held & buttons.body)));
      display(frame, view(), held);
    },
  };
}
