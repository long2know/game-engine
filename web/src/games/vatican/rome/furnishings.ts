import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { half, sheet, strand } from '../basilica-masonry';
import { point, sides } from '../piazza-stone';
import { contactShade, instances, Pattern, strut, type Placement } from './furnishings-mesh';
import { badge, brass, iron, leaf, plank, ribs, stone, streetPaint } from './furnishings-paint';
import { avenueAxis, navona, offset, pantheon } from './sites';
import { grade, type Town } from './terrain';

function bench(high: boolean) {
  const b = new Pattern([512, 512]);
  for (let i = 0; i < 4; i++) {
    const tilt = .081 * (i - 1.5);
    b.add(plank(i), new THREE.BoxGeometry(1.88, .04, .105).rotateX(tilt),
      [0, .428 + .009 * (i - 1.5) ** 2, .116 * (i - 1.5)]);
  }
  for (let i = 0; i < 3; i++)
    b.add(plank(3 - i), new THREE.BoxGeometry(1.88, .109, .038).rotateX(-.237), [0, .578 + .128 * i, -.204 - .031 * i]);
  b.add(iron, new THREE.BoxGeometry(1.38, .051, .054), [0, .326, -.107]);
  for (const side of sides) {
    const x = side * .68;
    b.add(stone, new THREE.BoxGeometry(.124, .051, .512), [x, .02, 0]);
    b.add(iron, new THREE.BoxGeometry(.061, .061, .452), [x, .387, 0]);
    b.add(iron, strut([x, .356, -.186], [x, .887, -.311], .04, .027, 6));
    for (const end of sides) {
      b.add(iron, strut([x, .037, end * .194], [x, .387, end * .109], .048, .035, 6));
      b.add(iron, new THREE.BoxGeometry(.094, .037, .111), [x, .058, end * .189]);
    }
    b.add(iron, strand([[x, .385, .145], [x, .602, .178], [x, .667, .109],
      [x, .674, -.157], [x, .643, -.246]], .025, high ? 10 : 6, high ? 6 : 4));
    if (high) {
      b.add(iron, strand([[x, .39, -.121], [x, .246, .102], [x, .126, .055],
        [x, .139, -.048], [x, .2, -.025]], .018, 10, 4));
      b.add(brass, new THREE.CylinderGeometry(.026, .026, .077, 8).rotateZ(half), [x, .602, .178]);
    }
  }
  return b.geometry();
}

function turned(n: number, profile: Vec2[]) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);
}

function basket(high: boolean) {
  const b = new Pattern([512, 512]), n = high ? 20 : 12;
  b.add(iron, turned(n, [[.201, -.01], [.214, .044], [.199, .111], [.181, .122]]));
  b.add(ribs, turned(n, [[.191, .105], [.24, .713]]));
  b.add(iron, turned(n, [[.233, .692], [.257, .716], [.26, .764], [.238, .787],
    [.208, .787], [.198, .734], [.185, .512]]));
  b.add(iron, new THREE.CircleGeometry(.19, n).rotateX(-half), [0, .516, 0], 0x494049);
  b.add(brass, turned(n, [[.26, .721], [.262, .737]]));
  b.add(badge, sheet(6, 1, (u, v) => {
    const a = .92 * (u - .5), r = .224 + .014 * v;
    return [r * Math.sin(a), .422 + .163 * v, r * Math.cos(a)];
  }));
  for (const side of sides) {
    b.add(iron, new THREE.BoxGeometry(.037, .108, .083), [.235 * side, .663, 0]);
    b.add(brass, new THREE.CylinderGeometry(.023, .023, .017, 6).rotateZ(half), [.253 * side, .65, 0]);
  }
  return b.geometry();
}

function bollard(high: boolean) {
  const b = new Pattern([512, 512]), n = high ? 12 : 8;
  b.add(iron, turned(n, [[.126, -.009], [.126, .07], [.098, .093], [.09, .202], [.074, .22]]));
  b.add(ribs, turned(n, [[.081, .194], [.06, .602]]));
  b.add(iron, turned(n, [[.058, .586], [.082, .606], [.08, .677], [.048, .696],
    [.082, .742], [.073, .797], [.049, .82], [0, .831]]));
  b.add(brass, turned(n, [[.083, .614], [.083, .656]]));
  return b.geometry();
}

function planter(high: boolean, olive = false) {
  const b = new Pattern([512, 512]), n = high ? 24 : 14;
  b.add(stone, turned(n, [[.433, -.007], [.433, .061], [.352, .097], [.346, .154], [.457, .445],
    [.463, .488], [.509, .501], [.517, .587], [.495, .613], [.433, .611], [.423, .523]]),
    [0, 0, 0], olive ? 0xc78665 : 0xffffff);
  b.add(iron, new THREE.CircleGeometry(.429, n).rotateX(-half), [0, .53, 0], 0x9b654f);
  if (olive) {
    const fork: Vec3 = [.091, 1.64, -.048];
    b.add(plank(2), strut([0, .518, 0], fork, .089, .057, 9));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = .716 - .063 * i;
      const tip: Vec3 = [r * Math.sin(a), 2.05 + .151 * i, r * Math.cos(a)];
      b.add(plank(2), strut(fork, tip, .029, .013));
      for (let k = 0; k < 5; k++) {
        const angle = k * 2.4 + a;
        const twig: Vec3 = [tip[0] + .361 * Math.sin(angle), tip[1] + .179 + .31 * Math.sin(angle * 2),
          tip[2] + .362 * Math.cos(angle)];
        b.add(plank(2), strut(tip, twig, .012, .003));
        for (let j = 0; j < n; j++) {
          const slope = (j / n - .5) * 2.51;
          b.add(leaf, sheet(1, 2, (u, v) => [
            (u - .5) * .112 * (1 - .89 * v ** 3), .033 * Math.sin(v * Math.PI), v * .312,
          ]).rotateX(slope).rotateY(j * 2.4 + angle), twig, j % 3 ? 0x6c895a : 0xb6be89);
        }
      }
    }
    return b.geometry();
  }
  for (let i = 0; i < n; i++) {
    const t = i / n, h = .383 + .448 * t + .114 * Math.sin(4.7 * i), r = .528 - .419 * t;
    b.add(leaf, sheet(2, high ? 4 : 3, (u, v) => [
      (u - .5) * .171 * (1 - v ** 2), .517 + h * v + .189 * Math.sin(v * Math.PI),
      r * (.27 + .73 * v ** 2) + .023 * Math.sin(u * Math.PI) * (1 - v),
    ]).rotateY(i * 2.4));
  }
  return b.geometry();
}

export function buildFurnishings(s: Studio, town: Town) {
  const paint = streetPaint(s.high), shade = contactShade();
  const slats = bench(s.high), bin = basket(s.high), post = bollard(s.high);
  let serial = 0;
  function anchor([x, z]: Vec2, yaw = 0): Placement {
    return { at: [x, grade(town.terrain, x, z), z], yaw };
  }
  function cluster(name: string, benches: Placement[], bins: Placement[], posts: Placement[]) {
    const shadows = new DressingBatch();
    function solid(type: string, p: Placement, at: Vec3, size: Vec3) {
      s.solid(`${name} / ${type} ${++serial}`, point(p.at, p.yaw)(...at), size, p.yaw);
    }
    function contact(p: Placement, w: number, d: number, x = 0) {
      shadows.add(shade, new THREE.PlaneGeometry(w, d).rotateX(-half).rotateY(p.yaw), point(p.at, p.yaw)(x, .016));
    }
    instances(s.root, `${name} / panchine`, slats, paint, benches);
    for (const p of benches) {
      solid('panca', p, [0, .229, 0], [1.88, .458, .465]);
      solid('schienale', p, [0, .685, -.242], [1.88, .42, .127]);
      contact(p, 2.64, 1.18);
      for (const side of sides) {
        solid('bracciolo', p, [side * .68, .569, -.025], [.065, .257, .45]);
        contact(p, .463, .939, side * .68);
      }
    }
    instances(s.root, `${name} / cestini`, bin, paint, bins);
    for (const p of bins) {
      solid('cestino', p, [0, .393, 0], [.482, .786, .482]);
      contact(p, 1.11, 1.11);
    }
    instances(s.root, `${name} / dissuasori`, post, paint, posts);
    for (const p of posts) {
      solid('dissuasore', p, [0, .415, 0], [.186, .83, .186]);
      contact(p, .626, .626);
    }
    shadows.finish(s.root, `${name} / ombre`);
  }

  // The benches face out from the shopfronts. Posts mark the margins,
  // with no rail or collider spanning the gaps.
  const east = (x: number, z: number) => anchor(offset(navona, x, z), navona.turn + 3.1325);
  cluster('Navona', [east(61.46, 23.27)], [east(59.62, 23.25), east(37.81, 23.75)],
    [east(58.51, 22.53), east(64.34, 22.59)]);
  const west = (x: number, z: number) => anchor(offset(pantheon, x, z), pantheon.turn - .0444);
  cluster('Rotonda', [west(57.62, -20.48), west(74.6, -20.64)], [west(59.49, -20.88), west(72.73, -20.63)],
    [west(56.11, -20.09), west(72.01, -16.48)]);
  // Between existing trees and twin lanterns, clear of both bridge landings.
  cluster('Lungotevere', [anchor([20.6, 909.96], 1.73), anchor([26.01, 965.87], 1.695),
    anchor([27.56, 978.2], 1.695)], [anchor([20.28, 908.02], 1.73), anchor([26.25, 967.78], 1.695)],
    [anchor([22.62, 923.78]), anchor([25.11, 953.81])]);

  // On the wide outer pavement, not the parking strip or lamp islands.
  const pots = sides.flatMap(side => [313.6, 328.4, 343.3].map((station, i) => {
    const z = station + 1.53 * side;
    return anchor([avenueAxis(z) + 18.1 * side, z], side * .73 * (i + 1));
  }));
  const agave = paint.clone(), feet = new DressingBatch();
  agave.side = THREE.DoubleSide;
  instances(s.root, 'Via / fioriere', planter(s.high), agave, [pots[1], pots[2], pots[3]]);
  instances(s.root, 'Via / olivi', planter(s.high, true), agave, [pots[0], pots[4], pots[5]]);
  for (const [i, { at, yaw }] of pots.entries()) {
    const p = point(at, yaw);
    s.solid(`Via / fioriera ${i}`, p(0, .306), [.911, .612, .911], yaw);
    feet.add(shade, new THREE.PlaneGeometry(1.82, 1.82).rotateX(-half), p(0, .013));
  }
  feet.finish(s.root, 'Via / ombre delle fioriere');
}
