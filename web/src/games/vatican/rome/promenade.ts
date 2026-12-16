import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import { point, sides, stem, up, workshop, type Yard } from '../piazza-stone';
import foliage from './forum/pino.webp';
import { grade, type Town } from './terrain';

function embankment(w: Yard, town: Town, trees: Vec2[]) {
  const { s, b, m } = w, glass = s.finish('glass', '#f8ddb1');
  let serial = 0;
  for (const [side, bank] of town.banks.entries()) {
    for (let i = 1; i < bank.length; i++) {
      const [a, c] = bank[i - 1], [u, v] = bank[i];
      const length = Math.hypot(u - a, v - c), yaw = Math.atan2(c - v, u - a);
      const p = point([a, 0, c], yaw);
      const stations = Math.ceil(length / 14);
      for (let j = 0; j < stations; j++) {
        const [x, , z] = p(length * (j + .5) / stations, 0, (side ? -1 : 1) * 2.37);
        if (z > 1530 || x < -910 || Math.abs(z - 942) < 21 || (x < -48 && x > -202 && Math.abs(x + z - 645) < 29)
          || (x < -251 && x > -301 && z < 780)) continue;
        if (j % 2 === 0) trees.push([x, z]);
        else {
          const y = grade(town.terrain, x, z), q = point([x, y, z], yaw);
          b.turned(m.iron, q(0, 0), up, [[.244, 0], [.21, .334], [.128, .532], [.069, 4.2], [.169, 4.356]], 8);
          s.solid(`Tevere / lamp ${++serial}`, [x, y + 2.33, z], [.392, 4.66, .392]);
          for (const d of sides) {
            stem(b, m.iron, q(0, 3.612), q(d * .562, 4.242), .052);
            b.cylinder(glass, q(d * .562, 4.523), .229, .556, up, 6, .135);
            b.cylinder(m.iron, q(d * .562, 4.886), .05, .206, up, 6, .292);
          }
        }
      }
    }
  }
  b.finish(s.root, 'Roma / lampioni del Lungotevere');
}

async function grove(s: Studio, town: Town, trees: Vec2[], pause?: () => Promise<void>) {
  const random = seed(1583);
  const map = await new THREE.TextureLoader().loadAsync(foliage);
  map.colorSpace = THREE.SRGBColorSpace;
  const leaves = new THREE.MeshStandardMaterial({ name: 'Roma / pini', map, side: THREE.DoubleSide,
    emissiveMap: map, emissive: 0x676354, alphaTest: .34, roughness: .91 });
  leaves.userData.noShadow = true;
  const wood = s.finish('wood', '#655347');
  const crowns = s.finish('paint', '#354c27').clone();
  crowns.colorWrite = crowns.depthWrite = false;
  const trunk = new THREE.CylinderGeometry(.63, 1, 1, 7, 1, true);
  const crown = new THREE.IcosahedronGeometry(1, 1), spray = new THREE.PlaneGeometry();
  const areas = new Map<number, Vec2[]>();
  for (const p of trees) {
    const k = Math.floor(p[0] / 270) * 100 + Math.floor(p[1] / 270);
    if (!areas.has(k)) areas.set(k, []);
    areas.get(k)!.push(p);
  }
  let serial = 0;
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion(), angle = new THREE.Euler(), start = new THREE.Vector3(), tip = new THREE.Vector3();
  for (const area of areas.values()) {
    if (pause) await pause();
    const n = s.high ? 5 : 3;
    const branches = new THREE.InstancedMesh(trunk, wood, area.length * 6);
    const cores = new THREE.InstancedMesh(crown, crowns, area.length * 5);
    const foliage = new THREE.InstancedMesh(spray, leaves, area.length * 5 * n);
    for (const [j, [x, z]] of area.entries()) {
      const y = grade(town.terrain, x, z), pine = z > 2000 || random() < .31;
      const h = (pine ? 12 : 9) + random() * 5, fork = h * (pine ? .64 : .37);
      const r = h * .023;
      s.solid(`Roma / tree ${++serial}`, [x, y + fork * .5, z], [r * 1.66, fork, r * 1.66]);
      branches.setMatrixAt(j * 6, matrix.makeScale(r, fork, r).setPosition(x, y + fork / 2, z));
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI / 2 + x * .48, b = k ? h * (.125 + random() * .069) : 0;
        const u = x + b * Math.cos(a), v = z + b * Math.sin(a), top = y + h * (k ? .73 + .145 * random() : .93);
        start.set(x, y + fork - .22, z);
        tip.set(u, top, v).sub(start);
        q.setFromUnitVectors(axis, tip.clone().normalize());
        branches.setMatrixAt(j * 6 + k + 1, matrix.compose(start.addScaledVector(tip, .5), q, size.set(.107, tip.length(), .107)));
        const width = h * (.163 + .063 * random()), height = h * (pine ? .118 : .18);
        cores.setMatrixAt(j * 5 + k, matrix.makeScale(.74 * width, .51 * height, .74 * width).setPosition(u, top, v));
        // Keep the random sequence for the next trunk's collider independent of leaf detail.
        for (let i = 0; i < 5; i++) {
          const dir = a + i * 2.4;
          const twist = .17 * (random() - .5), lift = .39 * height * (random() - .65);
          if (i >= n) continue;
          q.setFromEuler(angle.set((i % 2 ? -.418 : .387) * Math.cos(dir), dir, twist, 'YXZ'));
          start.set(u + .21 * width * Math.sin(dir), top + lift, v + .21 * width * Math.cos(dir));
          foliage.setMatrixAt((j * 5 + k) * n + i, matrix.compose(start, q, size.set(2.71 * width, 2.51 * height, 1)));
        }
      }
    }
    s.root.add(branches, cores, foliage);
  }
  return map;
}

export function promenade(s: Studio, town: Town, pause?: () => Promise<void>) {
  const w = workshop(s), trees = [...town.trees];
  embankment(w, town, trees);
  for (let j = 0; j < 27; j++) {
    const x = -777 - j * 15.84, z = 2365 + j * 21.037;
    if (j % 9 !== 3) trees.push([x - 12, z - 8]);
    if (j > 8) trees.push([x + 12, z + 8]);
  }
  for (let i = 0; i < 22; i++) {
    trees.push([-1404 + 2.18 * Math.sin(i), 2440 + 20.2 * i]);
    trees.push([-1467 - 2.41 * i, 3022 + 10.7 * i]);
    if (i % 2) trees.push([-1216 - 2.25 * i, 3036 + 12.47 * i]);
  }
  for (let i = 0; i < 10; i++) {
    trees.push([-1214 - i * 15.2, 2386 + 4.14 * i]);
    trees.push([-1224 - i * 14.86, 2341 + 18.05 * i]);
    trees.push([-1360 + Math.cos(i * 2.7) * 11, 2424 + i * 12.78]);
  }
  return grove(s, town, trees, pause);
}
