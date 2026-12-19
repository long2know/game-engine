import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { seed } from '../museums-paint';
import { streetSeed } from './sites';

const turn = 2 * Math.PI;

function surface() {
  const positions: number[] = [], normals: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  function vertex(at: Vec3, normal: Vec3, u: number, v: number, light: number) {
    const length = Math.hypot(...normal);
    positions.push(...at);
    normals.push(normal[0] / length, normal[1] / length, normal[2] / length);
    uv.push(u, v);
    colors.push(light, light, light);
    return positions.length / 3 - 1;
  }
  function quad(i: number, stride: number) {
    indices.push(i, i + 1, i + stride, i + stride, i + 1, i + stride + 1);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g.setIndex(indices);
  }
  return { vertex, quad, indices, finish };
}

type Ring = [x: number, y: number, z: number, radius: number, light: number];
const shoulder: Ring = [.16, 18, -.21, .7, .95], fork: Ring = [1.22, 24, .34, .52, .73];

function timber(high: boolean) {
  function sweep(g: ReturnType<typeof surface>, n: number, rings: Ring[]) {
    for (const [i, [x, y, z, radius, light]] of rings.entries()) {
      const a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)];
      for (let j = 0; j <= n; j++) {
        const angle = turn * j / n, s = Math.sin(angle), c = Math.cos(angle);
        const flute = .077 * Math.sin(3 * angle + .071 * y) + .049 * Math.sin(5 * angle - .21 * y);
        const r = radius * (1 + flute);
        const slope = ((a[0] - b[0]) * s + (a[2] - b[2]) * c + a[3] - b[3]) / (b[1] - a[1]);
        const k = g.vertex([x + r * s, y, z + r * c], [s, slope, c], j / n, y * .17, light * (1 + flute));
        if (i && j) g.quad(k - n - 2, n + 1);
      }
    }
  }
  const trunk = surface(), branch = surface();
  sweep(trunk, high ? 8 : 7, [
    [0, -.75, 0, 1.48, .44], [0, .92, 0, 1.09, .81], [.07, 3.04, -.08, .92, 1.04],
    [-.25, 9.6, .19, .8, 1], shoulder, fork,
  ]);
  const elbow: Ring = [-1.58, 7.8, 3.62, .66, .94], crook: Ring = [.94, 13.63, 1.26, .43, .81];
  const base: Ring = [0, 0, 0, 1, .76], tip: Ring = [0, 20, 0, .21, .68];
  sweep(branch, 4, high ? [base, elbow, crook, tip] : [base, elbow, tip]);
  const far = branch.indices.length;
  sweep(branch, 3, [[elbow[0], elbow[1], elbow[2], .48, .82], [-6.52, 18.86, 1.49, .13, .72]]);
  const middle = branch.indices.length;
  if (high) sweep(branch, 3, [[crook[0], crook[1], crook[2], .33, .81], [5.26, 18.8, -1.23, .11, .68]]);
  return { trunk: trunk.finish(), branch: { geometry: branch.finish(), middle, far } };
}

function crown() {
  const g = surface();
  // Fan out from the fork instead of wrapping a ball. Keep the whole
  // feathered photo on each spray and light them as one rounded bough.
  function spray(a: number, reach: number, lift: number, width: number, height: number, lean: number, roll: number) {
    const s = Math.sin(a), c = Math.cos(a), sn = Math.sin(roll), cs = Math.cos(roll);
    const light = 1.03 + .11 * Math.sin(5 * a);
    function corner(u: number, v: number) {
      const side = cs * u * width - sn * v * height, up = sn * u * width + cs * v * height;
      const d = reach + up * Math.sin(lean);
      const x = s * d + c * side, y = lift + up * Math.cos(lean), z = c * d - s * side;
      return g.vertex([x, y, z], [x, .86 * y + .24, z], .5 + (s < 0 ? -.5 : .5) * u,
        .5 + .5 * v, light + .34 * y);
    }
    const first = corner(-1, -1);
    corner(1, -1);
    corner(-1, 1);
    corner(1, 1);
    g.quad(first, 2);
  }
  // These crossing sprays cover the branch tip even from directly below.
  for (let i = 0; i < 3; i++) spray(i * 2.12, .067, .046, 1, .63, .24 + .26 * i, .14 * Math.cos(4 * i));
  spray(.52, .038, -.11, .85, .75, 1.28, -.16);
  const far = g.indices.length;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4;
    spray(a, .44 + .065 * Math.sin(3 * a), .025 + .14 * Math.sin(a), .58, .42,
      .58 + .21 * Math.cos(a), .23 * Math.sin(4 * a));
  }
  const middle = g.indices.length;
  spray(.92, .52, .14, .5, .36, .78, -.17);
  spray(3.32, .47, -.055, .56, .39, .46, .22);
  return { geometry: g.finish(), middle, far };
}

export function nursery(high: boolean, wood: THREE.Material, leaves: THREE.Material) {
  const { trunk, branch } = timber(high), tuft = crown();
  const sphere = new THREE.Sphere(), eye = new THREE.Vector3();
  const nearRange = high ? 93 : 61, middleRange = high ? 212 : 146;
  // Use the nearest edge of the batch and account for zoom. Restore
  // the shared buffers' full draw range for the static sun pass.
  function boughs({ geometry, middle, far }: typeof tuft, material: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      if (!mesh.boundingSphere) mesh.computeBoundingSphere();
      sphere.copy(mesh.boundingSphere!).applyMatrix4(mesh.matrixWorld);
      const distance = sphere.distanceToPoint(eye.setFromMatrixPosition(camera.matrixWorld));
      const range = distance / camera.projectionMatrix.elements[5];
      geometry.setDrawRange(0, range > middleRange ? far : range > nearRange ? middle : Infinity);
    };
    mesh.onAfterRender = () => geometry.setDrawRange(0, Infinity);
    return mesh;
  }
  const axis = new THREE.Vector3(0, 1, 0), start = new THREE.Vector3(), tip = new THREE.Vector3();
  const lower = new THREE.Vector3(), upper = new THREE.Vector3(), direction = new THREE.Vector3();
  const q = new THREE.Quaternion(), roll = new THREE.Quaternion(), angle = new THREE.Euler();
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3(), tint = new THREE.Color(), bark = new THREE.Color();
  return (count: number) => {
    const trunks = new THREE.InstancedMesh(trunk, wood, count);
    const branches = boughs(branch, wood, count * 7);
    const crowns = boughs(tuft, leaves, count * 7);
    trunks.count = branches.count = crowns.count = 0;
    function plant(x: number, y: number, z: number, h: number, split: number, r: number, pine: boolean) {
      const random = seed(streetSeed(x, z)), yaw = turn * random(), age = random();
      const n = random() < .36 ? 6 : 7, spread = (pine ? .184 : .149) + .056 * random();
      bark.setRGB(.87 + .21 * age, .92 + .1 * age, 1.06 - .22 * age).multiplyScalar(.86 + .28 * random());
      size.set(r, split / fork[1], r * (.9 + .18 * random()));
      matrix.compose(start.set(x, y, z), q.setFromAxisAngle(axis, yaw), size);
      trunks.setColorAt(trunks.count, bark);
      trunks.setMatrixAt(trunks.count++, matrix);
      lower.fromArray(shoulder).applyMatrix4(matrix);
      upper.fromArray(fork).applyMatrix4(matrix);

      // Spiral the boughs up the actual leaning stem. The leader and every
      // lateral fork finish inside their own independently oriented tuft.
      for (let i = 0; i < n; i++) {
        const t = i ? .89 * (i - 1 + random()) / (n - 1) : .94;
        const a = yaw + i * 2.4 + .5 * (random() - .5);
        const reach = h * (i ? spread * (.91 + .34 * random() - .16 * t) : .036);
        const rise = i ? (pine ? .721 : .54) + (pine ? .113 : .246) * t + .078 * random() : pine ? .886 : .851;
        start.lerpVectors(lower, upper, t);
        tip.set(upper.x + reach * Math.sin(a), y + h * rise, upper.z + reach * Math.cos(a));
        direction.subVectors(tip, start);
        const radius = r * (i ? .317 + .143 * random() : .562);
        size.set(radius, direction.length() / 20, radius);
        const bend = a + 2.1 * (random() - .5) + (random() < .29 ? Math.PI : 0);
        q.setFromUnitVectors(axis, direction.normalize()).multiply(roll.setFromAxisAngle(axis, bend));
        branches.setColorAt(branches.count, bark);
        branches.setMatrixAt(branches.count++, matrix.compose(start, q, size));

        const width = h * (i ? .132 + .082 * random() : .208);
        const height = h * (pine ? .084 + .049 * random() : .164 + .097 * random());
        size.set(width, height, width * (.82 + .29 * random()));
        q.setFromEuler(angle.set(.38 * (random() - .5), turn * random(), .35 * (random() - .5), 'YXZ'));
        tint.setRGB(.74 + .52 * age, .94 + .162 * age, 1.06 - .41 * age)
          .multiplyScalar((.77 + .47 * random()) * (.64 + .42 * t));
        crowns.setColorAt(crowns.count, tint);
        crowns.setMatrixAt(crowns.count++, matrix.compose(tip, q, size));
      }
    }
    return { trunks, branches, crowns, plant };
  };
}
