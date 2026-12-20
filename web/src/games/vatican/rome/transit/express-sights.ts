import * as THREE from 'three';
import type { CommonSurfaces } from '../../surfaces';
import { sceneryBatch } from './express-mesh';
import { apron, stationZ } from './express-plan';
import { airliner } from './station-airliner';
import { Station } from './station-kit';
import { apronPaving, baggageTrain } from './station-rail';

const sides = [-1, 1];
const iron = 0x454343, stone = 0xb7aa96, grey = 0x828685, steel = 0x596268;
type Frame = ReturnType<typeof sceneryBatch>;

// Two open truss spans flank the former lifting section of Ponte di Ferro.
function industria({ add, beam }: Frame) {
  add(iron, 0, -.55, 0, 10.9, 1.1, 132);
  for (const side of sides) {
    for (const z of [-52, -14, 14, 52]) {
      add(0x59534a, side * 3.65, -6.15, z, 1.66, 11.6, 2.1);
      add(stone, 0, -1.24, z, 11.2, .74, 2.5);
    }
    add(stone, 0, -6, side * 61, 12.1, 11.6, 14);
    add(steel, side * 5.18, .95, 0, .118, .143, 126);
    for (let z = -62; z <= 62; z += 1.55) add(iron, side * 5.18, .46, z, .093, .98, .112);
    for (const edge of sides) {
      const x = 4.66 * edge;
      add(steel, x, 6.47, side * 33, .51, .59, 38);
      add(grey, x, 6.78, side * 33, .57, .09, 38);
      for (let i = 0; i <= 8; i++) {
        const z = side * (14 + i * 4.75);
        add(steel, x, 3.26, z, .46, 6.62, .39);
        add(grey, x + edge * .245, 3.07, z, .082, 6.21, .46);
        if (i === 8) continue;
        const next = z + side * 4.75;
        beam(steel, [x, .2, i % 2 ? z : next], [x, 6.46, i % 2 ? next : z], .32);
        beam(grey, [x, 6.4, z], [-x, 6.4, next], .135);
      }
    }
  }
}

function testaccio({ add, beam }: Frame) {
  add(0xcabcaa, 0, -.77, 0, 21, 1.53, 146);
  for (const side of sides) {
    add(stone, side * 10.4, .46, 0, .71, 1.25, 146);
    add(0x866d58, 0, -6.4, side * 62, 22, 12, 27);
    for (let i = -51; i < 51; i += 3) {
      const arc = (z: number) => -1.25 - 5.6 * (z / 51) ** 2;
      beam(stone, [side * 10, arc(i), i], [side * 10, arc(i + 3), i + 3], 1.4);
    }
    for (let z = -64; z <= 64; z += 16) {
      add(iron, side * 10, 3.8, z, .153, 7.6, .153);
      add(steel, side * 8.81, 7.7, z, 2.68, .22, .36);
    }
  }
}

function gazometro({ add, beam }: Frame) {
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n, b = (i + 1) * 2 * Math.PI / n;
    const x = 31 * Math.sin(a), z = 31 * Math.cos(a), u = 31 * Math.sin(b), v = 31 * Math.cos(b);
    add(iron, x, 44, z, .72, 91, .72, a);
    for (let j = 0; j <= 8; j++) {
      const y = j * 11;
      beam(iron, [x, y, z], [u, y, v], j === 8 ? 1.1 : .51);
      if (j === 8) continue;
      beam(steel, [x, y, z], [u, y + 11, v], .28);
      beam(steel, [u, y, v], [x, y + 11, z], .28);
    }
  }
}

function arches(group: THREE.Group, art: CommonSurfaces, { add }: Frame) {
  const wall = new THREE.Shape();
  wall.moveTo(-32, 0);
  for (let x = -25; x < 30; x += 10) {
    wall.lineTo(x - 3.42, 0);
    wall.absarc(x, 6.2, 3.42, Math.PI, 0, true);
    wall.lineTo(x + 3.42, 0);
    add(0xb59473, x, 13, 0, 10, .5, 4.1);
    add(0x894f35, x, 14.33, 0, 10, 2.19, 3.6);
    add(0xdbc5a3, x, 15.52, 0, 10, .23, 3.77);
  }
  wall.lineTo(32, 0);
  wall.lineTo(32, 12.86);
  wall.lineTo(-32, 12.86);
  const g = new THREE.ExtrudeGeometry(wall, { depth: 3.82, bevelEnabled: false, curveSegments: 8 });
  const material = new THREE.MeshStandardMaterial({ name: 'Acquedotto Felice', color: 0xa7694b, map: art.plaster });
  material.userData.finish = 'stone';
  group.add(new THREE.Mesh(g.translate(0, 0, -1.91), material));
  for (let x = -30; x <= 30; x += 10) {
    add(0x7e503b, x, 4.4, 0, 3.54, 8.78, 4.44);
    add(0xb09076, x, 6.09, 0, 3.93, .39, 4.83);
  }
}

function airfield(group: THREE.Group, { add }: Frame, high: boolean) {
  const ground = apron.y;
  const paving = new THREE.PlaneGeometry(apron.width, apron.length).rotateX(-Math.PI / 2);
  group.add(new THREE.Mesh(paving.translate(0, ground, 0), apronPaving(high, 5)));
  for (const x of [-31, -24, 32]) add(0xf3bd46, x, ground, 0, .26, .04, 304);
  for (let i = -12; i <= 12; i++) add(0xf4ecd4, -27.5, ground, i * 12, .19, .046, 5.4);
  for (let j = -144; j <= 144; j += 48) {
    add(steel, -33, ground + 10.7, j, .32, 21.6, .32);
    add(iron, -33, ground + 21.4, j, 1.73, .53, 3.25);
    for (let i = -1; i <= 1; i++) add(0xf2e6ce, -33.7, ground + 20.96, j + i, .76, .59, .78);
    add(0xe1c371, 9, ground, j, 42, .04, .33);
  }
  const kit = new Station('fiumicino', false);
  baggageTrain(kit, 29.1, -2);
  airliner(kit);
  const plane = kit.build();
  for (const [offset, yaw] of [[-49, .84], [25, .21], [119, -.91]]) {
    const stand = new THREE.Group();
    stand.position.z = offset;
    stand.rotation.y = yaw;
    const jet = offset === -49 ? plane : plane.clone();
    jet.position.set(-37, ground + .36, -9.4);
    stand.add(jet);
    group.add(stand);
  }
  const tower = new THREE.MeshStandardMaterial({ color: 0xd8d5c9 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.35, 41, 14), tower);
  shaft.position.set(97, 8.1, -85);
  group.add(shaft);
  for (const [r, y, h] of [[6.9, 30, 2.8], [8, 36.3, .87]]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r - .52, h, 14), tower);
    ring.position.set(97, y, -85);
    group.add(ring);
  }
  const cabin = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 6.1, 4.9, 14),
    new THREE.MeshStandardMaterial({ color: 0x365563, metalness: .37, roughness: .22 }));
  cabin.position.set(97, 33.58, -85);
  group.add(cabin);
  for (let i = 0; i < 14; i++) {
    const a = 2 * Math.PI * i / 14;
    add(steel, 97 + 7.3 * Math.sin(a), 33.6, -85 + 7.3 * Math.cos(a), .21, 5.2, .22, a);
  }
  for (const side of sides) add(steel, 97 + side * 2.2, 38.2, -85, .15, 6.8, .15);
}

export function sights(root: THREE.Group, art: CommonSurfaces, high: boolean) {
  const shape = new THREE.BoxGeometry(), material = new THREE.MeshStandardMaterial({ name: 'Ferro e pietra' });
  function place(name: string, x: number, m: number, y: number, yaw: number, count: number,
    build: (pieces: Frame, group: THREE.Group) => void) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, y, stationZ(m));
    group.rotation.y = yaw;
    const pieces = sceneryBatch(group, shape, material, count);
    build(pieces, group);
    pieces.finish();
    root.add(group);
  }
  place('Porta Maggiore / acquedotto', 65, 1433, -2.1, .49, 48, (p, g) => arches(g, art, p));
  place('Ostiense / Gazometro', -369, 7976, -11, 0, 600, gazometro);
  place("Ponte dell'Industria", -80, 8134, -2.32, .176, 360, industria);
  place('Ponte Testaccio', 320, 8216, -.51, .376, 120, testaccio);
  place('Fiumicino / piazzole', apron.x, apron.m, 0, 0, 96, (p, g) => airfield(g, p, high));
}
