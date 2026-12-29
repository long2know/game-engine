import { bindGamepad, gamepadMenu, pad } from '../../engine/gamepad';
import { bindPress } from '../../engine/press';
import { breaker } from '../football/stadium-art';
import { stadiumSound } from './sound';

export function byId<T extends HTMLElement = HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing Sideline control: ${id}.`);
  return el as T;
}

export function text(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value;
}

function touchStick(stick: HTMLElement) {
  const knob = stick.querySelector('span')!;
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
  stick.onpointercancel = stick.onpointerup = stick.onlostpointercapture = event => {
    if (event.pointerId === id) reset();
  };
  window.addEventListener('resize', reset);
  return { reset, get right() { return right; }, get forward() { return forward; } };
}

export function sidelineControls(canvas: HTMLCanvasElement, commands: {
  key(code: string): void; playButtons?(pressed: number): void; clear(): void; closePanel?(): boolean;
}) {
  const hud = byId('hud'), menu = byId<HTMLDialogElement>('menu'), score = byId('score');
  const home = byId('home'), away = byId('away'), time = byId('time'), rules = byId('rules');
  const camera = byId('camera'), angle = byId('angle'), stick = byId('stick'), thumb = touchStick(stick);
  const sound = stadiumSound(byId<HTMLButtonElement>('sound'));
  const controller = bindGamepad(), keys = new Set<string>();
  const caps = [...hud.querySelectorAll('kbd')].map(el => ({ el, label: el.textContent }));
  const labels: Record<string, string> = {
    Space: 'A', E: 'X', Q: 'Y', C: 'B', R: 'View', F: 'LB', Z: 'LT', X: 'RB', Shift: 'RT',
  };
  // The menu is the parent of grouped games, but a sibling of legacy game mounts.
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a.sports-menu-link')) {
    if (!link.pathname.toLowerCase().endsWith('/sideline-sports/')) link.href = '../sideline-sports/';
  }
  let touch = matchMedia('(pointer: coarse)').matches, showingPad = false;
  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') touch = true;
  }, true);
  const crest = document.querySelector<HTMLCanvasElement>('#tide');
  if (crest) breaker(crest.getContext('2d')!, 64, 64, 123);
  function clear() {
    keys.clear();
    thumb.reset();
    controller.clear();
    commands.clear();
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
  function back() { if (!commands.closePanel?.()) pause(false); }
  function poll() {
    if (hud.hidden || hud.style.visibility === 'hidden') return;
    const { pressed, lost } = controller.poll();
    if (lost) return pause(true);
    if (!pressed) return;
    if (menu.open) return gamepadMenu(menu, pressed, back);
    if (pressed & pad.start) return pause(true);
    if (pressed & pad.rs) commands.key('KeyB');
    if (pressed & pad.view) commands.key('KeyR');
    if (commands.playButtons) commands.playButtons(pressed);
    else {
      if (pressed & pad.x) commands.key('KeyE');
      if (pressed & pad.y) commands.key('KeyQ');
      if (pressed & pad.b) commands.key('KeyC');
    }
    if (pressed & pad.a) commands.key('Space');
  }
  bindPress(camera, () => commands.key('KeyB'));
  byId('pause').onclick = () => pause(true);
  byId('resume').onclick = () => pause(false);
  menu.oncancel = event => { event.preventDefault(); back(); };
  hud.addEventListener('click', event => {
    if (!menu.open && event.target instanceof Element && !event.target.closest('a, input')) canvas.focus();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  window.addEventListener('blur', clear);
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || hud.hidden) return;
    if (event.code === 'Escape') {
      // Otherwise the same key's native cancel action closes the newly opened dialog.
      event.preventDefault();
      if (!event.repeat && !commands.closePanel?.()) pause(!menu.open);
      return;
    }
    if (menu.open || event.target instanceof HTMLAnchorElement) return;
    if (event.target instanceof HTMLButtonElement && event.code === 'Space') return;
    if (event.target instanceof HTMLInputElement && event.code.startsWith('Arrow')) return;
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    commands.key(event.code);
  });
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  return {
    poll, pause, sound,
    get touch() { return touch; },
    get gamepad() { return controller.active; },
    get pad() { return controller.state; },
    held(code: string) { return keys.has(code); },
    get paused() { return menu.open; },
    input() {
      const gamepad = controller.state;
      const right = thumb.right || held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') || gamepad.right;
      const forward = thumb.forward || held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') || gamepad.forward;
      const sprint = !!held('ShiftLeft', 'ShiftRight') || Math.hypot(thumb.right, thumb.forward) > .88 || !!(gamepad.held & pad.rt);
      return { right, forward, sprint, shooting: keys.has('KeyE') || !!(gamepad.held & pad.x) };
    },
    display(s: { homeScore: number; awayScore: number; clock: number; hz: number }, possession: boolean,
      label: string, view: string, moving: boolean, auto = false, timeLabel?: string) {
      const seconds = Math.ceil(s.clock / s.hz);
      text(time, timeLabel ?? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
      text(home, `${s.homeScore}`);
      text(away, `${s.awayScore}`);
      text(rules, label);
      text(angle, auto ? 'Auto' : view);
      if (showingPad !== controller.active) {
        showingPad = controller.active;
        for (const { el, label } of caps) text(el, showingPad ? labels[label] ?? label : label);
      }
      camera.title = `${view} view / Change camera (${showingPad ? 'R3' : 'B'})`;
      score.dataset.possession = possession ? 'home' : 'away';
      hud.classList.toggle('live', moving);
      hud.classList.toggle('touch', touch);
      stick.hidden = !moving || !touch;
      if (!moving) thumb.reset();
    },
  };
}
