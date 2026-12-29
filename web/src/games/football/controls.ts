import * as THREE from 'three';
import { pad } from '../../engine/gamepad';
import { bindPress } from '../../engine/press';
import { byId, sidelineControls, text } from '../sideline/controls';
import { angleFor, fieldAxes, type Mode, type View } from './broadcast';
import { kicks, moves, type Frame, type Match } from './match';
import { kickMeter } from './kick-meter';

const offense = [
  ['Cross', 'PASS', 'M5 32V17L31 5m-8-1 8 1-3 7M34 32V22L6 9m1 7L6 9l7-1'],
  ['Verticals', 'PASS', 'M6 32V4l-4 6m4-6 4 6M33 32V4l-4 6m4-6 4 6M17 32V18l4-9m-7 4 7-4 2 7'],
  ['Sweep', 'RUN', 'M7 30Q32 29 32 5m-6 7 6-7 6 7M6 15h6m4 0h6m-16 5h6m4 0h6'],
  ['Dive', 'RUN', 'M20 32V4l-6 7m6-7 6 7M3 15h5m3 0h4m10 0h4m3 0h5M3 20h5m3 0h4m10 0h4m3 0h5'],
  ['Punt', 'KICK', 'M3 31Q14 1 36 11m-4-7 4 7-7 3M2 32h9'],
  ['Field goal', 'KICK', 'M7 4v17h26V4M20 21v12M17 14l6-8m-6 0 6 8'],
];
const defense = [
  ['Match', 'MAN', 'M4 30l8-6m-8 0 8 6M28 30l8-6m-8 0 8 6M8 20V5l-5 5m5-5 5 5M32 20V5l-5 5m5-5 5 5'],
  ['Blitz', 'RUSH', 'M5 5v11L19 30m-9-1 9 1-1-9M15 16h5m3 0h5m3 0h5'],
  ['Deep', 'ZONE', 'M2 10a8 6 0 1 0 16 0a8 6 0 1 0-16 0M22 10a8 6 0 1 0 16 0a8 6 0 1 0-16 0M12 30l8-10 8 10'],
  ['Stack', 'RUN', 'M5 5l11 13m-8-2 8 2 1-8M35 5 24 18m-1-8 1 8 8-2M3 26h6m3 0h6m4 0h6m3 0h6'],
];
const playButtons = ['X', 'Y', 'B', 'RB', 'LB', 'LT'] as const;

function summary(s: Frame) {
  if (s.phase === 'final') {
    if (s.homeScore === s.awayScore) return 'Final / Tie game';
    return `Final / ${s.homeScore > s.awayScore ? 'Harbor' : 'Mesa'} wins`;
  }
  const team = s.homeBall ? 'Harbor' : 'Mesa';
  if (s.result === 'Touchdown') return `Touchdown / ${team} +6`;
  if (s.result === 'Field goal') return `Field goal / ${team} +3`;
  if (s.result === 'Extra point') return `Kick good / ${team} +1`;
  if (s.result === 'Two-point conversion') return `Conversion / ${team} +2`;
  if (s.result === 'Safety') return `Safety / ${s.homeBall ? 'Mesa' : 'Harbor'} +2`;
  if (s.result === 'Interception') return `${team} pick / ${s.gain} yd return`;
  if (!s.gain || s.conversion) return s.result;
  return `${s.result} / ${s.gain > 0 ? '+' : ''}${s.gain} yd`;
}

function tip(s: Frame, touch: boolean, gamepad: boolean, charging: boolean, view: View) {
  const move = gamepad ? 'Left stick move  /  RT sprint' : touch ? 'Drag to run' : 'WASD move  /  Shift sprint';
  if (s.phase === 'ready') {
    if (s.play >= kicks.punt) {
      if (!s.homeOffense) return s.kickDistance ? 'Mesa is kicking for points' : 'Harbor receives  /  Steer the return after the catch';
      if (s.kickDistance > s.kickRange) return `Beyond ${s.kickRange} yd range  /  Punt or run a play instead`;
      if (charging) return 'Press Kick near the top of the power bar';
      if (s.conversion) return 'Kick for one point or choose a play for two';
      if (gamepad) return 'Left stick aim  /  A to start power, again to kick';
      return touch ? 'Drag to aim. Tap Power, then Kick.' : 'A/D aim  /  Space to start power, again to kick';
    }
    if (s.conversion && s.homeOffense) return 'Going for two  /  Choose kick for one point instead';
    if (!s.homeOffense) return 'Harbor defense  /  Pick a coverage, then snap to start';
    if (s.play <= 2) return gamepad ? 'A to snap, then X / Y / B / RB to pass' :
      touch ? 'Harbor offense  /  Snap, then tap a receiver' : 'Harbor offense  /  Snap, then press 1-4 to pass';
    return `Harbor offense  /  Steer the back after the handoff  /  ${move}`;
  }
  if (s.phase !== 'live') return s.phase === 'final' ? 'Start a new game or replay the last snap' : 'Watch the play from another angle or line up again';
  if (s.returning) {
    const what = s.play < kicks.punt ? 'Interception!' : 'Return';
    const direction = view === 'Line' ? 'down' : 'right';
    return `${what}  /  ${s.homeBall ? `Run ${direction}  /  ${move}` : 'Stop the runner'}`;
  }
  if (s.play >= kicks.punt) return s.kickDistance ? 'Kick in flight' : s.homeOffense ? 'Cover the kick' : 'Fielding the kick';
  if (!s.homeOffense) return s.carrier < 0 ? 'Jump or dive to play the pass' : `${move}  /  Close in to tackle`;
  if (s.canThrow) return gamepad ? `X / Y / B / RB pass  /  ${move}` : touch ? 'Tap a receiver to throw' : `1-4 pass  /  ${move}`;
  if (s.carrier < 0) return 'Pass in flight';
  return `${move}  /  Follow the gold ring`;
}

function depthChart(match: Match, menu: HTMLDialogElement) {
  const positions = ['QB', 'RB', 'WR1', 'WR2', 'Slot', 'TE', 'LT', 'LG', 'C', 'RG', 'RT',
    'CB1', 'CB2', 'NB', 'LB1', 'LB2', 'FS', 'SS', 'DE1', 'DT1', 'DT2', 'DE2'];
  const depth = byId('depth'), options = byId('options'), title = byId('pause-title');
  const unit = byId<HTMLSelectElement>('unit'), squad = byId<HTMLTableSectionElement>('squad');
  const info = byId('roster-info'), roster = byId('roster');
  function populate() {
    const home = unit.value.startsWith('home'), attack = unit.value.endsWith('attack');
    const members = match.roster(home), change = home && match.state.phase === 'ready';
    text(info, `${members.length} players. ` + (change ? 'Sub in a reserve for the same position.' :
      home ? 'Change starters before the snap.' : 'Mesa sets its own lineup.'));
    squad.replaceChildren();
    for (const p of members.filter(p => (p.slot < 11) === attack).sort((a, b) => a.slot - b.slot)) {
      const row = squad.insertRow();
      row.insertCell().textContent = positions[p.slot];
      row.insertCell().textContent = `#${p.number} ${p.name}`;
      row.insertCell().textContent = String(p.pace);
      const status = row.insertCell();
      if (p.starter || !change) {
        row.classList.toggle('starter', p.starter);
        status.textContent = p.starter ? 'Starter' : 'Reserve';
      } else {
        const sub = document.createElement('button');
        sub.textContent = 'Sub in';
        sub.setAttribute('aria-label', `Sub in ${positions[p.slot]} ${p.name}`);
        sub.onclick = () => {
          match.substitute(p.slot, p.number);
          populate();
          text(info, `#${p.number} ${p.name} is starting at ${positions[p.slot]}.`);
        };
        status.append(sub);
      }
    }
  }
  function show(open: boolean) {
    depth.hidden = !open;
    options.hidden = open;
    menu.scrollTop = 0;
    text(title, open ? 'Depth chart' : 'Game paused');
    if (open) {
      unit.value = match.state.homeOffense ? 'home-attack' : 'home-defense';
      unit.focus();
      populate();
    } else roster.focus();
  }
  unit.onchange = () => {
    populate();
    depth.querySelector('.scroll')!.scrollTop = 0;
  };
  roster.onclick = () => show(true);
  byId('back').onclick = () => show(false);
  return () => {
    if (depth.hidden) return false;
    show(false);
    return true;
  };
}

export function footballControls(match: Match, canvas: HTMLCanvasElement) {
  const distance = byId('distance'), spot = byId('spot'), hint = byId('hint'), notice = byId('notice');
  const action = byId<HTMLButtonElement>('action'), verb = byId('verb');
  const jump = byId<HTMLButtonElement>('jump'), dive = byId<HTMLButtonElement>('dive');
  const calls = byId('calls'), targets = byId('targets'), replay = byId('replay');
  const meter = kickMeter(match);
  const ui = sidelineControls(canvas, {
    clear: match.clear,
    closePanel: depthChart(match, byId<HTMLDialogElement>('menu')),
    playButtons(pressed) {
      if (!pressed) return;
      if (match.state.phase === 'live' && !match.state.homeBall) {
        if (pressed & pad.x) defend(moves.dive);
        if (pressed & pad.y) defend(moves.jump);
      } else {
        const choice = [pad.x, pad.y, pad.b, pad.rb, pad.lb, pad.lt].findIndex(button => pressed & button);
        if (choice >= 0) select(choice + 1);
      }
    },
    key(code) {
      if (code === 'Space') act();
      if (code === 'KeyB') cycle();
      if (code === 'KeyR') toggleReplay();
      if (code === 'KeyE') defend(moves.dive);
      if (code === 'KeyQ') defend(moves.jump);
      if (/^(Digit|Numpad)[1-6]$/.test(code)) select(Number(code.at(-1)));
    },
  });
  let mode: Mode = 'Auto', replayView: View = 'Line';
  function view() { return match.replaying ? replayView : angleFor(mode, match.state); }
  function cycle() {
    if (match.replaying) replayView = replayView === 'Line' ? 'Sideline' : 'Line';
    else mode = mode === 'Auto' ? 'Line' : mode === 'Line' ? 'Sideline' : 'Auto';
  }
  function toggleReplay() {
    if (!match.replaying) replayView = view() === 'Line' ? 'Sideline' : 'Line';
    match.toggleReplay();
  }
  function act() {
    const s = match.state;
    if (match.replaying) toggleReplay();
    else if (s.phase === 'ready' && s.homeOffense && match.call >= kicks.punt) meter.press();
    else if (s.phase === 'live' && s.carrier === s.controlled) match.move(moves.juke);
    else match.action();
  }
  function defend(move: number) {
    if (match.state.phase === 'live' && !match.replaying && !match.state.homeBall) match.move(move);
  }
  function select(n: number) {
    const s = match.state;
    if (match.replaying || s.play === kicks.kickoff || (s.conversion && n === kicks.punt)) return;
    if (s.phase === 'ready' && (s.homeOffense || n <= 4)) {
      meter.reset();
      match.select(n);
    } else if (s.homeOffense && s.canThrow && n <= 4) match.select(n);
  }
  let playbook: typeof offense | undefined, padBook = false;
  const conversion = offense.map((entry, i) => i === 5 ? ['Extra pt', '1 PT', entry[2]] : [entry[0], '2 PT', entry[2]]);
  const buttons = offense.map((_, i) => {
    const call = document.createElement('button'), target = document.createElement('button');
    if (i >= 4) call.className = 'special';
    target.textContent = `${i + 1}`;
    call.onclick = () => select(i + 1);
    if (i < 4) bindPress(target, () => select(i + 1));
    calls.append(call);
    if (i < 4) targets.append(target);
    return { call, target, x: 0, y: 0 };
  });
  function showCalls(s: Frame) {
    const book = !s.homeOffense ? defense : s.conversion ? conversion : offense;
    calls.classList.toggle('defense', book === defense);
    calls.classList.toggle('try', book === conversion);
    const active = s.play === kicks.extraPoint ? kicks.fieldGoal : s.play;
    buttons.forEach(({ call }, i) => {
      call.hidden = !book[i] || book === conversion && i + 1 === kicks.punt;
      if (call.hidden) return;
      if (book !== playbook || padBook !== ui.gamepad) {
        const [name, category, path] = book[i];
        const key = ui.gamepad ? playButtons[i] : i + 1;
        call.innerHTML = `<svg viewBox="0 0 40 36" aria-hidden="true"><path d="${path}"/></svg>
          <span><small><kbd>${key}</kbd>${category}</small>${name}</span>`;
        call.setAttribute('aria-label', `${key}: ${name}`);
      }
      call.setAttribute('aria-pressed', `${i + 1 === active}`);
    });
    playbook = book;
    padBook = ui.gamepad;
  }
  bindPress(action, act);
  bindPress(dive, () => defend(moves.dive));
  bindPress(jump, () => defend(moves.jump));
  replay.onclick = toggleReplay;
  for (const kind of ['pro', 'college']) byId(kind).onclick = () => {
    meter.reset();
    match.restart(kind === 'college');
    ui.pause(false);
  };
  const point = new THREE.Vector3();
  function labelTargets(s: Frame, eye: THREE.PerspectiveCamera) {
    const width = innerWidth, height = innerHeight;
    const size = ui.touch ? 33 : 29;
    for (const p of s.players) {
      if (!p.target) continue;
      const item = buttons[p.target - 1];
      point.set(p.x, 2.2, p.z).project(eye);
      const x = THREE.MathUtils.clamp((point.x + 1) * width / 2, 21, width - 21);
      let y = THREE.MathUtils.clamp((1 - point.y) * height / 2 - 18, 75, height - 60);
      for (let i = 0; i < p.target - 1; i++) {
        const other = buttons[i];
        if (Math.abs(x - other.x) < size + 2 && Math.abs(y - other.y) < size + 2)
          y = other.y < 110 ? other.y + size + 3 : other.y - size - 3;
      }
      item.x = x;
      item.y = y;
      text(item.target, ui.gamepad ? playButtons[p.target - 1] : `${p.target}`);
      item.target.style.transform = `translate(${Math.round(x - size / 2)}px, ${Math.round(y - size / 2)}px)`;
      item.target.setAttribute('aria-label', `Throw ${p.target} to ${p.role} ${p.number}`);
    }
  }
  return {
    poll: ui.poll,
    get paused() { return ui.paused; },
    get view() { return view(); },
    input(dt: number) {
      const { right, forward, sprint } = ui.input();
      meter.tick(dt, right);
      return { ...fieldAxes(view(), match.state.homeOffense, right, forward), sprint };
    },
    update(s: Frame, eye: THREE.PerspectiveCamera) {
      const film = match.replaying, live = s.phase === 'live' && !film;
      const done = s.phase === 'whistle' || s.phase === 'final';
      const kick = s.play >= kicks.punt;
      const covering = (s.play === kicks.kickoff || s.play === kicks.punt) && !s.returning && s.homeOffense;
      const defending = live && !s.homeBall && (!kick || s.returning);
      const carrying = live && s.controlled === s.carrier && (s.play <= 2 || s.returning || s.carrier !== 0);
      ui.display(s, s.homeBall, film ? 'Replay' : s.college ? 'College' : 'Pro', view(),
        live && (!kick || s.returning || s.homeOffense && !s.kickDistance), !film && mode === 'Auto');
      meter.display(s, film);
      const goal = s.firstDownX === 0 || s.firstDownX === 100;
      const situation = s.returning ? (s.play < kicks.punt ? 'Pick' : 'Return') :
        s.play === kicks.kickoff ? 'Kickoff' : s.play === kicks.punt ? 'Punt' :
        s.conversion ? (kick ? 'PAT' : 'For two') : s.kickDistance ? 'Field goal' : '';
      const down = `${s.down}${['', 'st', 'nd', 'rd', 'th'][s.down]} & ${goal ? 'Goal' : s.toGo}`;
      text(distance, s.phase === 'final' ? 'Final' : situation || down);
      const yard = Math.round(s.lineX);
      const field = yard === 50 ? 'Midfield' : yard < 50 ? `HBR ${yard}` : `MSA ${100 - yard}`;
      text(spot, s.returning ? `${s.gain} yd` : s.kickDistance ? `${Math.ceil(s.kickDistance)} yd` : field);
      calls.hidden = s.phase !== 'ready' || film || s.play === kicks.kickoff || !s.homeOffense && kick;
      if (!calls.hidden) showCalls(s);
      targets.hidden = !s.homeOffense || !s.canThrow || film;
      if (!targets.hidden) labelTargets(s, eye);
      replay.hidden = !done || film;
      notice.hidden = !done || film;
      if (!notice.hidden) text(notice, summary(s));
      jump.hidden = dive.hidden = !defending;
      jump.disabled = dive.disabled = s.cooldown > 0;
      action.hidden = live && !defending && !carrying && !covering;
      action.disabled = carrying && s.cooldown > 0;
      const snap = !kick ? 'Snap' : !s.homeOffense ? (s.kickDistance ? 'Start' : 'Receive') : meter.charging ? 'Kick' : 'Power';
      const next = s.result === 'Touchdown' ? 'Try' : s.conversion || s.result === 'Field goal' ? 'Kickoff' : 'Next play';
      text(verb, film ? 'Exit replay' : live ? carrying ? 'Juke' : 'Switch' :
        s.phase === 'final' ? 'Rematch' : done ? next : snap);
      text(hint, film ? 'Instant replay / Slow motion' : tip(s, ui.touch, ui.gamepad, meter.charging, view()));
      if (!film) ui.sound.update(s.phase, s.result === 'Touchdown' || s.result === 'Field goal',
        done && s.players.some(p => p.pose === 'down'));
    },
  };
}
