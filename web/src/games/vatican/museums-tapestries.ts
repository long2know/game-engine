import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import { sheet } from './basilica-masonry';
import source from './gallery/arazzi.webp';
import { reproduction, type Rect } from './museums-paint';
import { wing } from './route';

const length = wing.tapestries - wing.maps;
const half = 3.2, spring = 5.4;
const titles = [
  'Ascension', 'Adoration of the Shepherds', 'Adoration of the Magi', 'Resurrection', 'Supper at Emmaus',
  'Doctorate at Pisa', 'Lake Trasimeno', 'Creation as cardinal', 'Election of Urban VIII',
  'Peace in the Papal States', 'Walls of Rome', 'Consecration of St. Peter’s',
];
const rect = (i: number): Rect => [i % 4 * 768 + 4, Math.floor(i / 4) * 512 + 4, 760, 504];

export async function buildTapestries(s: Studio) {
  const art = await reproduction(source, 'Arazzi · wool, silk and grisaille', s.high);
  const ceiling = art.material.clone();
  ceiling.emissive.setRGB(.62, .55, .45);
  art.material.map!.userData.caption = (uv: THREE.Vector2) => {
    const i = Math.floor(uv.x * 4) + 4 * Math.floor((1 - uv.y) * 5);
    if (i >= titles.length) return 'Painted vault / Nocchi, Del Frate and Marini, 1788–89';
    return `${titles[i]} / ${i < 5 ? 'New School · Brussels, 1524–31' : 'Life of Urban VIII · Barberini workshop'}`;
  };
  const b = new DressingBatch();
  const marble = s.finish('marble', '#504b48'), ivory = s.finish('marble', '#e4d9c2');
  const plaster = s.finish('plaster', '#c8b9a6'), velvet = s.finish('cloth', '#fff1db');
  const cord = s.finish('cloth', '#d4b576'), brass = s.finish('bronze'), gilt = s.finish('gold');
  const glass = s.finish('glass', '#f4f2ed'), wood = s.finish('wood', '#372620');
  const up: Vec3 = [0, 1, 0];
  const tile = length / 15;
  b.box(marble, [0, -.1, length / 2], [6.5, .2, length]);
  s.solid('Arazzi floor', [0, -.16, length / 2], [6.4, .32, length + .025]);
  b.box(plaster, [0, 8.37, length / 2], [7.3, .28, length]);
  for (let i = 0; i < 15; i++) {
    const z = (i + .5) * tile;
    for (const sign of [-1, 1]) {
      b.box(ivory, [2.035 * sign, .001, z], [.174, .008, tile]);
      b.box(ivory, [2.916 * sign, .001, z], [.059, .008, tile]);
      if (i % 2) for (const side of [-1, 1])
        b.box(ivory, [sign * .968, .002, z + side * 1.185], [.188, .009, 3.14], 0, -sign * side * .684);
    }
    b.box(ivory, [0, .001, z - tile / 2], [4.23, .008, .185]);
  }

  // The pale "reliefs" are painted. Bend the photographed fields around a
  // single barrel and keep the actual stone mouldings at its springing.
  const barrel = (u: number, v: number, a: number, d: number): Vec3 =>
    [-half * Math.cos(u * Math.PI), spring + 2.48 * Math.sin(u * Math.PI), a + v * d];
  for (let i = 0; i < 9; i++) {
    const d = length / 9, z = i * d;
    const shell = sheet(36, 1, (u, v) => barrel(u, v, z, d));
    b.add(ceiling, art.cut(shell, rect([12, 13, 12, 14, 16, 15, 12, 13, 14][i])));
    if (!i) continue;
    b.add(ivory, sheet(36, 2, (u, v) => {
      const [x, y, along] = barrel(u, v, z - .088, .176);
      return [x * (v === .5 ? .979 : .997), y - (v === .5 ? .096 : .014), along];
    }));
  }
  const panels = [[0, 6.12, 5.68], [1, 6.19, 5.15], [2, 8.34, 5.06], [3, 8.41, 5.15], [4, 3.83, 5.21]];
  for (const side of [-1, 1]) {
    const yaw = -side * Math.PI / 2;
    const pos = (y: number, z: number, inset = 0): Vec3 => [side * (half - inset), y, z];
    const band = (mat: THREE.Material, y: number, h: number, d: number) =>
      b.box(mat, pos(y, length / 2), [d, h, length]);
    s.solid(`Arazzi wall ${side}`, pos(3.92, length / 2, -.2), [.4, 7.84, length]);
    s.solid(`Arazzi stanchions ${side}`, pos(.43, length / 2, .91), [.09, .86, length - .46]);
    b.box(plaster, pos(4.1, length / 2, -.23), [.46, 8.2, length]);
    band(marble, .126, .252, .22);
    band(ivory, .263, .043, .29);
    band(ivory, spring - .096, .225, .384);
    band(gilt, spring - .217, .025, .203);
    const count = side > 0 ? 5 : 7;
    for (let i = 0; i < count; i++) {
      const [index, width, h] = side > 0 ? panels[i] : [i + 5, 5.1, 4.12];
      const z = side > 0 ? [7, 22, 39, 61, 77][i] : (i + .5) * length / count;
      b.cylinder(wood, pos(h + .286, z, .247), .051, width + .193, [0, 0, 1], 8);
      const cloth = sheet(s.high ? 76 : 34, 10, (u, v) => {
        const offset = (u - .5) * width;
        const ripple = (.019 * Math.cos(offset * 13) + .042 * Math.sin(offset * 3.19)) * (1 - .72 * v);
        return pos(.267 + h * v - .035 * Math.sin(u * Math.PI), z + side * offset, .25 + ripple);
      });
      b.add(art.material, art.cut(cloth, rect(index)));
      for (const k of [-1, 1]) {
        b.cylinder(gilt, pos(h + .285, z + k * (width / 2 + .137), .247), .079, .103, [0, 0, 1], 9);
        b.cylinder(brass, pos(.525, z + k * width / 2, .785), .023, 1.05, up, 6);
      }
      b.add(ivory, new THREE.BoxGeometry(.325, .023, .193).rotateX(-.37).rotateY(yaw), pos(1.06, z + width / 2, .775));
    }
    for (let i = 1; i < count; i++) {
      const z = side > 0 ? [0, 14.5, 30.5, 50, 69][i] : i * length / count;
      b.box(wood, pos(2.99, z, .042), [.12, 4.08, 2.44]);
      b.plane(glass, pos(3, z, .114), [2.25, 3.87], yaw);
      for (const y of [1.08, 2.82, 4.95]) b.box(ivory, pos(y, z, .156), [.15, .086, 2.34]);
      b.box(ivory, pos(3, z, .153), [.146, 3.98, .08]);
      for (const dir of [-1, 1]) {
        if (side > 0 && i < 4) {
          const panel = new THREE.PlaneGeometry(1.91, 1.32).rotateZ(-Math.PI / 2).rotateY(yaw);
          b.add(ceiling, art.cut(panel, rect(16 + i)), pos(2.96, z + dir * 2.85, .03));
        }
        const drape = sheet(30, 18, (u, t) => {
          const fold = Math.sin(u * 30 + t * .6);
          const gather = Math.abs(t - .214);
          const w = .21 + .92 * Math.min(.91, 1.27 * gather);
          return pos(.04 + t * 5.145 + .011 * fold, z + dir * (1.14 - w * .45) + side * (u - .5) * w,
            .322 + (.062 + .03 * gather) * fold + .085 * Math.sin(t * Math.PI));
        });
        b.add(velvet, drape);
        b.box(cord, pos(1.14, z + dir * 1.03, .402), [.083, .09, .283]);
      }
    }
    const step = (length - 1) / 18;
    for (let j = 0; j <= 18; j++) {
      const z = .5 + j * step;
      b.turned(brass, pos(0, z, .91), up, [[.103, 0], [.103, .042], [.045, .117],
        [.024, .829], [.068, .866], [.049, .916], [0, .941]], 8);
      if (j === 18) break;
      const rope = (t: number, h: number) => new THREE.Vector3(...pos(h, z + step * t, .91));
      const curve = new THREE.QuadraticBezierCurve3(rope(0, .876), rope(.5, .456), rope(1, .876));
      b.add(cord, new THREE.TubeGeometry(curve, 9, .014, 4));
      if (j % 2 === 0) {
        b.box(brass, pos(4.94, z + 1.16, .28), [.43, .058, .41]);
        b.box(glass, pos(4.98, z + 1.16, .36), [.23, .055, .407]);
      }
    }
  }
  b.finish(s.root, 'Musei / Galleria degli Arazzi');
}
