import { byId, type sidelineControls, text } from '../sideline/controls';
import { bell, gloveSounds } from './audio';
import type { View } from './camera';
import { buttons, type Frame, type Match } from './match';

type Controls = ReturnType<typeof sidelineControls>;
const names = ['Brooks', 'Reyes'];
const finishes = { none: '', ko: 'KO', tko: 'TKO', decision: 'Decision', draw: 'Draw' };

function showCard(s: Frame, match: Match) {
  const label = s.phase === 'break' ? `End of round ${s.round}` :
    s.winner < 0 ? 'Draw' : `${names[s.winner]} wins by ${finishes[s.result]}`;
  text(byId('result'), label);
  const board = byId('rounds');
  board.replaceChildren();
  for (const [i, score] of match.rounds.entries()) {
    const row = document.createElement('tr');
    for (const [tag, value] of [['td', `${score.home}`], ['th', `Round ${i + 1}`], ['td', `${score.away}`]]) {
      const cell = document.createElement(tag);
      cell.textContent = value;
      row.append(cell);
    }
    board.append(row);
  }
  byId('points').hidden = !match.rounds.length;
  for (const [i, club] of ['blue', 'red'].entries()) {
    const p = s.players[i];
    text(byId(`${club}-hits`), `${p.landed} / ${p.thrown}`);
    text(byId(`${club}-drops`), `${s.players[1 - i].knockdowns}`);
  }
}

function feedback(s: Frame, held: number) {
  const [you, other] = s.players;
  if (s.impactTick >= 0 && s.tick - s.impactTick < .52 * s.hz) {
    const yours = s.attacker === 0;
    if (s.impact === 'miss') return yours ? 'Miss' : '';
    if (s.impact === 'slip') return yours ? 'Slipped' : 'Slip / Counter now';
    if (s.impact === 'block') return yours ? 'Blocked' : 'Guarded';
    const counter = s.impact === 'counter' ? 'Counter ' : '';
    return `${names[s.attacker]} / ${counter}${s.body ? 'body ' : ''}${s.punch}`;
  }
  if (you.stun > 0) return 'Stunned';
  if (other.stun > 0) return 'Reyes stunned';
  if (you.stamina < 18) return 'Low stamina';
  if (held & buttons.guard) return held & buttons.body ? 'Low guard' : 'High guard';
  return '';
}

export function fightDisplay(ui: Controls, match: Match, reduced: boolean) {
  const hud = byId('hud'), bill = byId('bill'), card = byId('card'), clock = byId('countdown');
  const hint = byId('hint'), action = byId('action'), verb = byId('verb'), readout = byId('feedback');
  const learn = byId('learn'), replay = byId('replay'), count = byId('count'), call = byId('call');
  const recovery = byId<HTMLMeterElement>('recovery');
  const bars = ['blue', 'red'].map(id => ({
    health: byId<HTMLMeterElement>(`${id}-health`), stamina: byId<HTMLMeterElement>(`${id}-stamina`),
  }));
  const contact = gloveSounds();
  let lastImpact = -1;
  return (s: Frame, view: View, held: number) => {
    const film = match.replaying, live = !film && s.phase === 'live', counting = s.phase === 'count';
    const fallen = s.players[s.down], gettingUp = fallen?.pose === 'rise';
    const playerDown = counting && s.down === 0 && !gettingUp && s.recovery < 1;
    const ready = s.phase === 'ready', final = s.phase === 'final';
    const rules = film ? 'Replay' : final ? 'Final' : `RD ${s.round}/${s.rounds}`;
    ui.display(s, true, rules, view, live);
    hud.dataset.phase = film ? 'replay' : s.phase;
    for (const [i, p] of s.players.entries()) {
      bars[i].health.value = p.health;
      bars[i].stamina.value = p.stamina;
    }
    const danger = Math.max(0, 1 - s.players[0].health / 35);
    hud.style.setProperty('--danger', String(live && !reduced ? danger * .49 : 0));
    if (!film) {
      ui.sound.update(s.phase, counting || final, false, bell);
      const ctx = ui.sound.context;
      if (ctx && s.impactTick >= 0 && s.impactTick !== lastImpact && s.tick - s.impactTick < 15) contact(ctx, s);
      lastImpact = s.impactTick;
    }

    bill.hidden = !ready;
    if (card.hidden && !film && (final || s.phase === 'break')) showCard(s, match);
    card.hidden = film || (!final && s.phase !== 'break');
    clock.hidden = film || !counting;
    if (!clock.hidden) {
      text(count, s.count ? `${s.count}` : '');
      text(call, gettingUp ? `${names[s.down]} rising` : `${names[s.down]} down`);
      recovery.hidden = gettingUp;
      recovery.value = s.recovery;
    }
    const note = live ? feedback(s, held) : '';
    readout.hidden = !note;
    if (note) {
      text(readout, note);
      readout.style.color = note.startsWith('Reyes /') ? '#ff9689' : note.startsWith('Brooks /') ? '#84f1e4' : '#ffe1a1';
    }
    replay.hidden = film || !match.canReplay || (counting && s.phaseTick < s.hz);
    learn.hidden = !ready;
    action.hidden = !film && counting && !playerDown;
    text(verb, film ? 'Exit replay' : ready ? 'Fight' : final ? 'Rematch' : counting ? 'Get up' :
      live ? 'Jab' : `Round ${s.round + 1}`);
    let tip = '';
    if (film) tip = 'Slow motion / Replay';
    else if (ready) tip = 'You are Brooks in teal. Win by knockout or on points.';
    else if (playerDown) tip = 'Tap Get up repeatedly before the count of ten';
    else if (counting && !gettingUp && s.down === 0) tip = 'Recovered / Wait for the count';
    else if (live && !ui.touch && !ui.gamepad && s.phaseTick < 6 * s.hz) tip = 'WASD move  /  Hold Guard, Body or Power  /  B camera';
    else if (live && ui.gamepad && s.phaseTick < 6 * s.hz) tip = 'Left stick move  /  Right stick punch  /  R3 camera';
    else if (live && s.phaseTick < 4 * s.hz) tip = 'Hold Guard. Tap Body or Power to toggle.';
    hint.hidden = !tip;
    text(hint, tip);
  };
}
