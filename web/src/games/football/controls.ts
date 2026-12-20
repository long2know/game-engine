import * as THREE from 'three';
import { angleFor, fieldAxes, type Mode, type View } from './broadcast';
import type { Frame, Match } from './match';
import { stadiumSound } from './sound';
import { breaker } from './stadium-art';

export function byId<T extends HTMLElement = HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing football control: ${id}.`);
  return el as T;
}

const offense = [
  ['Cross', 'PASS', 'M5 32V17L31 5m-8-1 8 1-3 7M34 32V22L6 9m1 7L6 9l7-1'],
  ['Verticals', 'PASS', 'M6 32V4l-4 6m4-6 4 6M33 32V4l-4 6m4-6 4 6M17 32V18l4-9m-7 4 7-4 2 7'],
  ['Sweep', 'RUN', 'M7 30Q32 29 32 5m-6 7 6-7 6 7M6 15h6m4 0h6m-16 5h6m4 0h6'],
  ['Dive', 'RUN', 'M20 32V4l-6 7m6-7 6 7M3 15h5m3 0h4m10 0h4m3 0h5M3 20h5m3 0h4m10 0h4m3 0h5'],
];
const defense = [
  ['Match', 'MAN', 'M4 30l8-6m-8 0 8 6M28 30l8-6m-8 0 8 6M8 20V5l-5 5m5-5 5 5M32 20V5l-5 5m5-5 5 5'],
  ['Blitz', 'RUSH', 'M5 5v11L19 30m-9-1 9 1-1-9M15 16h5m3 0h5m3 0h5'],
  ['Deep', 'ZONE', 'M2 10a8 6 0 1 0 16 0a8 6 0 1 0-16 0M22 10a8 6 0 1 0 16 0a8 6 0 1 0-16 0M12 30l8-10 8 10'],
  ['Stack', 'RUN', 'M5 5l11 13m-8-2 8 2 1-8M35 5 24 18m-1-8 1 8 8-2M3 26h6m3 0h6m4 0h6m3 0h6'],
];

function text(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value;
}

function summary(s: Frame) {
  if (s.phase === 'final') {
    if (s.homeScore === s.awayScore) return 'Final / Tie game';
    return `Final / ${s.homeScore > s.awayScore ? 'Harbor' : 'Mesa'} wins`;
  }
  if (s.result === 'Touchdown') return `Touchdown / ${s.homeOffense ? 'Harbor' : 'Mesa'} +7`;
  if (s.result === 'Safety') return `Safety / ${s.homeOffense ? 'Mesa' : 'Harbor'} +2`;
  if (!s.gain || s.result === 'Interception') return s.result;
  return `${s.result} / ${s.gain > 0 ? '+' : ''}${s.gain} yd`;
}

function tip(s: Frame, touch: boolean) {
  const move = touch ? 'Drag to run' : 'WASD move  /  Shift sprint';
  if (s.phase === 'ready') {
    if (!s.homeOffense) return 'Harbor defense  /  Pick a coverage, then snap to start';
    if (s.play <= 2) return touch ? 'Harbor offense  /  Snap, then tap a receiver' : `Harbor offense  /  Snap, then press 1-4 to pass  /  ${move}`;
    return `Harbor offense  /  Steer the back after the handoff  /  ${move}`;
  }
  if (s.phase !== 'live') return s.phase === 'final' ? 'Start a new game or replay the last snap' : 'Watch the play from another angle or line up again';
  if (!s.homeOffense) return `${move}  /  Close in to tackle`;
  if (s.canThrow) return touch ? 'Tap a receiver to throw' : `1-4 pass  /  ${move}`;
  if (s.carrier < 0) return 'Pass in flight';
  return `${move}  /  Follow the gold ring`;
}

function touchStick(stick: HTMLElement) {
  const knob = stick.firstElementChild as HTMLElement;
  let id: number | undefined, right = 0, forward = 0;
  function reset() {
    id = undefined;
    right = forward = 0;
    knob.style.transform = '';
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== id) return;
    const box = stick.getBoundingClientRect(), radius = box.width * .35;
    const x = (event.clientX - box.left - box.width / 2) / radius;
    const y = (event.clientY - box.top - box.height / 2) / radius;
    const size = Math.max(1, Math.hypot(x, y));
    right = x / size;
    forward = -y / size;
    knob.style.transform = `translate(${right * radius}px, ${-forward * radius}px)`;
  }
  stick.onpointerdown = event => {
    if (id !== undefined) return;
    id = event.pointerId;
    stick.setPointerCapture(id);
    move(event);
  };
  stick.onpointermove = move;
  stick.onlostpointercapture = event => { if (event.pointerId === id) reset(); };
  return { reset, get right() { return right; }, get forward() { return forward; } };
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
  const hud = byId('hud'), menu = byId<HTMLDialogElement>('menu'), score = byId('score');
  const home = byId('home'), away = byId('away'), time = byId('time'), distance = byId('distance');
  const spot = byId('spot'), rules = byId('rules'), hint = byId('hint'), notice = byId('notice');
  const angle = byId('angle'), camera = byId('camera'), action = byId('action'), verb = byId('verb');
  const calls = byId('calls'), targets = byId('targets'), replay = byId('replay');
  const touch = matchMedia('(pointer: coarse)').matches, stick = byId('stick'), pad = touchStick(stick);
  const sound = stadiumSound(byId<HTMLButtonElement>('sound'));
  const closeDepth = depthChart(match, menu);
  const keys = new Set<string>();
  breaker(byId<HTMLCanvasElement>('tide').getContext('2d')!, 64, 64, 123);
  let mode: Mode = 'Auto', replayView: View = 'Line';
  function view() { return match.replaying ? replayView : angleFor(mode, match.state); }
  function clear() {
    keys.clear();
    pad.reset();
    match.clear();
  }
  function pause(value: boolean) {
    if (menu.open === value) return;
    clear();
    sound.pause(value);
    if (value) {
      menu.showModal();
      menu.scrollTop = 0;
    } else {
      menu.close();
      canvas.focus();
    }
  }
  function cycle() {
    if (match.replaying) replayView = replayView === 'Line' ? 'Sideline' : 'Line';
    else mode = mode === 'Auto' ? 'Line' : mode === 'Line' ? 'Sideline' : 'Auto';
  }
  function toggleReplay() {
    if (!match.replaying) replayView = view() === 'Line' ? 'Sideline' : 'Line';
    match.toggleReplay();
  }
  function act() {
    if (match.replaying) toggleReplay();
    else match.action();
  }
  function select(n: number) {
    if (!match.replaying && (match.state.phase === 'ready' || match.state.homeOffense && match.state.canThrow)) match.select(n);
  }
  let playbook: typeof offense | undefined;
  const buttons = offense.map((_, i) => {
    const call = document.createElement('button'), target = document.createElement('button');
    target.textContent = `${i + 1}`;
    call.onclick = target.onclick = () => select(i + 1);
    calls.append(call);
    targets.append(target);
    return { call, target, x: 0, y: 0 };
  });
  function showCalls(s: Frame) {
    const book = s.homeOffense ? offense : defense;
    buttons.forEach(({ call }, i) => {
      if (book !== playbook) {
        const [name, category, path] = book[i];
        call.innerHTML = `<svg viewBox="0 0 40 36" aria-hidden="true"><path d="${path}"/></svg>
          <span><small><kbd>${i + 1}</kbd>${category}</small>${name}</span>`;
        call.setAttribute('aria-label', `${i + 1}: ${name}`);
      }
      call.setAttribute('aria-pressed', `${i + 1 === s.play}`);
    });
    playbook = book;
  }
  camera.onclick = cycle;
  action.onclick = act;
  replay.onclick = toggleReplay;
  byId('pause').onclick = () => pause(true);
  byId('resume').onclick = () => pause(false);
  for (const kind of ['pro', 'college']) byId(kind).onclick = () => {
    match.restart(kind === 'college');
    pause(false);
  };
  menu.oncancel = event => { event.preventDefault(); if (!closeDepth()) pause(false); };
  hud.addEventListener('click', () => { if (!menu.open) canvas.focus(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  window.addEventListener('blur', clear);
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || hud.hidden) return;
    if (event.code === 'Escape') {
      // Otherwise the same key's native cancel action closes the newly opened dialog.
      event.preventDefault();
      if (!event.repeat && !closeDepth()) pause(!menu.open);
      return;
    }
    if (menu.open) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') act();
    if (event.code === 'KeyB') cycle();
    if (event.code === 'KeyR') toggleReplay();
    if (/^(Digit|Numpad)[1-4]$/.test(event.code)) select(Number(event.code.at(-1)));
  });
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const point = new THREE.Vector3();
  function labelTargets(s: Frame, eye: THREE.PerspectiveCamera) {
    const width = innerWidth, height = innerHeight;
    const size = touch ? 33 : 29;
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
      item.target.style.transform = `translate(${Math.round(x - size / 2)}px, ${Math.round(y - size / 2)}px)`;
      item.target.setAttribute('aria-label', `Throw ${p.target} to ${p.role} ${p.number}`);
    }
  }
  return {
    get paused() { return menu.open; },
    get view() { return view(); },
    input() {
      const right = pad.right + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      const forward = pad.forward + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
      return { ...fieldAxes(view(), match.state.homeOffense, right, forward),
        sprint: !!held('ShiftLeft', 'ShiftRight') || Math.hypot(pad.right, pad.forward) > .88 };
    },
    update(s: Frame, eye: THREE.PerspectiveCamera) {
      const film = match.replaying, live = s.phase === 'live' && !film;
      const done = s.phase === 'whistle' || s.phase === 'final';
      const seconds = Math.ceil(s.clock / s.hz);
      text(time, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
      text(home, `${s.homeScore}`);
      text(away, `${s.awayScore}`);
      text(rules, film ? 'Replay' : s.college ? 'College' : 'Pro');
      text(angle, mode === 'Auto' && !film ? 'Auto' : view());
      camera.title = `${view()} view / Change camera (B)`;
      score.dataset.possession = s.homeOffense ? 'home' : 'away';
      const goal = s.firstDownX === 0 || s.firstDownX === 100;
      text(distance, s.phase === 'final' ? 'Final' : `${s.down}${['', 'st', 'nd', 'rd', 'th'][s.down]} & ${goal ? 'Goal' : s.toGo}`);
      const yard = Math.round(s.lineX);
      text(spot, yard === 50 ? 'Midfield' : yard < 50 ? `HBR ${yard}` : `MSA ${100 - yard}`);
      calls.hidden = s.phase !== 'ready' || film;
      if (!calls.hidden) showCalls(s);
      targets.hidden = !s.homeOffense || !s.canThrow || film;
      if (!targets.hidden) labelTargets(s, eye);
      hud.classList.toggle('live', live);
      stick.hidden = !live || !touch;
      if (!live) pad.reset();
      replay.hidden = !done || film;
      notice.hidden = !done || film;
      if (!notice.hidden) text(notice, summary(s));
      action.hidden = live && s.homeOffense;
      text(verb, film ? 'Exit replay' : live ? 'Switch' : s.phase === 'final' ? 'Rematch' : done ? 'Next play' : 'Snap');
      text(hint, film ? 'Instant replay / Slow motion' : tip(s, touch));
      if (!film) sound.update(s);
    },
  };
}
