import * as THREE from 'three';
import type { Frame } from './match';
import { ring } from './ring';
import { ringside } from './ringside';
import { pavilion } from './venue';

function lights(scene: THREE.Scene, low: boolean) {
  const key = new THREE.DirectionalLight(0xffefdd, 2.86);
  key.position.set(-4.1, 7.8, 4.7);
  key.castShadow = !low;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5.2, right: 5.2, bottom: -5, top: 5, near: 1, far: 18 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.intensity = .78;
  key.shadow.radius = 4.2;
  key.shadow.bias = -.00014;
  key.shadow.normalBias = .006;
  const rim = new THREE.DirectionalLight(0xb4d9ff, 2.16);
  rim.position.set(3.4, 4.5, -6.2);
  const fill = new THREE.DirectionalLight(0xffe5d4, .84);
  fill.position.set(5.4, 2.8, 4.1);
  scene.add(key, key.target, rim, fill, new THREE.HemisphereLight(0xe4f2ff, 0xafa5a5, 1.32));
  scene.background = new THREE.Color(0x050b18);
  scene.fog = new THREE.Fog(0x101c34, 8, 37);
  return scene.fog;
}

export function arena(scene: THREE.Scene, eye: THREE.PerspectiveCamera, low: boolean, reduced: boolean) {
  const haze = lights(scene, low), hardware = ring(scene, low);
  const staff = ringside(scene, low), crowd = pavilion(scene, low, reduced);
  return (seconds: number, frame: Frame) => {
    haze.near = Math.max(8, eye.position.length() + 3.8);
    haze.far = haze.near + 29;
    hardware(eye.position, frame);
    staff(eye.position);
    crowd(seconds, frame);
  };
}
