import * as THREE from 'three';
import { createBodyMotion } from '../../body-motion';
import { createWebGL, fitViewport, startManaged, warmViewports, webGLContextLost } from '../../engine/browser-host';
import { titleAssetBase } from '../../hosting/title-entry';
import type { ReplayFile } from '../../scene';
import { poseFields } from '../../world-snapshot';
import { addSky, presentation } from './air';
import { createStudio, position } from './art';
import { buildBasilica } from './basilica';
import { buildBorgo } from './borgo-walk';
import { buildChapel } from './chapel';
import { byId, controls } from './controls';
import { followSun, illuminate } from './daylight';
import { loadFrescoes, magnifier } from './fresco';
import { polishedFloor } from './marble';
import { buildMuseums } from './museums';
import { buildTransfers } from './museums-transfers';
import { buildSpiral } from './museums-spiral';
import { photographViewer } from './photographs';
import { buildPiazza } from './piazza';
import { buildCity } from './rome/city';
import { loadTown } from './rome/terrain';
import { chapel, churchScale, destinations, elevation, level, place, portico, stops, views } from './route';
import { tourSound } from './sound';
import { loadSurfaces } from './surfaces';
import './walk.css';

interface WalkBridge {
  Load(json: string): void;
  Frame(elapsed: number, x: number, z: number, yaw: number, pitch: number, buttons: number): number[];
  Pause(paused: boolean): void;
  Visit(pose: string): void;
  LoadReplay(json: string): void;
}

function snapshot(state: number[]) {
  return {
    tick: state[0], x: state[6], y: state[7], z: state[8], yaw: state[9], pitch: state[10],
    area: place(state[6], state[7], state[8]).id, grounded: state[poseFields.grounded] === 1,
    paused: state[12] === 1, sprinting: state[poseFields.sprinting] === 1,
  };
}

interface TourReview {
  snapshot(): ReturnType<typeof snapshot>;
  identify(): string;
  visit(pose: string): void;
  pause(value: boolean): void;
  playReplay(input: ReplayFile): Promise<ReturnType<typeof snapshot>>;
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
const fov = 63;
let failed = false;

function showError(error: unknown) {
  console.error(error);
  if (failed) return;
  failed = true;
  loading.hidden = false;
  loading.dataset.error = '';
  status.textContent = error instanceof Error ? error.message : 'Vatican City could not start. Reload to retry.';
  byId('hud').hidden = true;
  byId<HTMLDialogElement>('photographs').close();
  byId<HTMLDialogElement>('menu').close();
  if (document.pointerLockElement) document.exitPointerLock();
}

async function start() {
  const view = byId<HTMLCanvasElement>('view');
  const renderer = createWebGL(view, high, high ? 1 : .73, .97);
  const sound = tourSound(byId<HTMLButtonElement>('sound'));
  view.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    sound.pause(true);
    showError(new Error(webGLContextLost));
  });
  const camera = new THREE.PerspectiveCamera(fov, 1, .085, 790);
  camera.rotation.order = 'YXZ';
  fitViewport(view, renderer, camera);
  const scene = new THREE.Scene();
  const { studio, objects } = createStudio(high);
  scene.add(studio.root);
  const [{ BrowserBridge: bridge }, murals, surfaces, town] = await Promise.all([
    startManaged<{ BrowserBridge: WalkBridge }>(titleAssetBase(), 'Browser.dll'), loadFrescoes(high), loadSurfaces(high), loadTown(),
  ]);
  const sky = addSky(scene, surfaces.clouds);
  studio.solid('Piazza pavement', [0, -elevation - .25, portico + 140], [260, .5, 280]);
  studio.solid('Nave and portico floor', [0, -.25, (portico - 184) / 2], [88, .5, portico + 184]);
  studio.solid('Chapel floor', [chapel.axis, level.first - .25, chapel.door - chapel.length / 2], [13, .5, chapel.length + .6]);
  const fountains = await buildPiazza(studio, surfaces);
  buildBorgo(position(studio, [0, level.street, 0]), surfaces);
  status.textContent = 'Raising the dome...';
  await nextFrame();
  await buildBasilica(position(studio, [0, 0, 0], churchScale, 133.3 / 78));
  status.textContent = 'Opening the museum galleries...';
  await nextFrame();
  await Promise.all([buildMuseums(studio, surfaces), buildTransfers(studio, surfaces)]);
  buildSpiral(studio);
  status.textContent = 'Lighting the chapel...';
  await nextFrame();
  buildChapel(position(studio, [chapel.axis - 49, level.first, chapel.door + 96.45]), murals);
  status.textContent = 'Laying out the streets of Rome...';
  await nextFrame();
  const hdr = high && renderer.extensions.has('EXT_color_buffer_float');
  const city = await buildCity(position(studio, [0, level.street, 0]), surfaces, town, hdr);
  bridge.Load(JSON.stringify({
    version: 1, zone: 'vatican', rules: 'exploration', units: 'meters', entrance: stops[0].id, poses: views, objects,
    terrain: { ...town.terrain, heights: town.terrain.heights.map(h => h + level.street) },
  }));
  const sun = illuminate(scene, high, surfaces);
  const sunlight = followSun(sun, renderer);
  const sheen = hdr ? polishedFloor(scene, camera) : null;
  const draw = presentation(renderer, scene, camera, sun, hdr);
  const identify = magnifier(studio.root);
  renderer.shadowMap.needsUpdate = true;
  await warmViewports(renderer, scene, camera, [...stops, views.find(p => p.id === 'spiral')!].map((stop, i) => () => {
    camera.position.set(...stop.eye);
    camera.rotation.set(stop.pitch, -stop.yaw, 0);
    city(camera, 0);
    sheen?.();
    if (i === 0) draw();
  }));
  if (failed) return;
  const body = createBodyMotion();
  let state = bridge.Frame(0, ...idle), last: number | undefined;
  let replay: ((end: ReturnType<typeof snapshot>) => void) | undefined;
  function resetInput() {
    body.reset();
    sound.reset();
    input?.clear();
    last = undefined;
  }
  function pause(value: boolean) {
    bridge.Pause(value);
    state = bridge.Frame(0, ...idle);
    resetInput();
    sound.pause(value);
  }
  function visit(id: string) {
    if (replay) throw new Error('Finish the active walk before visiting another location.');
    bridge.Visit(id);
    state = bridge.Frame(0, ...idle);
    resetInput();
  }
  const photos = review ? null : photographViewer(renderer);
  const input = photos && controls(view, visit, pause, photos, town);
  if (review) window.vatican = {
    snapshot: () => snapshot(state), identify: () => identify(camera), visit, pause,
    playReplay(file) {
      if (replay) throw new Error('A walk is already running.');
      bridge.LoadReplay(JSON.stringify(file));
      state = bridge.Frame(0, ...idle);
      resetInput();
      return new Promise(resolve => { replay = resolve; });
    },
  };
  const arrival = destinations.find(stop => stop.id === location.hash.slice(1));
  if (arrival) visit(arrival.id);
  const mix = THREE.MathUtils.lerp;
  function render(now: number) {
    if (failed) return;
    if (photos?.open) {
      requestAnimationFrame(render);
      return;
    }
    const dt = last === undefined ? 0 : Math.min(.2, (now - last) / 1000);
    last = now;
    state = bridge.Frame(dt, ...(input && !state[12] ? input.input(dt) : idle));
    const a = state[11], yaw = mix(state[4], state[9], a);
    const crouch = state[poseFields.crouched] === 1, grounded = state[poseFields.grounded] === 1;
    const run = state[poseFields.sprinting] === 1;
    const gait = !input?.motion.body || state[12] ? 'off' :
      !grounded ? 'air' : crouch ? 'crouch' : run ? 'run' : 'walk';
    const speed = 60 * Math.hypot(state[6] - state[1], state[8] - state[3]);
    const sway = body.update(dt, speed, gait);
    const height = mix(state[poseFields.previousEye], state[poseFields.eye], a);
    camera.position.set(mix(state[1], state[6], a) + Math.cos(yaw) * sway.sway,
      mix(state[2], state[7], a) + height + sway.rise, mix(state[3], state[8], a) + Math.sin(yaw) * sway.sway);
    camera.rotation.set(mix(state[5], state[10], a), -yaw, sway.roll);
    const target = input?.zoom ? 27 : fov;
    if (camera.fov !== target && !state[12]) {
      camera.fov = !input || input.motion.reduced || Math.abs(camera.fov - target) < .025
        ? target : THREE.MathUtils.damp(camera.fov, target, 13, dt);
      camera.updateProjectionMatrix();
    }
    const caption = input?.zoom ? identify(camera) : '';
    input?.update(state[6], state[7], state[8], state[9], caption);
    const seconds = (state[0] + a) / 60;
    city(camera, input?.motion.reduced ? seconds * .52 : seconds);
    sunlight(camera.position);
    sky(input?.motion.reduced ? 0 : seconds);
    fountains(input?.motion.reduced ? seconds * .52 : seconds);
    sheen?.();
    if (!state[12]) sound.active?.update(state[0], state[6], state[7], state[8], yaw, grounded, crouch, run);
    draw();
    if (replay && state[18]) {
      replay(snapshot(state));
      replay = undefined;
    }
    requestAnimationFrame(render);
  }
  render(performance.now());
  loading.hidden = true;
  byId('hud').hidden = review;
}

start().catch(showError);
