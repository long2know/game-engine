import * as THREE from 'three';
import type { Scenery } from './districts';
import type { Ride } from './ride';

export type PerspectiveMode = 'first' | 'chase' | 'overhead';
type Follow = Pick<Ride, 'riding' | 'speed' | 'slip' | 'x' | 'z'> & {
  kind: Ride['kind'] | 'horse'; car?: Ride['car'];
};
/** Return clear metres from `from` (Infinity if clear), without modifying the supplied vectors. */
export type PerspectiveClip = (from: THREE.Vector3, to: THREE.Vector3, radius: number) => number;

// Partly level a wide walking lens, as with a shift lens. Preserve the
// sightline and the near edge when looking down at a vehicle or a step.
export function riseLens(camera: THREE.PerspectiveCamera) {
  const pitch = camera.rotation.x, magnitude = Math.abs(pitch);
  if (magnitude === 0 || magnitude >= .92) return;
  const angle = (pitch > 0 ? .73 : .64) * pitch * (1 - THREE.MathUtils.smoothstep(magnitude, .25, .92));
  const scale = Math.cos(angle), m = camera.projectionMatrix.elements;
  const margin = 1 + Math.min(0, Math.tan(angle)) / m[5];
  camera.rotateX(-angle);
  m[0] *= scale * margin;
  m[5] *= scale * scale * margin;
  m[9] = Math.tan(angle) * m[5];
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

// Dynamic cars and breakaway surfaces cannot use the cached triangle index.
// The box origin is the centre of its footprint, with Three's Y rotation.
export function boxClipper() {
  const ray = new THREE.Ray(), box = new THREE.Box3(), hit = new THREE.Vector3();
  return (from: THREE.Vector3, to: THREE.Vector3, radius: number, x: number, y: number, z: number, yaw: number,
    width: number, height: number, depth: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), dx = from.x - x, dz = from.z - z;
    const u = to.x - from.x, v = to.z - from.z;
    ray.origin.set(c * dx - s * dz, from.y - y, c * dz + s * dx);
    ray.direction.set(c * u - s * v, to.y - from.y, c * v + s * u).normalize();
    box.min.set(-width / 2, 0, -depth / 2);
    box.max.set(width / 2, height, depth / 2);
    box.expandByScalar(radius);
    if (box.containsPoint(ray.origin)) return 0;
    return ray.intersectBox(box, hit) ? ray.origin.distanceTo(hit) : Infinity;
  };
}

export interface Perspective {
  mode: PerspectiveMode;
  readonly avatarVisible: boolean;
  cycle(): PerspectiveMode;
  /** Clear follow history on a visit or replay, preserving the selected mode. */
  reset(): void;
  /** Supply the interpolated first-person camera (including FOV) each frame. Returns effective avatar visibility. */
  update(camera: THREE.PerspectiveCamera, current: Pick<Scenery, 'root'>, dt: number,
    ride?: Follow, reduced?: boolean, magnified?: boolean, clip?: PerspectiveClip): boolean;
}

interface Span {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  bounds: THREE.Box3;
  start: number;
  end: number;
}

interface Batch {
  mesh: THREE.Mesh;
  sphere: THREE.Sphere;
  spans?: Span[];
}

function architecture(mesh: THREE.Mesh) {
  // Street actors opt out of raycasts or supply their poses in dynamic
  // instance buffers. Visibility, in contrast, also culls entire landmarks.
  if (Object.hasOwn(mesh, 'raycast') || mesh instanceof THREE.SkinnedMesh ||
      mesh.geometry instanceof THREE.InstancedBufferGeometry || !mesh.geometry.attributes.position) return false;
  const instanced = mesh instanceof THREE.InstancedMesh;
  if (instanced && mesh.instanceMatrix.usage !== THREE.StaticDrawUsage) return false;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return materials.some(m => !m.transparent && m.depthWrite && m.colorWrite && !(instanced && m.alphaTest));
}

// The renderer already bounds its batches. Keep their original buffers and only
// subdivide batches near the walk: one material can span an entire gallery.
function batches(root: THREE.Object3D) {
  const list: Batch[] = [];
  root.updateWorldMatrix(true, true);
  function visit(node: THREE.Object3D) {
    if (node.name === 'Roma / motorino' || node.userData.cameraIgnore) return;
    if (node instanceof THREE.Mesh && architecture(node)) {
      const shape = node instanceof THREE.InstancedMesh ? node : node.geometry;
      if (!shape.boundingSphere) shape.computeBoundingSphere();
      list.push({ mesh: node, sphere: shape.boundingSphere!.clone().applyMatrix4(node.matrixWorld) });
    }
    for (const child of node.children) visit(child);
  }
  visit(root);
  return list;
}

function subdivide(mesh: THREE.Mesh) {
  const { geometry, matrixWorld: matrix } = mesh;
  const { attributes: { position }, index } = geometry, count = index?.count ?? position.count;
  const spans: Span[] = [], vertex = new THREE.Vector3(), stride = 48 * 3;
  for (let start = 0; start < count; start += stride) {
    const end = Math.min(count, start + stride), bounds = new THREE.Box3();
    for (let i = start; i < end; i++) bounds.expandByPoint(vertex.fromBufferAttribute(position, index ? index.getX(i) : i));
    spans.push({ geometry, matrix, bounds: bounds.applyMatrix4(matrix), start, end });
  }
  return spans;
}

function obstacles(piazza?: THREE.Object3D) {
  const cache = new WeakMap<THREE.Object3D, Batch[]>(), nearby: Span[] = [];
  const area = new THREE.Box3(), bounds = new THREE.Box3(), matrix = new THREE.Matrix4();
  function collect(root: THREE.Object3D) {
    let list = cache.get(root);
    if (!list) cache.set(root, list = batches(root));
    for (const batch of list) {
      if (!area.intersectsSphere(batch.sphere)) continue;
      const { mesh } = batch;
      if (mesh instanceof THREE.InstancedMesh) {
        const { geometry } = mesh;
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          matrix.premultiply(mesh.matrixWorld);
          bounds.copy(geometry.boundingBox!).applyMatrix4(matrix);
          if (area.intersectsBox(bounds)) nearby.push({ geometry, matrix: matrix.clone(), bounds: bounds.clone(),
            start: 0, end: geometry.index?.count ?? geometry.attributes.position.count });
        }
      } else {
        for (const span of batch.spans ??= subdivide(mesh)) if (area.intersectsBox(span.bounds)) nearby.push(span);
      }
    }
  }
  function reset() {
    nearby.length = 0;
    area.makeEmpty();
  }
  function prepare(root: THREE.Object3D, eye: THREE.Vector3, target: THREE.Vector3, previous: THREE.Vector3, radius: number) {
    bounds.makeEmpty().expandByPoint(eye).expandByPoint(target).expandByPoint(previous).expandByScalar(2 * radius);
    if (area.containsBox(bounds)) return;
    area.copy(bounds).expandByScalar(4);
    nearby.length = 0;
    if (piazza) collect(piazza);
    collect(root);
  }

  const ray = new THREE.Ray(), frame = new THREE.Matrix4(), facing = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 0, 1), path = new THREE.Box3(), prism = new THREE.Box3(), triangle = new THREE.Triangle();
  // Sweep a box enclosing the whole near plane, not just a ray through its
  // centre. Work in boom space so even a single-sided vault or jamb stops it.
  function clearLength(from: THREE.Vector3, to: THREE.Vector3, radius: number, clip?: PerspectiveClip) {
    ray.origin.copy(from);
    let length = ray.direction.subVectors(to, from).length();
    if (clip) length = Math.min(length, clip(from, to, radius));
    if (!(length > 0)) return 0;
    ray.direction.normalize();
    frame.makeRotationFromQuaternion(facing.setFromUnitVectors(axis, ray.direction)).setPosition(from).invert();
    prism.min.set(-radius, -radius, 0);
    prism.max.set(radius, radius, length + radius);
    const margin = radius * Math.sqrt(3);
    path.makeEmpty().expandByPoint(from).expandByPoint(to).expandByScalar(margin);
    const { a, b, c } = triangle;
    for (const span of nearby) {
      if (!path.intersectsBox(span.bounds) || !ray.intersectsBox(bounds.copy(span.bounds).expandByScalar(margin))) continue;
      matrix.multiplyMatrices(frame, span.matrix);
      const { attributes: { position }, index, drawRange } = span.geometry;
      const end = Math.min(span.end, drawRange.start + drawRange.count);
      for (let i = Math.max(span.start, drawRange.start); i + 2 < end; i += 3) {
        a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
        b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(matrix);
        c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(matrix);
        if (Math.min(a.x, b.x, c.x) > radius || Math.max(a.x, b.x, c.x) < -radius ||
            Math.min(a.y, b.y, c.y) > radius || Math.max(a.y, b.y, c.y) < -radius ||
            Math.min(a.z, b.z, c.z) > prism.max.z || Math.max(a.z, b.z, c.z) < 0 ||
            !prism.intersectsTriangle(triangle)) continue;
        let safe = 0;
        while (length - safe > .002) {
          const mid = (length + safe) / 2;
          prism.max.z = mid + radius;
          if (prism.intersectsTriangle(triangle)) length = mid;
          else safe = mid;
        }
        if (!safe) return 0;
        length = safe;
        prism.max.z = length + radius;
      }
    }
    return length;
  }
  return { prepare, clearLength, reset };
}

/** Pass the shared piazza studio.root, without the avatar or other moving actors. */
export function createPerspective(piazza?: THREE.Object3D): Perspective {
  let mode: PerspectiveMode = 'first', avatarVisible = false;
  const geometry = obstacles(piazza);
  const pivot = new THREE.Vector3(), previous = new THREE.Vector3(), target = new THREE.Vector3();
  let district: THREE.Group | undefined, mounted = false;
  let yaw = 0, elevation = 0, height = 0, distance = 0;
  function reset() {
    district = undefined;
    avatarVisible = false;
    geometry.reset();
  }
  function select(next: PerspectiveMode) {
    if (next !== mode) reset();
    return mode = next;
  }
  return {
    get mode() { return mode; },
    set mode(next) { select(next); },
    get avatarVisible() { return avatarVisible; },
    cycle() {
      return select(mode === 'first' ? 'chase' : mode === 'chase' ? 'overhead' : 'first');
    },
    reset,
    update(camera, current, dt, ride, reduced = false, magnified = false, clip) {
      const car = ride?.car;
      if (mode === 'first' && !car?.busy || magnified) {
        if (district) reset();
        return false;
      }
      const vehicle = car?.driving ? car : ride?.riding ? ride : undefined;
      const riding = !!vehicle, overhead = mode === 'overhead';
      const horseback = ride?.kind === 'horse' && ride.riding;
      if (district !== current.root || mounted !== riding || pivot.distanceToSquared(camera.position) > 25) reset();
      const initial = !district, snap = reduced || initial;
      district = current.root;
      mounted = riding;
      pivot.copy(camera.position);
      if (vehicle) {
        pivot.x = vehicle.x;
        pivot.z = vehicle.z;
      } else if (car?.busy) {
        pivot.x = car.x - Math.cos(car.yaw) * car.width * .62;
        pivot.z = car.z - Math.sin(car.yaw) * car.width * .62;
        pivot.y = car.y + 1.5;
      }
      pivot.y -= .3;
      const { clamp, damp } = THREE.MathUtils, step = dt > 0 ? dt : 0;
      // The rider can look independently of the handlebars. Damping angles
      // rather than Cartesian camera positions keeps the player in the frame.
      // On a slide, trail the path of travel rather than rotating with the
      // nose. The yaw offset from mouse or touch look is still independent.
      const slide = vehicle && vehicle.speed > 0 && vehicle.slip && !reduced && !overhead
        ? .75 * Math.asin(clamp(vehicle.slip / vehicle.speed, -1, 1)) : 0;
      const look = car?.busy ? -car.yaw - .91 : camera.rotation.y - slide, turn = look - yaw;
      const pitch = car?.busy ? -.23 : camera.rotation.x;
      const angle = overhead ? clamp(1.34 - pitch * .21, 1.07, 1.54) :
        clamp((horseback ? .141 : .32) - pitch * .78, -.22, 1.14);
      yaw = snap ? look : damp(yaw, yaw + Math.atan2(Math.sin(turn), Math.cos(turn)), 18, step);
      elevation = snap ? angle : damp(elevation, angle, 15, step);
      height = snap ? pivot.y : clamp(damp(height, pivot.y, 16, step), pivot.y - .18, pivot.y + .18);
      const reach = (overhead ? 7.8 : 4.1) +
        (vehicle ? (car?.driving ? 2.52 : 1.1) + Math.min(Math.abs(vehicle.speed), 27) * .05 : 0);
      const back = reach * Math.cos(elevation);
      target.set(pivot.x + back * Math.sin(yaw), height + reach * Math.sin(elevation), pivot.z + back * Math.cos(yaw));
      const nearHeight = camera.near * Math.tan(camera.getEffectiveFOV() * Math.PI / 360);
      const radius = Math.max(.16, Math.hypot(camera.near, nearHeight, nearHeight * camera.aspect) + .025);
      geometry.prepare(current.root, pivot, target, avatarVisible ? previous : pivot, radius);
      const limit = geometry.clearLength(pivot, target, radius, clip), full = pivot.distanceTo(target);
      // Retract immediately against masonry; ease back out after a doorway.
      distance = Math.min(limit, snap ? full : damp(distance, full, 8, step));
      const minimum = (car?.driving ? 3.15 : horseback ? 2.67 : riding ? 2.2 : 1.8) + (initial || avatarVisible ? 0 : .18);
      if (distance < minimum) return avatarVisible = false;
      target.lerpVectors(pivot, target, distance / full);
      // A quick turn or a long frame on the scooter can cross a pier even
      // when both radial booms are clear.
      const travel = previous.distanceTo(target);
      if (avatarVisible && travel > radius && geometry.clearLength(previous, target, radius * .55, clip) < travel - 1e-6) {
        distance = 0;
        return avatarVisible = false;
      }
      previous.copy(target);
      camera.position.copy(target);
      const aim = overhead ? .08 : THREE.MathUtils.lerp(-.14, .1, THREE.MathUtils.smoothstep(distance, 1.8, 4.1));
      camera.rotation.set(aim - Math.atan2(target.y - pivot.y, back * distance / full), yaw, 0, 'YXZ');
      return avatarVisible = true;
    },
  };
}
