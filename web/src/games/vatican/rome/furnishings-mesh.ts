import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2, Vec3 } from '../../../scene';
import { brush } from '../art';
import { inset } from '../basilica-masonry';
import type { Rect } from '../museums-paint';

export interface Placement { at: Vec3; yaw: number }

export function strut(a: Vec3, b: Vec3, r: number, top = r, sides = 4) {
  const p = new THREE.Vector3(...a), axis = new THREE.Vector3(...b).sub(p);
  const center = p.addScaledVector(axis, .5);
  const g = new THREE.CylinderGeometry(top, r, axis.length(), sides, 1, true);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()))
    .translate(center.x, center.y, center.z);
}

export function tint(g: THREE.BufferGeometry, color: number) {
  const rgb = new Uint8Array(g.getAttribute('position').count * 3);
  if (color === 0xffffff) rgb.fill(255);
  else {
    const c = new THREE.Color(color).multiplyScalar(255);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true));
}

// Keep the indexed parts of each repeated design in one textured draw.
export class Pattern {
  private readonly parts: THREE.BufferGeometry[] = [];
  constructor(private readonly atlas: Vec2) {}

  add(tile: Rect, g: THREE.BufferGeometry, at: Vec3 = [0, 0, 0], color = 0xffffff) {
    tint(g, color);
    this.parts.push(inset(g.translate(...at), ...tile, this.atlas));
  }

  geometry() { return mergeGeometries(this.parts); }
}

export function instances(root: THREE.Group, name: string, geometry: THREE.BufferGeometry,
  material: THREE.Material, placements: Placement[]) {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length), matrix = new THREE.Matrix4();
  mesh.name = name;
  for (const [i, { at, yaw }] of placements.entries())
    mesh.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(...at));
  root.add(mesh);
  return mesh;
}

// A separate clamped mask keeps adjacent atlas colours out of the tiny foot shadows.
export function contactShade() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = brush(canvas), shadow = c.createRadialGradient(32, 32, 0, 32, 32, 31);
  shadow.addColorStop(0, '#170e09a8');
  shadow.addColorStop(.37, '#170e0962');
  shadow.addColorStop(1, '#170e0900');
  c.fillStyle = shadow;
  c.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ name: 'Ombre', map,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
