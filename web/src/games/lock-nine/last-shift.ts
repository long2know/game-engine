import * as THREE from 'three';
import release from '../../../release.json';
import {
  type ActivityBody, type GameState, type Pose, type Preset, type RenderContext, type ReplayFile,
  type ReviewApi, type SceneFile, type SceneMesh, type Diagnostics, type Stage, normalDiagnostics,
} from '../../scene';
import { poseFields, readActivity } from '../../world-snapshot';
import { bindMotionSettings, createBodyMotion, createFootfalls } from '../../body-motion';
import { createPumpAmbience } from '../../pump-ambience';
import { createWebGL, fitViewport, startManaged, warmViewports, webGLContextLost } from '../../engine/browser-host';
import { bindGamepad, gamepadMenu, pad } from '../../engine/gamepad';
import { bindPress } from '../../engine/press';
import { bindWalkGestures } from '../../engine/walk-gestures';
import { titleAssetBase } from '../../hosting/title-entry';
import type { HeritageLight } from './heritage';
import { bowl, bridgeDoor, bridgeLocal, crossing, fountain } from './heritage-gardens';
import { composeWalk, heritageRoomAt, pool } from './heritage-layout';
import { loadHeritageProbes } from './heritage-lighting';
import '../../style.css';

interface Bridge {
  Load(scene: string): void;
  Frame(dt: number, x: number, z: number, yaw: number, pitch: number, buttons: number): number[];
  Pause(paused: boolean): void;
  Reset(): void;
  LoadReplay(data: string): void;
  InputLog(): string;
}

type Optics = {
  installLighting(): void;
  readonly level: number;
  readonly inletFlow: number;
  update(camera: THREE.PerspectiveCamera, seconds: number, pumpOn: boolean, d: Diagnostics, fill: number): void;
};
type OpticsModule = { createOptics(ctx: RenderContext): Promise<Optics> };
type DressModule = typeof import('../../dressing');
type ActivityRenderer = {
  update(previous: readonly ActivityBody[], current: readonly ActivityBody[], alpha: number): void;
};
type Atmosphere = { update(seconds: number, pumpOn: boolean, fill: number, diagnostic: boolean): void };

declare global {
  interface Window { lockNine?: ReviewApi }
}

const opticsModules = import.meta.glob<OpticsModule>('../../optics.ts');
const dressModules = import.meta.glob<DressModule>('../../dressing.ts');
const byId = <T extends HTMLElement>(id: string) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}.`);
  return el as T;
};
const status = byId('status');
const params = new URLSearchParams(location.search);
const review = params.get('review') === '1';
const baseUrl = titleAssetBase();
const exposure = 0.96;
const buttons = { use: 1, light: 2, survey: 4, jump: 8, crouch: 16, sprint: 32 };
const tickRate = 60;
const mix = THREE.MathUtils.lerp;
const areas = {
  works: { name: 'CANAL WORKS / 09', guide: '' },
  gallery: { name: 'THE WATER GALLERY', guide: 'Garden doors on the east wall · Baths ahead · Pump Works behind you' },
  baths: { name: 'CYPRESS BATHS', guide: 'Pool steps at the gallery end · Garden doors at the far end' },
  garden: { name: 'CANAL GARDENS', guide: 'Follow the quay to the arched bridge or the garden doors at Cypress Baths.' },
  bridge: { name: 'THE STARFALL BRIDGE', guide: 'Starfall Vale lies across the canal. The same gate leads back to the gardens.' },
  vale: { name: 'STARFALL VALE', guide: 'Explore the falls and the vaulted hall. Follow the lanterns back to the bridge.' },
  wash: { name: 'THE WASH COURT', guide: 'Step into a stall to start its rinse shower.' },
  link: { name: 'THE WEST PASSAGE', guide: 'Wash Court and Cypress Baths.' },
} as const;

function walkAreaAt(x: number, z: number) {
  const room = heritageRoomAt(x, z);
  if (room !== 'garden') return room;
  const [u, v] = bridgeLocal(x, z);
  if (u >= crossing.length) return 'vale';
  if (u >= -crossing.length && Math.abs(v) < crossing.halfWidth) return 'bridge';
  return room;
}

function getStage(): Stage {
  const stage = import.meta.env.DEV && review ? params.get('stage') ?? release.stage : release.stage;
  switch (stage) {
    case 'graybox': case 'optics': case 'dressed': return stage;
    default: throw new Error(`Unknown W1 stage: ${stage}`);
  }
}

function showError(error: unknown) {
  console.error(error);
  status.hidden = false;
  status.dataset.error = '';
  status.textContent = `Lock Nine could not start: ${error instanceof Error ? error.message : String(error)}`;
}

function buildWorld(context: RenderContext) {
  const { scene, world, objects } = context;
  for (const object of scene.objects) {
    if (object.visible === false) continue;
    const surface = scene.materials[object.material];
    if (!surface) throw new Error(`Unknown surface '${object.material}' on ${object.id}.`);
    const material = new THREE.MeshStandardMaterial({
      color: surface.color, roughness: surface.roughness, metalness: surface.metalness, shadowSide: THREE.FrontSide,
    });
    const box: SceneMesh = new THREE.Mesh(new THREE.BoxGeometry(...object.size), material);
    box.position.set(...object.at);
    box.rotation.y = object.yaw ?? 0;
    box.name = `${scene.zone}/${object.id}`;
    box.castShadow = true;
    box.receiveShadow = true;
    world.add(box);
    objects.set(object.id, box);
  }
}

function giveBasinDepth(ctx: RenderContext) {
  const { min, max, floor, level } = ctx.scene.basin;
  const sizeX = max[0] - min[0], sizeZ = max[1] - min[1];
  const water = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ),
    new THREE.MeshStandardMaterial({ color: '#315b62', metalness: 0.38, roughness: 0.34 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(min[0] + sizeX / 2, level, min[1] + sizeZ / 2);
  water.receiveShadow = true;
  ctx.world.add(water);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(sizeX, .07, sizeZ),
    new THREE.MeshStandardMaterial({ color: '#9b947f' }));
  slab.position.copy(water.position);
  slab.position.y = floor - .035;
  ctx.world.add(slab);
}

function addExteriorLight(world: THREE.Scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(36, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float horizon = exp(-2.7 * max(0.0, ray.y));
        float haze = .55 + .45 * smoothstep(-.12, .84, ray.x);
        vec3 radiance = mix(vec3(.74, 1.15, 1.59), vec3(3.2, 2.76, 2.04), horizon) * haze;
        gl_FragColor = vec4(radiance, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.name = 'Exterior / late sky';
  sky.renderOrder = -10;
  world.add(sky);
}

async function start() {
  const stage = getStage();
  let touch = !review && matchMedia('(pointer: coarse)').matches;
  const preset: Preset = params.get('preset') === 'Low' || (touch && !params.has('preset')) ? 'Low' : 'High';
  document.body.toggleAttribute('data-touch', touch);
  if (review) document.body.dataset.review = '';
  const canvas = byId<HTMLCanvasElement>('view');
  const renderer = createWebGL(canvas, preset === 'High', preset === 'High' ? 1 : .72, exposure);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    showError(new Error(webGLContextLost));
  });

  const sceneResponse = await fetch(new URL('scene/w1.json', baseUrl));
  if (!sceneResponse.ok) throw new Error(`Scene request failed: HTTP ${sceneResponse.status}`);
  const scene: SceneFile = await sceneResponse.json();
  const [{ BrowserBridge: bridge }, { addHeritage, outdoorWalk, falls }] = await Promise.all([
    startManaged<{ BrowserBridge: Bridge }>(baseUrl, 'Browser.dll'), import('./heritage'),
  ]);
  const gardens = stage === 'dressed' ? outdoorWalk() : undefined;
  const { walk, parts } = composeWalk(scene, !review && stage === 'dressed', gardens);
  bridge.Load(JSON.stringify(walk));

  const world = new THREE.Scene();
  world.background = new THREE.Color(stage === 'graybox' ? '#b1bac1' : '#c8c0ab');
  if (stage === 'optics') addExteriorLight(world);
  const camera = new THREE.PerspectiveCamera(scene.fov, 1, .035, 65);
  camera.rotation.order = 'YXZ';
  function frameVista() {
    // Keep the intake depth range; open the far plane before reaching the ridge sightline.
    const far = 65 + 83 * THREE.MathUtils.smoothstep(camera.position.z, scene.bounds.max[2] - 2, scene.bounds.max[2]);
    if (camera.far !== far) {
      camera.far = far;
      camera.updateProjectionMatrix();
    }
  }
  const hemi = new THREE.HemisphereLight('#a9c5e1', '#675e4d', stage === 'graybox' ? .88 : .13);
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(...scene.sun.color), scene.sun.intensity);
  sun.target.position.set(0, .6, -1.35);
  sun.position.copy(new THREE.Vector3(...scene.sun.toSun).normalize().multiplyScalar(23).add(sun.target.position));
  sun.castShadow = true;
  const shadowSize = preset === 'High' ? 3072 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = -10.25;
  sun.shadow.camera.right = 10.25;
  sun.shadow.camera.bottom = -8.55;
  sun.shadow.camera.top = 8.55;
  sun.shadow.camera.near = .5;
  sun.shadow.camera.far = 54;
  sun.shadow.bias = -.000074;
  sun.shadow.normalBias = .009;
  sun.shadow.radius = preset === 'High' ? 2.25 : 1.45;
  const flashlight = new THREE.SpotLight('#fff0d4', 36, 16, .43, .52, 2);
  flashlight.visible = false;
  world.add(hemi, sun, sun.target, flashlight, flashlight.target);
  const renderContext: RenderContext = { scene, renderer, world, sun, objects: new Map(), baseUrl };
  buildWorld(renderContext);

  const relaySwitch = renderContext.objects.get(scene.relay.id);
  if (!relaySwitch) throw new Error(`No visible relay '${scene.relay.id}'.`);
  let optics: Optics | null = null;
  let activity: ActivityRenderer | null = null;
  let atmosphere: Atmosphere | null = null;
  let heritageLight: HeritageLight | undefined;
  let updateGauge: ((fill: number) => void) | undefined;
  let instrument: ReturnType<typeof import('../../survey-instrument').createSurveyInstrument> | null = null;
  if (stage === 'graybox') {
    giveBasinDepth(renderContext);
  } else {
    const loadOptics = opticsModules['../../optics.ts'];
    if (!loadOptics) throw new Error('The optics checkpoint has not been built.');
    optics = await (await loadOptics()).createOptics(renderContext);
    if (stage === 'dressed') {
      const loadDressing = dressModules['../../dressing.ts'];
      if (!loadDressing) throw new Error('The dressed checkpoint has not been built.');
      const [dressing, vista, visualActors, tool, weather, details] = await Promise.all([
        loadDressing(), import('../../canal-vista'), scene.activity ? import('../../activity-render') : null,
        scene.activity ? import('../../survey-instrument') : null, import('../../atmosphere'), import('../../maintenance-detail'),
      ]);
      const [room, probes] = await Promise.all([dressing.dressRoom(renderContext), loadHeritageProbes(renderContext)]);
      updateGauge = room.updateGauge;
      heritageLight = { detail: room.detail, probes };
      vista.addCanalVista(renderContext);
      details.addMaintenanceDetails(renderContext);
      if (visualActors) activity = visualActors.createActivityRenderer(renderContext);
      if (tool) instrument = tool.createSurveyInstrument();
      atmosphere = weather.createAtmosphere(renderContext);
    }
    optics.installLighting();
  }
  const heritage = addHeritage(renderContext, camera, parts, heritageLight);
  const heritageWater = heritage?.water;
  renderer.shadowMap.needsUpdate = true;

  const inspectionLight = activity ? new THREE.SpotLight('#e0eee6', 0, 4.1, .44, .7, 2) : null;
  if (inspectionLight) world.add(inspectionLight, inspectionLight.target);
  fitViewport(canvas, renderer, camera);
  if (heritageWater) {
    const galleryViews = ['gallery-entry', 'baths-entry', scene.entrance, 'baths-reverse', 'wash-stall', 'garden-gallery',
      'bridge-gate', 'vale-falls'].map(id => {
      const pose = walk.poses.find(p => p.id === id);
      if (!pose) throw new Error(`Missing heritage view '${id}'.`);
      return () => {
        camera.position.set(...pose.eye);
        camera.rotation.set(pose.pitch, -pose.yaw, 0);
        frameVista();
        heritageWater.update(0, pose.eye[0], pose.eye[2], normalDiagnostics, false);
      };
    });
    status.textContent = 'Preparing Lock Nine lighting…';
    await warmViewports(renderer, world, camera, galleryViews);
  }
  const keys = new Set<string>();
  const controller = review ? null : bindGamepad();
  const hud = byId('hud');
  const pauseMenu = byId('pause');
  const resumeButton = byId<HTMLButtonElement>('resume');
  const motion = bindMotionSettings(byId<HTMLButtonElement>('motion'));
  const bodyMotion = createBodyMotion();
  const footsteps = createFootfalls();
  const objective = byId('objective');
  const station = byId('station-label');
  const pumpStatus = byId('pump-status');
  const sound = byId<HTMLButtonElement>('sound');
  const ambience = review || !scene.hydraulics ? null : createPumpAmbience(walk, fountain, falls);
  sound.hidden = !ambience;
  const action = byId<HTMLButtonElement>('action');
  const lightButton = byId('touch-light');
  const crouchButton = byId('touch-crouch');
  const castButton = byId('touch-cast');
  const bounceButton = byId('bounce');
  const controls = byId('controls');
  const controlKeys = `WASD walk · Left Shift sprint · Space jump · C crouch · E doors / gate / relay · ${activity ? 'Q cast · ' : ''}F light · Esc settings`;
  const padKeys = `Left stick walk · Right stick look · RT sprint · A jump · B crouch · X use · ${activity ? 'RB cast · ' : ''}Y light · Start settings`;
  let showingPad = false;
  controls.textContent = `Click to look · ${controlKeys}`;
  let inspectionPose: Pose | null = null;
  let d: Diagnostics = { ...normalDiagnostics };
  let yawDelta = 0;
  let pitchDelta = 0;
  let queued = 0;
  let touchCrouch = false;
  let activeReplay: ((state: GameState) => void) | null = null;
  let state = bridge.Frame(0, 0, 0, 0, 0, 0);
  let presented = false;
  let lastTime: number | null = null;
  let previousPump = false;
  let previousAction = '';
  let previousContacts = 0;
  let previousArea: keyof typeof areas | null = null;
  let previousLaunches = 0;
  let lastCast = -Infinity;
  let displayedFill = -1;
  let actors = readActivity(state);
  if (actors.doors.length !== walk.doors.length) throw new Error('Managed door count does not match the walk.');
  const doorTravel = walk.doors.map(() => 0);
  let previousRailLift = d.railLift;

  const liveInput = () => !activeReplay && !inspectionPose && !state[12];
  canvas.addEventListener('pointerdown', event => {
    if (review || !liveInput() || touch === (event.pointerType === 'touch')) return;
    touch = event.pointerType === 'touch';
    document.body.toggleAttribute('data-touch', touch);
    previousArea = null;
    clearInput();
  });
  const gestures = bindWalkGestures(canvas, byId('stick'), event => event.pointerType === 'touch' && liveInput(),
    (dx, dy) => { yawDelta += dx; pitchDelta += dy; });

  function snapshot(): GameState {
    return {
      tick: state[0], x: state[6], y: state[7], z: state[8], yaw: state[9], pitch: state[10],
      paused: state[12] === 1, canUse: state[13] === 1, pumpOn: state[14] === 1, relayUses: state[15], relayTick: state[16],
      launches: state[19], contacts: state[20], contactTick: state[21],
      surveyScan: state[22], scanTarget: state[poseFields.scanTarget],
      crouched: state[poseFields.crouched] === 1, grounded: state[poseFields.grounded] === 1,
      eyeHeight: state[poseFields.eye], fill: state[poseFields.fill], sprinting: state[poseFields.sprinting] === 1,
    };
  }

  function clearInput() {
    keys.clear();
    controller?.clear();
    gestures.clear();
    touchCrouch = false;
    crouchButton.setAttribute('aria-pressed', 'false');
    hud.inert = Boolean(state[12]);
    yawDelta = pitchDelta = queued = 0;
    lastTime = null;
    bodyMotion.reset();
    ambience?.reset();
  }

  function pause(paused: boolean) {
    bridge.Pause(paused);
    state = bridge.Frame(0, 0, 0, 0, 0, 0);
    actors = readActivity(state);
    pauseMenu.hidden = !paused;
    clearInput();
    if (paused && !review && document.hasFocus()) resumeButton.focus({ preventScroll: true });
    else if (!paused && pauseMenu.contains(document.activeElement)) canvas.focus({ preventScroll: true });
  }

  function reset() {
    if (activeReplay) throw new Error('Cannot reset an active replay.');
    bridge.Reset();
    heritageWater?.reset();
    heritage?.soles.reset();
    footsteps.reset();
    inspectionPose = null;
    state = bridge.Frame(0, 0, 0, 0, 0, 0);
    actors = readActivity(state);
    if (pauseMenu.contains(document.activeElement)) canvas.focus({ preventScroll: true });
    pauseMenu.hidden = true;
    clearInput();
  }

  function requestLook() {
    canvas.focus({ preventScroll: true });
    if (touch || inspectionPose || activeReplay || document.pointerLockElement === canvas || !canvas.requestPointerLock)
      return;
    try {
      Promise.resolve(canvas.requestPointerLock()).catch(() => {
        controls.textContent = `Arrow keys to look · ${controlKeys}`;
      });
    } catch (error) {
      console.warn('Pointer lock could not start. Arrow keys remain available.', error);
    }
  }

  function updateSoundButton() {
    if (!ambience) return;
    if (ambience.failed) {
      sound.disabled = true;
      sound.textContent = 'Sound unavailable';
    } else {
      sound.setAttribute('aria-pressed', String(ambience.enabled));
      sound.textContent = ambience.enabled ? 'Mute sound' : 'Enable sound';
    }
  }

  function launchProbe() { if (activity && liveInput()) queued |= buttons.survey; }

  function toggleBounce() {
    d = { ...d, gi: !d.gi };
    bounceButton.textContent = `Bounced light: ${d.gi ? 'On' : 'Off'}`;
    bounceButton.setAttribute('aria-pressed', String(d.gi));
  }
  bounceButton.addEventListener('click', toggleBounce);

  function bindAction(button: HTMLElement, press: () => void) {
    bindPress(button, () => {
      if (!liveInput()) return;
      canvas.focus({ preventScroll: true });
      press();
    });
  }
  bindAction(action, () => { queued |= buttons.use; });
  bindAction(lightButton, () => { queued |= buttons.light; });
  bindAction(byId('touch-jump'), () => { queued |= buttons.jump; });
  bindAction(crouchButton, () => {
    touchCrouch = !touchCrouch;
    crouchButton.setAttribute('aria-pressed', String(touchCrouch));
  });
  bindAction(castButton, launchProbe);
  bindAction(byId('touch-pause'), () => pause(true));

  const shortcuts = new Set(['Escape', 'KeyR', 'KeyM', 'KeyG']);
  const handled = new Set([...shortcuts, 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyQ', 'KeyC', 'Space',
    'ShiftLeft', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  window.addEventListener('keydown', event => {
    const { code, target } = event;
    if (event.defaultPrevented || !handled.has(code) || event.altKey || event.ctrlKey || event.metaKey || activeReplay) return;
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, select, textarea, a[href]'))) return;
    if (!shortcuts.has(code) && (state[12] || inspectionPose || (target instanceof HTMLElement && target.closest('button')))) return;
    event.preventDefault();
    if (event.repeat) return;
    switch (code) {
      case 'Escape':
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        else pause(!state[12]);
        return;
      case 'KeyR': reset(); return;
      case 'KeyM': motion.toggleReduced(); return;
      case 'KeyG': toggleBounce(); return;
    }
    if (code === 'KeyE') queued |= buttons.use;
    else if (code === 'KeyF') queued |= buttons.light;
    else if (code === 'KeyQ') launchProbe();
    else if (code === 'Space') queued |= buttons.jump;
    else keys.add(code);
  });
  window.addEventListener('keyup', event => { keys.delete(event.code); });
  window.addEventListener('mousemove', event => {
    if (document.pointerLockElement !== canvas || state[12] || inspectionPose || activeReplay) return;
    yawDelta += event.movementX * .0019;
    pitchDelta -= event.movementY * .0019;
  });
  let locked = false;
  document.addEventListener('pointerlockchange', () => {
    const next = document.pointerLockElement === canvas;
    if (locked && !next && !activeReplay) pause(true);
    locked = next;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !activeReplay) pause(true);
    else clearInput();
  });
  window.addEventListener('blur', () => {
    if (activeReplay) clearInput();
    else pause(true);
  });
  canvas.addEventListener('click', event => {
    if (touch || event.pointerType === 'touch' || state[12]) return;
    if (locked) launchProbe();
    else requestLook();
  });
  resumeButton.addEventListener('click', () => { pause(false); if (!controller?.active) requestLook(); });
  byId('reset').addEventListener('click', reset);
  sound.addEventListener('click', () => {
    if (!ambience) return;
    ambience.unlock();
    ambience.toggle();
    updateSoundButton();
  });

  if (review) window.lockNine = {
    stage, preset, scene, exposure,
    get bakeReady() { return optics !== null; },
    get presented() { return presented; },
    snapshot, pause, reset,
    setPose(id) {
      const pose = id === null ? null : walk.poses.find(p => p.id === id) ?? null;
      if (id !== null && !pose) throw new Error(`Unknown pose: ${id}`);
      inspectionPose = pose;
      clearInput();
    },
    async setDiagnostics(values) { d = { ...d, ...values }; },
    playReplay(file) {
      if (activeReplay) throw new Error('A replay is already active.');
      reset();
      bridge.LoadReplay(JSON.stringify(file));
      state = bridge.Frame(0, 0, 0, 0, 0, 0);
      actors = readActivity(state);
      return new Promise(resolve => { activeReplay = resolve; });
    },
    inputLog: () => JSON.parse(bridge.InputLog()),
    activity: () => actors.current,
    water: () => optics && { level: optics.level, inlet: optics.inletFlow },
    heritage: () => ({ area: walkAreaAt(state[6], state[8]), shower: heritageWater?.showerAt(state[6], state[8]) ?? -1 }),
    doors: () => actors.doors.map((door, i) => ({
      id: walk.doors[i].id, open: door.open, fraction: door.current, inReach: i === actors.doorTarget,
    })),
  };

  function pollController() {
    if (!controller || !presented) return;
    const { pressed, lost } = controller.poll();
    if (showingPad !== controller.active) {
      showingPad = controller.active;
      controls.textContent = showingPad ? padKeys : `Click to look · ${controlKeys}`;
      previousArea = null;
    }
    if (state[12]) return gamepadMenu(pauseMenu, pressed, () => pause(false));
    if (lost || pressed & pad.start) {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      return pause(true);
    }
    if (pressed & pad.a) queued |= buttons.jump;
    if (pressed & pad.x) queued |= buttons.use;
    if (pressed & pad.y) queued |= buttons.light;
    if (pressed & pad.rb) launchProbe();
  }
  const front = new THREE.Vector3();
  function frame(now: number) {
    pollController();
    const dt = lastTime === null ? 0 : (now - lastTime) * .001;
    lastTime = now;
    const axis = (plus: string, minus: string) => Number(keys.has(plus)) - Number(keys.has(minus));
    const gamepad = controller?.state;
    const held = (touchCrouch || keys.has('KeyC') || (gamepad && gamepad.held & pad.b) ? buttons.crouch : 0) |
      (gestures.sprint || keys.has('ShiftLeft') || (gamepad && gamepad.held & pad.rt) ? buttons.sprint : 0);
    const strafe = gestures.strafe ?? (axis('KeyD', 'KeyA') || gamepad?.right || 0);
    const forward = gestures.forward ?? (axis('KeyW', 'KeyS') || gamepad?.forward || 0);
    state = liveInput()
      ? bridge.Frame(dt, strafe, forward,
        yawDelta + axis('ArrowRight', 'ArrowLeft') * dt * 1.25 + (gamepad?.yaw ?? 0) * Math.min(dt, .2) * 2.45,
        pitchDelta + axis('ArrowUp', 'ArrowDown') * dt * 1.1 + (gamepad?.pitch ?? 0) * Math.min(dt, .2) * 1.65, queued | held)
      : bridge.Frame(dt, 0, 0, 0, 0, 0);
    yawDelta = pitchDelta = queued = 0;
    const alpha = state[11];
    actors = readActivity(state);
    const crouched = state[poseFields.crouched] !== 0;
    const reduced = motion.reduced;
    const gait = !motion.body || review || inspectionPose || state[12] || state[18] ? 'off' :
      !state[poseFields.grounded] ? 'air' : crouched ? 'crouch' : state[poseFields.sprinting] ? 'run' : 'walk';
    const speed = Math.hypot(state[6] - state[1], state[8] - state[3]) * tickRate;
    const body = bodyMotion.update(dt, speed, gait);
    const seconds = (state[0] + alpha) / tickRate;
    if (inspectionPose) {
      camera.position.set(...inspectionPose.eye);
      camera.rotation.set(inspectionPose.pitch, -inspectionPose.yaw, 0);
    } else {
      const eye = mix(state[poseFields.previousEye], state[poseFields.eye], alpha);
      const yaw = mix(state[4], state[9], alpha);
      camera.position.set(mix(state[1], state[6], alpha) + Math.cos(yaw) * body.sway,
        mix(state[2], state[7], alpha) + eye + body.rise, mix(state[3], state[8], alpha) + Math.sin(yaw) * body.sway);
      camera.rotation.set(mix(state[5], state[10], alpha), -yaw, body.roll);
    }
    if (heritage) frameVista();
    camera.updateMatrixWorld();
    if (flashlight.visible !== (state[17] === 1)) {
      flashlight.visible = state[17] === 1;
      lightButton.setAttribute('aria-pressed', String(flashlight.visible));
    }
    if (flashlight.visible) {
      flashlight.position.copy(camera.position);
      camera.getWorldDirection(front);
      flashlight.target.position.copy(camera.position).addScaledVector(front, 5);
    }
    const pumpOn = state[14] === 1;
    const contacts = state[20];
    const area = walkAreaAt(state[6], state[8]);
    const grounded = state[poseFields.grounded] === 1;
    const time = state[0] / tickRate;
    const step = footsteps.track(time, state[6], state[8], state[9], grounded, crouched, state[poseFields.sprinting] === 1);
    const shower = heritageWater?.showerAt(state[6], state[8]) ?? -1;
    const soaked = shower >= 0 || (area === 'baths' && state[7] < pool.water) ||
      (area === 'garden' && state[7] < bowl.water && Math.hypot(state[6] - fountain[0], state[8] - fountain[2]) < bowl.inner);
    if (area !== previousArea) {
      station.textContent = areas[area].name;
      pumpStatus.hidden = area !== 'works';
    }
    const fill = mix(state[poseFields.previousFill], state[poseFields.fill], alpha);
    updateGauge?.(fill);
    if (ambience?.enabled) ambience.update(snapshot(), {
      stepped: step !== null, wading: soaked, showering: shower >= 0,
      outdoors: area === 'garden' || area === 'bridge' || area === 'vale',
      sliding: actors.doors.findIndex(door => door.current !== door.previous),
    });
    const fillPercent = pumpOn ? Math.round(fill * 100) : -1;
    if (scene.hydraulics && fillPercent !== displayedFill) {
      pumpStatus.textContent = fillPercent < 0 ? 'Intake off · Basin on standby' :
        fillPercent === 100 ? 'Test level reached · Recirculating' : `Canal intake open · Basin filling ${fillPercent}%`;
      displayedFill = fillPercent;
    }
    if (pumpOn !== previousPump) {
      relaySwitch!.material.emissive.set(pumpOn ? '#48a02b' : '#000000');
      relaySwitch!.material.emissiveIntensity = .75;
    }
    if (area !== previousArea || pumpOn !== previousPump || contacts !== previousContacts) {
      castButton.hidden = area !== 'works' || !pumpOn || !activity;
      objective.textContent = area !== 'works' ? areas[area].guide : !pumpOn ? 'Find the pump relay.' :
        !activity ? 'Relay restored. Check the inspection basin.' :
          contacts ? `Survey confirmed · ${contacts} ${contacts === 1 ? 'contact' : 'contacts'} recorded.` :
            `Survey online. Aim at a calibration float and ${showingPad ? 'press RB' : touch ? 'tap Cast' : 'press Q'}.`;
      previousArea = area;
      previousPump = pumpOn;
      previousContacts = contacts;
    }
    for (let i = 0; i < doorTravel.length; i++) {
      const door = actors.doors[i];
      doorTravel[i] = mix(door.previous, door.current, alpha);
    }
    const door = actors.doors[actors.doorTarget];
    const target = walk.doors[actors.doorTarget]?.id === bridgeDoor.id ? 'bridge gate' : 'garden doors';
    const label = door ? `${door.open ? 'Close' : 'Open'} ${target}` : state[13] === 1 ? 'Restore relay' : '';
    const prompt = label && (showingPad || !touch) ? `${showingPad ? 'X' : 'E'}  /  ${label}` : label;
    if (prompt !== previousAction) {
      action.hidden = !prompt;
      action.textContent = prompt;
      previousAction = prompt;
    }
    const lockedProof = d.phase !== null || d.flat;
    heritage?.update(seconds, d, reduced, doorTravel);
    if (!inspectionPose) heritageWater?.track(time, state[6], state[7], state[8], step);
    heritage?.soles.update(time, step, state[9], soaked && grounded, Math.abs(state[7]) < .002, lockedProof || inspectionPose !== null);
    heritageWater?.update(seconds, inspectionPose?.eye[0] ?? state[6], inspectionPose?.eye[2] ?? state[8], d, reduced);
    optics?.update(camera, seconds, pumpOn, d, fill);
    atmosphere?.update(seconds, pumpOn, fill, lockedProof);
    activity?.update(actors.previous, actors.current, alpha);
    if (inspectionLight) {
      const drone = actors.current.find(actor => actor.kind === 'drone');
      const roller = actors.current.find(actor => actor.id === state[poseFields.scanTarget]);
      const scan = state[22];
      inspectionLight.intensity = drone ? mix(5.2, 10.4, scan) : 0;
      if (drone) {
        const from = actors.previous.find(actor => actor.id === drone.id) ?? drone;
        inspectionLight.position.set(mix(from.x, drone.x, alpha), mix(from.y, drone.y, alpha) - .08, mix(from.z, drone.z, alpha));
        inspectionLight.target.position.copy(inspectionLight.position);
        inspectionLight.target.position.y -= 1.4;
        if (roller && scan > 0) {
          front.set(roller.x, roller.y - .12, roller.z);
          inspectionLight.target.position.lerp(front, scan);
        }
      }
    }
    if (previousRailLift !== d.railLift) {
      renderer.shadowMap.needsUpdate = true;
      previousRailLift = d.railLift;
    }
    renderer.render(world, camera);
    const launches = state[19];
    if (launches !== previousLaunches) {
      lastCast = launches > previousLaunches ? seconds : -Infinity;
      previousLaunches = launches;
    }
    if (pumpOn && !lockedProof && !inspectionPose)
      instrument?.draw(renderer, camera, seconds, seconds - lastCast, crouched, reduced);
    if (!presented && state[0] > 0) {
      canvas.removeAttribute('data-loading');
      status.hidden = true;
      hud.hidden = false;
      presented = true;
    }
    if (state[18] === 1 && activeReplay) {
      const resolve = activeReplay;
      activeReplay = null;
      resolve(snapshot());
    }
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('webglcontextlost', () => pause(true));
  requestAnimationFrame(frame);
}

start().catch(showError);
