import * as THREE from 'three';
import { createWebGL, fitViewport, startManaged, warmViewports, webGLContextLost } from '../../engine/browser-host';
import { titleAssetBase } from '../../hosting/title-entry';
import { byId } from './controls';
import './hud.css';

export interface Venue {
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  eye: THREE.PerspectiveCamera;
  params: URLSearchParams;
  clean: boolean;
  low: boolean;
  reduced: boolean;
}

interface Game {
  controls: { poll(): void; readonly paused: boolean };
  prepare(dt: number, seconds: number): void;
  review(): void;
}

const loading = byId('loading'), hud = byId('hud');
let failed = false;
function fail(error: unknown) {
  console.error(error);
  if (failed) return;
  failed = true;
  byId<HTMLDialogElement>('menu').close();
  hud.hidden = true;
  loading.hidden = false;
  loading.dataset.error = '';
  byId('status').textContent = error instanceof Error ? error.message : 'The game could not start. Reload to retry.';
}

async function start<Bridge>(setup: (venue: Venue, bridge: Bridge) => Game) {
  const params = new URLSearchParams(location.search);
  const review = params.get('review') === '1', clean = review && params.get('hud') !== '1';
  const low = params.has('preset') ? params.get('preset') === 'Low' : matchMedia('(pointer: coarse)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = byId<HTMLCanvasElement>('view');
  const renderer = createWebGL(canvas, !low, low ? .85 : 1, 1);
  renderer.shadowMap.enabled = renderer.shadowMap.autoUpdate = !low;
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    fail(new Error(webGLContextLost));
  });
  const eye = new THREE.PerspectiveCamera(32, 1, .15, 430);
  fitViewport(canvas, renderer, eye);
  const scene = new THREE.Scene();
  const { BrowserBridge: bridge } = await startManaged<{ BrowserBridge: Bridge }>(titleAssetBase(), 'Browser.dll');
  byId('status').textContent = 'Warming up the athletes...';
  const game = setup({ scene, canvas, eye, params, clean, low, reduced }, bridge);
  game.prepare(0, 0);
  await warmViewports(renderer, scene, eye, [() => game.prepare(0, 0)]);
  if (failed) return;
  let last: number | undefined, seconds = 0;
  function render(now: number) {
    if (failed) return;
    try {
      game.controls.poll();
      if (game.controls.paused) last = undefined;
      else {
        const dt = last === undefined ? 0 : Math.min(.2, (now - last) / 1000);
        last = now;
        if (!reduced) seconds += dt;
        game.prepare(dt, seconds);
        renderer.render(scene, eye);
      }
      requestAnimationFrame(render);
    } catch (error) { fail(error); }
  }
  render(performance.now());
  if (!failed) {
    loading.hidden = true;
    hud.hidden = false;
    if (clean) hud.style.visibility = 'hidden';
    if (review) game.review();
  }
}

export function sideline<Bridge>(setup: (venue: Venue, bridge: Bridge) => Game) {
  void start(setup).catch(fail);
}
