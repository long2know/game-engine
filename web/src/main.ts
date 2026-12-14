import * as THREE from 'three';
import release from '../release.json';
import {
  type GameState, type Pose, type Preset, type RenderContext, type ReplayFile,
  type ReviewApi, type SceneFile, type SceneMesh, type Diagnostics, type Stage, normalDiagnostics,
} from './scene';
import './style.css';

interface Bridge {
  Load(scene: string): void;
  Frame(dt: number, x: number, z: number, yaw: number, pitch: number, buttons: number): number[];
  Pause(paused: boolean): void;
  Reset(): void;
  LoadReplay(data: string): void;
  InputLog(): string;
}

type RuntimeModule = {
  dotnet: {
    create(): Promise<{
      getAssemblyExports(assembly: string): Promise<{ BrowserBridge: Bridge }>;
      runMain(assembly: string, args: string[]): Promise<number>;
    }>;
  };
};
type Optics = { update(camera: THREE.PerspectiveCamera, seconds: number, pumpOn: boolean, d: Diagnostics): void };
type OpticsModule = { createOptics(ctx: RenderContext): Promise<Optics> };
type DressModule = { dressRoom(ctx: RenderContext): Promise<void> };

declare global {
  interface Window { lockNine?: ReviewApi }
}

const opticsModules = import.meta.glob<OpticsModule>('./optics.ts');
const dressModules = import.meta.glob<DressModule>('./dressing.ts');
const byId = <T extends HTMLElement>(id: string) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}.`);
  return el as T;
};
const status = byId('status');
const params = new URLSearchParams(location.search);
const review = params.get('review') === '1';
const baseUrl = new URL('./', location.href);
const eye = 1.65;
const exposure = 0.96;
const buttons = { use: 1, light: 2 };
const mix = THREE.MathUtils.lerp;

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
      color: surface.color, roughness: surface.roughness, metalness: surface.metalness,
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
  const preset: Preset = params.get('preset') === 'Low' ? 'Low' : 'High';
  if (review) document.body.dataset.review = '';
  const canvas = byId<HTMLCanvasElement>('view');
  const context = canvas.getContext('webgl2', { alpha: false, antialias: preset === 'High' });
  if (!context) throw new Error('WebGL2 is required.');
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(preset === 'High' ? 1 : .72);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;

  const sceneResponse = await fetch(new URL('scene/w1.json', baseUrl));
  if (!sceneResponse.ok) throw new Error(`Scene request failed: HTTP ${sceneResponse.status}`);
  const sceneText = await sceneResponse.text();
  const scene: SceneFile = JSON.parse(sceneText);
  const bootUrl = new URL('_framework/dotnet.js', baseUrl);
  const { dotnet }: RuntimeModule = await import(/* @vite-ignore */ bootUrl.href);
  const runtime = await dotnet.create();
  const { BrowserBridge: bridge } = await runtime.getAssemblyExports('Browser.dll');
  await runtime.runMain('Browser.dll', []);
  bridge.Load(sceneText);

  const world = new THREE.Scene();
  world.background = new THREE.Color(stage === 'graybox' ? '#b1bac1' : '#c8c0ab');
  if (stage !== 'graybox') addExteriorLight(world);
  const camera = new THREE.PerspectiveCamera(scene.fov, 1, .035, 65);
  camera.rotation.order = 'YXZ';
  const hemi = new THREE.HemisphereLight('#a9c5e1', '#534c35', stage === 'graybox' ? .88 : .43);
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
  sun.shadow.bias = -.00010;
  sun.shadow.normalBias = .018;
  const flashlight = new THREE.SpotLight('#fff0d4', 36, 16, .43, .52, 2);
  flashlight.visible = false;
  world.add(hemi, sun, sun.target, flashlight, flashlight.target);
  const renderContext: RenderContext = { scene, renderer, world, sun, objects: new Map(), baseUrl };
  buildWorld(renderContext);

  const relaySwitch = renderContext.objects.get(scene.relay.id);
  if (!relaySwitch) throw new Error(`No visible relay '${scene.relay.id}'.`);
  let optics: Optics | null = null;
  if (stage === 'graybox') {
    giveBasinDepth(renderContext);
  } else {
    const loadOptics = opticsModules['./optics.ts'];
    if (!loadOptics) throw new Error('The optics checkpoint has not been built.');
    optics = await (await loadOptics()).createOptics(renderContext);
    if (stage === 'dressed') {
      const loadDressing = dressModules['./dressing.ts'];
      if (!loadDressing) throw new Error('The dressed checkpoint has not been built.');
      await (await loadDressing()).dressRoom(renderContext);
    }
  }
  renderer.shadowMap.needsUpdate = true;

  const keys = new Set<string>();
  const pauseMenu = byId('pause');
  const motionButton = byId<HTMLButtonElement>('motion');
  const objective = byId('objective');
  const action = byId('action');
  const controls = byId('controls');
  const controlKeys = 'WASD walk · E relay · F light · M reduced motion · Esc pause';
  controls.textContent = `Click to look · ${controlKeys}`;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motionPreference.matches || localStorage.getItem('lock-nine:motion') === 'reduced';
  let inspectionPose: Pose | null = null;
  let d: Diagnostics = { ...normalDiagnostics };
  let yawDelta = 0;
  let pitchDelta = 0;
  let queued = 0;
  let activeReplay: ((state: GameState) => void) | null = null;
  let state = bridge.Frame(0, 0, 0, 0, 0, 0);
  let presented = false;
  let lastTime: number | null = null;
  let previousPump = false;
  let previousCanUse = false;
  let sway = 0;
  let previousRailLift = d.railLift;

  function snapshot(): GameState {
    return {
      tick: state[0], x: state[6], y: state[7], z: state[8], yaw: state[9], pitch: state[10],
      paused: state[12] === 1, canUse: state[13] === 1, pumpOn: state[14] === 1, relayUses: state[15], relayTick: state[16],
    };
  }

  function clearInput() {
    keys.clear();
    yawDelta = pitchDelta = queued = 0;
    lastTime = null;
  }

  function pause(paused: boolean) {
    bridge.Pause(paused);
    state = bridge.Frame(0, 0, 0, 0, 0, 0);
    pauseMenu.hidden = !paused;
    clearInput();
  }

  function reset() {
    if (activeReplay) throw new Error('Cannot reset an active replay.');
    bridge.Reset();
    inspectionPose = null;
    state = bridge.Frame(0, 0, 0, 0, 0, 0);
    pauseMenu.hidden = true;
    sway = 0;
    clearInput();
  }

  function updateMotionButton() { motionButton.setAttribute('aria-pressed', String(reduced)); }
  function toggleMotion() {
    reduced = !reduced;
    localStorage.setItem('lock-nine:motion', reduced ? 'reduced' : 'full');
    updateMotionButton();
  }

  function requestLook() {
    canvas.focus({ preventScroll: true });
    if (inspectionPose || activeReplay || document.pointerLockElement === canvas || !canvas.requestPointerLock)
      return;
    try {
      Promise.resolve(canvas.requestPointerLock()).catch(() => {
        controls.textContent = `Arrow keys to look · ${controlKeys}`;
      });
    } catch (error) {
      console.warn('Pointer lock could not start. Arrow keys remain available.', error);
    }
  }

  function useRelay() { queued |= buttons.use; }

  const handled = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyR', 'KeyF', 'KeyG', 'KeyM',
    'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  window.addEventListener('keydown', event => {
    if (!handled.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (activeReplay) return;
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'Escape') {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      else pause(!snapshot().paused);
    }
    if (event.code === 'KeyR') reset();
    if (event.code === 'KeyM') toggleMotion();
    if (event.code === 'KeyG') d = { ...d, gi: !d.gi };
    if (snapshot().paused) return;
    if (event.code === 'KeyE') useRelay();
    if (event.code === 'KeyF') queued |= buttons.light;
  });
  window.addEventListener('keyup', event => { keys.delete(event.code); });
  window.addEventListener('mousemove', event => {
    if (document.pointerLockElement !== canvas || snapshot().paused) return;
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
    clearInput();
    if (document.hidden && !activeReplay) pause(true);
  });
  canvas.addEventListener('click', () => { if (!snapshot().paused) requestLook(); });
  byId('resume').addEventListener('click', () => { pause(false); requestLook(); });
  byId('reset').addEventListener('click', reset);
  motionButton.addEventListener('click', toggleMotion);
  updateMotionButton();

  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  if (review) window.lockNine = {
    stage, preset, scene, exposure,
    get bakeReady() { return optics !== null; },
    get presented() { return presented; },
    snapshot, pause, reset,
    setPose(id) {
      inspectionPose = id === null ? null : scene.poses.find(p => p.id === id) ?? null;
      if (id !== null && !inspectionPose) throw new Error(`Unknown pose: ${id}`);
    },
    async setDiagnostics(values) { d = { ...d, ...values }; },
    playReplay(file) {
      if (activeReplay) throw new Error('A replay is already active.');
      reset();
      bridge.LoadReplay(JSON.stringify(file));
      state = bridge.Frame(0, 0, 0, 0, 0, 0);
      return new Promise(resolve => { activeReplay = resolve; });
    },
    inputLog: () => JSON.parse(bridge.InputLog()),
  };

  const front = new THREE.Vector3();
  function frame(now: number) {
    const dt = lastTime === null ? 0 : (now - lastTime) * .001;
    lastTime = now;
    const axis = (plus: string, minus: string) => Number(keys.has(plus)) - Number(keys.has(minus));
    const x = activeReplay ? 0 : axis('KeyD', 'KeyA');
    const z = activeReplay ? 0 : axis('KeyW', 'KeyS');
    state = bridge.Frame(dt, x, z, yawDelta + axis('ArrowRight', 'ArrowLeft') * dt * 1.25,
      pitchDelta + axis('ArrowUp', 'ArrowDown') * dt * 1.1, queued);
    yawDelta = pitchDelta = queued = 0;
    const alpha = state[11];
    const walking = Math.hypot(state[6] - state[1], state[8] - state[3]) > .003 && state[12] === 0;
    sway = mix(sway, walking ? 1 : 0, Math.min(1, dt * 10));
    const bob = reduced || review ? 0 : Math.sin((state[0] + alpha) * .175) * .021 * sway;
    if (inspectionPose) {
      camera.position.set(...inspectionPose.eye);
      camera.rotation.set(inspectionPose.pitch, -inspectionPose.yaw, 0);
    } else {
      camera.position.set(mix(state[1], state[6], alpha), mix(state[2], state[7], alpha) + eye + bob,
        mix(state[3], state[8], alpha));
      camera.rotation.set(mix(state[5], state[10], alpha), -mix(state[4], state[9], alpha), 0);
    }
    camera.updateMatrixWorld();
    flashlight.visible = state[17] === 1;
    if (flashlight.visible) {
      flashlight.position.copy(camera.position);
      camera.getWorldDirection(front);
      flashlight.target.position.copy(camera.position).addScaledVector(front, 5);
    }
    const pumpOn = state[14] === 1;
    if (pumpOn !== previousPump) {
      relaySwitch!.material.emissive.set(pumpOn ? '#48a02b' : '#000000');
      relaySwitch!.material.emissiveIntensity = .75;
      objective.textContent = pumpOn ? 'Relay restored. Check the inspection basin.' : 'Find the pump relay.';
      previousPump = pumpOn;
    }
    const canUse = state[13] === 1;
    if (canUse !== previousCanUse) {
      action.textContent = canUse ? 'E  /  Restore relay' : '';
      previousCanUse = canUse;
    }
    optics?.update(camera, (state[0] + alpha) / 60, pumpOn, d);
    if (previousRailLift !== d.railLift) {
      renderer.shadowMap.needsUpdate = true;
      previousRailLift = d.railLift;
    }
    renderer.render(world, camera);
    if (!presented && state[0] > 0) {
      status.hidden = true;
      byId('hud').hidden = false;
      presented = true;
    }
    if (state[18] === 1 && activeReplay) {
      const resolve = activeReplay;
      activeReplay = null;
      resolve(snapshot());
    }
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    showError(new Error('WebGL context lost. Reload to restart the shift.'));
    pause(true);
  });
  requestAnimationFrame(frame);
}

start().catch(showError);
