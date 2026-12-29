import { bindMotionSettings } from '../../body-motion';
import { bindGamepad, gamepadMenu, pad } from '../../engine/gamepad';
import { bindPress } from '../../engine/press';
import { bindWalkGestures } from '../../engine/walk-gestures';
import type { Backlot } from './backlot';
import type { photographViewer } from './photographs';
import type { Perspective } from './perspective';
import { bikes, outbreakOnFoot, scooter, streetKeys, type Bike, type Ride } from './ride';
import { city, directions, inRome, level as floor, northWalk, place, positionLabel, routeOrder, stops, street, views, type Stop } from './route';
import { cityMap } from './rome/map';
import type { Country } from './rome/country';
import { gps, type Destination, type PilotBridge } from './rome/gps';
import type { createNavigation } from './rome/navigation';
import { ignitionDelay } from './rome/damage';
import { loadTown, planUrl, type Town } from './rome/plan';
import { castleLevel } from './rome/sites';
import { transitKeys, type Journey } from './rome/transit/journey';
import { railArea } from './rome/transit/layout';
import expressData from './rome/transit/express.json?url';
import expressLand from './rome/transit/express.webp';
import credits from './credits.txt?url&no-inline';
import basilicaCredits from './basilica/CREDITS.txt?url&no-inline';
import mapCredits from './gallery/CREDITS.txt?url&no-inline';
import romeCredits from './rome/CREDITS.txt?url&no-inline';
import pantheonCredits from './rome/pantheon/CREDITS.txt?url&no-inline';
import forumCredits from './rome/forum/CREDITS.txt?url&no-inline';
import atacCredits from './rome/transit/ATAC.txt?url&no-inline';

export const byId = <T extends HTMLElement = HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing tour control: ${id}.`);
  return element as T;
};

function zombieHint(actors: NonNullable<Ride['arcade']>['actors'], x: number, z: number, yaw: number, mounted: boolean) {
  let nearest = Infinity, turn = 0;
  for (const actor of actors) {
    if (!actor.stamina) continue;
    const dx = actor.x - x, dz = actor.z - z;
    const distance = Math.hypot(dx, dz);
    if (distance >= nearest) continue;
    nearest = distance;
    const delta = Math.atan2(dx, -dz) - yaw;
    turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  }
  const direction = Math.abs(turn) > 2.44 ? 'behind you' : Math.abs(turn) < .57 ? 'ahead' : turn < 0 ? 'to your left' : 'to your right';
  const action = mounted ? 'Use Pulse to cure the crowd.' : 'Punch up close or use a vehicle for a cure pulse.';
  return `Nearest zombie: ${Math.max(1, Math.round(nearest))} m ${direction}. ${action}`;
}

export function controls(view: HTMLCanvasElement, visit: (id: string) => void, pause: (value: boolean) => void,
  photos: ReturnType<typeof photographViewer>, bringScooter: () => boolean, selectBike: (kind: Bike) => boolean,
  perspective: Perspective, bridge: PilotBridge, lot?: Backlot, country?: Country) {
  const excursion = !!lot || !!country;
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const controller = bindGamepad();
  const menu = byId<HTMLDialogElement>('menu');
  const hud = byId('hud'), guide = byId('guide'), resume = byId('resume'), loading = byId('loading');
  const title = byId('location'), hint = byId('directions'), note = byId('note');
  const magnify = byId('magnify');
  const crouch = byId('touch-crouch'), leap = byId('touch-jump');
  const gallery = byId<HTMLDialogElement>('photographs');
  const camera = byId('camera'), cameraName = camera.querySelector('span')!;
  const marker = document.querySelector<SVGGElement>('#you')!;
  const level = byId('level');
  let atlas: ReturnType<typeof cityMap> | undefined;
  const guidance = gps(bridge);
  const plan = byId<HTMLCanvasElement>('plan');
  const map = (town: Town) => atlas ??= cityMap(town, plan, byId<HTMLCanvasElement>('compass'), guidance);
  const district = byId('district'), locator = byId('locator'), zoomMap = byId<HTMLButtonElement>('zoom-map');
  const vaticanTab = byId('vatican-tab'), romeTab = byId('rome-tab');
  const vehicle = byId('vehicle'), speedometer = byId('speed'), brake = byId<HTMLButtonElement>('brake');
  const condition = byId('condition');
  const gpsPanel = byId('gps-panel'), gpsStatus = byId('gps-status');
  const destination = byId<HTMLSelectElement>('gps-destination'), gpsOpen = byId('gps-open');
  const drive = byId<HTMLButtonElement>('gps-drive'), guideMe = byId<HTMLButtonElement>('gps-go');
  const gpsToggle = byId<HTMLButtonElement>('gps-toggle'), gpsClear = byId<HTMLButtonElement>('gps-clear');
  const ride = byId<HTMLButtonElement>('ride'), bring = byId('bring-ride');
  const rideLabel = ride.querySelector('span')!;
  const take = byId<HTMLButtonElement>('take-car'), takeLabel = take.querySelector('span')!, drift = byId('drift');
  const arcade = byId('arcade'), brawl = byId<HTMLButtonElement>('brawl'), zombies = byId<HTMLButtonElement>('zombies');
  const explore = byId<HTMLButtonElement>('explore');
  const encounter = byId('encounter'), round = byId('round'), hearts = byId<HTMLMeterElement>('hearts');
  const attack = byId<HTMLButtonElement>('attack');
  const commute = byId('commute'), clock = byId('service-clock'), departure = byId('departure');
  const transport = byId('transport'), transitTab = byId('transit-tab');
  const trainButtons = [...document.querySelectorAll<HTMLButtonElement>('#connections button')];
  let trip: Journey | undefined;
  let streetAction = 0, attacking = false, restart = false;
  const garage = byId('garage'), bikeStatus = byId('bike-status');
  const garageButtons = (['vespa', 'sport'] as const).map(kind => {
    const button = byId<HTMLButtonElement>(kind);
    button.textContent = `${bikes[kind].name} · ${Math.round(bikes[kind].speed * 3.6)} km/h`;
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
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC', 'KeyQ', 'Space']);
  let yaw = 0, pitch = 0, jump = false, locked = false, touchCrouch = false;
  function setCrouch(value: boolean) {
    touchCrouch = value;
    crouch.setAttribute('aria-pressed', String(value));
  }
  bindPress(crouch, () => { setCrouch(!touchCrouch); view.focus({ preventScroll: true }); });
  bindPress(leap, () => { jump = true; view.focus({ preventScroll: true }); });
  let area: Stop | undefined;
  const gestures = bindWalkGestures(view, byId('stick'), () => !menu.open && !photos.open && loading.hidden,
    (dx, dy) => { yaw += dx; pitch += dy; });
  let hide = false, magnified = false;
  function zoomActive() { return magnified || keys.has('KeyZ') || !!(controller.state.held & pad.lt); }
  function toggleLens() {
    magnified = !magnified;
    magnify.setAttribute('aria-pressed', String(magnified));
    view.focus({ preventScroll: true });
  }
  function cameraLabel() {
    const label = (trip?.aboard ? { first: 'Passenger', chase: 'Window', overhead: 'Aisle' } :
      { first: outbreakOnFoot(bike) ? 'Bodycam' : 'First person', chase: 'Third person', overhead: 'Overhead' })[perspective.mode];
    cameraName.textContent = label;
    const key = controller.active ? 'R3' : 'B';
    camera.title = `${label} · Change camera (${key})`;
    camera.setAttribute('aria-label', `Camera: ${label}. Change camera (${key})`);
    camera.dataset.mode = perspective.mode;
  }
  function cycleCamera() {
    if (magnified) toggleLens();
    perspective.cycle();
    cameraLabel();
    view.focus({ preventScroll: true });
  }
  cameraLabel();
  bindPress(camera, cycleCamera);
  let takeStart = location.hash === '#bike' ? 'bike' : 'backlot';
  if (lot) {
    document.documentElement.dataset.backlot = '';
    view.setAttribute('aria-label', 'Studi Aurora breakaway set');
    title.textContent = 'Studi Aurora';
    byId('guide-title').textContent = 'Breakaway set';
    byId('set-guide').hidden = false;
    byId('set-reset').hidden = false;
    byId('set-reset').onclick = () => go(takeStart);
    for (const button of menu.querySelectorAll<HTMLButtonElement>('#set-guide button'))
      button.onclick = () => { takeStart = button.value; go(takeStart); };
    resume.textContent = 'Resume take';
  } else if (country) {
    document.documentElement.dataset.country = '';
    view.setAttribute('aria-label', 'Explore the Campagna Romana on horseback or on foot');
    hud.querySelector('header use')!.setAttribute('href', '#horseshoe');
    district.textContent = 'Campagna Romana';
    byId('guide-title').textContent = 'Horseback riding';
    byId('walk-credit').textContent = 'Fictional riding trails. Shared artwork:';
    byId('country-guide').hidden = false;
    byId('stable-reset').onclick = () => go('horse');
    brake.textContent = 'Stop';
    resume.textContent = 'Return to the trail';
  }

  function clear() {
    keys.clear();
    controller.clear();
    setCrouch(false);
    jump = toggle = braking = attacking = restart = false;
    streetAction = 0;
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
    garage.hidden = arcade.hidden = !showRome || !bike || !!trip?.aboard || railArea(xNow);
    if (!bike || !selected) return;
    const car = !!bike.car?.driving || !!bike.car?.busy;
    explore.setAttribute('aria-pressed', String(!bike.arcade));
    brawl.setAttribute('aria-pressed', String(bike.arcade?.zombies === false));
    zombies.setAttribute('aria-pressed', String(!!bike.arcade?.zombies));
    explore.disabled = brawl.disabled = zombies.disabled = !!bike.car?.busy;
    for (const { button, kind } of garageButtons) {
      button.setAttribute('aria-pressed', String(kind === selected));
      button.disabled = bike.riding || car;
    }
    bring.hidden = bike.riding || car || bike.canMount;
    bring.textContent = `Bring ${bikes[selected].name}`;
    bikeStatus.textContent = car ? 'Exit the car to choose a bike.' : bike.riding ? 'Park to change bikes.' :
      bike.canMount ? 'Ready to ride' : '';
  }
  function region(rome: boolean) {
    showRome = rome;
    nearby = false;
    vaticanTab.setAttribute('aria-pressed', String(!rome));
    romeTab.setAttribute('aria-pressed', String(rome));
    byId('vatican-map').hidden = byId('stops').hidden = rome;
    byId('rome-map').hidden = byId('rome-stops').hidden = transport.hidden = transitTab.hidden = !rome;
    byId('guide-title').textContent = rome ? 'Rome' : 'Vatican City';
    byId('ride-help').hidden = byId('ride-touch').hidden = !rome;
    showGps();
    showBikes(bike?.kind);
    if (rome) void showPlan();
    marker.style.display = inRome(zNow) ? 'none' : '';
    level.hidden = inRome(zNow);
    note.textContent = rome && trip?.description ? `${trip.now} · ${trip.description}. ${trip.hint}` :
      rome === inRome(zNow) && area ? area.note : rome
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
    if (!excursion) region(inRome(zNow));
    if (country) country.drawMap(byId<HTMLCanvasElement>('trail-map'), xNow, zNow, heading);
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
  const targets = new Map<string, Destination>();
  function addTarget(id: string, name: string) {
    const pose = views.find(p => p.id === id);
    if (!pose) throw new Error(`Missing GPS destination: ${id}`);
    targets.set(id, { name, point: [pose.eye[0], pose.eye[2]] });
    destination.add(new Option(name, id));
  }
  addTarget('avenue', 'Via della Conciliazione · midpoint');
  addTarget('pia-pia', 'Piazza Pia');
  for (const stop of city.stops) addTarget(stop.id, stop.name);
  addTarget('bus', 'Sassia · Bus 40');
  addTarget('termini-bus', 'Roma Termini');
  addTarget('metro-entrance', 'Colosseo · Metro B');
  addTarget('cavour-entrance', 'Cavour · Metro B');
  const drivingToSelection = () => guidance.auto && targets.get(destination.value) === guidance.goal;
  function showGps() {
    gpsPanel.hidden = !showRome || !guidance.available;
    if (gpsPanel.hidden) return;
    drive.disabled = !guidance.canDrive;
    drive.textContent = drivingToSelection() ? 'Take over' : 'Self-drive';
    gpsClear.disabled = !guidance.goal;
    gpsStatus.textContent = guidance.hint || guidance.message || (guidance.canDrive
      ? 'Choose Directions or Self-drive (K).' : 'Ride a bike or drive a car in Explore to use self-drive.');
  }
  function openGps() {
    if (!guidance.available) return;
    showGuide();
    if (!menu.open) return;
    if (!showRome) region(true);
    gpsPanel.scrollIntoView({ block: 'nearest' });
    destination.focus({ preventScroll: true });
  }
  function startRoute(auto: boolean) {
    const goal = targets.get(destination.value);
    if (!goal) return;
    if (auto && drivingToSelection()) guidance.stop();
    else if (!guidance.plan(goal, auto)) {
      showGps();
      void showPlan();
      return;
    }
    if (menu.open) closeGuide();
    else view.focus({ preventScroll: true });
  }
  function togglePilot() {
    if (!guidance.goal) { openGps(); return; }
    if (guidance.auto) guidance.stop();
    else if (!guidance.plan(guidance.goal, true)) { openGps(); return; }
    view.focus({ preventScroll: true });
  }
  function cancelRoute() {
    guidance.clear();
    targets.delete('pin');
    destination.querySelector('[value="pin"]')?.remove();
  }
  gpsOpen.onclick = openGps;
  gpsToggle.onclick = togglePilot;
  destination.onchange = showGps;
  guideMe.onclick = () => startRoute(false);
  drive.onclick = () => startRoute(true);
  gpsClear.onclick = () => { cancelRoute(); showGps(); void showPlan(); };
  plan.onclick = event => {
    if (!guidance.available) return;
    const point = atlas?.pin(event.clientX, event.clientY);
    if (!point) return;
    if (!targets.has('pin')) destination.add(new Option('Map pin', 'pin'));
    const target = { name: 'Map pin', point };
    targets.set('pin', target);
    destination.value = 'pin';
    guidance.plan(target);
    showGps();
    void showPlan();
    gpsPanel.scrollIntoView({ block: 'nearest' });
  };
  function showPhotos() {
    if (photos.open || !loading.hidden || !area || railArea(xNow) || trip?.aboard) return;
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
    if (!bike || trip?.aboard || railArea(xNow) || bike.riding || bike.canMount || bike.car?.driving || bike.car?.busy) return;
    if (menu.open) closeGuide();
    noticeUntil = bringScooter() ? 0 : performance.now() + 4000;
  }
  function toggleRide() {
    const mount = country?.horse ?? bike;
    if (!mount || bike?.car?.driving || bike?.car?.busy || !(mount.canMount || mount.canDismount)) return;
    setCrouch(false);
    toggle = true;
    view.focus({ preventScroll: true });
  }
  bring.onclick = bringHere;
  bindPress(ride, toggleRide);
  function gameMode(mode: number) {
    if (!bike || trip?.aboard || railArea(xNow) || bike.car?.busy) return;
    if (menu.open) closeGuide();
    streetAction |= mode;
    if (mode === streetKeys.brawl && !bike.arcade && perspective.mode === 'first') cycleCamera();
    view.focus({ preventScroll: true });
  }
  explore.onclick = () => gameMode(streetKeys.explore);
  brawl.onclick = () => gameMode(streetKeys.brawl);
  zombies.onclick = () => gameMode(streetKeys.zombies);
  function handleCar() {
    if (!bike?.car || bike.car.busy || bike.riding) return;
    if (bike.car.occupied && !bike.arcade) return gameMode(streetKeys.brawl);
    if (bike.car.available) {
      setCrouch(false);
      streetAction |= streetKeys.car;
    }
    view.focus({ preventScroll: true });
  }
  bindPress(take, handleCar);
  attack.onpointerdown = event => {
    event.preventDefault();
    restart = bike?.arcade?.result !== 'playing';
    if (restart) return;
    attack.setPointerCapture(event.pointerId);
    streetAction |= streetKeys.attack;
    attacking = true;
  };
  attack.onlostpointercapture = () => { attacking = false; };
  attack.onclick = event => {
    if ((restart || event.detail === 0) && bike?.arcade && bike.arcade.result !== 'playing')
      gameMode(bike.arcade.zombies ? streetKeys.zombies : streetKeys.brawl);
    else if (event.detail === 0) streetAction |= streetKeys.attack;
    restart = false;
  };
  brake.onpointerdown = event => {
    event.preventDefault();
    view.focus({ preventScroll: true });
    brake.setPointerCapture(event.pointerId);
    braking = jump = true;
  };
  brake.onlostpointercapture = () => { braking = false; };
  function updateHorse(trail: Country) {
    const horse = trail.horse;
    const action = horse.riding ? 'Dismount' : 'Mount';
    if (rideLabel.textContent !== action) rideLabel.textContent = action;
    ride.hidden = !(horse.canMount || horse.canDismount);
    vehicle.hidden = !horse.riding && ride.hidden;
    hud.toggleAttribute('data-riding', horse.riding);
    speedometer.hidden = brake.hidden = !horse.riding;
    const speed = `${horse.gait} · ${Math.round(3.6 * Math.abs(horse.speed))} km/h`;
    if (speedometer.textContent !== speed) speedometer.textContent = speed;
    speedometer.toggleAttribute('data-braking', horse.braking);
    drift.hidden = !horse.riding || horse.mud < .15;
    const grip = Math.abs(horse.slip) > .65 ? 'Sliding' : 'Mud';
    if (drift.textContent !== grip) drift.textContent = grip;
    const label = trail.locationName(xNow, zNow), text = trail.ridingHint(horse, xNow, zNow, heading, touch, controller.active);
    if (title.textContent !== label) title.textContent = label;
    if (hint.textContent !== text) hint.textContent = text;
  }
  function updateRide(next?: Ride) {
    const changeCamera = outbreakOnFoot(next) !== outbreakOnFoot(bike);
    bike = next;
    if (changeCamera) cameraLabel();
    const { car, arcade } = bike ?? {};
    const mount = car?.driving ? car : bike?.riding ? bike : undefined;
    const riding = !!mount;
    const challenge = car?.occupied && !arcade;
    const duel = arcade?.actors.find(actor => actor.id < 0 && actor.stamina > 0);
    ride.hidden = !!car?.driving || !!car?.busy || !(bike?.canMount || bike?.canDismount);
    take.hidden = !car || car.busy || !(car.available || challenge);
    const model = car?.kind === 'beetle' ? 'Beetle' : car?.kind === 'microbus' ? 'Microbus' : 'car';
    const label = challenge ? 'Street brawl' : car?.driving ? `Exit ${model}` : car?.occupied ? 'Pull driver out' : `Enter ${model}`;
    if (takeLabel.textContent !== label) takeLabel.textContent = label;
    vehicle.hidden = !riding && ride.hidden && take.hidden;
    hud.toggleAttribute('data-riding', riding);
    speedometer.hidden = brake.hidden = !riding;
    condition.hidden = !mount;
    drift.hidden = !mount?.drifting;
    const action = riding ? 'Park' : bike ? `Ride ${bikes[bike.kind].name}` : '';
    if (rideLabel.textContent !== action) rideLabel.textContent = action;
    encounter.hidden = !arcade;
    if (arcade) {
      const done = arcade.result !== 'playing';
      const game = arcade.zombies ? `Cured ${arcade.cleared}/${arcade.total}` : duel ?
        `Rival · ${duel.stamina}/3` : arcade.cleared ? `Bouts won · ${arcade.cleared}` : 'Street brawl';
      const text = { playing: game, clear: 'Crowd cured!', dazed: 'Out of stamina', 'no-room': 'Find an open street' }[arcade.result];
      if (round.textContent !== text) round.textContent = text;
      if (hearts.value !== arcade.hearts) hearts.value = arcade.hearts;
      const verb = done ? 'Play again' : riding ? 'Pulse' : 'Punch';
      attack.hidden = !!car?.busy || !done && riding && !arcade.zombies;
      if (attack.textContent !== verb) attack.textContent = verb;
      encounter.toggleAttribute('data-stun', arcade.stun > 0);
    }
    if (!mount) return;
    const health = Math.round(100 * (1 - (mount.damage?.damage ?? 0)));
    const state = mount.damage?.wreckTick ? 'Wrecked' : `Body ${Math.max(1, health)}%`;
    if (condition.textContent !== state) condition.textContent = state;
    condition.toggleAttribute('data-critical', health < 35);
    if (mount.drifting) {
      const angle = Math.asin(Math.min(1, Math.abs(mount.slip / mount.speed))) * 180 / Math.PI;
      const text = `Drift ${Math.round(angle)}°`;
      if (drift.textContent !== text) drift.textContent = text;
    }
    const value = `${mount.speed < 0 ? 'R ' : ''}${Math.round(Math.abs(mount.speed) * 3.6)} km/h`;
    if (speedometer.textContent !== value) speedometer.textContent = value;
    speedometer.toggleAttribute('data-braking', mount.braking);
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
  for (const button of document.querySelectorAll<HTMLButtonElement>('#inside button, #stations button'))
    button.onclick = () => go(button.value);

  const day = byId<HTMLInputElement>('service-date'), time = byId<HTMLInputElement>('service-time');
  const query = new URLSearchParams(location.search);
  const rain = byId<HTMLButtonElement>('rain');
  let rainy = query.get('weather') === 'rain';
  rain.setAttribute('aria-pressed', String(rainy));
  rain.onclick = () => {
    rainy = !rainy;
    rain.setAttribute('aria-pressed', String(rainy));
    const url = new URL(location.href);
    if (rainy) url.searchParams.set('weather', 'rain');
    else url.searchParams.delete('weather');
    history.replaceState(history.state, '', url);
  };
  day.value = query.get('service') ?? day.defaultValue;
  time.value = query.get('time') ?? time.defaultValue;
  byId<HTMLFormElement>('timetable').onsubmit = event => {
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set('service', day.value);
    url.searchParams.set('time', time.value);
    if (!inRome(zNow)) url.hash = 'bus';
    location.assign(url);
  };
  function showTransport() {
    if (!menu.open) showGuide();
    transport.scrollIntoView({ block: 'center' });
    transport.querySelector('button')!.focus({ preventScroll: true });
  }
  transitTab.onclick = showTransport;
  function connect(i: number) {
    if (i === 0 && !trip?.actions.length && inRome(zNow)) {
      showTransport();
      return;
    }
    if (!trip?.actions[i]) return;
    setCrouch(false);
    streetAction |= transitKeys[i];
    view.focus({ preventScroll: true });
  }
  trainButtons.forEach((button, i) => bindPress(button, () => connect(i)));
  function timetable(next?: Journey) {
    const change = !!trip?.aboard !== !!next?.aboard;
    trip = next;
    if (change) cameraLabel();
    const active = !!next?.actions.length;
    commute.hidden = !active;
    hud.toggleAttribute('data-passenger', !!next?.aboard);
    hud.toggleAttribute('data-rail', railArea(xNow));
    byId('photo-open').hidden = !!next?.aboard || railArea(xNow);
    if (!next || !active) return;
    if (clock.textContent !== next.now) clock.textContent = next.now;
    if (departure.textContent !== next.description) departure.textContent = next.description;
    trainButtons.forEach((button, i) => {
      const text = next.actions[i];
      button.hidden = !text;
      const label = button.querySelector('span')!;
      if (text && label.textContent !== text) label.textContent = text;
    });
  }

  const look = byId('look');
  byId<HTMLAnchorElement>('credits').href = credits;
  byId<HTMLAnchorElement>('basilica-credits').href = basilicaCredits;
  byId<HTMLAnchorElement>('map-credits').href = mapCredits;
  byId<HTMLAnchorElement>('rome-credits').href = romeCredits;
  byId<HTMLAnchorElement>('pantheon-credits').href = pantheonCredits;
  byId<HTMLAnchorElement>('forum-credits').href = forumCredits;
  byId<HTMLAnchorElement>('atac-credits').href = atacCredits;
  byId<HTMLAnchorElement>('map-data').href = planUrl;
  byId<HTMLAnchorElement>('express-data').href = expressData;
  byId<HTMLAnchorElement>('express-land').href = expressLand;
  function capture() {
    if (!view.requestPointerLock) return;
    const failed = () => { look.textContent = 'Drag or use arrows to look'; };
    try { Promise.resolve(view.requestPointerLock()).catch(failed); }
    catch (error) { console.warn('Pointer lock is unavailable.', error); failed(); }
  }
  guide.addEventListener('click', showGuide);
  byId('photo-open').addEventListener('click', showPhotos);
  bindPress(magnify, toggleLens);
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
    if (code === 'KeyK' && !event.repeat && menu.open && !gpsPanel.hidden && guidance.canDrive &&
        !(event.target instanceof HTMLInputElement)) {
      event.preventDefault();
      return startRoute(true);
    }
    if (event.target instanceof HTMLInputElement || (event.target instanceof HTMLSelectElement && code !== 'Escape')) return;
    if (!excursion && code === 'KeyP' && !event.repeat) {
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
    if (!excursion && !event.repeat && /^Digit[1-9]$/.test(code)) {
      go((event.shiftKey ? city.stops : stops)[Number(code.at(-1)) - 1].id);
      return;
    }
    if (code === 'KeyT' && !event.repeat && menu.open && showRome) return showTransport();
    if (code === 'KeyJ' && !event.repeat && guidance.available) return openGps();
    if (menu.open || event.target instanceof HTMLButtonElement) return;
    if (code === 'KeyK' && !event.repeat && guidance.canDrive) return togglePilot();
    const connection = ['KeyT', 'KeyY', 'KeyU'].indexOf(code);
    if (!excursion && !event.repeat && connection >= 0) connect(connection);
    if (!event.repeat && (code === 'KeyF' || code === 'KeyE')) {
      if (country && code === 'KeyE') toggleRide();
      else if (bike?.riding || bike?.canMount && !bike.car?.driving && (code === 'KeyE' || !bike.car)) toggleRide();
      else handleCar();
    }
    if (!excursion && !event.repeat && code === 'KeyG') gameMode(streetKeys.brawl);
    if (!excursion && !event.repeat && code === 'KeyN') gameMode(streetKeys.zombies);
    if (!excursion && !event.repeat && code === 'KeyV') bringHere();
    if (!event.repeat && code === 'KeyB') cycleCamera();
    if (movement.has(code)) {
      event.preventDefault();
      if (!event.repeat && code === 'Space') jump = true;
      if (!event.repeat && code === 'KeyQ' && bike?.arcade) streetAction |= streetKeys.attack;
      keys.add(code);
    } else if (!event.repeat) {
      if (code === 'KeyR') go(country ? 'horse' : lot ? takeStart : inRome(zNow) ? 'via' : 'square');
      if (code === 'KeyM') motion.toggleReduced();
      if (code === 'KeyH') hud.hidden = hide = !hide;
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  view.addEventListener('click', event => {
    if (!menu.open && !locked && event.pointerType === 'mouse') capture();
  });
  view.addEventListener('mousedown', event => {
    if (locked && event.button === 0 && bike?.arcade) {
      attacking = true;
      streetAction |= streetKeys.attack;
    }
  });
  window.addEventListener('mouseup', event => { if (event.button === 0) attacking = false; });
  window.addEventListener('mousemove', event => {
    if (!locked || menu.open || !loading.hidden) return;
    yaw += event.movementX * .0019;
    pitch -= event.movementY * .0019;
  });
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b));
  const ahead = () => gestures.forward ?? (axis('KeyW', 'KeyS') || controller.state.forward);
  const caps = [...hud.querySelectorAll('button kbd')].map(el => ({ el, key: el.textContent }));
  const padLabels: Record<string, string> = {
    Esc: 'Start', B: 'R3', E: 'X', F: 'Y', J: 'LB', T: 'D-left', Y: 'D-up', U: 'D-right',
  };
  let showingPad = false;
  function poll() {
    if (!loading.hidden) return;
    const { pressed, lost } = controller.poll();
    if (showingPad !== controller.active) {
      showingPad = controller.active;
      for (const { el, key } of caps) el.textContent = showingPad ? padLabels[key] ?? key : key;
      cameraLabel();
    }
    if (photos.open) return gamepadMenu(gallery, pressed, () => gallery.close());
    if (menu.open) return gamepadMenu(menu, pressed, closeGuide);
    if (lost || pressed & pad.start) return showGuide();
    if (!pressed) return;
    if (pressed & pad.rs) cycleCamera();
    if (pressed & pad.a) jump = true;
    if (pressed & pad.x) toggleRide();
    if (pressed & pad.y) handleCar();
    if (pressed & pad.rb && bike?.arcade && bike.arcade.result !== 'playing')
      gameMode(bike.arcade.zombies ? streetKeys.zombies : streetKeys.brawl);
    if (excursion) return;
    if (pressed & pad.view) return showPhotos();
    if (pressed & pad.lb) return openGps();
    if (pressed & pad.down && guidance.canDrive) return togglePilot();
    if (pressed & pad.left) connect(0);
    if (pressed & pad.up) connect(1);
    if (pressed & pad.right) connect(2);
  }
  return {
    motion, clear, cancelRoute, poll,
    get rainy() { return rainy; },
    get zoom() { return zoomActive(); },
    input(dt: number) {
      const speed = zoomActive() ? .42 : 1;
      const gamepad = controller.state;
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || gestures.sprint || gamepad.held & pad.rt;
      const duck = touchCrouch || keys.has('KeyC') || gamepad.held & pad.b;
      const mounted = country?.horse.riding || bike?.riding || bike?.car?.driving;
      const stop = jump || mounted && (braking || keys.has('Space') || gamepad.held & pad.a);
      const strafe = gestures.strafe ?? (axis('KeyD', 'KeyA') || gamepad.right), forward = ahead();
      // Let a diagonal thumb drag reach full lock and throttle together.
      const extent = Math.max(Math.abs(strafe), Math.abs(forward));
      const analog = gestures.strafe !== undefined || gamepad.right || gamepad.forward;
      const stick = mounted && analog && extent ? Math.min(1, Math.hypot(strafe, forward)) : 0;
      const punch = bike?.arcade && (attacking || keys.has('KeyQ') || gamepad.held & pad.rb);
      const buttons = (run ? 32 : 0) | (duck ? 16 : 0) | (stop ? 8 : 0) | (toggle ? 64 : 0)
        | streetAction | (punch ? streetKeys.attack : 0);
      const input = [
        stick ? strafe / extent * stick : strafe, stick ? forward / extent * stick : forward,
        speed * (yaw + (axis('ArrowRight', 'ArrowLeft') * 1.35 + gamepad.yaw * 2.45) * dt),
        speed * (pitch + (axis('ArrowUp', 'ArrowDown') * 1.12 + gamepad.pitch * 1.65) * dt), buttons,
      ] as const;
      yaw = pitch = 0;
      streetAction = 0;
      jump = toggle = false;
      return input;
    },
    update(x: number, y: number, z: number, yaw: number, detail: string, town: Town | undefined, ride: Ride | undefined,
      transit: Journey | undefined, tick: number, navigate?: ReturnType<typeof createNavigation>) {
      xNow = x; zNow = z;
      heading = ride?.car?.driving ? ride.car.yaw : ride?.riding ? ride.yaw : yaw;
      hud.toggleAttribute('data-external', perspective.avatarVisible);
      if (country) return updateHorse(country);
      timetable(transit);
      updateRide(trip?.aboard || railArea(x) ? undefined : ride);
      if (lot) {
        if (!ride) throw new Error('The backlot requires a vehicle scene.');
        const text = lot.hint(ride);
        if (hint.textContent !== text) hint.textContent = text;
        if (district.textContent !== lot.counter) district.textContent = lot.counter;
        return;
      }
      const ready = guidance.available;
      guidance.update(x, z, yaw, tick, bike, bike ? navigate : undefined);
      gpsOpen.hidden = !guidance.available;
      gpsToggle.hidden = !guidance.goal || !guidance.canDrive;
      const action = guidance.auto ? 'Take over' : 'Self-drive';
      if (gpsToggle.textContent !== action) gpsToggle.textContent = action;
      if (menu.open && ready !== guidance.available) showGps();
      const current = place(x, y, z);
      const rome = inRome(z);
      locator.hidden = !rome || railArea(x);
      if (area !== current) {
        area = current;
        district.textContent = rome ? 'Rome' : 'Vatican City';
        note.textContent = area.note;
        choices.forEach(({ button, stop }) => {
          if (area === stop) button.setAttribute('aria-current', 'location');
          else button.removeAttribute('aria-current');
        });
      }
      if (!town && !menu.open) atlas = undefined;
      const streetName = town && !railArea(x) ? map(town).update(x, z, heading, area) : positionLabel(area, x, y, z);
      const label = trip?.name ?? castleLevel(x, y - floor.street, z) ?? streetName;
      if (title.textContent !== label) title.textContent = label;
      const forward = ahead();
      const { car, arcade } = bike ?? {};
      const mounted = car?.driving ? car : bike?.riding ? bike : undefined;
      const rival = arcade?.actors.some(person => person.id < 0 && person.stamina > 0);
      const wreck = bike && [...bike.damageById.values()].find(d => d.wreckTick &&
        (Math.hypot(x - d.hitX, z - d.hitZ) < 8 && tick - d.wreckTick < ignitionDelay + 300 || d === mounted?.damage));
      const instruction = wreck ? 'Vehicle wrecked. Step clear. Restart with R or choose a Guide stop.'
        : mounted?.damage && tick - mounted.damage.hitTick < 114
        ? `Impact · ${mounted.damage.side} damaged${mounted.damage.damage > .5 ? ' · engine losing power' : ''}`
        : mounted && z < scooter.minZ + 4 && (Math.cos(mounted.yaw) > 0 || forward < -.15)
        ? 'Stop and park here. Continue into St. Peter’s Square on foot.'
        : bike && performance.now() < noticeUntil ? 'No room for your bike here. Try a clear street.'
        : guidance.auto ? guidance.hint
        : car?.driving && !car.speed && !car.available ? 'Move to an open spot with space on the driver’s side.'
        : car?.phase === 'entering' ? 'Getting in...'
        : car?.phase === 'exiting' ? 'Getting out...'
        : car?.phase === 'pulling' ? 'Challenging the driver...'
        : arcade && arcade.result !== 'playing' ? 'Play again, or choose Explore in the Guide to end the round.'
        : arcade?.zombies ? zombieHint(arcade.actors, x, z, yaw, !!mounted)
        : rival ? 'Face the driver and punch. Step out of reach to dodge.'
        : car?.occupied ? arcade ? 'Pull the driver out and win the bout to take the car.' : 'Switch on Street brawl to challenge this driver.'
        : arcade && !mounted ? car?.available ? 'The car is yours. Get in at the driver’s door.' : 'Find an occupied car and approach the driver’s door.'
        : bike?.riding && bike.speed === 0 && !bike.canDismount ? 'Move to an open spot to park.' : '';
      const text = instruction || trip?.hint || detail || guidance.hint ||
        (zoomActive() || railArea(x) ? '' : directions(area, x, y, z, yaw, forward < -.15));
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
