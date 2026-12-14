import * as THREE from 'three';
import type { DressingBatch } from './dressing-geometry';
import type { ShopFinishes } from './dressing-machine';
import type { Vec3 } from './scene';

const zAxis: Vec3 = [0, 0, 1];

export function frameRoof(batch: DressingBatch, trim: THREE.Material, { iron, steel }: ShopFinishes) {
  for (const [z, splice] of [[-5.37, -2.13], [2.03, 1.73]]) {
    batch.box(trim, [0, 6.372, z], [11.77, .135, .57], .016, 0, [8, .4]);
    batch.box(iron, [0, 6.181, z], [11.27, .33, .139], 0, 0, [8, .36]);
    batch.box(steel, [0, 6.343, z], [11.27, .052, .368], 0, 0, [8, .22]);
    batch.box(steel, [0, 6.011, z], [11.27, .058, .408], .010, 0, [8, .25]);

    for (const x of [-5.59, 5.61]) {
      batch.box(trim, [x, 5.967, z], [.83, .079, .78], .018);
      batch.box(iron, [x, 6.024, z], [.61, .052, .51], 0);
    }
    for (const x of [-5.22, 5.22]) batch.box(steel, [x, 6.18, z], [.054, .285, .337], 0);

    for (const side of [-1, 1]) {
      batch.box(iron, [splice, 6.178, z + side * .084], [.51, .255, .038], .008);
      for (const dx of [-.176, -.079, .079, .176]) {
        for (const y of [6.103, 6.256]) batch.cylinder(steel, [splice + dx, y, z + side * .109], .026, .016, zAxis, 6);
      }
    }
  }

  // The secondary channels seat on both cross girders; nothing hangs into the louver bay.
  for (const x of [-3.61, 2.46]) {
    batch.box(iron, [x, 6.343, -1.67], [.11, .174, 7.21], 0, 0, [.25, 5.1]);
    batch.box(steel, [x, 6.253, -1.67], [.244, .048, 7.48], 0, 0, [.24, 5.2]);
    for (const z of [-5.22, 1.88]) batch.box(iron, [x, 6.269, z], [.33, .085, .27]);
  }
}

function returnFace(batch: DressingBatch, material: THREE.Material, a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  const u = new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b));
  const v = new THREE.Vector3(...b).distanceTo(new THREE.Vector3(...c));
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  face.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2));
  face.setIndex([0, 1, 2, 0, 2, 3]);
  face.computeVertexNormals();
  batch.add(material, face);
}

export function frameNorthLight(batch: DressingBatch, trim: THREE.Material, { iron, steel, brass, gasket }: ShopFinishes) {
  const frontZ = -7.823, backZ = -8.288;
  const lb: Vec3 = [.132, 1.485, frontZ], rb: Vec3 = [2.932, 1.485, frontZ];
  const lt: Vec3 = [.132, 4.505, frontZ], rt: Vec3 = [2.932, 4.505, frontZ];
  const lbBack: Vec3 = [.290, 1.456, backZ], rbBack: Vec3 = [2.779, 1.456, backZ];
  const ltBack: Vec3 = [.290, 4.366, backZ], rtBack: Vec3 = [2.779, 4.366, backZ];
  returnFace(batch, trim, lb, lbBack, ltBack, lt);
  returnFace(batch, trim, rb, rt, rtBack, rbBack);
  returnFace(batch, trim, lb, rb, rbBack, lbBack);
  returnFace(batch, trim, lt, ltBack, rtBack, rt);

  batch.box(gasket, [1.532, 1.430, -7.787], [2.99, .026, .22], 0, 0, [2.1, .2]);
  batch.box(trim, [1.532, 1.458, -7.754], [2.99, .060, .29], .010, 0, [2.1, .26]);
  batch.box(steel, [1.532, 1.449, -7.601], [2.95, .022, .028], .004, 0, [2.1, .15]);
  batch.box(trim, [1.532, 4.553, -7.810], [2.97, .102, .139], .012, 0, [2.1, .17]);
  batch.box(iron, [1.532, 4.510, -7.757], [2.82, .027, .046], .004, 0, [2.1, .12]);
  for (const x of [.091, 2.975]) {
    batch.box(iron, [x, 2.996, -7.808], [.082, 3.065, .080], .010, 0, [.15, 2.2]);
    batch.box(steel, [x, 2.996, -7.765], [.034, 3.002, .013], 0, 0, [.15, 2.2]);
    for (const y of [1.57, 2.55, 3.61, 4.42]) batch.cylinder(iron, [x, y, -7.752], .021, .016, zAxis, 6);
  }

  // The outer sash is set into the reveal, with a slim open vent leaf beyond it.
  const sashZ = backZ - .026, low = 1.487, high = 4.315, pivot = 2.779, mullion = 1.915;
  for (const x of [.290, mullion, pivot]) {
    batch.box(iron, [x, (low + high) / 2, sashZ], [.073, high - low, .101], .007, 0, [.12, 2.2]);
    batch.box(steel, [x, (low + high) / 2, sashZ + .052], [.039, high - low - .06, .016], 0, 0, [.12, 2.2]);
  }
  for (const y of [low, high]) batch.box(steel, [1.535, y, sashZ], [2.531, .074, .131], .009, 0, [1.9, .16]);
  batch.box(steel, [1.102, 3.29, sashZ], [1.625, .063, .085], .006, 0, [1.3, .15]);
  batch.box(iron, [1.535, 4.35, -8.35], [2.62, .052, .231], 0, 0, [1.9, .2]);

  const yaw = -.39, leafWidth = .808, leafZ = sashZ - .059;
  const leaf = (u: number, y: number): Vec3 => [pivot + u * Math.cos(yaw), y, leafZ - u * Math.sin(yaw)];
  for (const u of [-leafWidth, 0]) {
    batch.box(steel, leaf(u, 2.89), [.044, 2.713, .055], .006, yaw, [.1, 2]);
  }
  for (const y of [1.54, 2.64, 4.241]) {
    batch.box(steel, leaf(-leafWidth / 2, y), [leafWidth, .048, .057], .006, yaw, [.74, .11]);
  }
  for (const y of [1.724, 4.1]) batch.cylinder(iron, leaf(0, y), .042, .136, [0, 1, 0], 10);
  batch.box(brass, leaf(-leafWidth, 2.347), [.108, .108, .081], .014, yaw);
}
