import { bindMotionSettings } from '../../body-motion';
import { bindWalkGestures } from '../../engine/walk-gestures';
import type { photographViewer } from './photographs';
import { directions, northWalk, place, positionLabel, routeOrder, stops, street, type Stop } from './route';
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
  const marker = document.querySelector<SVGGElement>('#you')!;
  const level = byId('level');
  const trail = [[0, -104], [0, 124], [23.5, 179], northWalk(101), ...street];
  byId('street-trail').setAttribute('d', `M${trail.map(p => p.join(' ')).join('L')}`);
  const motion = bindMotionSettings(byId<HTMLButtonElement>('motion'), 'vatican');
  const keys = new Set<string>();
  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'ShiftLeft', 'ShiftRight',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC', 'Space']);
  let yaw = 0, pitch = 0, jump = false, locked = false;
  let area: Stop | undefined;
  const gestures = bindWalkGestures(view, byId('stick'), () => !menu.open && !photos.open && loading.hidden,
    (dx, dy) => { yaw += dx; pitch += dy; });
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
    gestures.clear();
  }

  function showGuide() {
    if (menu.open || photos.open || !loading.hidden) return;
    clear();
    pause(true);
    hud.hidden = true;
    menu.showModal();
    resume.focus({ preventScroll: true });
    menu.scrollTop = 0;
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
    if (photos.open || !loading.hidden || !area) return;
    const fromGuide = menu.open;
    if (fromGuide) menu.close();
    else {
      pause(true);
      hud.hidden = true;
    }
    photos.show(area.photo, fromGuide ? showGuide : closeGuide);
    if (document.pointerLockElement === view) document.exitPointerLock();
  }
  function go(id: string) {
    clear();
    if (magnified) toggleLens();
    visit(id);
    if (menu.open) closeGuide();
    else view.focus({ preventScroll: true });
  }
  const choices = routeOrder.map(stop => {
    const button = document.createElement('button');
    button.type = 'button';
    const number = document.createElement('kbd');
    number.textContent = String(stops.indexOf(stop) + 1);
    button.append(number, stop.name);
    button.title = stop.italian;
    button.addEventListener('click', () => go(stop.id));
    byId('stops').append(button);
    const pin = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    pin.setAttribute('cx', `${stop.eye[0]}`);
    pin.setAttribute('cy', `${stop.eye[2]}`);
    pin.setAttribute('r', '6.8');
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
    if (!event.repeat && /^Digit[1-9]$/.test(code)) {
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
  view.addEventListener('click', event => {
    if (!menu.open && !locked && event.pointerType === 'mouse') capture();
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
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || gestures.sprint;
      const buttons = (run ? 32 : 0) | (keys.has('KeyC') ? 16 : 0) | (jump ? 8 : 0);
      const input = [
        gestures.strafe ?? axis('KeyD', 'KeyA'), gestures.forward ?? axis('KeyW', 'KeyS'),
        speed * (yaw + axis('ArrowRight', 'ArrowLeft') * dt * 1.35),
        speed * (pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.12), buttons,
      ] as const;
      yaw = pitch = 0;
      jump = false;
      return input;
    },
    update(x: number, y: number, z: number, yaw: number, detail: string) {
      const current = place(x, y, z);
      if (area !== current) {
        area = current;
        note.textContent = area.note;
        choices.forEach((button, i) => {
          if (area === routeOrder[i]) button.setAttribute('aria-current', 'location');
          else button.removeAttribute('aria-current');
        });
      }
      const label = positionLabel(area, x, y, z);
      if (title.textContent !== label) title.textContent = label;
      const forward = gestures.forward ?? axis('KeyW', 'KeyS');
      const text = detail || (zoomActive() ? '' : directions(area, x, y, z, yaw, forward < -.15));
      if (hint.textContent !== text) {
        hint.textContent = text;
        hint.toggleAttribute('data-detail', Boolean(detail));
      }
      if (menu.open) {
        const position = `translate(${x} ${z}) rotate(${yaw * 180 / Math.PI})`;
        if (marker.getAttribute('transform') !== position) {
          marker.setAttribute('transform', position);
          level.textContent = label;
        }
      }
    },
  };
}
