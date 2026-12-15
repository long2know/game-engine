import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import { position, type Studio } from '../art';
import { half, inset, sheet, strand, turn } from '../basilica-masonry';
import type { Rect } from '../museums-paint';
import { point, sides } from '../piazza-stone';
import { aperitivi, caffe, cafePrint, forno, gelati, height, motifs, width, type Shop } from './cafes-paint';
import { navona, offset, pantheon, type Site } from './sites';

const iron = 0x303832, brass = 0xc89345, beech = 0x8b4f28, china = 0xfff4dc;

function finishes(high: boolean) {
  const map = cafePrint(high);
  return {
    solid: new THREE.MeshStandardMaterial({ name: 'Arredi', vertexColors: true, roughness: .44, metalness: .07 }),
    print: new THREE.MeshStandardMaterial({ name: 'Tele e insegne', map, side: THREE.DoubleSide, alphaTest: .42, roughness: .81 }),
    glass: new THREE.MeshStandardMaterial({ name: 'Bicchieri', transparent: true, depthWrite: false,
      opacity: .32, color: 0xd5f2fd, roughness: .13 }),
    shade: new THREE.MeshBasicMaterial({ name: 'Ombre', map, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
}

interface Terrace {
  s: Studio;
  b: DressingBatch;
  m: ReturnType<typeof finishes>;
  shop: Shop;
  name: string;
  serial: number;
}

type Surface = number | Rect | 'glass';

// Local +Z faces into the square. Keep furniture and its individual collision
// boxes in the same frame, including chairs pulled out at an angle.
class Frame {
  private readonly p: ReturnType<typeof point>;
  constructor(readonly t: Terrace, at: Vec3 = [0, 0, 0], private readonly yaw = 0) {
    this.p = point(at, yaw);
  }

  local(at: Vec3, yaw = 0) {
    return new Frame(this.t, this.p(...at), this.yaw + yaw);
  }

  solid(part: string, size: Vec3, at: Vec3 = [0, size[1] / 2, 0]) {
    this.t.s.solid(`${this.t.name} / ${part} ${++this.t.serial}`, this.p(...at), size, this.yaw);
  }

  add(surface: Surface, g: THREE.BufferGeometry, at: Vec3 = [0, 0, 0]) {
    const { m, b } = this.t;
    let material: THREE.Material;
    if (typeof surface === 'number') {
      const color = new THREE.Color(surface), n = g.getAttribute('position').count;
      const rgb = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) color.toArray(rgb, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      material = m.solid;
    } else if (surface === 'glass') material = m.glass;
    else {
      inset(g, ...surface, [width, height]);
      material = surface === motifs.shade ? m.shade : m.print;
    }
    b.add(material, g.rotateY(this.yaw), this.p(...at));
  }

  shade(w: number, d: number, y = .014) {
    this.add(motifs.shade, new THREE.PlaneGeometry(w, d).rotateX(-half), [0, y, 0]);
  }

  rod(color: number, a: Vec3, b: Vec3, r: number, top = r, n = 4) {
    const p = new THREE.Vector3(...a), axis = new THREE.Vector3(...b).sub(p);
    const center = p.addScaledVector(axis, .5).toArray();
    const g = new THREE.CylinderGeometry(top, r, axis.length(), n, 1, true);
    this.add(color, g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize())), center);
  }

  lathe(surface: Surface, path: Vec2[], n = 10) {
    this.add(surface, new THREE.LatheGeometry(path.map(([x, y]) => new THREE.Vector2(x, y)), this.t.s.high ? n : Math.max(6, n - 3)));
  }
}

function parasol(f: Frame, square: boolean) {
  const { shop, s } = f.t;
  const count = square ? 4 : 8, depth = square ? 2.1 : 2.03, edge = depth * Math.tan(Math.PI / count);
  const hem = 2.7, crown = square ? 3.34 : 3.24;
  f.shade(.94, .94);
  f.lathe(iron, [[.216, 0], [.216, .063], [.084, .105], [.059, .215], [.032, .215]], 8);
  f.rod(beech, [0, .18, 0], [0, crown, 0], .037, .033, 8);
  f.solid('piede', [.406, .102, .406]);
  f.solid('ombrellone', [.076, crown, .076]);
  f.lathe(brass, [[.048, 2.45], [.064, 2.45], [.064, 2.52], [.034, 2.52]], 8);
  f.lathe(brass, [[.135, crown - .032], [.115, crown + .023], [.052, crown + .062], [.038, crown + .131], [0, crown + .15]], 8);
  for (let j = 0; j < count; j++) {
    const a = f.local([0, 0, 0], j * turn / count);
    const rim = (u: number) => hem - .041 * Math.sin(u * Math.PI);
    const panels = square ? 2 : 1;
    for (let k = 0; k < panels; k++) {
      a.add(shop.canvas, sheet(s.high ? 4 : 2, s.high ? 3 : 2, (u, v) => {
        const t = (k + u) / panels, r = (1 - v * .86) ** 2;
        return [edge * (2 * t - 1) * r, r * rim(t) + (1 - r) * crown - .021 * Math.sin(r * Math.PI), r * depth];
      }));
      a.add(shop.canvas, sheet(s.high ? 8 : 4, 1, (u, v) => {
        const t = (k + u) / panels;
        return [edge * (2 * t - 1), rim(t) - (1 - v) * (.217 + .056 * Math.abs(Math.sin(turn * u))), depth];
      }));
    }
    if (j % 2 === 0) a.add(shop.sign, new THREE.PlaneGeometry(1.51, .275), [0, hem - .17, depth + .012]);
    a.rod(beech, [0, crown - .032, 0], [-edge, hem - .019, depth], .018);
    a.rod(beech, [0, 2.485, 0], [-.54 * edge, .54 * hem + .46 * crown - .025, depth * .54], .014);
  }
}

function chair(f: Frame) {
  const { shop, s } = f.t, wood = shop.cane;
  f.shade(.86, .84);
  for (const x of sides) {
    for (const z of sides) {
      const foot: Vec3 = [x * .184, 0, z * .166];
      f.rod(wood, foot, [x * .146, .444, z * .128], .016, .023, 5);
      if (s.high) f.local(foot).shade(.126, .126);
    }
    const cap: Vec3 = [x * .198, .866, -.153];
    f.rod(wood, [x * .144, .415, -.13], cap, .021, .019, 5);
    f.add(brass, new THREE.CircleGeometry(.019, 5).rotateX(-half), cap);
    f.rod(wood, [x * .163, .216, -.15], [x * .163, .216, .15], .012);
    f.rod(wood, [-.166, .192, .15 * x], [.166, .192, .15 * x], .012);
  }
  const n = s.high ? 12 : 8;
  f.add(wood, new THREE.CylinderGeometry(1, 1, .041, n).scale(.234, 1, .218), [0, .443, 0]);
  f.add(shop.wicker, new THREE.CircleGeometry(.208, n).scale(1, .938, 1).rotateX(-half), [0, .465, 0]);
  const back = (x: number, high: number): Vec3 => [
    x * (.172 + .026 * high), .63 + .214 * high + .046 * (1 - x * x), -.141 - .012 * high - .114 * (1 - x * x),
  ];
  f.add(shop.wicker, sheet(6, 1, (u, v) => back(u * 2 - 1, v)));
  for (const top of [0, 1]) {
    const path = [-1, -.5, 0, .5, 1].map(x => back(x, top));
    f.add(wood, strand(path, top ? .021 : .013, s.high ? 6 : 4, 4));
  }
  f.solid('sedia', [.462, .465, .432]);
  f.solid('schienale', [.419, .44, .132], [0, .672, -.207]);
}

function coffee(f: Frame, milk: boolean) {
  f.add(china, new THREE.CylinderGeometry(.086, .057, .014, 10), [0, .007, 0]);
  f.lathe(china, [[.026, .013], [.036, .025], [.049, .083], [.043, .083], [.042, .074]]);
  f.add(milk ? motifs.crema : 0x602b13, new THREE.CircleGeometry(.043, 10).rotateX(-half), [0, .076, 0]);
  f.add(china, new THREE.TorusGeometry(.021, .006, 4, 6, Math.PI).rotateZ(-half), [.04, .054, 0]);
  f.rod(0xb6ac99, [-.042, .02, -.053], [-.067, .022, .047], .005);
}

function dessert(f: Frame) {
  f.lathe(0xc3e6df, [[.041, 0], [.041, .006], [.014, .013], [.014, .059], [.048, .086], [.075, .131]], 8);
  for (const [i, color] of [0xe68b7c, 0xffe4ae, 0xa6ba6c].entries()) {
    const a = i * turn / 3;
    f.add(color, new THREE.IcosahedronGeometry(.047), [.033 * Math.sin(a), .14, .033 * Math.cos(a)]);
  }
  f.add(0xe0a251, new THREE.BoxGeometry(.049, .107, .009).rotateZ(-.42), [.044, .178, -.027]);
  f.rod(brass, [-.015, .11, -.036], [-.064, .24, -.043], .005);
}

function maritozzo(f: Frame) {
  f.shade(.231, .231, .001);
  f.add(china, new THREE.CylinderGeometry(.094, .076, .014, 10), [0, .007, 0]);
  for (const side of [-1, 0, 1]) {
    const bun = new THREE.IcosahedronGeometry(1);
    bun.setAttribute('normal', bun.getAttribute('position').clone());
    f.add(side ? 0xcb772e : china, bun.scale(.075, .038, .027), [0, side ? .044 : .061, .026 * side]);
  }
}

function glass(f: Frame, wine: boolean) {
  f.lathe(0xc4d3d0, [[.041, .001], [.04, .005], [.005, .011], [.005, .079], [.02, .085]], 8);
  f.lathe('glass', [[.018, .084], [.055, .115], [.047, .207]]);
  f.rod(0xf2fffc, [0, .204, 0], [0, .207, 0], .047, .047, 10);
  const y = wine ? .149 : .184, color = wine ? 0x8a2337 : 0xf37417;
  f.lathe(color, [[.017, .087], [.051, .116], [.044, y], [0, y]]);
  if (wine) return;
  f.rod(0xfff9d6, [-.017, .17, 0], [-.043, .273, .01], .004);
  f.add(motifs.citrus, new THREE.PlaneGeometry(.079, .079).rotateY(.6), [.03, .21, .031]);
  for (const x of sides)
    f.add('glass', new THREE.BoxGeometry(.031, .03, .033).rotateY(x), [.017 * x, .188, .006 * x]);
}

function table(f: Frame, order: number, hand: number) {
  const { shop, s } = f.t, square = shop === aperitivi || shop === forno;
  f.shade(1.23, 1.23);
  f.lathe(iron, [[.238, .009], [.232, .042], [.114, .074], [.064, .144],
    [.041, .176], [.038, .627], [.117, .703], [.204, .724]], 9);
  f.rod(brass, [0, .162, 0], [0, .182, 0], .058, .05, 8);
  if (square) {
    f.add(beech, new THREE.BoxGeometry(.737, .044, .737), [0, .728, 0]);
    f.add(motifs.marble, new THREE.PlaneGeometry(.708, .708).rotateX(-half), [0, .751, 0]);
    f.add(motifs.checks, new THREE.PlaneGeometry(.744, .25).rotateX(-half), [0, .754, 0]);
    for (const side of sides)
      f.add(motifs.checks, new THREE.PlaneGeometry(.25, .149).rotateY(side * half), [side * .371, .679, 0]);
  } else {
    const n = s.high ? 18 : 12;
    f.add(brass, new THREE.CylinderGeometry(.387, .376, .041, n), [0, .73, 0]);
    f.add(motifs.marble, new THREE.CircleGeometry(.371, n).rotateX(-half), [0, .752, 0]);
  }
  f.solid('tavolo', [.735, .754, .735]);
  for (const side of sides) {
    const cup = f.local([side * .042, .754, side * .196], (side > 0 ? Math.PI : 0) + Math.sin(order) * .62);
    const special = (order + side) % 3 !== 0;
    cup.shade(.215, .215, .001);
    if (shop === gelati && special) dessert(cup);
    else if (shop === aperitivi || (!special && shop !== caffe)) glass(cup, side < 0 && shop === aperitivi);
    else coffee(cup, special);
  }
  if ((shop === forno && order % 3) || (shop === caffe && order % 7 === 1))
    maritozzo(f.local([-.182, .754, 0], -.41));
  if (order % 3 !== 0) {
    const bottle = f.local([.215, .754, -.024]);
    bottle.shade(.15, .15, .001);
    bottle.lathe(order % 2 ? 0x2c7060 : 0x487e95, [[.038, 0], [.039, .155], [.017, .189], [.016, .26]], 8);
    bottle.add(brass, new THREE.CylinderGeometry(.019, .019, .022, 8), [0, .264, 0]);
  } else {
    const vase = f.local([.22, .754, 0]);
    vase.lathe(0x427c7a, [[.031, 0], [.039, .055], [.018, .109], [.023, .123]], 7);
    for (const angle of [0, half])
      vase.add(motifs.oleander, new THREE.PlaneGeometry(.165, .157).rotateY(angle), [0, .184, 0]);
  }
  for (const side of sides) {
    const skew = Math.sin(4.3 * order + side), r = .646 + .049 * skew;
    const angle = (side > 0 ? Math.PI : 0) - side * hand * ((order + side) % 5 === 0 ? .92 : .071 * skew);
    chair(f.local([-r * Math.sin(angle), 0, -r * Math.cos(angle)], angle - .19 * skew));
  }
}

function plant(f: Frame, flowers: boolean) {
  const { s } = f.t;
  f.shade(1.19, 1.19);
  f.lathe(0xbe6541, [[.21, 0], [.21, .046], [.218, .06], [.284, .432],
    [.317, .444], [.317, .53], [.267, .53], [.267, .46]], 12);
  f.rod(0xe9a172, [0, .391, 0], [0, .41, 0], .282, .286, s.high ? 12 : 9);
  f.add(0x493424, new THREE.CircleGeometry(.269, 12).rotateX(-half), [0, .475, 0]);
  const fork = flowers ? .548 : .996;
  f.rod(beech, [0, .47, 0], [0, fork + .157, 0], .041, .026, 6);
  for (let i = 0; i < 8; i++) {
    const b = f.local([0, fork + .086 * Math.sin(i * 4.3), 0], i * 2.4);
    const lift = .264 + .093 * (i % 3);
    b.rod(0x5d4129, [0, 0, 0], [0, lift, .253], .02, .009);
    b.add(0x43592a, new THREE.IcosahedronGeometry(1).scale(.149, .167, .135), [0, lift, .159]);
    const tile = flowers ? motifs.oleander : motifs.lemon;
    b.add(tile, new THREE.PlaneGeometry(.6, .71).rotateX(.42), [0, lift + .048, .235]);
    b.add(tile, new THREE.PlaneGeometry(.53, .54).rotateZ(.42).rotateY(half), [0, lift + .099, .22]);
    b.add(tile, new THREE.PlaneGeometry(.46, .46).rotateX(-.64), [0, lift - .045, .302]);
    if (!flowers) b.add(0xffcb24, new THREE.IcosahedronGeometry(1).scale(.052, .074, .052).rotateZ(.36),
      [.05, lift - .077, .376]);
  }
  f.solid('vaso', [.624, .531, .624]);
  f.solid('pianta', [.71, fork + .342, .71], [0, .528 + (fork + .342) / 2, 0]);
}

function menu(f: Frame) {
  f.shade(1.19, .896);
  const tilt = -.196;
  for (const side of sides) {
    const g = f.local([0, 0, 0], side < 0 ? Math.PI : 0);
    const rail = (x: number, y: number, w: number, h: number) =>
      g.add(beech, new THREE.BoxGeometry(w, h, .054).rotateX(tilt), [x, y, .261 + y * Math.tan(tilt)]);
    for (const x of sides) rail(.309 * x, .584, .054, 1.19);
    for (const y of [.278, 1.113]) rail(0, y, .58, .058);
    g.add(g.t.shop.menu, new THREE.PlaneGeometry(.574, .802).rotateX(tilt), [0, .696, .123]);
    f.rod(brass, [.308 * side, .308, -.21], [.308 * side, .308, .21], .008);
  }
  f.rod(brass, [-.334, 1.146, 0], [.334, 1.146, 0], .034);
  f.solid('lavagna', [.672, 1.174, .558]);
}

export function buildCafes(s: Studio) {
  const m = finishes(s.high);
  // Set out parallel to the façades in streets.json, including the short
  // return at the south end of Navona and the oblique wall by Via dei Pastini.
  const terraces: [Site, Shop, x: number, z: number, yaw: number, bays: number][] = [
    [navona, forno, -100.48, 19.53, 3.129, 2],
    [navona, gelati, -125.12, -19.21, 1.5864, 1],
    [navona, aperitivi, -91.82, -20.02, -.0099, 1],
    [navona, caffe, -44.76, -20.11, -.0099, 2],
    [navona, aperitivi, -58.61, 19.64, 3.129, 2],
    [navona, forno, -24.64, 19.46, -3.129, 2],
    [navona, caffe, 48.34, 19.9, 3.1325, 3],
    [pantheon, gelati, 63.2, -16.67, -.0444, 2],
    [pantheon, caffe, 75.91, 21.3, -1.2123, 2],
  ];
  for (const [i, [site, shop, x, z, yaw, bays]] of terraces.entries()) {
    const [u, v] = offset(site, x, z);
    const place = position(s, [u, site.height, v], 1, 1, site.turn + yaw);
    const name = `${site === navona ? 'Navona' : 'Rotonda'} / ${shop.name} ${i + 1}`;
    const b = new DressingBatch(), f = new Frame({ s: place, shop, b, m, name, serial: 0 });
    const pitch = 4.96, side = i % 2 ? -1 : 1;
    for (let j = 0; j < bays; j++) {
      const bay = f.local([(j - (bays - 1) / 2) * pitch, 0, 0]);
      parasol(bay, shop === aperitivi || shop === forno);
      for (const hand of sides) {
        const order = i * 11 + j * 4 + hand;
        table(bay.local([1.17 * hand, 0, .09 + .272 * Math.cos(order)], .18 * Math.sin(order * 5)), order, hand);
      }
    }
    for (const end of sides) plant(f.local([end * (bays * pitch / 2 + .114), 0, end === side ? -.98 : .81], i * 1.7), end === side);
    menu(f.local([side * (bays * pitch / 2 - .11), 0, 1.453], -side * .27));
    b.finish(place.root, name);
  }
}
