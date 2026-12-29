import * as THREE from 'three';
import { boxer, type Fighter } from './boxer';
import { sample } from './boxer-pose';
import { rig } from './boxer-rig';
import type { Frame } from './match';

function contacts(scene: THREE.Scene) {
  const size = 48, texels = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) {
    const x = 2 * (i % size + .5) / size - 1, y = 2 * (Math.floor(i / size) + .5) / size - 1;
    texels[i * 4 + 3] = 255 * Math.max(0, 1 - x * x - y * y) ** 2;
  }
  const map = new THREE.DataTexture(texels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const capacity = 24, color = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4).fill(1), 4);
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  plane.setAttribute('color', color.setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.MeshBasicMaterial({ color: 0x111725, map, vertexColors: true,
    transparent: true, toneMapped: false, depthWrite: false });
  const marks = new THREE.InstancedMesh(plane, material, capacity);
  marks.name = 'Canvas / contact shadows';
  marks.frustumCulled = false;
  marks.renderOrder = -1;
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(marks);
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  function spot(point: THREE.Vector3, w: number, d: number, alpha: number, yaw: number) {
    if (alpha <= 0) return;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    m.set(w * c, 0, d * s, point.x, 0, 1, 0, .004, -w * s, 0, d * c, point.z, 0, 0, 0, 1);
    color.setW(marks.count, alpha);
    marks.setMatrixAt(marks.count++, m);
  }
  return (pair: Fighter[]) => {
    marks.count = 0;
    for (const { mesh, hip, head, limbs } of pair) {
      const world = () => v.applyQuaternion(mesh.quaternion).add(mesh.position);
      const yaw = mesh.rotation.y;
      v.copy(hip.position);
      spot(world(), .63, .47, .2, yaw);
      v.copy(head.position);
      spot(world(), .23, .21, .66 - 1.53 * v.y, yaw);
      v.lerpVectors(head.position, hip.position, .54);
      spot(world(), .66, .43, .67 - 1.09 * v.y, yaw);
      for (const { boot, elbow, wrist, knee } of limbs) {
        for (const dx of [-.014, .138]) {
          v.set(dx, -.08, 0).applyQuaternion(boot.quaternion).add(boot.position);
          spot(world(), .177, .119, .75 - 4.3 * v.y, yaw + boot.rotation.y);
        }
        v.copy(knee.position);
        spot(world(), .33, .19, .51 - 1.14 * v.y, yaw);
        v.lerpVectors(elbow.position, wrist.position, .73);
        spot(world(), .31, .18, .56 - 1.74 * v.y, yaw);
      }
    }
    marks.instanceMatrix.needsUpdate = color.needsUpdate = true;
  };
}

export function fighters(scene: THREE.Scene, low: boolean, reduced: boolean) {
  const pair = [boxer(scene, true, low), boxer(scene, false, low)], shadows = contacts(scene);
  const [blue, red] = pair.map(rig);
  function update(a: Frame, b: Frame, alpha: number, seconds: number, cut: boolean) {
    const t = cut || a.phase !== b.phase ? 1 : alpha;
    const harbor = sample(a, b, 0, t, seconds, reduced), mesa = sample(a, b, 1, t, seconds, reduced);
    // Pose both guards first, then solve either glove against the other
    // fighter's animated face, ribs or block, independent of update order.
    blue.stance(harbor);
    red.stance(mesa);
    blue.hands(harbor, red, mesa);
    red.hands(mesa, blue, harbor);
    shadows(pair);
  }
  return Object.assign(update, { heads: [blue.face, red.face], hips: [blue.hips, red.hips] });
}
