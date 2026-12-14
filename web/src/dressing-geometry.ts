import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SceneMesh, Vec2, Vec3 } from './scene';

const up = new THREE.Vector3(0, 1, 0);
const noRotation = new THREE.Quaternion();
const one = new THREE.Vector3(1, 1, 1);
const axisRotation = (axis: Vec3) => new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(...axis).normalize());

const shadowOnly = new THREE.MeshStandardMaterial({ colorWrite: false, depthWrite: false });

export function replaceVisibleShell(mesh: SceneMesh, shell: THREE.BufferGeometry) {
  const blocker = new THREE.Mesh(mesh.geometry, shadowOnly);
  blocker.name = `${mesh.name} / original shadow shape`;
  blocker.castShadow = mesh.castShadow;
  mesh.add(blocker);
  mesh.castShadow = false;
  mesh.geometry = shell;
}

export function easedLightmappedBox(mesh: SceneMesh, size: Vec3, radius: number) {
  const original = mesh.geometry;
  const baked = original.getAttribute('uv1');
  const eased = new RoundedBoxGeometry(...size, 3, radius);
  if (baked) {
    const position = eased.getAttribute('position');
    const uv1 = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2);
    // Keep each of the six original atlas rectangles; project the rolled edge into its parent face.
    for (const { start, count, materialIndex = 0 } of eased.groups) {
      const face = original.groups.find(group => group.materialIndex === materialIndex)!;
      let u0 = 1, u1 = 0, v0 = 1, v1 = 0;
      for (let i = face.start; i < face.start + face.count; i++) {
        const index = original.index?.getX(i) ?? i;
        const u = baked.getX(index), v = baked.getY(index);
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      }
      const uAxis = materialIndex < 2 ? 2 : 0;
      const vAxis = materialIndex >= 2 && materialIndex < 4 ? 2 : 1;
      for (let i = start; i < start + count; i++) {
        uv1.setXY(i, THREE.MathUtils.lerp(u0, u1, .5 + position.getComponent(i, uAxis) / size[uAxis]),
          THREE.MathUtils.lerp(v0, v1, .5 + position.getComponent(i, vAxis) / size[vAxis]));
      }
    }
    eased.setAttribute('uv1', uv1);
  }
  replaceVisibleShell(mesh, eased);
}

export class DressingBatch {
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(material: THREE.Material, geometry: THREE.BufferGeometry, at: Vec3 = [0, 0, 0], rotation = noRotation) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    part.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), rotation, one));
    if (part !== geometry) geometry.dispose();
    const set = this.parts.get(material) ?? [];
    set.push(part);
    this.parts.set(material, set);
  }

  box(material: THREE.Material, at: Vec3, size: Vec3, bevel = 0, yaw = 0, uvScale: Vec2 = [1, 1]) {
    const geometry = bevel > 0 ? new RoundedBoxGeometry(...size, 2, bevel) : new THREE.BoxGeometry(...size);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale[0], uv.getY(i) * uvScale[1]);
    this.add(material, geometry, at, new THREE.Quaternion().setFromAxisAngle(up, yaw));
  }

  cylinder(material: THREE.Material, at: Vec3, radius: number, length: number, axis: Vec3,
    segments = 28, base = radius) {
    this.add(material, new THREE.CylinderGeometry(radius, base, length, segments), at, axisRotation(axis));
  }

  turned(material: THREE.Material, at: Vec3, axis: Vec3, profile: Vec2[], segments = 36) {
    this.add(material, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments),
      at, axisRotation(axis));
  }

  pipe(material: THREE.Material, points: Vec3[], radius: number, bend: number, sides = 16) {
    const path = new THREE.CurvePath<THREE.Vector3>();
    const centers = points.map(p => new THREE.Vector3(...p));
    let start = centers[0];
    for (let i = 1; i < centers.length - 1; i++) {
      const current = centers[i];
      const before = current.clone().lerp(centers[i - 1], Math.min(.49, bend / current.distanceTo(centers[i - 1])));
      const after = current.clone().lerp(centers[i + 1], Math.min(.49, bend / current.distanceTo(centers[i + 1])));
      path.add(new THREE.LineCurve3(start, before));
      path.add(new THREE.QuadraticBezierCurve3(before, current, after));
      start = after;
    }
    path.add(new THREE.LineCurve3(start, centers[centers.length - 1]));
    const length = path.getLength();
    const geometry = new THREE.TubeGeometry(path, Math.max(12, Math.ceil(length / .062)), radius, sides, false);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * length / 1.15);
    this.add(material, geometry);
  }

  plane(material: THREE.Material, at: Vec3, size: Vec2, yaw = 0) {
    this.add(material, new THREE.PlaneGeometry(...size), at, new THREE.Quaternion().setFromAxisAngle(up, yaw));
  }

  finish(world: THREE.Object3D, name: string) {
    const chunk = new THREE.Group();
    chunk.name = name;
    for (const [material, parts] of this.parts) {
      const geometry = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${name} / ${material.name}`;
      // The exact graybox caster set is shared with the bake and the water proofs.
      mesh.receiveShadow = true;
      chunk.add(mesh);
    }
    this.parts.clear();
    world.add(chunk);
  }
}

export function legend(name: string, lines: string[], tone: 'cream' | 'dark') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = lines.length > 1 ? 192 : 96;
  const paper = canvas.getContext('2d')!;
  const cream = tone === 'cream';
  paper.fillStyle = cream ? '#c1ad81' : '#273638';
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.strokeStyle = cream ? '#5d533c' : '#a9a58a';
  paper.lineWidth = 3;
  paper.strokeRect(11, 10, 490, canvas.height - 20);
  paper.fillStyle = cream ? '#302b25' : '#cbbf9e';
  paper.textAlign = 'center';
  paper.textBaseline = 'middle';
  lines.forEach((line, i) => {
    paper.font = `${i === 0 ? 'bold 61' : '34'}px monospace`;
    paper.fillText(line, 256, lines.length > 1 ? 56 + i * 58 : 50, 450);
  });
  paper.globalAlpha = .23;
  for (let i = 0; i < 116; i++) {
    paper.fillRect(15 + (i * 331) % 481, 11 + (i * 97) % (canvas.height - 24), 1 + i % 6, 1 + i % 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ name, map, emissiveMap: map, emissive: 0x383128, roughness: .71 });
}
