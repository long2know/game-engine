import * as THREE from 'three';
import type { Vec3 } from '../../../../scene';
import type { Rect } from '../../museums-paint';
import { size } from './express-buildings-paint';

// The busiest lot fits 48 painted quads and 48 pieces of solid trim.
const capacity = 28 * 48;
function dynamic(array: THREE.TypedArray, components: number, normalized = false) {
  return new THREE.BufferAttribute(array, components, normalized).setUsage(THREE.DynamicDrawUsage);
}

function update(attribute: THREE.BufferAttribute, count: number) {
  attribute.clearUpdateRanges();
  if (!count) return;
  attribute.addUpdateRange(0, attribute.itemSize * count);
  attribute.needsUpdate = true;
}

export function refill(mesh: THREE.InstancedMesh) {
  mesh.visible = mesh.count > 0;
  if (!mesh.visible) return;
  if (mesh.count > mesh.instanceMatrix.count) throw new Error(`Overfilled rail scenery: ${mesh.name}`);
  update(mesh.instanceMatrix, mesh.count);
  if (mesh.instanceColor) update(mesh.instanceColor, mesh.count);
  mesh.computeBoundingSphere();
}

export function sceneryBatch(root: THREE.Group, shape: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
  const mesh = new THREE.InstancedMesh(shape, material, capacity);
  mesh.name = material.name;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(THREE.DynamicDrawUsage);
  root.add(mesh);
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
  function add(rgb: number, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0, gain = 1) {
    mesh.setMatrixAt(mesh.count, matrix.makeRotationY(turn).scale(scale.set(w, h, d)).setPosition(x, y, z));
    mesh.setColorAt(mesh.count++, color.setHex(rgb).multiplyScalar(gain));
  }
  const up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), axis = new THREE.Vector3(), q = new THREE.Quaternion();
  function beam(rgb: number, a: Vec3, b: Vec3, width: number, depth = width) {
    axis.fromArray(b).sub(at.fromArray(a));
    at.addScaledVector(axis, .5);
    scale.set(width, axis.length(), depth);
    mesh.setMatrixAt(mesh.count, matrix.compose(at, q.setFromUnitVectors(up, axis.normalize()), scale));
    mesh.setColorAt(mesh.count++, color.setHex(rgb));
  }
  return { add, beam, reset() { mesh.count = 0; }, finish() { refill(mesh); } };
}

export function buildingMeshes(map: THREE.Texture) {
  const cube = new THREE.BoxGeometry();
  const trim = new THREE.MeshStandardMaterial({ name: 'Leonardo / cornicioni', roughness: .76 });
  const wall = new THREE.MeshStandardMaterial({ name: map.name, map, vertexColors: true, alphaTest: .27, roughness: .77 });
  trim.userData.localWear = wall.userData.localWear = true;
  const triangles = new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) {
    const v = i * 4, j = i * 6;
    triangles[j] = triangles[j + 3] = v;
    triangles[j + 1] = v + 1;
    triangles[j + 2] = triangles[j + 4] = v + 2;
    triangles[j + 5] = v + 3;
  }
  const index = new THREE.BufferAttribute(triangles, 1);

  return (root: THREE.Group) => {
    const geometry = new THREE.BufferGeometry();
    const position = dynamic(new Float32Array(capacity * 12), 3);
    const normal = dynamic(new Int8Array(capacity * 12), 3, true);
    const color = dynamic(new Uint8Array(capacity * 12), 3, true);
    const uv = dynamic(new Uint16Array(capacity * 8), 2, true);
    geometry.setIndex(index);
    geometry.setAttribute('position', position).setAttribute('normal', normal)
      .setAttribute('uv', uv).setAttribute('color', color);
    const panels = new THREE.Mesh(geometry, wall), boxes = new THREE.InstancedMesh(cube, trim, capacity);
    boxes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const colours = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(THREE.DynamicDrawUsage);
    boxes.instanceColor = colours;
    panels.name = wall.name; boxes.name = trim.name;
    root.add(panels, boxes);

    // Bounds follow the live prefix, never the unused tail left by the previous district.
    const bounds = new THREE.Box3(), sphere = new THREE.Sphere();
    geometry.boundingBox = boxes.boundingBox = bounds;
    geometry.boundingSphere = boxes.boundingSphere = sphere;
    const matrix = new THREE.Matrix4(), tint = new THREE.Color(), point = new THREE.Vector3();
    const vertices = Array.from({ length: 4 }, () => new THREE.Vector3());
    const [a, b, c, d] = vertices, n = new THREE.Vector3(), edge = new THREE.Vector3();
    let faces = 0, px = 0, py = 0, pz = 0, yaw = 0, ox = 0, oz = 0, cos = 1, sin = 0;
    function turn(side: number, offset = 0) {
      const angle = yaw + side * Math.PI / 2;
      cos = Math.cos(angle); sin = Math.sin(angle);
      ox = px + Math.cos(yaw) * offset; oz = pz - Math.sin(yaw) * offset;
    }
    function place(x: number, y: number, z: number, angle: number) {
      px = x; py = y; pz = z; yaw = angle;
      turn(0);
    }
    function box(rgb: number, x: number, y: number, z: number, w: number, h: number, depth: number) {
      const u = ox + cos * x + sin * z, v = oz + cos * z - sin * x;
      matrix.set(cos * w, 0, sin * depth, u, 0, h, 0, py + y, -sin * w, 0, cos * depth, v, 0, 0, 0, 1);
      boxes.setMatrixAt(boxes.count, matrix);
      boxes.setColorAt(boxes.count++, tint.setHex(rgb));
      const dx = (Math.abs(cos) * w + Math.abs(sin) * depth) / 2;
      const dz = (Math.abs(sin) * w + Math.abs(cos) * depth) / 2;
      bounds.expandByPoint(point.set(u - dx, py + y - h / 2, v - dz));
      bounds.expandByPoint(point.set(u + dx, py + y + h / 2, v + dz));
    }
    function quad([x, y, w, h]: Rect, rgb: number, start = 0, span = 1, rows = 1, taper = 0) {
      const j = faces++ * 4;
      // Diagonals also give a normal when the upper edge is a gable point.
      n.subVectors(c, a).cross(edge.subVectors(d, b)).normalize();
      tint.setHex(rgb);
      for (let i = 0; i < 4; i++) {
        const p = vertices[i];
        point.set(ox + cos * p.x + sin * p.z, py + p.y, oz + cos * p.z - sin * p.x);
        bounds.expandByPoint(point);
        position.setXYZ(j + i, point.x, point.y, point.z);
        normal.setXYZ(j + i, cos * n.x + sin * n.z, n.y, cos * n.z - sin * n.x);
        color.setXYZ(j + i, tint.r, tint.g, tint.b);
      }
      const u = (x + w * start + 3) / size[0], end = (x + w * (start + span) - 3) / size[0];
      const base = 1 - (y + h - 3) / size[1], top = 1 - (y + h * (1 - rows) + 3) / size[1];
      uv.setXY(j, u, base); uv.setXY(j + 1, end, base);
      uv.setXY(j + 2, end - taper * (end - u), top); uv.setXY(j + 3, u + taper * (end - u), top);
    }
    function panel(tile: Rect, rgb: number, x: number, y: number, z: number, w: number, h: number,
      start = 0, span = 1, rows = 1) {
      a.set(x - w / 2, y, z); b.set(x + w / 2, y, z);
      c.set(x + w / 2, y + h, z); d.set(x - w / 2, y + h, z);
      quad(tile, rgb, start, span, rows);
    }
    function reset() {
      faces = boxes.count = 0;
      geometry.setDrawRange(0, 0);
      boxes.visible = panels.visible = false;
      bounds.makeEmpty();
      sphere.makeEmpty();
    }
    function finish() {
      if (faces > capacity || boxes.count > capacity) throw new Error('Leonardo Express building tile overflow.');
      bounds.getBoundingSphere(sphere);
      boxes.visible = boxes.count > 0;
      panels.visible = faces > 0;
      geometry.setDrawRange(0, faces * 6);
      update(position, faces * 4); update(normal, faces * 4);
      update(uv, faces * 4); update(color, faces * 4);
      update(boxes.instanceMatrix, boxes.count); update(colours, boxes.count);
    }
    reset();
    return { reset, finish, place, turn, box, panel, a, b, c, d, quad };
  };
}
