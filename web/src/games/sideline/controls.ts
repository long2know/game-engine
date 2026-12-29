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
  stick.onlostpointercapture = event => { if (event.pointerId === id) reset(); };
  return { reset, get right() { return right; }, get forward() { return forward; } };
}

export function sidelineControls(canvas: HTMLCanvasElement, commands: {
  key(code: string): void; release?(code: string): void; clear(): void; closePanel?(): boolean;
}) {
  const hud = byId('hud'), menu = byId<HTMLDialogElement>('menu'), score = byId('score');
  const home = byId('home'), away = byId('away'), time = byId('time'), rules = byId('rules');
  const camera = byId('camera'), angle = byId('angle'), stick = byId('stick'), pad = touchStick(stick);
  const sound = stadiumSound(byId<HTMLButtonElement>('sound'));
  const touch = matchMedia('(pointer: coarse)').matches, keys = new Set<string>();
  breaker(byId<HTMLCanvasElement>('tide').getContext('2d')!, 64, 64, 123);
  function clear() {
    keys.clear();
    pad.reset();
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
  camera.onclick = () => commands.key('KeyB');
  byId('pause').onclick = () => pause(true);
  byId('resume').onclick = () => pause(false);
  menu.oncancel = event => { event.preventDefault(); if (!commands.closePanel?.()) pause(false); };
  hud.addEventListener('click', event => {
    if (!menu.open && !(event.target instanceof HTMLInputElement)) canvas.focus();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  window.addEventListener('blur', clear);
  window.addEventListener('keyup', event => {
    if (keys.delete(event.code)) commands.release?.(event.code);
  });
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || hud.hidden) return;
    if (event.code === 'Escape') {
      // Otherwise the same key's native cancel action closes the newly opened dialog.
      event.preventDefault();
      if (!event.repeat && !commands.closePanel?.()) pause(!menu.open);
      return;
    }
    if (menu.open || (event.code === 'Space' && event.target instanceof HTMLButtonElement)) return;
    if (event.target instanceof HTMLInputElement && event.code.startsWith('Arrow')) return;
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    commands.key(event.code);
  });
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  return {
    pause, sound, touch,
    get paused() { return menu.open; },
    input() {
      const right = pad.right + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      const forward = pad.forward + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
      return { right, forward, sprint: !!held('ShiftLeft', 'ShiftRight') || Math.hypot(pad.right, pad.forward) > .88 };
    },
    display(s: { homeScore: number; awayScore: number; clock: number; hz: number }, possession: boolean,
      label: string, view: string, moving: boolean, auto = false) {
      const seconds = Math.ceil(s.clock / s.hz);
      text(time, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
      text(home, `${s.homeScore}`);
      text(away, `${s.awayScore}`);
      text(rules, label);
      text(angle, auto ? 'Auto' : view);
      camera.title = `${view} view / Change camera (B)`;
      score.dataset.possession = possession ? 'home' : 'away';
      hud.classList.toggle('live', moving);
      stick.hidden = !moving || !touch;
      if (!moving) pad.reset();
    },
  };
}
