import { bindMotionSettings } from '../../body-motion';
import type { photographViewer } from './photographs';
import { directions, place, stops } from './route';
import credits from './credits.txt?url';
import basilicaCredits from './basilica/CREDITS.txt?url';
import mapCredits from './gallery/CREDITS.txt?url';

export const byId = <T extends HTMLElement = HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing tour control: ${id}.`);
  return element as T;
};

export function controls(view: HTMLCanvasElement, visit: (id: string) => void, pause: (value: boolean) => void,
  photos: ReturnType<typeof photographViewer>) {
  const menu = byId<HTMLDialogElement>('menu');
  const hud = byId('hud'), guide = byId('guide'), resume = byId('resume'), loading = byId('loading');
  const title = byId('location'), hint = byId('directions'), note = byId('note');
  const magnify = byId('magnify');
  const stick = byId('stick'), handle = stick.querySelector('span')!;
  const marker = document.querySelector<SVGGElement>('#you')!;
  const motion = bindMotionSettings(byId<HTMLButtonElement>('motion'), 'vatican');
  const keys = new Set<string>();
  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'ShiftLeft', 'ShiftRight',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC', 'Space']);
  let yaw = 0, pitch = 0, jump = false, locked = false, area = -1;
  let walk: { id: number; x: number; y: number; dx: number; dy: number } | undefined;
  let pan: { id: number; x: number; y: number } | undefined;
  let hide = false, magnified = false;
  function zoomActive() { return magnified || keys.has('KeyZ'); }
  function toggleLens() {
    magnified = !magnified;
    magnify.setAttribute('aria-pressed', String(magnified));
    view.focus({ preventScroll: true });
  }

  function clear() {
    keys.clear();
    jump = false;
    yaw = pitch = 0;
    walk = pan = undefined;
    stick.hidden = true;
  }

  function showGuide() {
    if (menu.open || photos.open || !loading.hidden) return;
    clear();
    pause(true);
    hud.hidden = true;
    menu.showModal();
    resume.focus({ preventScroll: true });
    if (document.pointerLockElement === view) document.exitPointerLock();
  }
  function closeGuide() {
    clear();
    menu.close();
    hud.hidden = hide;
    view.focus({ preventScroll: true });
    pause(false);
  }
  function showPhotos() {
    if (photos.open || !loading.hidden) return;
    const fromGuide = menu.open;
    if (fromGuide) menu.close();
    else {
      pause(true);
      hud.hidden = true;
    }
    photos.show(area, fromGuide ? showGuide : closeGuide);
    if (document.pointerLockElement === view) document.exitPointerLock();
  }
  function go(id: string) {
    clear();
    if (magnified) toggleLens();
    visit(id);
    if (menu.open) closeGuide();
    else view.focus({ preventScroll: true });
  }
  const choices = stops.map((stop, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    const number = document.createElement('span');
    number.textContent = `0${i + 1}`;
    button.append(number, stop.name);
    button.title = stop.italian;
    button.addEventListener('click', () => go(stop.id));
    byId('stops').append(button);
    const pin = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    pin.setAttribute('cx', `${stop.eye[0]}`);
    pin.setAttribute('cy', `${stop.eye[2]}`);
    pin.setAttribute('r', '4.6');
    document.querySelector('#pins')!.append(pin);
    return button;
  });

  const look = byId('look');
  byId<HTMLAnchorElement>('credits').href = credits;
  byId<HTMLAnchorElement>('basilica-credits').href = basilicaCredits;
  byId<HTMLAnchorElement>('map-credits').href = mapCredits;
  function capture() {
    if (!view.requestPointerLock) return;
    const failed = () => { look.textContent = 'Drag or use arrows to look'; };
    try { Promise.resolve(view.requestPointerLock()).catch(failed); }
    catch (error) { console.warn('Pointer lock is unavailable.', error); failed(); }
  }
  guide.addEventListener('click', showGuide);
  byId('photo-open').addEventListener('click', showPhotos);
  magnify.addEventListener('click', toggleLens);
  resume.addEventListener('click', closeGuide);
  menu.addEventListener('cancel', event => { event.preventDefault(); closeGuide(); });
  document.addEventListener('pointerlockchange', () => {
    const next = document.pointerLockElement === view;
    if (locked && !next) showGuide();
    locked = next;
    look.textContent = locked ? 'Mouse to look' : 'Click to look';
  });
  window.addEventListener('blur', showGuide);
  document.addEventListener('visibilitychange', () => { if (document.hidden) showGuide(); });
  window.addEventListener('keydown', event => {
    const { code } = event;
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || photos.open) return;
    if (code === 'KeyP' && !event.repeat) {
      event.preventDefault();
      showPhotos();
      return;
    }
    if (code === 'Escape') {
      if (event.repeat) return;
      if (locked) return;
      event.preventDefault();
      if (menu.open) closeGuide();
      else showGuide();
      return;
    }
    if (!event.repeat && /^Digit[1-4]$/.test(code)) {
      go(stops[Number(code.at(-1)) - 1].id);
      return;
    }
    if (menu.open || event.target instanceof HTMLButtonElement) return;
    if (movement.has(code)) {
      event.preventDefault();
      if (!event.repeat && code === 'Space') jump = true;
      keys.add(code);
    } else if (!event.repeat) {
      if (code === 'KeyR') go('square');
      if (code === 'KeyM') motion.toggleReduced();
      if (code === 'KeyH') hud.hidden = hide = !hide;
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  view.addEventListener('pointerdown', event => {
    if (event.button !== 0 || locked) return;
    view.focus({ preventScroll: true });
    const { pointerId: id, clientX: x, clientY: y } = event;
    if (event.pointerType === 'touch' && x < innerWidth / 2 && !walk) {
      walk = { id, x, y, dx: 0, dy: 0 };
      stick.style.left = `${x}px`;
      stick.style.top = `${y}px`;
      handle.style.transform = '';
      stick.hidden = false;
    } else if (!pan) pan = { id, x, y };
    view.setPointerCapture(id);
  });
  view.addEventListener('pointermove', event => {
    if (menu.open || locked) return;
    const { pointerId: id, clientX: x, clientY: y } = event;
    if (id === walk?.id) {
      const d = Math.max(48, Math.hypot(x - walk.x, y - walk.y));
      walk.dx = (x - walk.x) / d;
      walk.dy = (walk.y - y) / d;
      handle.style.transform = `translate(${walk.dx * 36}px,${-walk.dy * 36}px)`;
    } else if (id === pan?.id) {
      yaw += (x - pan.x) * .004;
      pitch -= (y - pan.y) * .004;
      pan.x = x;
      pan.y = y;
    }
  });
  view.addEventListener('click', event => {
    if (!menu.open && !locked && event.pointerType === 'mouse') capture();
  });
  view.addEventListener('lostpointercapture', ({ pointerId }) => {
    if (pointerId === walk?.id) { walk = undefined; stick.hidden = true; }
    if (pointerId === pan?.id) pan = undefined;
  });
  window.addEventListener('mousemove', event => {
    if (!locked || menu.open) return;
    yaw += event.movementX * .0019;
    pitch -= event.movementY * .0019;
  });
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b));
  return {
    motion, clear,
    get zoom() { return zoomActive(); },
    input(dt: number) {
      const speed = zoomActive() ? .42 : 1;
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || (walk?.dy ?? 0) > .93;
      const buttons = (run ? 32 : 0) | (keys.has('KeyC') ? 16 : 0) | (jump ? 8 : 0);
      const input = [
        walk?.dx ?? axis('KeyD', 'KeyA'), walk?.dy ?? axis('KeyW', 'KeyS'),
        speed * (yaw + axis('ArrowRight', 'ArrowLeft') * dt * 1.35),
        speed * (pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.12), buttons,
      ] as const;
      yaw = pitch = 0;
      jump = false;
      return input;
    },
    update(x: number, z: number, yaw: number, detail: string) {
      if (area !== place(x, z)) {
        area = place(x, z);
        title.textContent = stops[area].name;
        note.textContent = stops[area].note;
        choices.forEach((button, i) => {
          if (area === i) button.setAttribute('aria-current', 'location');
          else button.removeAttribute('aria-current');
        });
      }
      const forward = walk?.dy ?? axis('KeyW', 'KeyS');
      const text = detail || (zoomActive() ? '' : directions(x, z, yaw, forward < -.15));
      if (hint.textContent !== text) {
        hint.textContent = text;
        hint.toggleAttribute('data-detail', Boolean(detail));
      }
      if (menu.open) marker.setAttribute('transform', `translate(${x} ${z}) rotate(${yaw * 180 / Math.PI})`);
    },
  };
}
