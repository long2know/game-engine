import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import { position, type Studio } from '../art';
import { half, inset, sheet, strand, turn } from '../basilica-masonry';
import type { Rect } from '../museums-paint';
import { point, sides } from '../piazza-stone';
import { aperitivi, caffe, cafePrint, forno, gelati, height, motifs, width, type Shop } from './cafes-paint';
import { contactShade, instances, Pattern, strut, tint, type Placement } from './furnishings-mesh';
import { navona, offset, pantheon, type Site } from './sites';

const iron = 0x303832, brass = 0xc89345, beech = 0x8b4f28, china = 0xfff4dc;

function finishes(high: boolean) {
  const map = cafePrint(high);
  const glass = new THREE.MeshStandardMaterial({ name: 'Bicchieri', transparent: true, depthWrite: false,
    opacity: .32, color: 0xd5f2fd, roughness: .13, side: THREE.DoubleSide, forceSinglePass: true });
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      float graze = pow(1. - saturate(dot(normal, geometryViewDir)), 3.);
      float glint = smoothstep(.67, .97, ray.y);
      vec2 dust = texture2D(strata, tourPoint.xz * 6.21 + tourPoint.y).gb;
      float dew = smoothstep(.69, .88, dust.g + .23 * dust.r);
      diffuseColor.a = .13 + .6 * graze + .12 * dew;
      outgoingLight = .47 * outgoingLight + radiance * (.28 + .48 * graze)
        + vec3(.67, .82, .96) * (.72 * glint + .19 * dew);
      #include <opaque_fragment>
    `);
  };
  return {
    print: new THREE.MeshStandardMaterial({ name: 'Arredi e tele', map, vertexColors: true,
      side: THREE.DoubleSide, alphaTest: .42, roughness: .61, metalness: .046 }),
    glass,
    shade: contactShade(),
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

  add(surface: Surface, g: THREE.BufferGeometry, at: Vec3 = [0, 0, 0], color = 0xffffff) {
    const { m, b } = this.t;
    if (surface !== 'glass') {
      const tile = typeof surface === 'number' ? motifs.white : surface;
      tint(g, typeof surface === 'number' ? surface : color);
      inset(g, ...tile, [width, height]);
    }
    b.add(surface === 'glass' ? m.glass : m.print, g.rotateY(this.yaw), this.p(...at));
  }

  shade(w: number, d: number, y = .014) {
    this.t.b.add(this.t.m.shade, new THREE.PlaneGeometry(w, d).rotateX(-half).rotateY(this.yaw), this.p(0, y));
  }

  rod(color: number, a: Vec3, b: Vec3, r: number, top = r, n = 4) {
    this.add(color, strut(a, b, r, top, n));
  }

  lathe(surface: Surface, path: Vec2[], n = this.t.s.high ? 10 : 7, color = 0xffffff) {
    const g = new THREE.LatheGeometry(path.map(([x, y]) => new THREE.Vector2(x, y)), n);
    this.add(surface, g, [0, 0, 0], color);
  }
}

function awning(f: Frame) {
  const { shop, s } = f.t;
  const w = 1.86, d = 1.81, front = 2.87;
  // The Navona stalls sit on shuttered bays. The display trim stays
  // inside the existing wall collider, which projects 62 mm onto the street.
  if (shop !== gelati) {
    const trim = (x: number, y: number, w: number, h: number) =>
      f.add(motifs.metal, new THREE.BoxGeometry(w, h, .044), [x, y, .034], 0x654531);
    f.add(motifs.door, new THREE.PlaneGeometry(1.205, 2.389), [0, 1.31, .019]);
    f.rod(brass, [.436, .942, .043], [.436, 1.311, .043], .017, .017, 6);
    for (const side of sides) {
      const cabinet = (side > 0) === (shop === forno) ? motifs.pastries : motifs.bottles;
      f.add(cabinet, new THREE.PlaneGeometry(1.208, 1.811), [1.201 * side, 1.604, .019]);
      trim(.599 * side, 1.3, .067, 2.421);
      trim(1.807 * side, 1.3, .074, 2.421);
      trim(1.202 * side, .682, 1.14, .086);
    }
    trim(0, 2.533, 3.677, .076);
  }
  f.rod(iron, [-w, 3.812, .081], [w, 3.812, .081], .084, .084, 8);
  f.rod(iron, [-w, front, d], [w, front, d], .036);
  for (const side of sides) {
    const x = side * (w - .076);
    f.add(motifs.metal, new THREE.BoxGeometry(.124, .418, .102), [x, 2.912, .032], 0x42463c);
    f.rod(iron, [x, 2.761, .052], [x, front, d], .031);
    f.rod(iron, [x, 3.763, .075], [x, front, d], .025);
    f.rod(iron, [x, 2.99, .069], [x, 2.819, .808], .019);
    f.add(brass, new THREE.CylinderGeometry(.052, .052, .084, 6).rotateZ(half), [x, front, d]);
    f.add(shop.canvas, sheet(s.high ? 9 : 5, 3, (u, v) => [
      (u + (side < 0 ? -1 : 0)) * w, front + .99 * v - .082 * Math.sin(v * Math.PI) +
        .018 * Math.sin(3 * turn * u) * (1 - v), d + .029 - v * (d - .043),
    ]));
    f.add(shop.canvas, sheet(12, 1, (u, v) => [
      (u + (side < 0 ? -1 : 0)) * w, front + .022 - (1 - v) * (.292 + .071 * Math.abs(Math.sin(3 * Math.PI * u))),
      d + .036 + .028 * (1 - v) * Math.sin(3 * turn * u),
    ]));
  }
  f.add(shop.sign, new THREE.PlaneGeometry(1.473, .271), [0, front - .126, d + .068]);
}

function parasol(f: Frame, square: boolean) {
  const { shop, s } = f.t;
  const count = square ? 4 : 8, depth = square ? 2.1 : 2.03, edge = depth * Math.tan(Math.PI / count);
  const hem = 2.7, crown = square ? 3.34 : 3.24;
  f.shade(.94, .94);
  f.lathe(motifs.metal, [[.216, 0], [.216, .063], [.084, .105], [.059, .215], [.032, .215]], s.high ? 10 : 7, 0x454a44);
  f.add(motifs.cane, strut([0, .18, 0], [0, crown, 0], .037, .033, 8), [0, 0, 0], 0xa56336);
  f.solid('piede', [.406, .102, .406]);
  f.solid('ombrellone', [.076, crown, .076]);
  f.lathe(brass, [[.048, 2.45], [.064, 2.45], [.064, 2.52], [.034, 2.52]], s.high ? 8 : 6);
  f.lathe(brass, [[.135, crown - .032], [.115, crown + .023], [.052, crown + .062], [.038, crown + .131], [0, crown + .15]], s.high ? 8 : 6);
  for (let j = 0; j < count; j++) {
    const a = f.local([0, 0, 0], j * turn / count);
    const rim = (u: number) => hem - .064 * Math.sin(u * Math.PI);
    const panels = square ? 2 : 1;
    for (let k = 0; k < panels; k++) {
      a.add(shop.canvas, sheet(s.high ? 4 : 2, s.high ? 3 : 2, (u, v) => {
        const t = (k + u) / panels, r = (1 - v * .86) ** 2;
        return [edge * (2 * t - 1) * r, r * rim(t) + (1 - r) * crown - .021 * Math.sin(r * Math.PI), r * depth];
      }));
      a.add(shop.canvas, sheet(s.high ? 8 : 4, 1, (u, v) => {
        const t = (k + u) / panels;
        return [edge * (2 * t - 1), rim(t) + .015 * v - (1 - v) * (.227 + .068 * Math.abs(Math.sin(turn * u))),
          depth + .028 * Math.sin(turn * u) * (1 - v)];
      }));
    }
    if (j % 2 === 0) a.add(shop.sign, new THREE.PlaneGeometry(1.34, .233), [0, hem - .174, depth + .031]);
    a.rod(beech, [0, crown - .032, 0], [-edge, hem - .019, depth], .018);
    a.rod(beech, [0, 2.485, 0], [-.54 * edge, .54 * hem + .46 * crown - .025, depth * .54], .014);
  }
}

function chair(shop: Shop, high: boolean) {
  const b = new Pattern([width, height]), wood = shop.cane;
  const cane = (g: THREE.BufferGeometry) => b.add(motifs.cane, g, [0, 0, 0], wood);
  const brassCap = (g: THREE.BufferGeometry) => b.add(motifs.metal, g, [0, 0, 0], brass);
  for (const x of sides) {
    for (const z of sides) {
      const foot: Vec3 = [x * .184, 0, z * .166];
      cane(strut(foot, [x * .146, .444, z * .128], .017, .023, high ? 6 : 4));
      if (high) brassCap(strut(foot, [x * .181, .039, z * .163], .0185, .019, 5));
    }
    const cap: Vec3 = [x * .198, .866, -.153];
    cane(strut([x * .144, .415, -.13], cap, .021, .019, high ? 6 : 4));
    b.add(motifs.metal, new THREE.CircleGeometry(.019, high ? 6 : 4).rotateX(-half), cap, brass);
    cane(strut([x * .163, .216, -.15], [x * .163, .216, .15], .012));
    cane(strut([-.166, .192, .15 * x], [.166, .192, .15 * x], .012));
    if (high) brassCap(strut([x * .164, .599, -.141], [x * .17, .645, -.143], .022, .022, 6));
  }
  const n = high ? 16 : 10;
  b.add(motifs.cane, new THREE.CylinderGeometry(1, .962, .041, n).scale(.234, 1, .218), [0, .443, 0], wood);
  b.add(shop.wicker, new THREE.CircleGeometry(.208, n).scale(1, .938, 1).rotateX(-half), [0, .465, 0]);
  const back = (x: number, high: number): Vec3 => [
    x * (.172 + .026 * high), .63 + .214 * high + .046 * (1 - x * x), -.141 - .012 * high - .114 * (1 - x * x),
  ];
  b.add(shop.wicker, sheet(high ? 10 : 6, 1, (u, v) => back(u * 2 - 1, v)));
  for (const top of [0, 1]) {
    const path = [-1, -.5, 0, .5, 1].map(x => back(x, top));
    b.add(motifs.metal, strand(path, top ? .021 : .013, high ? 8 : 4, high ? 5 : 4), [0, 0, 0], wood);
  }
  return b.geometry();
}

function chairFootprint(f: Frame) {
  f.shade(.86, .84);
  if (f.t.s.high) for (const x of sides) for (const z of sides)
    f.local([x * .184, 0, z * .166]).shade(.15, .15);
  f.solid('sedia', [.462, .465, .432]);
  f.solid('schienale', [.419, .44, .132], [0, .672, -.207]);
}

function coffee(f: Frame, milk: boolean) {
  const n = f.t.s.high ? 14 : 8;
  f.add(china, new THREE.CylinderGeometry(.086, .057, .014, n), [0, .007, 0]);
  f.add(0x42636b, new THREE.RingGeometry(.075, .078, n).rotateX(-half), [0, .0145, 0]);
  f.lathe(china, [[.026, .013], [.036, .025], [.046, .046], [.049, .083], [.043, .083], [.042, .074]], n);
  f.add(milk ? motifs.crema : motifs.espresso, new THREE.CircleGeometry(.043, n).rotateX(-half), [0, .076, 0]);
  f.add(china, new THREE.TorusGeometry(.021, .006, 4, 6, Math.PI).rotateZ(-half), [.04, .054, 0]);
  f.rod(0xb6ac99, [-.042, .02, -.051], [-.067, .022, .047], .004);
  f.add(0xd8d4c4, new THREE.CircleGeometry(.011, 7).scale(1, 1.57, 1).rotateX(-half), [-.043, .02, -.048]);
}

function dessert(f: Frame) {
  const n = f.t.s.high ? 24 : 14;
  f.lathe('glass', [[.045, 0], [.046, .005], [.013, .013], [.009, .059], [.047, .074],
    [.064, .093], [.074, .129], [.072, .132], [.069, .128], [.06, .094]], n);
  f.add(0xc7d2c1, new THREE.TorusGeometry(.073, .0016, 4, n).rotateX(half), [0, .13, 0]);
  f.lathe(0xc58c67, [[.012, .069], [.059, .091], [.068, .117], [.061, .129], [0, .128]], n);
  for (const [i, color] of [0xdc8975, 0xffe8bd, 0xb2b967].entries()) {
    const a = i * turn / 3, r = .043, d = .035;
    // Each scoop has a slightly flattened base and an irregular rolled edge.
    const scoop = new THREE.SphereGeometry(r, n, n / 2), p = scoop.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      const lip = Math.exp(-(((y + .012) / .007) ** 2));
      const k = 1 + .099 * lip + .052 * Math.sin(174 * x + 32 * y + i) * Math.cos(136 * z - 46 * y)
        + .043 * Math.sin(93 * (x - z) + 112 * y) + .021 * Math.cos(491 * (x + y) + i);
      p.setXYZ(j, k * x, Math.max(-.032, k * y), k * z);
    }
    scoop.computeVertexNormals();
    f.add(motifs.marble, scoop, [d * Math.sin(a), .139 + .009 * i, d * Math.cos(a)], color);
  }
  f.add(motifs.wafer, new THREE.BoxGeometry(.049, .107, .009).rotateZ(-.42), [.044, .178, -.027]);
  f.rod(brass, [-.015, .11, -.036], [-.064, .24, -.043], .003);
  f.add(motifs.metal, new THREE.SphereGeometry(.009, 8, 6).scale(1, 2.09, .32).rotateZ(.34),
    [-.063, .24, -.043], 0xf1d992);
}

function maritozzo(f: Frame) {
  f.shade(.231, .231, .001);
  f.add(china, new THREE.CylinderGeometry(.094, .076, .014, 10), [0, .007, 0]);
  for (const side of [-1, 0, 1]) {
    const bun = new THREE.IcosahedronGeometry(1, f.t.s.high ? 1 : 0);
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

function napkin(f: Frame, order: number) {
  const { high } = f.t.s;
  f.shade(.23, .185, .001);
  f.add(motifs.linen, sheet(high ? 3 : 1, high ? 2 : 1, (u, v) => [
    (u - .5) * .145, .004 + .003 * Math.sin(Math.PI * u) + .002 * v, (.5 - v) * .124,
  ]));
  if (order % 4 === 2) {
    f.add(motifs.receipt, sheet(1, 4, (u, v) => [
      (u - .5) * .066, .011 + .014 * v ** 4, (.5 - v) * .133,
    ]).rotateY(-.27));
  } else for (const side of sides) {
    const packet = high ? new THREE.BoxGeometry(.069, .006, .033) : new THREE.PlaneGeometry(.069, .033).rotateX(-half);
    f.add(motifs.sugar, packet.rotateY(.41 * side), [.017 * side, .016 + .004 * side, .013 * side]);
  }
}

function table(f: Frame, order: number) {
  const { shop, s } = f.t, square = shop === aperitivi || shop === forno;
  f.shade(1.23, 1.23);
  f.lathe(motifs.metal, [[.238, .009], [.232, .042], [.114, .074], [.064, .144],
    [.041, .176], [.038, .627], [.117, .703], [.204, .724]], s.high ? 11 : 7, 0x47534b);
  f.rod(brass, [0, .162, 0], [0, .182, 0], .058, .05, 8);
  if (square) {
    f.add(beech, new THREE.BoxGeometry(.737, .044, .737), [0, .728, 0]);
    f.add(motifs.marble, new THREE.PlaneGeometry(.708, .708).rotateX(-half), [0, .751, 0]);
    f.add(motifs.checks, new THREE.PlaneGeometry(.744, .25).rotateX(-half), [0, .754, 0]);
    for (const side of sides)
      f.add(motifs.checks, sheet(6, 2, (u, v) => [
        side * (.372 + (1 - v) * (.011 + .009 * Math.cos(turn * u))), .754 - (1 - v) * (.169 + u * .016), .25 * (u - .5),
      ]));
  } else {
    const n = s.high ? 48 : 32;
    f.lathe(motifs.metal, [[0, .709], [.374, .709], [.387, .742], [.384, .752], [.367, .752]], n, 0xe9b468);
    const spin = Math.round(order * .382 * n) * turn / n - half;
    f.add(motifs.marble, new THREE.CircleGeometry(.371, n).rotateX(-half).rotateY(spin), [0, .7525, 0]);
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
  if (order % 5) napkin(f.local([.012, .754, 0], .23 * Math.sin(order)), order);
  if (order % 3 !== 0) {
    const bottle = f.local([.215, .754, -.024]);
    bottle.shade(.15, .15, .001);
    const n = s.high ? 12 : 8;
    bottle.lathe(order % 2 ? 0x2c7060 : 0x487e95, [[.038, 0], [.039, .155], [.017, .189], [.016, .26]], n);
    bottle.add(motifs.label, new THREE.CylinderGeometry(.04, .04, .085, n, 1, true).rotateY(half), [0, .091, 0]);
    bottle.add(motifs.metal, new THREE.CylinderGeometry(.019, .019, .022, 8), [0, .264, 0], 0xeac385);
  } else {
    const vase = f.local([.22, .754, 0]);
    vase.lathe(motifs.clay, [[.03, 0], [.033, .006], [.041, .036], [.039, .055], [.023, .09],
      [.017, .106], [.02, .119], [.023, .121], [.023, .125], [.017, .126], [.015, .112]], s.high ? 18 : 12, 0x458a8e);
    vase.lathe(brass, [[.023, .119], [.024, .124]], 14);
    for (const d of sides) vase.rod(0x586432, [0, .104, 0], [.024 * d, .183, -.014 * d], .0017);
    for (const angle of [0, half])
      vase.add(motifs.oleander, new THREE.PlaneGeometry(.165, .157).rotateY(angle), [0, .184, 0]);
  }
}

function plant(f: Frame, flowers: boolean, pale: boolean) {
  const { s } = f.t;
  f.shade(1.19, 1.19);
  const foot = pale ? .246 : .21, n = s.high ? 18 : 10;
  f.lathe(motifs.clay, [[foot, 0], [foot, .046], [.218, .06], [.284, .432],
    [.317, .444], [.317, .53], [.267, .53], [.267, .46]], n, pale ? 0xfffaee : 0xd37c53);
  f.rod(pale ? 0xc4b6a5 : 0xe9a172, [0, .391, 0], [0, .41, 0], .282, .286, n);
  f.add(0x493424, new THREE.CircleGeometry(.269, 12).rotateX(-half), [0, .475, 0]);
  const fork = flowers ? .548 : .996;
  f.rod(beech, [0, .47, 0], [0, fork + .157, 0], .041, .026, 6);
  for (let i = 0; i < (s.high ? 8 : 6); i++) {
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
      g.add(motifs.cane, new THREE.BoxGeometry(w, h, .054).rotateX(tilt), [x, y, .261 + y * Math.tan(tilt)], 0xb6784b);
    for (const x of sides) rail(.309 * x, .584, .054, 1.19);
    for (const y of [.278, 1.113]) rail(0, y, .58, .058);
    g.add(g.t.shop.menu, new THREE.PlaneGeometry(.574, .802).rotateX(tilt), [0, .696, .123]);
    f.rod(brass, [.308 * side, .308, -.21], [.308 * side, .308, .21], .008);
  }
  f.rod(brass, [-.334, 1.146, 0], [.334, 1.146, 0], .034);
  f.solid('lavagna', [.672, 1.174, .558]);
}

const pitch = 4.96;
// The optional return to the wall lands over a door or between the two
// existing shop blinds, never on the oblique corner by Via dei Pastini.
const fronts: [Site, Shop, x: number, z: number, yaw: number, bays: number, wall?: Vec2][] = [
  [navona, forno, -100.48, 19.53, 3.129, 2],
  [navona, gelati, -125.12, -19.21, 1.5864, 1],
  [navona, aperitivi, -91.82, -20.02, -.0099, 1, [-.066, -6.56]],
  [navona, caffe, -44.76, -20.11, -.0099, 2, [-.06, -6.003]],
  [navona, aperitivi, -58.61, 19.64, 3.129, 2],
  [navona, forno, -24.64, 19.46, -3.129, 2, [.097, -7.534]],
  [navona, caffe, 48.34, 19.9, 3.1325, 3, [-.06, -6.743]],
  [pantheon, gelati, 63.2, -16.67, -.0444, 2, [-1.084, -5.364]],
  [pantheon, caffe, 75.91, 21.3, -1.2123, 2],
];

const north: typeof fronts = [
  [navona, aperitivi, 42.16, -19.97, .005, 2],
  [navona, gelati, 58.3, -20.1, .005, 1],
];

const terraces = [...fronts, ...north].map(([site, shop, x, z, yaw, count, wall], i) => {
  const [u, v] = offset(site, x, z), at: Vec3 = [u, site.height, v];
  const bays = Array.from({ length: count }, (_, j) => {
    const x = (j - (count - 1) / 2) * pitch;
    const tables = sides.map(hand => {
      const order = i * 11 + j * 4 + hand, yaw = .18 * Math.sin(order * 5);
      const at: Vec3 = [x + 1.17 * hand, 0, .09 + .272 * Math.cos(order)];
      const p = point(at, yaw);
      const seats = sides.map(side => {
        const skew = Math.sin(4.3 * order + side), r = .646 + .049 * skew;
        const angle = (side > 0 ? Math.PI : 0) - side * hand * ((order + side) % 5 === 0 ? .92 : .071 * skew);
        return { at: p(-r * Math.sin(angle), 0, -r * Math.cos(angle)), yaw: yaw + angle - .19 * skew };
      });
      return { at, yaw, order, seats };
    });
    return { x, tables };
  });
  const seats = bays.flatMap(b => b.tables.flatMap(t => t.seats));
  const name = `${site === navona ? 'Navona' : 'Rotonda'} / ${shop.name} ${i + 1}`;
  return { at, yaw: site.turn + yaw, name, shop, bays, seats, wall };
});

// City coordinates before level.street. The seat is .465 m above ground;
// local +Z (sin(yaw), cos(yaw)) faces the table.
function places({ at, yaw, seats }: typeof terraces[number]): Placement[] {
  const p = point(at, yaw);
  return seats.map(seat => ({ at: p(...seat.at), yaw: yaw + seat.yaw }));
}

export const cafeSeats = terraces.slice(0, fronts.length).flatMap(places);
export const northSeats = terraces.slice(fronts.length).flatMap(places);

export async function buildCafes(s: Studio, pause?: () => Promise<void>) {
  const m = finishes(s.high), chairs = new Map<Shop, THREE.BufferGeometry>();
  for (const [i, { at, yaw, name, shop, bays, seats, wall }] of terraces.entries()) {
    await pause?.();
    const place = position(s, at, 1, 1, yaw);
    const b = new DressingBatch(), f = new Frame({ s: place, shop, b, m, name, serial: 0 });
    if (wall) awning(f.local([wall[0], 0, wall[1]]));
    if (!chairs.has(shop)) chairs.set(shop, chair(shop, s.high));
    instances(place.root, `${name} / sedie`, chairs.get(shop)!, m.print, seats);
    for (const { x, tables } of bays) {
      parasol(f.local([x, 0, 0]), shop === aperitivi || shop === forno);
      for (const { at, yaw, order, seats } of tables) {
        table(f.local(at, yaw), order);
        for (const seat of seats) chairFootprint(f.local(seat.at, seat.yaw));
      }
    }
    const side = i % 2 ? -1 : 1, span = bays.length * pitch / 2;
    for (const end of sides)
      plant(f.local([end * (span + .114), 0, end === side ? -.98 : .81], i * 1.7), end === side, shop === gelati || shop === caffe);
    menu(f.local([side * (span - .11), 0, 1.453], -side * .27));
    b.finish(place.root, name);
  }
}
