import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { bee } from './basilica-altar';
import { candle, detail, recess } from './basilica-chapels';
import { Bay, half, oval, pilaster, sheet, strand, turn } from './basilica-masonry';

// Borromini's screen has a plaited foot, a much more open middle register
// and a pierced crest. Keep the bars separate so the lens can see through.
function grille(f: Bay) {
  const { m } = f.works;
  for (const y of [.078, .837, 3.78, 5.064]) {
    f.box(m.bronze, [0, y, 0], [5.28, .118, .158]);
    f.box(m.gold, [0, y, .081], [5.28, .019, .012]);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = side * (.11 + .22 * i), stile = i === 5 || i === 11;
      if (stile) {
        f.box(m.bronze, [x, 2.552, 0], [.133, 5.103, .193]);
        f.box(m.gold, [x, 2.324, .102], [.022, 2.853, .022]);
      } else {
        f.box(m.bronze, [x, 1.944, 0], [.03, 3.621, .047]);
        f.turned(m.bronze, [x, 2.187, 0], [[.018, -.105], [.035, -.02], [.035, .017], [.017, .105]], 6);
      }
      for (const y of [.836, 3.78, 5.064]) f.boss(m.gold, [x, y, .099], [.031, .032, .021], 5);
      for (const sign of [-1, 1]) {
        f.add(m.bronze, new THREE.BoxGeometry(.024, .689, .036).rotateZ(.335 * sign), [x, .46, .033]);
      }
      const tip = new THREE.OctahedronGeometry(.046).scale(1, 3.1, .88);
      f.add(m.bronze, tip, [x, 5.227, 0]);
    }
    for (const x of [.788, 1.878]) {
      for (const dir of [-1, 1]) {
        f.add(m.bronze, strand([[0, -.59, 0], [.346, -.492, 0], [.551, -.16, 0], [.261, .113, 0],
          [.013, -.024, 0], [.082, -.236, 0], [.222, -.169, 0]], .034, 16, 5)
          .scale(side * dir, dir, side), [side * x, 4.406, .032]);
      }
    }
    f.add(m.bronze, new THREE.TorusGeometry(.428, .021, 5, 22), [side * 1.878, 4.406, .062]);
    f.add(m.gold, new THREE.BoxGeometry(.056, 1.36, .052).rotateZ(side * .866), [0, 4.414, .08]);
    f.add(m.gold, new THREE.TorusGeometry(.103, .026, 5, 10), [side * .521, 3.98, .085]);
    f.box(m.gold, [side * .501, 4.834, .082], [.114, .137, .058]);
  }
  f.add(m.bronze, oval(.848, 1.008), [0, 4.41, .112]);
  f.add(m.gold, new THREE.TorusGeometry(.416, .035, 5, 26).scale(1, 1.202, 1), [0, 4.41, .129]);
  for (const side of [-1, 1]) bee(f, side * .17, 4.513, .148);
  bee(f, 0, 4.194, .148);
  f.boss(m.gold, [0, 4.997, .136], [.141, .215, .133]);
  for (const y of [4.943, 5.011, 5.078]) f.box(m.bronze, [0, y, .249], [.243, .032, .043]);
}

function tabernacle(f: Bay) {
  const { m, s } = f.works, lapis = s.finish('marble', '#20385e');
  const gilt = m.gold.clone();
  gilt.name = 'Fire-gilt bronze / Sacrament tabernacle';
  gilt.emissive.set('#7a450d');
  gilt.color.set('#f6be64');
  gilt.roughness = .257;
  const origin: Vec3 = [0, 0, 0];
  f.turned(gilt, origin, [[.845, 0], [.845, .06], [.779, .098], [.779, .146], [0, .146]], 32);
  f.turned(lapis, origin, [[.527, .142], [.527, 1.021]], 28);
  detail(f, 'door', new THREE.PlaneGeometry(.315, .897), [0, .586, .539]);
  f.turned(gilt, origin, [[0, 1.025], [.767, 1.025], [.841, 1.062], [.834, 1.171],
    [.88, 1.195], [.88, 1.241], [.421, 1.241], [.473, 1.446], [.384, 1.493]], 32);
  f.turned(lapis, origin, [[.842, 1.088], [.842, 1.151]], 32);
  f.turned(lapis, origin, [[.355, 1.444], [.355, 1.799]], 24);
  f.turned(gilt, origin, [[.363, 1.759], [.419, 1.793], [.419, 1.836], [.378, 1.857]], 24);
  detail(f, 'sun', oval(.237, .26), [0, 1.61, .369]);
  f.add(lapis, new THREE.SphereGeometry(.383, s.high ? 24 : 16, 7, 0, turn, 0, half), [0, 1.853, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) * turn / 12, x = Math.sin(a), z = Math.cos(a);
    f.turned(gilt, [.694 * x, 0, .694 * z], [[.074, .132], [.074, .185], [.045, .217], [.03, .22], [.03, 1.033]], 9);
    const column = new Bay(f.works, f.world([.694 * x, 0, .694 * z]), f.yaw + a);
    detail(column, 'shaft', sheet(7, 1, (u, v) => [
      .047 * Math.sin(turn * u), .218 + .693 * v, .047 * Math.cos(turn * u),
    ]));
    detail(column, 'capital', sheet(7, 1, (u, v) => [
      (.044 + v * .039) * Math.sin(turn * u), .909 + .114 * v, (.044 + v * .039) * Math.cos(turn * u),
    ]));
    f.turned(gilt, [.523 * x, 0, .523 * z], [[.027, .135], [.032, .94], [.051, 1.035]], 6);
    f.turned(gilt, [.389 * x, 0, .389 * z], [[.038, 1.442], [.022, 1.717], [.04, 1.78]], 6);
    detail(f, i % 2 ? 'star' : 'keys', sheet(3, 6, (u, v) => {
      const angle = (i + u - .5) * turn / 12, b = v * 1.318;
      return [.387 * Math.cos(b) * Math.sin(angle), 1.849 + .387 * Math.sin(b), .387 * Math.cos(b) * Math.cos(angle)];
    }));
    f.add(gilt, sheet(1, 7, (u, v) => {
      const r = .39 * Math.cos(v * half), angle = a + (u - .5) * .066;
      return [r * Math.sin(angle), 1.85 + .39 * Math.sin(v * half), r * Math.cos(angle)];
    }));
    // The twelve tiny apostles stand on the outer cornice, below the drum.
    f.turned(gilt, [.761 * x, 1.24, .761 * z], [[.044, 0], [.026, .107], [.041, .162], [.014, .183]], 6);
    f.boss(gilt, [.763 * x, 1.444, .763 * z], [.025, .035, .025], 5);
  }
  f.boss(gilt, [0, 2.249, 0], [.068, .059, .068]);
  detail(f, 'risen', new THREE.PlaneGeometry(.335, .339), [.049, 2.442, .017]);
}

function monstrance(f: Bay) {
  const { m } = f.works;
  f.turned(m.gold, [0, 0, 0], [[.137, 0], [.131, .036], [.042, .081], [.025, .263], [.063, .356]], 10);
  for (let i = 0; i < 28; i++) {
    const r = i % 2 ? .089 : .069;
    f.add(m.gold, new THREE.OctahedronGeometry(1).scale(.015, r, .016).translate(0, .144, 0).rotateZ(i * turn / 28),
      [0, .44, 0]);
  }
  f.add(m.gold, new THREE.TorusGeometry(.095, .019, 6, 17), [0, .44, .009]);
  f.add(m.cream, oval(.179, .179), [0, .44, .008]);
}

export function sacrament(f: Bay, id: string) {
  const { m, s } = f.works;
  const front = recess(f, id, 2.64, 3.064, true);
  grille(front);
  f.box(m.ochre, [0, 3.146, .179], [5.27, 6.292, .29]);
  for (const side of [-1, 1]) {
    pilaster(f, side * 2.186, 6.169, .732, .33);
    f.box(m.gold, [side * 1.466, 2.422, .367], [.073, 3.378, .11]);
  }
  const background = sheet(28, 1, (u, v) => {
    const t = Math.PI * u;
    return [-1.44 * Math.cos(t), (2.973 + 1.44 * Math.sin(t)) * v, 0];
  });
  const pos = background.getAttribute('position'), uv = background.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, .5 + pos.getX(i) / 2.88, pos.getY(i) / 4.413);
  detail(f, 'trinity', background, [0, 1.129, .339]);
  f.arch(m.gold, [0, 4.102, .423], 1.416, .097, .114);
  f.arch(m.cream, [0, 4.102, .574], 1.51, .249, .294);
  f.arch(m.gold, [0, 4.102, .589], 1.687, .044);
  f.box(m.verde, [0, .389, .87], [4.84, .552, 1.29]);
  f.box(m.jasper, [0, .935, .87], [4.76, .575, 1.29]);
  detail(f, 'jasper', new THREE.PlaneGeometry(4.71, .492), [0, .935, 1.523]);
  f.box(m.gold, [0, 1.195, .903], [4.784, .073, 1.374]);
  for (const side of [-1, 1]) {
    const x = side * 1.672;
    f.box(m.jasper, [x, 1.219, 1.125], [1.308, .112, 1.121]);
    detail(f, side < 0 ? 'angelLeft' : 'angelRight', sheet(s.high ? 12 : 8, 9, (u, v) => [
      (u - .5) * 1.268, v * 1.522, .22 * Math.sin(Math.PI * u) - .114 * v,
    ]), [x, 1.245, 1.359]);
  }
  tabernacle(new Bay(f.works, f.world([0, 1.219, 1.102]), f.yaw));
  f.box(m.marble, [0, .437, 1.846], [2.809, .653, .707]);
  f.box(m.cream, [0, .763, 1.831], [2.984, .088, .835]);
  detail(f, 'jasper', new THREE.PlaneGeometry(2.42, .403), [0, .424, 2.204]);
  f.add(m.gold, oval(.554, .457), [0, .425, 2.21]);
  f.box(m.cream, [0, .421, 2.22], [.047, .317, .03]);
  f.box(m.cream, [0, .455, 2.221], [.28, .05, .03]);
  monstrance(new Bay(f.works, f.world([0, .807, 2.058]), f.yaw));
  for (const side of [-1, 1]) {
    detail(f, 'flowers', new THREE.PlaneGeometry(.492, .339), [side * .577, .962, 1.986]);
    for (const x of [.93, 1.27]) candle(f, [side * x, .807, 2.091]);
  }
}
