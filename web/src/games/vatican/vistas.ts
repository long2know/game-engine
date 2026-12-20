import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import { position, type Studio } from './art';
import { seed } from './museums-paint';
import { pineSprays } from './piazza-rome';
import { point, sides, stem, up } from './piazza-stone';
import { parkedVista } from './rome/automobiles';
import { installSetts, roadMarkings } from './rome/pavement-setts';
import { cityEdge } from './rome/sites';
import { churchScale, level, squareScale } from './route';
import type { CommonSurfaces } from './surfaces';

// Use the same crossing, rise and 16 bays as the full church. Maderno and
// the steps are shared; only the dark of the atrium shows through the gates.
export function vaticanSkyline(s: Studio) {
  const { root } = position(s, [0, 0, 0], churchScale, 133.3 / 78);
  const b = new DressingBatch(), centre: Vec3 = [0, 0, -60];
  const stone = s.finish('stone', '#c5beb2'), cream = s.finish('plaster', '#e9e3d6');
  const lead = s.finish('roof', '#647778'), seam = s.finish('roof', '#a9afa1');
  const dark = s.finish('bronze', '#44372d'), gold = s.finish('gold', '#d8ac57');
  const glass = s.finish('glass', '#dce1e4');
  b.box(stone, [0, 7.125, -46.2], [44, 14.25, 91.6]);
  b.box(stone, [0, 19.075, -46.2], [20.4, 9.65, 91.6]);
  for (const side of sides) b.box(stone, [16.1 * side, 19.075, -60], [11.8, 9.65, 22]);
  b.plane(dark, [0, 3.4, -.1], [35.8, 6.8]);
  b.turned(stone, centre, up, [[13.1, 23.5], [13.5, 24.25], [13.5, 30], [11.75, 30], [11.75, 41]], 48);
  b.turned(cream, centre, up, [[13.5, 30], [14.2, 30.2], [14.2, 30.5], [13.5, 30.6],
    [13.5, 31.7], [14.2, 31.8], [14.2, 32], [11.75, 32.1]], 48);
  b.turned(cream, centre, up, [[11.75, 40.8], [14.26, 41.04], [14.26, 41.55], [13.77, 41.55]], 48);
  b.turned(gold, centre, up, [[13.77, 41.55], [13.77, 42.42]], 48);
  b.turned(cream, centre, up, [[13.77, 42.42], [14.1, 42.42], [14.1, 42.94], [13.6, 42.94]], 48);

  const stop = Math.acos(2.78 / 13.71);
  const shell = (t: number): Vec2 => [13.71 * Math.cos(t * stop), 42.87 + 23.46 * Math.sin(t * stop)];
  const profile = Array.from({ length: 13 }, (_, i) => shell(i / 12));
  b.turned(lead, centre, up, profile, 48);
  const rib = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(0, y, r)));
  for (let i = 0; i < 16; i++) {
    const a = (i + .5) * Math.PI / 8, at = point(centre, a);
    b.plane(glass, at(0, 35.55, 12.08), [2.25, 6.87], a);
    for (const side of sides) {
      b.turned(stone, at(side * 1.81, 0, 12.69), up, [[.43, 32], [.37, 39.6], [.54, 40.3]], 6);
      b.box(cream, at(side * 1.81, 40.6, 12.66), [1.26, .81, 1.61], 0, a);
      b.add(cream, new THREE.BoxGeometry(1.73, .32, .47).rotateZ(-side * .38).rotateY(a),
        at(side * .75, 39.64, 12.34));
    }
    b.add(seam, new THREE.TubeGeometry(rib, 12, .28, 4).rotateY(i * Math.PI / 8), centre);
    for (const [t, radius] of [[.135, .65], [.425, .46]]) {
      const [r, y] = shell(t), p = at(0, y, r + .2);
      const oval = (g: THREE.BufferGeometry) => g.scale(1, 1.46, 1).rotateX(-t).rotateY(a);
      b.add(dark, oval(new THREE.CircleGeometry(radius, 8)), p);
      b.add(seam, oval(new THREE.RingGeometry(radius, radius + .15, 8)), p);
    }
  }
  for (const t of [.033, .69, .89]) {
    const [r, y] = shell(t);
    b.add(seam, new THREE.TorusGeometry(r, .145, 3, 48).rotateX(Math.PI / 2), [0, y, -60]);
  }
  b.cylinder(cream, [0, 66.5, -60], 3.09, 1.76, up, 24, 3.46);
  b.cylinder(glass, [0, 69.5, -60], 2.06, 4.4, up, 12);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    b.box(stone, point(centre, a)(0, 69.57, 2.51), [.53, 4.62, 1.08], 0, a);
  }
  b.cylinder(cream, [0, 71.56, -60], 3.09, .51, up, 24);
  b.turned(lead, centre, up, [[2.76, 71.81], [2.61, 72.36], [1.33, 73.06], [.7, 74.31]], 20);
  b.add(gold, new THREE.SphereGeometry(.79, 10, 6), [0, 74.66, -60]);
  b.box(gold, [0, 76.46, -60], [.24, 3.08, .27]);
  b.box(gold, [0, 77.09, -60], [1.98, .23, .25]);
  b.finish(root, 'Vista / San Pietro');
  return root;
}

// Only the street-facing edges and their returns are visible from the square.
// Keep the actual setbacks in the plan without loading the Rome street mesh.
function blocks(s: Studio, b: DressingBatch, street: THREE.Texture) {
  const walls = new THREE.MeshStandardMaterial({ name: 'Borgo / intonaco', map: street, vertexColors: true, roughness: .84 });
  walls.userData.finish = 'plaster';
  const trim = s.finish('plaster', '#ddc5a1'), tones = [0xe4a885, 0xffedce, 0xfce6da, 0xd4bbb0];
  function panel(w: number, h: number, x: number, y: number, width: number, height: number, tint: number) {
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute('uv');
    const rgb = new THREE.Color(tint).toArray();
    g.setAttribute('color', new THREE.Float32BufferAttribute([...rgb, ...rgb, ...rgb, ...rgb], 3));
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (x + uv.getX(i) * width) / 1536, 1 - (y + (1 - uv.getY(i)) * height) / 960);
    return g;
  }
  function front(h: number, style: number, ...corners: Vec2[]) {
    for (let i = 1; i < corners.length; i++) {
      const [x, z] = corners[i - 1], [u, v] = corners[i];
      const yaw = Math.atan2(z - v, u - x), length = Math.hypot(u - x, v - z);
      const at = point([x, 0, z], yaw), bays = Math.max(1, Math.round(length / 15.82));
      const width = length / bays, doors = Math.max(1, Math.round(width / 4.32)), sill = 4.13;
      b.box(trim, at(length / 2, h - .12, .11), [length, .38, .68], 0, yaw);
      b.box(trim, at(length / 2, sill, .08), [length, .2, .35], 0, yaw);
      for (let j = 0; j < bays; j++) {
        const slot = (style + j + i - 1) % 3;
        const face = panel(width, h - sill, 8 + 512 * slot, 8, 496, 514, tones[(style + j) % tones.length]);
        b.add(walls, face.rotateY(yaw), at((j + .5) * width, (h + sill) / 2));
        for (let k = 0; k < doors; k++) {
          const w = width / doors;
          const door = (k + j) % 3 ? panel(w, sill, 46, 665, 148, 192, 0xbdada1)
            : panel(w, sill, 225, 662, 123, 280, 0xb99d84);
          b.add(walls, door.rotateY(yaw), at(j * width + (k + .5) * w, sill / 2));
        }
      }
    }
  }
  front(7.4, 0, [-8.1, 370.5], [-8.1, 367], [-69.9, 367]);
  front(17.2, 1, [83.5, 367], [21.7, 367], [22.9, 369.5]);
  front(18.8, 0, [-14, 451.4], [-14.1, 413.1], [-16, 377.7], [-62.4, 379.4]);
  front(20, 2, [81.1, 375.3], [29.4, 377.3], [31.7, 475]);
  front(19.7, 2, [-10.9, 522.9], [-12.3, 463.5], [-42.5, 465]);
  front(16, 1, [94.5, 488.8], [38.2, 486.1], [36.3, 526.6]);
  front(15.8, 1, [-9.8, 560.9], [-11.4, 530.8], [-68.1, 534.1]);
  front(17.7, 0, [56.2, 533.3], [35.1, 531.1], [33.9, 565.7]);
  front(18.6, 0, [-7.4, 639.3], [-10.2, 569.5], [-61.4, 572.1]);
  front(17.6, 1, [103.6, 574], [38.6, 569.9], [36.2, 605.9], [33.1, 605.9], [34.6, 642.4]);
  front(18.6, 0, [.6, 754.8], [-3.9, 668.4], [-7.8, 666.5], [-37.5, 697.3]);
  front(18.6, 2, [55.7, 665], [34.4, 663.2], [34.5, 754.4]);
}

function trees(s: Studio, b: DressingBatch) {
  const wood = s.finish('wood', '#655347'), leaves = s.finish('paint', '#425333');
  const rand = seed(9731), tips = pineSprays(rand);
  for (const [x, z, h] of [
    [-5.1, 394, 13], [20.4, 396, 15], [-4, 422, 13], [21.5, 423, 12], [21.9, 450, 13], [-.9, 476, 10],
    [-.5, 502, 11], [23.1, 506, 14], [23.8, 534, 14], [1.2, 541, 12], [24.2, 559, 12], [1.9, 562, 15],
    [-7.9, 788, 14], [-2.6, 797, 16], [2.9, 805, 14], [8.4, 814, 11], [13.2, 822, 10], [30.5, 809, 11], [35.3, 802, 12],
  ]) {
    const fork: Vec3 = [x + .74 * (rand() - .5), h * (.37 + .22 * rand()), z];
    stem(b, wood, [x, 0, z], fork, .28, .19, 6);
    const spread = .12 + .131 * rand();
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + x + .53 * rand();
      const tip = point(fork, a)(0, h * (i ? .236 + .13 * rand() : .41), i ? h * spread : 0);
      stem(b, wood, fork, tip, .13, .06, 4);
      const w = h * (.143 + .081 * rand());
      b.add(leaves, new THREE.IcosahedronGeometry(w, 1).scale(.79, .52, .73).rotateY(a), tip);
      for (let j = 0; j < 7; j++) {
        const yaw = a + j * 2.4;
        const spray = new THREE.PlaneGeometry(1.86 * w, 1.43 * w)
          .rotateZ(.47 * Math.sin(yaw)).rotateX(.98 * rand()).rotateY(yaw);
        b.add(tips, spray, point(tip, yaw)(0, w * (.32 * rand() - .11), .58 * w));
      }
    }
  }
}

export function avenueVista(s: Studio, art: CommonSurfaces, paved = false) {
  const { root } = position(s, [0, level.street, 0]);
  const b = new DressingBatch();
  if (!paved) {
    paving(b, art);
    parkedVista(b);
  }
  blocks(s, b, art.street);
  trees(s, b);
  b.finish(root, 'Vista / Via della Conciliazione');
  return root;
}

function paving(b: DressingBatch, art: CommonSurfaces) {
  const end = 840;
  const map = art.paving.clone(), bumpMap = art.depth.clone();
  map.repeat.setScalar(1 / 2.44);
  bumpMap.repeat.copy(map.repeat);
  const road = new THREE.MeshStandardMaterial({ name: 'Via / sampietrini', map, bumpMap, bumpScale: .021,
    color: new THREE.Color(1.25, 1.15, 1.07), roughness: .817 });
  road.userData.noShadow = true;
  installSetts(road, 2.44, /* glsl */`
    float axisX = via.x - .042 * max(.0, via.y - 324.);
    float lateral = abs(axisX);
    if (lateral < 10.78) {
      vec3 worn = sett.color;
      float chip = grit.a - .5, repair = .0, asphalt = .0, fissure = .0;
      ${roadMarkings}
      sett.color = worn;
    }
  `);
  const ground = new THREE.PlaneGeometry(180 * squareScale, end - cityEdge)
    .rotateX(-Math.PI / 2).translate(0, 0, (cityEdge + end) / 2);
  const { position: p, uv } = ground.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  b.add(road, ground);
}
