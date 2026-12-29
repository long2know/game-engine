import * as THREE from 'three';
import { bindPress } from '../../engine/press';
import { fieldAxes } from '../football/broadcast';
import { byId, sidelineControls, text } from '../sideline/controls';
import type { CameraMode } from './camera';
import { buttons, type Frame, type Match } from './match';

function announcement(s: Frame) {
  if (s.phase === 'ready') return 'Harbor Breakers vs Mesa Meteors';
  if (s.phase === 'whistle') return `${s.event} / ${s.homePossession ? 'Mesa' : 'Harbor'} ball`;
  if (s.phase === 'basket') return `${s.homePossession ? 'Harbor' : 'Mesa'} +${s.points} / ${s.event}`;
  if (s.phase === 'final') return s.homeScore === s.awayScore ? 'Final / Tie game' :
    `Final / ${s.homeScore > s.awayScore ? 'Harbor' : 'Mesa'} wins`;
  return '';
}

export function basketballControls(match: Match, canvas: HTMLCanvasElement) {
  const action = byId('action'), verb = byId('verb'), replay = byId('replay');
  const shoot = byId('shoot'), cross = byId('cross'), screen = byId<HTMLButtonElement>('screen');
  const move = byId('move'), shot = byId('shot'), notice = byId('notice'), hint = byId('hint');
  const clock = byId('shot-clock'), feedback = byId('feedback');
  const meter = byId('meter'), zone = byId('window'), needle = byId('needle');
  const point = new THREE.Vector3();
  let descending = false, lastY = 0;
  let liveView: CameraMode = 'Sideline', replayView: CameraMode = 'Baseline';
  const view = () => match.replaying ? replayView : liveView;
  function cycle() {
    const next = view() === 'Sideline' ? 'Baseline' : view() === 'Baseline' ? 'Wide' : 'Sideline';
    if (match.replaying) replayView = next;
    else liveView = next;
  }
  function toggleReplay() {
    if (!match.replaying) replayView = liveView === 'Baseline' ? 'Sideline' : 'Baseline';
    match.replay();
  }
  let pointer: number | undefined;
  const ui = sidelineControls(canvas, {
    clear() { pointer = undefined; match.clear(); },
    key(code) {
      if (code === 'KeyB') cycle();
      if (code === 'KeyR') toggleReplay();
      if (code === 'Space') match.press(buttons.pass);
      if (code === 'KeyE') match.press(buttons.shoot);
      if (code === 'KeyQ') match.press(buttons.cross);
      if (code === 'KeyC') match.press(buttons.screen);
    },
  });
  bindPress(action, () => match.press(buttons.pass));
  bindPress(cross, () => match.press(buttons.cross));
  bindPress(screen, () => match.press(buttons.screen));
  shoot.onpointerdown = event => {
    if (pointer !== undefined || event.button !== 0) return;
    pointer = event.pointerId;
    shoot.setPointerCapture(pointer);
    match.press(buttons.shoot);
  };
  shoot.onpointerup = event => {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
  };
  shoot.onlostpointercapture = event => {
    if (pointer !== event.pointerId) return;
    pointer = undefined;
    match.clear();
  };
  shoot.onclick = event => {
    if (event.detail !== 0) return;
    match.press(buttons.shoot);
    match.release();
  };
  replay.onclick = toggleReplay;
  byId('new-match').onclick = () => { match.restart(); ui.pause(false); };
  function showMeter(s: Frame, eye: THREE.PerspectiveCamera) {
    const player = s.players[s.controlled];
    point.set(player.x, 2.65, player.z).project(eye);
    const x = THREE.MathUtils.clamp((point.x + 1) * innerWidth / 2, 68, innerWidth - 68);
    const y = THREE.MathUtils.clamp((1 - point.y) * innerHeight / 2, 84, innerHeight - 112);
    meter.style.transform = `translate(${Math.round(x - 60)}px, ${Math.round(y)}px)`;
    zone.style.left = `${100 * (s.release - 5) / s.hz}%`;
    zone.style.width = `${100 * 10 / s.hz}%`;
    needle.style.left = `${100 * s.charge / s.hz}%`;
  }
  return {
    poll: ui.poll,
    get paused() { return ui.paused; },
    get view() { return view(); },
    input() {
      const { right, forward, sprint, shooting } = ui.input();
      if (pointer === undefined && !shooting) match.release();
      return { ...fieldAxes(view() === 'Baseline' ? 'Line' : 'Sideline', true, right, forward), sprint };
    },
    update(s: Frame, eye: THREE.PerspectiveCamera) {
      const film = match.replaying, live = !film && s.phase === 'live', attack = s.owner === s.controlled;
      const loose = s.ball === 'loose' || s.ball === 'shot';
      const defend = !s.homePossession || loose;
      ui.display(s, s.homePossession, film ? 'Replay' : s.phase === 'final' ? 'Final' : 'Game', view(), live);
      if (!film) {
        ui.sound.update(s.phase, s.ball === 'net');
        if (live && descending && lastY < .7 && s.ballY > lastY) ui.sound.bounce();
        if (lastY !== s.ballY) descending = s.ballY < lastY;
        lastY = s.ballY;
      }
      text(clock, `${Math.ceil(s.shotClock / s.hz)}`);
      clock.classList.toggle('urgent', s.shotClock <= 5 * s.hz);
      meter.hidden = !live || !attack || !s.charge;
      if (!meter.hidden) showMeter(s, eye);
      const call = announcement(s);
      notice.hidden = !call || film;
      text(notice, call);
      feedback.hidden = !live || !s.eventTicks;
      text(feedback, s.event);
      replay.hidden = film || !match.canReplay;
      screen.hidden = !live || !attack;
      screen.disabled = s.screen > 0;
      cross.hidden = !live || loose || (!attack && !defend);
      shoot.hidden = !live || (!attack && !defend);
      action.hidden = live && !attack && !defend;
      text(move, attack ? 'Cross' : 'Steal');
      text(shot, attack ? s.charge ? 'Release' : 'Shoot' :
        s.ball === 'loose' || loose && s.homePossession ? 'Rebound' : 'Block');
      text(verb, film ? 'Exit replay' : s.phase === 'ready' ? 'Start' : s.phase === 'final' ? 'Rematch' :
        live ? attack ? 'Pass' : 'Switch' : 'Inbound');
      const direction = view() === 'Baseline' ? 'up' : 'right';
      let help = s.phase === 'ready' ? `You're Harbor in teal  /  Attack ${direction}` : '';
      if (film) help = 'Instant replay / Slow motion';
      else if (live && attack) help = s.screen > 0 ? s.screen > 72 ? 'Screen coming' : 'The screener is cutting to the basket' :
        ui.gamepad ? 'Left stick move  /  RT sprint  /  Hold X, release on green' :
        ui.touch ? 'Hold Shoot, release on green' : 'WASD move  /  Shift sprint  /  Hold E, release on green';
      else if (live && defend && ui.gamepad) help = 'Left stick move  /  RT sprint  /  R3 camera';
      else if (live && defend && !ui.touch) help = 'WASD move  /  Shift sprint  /  B camera';
      text(hint, help);
      hint.hidden = !help;
    },
  };
}
