import * as THREE from 'three';
import { brush, type Studio } from '../art';
import { seed } from '../museums-paint';
import type { StreetEdges } from './edges';
import type { Town } from './plan';
import { streetSeed } from './sites';
import { createDebris, createStreetWind, type DebrisKind, type StreetDebris } from './wind';

function scrap(kind: DebrisKind) {
  const leaf = kind === 'leaf', paper = kind === 'paper';
  const canvas = document.createElement('canvas');
  canvas.width = 96; canvas.height = 144;
  const g = brush(canvas);
  g.fillStyle = leaf ? '#ffeab4' : paper ? '#efe9d9' : '#ba3922';
  g.fillRect(0, 0, 96, 144);
  if (leaf) {
    g.strokeStyle = '#69432191'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(48, 0); g.lineTo(48, 144);
    for (let j = 0; j < 6; j++) for (const d of [-1, 1]) {
      g.moveTo(48, 22 + 21 * j);
      g.lineTo(48 + d * 45, 4 + j * 21);
    }
    g.stroke();
  } else if (paper) {
    g.fillStyle = '#36312e';
    for (let j = 0; j < 14; j++) g.fillRect(8, 27 + j * 6, j % 4 ? 68 : 38, 2);
    for (let j = 0; j < 22; j++) g.fillRect(11 + j * 3, 117, j % 3 ? 1 : 3, 14);
    g.fillStyle = '#156268'; g.fillRect(7, 6, 82, 13);
  } else {
    g.fillStyle = '#ebd5b9';
    g.fillRect(0, 0, 96, 13); g.fillRect(0, 131, 96, 13);
    g.beginPath(); g.ellipse(48, 71, 41, 23, -.35, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#254b60'; g.fillRect(13, 67, 71, 9);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ name: `Roma / ${kind}`, map, roughness: leaf ? .77 : paper ? .9 : .31,
    side: THREE.DoubleSide, metalness: leaf || paper ? 0 : .32 });
  material.userData.noShadow = true;
  const geometry = new THREE.PlaneGeometry(1, 1, 4, 8);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i) * 2 - 1, v = uv.getY(i), k = Math.sin(Math.PI * v);
    const width = leaf ? .038 * (.05 + .95 * k) : paper ? .055 : .037 * (1.1 - .23 * k);
    const fold = leaf ? .008 * Math.abs(u) * k + .024 * v ** 4 :
      paper ? .017 * (v - .48) ** 2 + .036 * Math.max(0, -u - v - .49) : .009 * (1 + Math.sin(17 * v + 4 * u));
    position.setXYZ(i, u * width + (leaf ? .011 * k : 0), fold, (v - .5) * (leaf ? .153 : paper ? .176 : .114));
  }
  geometry.computeVertexNormals();
  return { geometry, material };
}

function shadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const g = brush(canvas), stamp = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  stamp.addColorStop(0, '#15110cb8'); stamp.addColorStop(.52, '#15110c73'); stamp.addColorStop(1, '#15110c00');
  g.fillStyle = stamp; g.fillRect(0, 0, 48, 48);
  return new THREE.MeshBasicMaterial({ color: 0x000000, map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

export interface LitterSource {
  x: number; z: number; seed: number; extent: number;
}

export function buildStreetLitter(s: Studio, { ground, blocked, open }: Pick<StreetEdges, 'ground' | 'blocked' | 'open'>,
  points: readonly LitterSource[], reach = s.high ? 22 : 16) {
  const wind = createStreetWind(ground, blocked);
  const budget = s.high ? 216 : 112;
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), slope = new THREE.Quaternion(), angles = new THREE.Euler();
  const scale = new THREE.Vector3(), at = new THREE.Vector3(), normal = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  function instances(geometry: THREE.BufferGeometry, material: THREE.Material, count = budget) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = material.name;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    s.root.add(mesh);
    return mesh;
  }
  const pieces = (kind: DebrisKind) => {
    const { geometry, material } = scrap(kind);
    return instances(geometry, material);
  };
  const litter = { leaf: pieces('leaf'), paper: pieces('paper'), wrapper: pieces('wrapper') };
  const shades = instances(new THREE.PlaneGeometry(.19, .245).rotateX(-Math.PI / 2), shadow());
  const gravel = new THREE.MeshStandardMaterial({ name: 'Roma / chips and gravel', roughness: .94 });
  gravel.userData.noShadow = true;
  const chips = instances(new THREE.DodecahedronGeometry(1), gravel, budget * 3);
  const batches = [...Object.values(litter), shades];
  const sources = new Map<string, LitterSource[]>();
  const cell = 12;
  for (const point of points) {
    const k = `${Math.floor(point.x / cell)},${Math.floor(point.z / cell)}`;
    let cluster = sources.get(k);
    if (!cluster) sources.set(k, cluster = []);
    cluster.push(point);
  }

  const leaves = [0xa37533, 0x9b5e37, 0x776232, 0x866122, 0x665938, 0xc99748, 0x71672c, 0x9e733d];
  const stones = [0x554d44, 0x857b68, 0x514f50, 0x796753, 0xb0977b];
  const bodies: StreetDebris[] = [];
  const active = new Map<number, StreetDebris[]>();
  let lastX = Infinity, lastZ = Infinity, lastTime = -1;
  function scatter(x: number, z: number) {
    lastX = x; lastZ = z;
    chips.count = 0;
    const around: LitterSource[] = [];
    for (let j = Math.floor((z - reach) / cell); j <= Math.floor((z + reach) / cell); j++)
      for (let i = Math.floor((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++) {
        const sourcesHere = sources.get(`${i},${j}`);
        if (sourcesHere) for (const point of sourcesHere)
          if ((point.x - x) ** 2 + (point.z - z) ** 2 < reach * reach) around.push(point);
      }
    const kept = new Set<number>();
    bodies.length = 0;
    for (const point of around) {
      const r = seed(point.seed), line = point.extent < .5;
      const group = active.get(point.seed) ?? [];
      const count = Math.ceil(r() * (point.extent > 1.8 ? 13 : line ? 5 : 3));
      for (let i = 0; i < count + (line ? 9 : 2); i++) {
        const angle = 6.283 * r(), d = r() * point.extent;
        const u = point.x + Math.cos(angle) * d, v = point.z + Math.sin(angle) * d;
        const style = r(), size = .008 + .037 * r() ** 2;
        if (!open(u, v)) continue;
        const y = ground(u, v);
        if (i < count) {
          if (!active.has(point.seed)) group.push(createDebris(style < .81 ? 'leaf' : style < .918 ? 'paper' : 'wrapper',
            u, y, v, point.seed * .001 + i));
        } else if (chips.count < chips.instanceMatrix.count) {
          q.setFromEuler(angles.set(angle * .06, angle, .17 * Math.cos(angle)));
          matrix.compose(at.set(u, y + .002, v), q, scale.set(size, .35 * size, size * .72));
          chips.setMatrixAt(chips.count, matrix);
          chips.setColorAt(chips.count++, tint.setHex(stones[Math.floor(style * stones.length)]));
        }
      }
      active.set(point.seed, group);
      kept.add(point.seed);
      bodies.push(...group);
    }
    for (const id of active.keys()) if (!kept.has(id)) active.delete(id);
    chips.visible = chips.count > 0;
    chips.instanceMatrix.needsUpdate = true;
    if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
    if (bodies.length > budget) {
      const distance = (b: StreetDebris) => (b.x - x) ** 2 + (b.z - z) ** 2;
      bodies.sort((a, b) => distance(a) - distance(b));
      bodies.length = budget;
    }
  }

  const player = { x: 0, y: 0, z: 0 };
  function reset() {
    active.clear();
    wind.reset();
    lastX = Infinity;
    lastTime = -1;
  }
  function update(x: number, y: number, z: number, time: number) {
    if (time < lastTime || Math.abs(x - lastX) + Math.abs(z - lastZ) > 50) {
      reset();
    }
    if (Math.abs(x - lastX) + Math.abs(z - lastZ) > 3) scatter(x, z);
    else if (time === lastTime) return;
    lastTime = time;
    player.x = x; player.y = y; player.z = z;
    wind.update(time, bodies, player);
    for (const batch of batches) batch.count = 0;
    for (const body of bodies) {
      const { kind, x: u, z: v, yaw, pitch, roll, load, phase } = body;
      const distance = Math.hypot(u - x, v - z);
      if (distance >= reach - 3) continue;
      const weight = load * (1 - THREE.MathUtils.smoothstep(distance, reach - 7, reach - 3));
      const floor = ground(u, v), lift = body.y - floor;
      normal.set(ground(u - .053, v) - ground(u + .053, v), .106, ground(u, v - .053) - ground(u, v + .053)).normalize();
      const tilt = Math.abs(Math.sin(pitch)) + Math.abs(Math.sin(roll));
      q.setFromEuler(angles.set(pitch, yaw, roll, 'YXZ'));
      slope.setFromUnitVectors(up, normal);
      if (body.grounded) q.premultiply(slope);
      const mesh = litter[kind];
      matrix.compose(at.set(u, body.y + .007 + .054 * tilt, v), q, scale.setScalar(weight));
      mesh.setMatrixAt(mesh.count, matrix);
      const color = kind === 'leaf' ? leaves[Math.floor(phase * 4) % leaves.length] :
        kind === 'wrapper' ? 0xfff4c9 : phase < 2.5 ? 0xe7d3aa : 0xfffef5;
      mesh.setColorAt(mesh.count++, tint.setHex(color).multiplyScalar(.87 + .28 * Math.sin(phase)));
      matrix.compose(at.set(u, floor + .005, v), slope, scale.setScalar(weight / (1 + 6 * lift)));
      shades.setMatrixAt(shades.count++, matrix);
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  function dispose() {
    for (const mesh of [...batches, chips]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as THREE.MeshStandardMaterial).map?.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
  return Object.assign(update, { reset, dispose });
}

export function buildLitter(s: Studio, town: Town, edges: StreetEdges) {
  const sources: LitterSource[] = [];
  function source(x: number, z: number, extent: number) {
    sources.push({ x, z, extent, seed: streetSeed(x, z) });
  }
  for (const { x, z, nx, nz } of edges.anchors) {
    const scatter = .31 + .28 * seed(streetSeed(x, z))();
    source(x + nx * scatter, z + nz * scatter, .34);
  }
  for (const [x, z] of town.trees) source(x, z, 1.85);
  for (const [name, ...points] of town.roads) {
    const random = seed(streetSeed(points[0], points[1]));
    const alley = name === 'Via dei Coronari';
    let next = random() * (alley ? 2 : 6);
    for (let i = 2; i < points.length; i += 2) {
      const x = points[i - 2], z = points[i - 1], dx = points[i] - x, dz = points[i + 1] - z;
      const length = Math.hypot(dx, dz);
      while (next < length) {
        source(x + next * dx / length, z + next * dz / length, 1.39);
        next += alley ? 1.3 + random() * 1.45 : 4 + random() * 7;
      }
      next -= length;
    }
  }
  // The pedestrian apron before the first mapped road also catches the wind.
  const random = seed(1903);
  for (let i = 0; i < 50; i++) source((random() - .5) * 32, 295 + 43 * random(), 1.57);
  return buildStreetLitter(s, edges, sources);
}
