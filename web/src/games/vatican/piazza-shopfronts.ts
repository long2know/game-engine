import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { inset, sheet } from './basilica-masonry';
import type { Rect } from './museums-paint';
import { canvas, civic, fascia, leaf, room, shopPaint, tricolore } from './piazza-shop-paint';
import { point, sides, stem, type Yard } from './piazza-stone';

// In local wall order, including the returns at Piazza Pio XII. Break up
// retail runs with the portone, closed shutter and barred office window.
const portone = -1, closed = -2, office = -3;
const tenants = [
  [3, 7, office, portone, 5, closed, portone, 0],
  [4, office, closed, portone, 8, 1],
  [0, 9, 2, office, 4, 5],
  [1, 10, 11, 7, 3, office, 6, portone],
];

export function* shopRows(side: number) {
  let near = 294.22;
  for (let i = 0; i < 2; i++) {
    const style = (i + (side < 0 ? 0 : 1)) % 3, index = side < 0 ? i : 2 + i;
    const span = [15.71, 10.03, 20.11][style], height = [20.3, 22.1, 17.75][style];
    const n = style === 1 ? 3 : 2, width = n * span;
    const yaw = -side * Math.PI / 2;
    const p = point([side * 21.27, 0, near + width / 2], yaw);
    yield { row: i, index, style, span, height, n, width, yaw, p, units: tenants[index].length };
    near += width;
  }
}

export function* shopLights() {
  for (const side of sides) for (const { index, p, width, units } of shopRows(side)) {
    for (const [i, business] of tenants[index].entries()) {
      if (business < 0) continue;
      const [x, y, z] = p(width * ((i + .5) / units - .5), 2.27, .34);
      yield { x, y, z, power: 5.4 + business % 4 };
    }
  }
}

// Bottom casements in the three photographic panels of borgo.webp.
const openings = [
  { x: [71, 199, 326, 446], w: 40, head: 404, sill: 506, end: 526, course: 188 },
  { x: [121, 337], w: 73, head: 443, sill: 504, end: 526, course: 421 },
  { x: [74, 162, 261, 334, 404, 479], w: 30, head: 314, sill: 405, end: 445, course: 155 },
];

export function shopfronts({ s, b, m }: Yard, street: THREE.Texture) {
  const fronts = new THREE.MeshStandardMaterial({ name: 'Borgo / Via della Conciliazione', map: street, roughness: .77 });
  fronts.userData.exposedWall = true;
  const ink = shopPaint(s.high, street.image as CanvasImageSource);
  const sills: { at: Vec3; yaw: number; width: number }[] = [];
  // The room, glazing and rails are at different depths. Use a very faint
  // second image of the street, not another camera or a new reflection pass.
  const glass = new THREE.MeshStandardMaterial({ name: 'Conciliazione / cristallo', map: street,
    color: '#b4ccdc', roughness: .19, transparent: true, opacity: .235, depthWrite: false });

  function building(p: ReturnType<typeof point>, yaw: number, index: number, style: number,
    n: number, span: number, height: number) {
    const course = style === 0 ? m.limestone : style === 1 ? m.pale : m.sand;
    const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
      b.box(mat, p(x, y, z), [w, h, d], 0, yaw);
    const card = (tile: Rect, x: number, y: number, z: number, w: number, h: number) =>
      b.add(ink, inset(new THREE.PlaneGeometry(w, h), ...tile, [2048, 2048]).rotateY(yaw), p(x, y, z));
    const reflection = (x: number, y: number, z: number, w: number, h: number, id: number) => {
      const pane = inset(new THREE.PlaneGeometry(w, h), (id % 3) * 512 + 21 + (id % 4) * 63,
        148, 202, 352, [1536, 960]);
      b.add(glass, pane.rotateY(yaw), p(x, y, z));
    };

    function upper(u: number, j: number) {
      const row = openings[style], scale = span / 496;
      const across = (x: number) => u + (x - 256) * scale;
      const level = (y: number) => height - (y - 8) * (height - 4.24) / (row.end - 8);
      const patch = (l: number, t: number, r: number, d: number) => {
        const pane = new THREE.PlaneGeometry((r - l) * scale, level(t) - level(d));
        inset(pane, style * 512 + l - 2, t - 2, r - l + 4, d - t + 4, [1536, 960]);
        b.add(fronts, pane.rotateY(yaw), p(across((l + r) / 2), (level(t) + level(d)) / 2, .014));
      };
      patch(8, 8, 504, row.head);
      patch(8, row.sill, 504, row.end);
      box(course, u, level(row.course), .084, span, .127, .29);
      const y = level(row.sill), h = level(row.head) - y, w = row.w * scale;
      let left = 8;
      for (const [k, cx] of row.x.entries()) {
        patch(left, row.head, cx - row.w / 2, row.sill);
        left = cx + row.w / 2;
        const x = across(cx), id = k + j * row.x.length + index * 9;
        card(leaf(3 + id % 4), x, y + h / 2, -.185, w + .025, h + .025);
        reflection(x, y + h / 2, -.111, w, h, id);
        for (const side of sides) box(course, x + side * (w / 2 + .046), y + h / 2, -.065, .103, h, .346);
        box(m.pale, x, y - .056, .04, w + .452, .117, .53);
        box(course, x, y + h + .055, -.021, w + .277, .123, .413);
        if ((id * 7 + style) % 11 < 4) sills.push({ at: p(x, y + .004, .069), yaw, width: w });
        if (id % 4 === 1 || id % 7 === 2) {
          const drop = h * (.23 + .148 * (id % 5));
          card(leaf(style === 2 ? 1 : 2), x, y + h - drop / 2, -.023, w, drop);
          box(m.iron, x, y + h - drop, -.02, w, .036, .049);
        }
        if ((id + style) % 3 !== 0) continue;
        box(m.iron, x, y + .891, .267, w + .23, .049, .051);
        for (const side of sides) box(m.iron, x + side * (w / 2 + .092), y + .891, .157, .039, .049, .245);
        const posts = s.high ? 8 : 5;
        for (let k = 0; k <= posts; k++)
          box(m.iron, x + (w + .18) * (k / posts - .5), y + .435, .249, .024, .879, .023);
      }
      patch(left, row.head, 504, row.sill);
    }

    function canopy(x: number, width: number, id: number) {
      const reach = .943 + .19 * (id % 5), hem = 2.883 + .048 * (id % 3);
      const cloth = (part: THREE.BufferGeometry) =>
        b.add(ink, inset(part, ...canvas(id % 4), [2048, 2048]).rotateY(yaw), p(x, hem));
      cloth(sheet(4, s.high ? 3 : 1, (u, v) => [
        (u - .5) * width, (3.394 - hem) * v - .056 * Math.sin(v * Math.PI), reach * (1 - v),
      ]));
      cloth(sheet(s.high ? 16 : 8, 1, (u, v) => [
        (u - .5) * width, (v - 1) * (.151 + .042 * Math.abs(Math.sin(4 * Math.PI * u))), reach,
      ]));
      for (const side of sides) {
        const a = x + side * (width / 2 - .078);
        stem(b, m.iron, p(a, 2.709, .032), p(a, hem, reach), .018, .018, 4);
      }
    }

    function entrance(x: number, w: number, top: number, lip: number) {
      const rise = .825, steps = s.high ? 16 : 10;
      const arch = (u: number) => top + rise * Math.sin(Math.PI * u);
      b.add(course, sheet(steps, 1, (u, v) => [
        -w * .5 * Math.cos(u * Math.PI), arch(u) * (1 - v) + 4.24 * v, .025,
      ]).rotateY(yaw), p(x, 0));
      b.add(m.recess, sheet(steps, 1, (u, v) => [
        -w * .5 * Math.cos(u * Math.PI), arch(u), -.343 + v * .368,
      ]).rotateY(yaw), p(x, 0));
      b.add(m.shade, new THREE.CircleGeometry(1, steps, 0, Math.PI).scale(w / 2, rise, 1)
        .rotateY(yaw), p(x, top, -.34));
      for (let i = 1; i < 8; i++) stem(b, m.iron, p(x, top, -.292),
        p(x - w * .5 * Math.cos(i * Math.PI / 8), arch(i / 8), -.292), .018, .018, 4);
      for (const hand of sides) {
        card(leaf(0), x + hand * w / 4, (top + lip) / 2, -.335, w / 2, top - lip);
        b.cylinder(m.bronze, p(x + hand * .167, 1.29, -.293), .069, .092, [Math.sin(yaw), 0, Math.cos(yaw)], 8);
      }
      box(m.recess, x, top, -.26, w, .096, .178);
    }

    function bay(x: number, unit: number, k: number) {
      const business = tenants[index][k], id = [0, 8, 14, 20][index] + k;
      const w = business === portone ? 2.213 : business === office ? 1.44 : unit - .913 - .153 * (id % 4);
      const top = business === portone ? 2.773 : business === office ? 3.14 : 3.211 + .098 * (id % 3);
      const lip = business === office ? .86 : .074 + .018 * Math.sin(x * 10.31 + index);
      const jamb = (unit - w) / 2, mid = (lip + top) / 2, h = top - lip;
      for (const side of sides) box(course, x + side * (w + jamb) / 2, 2.12, -.323, jamb, 4.24, .696);
      box(m.grey, x, lip / 2 - .025, -.314, w, lip + .05, .774);
      card(civic(id), x + w / 2 + .195, 2.023, .033, .26, .173);
      if (business === portone) return entrance(x, w, top, lip);
      box(course, x, (top + 4.24) / 2, -.323, w, 4.24 - top, .696);
      if (business < 0) {
        card(leaf(business === closed ? 2 : 4), x, mid, -.247, w, h);
        box(m.recess, x, top + .058, .075, w + .415, .134, .24);
        if (business === office) for (let i = -4; i <= 4; i++)
          box(m.iron, x + w * i / 9, mid, -.045, .031, h, .039);
        return;
      }
      card(room(business % 8), x, mid, -.61, w, h);
      const hand = id % 2 ? -1 : 1, door = x + hand * (w / 2 - .552), divider = x + hand * (w / 2 - 1.09);
      const frame = id % 3 ? m.iron : m.recess;
      reflection(x - hand * .544, mid, -.103, w - 1.089, h, id);
      reflection(door, mid, -.287, 1.073, h, id + 1);
      box(frame, divider, mid, -.182, .092, h, .376);
      box(frame, x, top - .47, -.068, w, .078, .135);
      box(frame, x - hand * .545, lip + .181, -.063, w - 1.09, .36, .16);
      box(frame, door, lip + .074, -.248, 1.079, .151, .126);
      box(m.bronze, door - hand * .356, 1.245, -.238, .04, .448, .108);
      if (business === 4 || business === 7 || business === 9) {
        card(leaf(7), x - hand * .647, 1.23, -.214, .767, 1.546);
        box(frame, x - hand * .647, .47, -.212, .845, .067, .188);
      }
      const sign = business % 3 === 0 ? w * .83 : w + .166;
      box(frame, x, 3.753, .036, sign + .082, .516, .061);
      card(fascia(business), x, 3.753, .071, sign, .458);
      if (id % 3 === 1 || business === 0 || business === 3 || business === 8) canopy(x, w + .451, id);
      if (id % 3 === 0 || business === 8) {
        const post = x - w / 2 - .271;
        box(m.iron, post, 3.981, .893, .064, .083, 1.778);
        box(frame, post, 3.653, 1.019, .083, .427, 1.549);
        for (const side of sides) {
          const tile = inset(new THREE.PlaneGeometry(1.479, .343), ...fascia(business), [2048, 2048]);
          b.add(ink, tile.rotateY(yaw + side * Math.PI / 2), p(post + side * .044, 3.653, 1.019));
          box(m.bronze, post, 3.921, 1.019 + side * .538, .041, .149, .041);
        }
      }
    }

    const bays = style === 1 ? 2 : 4;
    for (let j = 0; j < n; j++) {
      const u = span * (j - (n - 1) / 2);
      upper(u, j);
      box(course, u - span / 2, height / 2 + 2.12, -.218, .35, height - 4.24, .887);
      const pipe = u - span / 2 + .046;
      stem(b, m.iron, p(pipe, 4.4, .306), p(pipe, height, .306), .063);
      if (s.high) for (let h = 4.91; h < height; h += 2.45) {
        box(m.bronze, pipe, h, .261, .053, .056, .162);
        stem(b, m.iron, p(pipe, h, .306), p(pipe, h + .082, .306), .08);
      }
      for (let k = 0; k < bays; k++) bay(u + (k - (bays - 1) / 2) * span / bays, span / bays, j * bays + k);
    }
    box(course, span * n / 2 - .125, height / 2 + 2.12, -.288, .25, height - 4.24, .813);
    box(m.dusk, 0, height - .392, .124, n * span, .197, .497);
    if (index === 0 || index === 3) {
      const x = index === 0 ? 0 : span * .5;
      stem(b, m.iron, p(x, 6.211, .036), p(x, 7.876, 1.605), .044, .025);
      const flag = sheet(s.high ? 9 : 5, 3, (u, v) => [
        1.621 * u, 1.64 - .857 * (1 - v) - .42 * u - .083 * Math.sin(u * Math.PI),
        1.58 - .806 * (1 - v) + .116 * Math.sin(11 * u + v) * u,
      ]);
      b.add(ink, inset(flag, ...tricolore, [2048, 2048]).rotateY(yaw), p(x, 6.211));
    }
  }
  return { fronts, building, sills };
}
