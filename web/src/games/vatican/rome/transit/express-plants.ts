import * as THREE from 'three';
import { seed } from '../../museums-paint';
import { sward } from '../country/meadow-plants';
import type { promenade } from '../promenade';
import { crown } from '../tree-mesh';
import { vegetation, type ExpressMap } from './express-land';
import { refill, sceneryBatch } from './express-mesh';
import {
  apronEdge, localRoad, motorway, shore, span, stationZ, streamAxis, streams, terminus, tevere, tiberAxis, type RailPlan,
} from './express-plan';

const { sin, cos, abs, PI } = Math;
const sides = [-1, 1];
export type Grove = Awaited<ReturnType<typeof promenade>>;

const foliage = [0xd3d48e, 0xbcd4a6, 0xf6cd74, 0xd0dfbf, 0xa1b898, 0xffefa1, 0xb6ccc4];
const grasses = [0xe1cd84, 0xe9e5a6, 0xb6cd8c, 0xd0de72, 0xfbf9ae, 0xffcf75];

export function groves(trees: Grove, cover: ExpressMap['cover'], high: boolean, plan: RailPlan) {
  const density = vegetation(cover), fan = crown(), tuft = sward(high), stalks = sward(high, true);
  fan.geometry.setDrawRange(0, fan.far);
  const wood = new THREE.MeshStandardMaterial({ name: 'Agro / fusti', roughness: .93 });
  const green = new THREE.MeshStandardMaterial({ name: 'Agro / canneti', map: tuft.map, vertexColors: true,
    alphaTest: .25, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .94 });
  green.userData.noShadow = green.userData.localWear = true;
  green.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  const straw = green.clone();
  straw.map = stalks.map;
  straw.alphaTest = .43;
  straw.onBeforeCompile = green.onBeforeCompile;
  const bole = new THREE.CylinderGeometry(.21, .5, 1, 5);
  return (root: THREE.Group) => {
    const trunks = sceneryBatch(root, bole, wood, 660), sprays = sceneryBatch(root, fan.geometry, trees.leaves, 2200);
    const blades = sceneryBatch(root, tuft.geometry, green, high ? 3300 : 1570);
    const reeds = sceneryBatch(root, stalks.geometry, straw, high ? 960 : 480);
    const near = trees.batch(high ? 48 : 25), parts = [near.trunks, near.branches, near.crowns];
    for (const mesh of parts) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(mesh);
    }

    return (center: number, surface: (x: number, m: number) => number) => {
      for (const mesh of parts) mesh.count = 0;
      for (const b of [trunks, sprays, blades, reeds]) b.reset();
      const random = seed(Math.imul(center, 7919) ^ 0x174a3);
      const key = Math.floor(center / span);
      const lots = [key - 1, key, key + 1].flatMap(i => plan.plots.get(i) ?? []);
      const station = plan.stations.find(s => abs(s.z - stationZ(center)) < 142);
      function plant(x: number, m: number, h: number, cypress = false) {
        const r = abs(x), bank = shore(x, m);
        const riverside = bank < 13;
        if (bank < 1 || r < 8 || m < 118 || m > terminus - 175 || apronEdge(x, m) < 6 || plan.paved(x, m, 3)) return;
        if (r < 37 && station && abs(station.z - stationZ(m)) < 76 || m < 12400 && abs(r - 10.5) < 3.5 ||
          r < 16 && m > 30300 || m < 1540 && r < 47 || !riverside && density(x, m, 0) > 218) return;
        if (abs(x - motorway(m)) < 13 || abs(x - localRoad(m)) < 7.5 ||
          plan.bridges.some(z => abs(z - stationZ(m)) < 12 && r < 204)) return;
        for (const p of lots) {
          const dx = x - p.x, dm = m - p.m;
          if (abs(dx * p.c + dm * p.s) < p.w / 2 + 2 && abs(dx * p.s - dm * p.c) < p.d / 2 + 3) return;
        }
        const y = surface(x, m) - .14, z = center - m;
        const pine = !riverside && !cypress && h > 8 && random() < (m < 18000 ? .43 : .14);
        const split = h * (pine ? .64 : h < 4 ? .23 : .33);
        if (!cypress && h > 3.5 && r < (high ? 86 : 45) && near.trunks.count < near.trunks.instanceMatrix.count) {
          near.plant(x, y, z, h, split, h * (pine ? .018 : .024), pine);
          return;
        }
        const bush = h < 3.5;
        const width = h * (cypress ? .125 : bush ? .58 : pine ? .36 : .225 + .16 * random());
        const height = h * (cypress ? .46 : pine ? .22 : bush ? .72 : .4 + .21 * random());
        const rgb = cypress ? 0x89aa9e : foliage[Math.floor(random() * foliage.length)];
        const trunk = h - height * .73;
        if (!bush) trunks.add(0x514032, x, y + .5 * trunk - .64, z, h * .034, trunk + 1.28, h * .036);
        const count = cypress ? 4 : r < 124 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const a = i * 2.4 + .38 * random() + x, reach = cypress || !i ? 0 : .54 * width;
          const top = cypress ? .24 + i * .184 : bush ? .43 : pine ? .81 : .61;
          const w = cypress ? width * (1 - .053 * i * i) : width;
          sprays.add(rgb, x + reach * sin(a), y + h * (top + random() * .144),
            z + reach * cos(a), w, height, w, a, .86 + .62 * random());
        }
      }

      // Poplars and willow scrub close the banks of the Tiber. Keep the
      // centre of the channel clear, especially under the two road bridges.
      if (abs(center - tevere) < 420) for (const side of sides) {
        for (let x = -496; x < 496; x += 1.67 + random() * 3.45) {
          const m = tiberAxis(x) + side * (49 + 13 * random());
          if (abs(m - center) >= span / 2 || abs(x + 78) < 9 || abs(x - 325) < 11) continue;
          plant(x, m, random() < .48 ? 1.4 + 2 * random() : 4.6 + 8.3 * random());
        }
      }
      for (const stream of streams) {
        if (abs(center - stream.at) > 176) continue;
        for (const side of sides) for (let x = -195; x < 315; x += 2.1 + 3.4 * random()) {
          const m = streamAxis(x, stream) + side * (stream.radius + 2 + 7 * random());
          if (abs(m - center) < span / 2) plant(x, m, .94 + 7.3 * random() ** 2);
        }
      }

      // Dense shrubs on the cut face below the Portuense neighbourhoods.
      if (center > 12200 && center < 22100) {
        for (let i = 0; i < 85; i++) {
          const m = center + span * (random() - .5), x = 26 + 75 * random();
          const rise = plan.ground(x + 6, m) - plan.ground(x - 6, m);
          if (rise < 2.4) continue;
          for (let j = 0; j < 3; j++) plant(x + 2.6 * random(), m + 2 * j, 1.6 + 6 * random() ** 2);
        }
      }
      // Windbreaks follow the field margins and the farm courts, not the
      // rail sleeper grid. Leave long, open views across the reclaimed land.
      for (const side of sides) {
        for (let i = 0; i < (high ? 117 : 96); i++) {
          const m = center + span * (random() - .5), r = 15 + random() ** 1.52 * 500;
          const x = side * r;
          const amount = density(x, m);
          if (random() > amount / 216 + .026 || amount < 8 || m > 30500 && r < 235) continue;
          const count = 1 + Math.floor(random() * (amount > 110 ? 7 : 4));
          const h = 5.8 + 10.3 * random();
          for (let j = 0; j < count; j++)
            plant(x + 7 * (random() - .5), m + 4.7 * (j - count / 2), h * (.71 + .53 * random()));
        }
        for (let i = 0; i < 42; i++) {
          const m = center + span * (random() - .5), x = side * (508 + 142 * random());
          plant(x, m, 7 + 14 * random(), i % 11 === 0);
        }
        // The near verge is broken by the footings, platforms and bridges.
        const steps = high ? 1580 : 769;
        for (let i = 0; i < steps; i++) {
          const m = center + span * (random() - .5);
          if (m < 1540 || m > 30330 || station && abs(stationZ(m) - station.z) < 64) continue;
          const z = center - m;
          const x = side * (7.18 + 22 * random() ** 1.86) - 2.3;
          const bank = shore(x, m);
          if (bank < .31 || abs(x - motorway(m)) < 12.3 || abs(x - localRoad(m)) < 6.3) continue;
          const wet = bank < 4.5;
          if (plan.paved(x, m, 1.6) || !wet && density(x, m, 0) > (abs(x + 2.3) > 9 ? 111 : 184)) continue;
          const mass = sin(.17 * m + .29 * x) + cos(.089 * m - .21 * x);
          const h = (wet ? 3.8 : 1.15 + .38 * mass) * (.41 + random());
          const w = .85 + random() * .92, y = surface(x, m);
          const slope = surface(x + .5, m) - surface(x - .5, m);
          const width = w / (1 + .94 * abs(slope));
          blades.add(grasses[i % grasses.length], x, y, z, width, h, width, random() * PI, .86 + random());
          if (i % 18 === 0 && (wet || mass > .38)) plant(x, m, .73 + random() * 2.49);
        }
        if (center > 12400 && center < 30300) for (let i = 0; i < (high ? 480 : 240); i++) {
          const m = center + span * (random() - .5), x = side * (13 + 28 * random());
          const bank = shore(x, m), crop = density(x, m, 1);
          if (bank < .56 || bank > 5 && (crop < 140 || crop > 211) || density(x, m, 0) > 72 ||
              abs(x - motorway(m)) < 12 || abs(x - localRoad(m)) < 6 || plan.paved(x, m, 1.6) ||
              station && abs(stationZ(m) - station.z) < 75) continue;
          const height = (bank < 5 ? 1.64 : .68) * (.61 + .47 * random());
          reeds.add(bank < 5 ? 0xaec568 : 0xf8eac2, x, surface(x, m), center - m,
            1.06, height, 1.19, PI * random());
        }
        // Short hedges between furrows, and rough scrub along the cutting.
        for (let i = 0; i < 12; i++) {
          const m = center + span * (random() - .5), x = side * (16 + 82 * random());
          if (density(x, m, 0) > 172 || shore(x, m) < 1.8) continue;
          for (let j = 0; j < 8; j++)
            plant(x + 2.07 * j, m + random() * 2 - j * .45, .68 + random() * 2.12);
        }
      }
      for (const { m, x, w, d, kind } of plan.plots.get(key) ?? []) {
        if (kind !== 'casale') continue;
        const edge = x - Math.sign(x) * (d / 2 + 5);
        for (let i = 0; i < 5; i++) plant(edge, m + .5 * w + i * 4.3, 9.3 + 4.4 * random(), true);
      }
      for (const mesh of parts) refill(mesh);
      for (const b of [trunks, sprays, blades, reeds]) b.finish();
    };
  };
}
