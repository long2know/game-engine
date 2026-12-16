import { bindMotionSettings } from '../../body-motion';
import { bindWalkGestures } from '../../engine/walk-gestures';
import type { photographViewer } from './photographs';
import type { Perspective } from './perspective';
import { bikes, scooter, type Bike, type Ride } from './ride';
import { city, directions, inRome, level as floor, northWalk, place, positionLabel, routeOrder, stops, street, type Stop } from './route';
import { cityMap } from './rome/map';
import { loadTown, planUrl, type Town } from './rome/plan';
import { castleLevel } from './rome/sites';
import credits from './credits.txt?url&no-inline';
import basilicaCredits from './basilica/CREDITS.txt?url&no-inline';
import mapCredits from './gallery/CREDITS.txt?url&no-inline';
import romeCredits from './rome/CREDITS.txt?url&no-inline';
import pantheonCredits from './rome/pantheon/CREDITS.txt?url&no-inline';
import forumCredits from './rome/forum/CREDITS.txt?url&no-inline';

export const byId = <T extends HTMLElement = HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing tour control: ${id}.`);
  return element as T;
};

export function controls(view: HTMLCanvasElement, visit: (id: string) => void, pause: (value: boolean) => void,
  photos: ReturnType<typeof photographViewer>, bringScooter: () => boolean, selectBike: (kind: Bike) => boolean,
  perspective: Perspective) {
  const menu = byId<HTMLDialogElement>('menu');
  const hud = byId('hud'), guide = byId('guide'), resume = byId('resume'), loading = byId('loading');
  const title = byId('location'), hint = byId('directions'), note = byId('note');
  const magnify = byId('magnify');
  const camera = byId('camera'), cameraName = camera.querySelector('span')!;
  const marker = document.querySelector<SVGGElement>('#you')!;
  const level = byId('level');
  let atlas: ReturnType<typeof cityMap> | undefined;
  const map = (town: Town) => atlas ??= cityMap(town, byId<HTMLCanvasElement>('plan'), byId<HTMLCanvasElement>('compass'));
  const district = byId('district'), locator = byId('locator'), zoomMap = byId<HTMLButtonElement>('zoom-map');
  const vaticanTab = byId('vatican-tab'), romeTab = byId('rome-tab');
  const vehicle = byId('vehicle'), speedometer = byId('speed'), brake = byId<HTMLButtonElement>('brake');
  const ride = byId<HTMLButtonElement>('ride'), bring = byId('bring-ride');
  const rideLabel = ride.querySelector('span')!;
  const garage = byId('garage'), bikeStatus = byId('bike-status');
  const garageButtons = (['vespa', 'sport'] as const).map(kind => {
    const button = byId<HTMLButtonElement>(kind);
    button.textContent = `${bikes[kind].name} · ${bikes[kind].speed * 3.6} km/h`;
    button.onclick = () => {
      if (!selectBike(kind)) {
        bikeStatus.textContent = 'Park your bike before switching.';
        return;
      }
      showBikes(kind);
    };
    return { button, kind };
  });
  let bike: Ride | undefined, toggle = false, braking = false, noticeUntil = 0;
  let showRome = false, nearby = false, xNow = 0, zNow = 0, heading = 0;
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
  function cameraLabel() {
    const label = { first: 'First person', chase: 'Third person', overhead: 'Overhead' }[perspective.mode];
    cameraName.textContent = label;
    camera.title = `${label} · Change camera (B)`;
    camera.setAttribute('aria-label', `Camera: ${label}. Change camera (B)`);
    camera.dataset.mode = perspective.mode;
  }
  function cycleCamera() {
    if (magnified) toggleLens();
    perspective.cycle();
    cameraLabel();
    view.focus({ preventScroll: true });
  }
  cameraLabel();
  camera.onclick = cycleCamera;

  function clear() {
    keys.clear();
    jump = toggle = braking = false;
    yaw = pitch = 0;
    gestures.clear();
  }

  async function showPlan() {
    if (!atlas) {
      zoomMap.disabled = true;
      zoomMap.textContent = 'Opening map...';
      try { map(await loadTown()); }
      catch (error) {
        console.error('Unable to open the street map.', error);
        zoomMap.textContent = 'Map unavailable. Retry';
        return;
      } finally { zoomMap.disabled = false; }
    }
    zoomMap.textContent = nearby ? 'Full route' : 'Nearby streets';
    if (showRome) atlas?.draw(xNow, zNow, heading, nearby);
  }
  function showBikes(selected?: Bike) {
    garage.hidden = !showRome || !bike;
    if (!bike || !selected) return;
    for (const { button, kind } of garageButtons) {
      button.setAttribute('aria-pressed', String(kind === selected));
      button.disabled = bike.riding;
    }
    bring.hidden = bike.riding || bike.canMount;
    bring.textContent = `Bring ${bikes[selected].name}`;
    bikeStatus.textContent = bike.riding ? 'Park to change bikes.' : bike.canMount ? 'Ready to ride' : '';
  }
  function region(rome: boolean) {
    showRome = rome;
    nearby = false;
    vaticanTab.setAttribute('aria-pressed', String(!rome));
    romeTab.setAttribute('aria-pressed', String(rome));
    byId('vatican-map').hidden = byId('stops').hidden = rome;
    byId('rome-map').hidden = byId('rome-stops').hidden = !rome;
    byId('guide-title').textContent = rome ? 'Rome' : 'Vatican City';
    byId('ride-help').hidden = byId('ride-touch').hidden = !rome;
    showBikes(bike?.kind);
    if (rome) void showPlan();
    marker.style.display = inRome(zNow) ? 'none' : '';
    level.hidden = inRome(zNow);
    note.textContent = rome === inRome(zNow) && area ? area.note : rome
      ? 'Walk east through the opening in the square or choose a stop. The gold line is a suggested route, not a boundary.'
      : 'Follow Via della Conciliazione west to St. Peter’s Square, or start at a Vatican landmark.';
  }
  vaticanTab.onclick = () => region(false);
  romeTab.onclick = () => region(true);
  zoomMap.onclick = () => {
    if (atlas) nearby = !nearby;
    void showPlan();
  };

  function showGuide() {
    if (!loading.hidden) { clear(); return; }
    if (menu.open || photos.open) return;
    clear();
    pause(true);
    hud.hidden = true;
    region(inRome(zNow));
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
    if (menu.open) closeGuide();
    else view.focus({ preventScroll: true });
    visit(id);
  }
  function bringHere() {
    if (!bike || bike.riding || bike.canMount) return;
    if (menu.open) closeGuide();
    noticeUntil = bringScooter() ? 0 : performance.now() + 4000;
  }
  function toggleRide() {
    if (!bike || !(bike.canMount || bike.canDismount)) return;
    toggle = true;
    view.focus({ preventScroll: true });
  }
  bring.onclick = bringHere;
  ride.onclick = toggleRide;
  brake.onpointerdown = event => {
    brake.setPointerCapture(event.pointerId);
    braking = true;
  };
  brake.onlostpointercapture = () => { braking = false; };
  function updateRide(next?: Ride) {
    bike = next;
    const riding = !!bike?.riding;
    vehicle.hidden = !riding && !bike?.canMount;
    hud.toggleAttribute('data-riding', riding);
    speedometer.hidden = brake.hidden = !riding;
    ride.hidden = riding && !bike?.canDismount;
    const action = riding ? 'Park' : bike ? `Ride ${bikes[bike.kind].name}` : '';
    if (rideLabel.textContent !== action) rideLabel.textContent = action;
    if (!riding || !bike) return;
    const value = `${bike.speed < 0 ? 'R ' : ''}${Math.round(Math.abs(bike.speed) * 3.6)} km/h`;
    if (speedometer.textContent !== value) speedometer.textContent = value;
    speedometer.toggleAttribute('data-braking', bike.braking);
  }
  const choices = [...routeOrder, ...city.stops].map(stop => {
    const rome = city.stops.includes(stop);
    const button = document.createElement('button');
    button.type = 'button';
    const number = document.createElement('kbd');
    number.textContent = rome ? `Shift+${city.stops.indexOf(stop) + 1}` : String(stops.indexOf(stop) + 1);
    button.append(number, stop.name);
    button.title = stop.italian;
    button.addEventListener('click', () => go(stop.id));
    byId(rome ? 'rome-stops' : 'stops').append(button);
    if (!rome) {
      const pin = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      pin.setAttribute('cx', `${stop.eye[0]}`);
      pin.setAttribute('cy', `${stop.eye[2]}`);
      pin.setAttribute('r', '6.8');
      document.querySelector('#pins')!.append(pin);
    }
    return { button, stop };
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>('#inside button'))
    button.onclick = () => go(button.value);

  const look = byId('look');
  byId<HTMLAnchorElement>('credits').href = credits;
  byId<HTMLAnchorElement>('basilica-credits').href = basilicaCredits;
  byId<HTMLAnchorElement>('map-credits').href = mapCredits;
  byId<HTMLAnchorElement>('rome-credits').href = romeCredits;
  byId<HTMLAnchorElement>('pantheon-credits').href = pantheonCredits;
  byId<HTMLAnchorElement>('forum-credits').href = forumCredits;
  byId<HTMLAnchorElement>('map-data').href = planUrl;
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
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || photos.open || !loading.hidden) return;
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
      go((event.shiftKey ? city.stops : stops)[Number(code.at(-1)) - 1].id);
      return;
    }
    if (menu.open || event.target instanceof HTMLButtonElement) return;
    if (!event.repeat && code === 'KeyE') toggleRide();
    if (!event.repeat && code === 'KeyV') bringHere();
    if (!event.repeat && code === 'KeyB') cycleCamera();
    if (movement.has(code)) {
      event.preventDefault();
      if (!event.repeat && code === 'Space') jump = true;
      keys.add(code);
    } else if (!event.repeat) {
      if (code === 'KeyR') go(inRome(zNow) ? 'via' : 'square');
      if (code === 'KeyM') motion.toggleReduced();
      if (code === 'KeyH') hud.hidden = hide = !hide;
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  view.addEventListener('click', event => {
    if (!menu.open && !locked && event.pointerType === 'mouse') capture();
  });
  window.addEventListener('mousemove', event => {
    if (!locked || menu.open || !loading.hidden) return;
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
      const stop = bike?.riding ? braking || keys.has('Space') : jump;
      const buttons = (run ? 32 : 0) | (keys.has('KeyC') ? 16 : 0) | (stop ? 8 : 0) | (toggle ? 64 : 0);
      const input = [
        gestures.strafe ?? axis('KeyD', 'KeyA'), gestures.forward ?? axis('KeyW', 'KeyS'),
        speed * (yaw + axis('ArrowRight', 'ArrowLeft') * dt * 1.35),
        speed * (pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.12), buttons,
      ] as const;
      yaw = pitch = 0;
      jump = toggle = false;
      return input;
    },
    update(x: number, y: number, z: number, yaw: number, detail: string, town?: Town, ride?: Ride) {
      xNow = x; zNow = z; heading = yaw;
      hud.toggleAttribute('data-external', perspective.avatarVisible);
      updateRide(ride);
      const current = place(x, y, z);
      const rome = inRome(z);
      if (area !== current) {
        area = current;
        district.textContent = rome ? 'Rome' : 'Vatican City';
        locator.hidden = !rome;
        note.textContent = area.note;
        choices.forEach(({ button, stop }) => {
          if (area === stop) button.setAttribute('aria-current', 'location');
          else button.removeAttribute('aria-current');
        });
      }
      if (!town && !menu.open) atlas = undefined;
      const streetName = town ? map(town).update(x, z, yaw, area) : positionLabel(area, x, y, z);
      const label = castleLevel(x, y - floor.street, z) ?? streetName;
      if (title.textContent !== label) title.textContent = label;
      const forward = gestures.forward ?? axis('KeyW', 'KeyS');
      const instruction = bike?.riding && z < scooter.minZ + 2 && (Math.cos(bike.yaw) > 0 || forward < 0)
        ? 'Stop and park here. Continue into St. Peter’s Square on foot.'
        : bike && performance.now() < noticeUntil ? 'No room for your bike here. Try a clear street.'
        : bike?.riding && bike.speed === 0 && !bike.canDismount ? 'Move to an open spot to park.' : '';
      const text = instruction || detail || (zoomActive() ? '' : directions(area, x, y, z, yaw, forward < -.15));
      if (hint.textContent !== text) {
        hint.textContent = text;
        hint.toggleAttribute('data-detail', Boolean(detail));
      }
      if (menu.open && !showRome) {
        const position = `translate(${x} ${z}) rotate(${yaw * 180 / Math.PI})`;
        if (marker.getAttribute('transform') !== position) {
          marker.setAttribute('transform', position);
          level.textContent = label;
        }
      }
    },
  };
}
