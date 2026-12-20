import * as THREE from 'three';
import { createWebGL, fitViewport, startManaged, warmViewports, webGLContextLost } from '../../engine/browser-host';
import { titleAssetBase } from '../../hosting/title-entry';
import { broadcast, type View } from './broadcast';
import { byId, footballControls } from './controls';
import { fieldView } from './field';
import { createMatch, type FootballBridge, type Frame } from './match';
import { createStadium } from './stadium';
import './football.css';

declare global {
  interface Window {
    football?: { snapshot(): Frame & { view: View; eye: number[]; paused: boolean; replaying: boolean } };
  }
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
  byId('status').textContent = error instanceof Error ? error.message : 'Football could not start. Reload to retry.';
}

async function start() {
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
  const scene = new THREE.Scene(), direct = broadcast(eye, reduced);
  const runtime = startManaged<{ BrowserBridge: FootballBridge }>(titleAssetBase(), 'Browser.dll');
  const stadium = createStadium(scene, low);
  const { BrowserBridge: bridge } = await runtime;
  const match = createMatch(bridge, params.get('rules') === 'college');
  const athletes = fieldView(scene, bridge, low, clean);
  const controls = footballControls(match, canvas);
  let shown = match.state, view = controls.view, wasReplay = false, last: number | undefined, seconds = 0;
  function prepare(dt: number) {
    const { x, z, sprint } = controls.input();
    const { before, after, alpha } = match.advance(dt, x, z, sprint);
    const cut = wasReplay !== match.replaying || shown.homeOffense !== after.homeOffense ||
      Math.abs(shown.lineX - after.lineX) > 15 || after.tick < shown.tick;
    shown = after;
    view = controls.view;
    wasReplay = match.replaying;
    direct(after, view, dt, cut);
    if (!reduced) seconds += dt;
    stadium.update(after.college, seconds);
    athletes(before, after, alpha, dt, seconds);
    controls.update(after, eye);
  }
  byId('status').textContent = 'Warming up the teams...';
  prepare(0);
  await warmViewports(renderer, scene, eye, [() => prepare(0)]);
  if (failed) return;
  if (review) window.football = { snapshot: () => ({
    ...shown, view, eye: eye.position.toArray(), paused: controls.paused, replaying: wasReplay,
  }) };
  function render(now: number) {
    if (failed) return;
    try {
      if (controls.paused) last = undefined;
      else {
        prepare(last === undefined ? 0 : Math.min(.2, (now - last) / 1000));
        last = now;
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
  }
}

start().catch(fail);
