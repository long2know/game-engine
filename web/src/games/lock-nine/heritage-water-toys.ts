import * as THREE from 'three';
import { surfaceHeight } from '../../optics-caustics';
import { pool } from './heritage-layout';
import type { HeritageMaterials } from './heritage-materials';

export const ringRadius = .395;
export const ballRadius = .246;
export const ringTube = .121;
export const ringScale = .77;

const cream = [238, 222, 181] as const;
const coral = [203, 86, 56] as const;
const ballPanels = [[231, 171, 75], cream, [65, 139, 158], cream, coral, cream, [61, 110, 108], cream];

function vinyl(name: string, panels: readonly (readonly number[])[], stripe: boolean) {
  const width = 256, height = 64;
  const data = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const u = (i + .5) / width * panels.length, v = (j + .5) / height;
    const index = Math.floor(u), seam = Math.min(u - index, index + 1 - u);
    const pole = Math.min(v, 1 - v);
    const color = !stripe && pole < .065 ? cream : panels[index];
    const finish = (.96 + .035 * Math.sin(i * 16.23 + j * 7.24)) *
      (seam < .021 || (!stripe && Math.abs(pole - .065) < .011) ? .83 : 1);
    const at = (j * width + i) * 4;
    for (let c = 0; c < 3; c++) data[at + c] = Math.round(color[c] * finish);
    data[at + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = `Heritage bath / ${name} vinyl`;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({
    map: texture, roughness: .36, clearcoat: .43, clearcoatRoughness: .33,
  });
}

export function createBathToys(world: THREE.Scene, ringAt: THREE.Vector3, ballAt: THREE.Vector3,
  ringUp: THREE.Vector3, wakeHeight: (x: number, z: number) => number, materials: HeritageMaterials) {
  const valveMaterial = new THREE.MeshStandardMaterial({ color: '#c4ae88', roughness: .51 });
  const valveGeometry = new THREE.CylinderGeometry(.019, .025, .009, 18);

  const ring = new THREE.Group();
  ring.name = 'Heritage bath / coral swim ring';
  const ringGeometry = new THREE.TorusGeometry(ringRadius, ringTube, 24, 96).rotateX(-Math.PI / 2).scale(1, ringScale, 1);
  ring.add(new THREE.Mesh(ringGeometry, materials.bind('baths', vinyl('ring',
    [coral, coral, cream, coral, cream, coral, coral, cream], true), 'vinyl')));
  const weld = new THREE.Mesh(
    new THREE.TorusGeometry(ringRadius + ringTube, .0036, 8, 96).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#ae765b', roughness: .54 }),
  );
  const ringValve = new THREE.Mesh(valveGeometry, valveMaterial);
  ringValve.position.set(-.15, .091, -.366);
  ring.add(weld, ringValve);

  const ball = new THREE.Group();
  ball.name = 'Heritage bath / panelled beach ball';
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(ballRadius, 56, 32),
    materials.bind('baths', vinyl('ball', ballPanels, false), 'vinyl')));
  const ballValve = new THREE.Mesh(valveGeometry, valveMaterial);
  ballValve.position.y = ballRadius - .001;
  ball.add(ballValve);
  world.add(ring, ball);

  const up = new THREE.Vector3(0, 1, 0), ballUp = new THREE.Vector3(), tilt = new THREE.Quaternion();
  const rim = Array.from({ length: 12 }, (_, i) => new THREE.Vector2(Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)));

  // Fit a plane to the water under the contact patch, not the empty centre of the ring.
  function ride(at: THREE.Vector3, normal: THREE.Vector3, radius: number, phase: number, strength: number) {
    let sum = 0, dx = 0, dz = 0;
    for (const dir of rim) {
      const x = at.x + dir.x * radius, z = at.z + dir.y * radius;
      const h = strength * surfaceHeight(x - pool.left, z - pool.near, phase) + wakeHeight(x, z);
      sum += h; dx += h * dir.x; dz += h * dir.y;
    }
    at.y += sum / rim.length;
    normal.set(-2 * dx, radius * rim.length, -2 * dz).normalize();
  }

  function pose(phase: number, strength: number) {
    const swell = phase * .89, drift = phase * .31;
    ringAt.set(-1.32 + strength * .48 * Math.sin(drift), pool.water + .052,
      pool.near + 4.33 + strength * .33 * Math.cos(drift * .79));
    ballAt.set(1.38 + strength * .37 * Math.cos(drift * 1.17), pool.water + ballRadius - .027,
      pool.near + 7.55 + strength * .56 * Math.sin(drift));
    ride(ringAt, ringUp, ringRadius, phase, strength);
    ride(ballAt, ballUp, .084, phase, strength);
    ring.position.copy(ringAt);
    ball.position.copy(ballAt);
    ring.quaternion.setFromUnitVectors(up, ringUp);
    ring.rotateY(-.7 + strength * .32 * Math.sin(drift));
    ball.rotation.set(.49 + strength * .29 * Math.sin(swell * .54), 1.12 + strength * .61 * Math.sin(drift * .7),
      -.61 + strength * .23 * Math.cos(swell * .42));
    ball.quaternion.premultiply(tilt.setFromUnitVectors(up, ballUp.lerp(up, .55).normalize()));
  }
  pose(0, .59);
  return pose;
}
