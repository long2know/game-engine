import * as THREE from 'three';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import { romanForum } from './route';
import { castel, cityEdge, colosseum, constantine, navona, palatine, pantheon, trevi, venezia, type Site } from './sites';
import { sampleStreetWind } from './wind';

export interface WeedAnchor {
  x: number;
  z: number;
  nx: number;
  nz: number;
  seed: number;
}

type Plant = 'rosette' | 'tuft' | 'spike';

// Some of the mapped façades back directly onto the hand-built piazzas.
const courts: [site: Site, left: number, right: number, back: number, front: number][] = [
  [castel, -234, 93, -31, 31], [navona, -135, 135, -36, 36], [pantheon, -34, 107, -34, 34],
  [trevi, -36, 36, -12, 41], [venezia, -67, 121, -64, 64], [colosseum, -110, 110, -154, 95],
  [constantine, -43, 43, -45, 43], [palatine, -162, 117, -205, 185],
];

function swept(x: number, z: number) {
  if (z < cityEdge + 1 || romanForum(x, z)) return true;
  for (const [site, left, right, back, front] of courts) {
    const dx = x - site.x, dz = z - site.z, c = Math.cos(site.turn), s = Math.sin(site.turn);
    const u = dx * c - dz * s, v = dx * s + dz * c;
    if (u >= left && u <= right && v >= back && v <= front) return true;
  }
  return false;
}

function plant(kind: Plant, high: boolean) {
  const xyz: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new THREE.Color();
  function vertex(x: number, y: number, z: number, hex: number, gain = 1) {
    color.setHex(hex).multiplyScalar(gain);
    colors.push(color.r, color.g, color.b);
    return xyz.push(x, y, z) / 3 - 1;
  }

  if (kind === 'spike') {
    // A thin, bowed culm with alternating straw-coloured husks.
    const stalk = (t: number, x: number, z: number, tone: number) =>
      vertex(x + t * (.061 * t - .028), .287 * t - .008, z + .054 * t * t, tone);
    const steps = high ? 6 : 4, grains = high ? 10 : 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, r = .0021 - .001 * t;
      for (let j = 0; j < 3; j++) {
        const a = j * Math.PI * 2 / 3;
        const k = stalk(t, r * Math.sin(a), r * Math.cos(a), i ? 0x9c9a50 : 0x474828);
        if (i) {
          const next = j === 2 ? k - 2 : k + 1;
          indices.push(k - 3, next - 3, k, k, next - 3, next);
        }
      }
    }
    for (let i = 0; i < grains; i++) {
      const t = .793 + .2 * i / grains, a = i * 2.4;
      const u = Math.sin(a), v = Math.cos(a);
      const base = stalk(t, 0, 0, 0x776335);
      const left = stalk(t + .036, u * .004 - v * .003, v * .004 + u * .003, 0xb99857);
      const right = stalk(t + .036, u * .004 + v * .003, v * .004 - u * .003, 0xd2b273);
      const tip = stalk(t + .093, u * .009, v * .009, 0xeee0a5);
      indices.push(base, left, right, right, left, tip);
    }
  } else {
    // Fold the plantain leaves along a lighter midrib. The younger, shorter
    // leaves stand upright; the outside leaves curl back towards the setts.
    const broad = kind === 'rosette', random = seed(broad ? 138 : 721);
    const count = broad ? (high ? 11 : 7) : (high ? 18 : 10);
    const rows = high ? (broad ? 5 : 4) : 3, stride = broad ? 3 : 2;
    const palette = broad ? [0x728945, 0x668544, 0x80964b, 0x55753c] : [0x8f9b4c, 0x758842, 0xabb158, 0x929449];
    for (let i = 0; i < count; i++) {
      const age = random() * (i % 5 ? 1 : .25), twist = (random() - .5) * .72;
      const reach = (broad ? .062 : .025) + age * .088;
      const height = (broad ? .113 : .225) * (1 - age * .72) * (.78 + .37 * random());
      const arch = (.018 + .042 * age) * (broad ? .68 : 1);
      const width = broad ? .012 + random() * .011 : .0024 + random() * .0034;
      const tone = palette[Math.floor(random() * palette.length)];
      for (let row = 0; row <= rows; row++) {
        const t = row / rows, a = i * 2.4 + twist * t, u = Math.sin(a), v = Math.cos(a);
        const r = .004 + reach * t * (.22 + .78 * t);
        const x = u * r, y = -.008 + height * t + 4 * arch * t * (1 - t);
        const z = (v < 0 ? .62 * v : v) * r + .015 * t;
        const start = xyz.length / 3;
        if (row === rows) {
          vertex(x, y, z, age > .83 ? 0xba9958 : tone, 1.15);
          for (let j = start - stride; j < start - 1; j++) indices.push(j, start, j + 1);
          continue;
        }
        const w = width * (broad ? .12 + .94 * Math.sin(Math.PI * t ** 1.46) : 1 - .64 * t);
        for (let side = -1; side <= 1; side += broad ? 1 : 2) {
          const lift = side === 0 ? .29 : side * twist;
          const light = (.22 + .92 * Math.sqrt(t)) * (side === 0 ? 1.24 : side < 0 ? .8 : 1);
          vertex(x + side * w * v, y + lift * w, z - side * w * u, tone, light);
        }
        if (row) for (let j = start; j < start + stride - 1; j++)
          indices.push(j - stride, j, j - stride + 1, j - stride + 1, j, j + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Keep just the neighbouring nine cells in the instance buffers. The outer
// plants taper away before a cell can drop out, even on a diagonal crossing.
export function buildStreetWeeds(s: Studio, anchors: readonly WeedAnchor[], ground: (x: number, z: number) => number,
  excluded = (_x: number, _z: number) => false, cell = s.high ? 24 : 18, size = 1) {
  const range = cell - 1;
  const patches = new Map<string, WeedAnchor[]>();
  let largest = 0;
  for (const a of anchors) {
    const neglect = Math.sin(.27 * a.x + .16 * a.z) * Math.sin(.31 * a.z - .15 * a.x);
    const roll = seed(Math.imul(a.seed, 0x9e3779b1) ^ Math.round(1000 * a.x + 731 * a.z));
    if (roll() > .57 + .38 * neglect || excluded(a.x, a.z)) continue;
    const k = `${Math.floor(a.x / cell)},${Math.floor(a.z / cell)}`;
    let patch = patches.get(k);
    if (!patch) patches.set(k, patch = []);
    largest = Math.max(largest, patch.push(a));
  }
  if (!largest) return Object.assign((_x: number, _z: number, _time: number) => {}, { dispose() {} });

  const material = new THREE.MeshStandardMaterial({
    name: 'Roma / erbe spontanee', vertexColors: true, side: THREE.DoubleSide, roughness: .93,
  });
  material.userData.noShadow = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = `attribute vec3 weedBend;\n${shader.vertexShader}`.replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      float stem = max(.0, position.y);
      vec2 wind = vec2(dot(instanceMatrix[0].xz, weedBend.xy), dot(instanceMatrix[2].xz, weedBend.xy));
      transformed.xz += wind * stem * (.007 + .066 * stem);
      transformed *= weedBend.z;
    `);
  };

  const batch = (kind: Plant) => {
    const capacity = largest * 9 * (kind === 'spike' ? 1 : 4);
    const mesh = new THREE.InstancedMesh(plant(kind, s.high), material, capacity);
    const bend = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    mesh.geometry.setAttribute('weedBend', bend.setUsage(THREE.DynamicDrawUsage));
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    mesh.name = `${material.name} / ${kind}`;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.count = 0;
    s.root.add(mesh);
    return { mesh, bend };
  };
  const rosette = batch('rosette'), tuft = batch('tuft'), spike = batch('spike');
  const batches = [rosette, tuft, spike];
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), tint = new THREE.Color();

  function scatter(a: WeedAnchor) {
    const random = seed(Math.imul(a.seed, 0x85ebca6b) ^ Math.imul(Math.round(100 * a.z + 31 * a.x), 0xc2b2ae35));
    const count = 1 + Math.floor(4 * random() ** 1.5), pitch = .075 + .14 * random();
    const growth = .68 + .55 * random(), dry = random(), grasses = random();
    const direction = Math.atan2(a.nx, a.nz);
    for (let i = 0; i < count; i++) {
      const along = (i - (count - 1) / 2 + .73 * (random() - .5)) * pitch;
      const out = .17 + .13 * random() ** 1.7;
      const x = a.x + a.nz * along + a.nx * out, z = a.z - a.nx * along + a.nz * out;
      const plantSize = growth * (.61 + .55 * random()), tall = size * plantSize * (.78 + .44 * random());
      const spread = Math.min(size * plantSize, (out - .025) / .17), yaw = direction + (random() - .5) * 4.96;
      const mesh = (random() < grasses ? tuft : rosette).mesh;
      matrix.makeRotationY(yaw).scale(scale.set(spread, tall, spread)).setPosition(x, ground(x, z), z);
      tint.setRGB(.76 + .71 * dry, 1.08 - .22 * dry, 1.09 - .39 * dry).multiplyScalar(.74 + .48 * random());
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count++, tint);
      if (i === 0 && random() < .23) {
        spike.mesh.setMatrixAt(spike.mesh.count, matrix);
        spike.mesh.setColorAt(spike.mesh.count++, tint);
      }
    }
  }

  const air = { x: 0, z: 0 };
  let col = NaN, row = NaN;
  function update(x: number, z: number, time: number) {
    const u = Math.floor(x / cell), v = Math.floor(z / cell);
    if (u !== col || v !== row) {
      col = u; row = v;
      for (const { mesh } of batches) mesh.count = 0;
      for (let i = u - 1; i <= u + 1; i++) for (let j = v - 1; j <= v + 1; j++)
        patches.get(`${i},${j}`)?.forEach(scatter);
      for (const { mesh } of batches) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    }
    for (const { mesh, bend } of batches) {
      if (!mesh.count) continue;
      const m = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++) {
        const px = m[i * 16 + 12], pz = m[i * 16 + 14], d2 = (px - x) ** 2 + (pz - z) ** 2;
        if (d2 >= range ** 2) bend.setXYZ(i, 0, 0, 0);
        else {
          sampleStreetWind(px, pz, time, air);
          bend.setXYZ(i, air.x, air.z, 1 - THREE.MathUtils.smoothstep(d2, .49 * range ** 2, range ** 2));
        }
      }
      bend.clearUpdateRanges();
      bend.addUpdateRange(0, mesh.count * 3);
      bend.needsUpdate = true;
    }
  }
  function dispose() {
    for (const { mesh } of batches) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    material.dispose();
  }
  return Object.assign(update, { dispose });
}

export function buildWeeds(s: Studio, anchors: WeedAnchor[], ground: (x: number, z: number) => number) {
  return buildStreetWeeds(s, anchors, ground, swept);
}
