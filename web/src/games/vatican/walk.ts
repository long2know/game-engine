import * as THREE from 'three';
import { createBodyMotion } from '../../body-motion';
import { createWebGL, fitViewport, startManaged, warmViewports, webGLContextLost } from '../../engine/browser-host';
import { activeTitle, titleAssetBase } from '../../hosting/title-entry';
import type { Pose, ReplayFile } from '../../scene';
import { poseFields } from '../../world-snapshot';
import { addSky, presentation, softwareRasterizer } from './air';
import { createStudio, magnifier } from './art';
import type { Backlot } from './backlot';
import { byId, controls } from './controls';
import type { PilotBridge } from './rome/gps';
import { followSun, illuminate } from './daylight';
import { address, buildDistrict, districts, poseDistrict, releaseDistrict, type District, type Scenery } from './districts';
import { createPerspective, riseLens, type PerspectiveMode } from './perspective';
import { photographViewer } from './photographs';
import { buildPiazza } from './piazza';
import { prepareCollision, type Preparation } from './prepare-collision';
import { isOutbreak, outbreakOnFoot, readRide, type Bike, type Ride } from './ride';
import { buildBodycamHands } from './rome/bodycam-hands';
import type { Country } from './rome/country';
import { grade, settlement } from './rome/grade';
import { castel, sheltered } from './rome/sites';
import { journey, type Journey } from './rome/transit/journey';
import { railArea } from './rome/transit/layout';
import { destinations, districtAt, level, piazzaExit, place, portico } from './route';
import { tourSound } from './sound';
import { streetBudget, warmStreet } from './streaming';
import { loadCommonSurfaces } from './surfaces';
import { visitors } from './visitors';
import './walk.css';

interface WalkBridge extends Preparation, PilotBridge {
  Load(json: string): void;
  Frame(elapsed: number, x: number, z: number, yaw: number, pitch: number, buttons: number): number[];
  Traffic(): number[];
  Horse(): number[];
  Transit(): number[];
  Driving(): number[];
  Condition(): number[];
  Fractures(): number[];
  Encounter(): number[];
  Pause(paused: boolean): void;
  Visit(pose: string): void;
  ParkScooter(x: number, z: number, yaw: number): boolean;
  SelectBike(kind: Bike): boolean;
  Bike(): Bike;
  LoadReplay(json: string): void;
}

function snapshot(state: number[], ride?: Ride, trip?: Journey, lot?: Backlot, country?: Country) {
  return {
    tick: state[0], x: state[6], y: state[7], z: state[8], yaw: state[9], pitch: state[10],
    area: lot ? 'backlot' : country ? 'country' : place(state[6], state[7], state[8]).id, grounded: state[poseFields.grounded] === 1,
    paused: state[12] === 1, sprinting: state[poseFields.sprinting] === 1,
    scooter: ride, car: ride?.car, arcade: ride?.arcade, transit: trip,
    horse: country?.horse, hoofbeats: country?.marks.beats, spray: country?.marks.spray,
    fractures: lot && Object.fromEntries(lot.hits),
  };
}

interface TourReview {
  snapshot(): ReturnType<typeof snapshot>;
  setCamera(mode: PerspectiveMode): void;
  street(): { camera: PerspectiveMode; eye: number[]; avatar: boolean; visitors: number; cars: readonly number[] };
  identify(): string;
  visit(pose: string): Promise<void>;
  pause(value: boolean): void;
  playReplay(input: ReplayFile & { bike?: Bike }): Promise<ReturnType<typeof snapshot>>;
}

declare global {
  interface Window { vatican?: TourReview }
}

const params = new URLSearchParams(location.search);
const review = params.get('review') === '1';
const high = params.get('preset') !== 'Low' && (review || params.has('preset') || !matchMedia('(pointer: coarse)').matches);
const loading = byId('loading'), status = byId('status');
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const idle = [0, 0, 0, 0, 0] as const;
const noCars: readonly number[] = [];
const fov = 63;
let failed = false;

async function progress(message: string) {
  status.textContent = message;
  await nextFrame();
}

function heading(id: District) {
  loading.querySelector('h1')!.textContent = districts[id].name;
  loading.querySelector('.small')!.textContent = id === 'rome' ? 'A walk through the Eternal City' : 'A walk in Rome';
}

function showError(error: unknown) {
  console.error(error);
  if (failed) return;
  failed = true;
  loading.hidden = false;
  loading.dataset.error = '';
  status.textContent = error instanceof Error ? error.message : 'The walk could not start. Reload to retry.';
  if (loading.hasAttribute('data-crossing')) {
    const back = document.createElement('button');
    back.textContent = `Reopen ${document.documentElement.dataset.district === 'rome' ? 'Rome' : 'Vatican City'}`;
    back.onclick = () => location.reload();
    loading.append(back);
  }
  byId('hud').hidden = true;
  byId<HTMLDialogElement>('photographs').close();
  byId<HTMLDialogElement>('menu').close();
  if (document.pointerLockElement) document.exitPointerLock();
}

async function start() {
  const entry = activeTitle();
  if (entry !== 'rome' && entry !== 'vatican') throw new Error('Unknown walk entry.');
  const mode = entry === 'rome' ? params.get('demo') : null;
  const demo = mode === 'backlot' ? await import('./backlot') : undefined;
  const trails = mode === 'horse' ? await import('./rome/country') : undefined;
  const special = demo ?? trails;
  const arrival = (special?.starts ?? destinations).find(stop => stop.id === location.hash.slice(1));
  const initial = arrival ? districtAt(arrival.eye[2]) : entry;
  heading(initial);
  if (demo) {
    document.title = 'Studi Aurora | Breakaway set';
    loading.querySelector('h1')!.textContent = 'Studi Aurora';
    loading.querySelector('.small')!.textContent = 'Breakaway set';
    status.textContent = 'Preparing the backlot...';
  } else if (trails) {
    document.title = 'Campagna Romana | Horseback riding';
    loading.querySelector('h1')!.textContent = 'Campagna Romana';
    loading.querySelector('.small')!.textContent = 'Horseback riding';
    status.textContent = 'Opening the bridleways...';
  }
  const view = byId<HTMLCanvasElement>('view');
  // Keep lettering and facial detail at one sample per CSS pixel up to
  // 720p. Large Low views keep the reduced fill budget.
  const scale = Math.min(1, Math.max(.82, 960 / Math.sqrt(view.clientWidth * view.clientHeight)));
  const renderer = createWebGL(view, high, high ? 1 : scale, .97);
  const software = !high && softwareRasterizer(renderer);
  if (software) renderer.setPixelRatio(.73);
  const sound = tourSound(byId<HTMLButtonElement>('sound'), demo?.backlotSound, trails?.chorus);
  let replay: { resolve: (end: ReturnType<typeof snapshot>) => void; reject: (error: unknown) => void } | undefined;
  function fail(error: unknown) {
    replay?.reject(error);
    sound.pause(true);
    showError(error);
  }
  view.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    fail(new Error(webGLContextLost));
  });
  const camera = new THREE.PerspectiveCamera(fov, 1, .085, 790);
  camera.rotation.order = 'YXZ';
  fitViewport(view, renderer, camera);
  const scene = new THREE.Scene(), world = new THREE.Group();
  const { studio, objects } = createStudio(high);
  const perspective = createPerspective(studio.root);
  scene.add(world);
  world.add(studio.root);
  const [{ BrowserBridge: bridge }, surfaces] = await Promise.all([
    startManaged<{ BrowserBridge: WalkBridge }>(titleAssetBase(), 'Browser.dll'), loadCommonSurfaces(high),
  ]);
  const fountains = special ? undefined : await buildPiazza(studio, surfaces);
  const floatingPoint = !software && renderer.extensions.has('EXT_color_buffer_float');
  const hdr = high && floatingPoint;
  const load = (id: District, pause?: () => Promise<void>) =>
    buildDistrict(id, surfaces, objects, camera, high, floatingPoint, pause ?? progress, pause);
  const lot = await demo?.buildBacklot(surfaces, high, hdr);
  const country = await trails?.buildCountry(surfaces, high);
  if (special) perspective.mode = 'chase';
  let current = country?.scenery ?? lot?.scenery ?? await load(initial), previous: Scenery | undefined;
  world.add(current.root);
  bridge.Load(current.collision);
  current.collision = '';
  if (arrival) bridge.Visit(arrival.id);
  const people = visitors(scene, high, country ? undefined : surfaces.crowd);
  const hands = country ? undefined : buildBodycamHands(scene, high);
  let visitorCount = 0, cars: readonly number[] = [];
  const { sun, light, setHorizon, weather, setWeather } = illuminate(scene, high, surfaces);
  addSky(scene, weather);
  setHorizon(current.horizon);
  const sunlight = followSun(sun, renderer);
  if (trails) {
    scene.fog = new THREE.FogExp2(0x94adc7, .00216);
    sun.color.setRGB(1, .789, .548);
    sun.intensity = 5.84;
    weather.lightDirection.value = new THREE.Vector3(-.51, .364, -.81).normalize();
    sunlight(new THREE.Vector3(...trails.starts[0].eye), weather.lightDirection.value);
  }
  const draw = presentation(renderer, scene, camera, sun, hdr, weather, world, floatingPoint);
  const identify = magnifier(world);
  const warm = (district: Scenery, poses: (Pose | null)[]) => warmViewports(renderer, scene, camera, poses.map(pose => () => {
    if (pose) {
      camera.position.set(...pose.eye);
      camera.rotation.set(pose.pitch, -pose.yaw, 0);
    }
    district.update?.(camera, 0);
  }), draw);
  renderer.shadowMap.needsUpdate = true;
  await warm(current, special?.starts ?? districts[initial].warm);
  if (failed) return;
  if (initial !== entry) address(initial, arrival?.id);
  const body = createBodyMotion();
  let state = bridge.Frame(0, ...idle), last: number | undefined;
  let trip: Journey | undefined;
  function vehicles() {
    country?.sync(bridge.Horse());
    if (lot?.sync(bridge.Fractures())) renderer.shadowMap.needsUpdate = true;
    trip = current.transit && journey(current.transit.network, bridge.Transit());
    const traffic = current.traffic;
    cars = traffic ? bridge.Traffic() : noCars;
    if (!traffic) return;
    const pose = readRide(state, bridge.Bike(), bridge.Driving(), cars, bridge.Encounter(), traffic.info, bridge.Condition());
    traffic.sync(cars, pose);
    return pose;
  }
  let ride = vehicles();
  let changing = false;
  let approaching: Promise<void> | undefined, expanding: Promise<void> | undefined;
  const yieldWork = streetBudget();
  async function prepare(next: Scenery) {
    next.root.traverse(light);
    await Promise.all([
      prepareCollision(bridge, next.collision, yieldWork, next.town?.terrain),
      warmStreet(renderer, scene, camera, next, hdr, yieldWork),
    ]);
    next.collision = '';
  }
  async function finishCity(avenue: Scenery, beyond: NonNullable<Scenery['beyond']>) {
    const city = await beyond.build();
    await prepare(city);
    await yieldWork();
    const active = current === avenue;
    bridge.AddScenery(active);
    if (active) world.remove(avenue.root);
    avenue.root.remove(beyond.vista);
    releaseDistrict({ root: beyond.vista }, surfaces);
    // A fresh root invalidates the chase camera's cached obstacle index.
    avenue.root = new THREE.Group().add(avenue.root, city.root);
    avenue.update = city.update;
    avenue.people = city.people;
    avenue.canPark = city.canPark;
    avenue.transit = city.transit;
    avenue.navigate = city.navigate;
    avenue.beyond = undefined;
    if (active) {
      world.add(avenue.root);
      perspective.reset();
      renderer.shadowMap.needsUpdate = true;
    }
  }
  async function approach() {
    const avenue = await load('rome', yieldWork);
    await prepare(avenue);
    bridge.KeepNeighbour();
    previous = avenue;
    if (avenue.beyond) {
      expanding = finishCity(avenue, avenue.beyond).finally(() => { expanding = undefined; });
      void expanding.catch(fail);
    }
  }
  async function change(id: District, onFoot: boolean) {
    if (changing) throw new Error('A district is already opening.');
    changing = true;
    const extend = id === current.id, needCity = id === 'rome' && (!onFoot || extend);
    const wait = extend || !previous || (needCity && expanding);
    if (wait) {
      heading(id);
      loading.dataset.crossing = onFoot ? 'walk' : 'visit';
      loading.hidden = false;
      sound.pause(true);
      await progress(`Opening ${districts[id].name}...`);
      if (approaching) await approaching;
      if (needCity || !previous) await expanding;
    }
    if (!extend) {
      const next = previous ?? await load(id);
      world.remove(current.root);
      world.add(next.root);
      renderer.shadowMap.needsUpdate = true;
      if (!previous) {
        next.root.traverse(light);
        await Promise.all([
          warm(next, [onFoot ? null : districts[id].entrance]),
          prepareCollision(bridge, next.collision, yieldWork),
        ]);
        bridge.KeepNeighbour();
        next.collision = '';
      }
      if (failed) return;
      bridge.Activate(onFoot);
      previous = current;
      current = next;
      setHorizon(current.horizon);
      perspective.reset();
      if (onFoot) state = bridge.Frame(0, ...idle);
      if (onFoot || review) address(id);
    }
    if (wait) last = undefined;
    changing = false;
    if (!loading.hidden) {
      loading.hidden = true;
      delete loading.dataset.crossing;
      sound.pause(false);
    }
  }
  function resetInput() {
    body.reset();
    sound.reset();
    input?.clear();
    last = undefined;
  }
  function pause(value: boolean) {
    bridge.Pause(value);
    state = bridge.Frame(0, ...idle);
    ride = vehicles();
    resetInput();
    sound.pause(value);
  }
  async function visit(id: string) {
    if (replay) throw new Error('Finish the active walk before visiting another location.');
    const district = special ? 'rome' : poseDistrict(id);
    input?.cancelRoute();
    if (district !== current.id || current.beyond) await change(district, false);
    bridge.Visit(id);
    country?.reset();
    state = bridge.Frame(0, ...idle);
    ride = vehicles();
    perspective.reset();
    resetInput();
    if (!review) {
      if (special) history.replaceState(history.state, '', `#${id}`);
      else address(district, id);
    }
  }
  function bringScooter() {
    const x = state[6], z = state[8], yaw = state[9];
    if (!current.canPark?.(x, z)) return false;
    for (const angle of [.62, -.62, 0, 1.25, -1.25]) {
      const u = x + 1.77 * Math.sin(yaw + angle), v = z - 1.77 * Math.cos(yaw + angle);
      if (current.canPark(u, v) && bridge.ParkScooter(u, v, yaw)) return true;
    }
    return false;
  }
  const photos = review ? null : photographViewer(renderer);
  const input = photos && controls(view, id => { void visit(id).catch(fail); }, pause, photos, bringScooter,
    kind => bridge.SelectBike(kind), perspective, bridge, lot, country);
  if (review) window.vatican = {
    snapshot: () => snapshot(state, ride, trip, lot, country), identify: () => identify(camera), visit, pause,
    setCamera: mode => { perspective.mode = mode; },
    street: () => ({
      camera: perspective.mode, eye: camera.position.toArray(), avatar: perspective.avatarVisible, visitors: visitorCount, cars,
    }),
    async playReplay(file) {
      if (replay) throw new Error('A walk is already running.');
      const district = special ? 'rome' : poseDistrict(file.start);
      if (district !== current.id || current.beyond) await change(district, false);
      bridge.LoadReplay(JSON.stringify(file));
      country?.reset();
      state = bridge.Frame(0, ...idle);
      ride = vehicles();
      perspective.reset();
      resetInput();
      return new Promise((resolve, reject) => { replay = { resolve, reject }; });
    },
  };
  const mix = THREE.MathUtils.lerp;
  function render(now: number) {
    if (failed) return;
    if (!changing) input?.poll();
    if (changing || photos?.open) {
      requestAnimationFrame(render);
      return;
    }
    const dt = last === undefined ? 0 : Math.min(.2, (now - last) / 1000);
    last = now;
    state = bridge.Frame(dt, ...(input && !state[12] ? input.input(dt) : idle));
    const district = districtAt(state[8]);
    const gap = piazzaExit - state[8], side = Math.abs(state[6]);
    if (!previous && !approaching && current.id === 'vatican' &&
        gap < 42 && side < 43 && state[8] > state[3]) {
      approaching = approach().finally(() => { approaching = undefined; });
      void approaching.catch(fail);
    }
    // The first non-shared cross street is at 367 m. Never outrun the
    // loaded collision, even on a slow connection or at 35 m/s.
    if (district !== current.id || (current.beyond && (state[8] > 345 || side > 24))) {
      void change(district, true).catch(fail);
      if (changing) {
        requestAnimationFrame(render);
        return;
      }
    }
    if (previous && !previous.beyond && (gap > 54 || gap < -32 || side > 59)) {
      releaseDistrict(previous, surfaces);
      bridge.ReleaseNeighbour();
      previous = undefined;
    }
    const a = state[11], yaw = mix(state[4], state[9], a);
    const crouch = state[poseFields.crouched] === 1, grounded = state[poseFields.grounded] === 1;
    const run = state[poseFields.sprinting] === 1;
    ride = vehicles();
    const car = ride?.car, horse = country?.horse;
    const outbreak = isOutbreak(ride);
    const dusk = !outbreak && !special && current.id === 'rome' && !railArea(state[6]) &&
      (input?.rainy ?? params.get('weather') === 'rain');
    const first = perspective.mode === 'first' && !trip?.aboard && !input?.zoom;
    const bodycam = first && outbreakOnFoot(ride);
    const gait = trip?.aboard || ride?.riding || horse?.riding || car?.driving || car?.busy || !input?.motion.body || state[12] ? 'off' :
      !grounded ? 'air' : crouch ? 'crouch' : run ? 'run' : 'walk';
    const speed = 60 * Math.hypot(state[6] - state[1], state[8] - state[3]);
    const sway = body.update(dt, speed, gait);
    const height = mix(state[poseFields.previousEye], state[poseFields.eye], a);
    camera.position.set(mix(state[1], state[6], a) + Math.cos(yaw) * sway.sway,
      mix(state[2], state[7], a) + height + sway.rise, mix(state[3], state[8], a) + Math.sin(yaw) * sway.sway);
    camera.rotation.set(mix(state[5], state[10], a), -yaw, sway.roll);
    const frozen = !!state[12] || !!state[18];
    // Mounted poses interpolate from the preceding tick. Pause/replay end
    // snaps to the current tick, so the gait clock must not step backwards.
    const seconds = Math.max(0, state[0] + a - (country && !frozen ? 1 : 0)) / 60;
    const rider = country?.pose(camera, seconds, !!input?.motion.reduced, input?.motion.body ?? true);
    if (bodycam) {
      const stun = input?.motion.body && !state[12] ? ride?.arcade?.stun ?? 0 : 0;
      const stagger = stun * Math.sin(Math.PI * stun);
      camera.position.y -= .16;
      camera.rotation.x += .044 + .27 * sway.rise + .056 * stagger;
      camera.rotation.z += .42 * sway.roll - .053 * stagger;
    }
    if (trip?.aboard) {
      camera.rotation.y = -state[9];
      current.transit?.passengerCamera(camera, perspective.mode, trip.fleet[0], !!input?.motion.reduced);
      perspective.reset();
    } else if (car?.driving) {
      const s = Math.sin(car.yaw), c = Math.cos(car.yaw);
      camera.position.set(car.x + c * car.seat.x - s * car.seat.z, car.y + car.seat.y,
        car.z + s * car.seat.x + c * car.seat.z);
      camera.rotation.x += car.pitch * .63;
    } else if (ride?.riding) {
      const lean = input?.motion.reduced ? 0 : ride.lean;
      camera.position.x -= .32 * Math.sin(ride.yaw) + lean * .51 * Math.cos(ride.yaw);
      camera.position.z += .32 * Math.cos(ride.yaw) - lean * .51 * Math.sin(ride.yaw);
      camera.rotation.x += ride.pitch * .69;
      camera.rotation.z = lean * .46;
    }
    const station = trip && current.transit?.draw(trip, state[6], state[8], input?.motion.reduced ? 0 : seconds,
      camera.position, light);
    // From the Angel Terrace the dome is just over a kilometre away.
    const far = camera.position.y > 30 && Math.abs(camera.position.x - castel.x) < 45 &&
      Math.abs(camera.position.z - castel.z) < 45 ? 1180 : 790;
    // Keep both grips in view on portrait displays without widening the chase camera.
    const ridingFov = ride?.riding && perspective.mode === 'first'
      ? THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(.56 / camera.aspect)), 68, 108) : 68;
    const target = input?.zoom ? 27 : car?.driving ? 74 : horse?.riding && first ? 72 :
      ride?.riding ? ridingFov : bodycam ? 75 : fov;
    if (camera.far !== far || camera.projectionMatrix.elements[9] !== 0) {
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    if (camera.fov !== target && !state[12]) {
      camera.fov = !input || input.motion.reduced || Math.abs(camera.fov - target) < .025
        ? target : THREE.MathUtils.damp(camera.fov, target, 13, dt);
      camera.updateProjectionMatrix();
    }
    const caption = input?.zoom && !trip?.aboard ? identify(camera) : '';
    const external = !trip?.aboard && perspective.update(camera, station ? { root: station } : current,
      state[12] ? 0 : dt, horse ?? ride, input?.motion.reduced, input?.zoom, current.traffic?.clip);
    if (car?.driving) car.firstPerson = !external;
    const driver = car?.driving ? car : ride?.riding ? ride : undefined;
    if (first && !driver && !external && !car?.busy && !outbreak && !special && camera.position.z > portico)
      riseLens(camera);
    if (!input?.motion.reduced && !input?.zoom && driver?.damage) {
      const age = state[0] - driver.damage.hitTick;
      if (age < 23) {
        const jolt = Math.min(1, driver.damage.impact / 22) * (1 - age / 23) ** 2;
        camera.rotation.x -= .071 * Math.cos(.45 * age) * jolt;
        camera.rotation.z += .042 * Math.sin(.74 * age) * jolt;
      }
    }
    input?.update(state[6], state[7], state[8], state[9], caption, current.town, ride, trip, state[0], current.navigate);
    current.update?.(camera, input?.motion.reduced ? seconds * .52 : seconds, state, input?.motion.reduced, ride, dusk);
    visitorCount = people.place(camera, state, external, ride, current.people, input?.motion.reduced, rider);
    hands?.(camera, ride, state[0] + a, first && !ride?.riding && !car?.driving && !car?.busy, !!input?.motion.reduced);
    const outside = (dusk || outbreak) && !sheltered(state[6], state[7] - level.street, state[8]);
    const wetLens = outside && (bodycam || dusk && first && !car?.driving && !car?.busy) &&
      !input?.motion.reduced && !state[12];
    setWeather(input?.motion.reduced ? 0 : seconds, outbreak ? 'outbreak' : dusk ? 'rain' : 'day', wetLens);
    sunlight(camera.position, weather.lightDirection.value);
    fountains?.(input?.motion.reduced ? seconds * .52 : seconds);
    if (!state[12]) sound.active?.update(state[0], state[6], state[7], state[8], yaw, grounded, crouch, run, ride, cars,
      current.traffic?.movingCount, trip, lot?.hits, dusk, country);
    current.traffic?.reflections(renderer, scene, state[0] + a, frozen);
    people.phone.render(renderer, state[0] + a, frozen);
    current.mirrors?.render(renderer, scene);
    // Follow the street grade, not a wheel's centimetre-scale trip through a rut.
    const ground = floatingPoint && dusk && outside ? current.town?.terrain : undefined;
    const streetHeight = ground
      ? level.street + grade(ground, state[6], state[8]) - settlement(ground, state[6], state[8]) : undefined;
    draw(!input?.motion.reduced && !input?.zoom && !external && !car?.driving && !ride?.riding && !rider && !trip?.aboard,
      streetHeight);
    if (replay && state[18]) {
      replay.resolve(snapshot(state, ride, trip, lot, country));
      replay = undefined;
    }
    requestAnimationFrame(render);
  }
  render(performance.now());
  loading.hidden = true;
  byId('hud').hidden = review;
}

start().catch(showError);
