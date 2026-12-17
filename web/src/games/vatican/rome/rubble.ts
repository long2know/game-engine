import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import type { StreetEdges } from './edges';
import { avenueAxis, colosseum, offset, pantheon, streetSeed, venezia } from './sites';

// A broken arris, with the pale skim of plaster still attached to the rough core.
function masonry(brick: boolean) {
  const rim = brick ? [
    [-.5, -.46, .91], [-.48, .5, .98], [.34, .48, .91], [.5, .19, .62], [.29, -.16, .81], [.38, -.5, .94],
  ] : [
    [-.51, -.06, .37], [-.22, .49, .86], [.09, .32, .94], [.31, .41, .71],
    [.51, -.13, .38], [.08, -.5, .56], [-.31, -.39, .85],
  ];
  const xyz = [0, 1, 0], colors = [1, 1, 1], indices: number[] = [];
  for (const [i, [x, z, h]] of rim.entries()) {
    const j = 1 + 3 * i, k = 1 + 3 * ((i + 1) % rim.length), inset = brick ? .92 : .78;
    xyz.push(x * .96, 0, z, x, h * .79, z, x * inset, h, z * inset);
    colors.push(.21, .16, .13);
    if (brick) colors.push(.82, .68, .58, 1.12, 1.04, .96);
    else colors.push(.52, .34, .22, 1, .98, .89);
    for (let a = j, b = k; a < j + 2; a++, b++) indices.push(a, b, a + 1, b, b + 1, a + 1);
    indices.push(0, j + 2, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function strip(metal: boolean) {
  const g = new THREE.BoxGeometry(1, 1, 1, metal ? 6 : 3, 1, 6);
  const p = g.attributes.position, colors = [], tint = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + .5, z = p.getZ(i);
    const split = Math.sin(17 * z + 3 * x), edge = Math.abs(z) > .48;
    const u = Math.abs(x) < .49 ? x : x * (metal ? .93 + .08 * split : .84 + .19 * split);
    if (metal) {
      const crease = Math.max(0, 1 - 3 * Math.abs(x + .1667));
      const twist = (x + .5) * (.5 + z);
      p.setXYZ(i, u, .68 * crease + .56 * twist + .065 * y + (edge ? .14 : 0), z + .23 * crease);
      tint.setHex(edge ? 0xd9b586 : x < -.31 ? 0x2e2724 : crease > .9 ? 0x9e6641 : 0x697477);
    } else {
      p.setXYZ(i, u, y * (.77 + .23 * split), z * (1 - .27 * x));
      tint.setHex(x < -.48 ? 0x2d221b : x > .49 ? 0xf2c488 : edge ? 0x765036 : 0xab764a);
    }
    tint.multiplyScalar((.53 + .47 * y) * (.82 + .22 * split));
    colors.push(tint.r, tint.g, tint.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function soot() {
  const n = 48, pixels = new Uint8Array(n * n * 4).fill(255), random = seed(873);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i + .5) * 2 / n - 1, v = (j + .5) * 2 / n - 1;
    const r = u * u + v * v, grit = random();
    const ash = .74 + .22 * grit + .12 * Math.sin(13 * u + 7 * v) * Math.cos(11 * v);
    pixels[(i + n * j) * 4 + 3] = (137 + 71 * grit) * (1 - THREE.MathUtils.smoothstep(r, .04, ash));
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

// Fragments thrown clear of the walls onto the wide apron and into the gaps
// between parked cars. Lateral distances follow the bend in the avenue.
const spills = [
  [1.74, 299.6, .64], [-3.16, 302.4, -.32], [8.87, 301.3, 1.06], [-9.14, 299, .17],
  [-1.93, 314.2, .45], [-4.01, 346.5, -.4], [2.97, 351.2, .7],
  [9.76, 350.93, -.24], [11.32, 355.73, .51], [9.12, 357.41, 1.32], [-2.24, 358.2, -.93],
];

export const embers: Vec2[] = [
  [4.05, 307.7], [avenueAxis(387) - 9.4, 387], [avenueAxis(475) + 10.1, 475],
  offset(pantheon, 67, 10), offset(colosseum, -10, -127), offset(venezia, 91, -11),
];

export function buildRubble(s: Studio, edges: StreetEdges): (x: number, z: number, active: boolean) => void {
  const root = new THREE.Group();
  root.name = 'Roma / macerie';
  root.visible = false;
  root.userData.cameraIgnore = true;
  s.root.add(root);
  const cell = 14, ring = s.high ? 3 : 2, reach = ring * cell - 4;
  const cells = (2 * ring + 1) ** 2, fixed = spills.length + embers.length, piles = cells * 2 + fixed;
  const pieces = s.high ? 10 : 6, chips = (cells * 3 + fixed) * pieces;
  const batches: THREE.InstancedMesh[] = [];
  function batch(label: string, geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = `${root.name} / ${label}`;
    mesh.raycast = () => {};
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    material.userData.noShadow = true;
    material.onBeforeCompile = shader => {
      shader.uniforms.rubbleRange = { value: 1 / (reach * reach) };
      shader.vertexShader = `uniform float rubbleRange;\n${shader.vertexShader}`.replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        vec2 rubbleOffset = (modelMatrix * instanceMatrix[3]).xz - cameraPosition.xz;
        transformed *= 1. - smoothstep(.39, 1., dot(rubbleOffset, rubbleOffset) * rubbleRange);
      `);
    };
    batches.push(mesh);
    root.add(mesh);
    return mesh;
  }
  const lime = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, flatShading: true });
  lime.userData.finish = 'plaster';
  const plaster = batch('intonaco', masonry(false), lime, chips / 2);
  const brick = batch('laterizi', masonry(true), lime, chips / 2);
  const wood = batch('schegge', strip(false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .89 }), piles);
  const tin = batch('lamiera', strip(true),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .54, metalness: .38 }), piles);
  wood.material.userData.finish = 'wood';
  tin.material.userData.finish = 'bronze';
  const grime = batch('cenere', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), soot(), chips + 3 * piles);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color(), shadow = new THREE.Vector3(1.82, 1, 2.14);
  const { ground } = edges;
  function put(mesh: THREE.InstancedMesh, color: number) {
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, tint.setHex(color));
  }
  function lay(mesh: THREE.InstancedMesh, x: number, z: number, yaw: number, w: number, h: number, d: number, color: number) {
    if (!edges.open(x, z)) return;
    const y = ground(x, z);
    if (mesh !== grime && edges.blocked(x, z, y, Math.min(.44, .44 * w), h)) return;
    const c = Math.cos(yaw), sn = Math.sin(yaw), u = c * w / 2, v = -sn * w / 2, a = sn * d / 2, b = c * d / 2;
    const left = ground(x - u, z - v), right = ground(x + u, z + v);
    const back = ground(x - a, z - b), front = ground(x + a, z + b);
    // Fit both axes to the actual grade, but don't bridge a raised kerb.
    if (Math.abs(left + right - 2 * y) > .039 || Math.abs(back + front - 2 * y) > .039) return;
    matrix.set(2 * u, 0, 2 * a, x, right - left, h, front - back, y + (mesh === grime ? .004 : -.002),
      2 * v, 0, 2 * b, z, 0, 0, 0, 1);
    put(mesh, color);
    if (mesh !== grime && w > .1) {
      matrix.scale(shadow).setPosition(x, y + .005, z);
      put(grime, 0x100d0b);
    }
  }

  const clay = [0xb75533, 0xcd7145, 0x93402b, 0xa6462b], chalk = [0xe7d8ba, 0xc8aa88, 0xdab47b, 0xb9aa99];
  let col = NaN, row = NaN;
  function pile(x: number, z: number, yaw: number, kind: 'wall' | 'spill' | 'scatter') {
    if ((x - col * cell) ** 2 + (z - row * cell) ** 2 > (reach + 13) ** 2 || !edges.open(x, z)) return;
    const wall = kind === 'wall', spill = kind === 'spill';
    const random = seed(streetSeed(x, z) ^ 7919), burnt = random() < .38;
    const size = wall ? 1.61 : spill ? 1.18 : .68 + .43 * random();
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    function part(mesh: THREE.InstancedMesh, u: number, v: number, turn: number, w: number, h: number, d: number, hex: number) {
      lay(mesh, x + size * (u * c + v * sn), z + size * (v * c - u * sn), yaw + turn, size * w, size * h, size * d, hex);
    }
    part(grime, 0, 0, 0, 2.28, 1, 1.22, burnt ? 0x0c0b0a : 0x221e19);
    const count = wall ? pieces * 2 : pieces, phase = random() * Math.PI;
    for (let i = 0; i < count; i++) {
      const t = i / count, angle = phase + 2.4 * i + .58 * random(), r = .06 + t * (.75 + .76 * random());
      const u = Math.cos(angle) * r, v = Math.sin(angle) * r * .58 + (wall ? .46 * t : 0);
      const w = (.055 + .33 * (1 - t) ** 2) * (.8 + .44 * random());
      const tile = i % 2 === 1, h = tile ? .33 : wall ? .57 : .35;
      const color = (tile ? clay : chalk)[Math.floor(random() * 4)];
      part(tile ? brick : plaster, u, v, 6.28 * random(), w, w * h, w * (tile ? .49 : .83),
        burnt && random() < .43 ? 0x4c4038 : color);
    }
    if (!burnt || random() < .64)
      part(wood, -.26, .28, random() - .5, .55 + .42 * random(), .053, .104, burnt ? 0x988572 : 0xfff4e3);
    if (burnt || spill || random() < .38)
      part(tin, .33, .14, 2.2 * random() - 1.1, .42 + .23 * random(), .09 + .08 * random(), .23, burnt ? 0xaa8c78 : 0xffffff);
  }

  // Index only on first use. One wall fall and one low scatter per cell bound
  // the buffers even in dense alleys. The outer ring fades before it is recycled.
  let anchors: Map<number, StreetEdges['anchors'][number]> | undefined;
  const key = (i: number, j: number) => i + j * 2048;
  return (x, z, active) => {
    root.visible = active;
    if (!active || (col === Math.round(x / cell) && row === Math.round(z / cell))) return;
    col = Math.round(x / cell); row = Math.round(z / cell);
    if (!anchors) {
      anchors = new Map();
      for (const a of edges.anchors) {
        const k = key(Math.round(a.x / cell), Math.round(a.z / cell));
        const prev = anchors.get(k);
        if (!prev || a.seed < prev.seed) anchors.set(k, a);
      }
    }
    for (const mesh of batches) mesh.count = 0;
    for (const [u, v, angle] of spills) pile(avenueAxis(v) + u, v, angle, 'spill');
    for (const [u, v] of embers) pile(u, v, -1.21, 'spill');
    for (let i = col - ring; i <= col + ring; i++) for (let j = row - ring; j <= row + ring; j++) {
      const a = anchors.get(key(i, j));
      if (a) {
        const wall = edges.blocked(a.x - .22 * a.nx, a.z - .22 * a.nz, ground(a.x, a.z), .1, .72);
        pile(a.x + .58 * a.nx, a.z + .58 * a.nz, Math.atan2(a.nx, a.nz), wall ? 'wall' : 'scatter');
      }
      const random = seed(streetSeed(i, j)), u = (i - .5 + random()) * cell, v = (j - .5 + random()) * cell;
      if ((v < 317 || v > 343 && v < 365) && Math.abs(u - avenueAxis(v)) < 12) continue;
      if (random() < .77) pile(u, v, 6.28 * random(), 'scatter');
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
