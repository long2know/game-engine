import { bindPress } from '../../engine/press';
import { fieldAxes } from '../football/broadcast';
import { byId, sidelineControls, text } from '../sideline/controls';
import type { CameraMode } from './camera';
import { buttons, type Frame, type Match } from './match';

const positions = { GK: 'Keeper', CB: 'Center back', FB: 'Fullback', DM: 'Holding mid',
  CM: 'Midfielder', AM: 'Attacking mid', WG: 'Winger', ST: 'Striker' };

function radar() {
  const ctx = byId<HTMLCanvasElement>('radar').getContext('2d')!;
  const label = byId('player');
  function dot(x: number, z: number, radius: number, color: string) {
    ctx.beginPath();
    ctx.arc(x * 3 + 4.5, z * 3 + 106, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0c2131';
    ctx.fill();
    ctx.stroke();
  }
  return (s: Frame) => {
    ctx.clearRect(0, 0, 324, 212);
    ctx.strokeStyle = '#ffffff70';
    ctx.lineWidth = 2;
    ctx.strokeRect(4.5, 4, 315, 204);
    ctx.strokeRect(4.5, 46, 49.5, 120);
    ctx.strokeRect(270, 46, 49.5, 120);
    ctx.beginPath();
    ctx.moveTo(162, 4);
    ctx.lineTo(162, 208);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(162, 106, 27.45, 0, Math.PI * 2);
    ctx.stroke();
    for (const [i, p] of s.players.entries()) {
      if (s.controlled === i) dot(p.x, p.z, 10, '#e3ff70');
      dot(p.x, p.z, 6, p.home ? '#4be6cc' : '#ff6348');
    }
    dot(s.ballX, s.ballZ, 4.5, 'white');
    const p = s.players[s.controlled];
    text(label, `#${p.number}  /  ${positions[p.role]}`);
  };
}

function announcement(s: Frame) {
  if (s.phase === 'final') {
    if (s.awayScore === s.homeScore) return 'Full time / Draw';
    return `Full time / ${s.homeScore > s.awayScore ? 'Harbor' : 'Mesa'} wins`;
  }
  if (s.phase === 'goal') return `Goal / ${s.homePossession ? 'Harbor Athletic' : 'Mesa United'}`;
  if (s.phase === 'ready') return `${s.restart} / ${s.restartHome ? 'Harbor Athletic' : 'Mesa United'}`;
  return '';
}

export function soccerControls(match: Match, canvas: HTMLCanvasElement) {
  const action = byId('action'), verb = byId('verb'), replay = byId('replay');
  const shoot = byId('shoot'), through = byId('through'), cross = byId('cross');
  const lead = byId('lead'), strike = byId('strike'), notice = byId('notice'), hint = byId('hint');
  const updateRadar = radar();
  let liveView: CameraMode = 'Sideline', replayView: CameraMode = 'End';
  const view = () => match.replaying ? replayView : liveView;
  function replayPlay() {
    if (!match.replaying) replayView = liveView === 'End' ? 'Sideline' : 'End';
    match.replay();
  }
  const ui = sidelineControls(canvas, {
    clear: match.clear,
    key(code) {
      if (code === 'KeyB') {
        const next = view() === 'Sideline' ? 'End' : view() === 'End' ? 'Wide' : 'Sideline';
        if (match.replaying) replayView = next;
        else liveView = next;
      }
      if (code === 'KeyR') replayPlay();
      if (code === 'Space') match.press(buttons.pass);
      if (code === 'KeyE') match.press(buttons.shoot);
      if (code === 'KeyQ') match.press(buttons.through);
      if (code === 'KeyC') match.press(buttons.cross);
    },
  });
  bindPress(action, () => match.press(buttons.pass));
  bindPress(shoot, () => match.press(buttons.shoot));
  bindPress(through, () => match.press(buttons.through));
  bindPress(cross, () => match.press(buttons.cross));
  replay.onclick = replayPlay;
  byId('new-match').onclick = () => { match.restart(); ui.pause(false); };
  return {
    poll: ui.poll,
    get paused() { return ui.paused; },
    get view() { return view(); },
    input() {
      const { right, forward, sprint } = ui.input();
      return { ...fieldAxes(view() === 'End' ? 'Line' : 'Sideline', true, right, forward), sprint };
    },
    update(s: Frame) {
      const film = match.replaying, ready = s.phase === 'ready', live = s.phase === 'live';
      const attack = s.homePossession && (s.owner >= 0 || s.target >= 0);
      const setPiece = ready && s.restartHome && s.restart !== 'Kickoff' && s.restart !== 'Penalty';
      const showActions = !film && (live || setPiece);
      const active = !film && (live || (ready && s.restartHome));
      ui.display(s, s.homePossession, film ? 'Replay' : s.phase === 'final' ? 'FT' : 'Match', view(), active);
      updateRadar(s);
      if (!film) ui.sound.update(s.phase, s.phase === 'goal');
      const message = announcement(s);
      notice.hidden = !message || film;
      text(notice, message);
      through.hidden = !showActions;
      cross.hidden = !showActions || !attack;
      shoot.hidden = !showActions || (ready && s.restart !== 'Free kick');
      replay.hidden = film || !match.canReplay;
      text(lead, attack ? 'Through' : 'Slide');
      text(strike, attack ? 'Shoot' : 'Tackle');
      const restart = !s.restartHome ? 'Play' : s.restart === 'Kickoff' ? 'Kick off' :
        s.restart === 'Penalty' ? 'Shoot' : s.restart === 'Throw-in' ? 'Throw' : 'Pass';
      text(verb, film ? 'Exit replay' : ready ? restart : live ? attack ? 'Pass' : 'Switch' :
        s.phase === 'final' ? 'Rematch' : s.clock ? 'Continue' : 'Full time');
      const move = ui.gamepad ? 'Left stick move and aim  /  RT sprint' : ui.touch ? 'Drag to aim' : 'WASD move and aim  /  Shift sprint';
      let help = live && (ui.gamepad || !ui.touch) ? `${move}  /  ${ui.gamepad ? 'R3' : 'B'} camera` : '';
      if (film) help = 'Instant replay / Slow motion';
      else if (ready && !s.restartHome) help = 'Play to restart for Mesa';
      else if (ready && s.restart === 'Kickoff') help = `Harbor attacks ${view() === 'End' ? 'up' : 'right'}  /  ${move}`;
      else if (ready) help = `${move}  /  Aim before taking the restart`;
      text(hint, help);
      hint.hidden = !hint.textContent;
    },
  };
}
