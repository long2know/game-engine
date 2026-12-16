import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { point, sides, stem, up, workshop, type Yard } from '../piazza-stone';
import { castel, offset } from './sites';
import { grade, type Town } from './terrain';
import { flowingWater } from './water';

function crossing(name: string, west: Vec2, east: Vec2) {
  const bearing = Math.atan2(east[0] - west[0], east[1] - west[1]);
  const length = Math.hypot(east[0] - west[0], east[1] - west[1]);
  return { name, west, east, bearing, length, bridge: point([west[0], 0, west[1]], bearing) };
}
const bridges = [
  crossing('Vittorio Emanuele II', [-82, 726], [-160, 805]),
  crossing('Principe Amedeo', [-279, 637], [-274, 749]),
];

function roadBridge({ b, m, s }: Yard, spanPlan: ReturnType<typeof crossing>) {
  const { name, bridge, bearing, length } = spanPlan;
  const ornate = spanPlan === bridges[0];
  const asphalt = s.finish('stone', '#575452');
  b.box(asphalt, bridge(0, -.404, length / 2), [20.87, .824, length + 1.1], 0, bearing);
  s.solid(`${name} / deck`, bridge(0, -.4, length / 2), [21, .8, length + 2], bearing);
  const span = length / 3;
  for (const side of sides) {
    b.box(m.pale, bridge(side * 8.688, -.031, length / 2), [3.58, .235, length], 0, bearing);
    s.solid(`${name} / pavement ${side}`, bridge(side * 8.688, -.06, length / 2), [3.58, .28, length], bearing, 'curb');
    b.box(m.limestone, bridge(side * 10.04, .46, length / 2), [.631, .92, length + 1.4], 0, bearing);
    b.box(m.white, bridge(side * 10.04, 1.12, length / 2), [.732, .24, length + 1.4], 0, bearing);
    s.solid(`${name} / parapet ${side}`, bridge(side * 10.04, .61, length / 2), [.7, 1.28, length + 1.4], bearing);
    if (ornate) for (let i = 0; i < 127; i++)
      b.box(m.pale, bridge(side * 10.04, .914, length * i / 126), [.65, .316, .32], 0, bearing);
  }
  for (let i = 0; i <= 3; i++) {
    const z = span * i, end = i === 0 || i === 3;
    b.box(m.sand, bridge(0, -6.1, z), [20.8, 11, 3.62], 0, bearing);
    for (const side of sides) {
      const foot = bridge(side * 10.04, 0, z);
      const h = end ? 7.412 : 2.042, x = side * 10.04;
      b.cylinder(m.limestone, bridge(x, -5, z), 1.902, 9, up, 12, 2.126);
      if (!ornate) {
        b.box(m.limestone, bridge(x, .46, z), [1.05, 1.72, 1.43], 0, bearing);
        b.cylinder(m.iron, bridge(x, 3.36, z), .074, 4.12, up, 10, .115);
        b.cylinder(m.pale, bridge(x, 5.58, z), .29, .53, up, 8, .16);
        b.cylinder(m.iron, bridge(x, 5.89, z), .05, .16, up, 8, .32);
        continue;
      }
      for (const [y, dy, w] of [[-.61, 1.22, 4.15], [.77, 1.62, 3.94],
        [h / 2, h, 3.194], [h, .46, 3.682]]) b.box(m.pale, bridge(x, y, z), [w, dy, w], 0, bearing);
      s.solid(`${name} / post ${i}/${side}`, bridge(x, h / 2, z), [3.94, h, 4], bearing);
      const p = point(foot, bearing + side * Math.PI / 2);
      for (const sign of sides) {
        const mat = end ? m.iron : m.white;
        stem(b, mat, p(.25 * sign, h, 0), p(.44 * sign, h + 2.318, .24), .657, .427, 9);
        b.add(mat, new THREE.IcosahedronGeometry(.292, 1), p(.374 * sign, h + 2.537, .306));
        b.add(mat, new THREE.IcosahedronGeometry(1, 1).scale(.15, 1.728, .532)
          .rotateZ(-sign * .652).rotateY(bearing), p(sign * 1.1, h + 2.5, -.38));
      }
    }
    if (i === 3) break;
    const cut = new THREE.Shape();
    cut.moveTo(0, 0).lineTo(span, 0);
    for (let j = 0; j <= 36; j++) {
      const a = Math.PI * j / 36;
      cut.lineTo(span / 2 + (span / 2 - 1.67) * Math.cos(a), -8.16 + 6.49 * Math.sin(a));
    }
    cut.closePath();
    b.add(m.limestone, new THREE.ExtrudeGeometry(cut, { depth: 20.72, bevelEnabled: false })
      .rotateY(bearing - Math.PI / 2), bridge(10.36, -.17, z));
  }
  b.finish(s.root, `Roma / Ponte ${name}`);
}

async function boundary(w: Yard, town: Town, pause?: () => Promise<void>) {
  const { b, m, s } = w;
  let serial = 0;
  // Break railings along the slope. Only the masonry continues under a
  // bridge abutment; its opening meets the deck's own parapets on both sides.
  function wall([x, z]: Vec2, [u, v]: Vec2, quay: boolean, opening = false) {
    const dx = u - x, dz = v - z;
    const yaw = Math.atan2(-dz, dx), length = Math.hypot(dx, dz);
    const n = Math.ceil(length / 5.25);
    const foot = (t: number): Vec3 => {
      const a = x + dx * t, c = z + dz * t;
      return [a, grade(town.terrain, a, c), c];
    };
    for (let i = 0; i < n; i++) {
      const a = foot(i / n), c = foot((i + 1) / n);
      const h = (a[1] + c[1]) * .5, rise = c[1] - a[1], run = length / n;
      const p = point([(a[0] + c[0]) / 2, h, (a[2] + c[2]) / 2], yaw);
      if (quay) {
        const base = Math.max(a[1], c[1]) - .12;
        b.box(m.dusk, p(0, (base - 11) / 2 - h), [run + .22, base + 11, .63], 0, yaw);
        b.box(m.sand, p(0, -7.88 - h), [run + .26, .39, .871], 0, yaw);
      }
      if (opening) continue;
      const length3 = Math.hypot(run, rise), pitch = Math.atan2(rise, run);
      const slab = (mat: THREE.Material, y: number, height: number, depth: number) => {
        const panel = new THREE.BoxGeometry(length3 + .125, height, depth).rotateZ(pitch).rotateY(yaw);
        b.add(mat, panel, p(0, y, 0));
      };
      if (quay) {
        slab(m.limestone, .412, 1.31, .559);
        slab(m.pale, 1.116, .176, .672);
      } else {
        b.box(m.iron, a, [.129, 2.47, .129], 0, yaw);
        slab(m.iron, 1.091, .13, .117);
        slab(m.iron, .48, .083, .108);
      }
      s.solid(`Roma / ${quay ? 'Lungotevere' : 'Recinzione'} ${++serial}`, p(0, .492, 0),
        [run + .159, 1.448 + Math.abs(rise), quay ? .61 : .143], yaw);
    }
  }
  for (const [i, bank] of town.banks.entries()) {
    const q = i ? -226 : -91;
    const end = offset(castel, q, 5.183), start = offset(castel, q, -5.183);
    const approach = offset(castel, q, 16);
    for (let j = 1; j < bank.length; j++) {
      if (pause && j % 28 === 0) await pause();
      const from = bank[j - 1], to = bank[j];
      const road = bridges.find(({ east, west }) => {
        const pier = i ? east : west;
        return to[0] === pier[0] && to[1] === pier[1];
      });
      if (Math.hypot(from[0] - approach[0], from[1] - approach[1]) < .1) {
        wall(from, end, true);
        wall(end, start, true, true);
        wall(start, to, true);
      } else if (road) {
        const across = (x: number): Vec2 => {
          const [a, , b] = road.bridge(x, 0, i ? road.length : 0);
          return [a, b];
        };
        const a = across(10), c = across(-10);
        wall(from, a, true);
        wall(a, c, true, true);
        wall(c, bank[++j], true);
      } else wall(from, to, true);
    }
  }
  b.finish(s.root, 'Tevere / muraglioni');
  await pause?.();
  for (const line of town.border) for (let i = 1; i < line.length; i++) {
    if (line[i][1] <= 300 && line[i - 1][1] <= 300) continue; // Shared with the avenue.
    if (pause && i % 28 === 0) await pause();
    wall(line[i - 1], line[i], false);
  }
  b.finish(s.root, 'Roma / limite della passeggiata');
}

export async function buildTiber(s: Studio, town: Town, hdr: boolean, pause?: () => Promise<void>) {
  const w = workshop(s);
  for (const road of bridges) roadBridge(w, road);
  await pause?.();
  await boundary(w, town, pause);
  await pause?.();
  const points = town.banks[0].concat(town.banks[1].slice().reverse());
  const outline = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const river = new THREE.Group();
  s.root.add(river);
  const water = flowingWater({ ...s, root: river }, new THREE.ShapeGeometry(outline), -9, 'river', hdr);
  return (x: number, z: number, time: number) => {
    river.visible = z > 490 && town.banks.some(bank => bank.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 360 ** 2));
    water(time);
  };
}
