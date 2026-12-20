import * as THREE from 'three';

type Track = { x: number; z: number; stride: number; yaw: number };

export function between(prev: Track, p: Track, blend: number) {
  const turn = p.yaw - prev.yaw, { lerp } = THREE.MathUtils;
  return {
    x: lerp(prev.x, p.x, blend), z: lerp(prev.z, p.z, blend), stride: lerp(prev.stride, p.stride, blend),
    yaw: prev.yaw + blend * Math.atan2(Math.sin(turn), Math.cos(turn)),
  };
}

export function ink(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({ color, opacity, toneMapped: false, transparent: true, depthWrite: false });
}

export function ring(radius: number, width: number, color: number) {
  return new THREE.Mesh(new THREE.RingGeometry(radius - width, radius, 48).rotateX(-Math.PI / 2), ink(color, .97));
}
