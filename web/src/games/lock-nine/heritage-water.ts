import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Diagnostics, RenderContext } from '../../scene';
import { baths, bathWindows, pool } from './heritage-layout';
import { bathVertex, bathFragment } from './heritage-water-surface';
import { createBathToys } from './heritage-water-toys';
import { createBathWakes } from './heritage-water-wakes';
import { createShowers, showerAt } from './heritage-water-showers';
import type { HeritageLight } from './heritage';
import type { HeritageMaterials } from './heritage-materials';
import { makePoolRoundel } from './heritage-mosaic';

export function createHeritageWater(ctx: RenderContext, camera: THREE.PerspectiveCamera,
  pane: THREE.Texture, light: HeritageLight, materials: HeritageMaterials) {
  const width = pool.right - pool.left, length = pool.far - pool.near;
  const geometry = new THREE.PlaneGeometry(width, length, Math.ceil(width * 14), Math.ceil(length * 14));
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += .08;
  const wakes = createBathWakes(pool);
  const high = ctx.renderer.getPixelRatio() >= 1;
  const sun = ctx.scene.sun;
  const toSun = new THREE.Vector3(...sun.toSun).normalize();
  const value = <T>(v: T) => ({ value: v });
  const water = new Reflector(geometry, {
    textureWidth: high ? 640 : 384,
    textureHeight: high ? 360 : 216,
    clipBias: .0003,
    multisample: 0,
    shader: {
      name: 'Heritage bath water',
      uniforms: {
        tDiffuse: value(null), color: value(null), textureMatrix: value(null),
        pool: value(new THREE.Vector4(pool.left, pool.near, pool.right, pool.far)),
        levels: value(new THREE.Vector2(pool.water, pool.floor)),
        stepSize: value(new THREE.Vector2(pool.tread, pool.rise)),
        eastWall: value(baths.right + .055), skyTint: value(new THREE.Color(...ctx.scene.sky.tint)),
        windows: value(bathWindows.map(w => new THREE.Vector4(w.center, w.width / 2, w.bottom, w.top))),
        windowRises: value(bathWindows.map(w => w.rise)),
        toSun: value(toSun), sunColor: value(new THREE.Color(...sun.color)),
        sunEnergy: value(sun.intensity),
        ringAt: value(new THREE.Vector3()), ballAt: value(new THREE.Vector3()), ringUp: value(new THREE.Vector3()),
        wakeCount: value(0), wakeFronts: value(wakes.fronts),
        phase: value(0), waveStrength: value(.59),
        bendOn: value(1), focusOn: value(1), reflectOn: value(0), giOn: value(1), sunOn: value(1),
      },
      vertexShader: bathVertex,
      fragmentShader: bathFragment,
    },
  });
  water.name = 'Heritage bath / water';
  water.position.set(pool.left + width / 2, pool.water, pool.near + length / 2);
  water.rotation.x = -Math.PI / 2;
  ctx.world.add(water);

  const uniforms = (water.material as THREE.ShaderMaterial).uniforms;
  Object.assign(uniforms, light.probes.baths, {
    pane: value(pane), roundel: value(makePoolRoundel()),
    bathGlaze: value(light.detail.tile.map), glazeGain: value(light.detail.tile.gain),
  });
  const toys = createBathToys(ctx.world, uniforms.ringAt.value, uniforms.ballAt.value, uniforms.ringUp.value, wakes.height, materials);
  const showers = createShowers(ctx.world);
  let mirrorsEnabled = true;
  const renderMirror = water.onBeforeRender;
  water.onBeforeRender = function (...args) {
    const eye = camera.matrixWorld.elements;
    // Use the rendered eye, not the player position: review cameras can visit the baths too.
    const reflect = mirrorsEnabled && args[2] === camera && eye[12] >= baths.left - .95 &&
      eye[12] <= baths.right + .95 && eye[13] > pool.water + .06 && eye[13] <= baths.height + .1 &&
      eye[14] >= baths.near - 1.1 && eye[14] <= baths.far + 1.1;
    uniforms.reflectOn.value = Number(reflect);
    if (reflect) renderMirror.apply(this, args);
  };

  return {
    showerAt,
    track: wakes.track,
    reset: wakes.reset,
    update(seconds: number, x: number, z: number, diagnostics: Diagnostics, reduced: boolean) {
      const lockedPhase = diagnostics.phase ?? (diagnostics.flat ? 0 : null);
      const phase = lockedPhase ?? (reduced ? 0 : seconds);
      const strength = diagnostics.flat ? 0 : .59;
      mirrorsEnabled = diagnostics.reflect;
      uniforms.phase.value = phase;
      uniforms.waveStrength.value = strength;
      uniforms.wakeCount.value = wakes.sample(seconds, lockedPhase === null && !reduced);
      uniforms.giOn.value = Number(diagnostics.gi);
      uniforms.bendOn.value = Number(diagnostics.bend);
      uniforms.focusOn.value = Number(diagnostics.focus);
      uniforms.sunOn.value = Number(diagnostics.waterSun);
      toys(phase, strength);
      showers(showerAt(x, z), lockedPhase ?? seconds, reduced);
    },
  };
}
