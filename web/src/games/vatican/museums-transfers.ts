import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import type { Studio } from './art';
import { sheet } from './basilica-masonry';
import vaultImage from './gallery/grottesche.webp';
import { reception } from './museums-arrival';
import { line, reproduction, sheet as lettering, type Sheet } from './museums-paint';
import { point, sides, stem, workshop, type Yard } from './piazza-stone';
import { chapel, level, spiral, wing } from './route';
import type { Surfaces } from './surfaces';

const names = ['INGRESSO • MUSEI VATICANI', 'MVSEI VATICANI', 'CORTILE DELLE CORAZZE',
  'MUSEO PIO CLEMENTINO', 'GALLERIA DEI CANDELABRI', 'GALLERIA DEGLI ARAZZI',
  'CAPPELLA SISTINA', 'BIBLIOTECA • USCITA', 'PERCORSO BREVE', 'USCITA • VIALE VATICANO',
  'GALLERIA DELLE CARTE GEOGRAFICHE', 'SCALA DI GIUSEPPE MOMO',
  'CAPPELLA SISTINA', 'MUSEO PIO CLEMENTINO'] as const;
const normalX = Math.PI / 2;

function rooms(w: Yard, vault: Sheet) {
  const { b, s, m } = w;
  const slate = s.finish('marble', '#69605c'), floorStone = s.finish('marble', '#c0ad98');
  const light = s.finish('glass', '#fff4c5');
  const cards = lettering('Musei / directions', 1536, 96 * names.length / 2, s.high, g => {
    names.forEach((name, i) => {
      const x = (i % 2) * 768, y = Math.floor(i / 2) * 96;
      g.fillStyle = i === 1 ? '#e4ddcc' : i === 6 || i === 8 || i === 12 ? '#843428' : '#193b39';
      g.fillRect(x, y, 768, 96);
      g.strokeStyle = '#ddc097';
      g.lineWidth = 2;
      g.strokeRect(x + 6, y + 6, 756, 84);
      g.fillStyle = i === 1 ? '#423936' : '#fff1d6';
      g.font = 'bold 51px Georgia, serif';
      if (i < 12) g.fillText(name, x + 384, y + 51, 714);
      else {
        g.fillText(name, x + 340, y + 51, 615);
        line(g, [[x + 663, y + 48], [x + 725, y + 48]], '#fff1d6', 8);
        line(g, [[x + 704, y + 27], [x + 725, y + 48], [x + 704, y + 69]], '#fff1d6', 8);
      }
    });
  });
  let serial = 0;
  function sign(id: number, at: Vec3, yaw: number, width = 3.35, height = .48) {
    const plate = new THREE.PlaneGeometry(width, height).rotateY(yaw);
    b.add(cards.material, cards.cut(plate, [id % 2 * 768, Math.floor(id / 2) * 96, 768, 96]), at);
  }
  function barrier(at: Vec3, size: Vec3, yaw: number) {
    s.solid(`Itinerary ${++serial}`, at, size, yaw);
  }
  function block(mat: THREE.Material, at: Vec3, size: Vec3, yaw: number) {
    b.box(mat, at, size, 0, yaw);
    barrier(at, size, yaw);
  }
  function floor(x0: number, x1: number, z0: number, z1: number, y: number, h = 0) {
    const dx = x1 - x0, dz = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    b.box(floorStone, [x, y - .152, z], [dx, .304, dz]);
    s.solid(`Landing ${++serial}`, [x, y - .15, z], [dx + .016, .3, dz + .016]);
    for (const side of sides) {
      for (const [inset, w, mat] of [[.42, .24, slate], [.62, .068, m.white]] as const) {
        b.box(mat, [x + side * (dx / 2 - inset), y, z], [w, .009, dz - 2 * inset]);
        b.box(mat, [x, y, z + side * (dz / 2 - inset)], [dx - 2 * inset + w, .009, w]);
      }
    }
    if (!h) return;
    b.box(m.plaster, [x, y + h + .095, z], [dx + .07, .19, dz + .07]);
    const nx = Math.ceil(dx / 4.8), nz = Math.ceil(dz / 4.8);
    for (let j = 0; j < nx; j++) for (let k = 0; k < nz; k++) {
      const cx = x0 + dx * (j + .5) / nx, cz = z0 + dz * (k + .5) / nz;
      b.box(m.gold, [cx, y + h - .04, cz], [dx / nx - .18, .112, dz / nz - .18]);
      const coffer = new THREE.PlaneGeometry(dx / nx - .33, dz / nz - .33).rotateX(Math.PI / 2);
      b.add(vault.material, vault.cut(coffer, [0, 306, 1152, 716]), [cx, y + h - .105, cz]);
    }
  }
  function wall(x: number, z: number, y: number, dx: number, dz: number, h: number) {
    const along = dx > dz, span = Math.max(dx, dz), yaw = along ? 0 : normalX;
    block(m.plaster, [x, y + h / 2, z], [span + .21, h, .29], yaw);
    for (const [dy, height, depth, mat] of [[.21, .42, .38, slate], [.49, .125, .412, m.pale],
      [h - .49, .132, .39, m.limestone], [h - .33, .05, .42, m.gold], [h - .15, .24, .55, m.white]] as const)
      b.box(mat, [x, y + dy, z], [span + .12, height, depth], 0, yaw);
    if (span < 3) return;
    const p = point([x, y, z], yaw), bays = Math.ceil(span / 5);
    for (let i = 0; i < bays; i++) {
      const u = span * ((i + .5) / bays - .5);
      b.box(m.white, p(u, h * .5, 0), [.42, h, .42], 0, yaw);
      b.box(m.pale, p(u, h * .5, 0), [.225, h - 1.38, .474], 0, yaw);
      b.box(m.bronze, p(u, 2.57, 0), [.122, .21, .65], 0, yaw);
      b.box(light, p(u, 2.811, 0), [.14, .31, .604], 0, yaw);
    }
  }
  function threshold(x: number, z: number, y: number, yaw: number, span: number, width: number, height: number,
    front: number, back: number, top = 8.65) {
    const p = point([x, y, z], yaw), w = (span - width) / 2;
    for (const side of sides) {
      block(m.limestone, p(side * (width + w) / 2, height / 2, 0), [w, height, .48], yaw);
      const u = side * (width / 2 + .21);
      b.box(m.white, p(u, height / 2, 0), [.42, height, .667], 0, yaw);
      b.box(m.rose, p(u, height / 2, 0), [.224, height - .35, .701], 0, yaw);
      for (const v of [.17, height - .12])
        b.box(m.white, p(u, v, 0), [.52, .244, .838], 0, yaw);
    }
    block(m.limestone, p(0, (top + height) / 2, 0), [span, top - height, .48], yaw);
    b.box(m.white, p(0, height + .13, 0), [width + 1.34, .262, .897], 0, yaw);
    b.box(m.gold, p(0, height + .302, 0), [width + 1.37, .048, .94], 0, yaw);
    sign(front, p(0, height + .667, .25), yaw);
    sign(back, p(0, height + .667, -.25), yaw + Math.PI);
  }

  // Each flight starts at its lower landing. Shallow slabs leave clearance
  // below the upper run where the library return turns under it.
  function stair(at: Vec3, yaw: number, modern = false) {
    const p = point(at, yaw), step = .37, landing = 2.24, rise = .15;
    const run = (i: number) => step * i + (i >= 24 ? landing : 0);
    for (let i = 0; i < 48; i++) {
      const z = run(i), length = run(i + 1) - z, h = (i + 1) * rise;
      const center = p(0, h - .17, z + length / 2);
      const size: Vec3 = [6.4, .34, length + .009];
      s.solid(`Museum step ${++serial}`, center, size, yaw, true);
      b.box(modern ? slate : floorStone, center, size, 0, yaw);
      b.box(m.white, p(0, h - .015, z + .025), [6.34, .041, .051], 0, yaw);
      for (const side of sides) {
        const x = 3.2 * side;
        b.box(m.limestone, p(x, h + .047, z + length / 2), [.37, .537, length + .011], 0, yaw);
        if (!modern) b.box(m.plaster, p(x, h + 2.97, z + length / 2), [.261, 6.55, length + .012], 0, yaw);
        if (!(i % 4) || i === 47)
          stem(b, m.bronze, p(side * 2.904, h, z), p(side * 2.904, h + .949, z), .041, .041);
      }
    }
    const h = 24 * rise, r = 24 * step;
    for (const side of sides) {
      const x = 3.2 * side;
      for (const [start, low, end, high] of [[0, .07, r, h], [r, h, r + landing, h], [r + landing, h, 20, h * 2]]) {
        s.solid(`Museum stair wall ${++serial}`, p(x, (low + high) / 2 + 1.32, (start + end) / 2),
          [.28, 3.02 + high - low, end - start + .074], yaw);
        stem(b, m.bronze, p(side * 2.904, low + .95, start), p(side * 2.904, high + .95, end), .052, .052, 8);
        if (modern) {
          const glass = s.finish('glass', '#9bbaa9');
          stem(b, m.iron, p(x, low + 1.2, start), p(x, high + 1.2, end), .081, .081, 8);
          for (const dir of sides) b.add(glass, sheet(1, 1, (t, v) => {
            const f = dir > 0 ? t : 1 - t;
            return p(x, low + f * (high - low) + 1.07 * v, start + f * (end - start));
          }));
        } else {
          for (const dy of [3.46, 3.69])
            stem(b, m.pale, p(x, low + dy, start), p(x, high + dy, end), .189, .189, 8);
        }
      }
    }
    if (modern) return;
    for (let i = 0; i < 5; i++) {
      const barrel = sheet(32, 10, (u, v) => {
        const d = (i + v) * 4, angle = u * Math.PI;
        const climb = d < r ? d : d < r + landing ? r : d - landing;
        return p(-3.16 * Math.cos(angle), 3.59 + h * climb / r + 1.58 * Math.sin(angle), d);
      });
      b.add(vault.material, vault.cut(barrel, [0, 0, 1152, 1024]));
    }
  }
  return { floor, wall, sign, barrier, stair, threshold };
}
export type Rooms = ReturnType<typeof rooms>;

function palace({ b, m }: Yard, { floor, wall, sign, stair, threshold }: Rooms) {
  const a = level.first, h = 6.08;
  floor(116, wing.south, -49.2, -42.8, level.second, 7.72);
  for (const z of [-49.2, -42.8]) wall(118.5, z, level.second, 5, 0, 7.72);
  threshold(116, -46, level.second, normalX, 6.6, 4.4, 3.225, 8, 10, 7.72);
  stair([96, a, -46], normalX);
  floor(88.8, 96, -49.2, -2.8, a, h);
  wall(92.4, -49.2, a, 7.2, 0, h);
  wall(88.8, -29.8, a, 0, 38.8, h);
  wall(96, -41, a, 0, 3.6, h);
  wall(96, -17.8, a, 0, 30, h);
  wall(82.9, -2.8, a, 26.2, 0, h);
  floor(69.8, 88.8, -10.4, -2.8, a, h);
  floor(69.8, 76.2, chapel.door, -10.4, a);
  wall(69.8, -6.9, a, 0, 8.2, h);
  wall(82.5, -10.4, a, 12.6, 0, h);
  threshold(92.4, -31.8, a, 0, 7.2, 3.4, 3.38, 7, 6, h);
  threshold(85.5, -6.6, a, normalX, 7.6, 2.9, 3.67, 6, 7, h);
  threshold(73, -10.55, a, 0, 6.41, 3.72, 4.36, 6, 7, h);
  threshold(96, -46, a, normalX, 6.4, 4.23, 3.14, 6, 10, h);
  for (const [x, z, yaw] of [[89, -46, normalX], [73, -3.02, Math.PI], [92, -3.02, Math.PI]]) {
    const p = point([x, a, z], yaw);
    b.box(m.limestone, p(0, 2.518, .06), [2.72, 4.24, .173], 0, yaw);
    b.box(m.shade, p(0, 2.506, .177), [2.49, 4, .195], 0, yaw);
    b.box(m.white, p(0, .44, .175), [2.99, .188, .49], 0, yaw);
    for (const u of [-1, 0, 1]) b.box(m.iron, p(u * .81, 2.506, .295), [.064, 4, .046], 0, yaw);
    for (const y of [1.5, 2.5, 3.5]) b.box(m.iron, p(0, y, .295), [2.49, .06, .046], 0, yaw);
  }
  b.box(m.bronze, [92.35, a + 3.37, -3.353], [3.45, .578, .125]);
  sign(12, [92.35, a + 3.37, -3.423], Math.PI);
  // The lower corridor passes under the head of the stair, not through it.
  const low = 4.25;
  floor(96, 113, -39.2, -32.8, a, low);
  floor(113, wing.south, -49.2, -32.8, a, low);
  wall(108.5, -32.8, a, 25, 0, low);
  wall(104.5, -39.2, a, 17, 0, low);
  wall(113, -44.2, a, 0, 10, low);
  wall(117, -49.2, a, 8, 0, low);
  wall(wing.south, -37.8, a, 0, 10, low);
  threshold(96, -36, a, -normalX, 6.4, 3.25, 3.04, 7, 6, h);
  threshold(wing.south, wing.axis, a, -normalX, 6.55, 3.27, 3.06, 7, 6, 6.74);
}

function departure({ b, s, m }: Yard, { floor, wall, threshold, sign }: Rooms) {
  const y = level.first, end = wing.libraryEnd, h = 5.14;
  floor(end, 409, -59.2, -42.8, y, h);
  wall(405, -42.8, y, 8, 0, h);
  wall(end, -54.2, y, 0, 10, h);
  wall(409, -47.8, y, 0, 10, h);
  wall(405, -59.2, y, 8, 0, h);
  threshold(end, wing.axis, y, -normalX, 6.43, 3.36, 3.04, 9, 7, 6.88);
  floor(409, 426, -59.2, -52.8, y, h);
  for (const z of [-52.8, -59.2]) wall(417.5, z, y, 17, 0, h);
  threshold(426, wing.exit, y, -normalX, 6.6, 3.8, 3.27, 11, 7, h);
  floor(426, spiral.x, -58, -54, y);
  floor(spiral.x, 456, -58, -54, level.street);
  for (const side of sides) for (const k of sides) {
    const z = wing.exit + side * 2, ground = k < 0 ? y : level.street, x = spiral.x + 7.5 * k;
    s.solid(`Spiral bridge ${side}/${k}`, [x, ground + .54, z], [15.19, 1.28, .2]);
    b.box(m.pale, [x, ground + .203, z], [15, .651, .235]);
    b.box(m.bronze, [x, ground + 1.054, z], [15, .128, .22]);
    for (let j = 0; j < 38; j++) b.box(m.iron, [x - 7.4 + j * .4, ground + .734, z], [.053, .65, .046]);
  }
  for (const x of [426, 456]) {
    const base = x === 426 ? y : level.street;
    b.box(m.sand, [x, (base - 3.6) / 2, wing.exit], [.35, base + 3.6, 6.7]);
    b.box(m.sand, [x, base + 4.5, wing.exit], [.35, 2.5, 6.7]);
    for (const z of [-53.4, -58.6]) b.box(m.pale, [x, base + 1.7, z], [.386, 3.44, 1.21]);
    b.box(m.sand, [x, 4, -68.9], [.32, 17, 19.5]);
  }
  for (const z of [-52.3, -78.4]) b.box(m.sand, [441, 4.8, z], [30.3, 17.4, .27]);
  sign(9, [455.81, level.street + 3.625, wing.exit], -normalX);
  floor(456, wing.gate, -59.2, -52.8, level.street, 5.75);
  for (const z of [-59.2, -52.8]) wall(460.5, z, level.street, 9, 0, 5.75);
  threshold(456, wing.exit, level.street, normalX, 6.6, 3.8, 3.27, 11, 9, 5.75);
}

export async function buildTransfers(s: Studio, surfaces: Surfaces) {
  const vault = await reproduction(vaultImage, 'Palazzo / grottesche', s.high);
  vault.material.emissive.setRGB(.56, .48, .384);
  const w = workshop(s), plans = rooms(w, vault);
  palace(w, plans);
  w.b.finish(s.root, 'Palazzo / scala and chapel antechamber');
  departure(w, plans);
  w.b.finish(s.root, 'Musei / uscita');
  reception(w, plans, surfaces);
  w.b.finish(s.root, 'Musei / atrio and Corazze');
}
