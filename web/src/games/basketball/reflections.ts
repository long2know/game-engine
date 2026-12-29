import * as THREE from 'three';
import { canvas, print } from '../football/stadium-art.ts';

// Project a soft ellipsoid mirrored below y=0 onto the floor. Its vertical extent
// stretches towards the camera, while its width shrinks with reflected depth.
export function reflection(frame: THREE.Matrix4, eye: THREE.Vector3,
  x: number, y: number, z: number, radius: number, height: number) {
  const dx = eye.x - x, dz = eye.z - z, distance = Math.hypot(dx, dz);
  const along = distance ? dx / distance : 0, across = distance ? dz / distance : 1;
  const t = y / (eye.y + y), width = radius * (1 - t);
  const length = (1 - t) * Math.hypot(radius, height * distance / (eye.y + y));
  return frame.set(across * width, 0, along * length, x + dx * t,
    0, 1, 0, .008, -along * width, 0, across * length, z + dz * t, 0, 0, 0, 1);
}

export function courtReflections(scene: THREE.Scene, eye: THREE.Vector3, low: boolean) {
  const ctx = canvas(64, 64), fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#ffffff');
  fade.addColorStop(.36, '#ffffffbd');
  fade.addColorStop(1, '#ffffff00');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const count = 10 * (low ? 3 : 4) + 2;
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  plane.setAttribute('color', tint.setUsage(THREE.DynamicDrawUsage));
  const marks = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({
    map: print(ctx, 1), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
  }), count);
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marks.frustumCulled = false;
  marks.renderOrder = -2;
  scene.add(marks);

  const frame = new THREE.Matrix4(), color = new THREE.Color();
  let next = 0;
  function patch(x: number, y: number, z: number, radius: number, height: number, ink: number, opacity: number) {
    reflection(frame, eye, x, y, z, radius, height);
    const edge = Math.max(Math.abs(frame.elements[12] - 14) / 16.5, Math.abs(frame.elements[14]) / 9.05);
    color.setHex(ink);
    tint.setXYZW(next, color.r, color.g, color.b, opacity * (1 - THREE.MathUtils.smoothstep(edge, .86, 1)));
    marks.setMatrixAt(next++, frame);
  }
  function player({ x, z, yaw }: { x: number; z: number; yaw: number }, home: boolean) {
    const dx = .16 * Math.sin(yaw), dz = .16 * Math.cos(yaw);
    patch(x - dx, .36, z + dz, .19, .41, 0x553328, .16);
    patch(x + dx, .36, z - dz, .19, .41, 0x553328, .16);
    patch(x, 1.1, z, .49, .79, home ? 0x06334e : 0xfffcf5, home ? .18 : .29);
    if (!low) patch(x, 1.75, z, .43, .47, 0x5b342c, .075);
  }
  function finish({ x, y, z }: THREE.Vector3) {
    if (y < 1.6) patch(x, y, z, .16 + .095 * y, .17 + .13 * y, 0xf4550a,
      .48 * (1 - THREE.MathUtils.smoothstep(y, .1, 1.6)));
    patch(x, 0, z, .19 + .055 * y, 0, 0x190f0a, .74 / (1 + .74 * y));
    marks.count = next;
    marks.instanceMatrix.needsUpdate = tint.needsUpdate = true;
    next = 0;
  }
  return { player, finish };
}
