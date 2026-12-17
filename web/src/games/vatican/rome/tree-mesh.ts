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
  const elbow: Ring = [-.86, 9, 2.61, .62, 1];
  sweep(branch, high ? 5 : 4, [[0, 0, 0, 1, .76], elbow, [0, 20, 0, .25, .68]]);
  sweep(branch, 3, [[elbow[0], elbow[1], elbow[2], .46, .82], [-5.71, 19.3, .55, .136, .72]]);
  return { trunk: trunk.finish(), branch: branch.finish() };
}

function crown(high: boolean) {
  const g = surface();
  // A shaded, textured heart encloses the branch tip, even looking straight
  // up through the skirts. All the sprays share its rounded normal field.
  function heart(x: number, y: number, z: number) {
    return g.vertex([x, y, z], [x, .84 * y + .13, z], .5 + .32 * x, .58 + .23 * z + .14 * y, .83 + .34 * y);
  }
  const top = heart(.09, .57, -.06), bottom = heart(-.08, -.48, .08);
  for (let i = 0; i < 5; i++) {
    const a = i * turn / 5, r = .574 + .048 * Math.cos(3 * a);
    heart(r * Math.sin(a), .064 * Math.sin(2 * a), r * Math.cos(a));
    const p = 2 + i, q = 2 + (i + 1) % 5;
    g.indices.push(top, p, q, bottom, q, p);
  }
  // Separate small sprays around the whole volume, including its underside.
  // A deep fold through the opaque part of the photo leaves a straight cut
  // against the sky at grazing angles, so each spray only bows a little.
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, ny = (i + .5) / 4 - 1, radial = Math.sqrt(1 - ny * ny);
    const axis = new THREE.Vector3(Math.sin(a) * radial, ny, Math.cos(a) * radial);
    const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).applyAxisAngle(axis, .52 * Math.sin(5 * a));
    const up = new THREE.Vector3().crossVectors(axis, side);
    const radius = .55 + .074 * Math.sin(3 * a);
    function spray(u: number, v: number, depth: number) {
      const p = axis.clone().multiplyScalar(depth).addScaledVector(side, u * (.76 + .065 * Math.sin(a)))
        .addScaledVector(up, v * (.71 + .084 * Math.cos(2 * a)));
      return g.vertex(p.toArray(), [p.x, .84 * p.y + .13, p.z], .5 + (i % 2 ? -.5 : .5) * u,
        .5 + .5 * v, 1.02 + .22 * p.y);
    }
    const first = spray(-1, -1, radius);
    spray(1, -1, radius);
    spray(1, 1, radius);
    spray(-1, 1, radius);
    if (high) {
      const middle = spray(0, 0, radius + .084);
      for (let k = 0; k < 4; k++) g.indices.push(middle, first + k, first + (k + 1) % 4);
    } else {
      g.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  return g.finish();
}

export function nursery(high: boolean, wood: THREE.Material, leaves: THREE.Material) {
  const { trunk, branch } = timber(high), tuft = crown(high);
  const axis = new THREE.Vector3(0, 1, 0), start = new THREE.Vector3(), tip = new THREE.Vector3();
  const lower = new THREE.Vector3(), upper = new THREE.Vector3(), direction = new THREE.Vector3();
  const q = new THREE.Quaternion(), roll = new THREE.Quaternion(), angle = new THREE.Euler();
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3(), tint = new THREE.Color(), bark = new THREE.Color();
  return (count: number) => {
    const trunks = new THREE.InstancedMesh(trunk, wood, count);
    const branches = new THREE.InstancedMesh(branch, wood, count * 7);
    const crowns = new THREE.InstancedMesh(tuft, leaves, count * 7);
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
