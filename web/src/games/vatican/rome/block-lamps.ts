import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { point } from '../piazza-stone';
import { strut, type Placement } from './furnishings-mesh';
import { streetSeed } from './sites';

export interface FacadeLight {
  at: Vec3; lane: boolean; power: number; yaw?: number;
}

const reach = .74;

function lanterns(s: Studio, fixtures: Placement[]) {
  const taper = (y: number, bottom: number, top: number, height: number) =>
    new THREE.CylinderGeometry(top, bottom, height, 4).rotateY(Math.PI / 4).translate(0, y, 0);
  const parts: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(.139, .394, .072).translate(0, -.46, .028 - reach),
    strut([0, -.362, .043 - reach], [0, -.362, .06], .025),
    strut([0, -.59, .043 - reach], [0, -.362, -.126], .017),
    strut([0, -.39, 0], [0, -.219, 0], .047, .034, 6),
    taper(-.223, .092, .186, .074), taper(.204, .303, .297, .044),
    taper(.294, .298, .062, .139), taper(.404, .056, .022, .086),
  ];
  for (const a of [-1, 1]) for (const b of [-1, 1])
    parts.push(strut([a * .113, -.19, b * .113], [a * .185, .19, b * .185], .016));
  const iron = s.finish('bronze', '#463f37').clone();
  iron.userData.noShadow = true;
  const frame = new THREE.InstancedMesh(mergeGeometries(parts), iron, fixtures.length);
  const glass = new THREE.InstancedMesh(taper(0, .158, .258, .38),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 1.23, .39) }), fixtures.length);
  const intensity = new THREE.InstancedBufferAttribute(new Float32Array(fixtures.length * 3), 3);
  glass.instanceColor = intensity.setUsage(THREE.DynamicDrawUsage);
  frame.name = 'Roma / mensole di ferro';
  glass.name = 'Roma / lanterne';
  for (const mesh of [frame, glass]) {
    mesh.visible = mesh.frustumCulled = false;
    mesh.userData.cameraIgnore = true;
    mesh.raycast = () => {};
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    s.root.add(mesh);
  }
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  let lastX = Infinity, lastZ = Infinity;
  return (x: number, z: number, dusk: boolean) => {
    if (dusk && Math.abs(x - lastX) + Math.abs(z - lastZ) > .5) {
      lastX = x; lastZ = z;
      let count = 0;
      for (const { at, yaw } of fixtures) {
        const d2 = (at[0] - x) ** 2 + (at[2] - z) ** 2;
        if (d2 > 104 ** 2) continue;
        matrix.makeRotationY(yaw).setPosition(...at);
        frame.setMatrixAt(count, matrix);
        glass.setMatrixAt(count, matrix);
        glass.setColorAt(count++, tint.setScalar(1 - THREE.MathUtils.smoothstep(d2, 58 ** 2, 101 ** 2)));
      }
      frame.count = glass.count = count;
      frame.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
      intensity.needsUpdate = true;
    }
    frame.visible = glass.visible = dusk && frame.count > 0;
  };
}

export function streetLamps(s: Studio, lights: FacadeLight[]) {
  const sources: { x: number; y: number; z: number; power: number; halo?: boolean }[] = [];
  const fixtures: Placement[] = [];
  // Reserve the first choices for Via dei Coronari. Thin the rest by address,
  // not survey order, and keep the weaker window pools out of a lantern's core.
  const key = ({ at }: FacadeLight) => streetSeed(at[0], at[2]);
  lights.sort((a, b) => Number(b.lane) - Number(a.lane) || key(a) - key(b));
  for (const lamp of [true, false]) for (const { at, yaw, power, lane } of lights) {
    if (sources.length >= (lamp ? 128 : 256)) break;
    if (lamp !== (yaw !== undefined)) continue;
    const center = yaw === undefined ? at : point(at, yaw)(0, 0, reach);
    const [x, y, z] = center, spacing = lamp ? (lane ? 11 : 18) : (lane ? 4.6 : 9);
    if (sources.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < spacing ** 2)) continue;
    if (yaw === undefined) sources.push({ x, y, z, power });
    else {
      sources.push({ x, y, z, power, halo: true });
      fixtures.push({ at: center, yaw });
    }
  }
  return { sources, update: lanterns(s, fixtures) };
}
