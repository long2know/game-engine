import * as THREE from 'three';
import type { Studio } from '../art';
import { inset, sheet } from '../basilica-masonry';
import { reproduction, type Rect } from '../museums-paint';
import { point, sides, up, workshop } from '../piazza-stone';
import stonework from './constantine.webp';

export async function buildArch(s: Studio) {
  const { b, m } = workshop(s);
  const art = await reproduction(stonework, 'Costantino / inscription and spoils', s.high);
  art.material.emissive.setRGB(.084, .073, .061);
  art.material.map!.userData.caption = 'Arch of Constantine / dedicated AD 315';
  const arch = new THREE.Shape();
  arch.moveTo(-12.95, 0);
  const openings = [[-8.1, 1.7, 5.7], [0, 3.25, 8.2], [8.1, 1.7, 5.7]];
  let edge = -12.95;
  function pier(end: number) {
    s.solid(`Costantino pier ${end}`, [(edge + end) / 2, 8, 0], [end - edge, 16, 7.4]);
  }
  for (const [x, r, y] of openings) {
    pier(x - r);
    arch.lineTo(x - r, 0).lineTo(x - r, y).absarc(x, y, r, Math.PI, 0, true).lineTo(x + r, 0);
    edge = x + r;
    for (const side of sides) {
      b.box(m.pale, [x + side * (r + .17), y, 0], [.51, .33, 7.65]);
      for (const z of [-2.94, -.96, 1.1, 2.94]) {
        const panel = new THREE.PlaneGeometry(1.74, 3.66).rotateY(-side * Math.PI / 2);
        b.add(art.material, art.cut(panel, [1556, 16, 470, 524]), [x + side * (r - .015), 2.93, z]);
      }
      for (let i = 0; i < 27; i++) {
        const a = i * Math.PI / 27 + .002, inner = r + (i === 13 ? -.097 : .003);
        const band = new THREE.RingGeometry(inner, r + (i === 13 ? .715 : .452), 3, 1, a, Math.PI / 27 - .004);
        b.add(i % 5 ? m.pale : m.sand, band.rotateY(side < 0 ? Math.PI : 0), [x, y, side * (i === 13 ? 3.94 : 3.796)]);
      }
      b.add(m.white, new THREE.TorusGeometry(r + .117, .076, 6, 42, Math.PI), [x, y, side * 3.79]);
    }
  }
  pier(12.95);
  arch.lineTo(12.95, 0).lineTo(12.95, 21).lineTo(-12.95, 21).closePath();
  b.add(m.limestone, new THREE.ExtrudeGeometry(arch, { bevelEnabled: false, depth: 7.4, curveSegments: 20 }), [0, 0, -3.7]);
  for (const [y, h, d] of [[12.65, .2, .18], [13.74, .33, .36], [14.55, .26, .64],
    [15.12, .21, .77], [16.07, .21, .39], [20.69, .32, .46], [20.966, .126, .6]])
    b.box(m.pale, [0, y, 0], [25.9 + d, h, 7.4 + d]);

  for (const side of sides) {
    const turn = side === 1 ? 0 : Math.PI, p = point([0, 0, side * 3.7], turn);
    function panel(crop: Rect, x: number, y: number, w: number, h: number, depth: number, bulge = .06) {
      const g = sheet(16, 12, (u, v) => [(u - .5) * w, (v - .5) * h,
        bulge * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)]);
      b.add(art.material, art.cut(g.rotateY(turn), crop), p(x, y, depth));
    }
    panel([2, 1025, 1211, 491], 0, 18.35, 8.7, 3.74, .032);
    panel([506, 423, 501, 79], 0, 13.19, 8.5, .947, .032);
    for (let i = -28; i <= 28; i++) b.box(m.white, p(i * .45, 14.844, .2), [.217, .297, .259]);
    for (const sign of sides) {
      const x = 8.1 * sign;
      panel([1558, 17, 466, 522], x - 1.1, 18.322, 2.1, 3.725, .031);
      panel([sign < 0 ? 209 : 1152, 63, 134, 209], x + 1.056, 18.322, 1.918, 3.725, .04);
      panel([sign < 0 ? 109 : 1080, sign < 0 ? 714 : 727, 286, 48], x, 8.26, 5.272, 1.038, .036);
      for (const d of sides) {
        const plate = new THREE.CircleGeometry(1.131, 40).rotateY(turn);
        const crop: Rect = sign === d ? [1582, 556, 436, 435] : [sign < 0 ? 268 : 1073, 546, 157, 166];
        b.add(art.material, art.cut(plate, crop), p(x + d * 1.315, 10.285, .101));
        b.add(m.pale, new THREE.TorusGeometry(1.158, .097, 6, 32), p(x + d * 1.315, 10.285, .084));
      }
      for (const u of [5.08 * sign, 11.645 * sign]) {
        const at = p(u, 1.737, .69);
        s.solid(`Costantino column ${side}/${u}`, at, [1.585, 3.474, 1.6]);
        b.box(m.sand, at, [1.585, 3.474, 1.6]);
        for (const [y, w, h] of [[.243, 1.79, .47], [3.38, 1.78, .187], [3.635, 1.625, .342],
          [13.07, 1.7, .341], [13.61, 1.629, .816], [14.337, 1.921, .64], [15.013, 1.893, .573], [16.051, 1.606, .212]])
          b.box(m.pale, p(u, y, .687), [w, h, w]);
        b.turned(m.white, p(u, 3.806, .777), up, [[.76, 0], [.755, .144], [.635, .227],
          [.65, .347], [.577, .38], [.506, 8.06], [.62, 8.12], [.588, 8.29], [.765, 9.161]], 24);
        for (let i = 0; i < 16; i++) {
          const a = Math.PI / 8 * i;
          b.add(m.white, new THREE.IcosahedronGeometry(.15, 1).scale(1, 2.6, 1),
            p(u + .617 * Math.cos(a), 12.501, .777 + .617 * Math.sin(a)));
        }
        b.box(m.limestone, p(u, 15.625, .659), [1.31, .983, 1.339]);
        panel([1559, 17, 464, 521], u, 1.739, 1.402, 2.358, 1.5);
        panel([1232, 1024, 192, 496], u, 17.723, 1.198, 3.145, 1.118, .415);
        b.cylinder(m.sand, p(u, 17.57, .62), .44, 2.78, up, 12, .538);
      }
    }
    const end = side * Math.PI / 2;
    b.add(art.material, inset(new THREE.CircleGeometry(1.51, 36).rotateY(end), 1580, 555, 440, 440, [2048, 1536]),
      [side * 12.982, 10.03, 0]);
  }
  b.finish(s.root, 'Roma / Arco di Costantino');
}
