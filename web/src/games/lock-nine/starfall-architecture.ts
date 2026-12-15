import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { crossing } from './heritage-gardens';
import { surface, VistaMesh } from './heritage-vista-mesh';
import {
  aisles, arbor, at, columns, dial, halfSpan, lanterns, nave, ribs, sides, threshold, type Block,
} from './starfall-architecture-layout';

export const pearl = 0xf3e7cd, shell = 0xddcfb3, brass = 0xeeb969, jade = 0x28645f;
const copper = 0x8b563e, bronze = 0x795433, verdigris = 0x538d80;
const front = -crossing.angle - Math.PI / 2;

function jewel(mesh: VistaMesh, p: Vec3, radius: number, height: number, tint = 0x93fff2) {
  const g = new THREE.OctahedronGeometry(1).scale(radius, height, radius).rotateY(front + .38);
  mesh.add(g.translate(...p), tint, surface.opal, .18);
}

function tendril(mesh: VistaMesh, points: [Vec3, Vec3, Vec3, Vec3], r: number, tint: number, finish: number) {
  const [a, b, c, d] = points.map(p => new THREE.Vector3(...p));
  const curve = new THREE.CubicBezierCurve3(a, b, c, d);
  mesh.add(new THREE.TubeGeometry(curve, 9, r, r < .04 ? 4 : 5), tint, finish);
}

function column(mesh: VistaMesh, { u, v, bottom, top, width }: Block) {
  const base = at(u, bottom, v), h = top - bottom, r = width / 2;
  mesh.box(at(u, bottom + .094, v), [width, .188, width], shell, surface.stone, -crossing.angle);
  mesh.lathe(base, [[r, .16], [r, .24], [.185, .32], [.19, .41], [.149, .52],
    [.122, h - .56], [.159, h - .32], [.29, h - .15], [.31, h - .07]], pearl, surface.stone, 12);
  for (const side of sides) for (const other of sides) {
    const foot = at(u + side * .115, bottom + .25, v + other * .115);
    const branch = at(u + side * .09, top - .52, v + other * .09);
    mesh.stem(foot, branch, .062, .049, shell, 7, surface.stone);
    mesh.stem(branch, at(u + side * .199, top - .10, v + other * .199), .05, .075, shell, 7, surface.stone);
  }
  for (const side of sides) {
    const leaf = new THREE.OctahedronGeometry(1).scale(.062, .74, .026).rotateY(front);
    mesh.add(leaf.translate(...at(u + side * .134, bottom + 1.33, v)), brass, surface.gilt);
    const vein = new THREE.OctahedronGeometry(1).scale(.039, .54, .014).rotateY(front);
    mesh.add(vein.translate(...at(u + side * .154, bottom + 1.33, v)), jade, surface.stone);
  }
  for (const [y, a] of [[.28, .223], [.48, .20], [h - .45, .188], [h - .13, .31]]) {
    mesh.stem(at(u, bottom + y, v), at(u, bottom + y + .052, v), a, a + .009, brass, 12, surface.gilt);
  }
  mesh.box(at(u, top - .04, v), [.55, .116, .55], pearl, surface.stone, -crossing.angle);
}

// A pair of bent boughs encloses each opening. The outer rib has a deep
// stone reveal, with a gold line on both faces; the inner ribs are openwork.
function arch(mesh: VistaMesh, a: Block, b: Block, rise: number) {
  const du = b.u - a.u, dv = b.v - a.v, radius = Math.hypot(du, dv) / 2;
  const u = (a.u + b.u) / 2, v = (a.v + b.v) / 2;
  const origin = at(u, a.top, v), angle = crossing.angle + Math.atan2(dv, du);
  const c = Math.cos(angle), s = Math.sin(angle);
  const p = (x: number, y: number, z = 0): Vec3 =>
    [origin[0] + c * x - s * z, a.top + y, origin[2] + s * x + c * z];
  const band = new THREE.Shape();
  const outside = radius + .127, inside = radius - .127;
  band.moveTo(-outside, 0);
  band.bezierCurveTo(-outside, rise * .70, -.23 * outside, rise * .62, 0, rise + .21);
  band.bezierCurveTo(.23 * outside, rise * .62, outside, rise * .70, outside, 0);
  band.lineTo(inside, 0);
  band.bezierCurveTo(inside, rise * .58, .21 * inside, rise * .49, 0, rise - .21);
  band.bezierCurveTo(-.21 * inside, rise * .49, -inside, rise * .58, -inside, 0);
  const architrave = new THREE.ExtrudeGeometry(band, {
    depth: .24, curveSegments: 12, bevelThickness: .021, bevelSize: .021, bevelSegments: 1,
  });
  mesh.add(architrave.translate(0, 0, -.12).rotateY(-angle).translate(...origin), pearl, surface.stone);
  for (const side of sides) {
    const w = side * radius;
    for (const z of [-.143, .143]) {
      tendril(mesh, [p(w, 0, z), p(w, .64 * rise, z), p(.22 * w, .555 * rise, z), p(0, rise, z)],
        .027, brass, surface.gilt);
    }
    tendril(mesh, [p(w * .96, 0), p(.84 * w, .44 * rise), p(.16 * w, .29 * rise), p(0, rise * .73)],
      .069, pearl, surface.stone);
    tendril(mesh, [p(w * .92, .025), p(.67 * w, .40 * rise), p(.22 * w, .11 * rise), p(0, rise * .725)],
      .028, brass, surface.gilt);
    tendril(mesh, [p(.32 * w, .704 * rise), p(.18 * w, .51 * rise), p(.43 * w, .39 * rise), p(.59 * w, .34 * rise)],
      .038, shell, surface.stone);
  }
  jewel(mesh, p(0, .80 * rise), .115, .15 * rise);
}

function lantern(mesh: VistaMesh, { u, y, v, hook }: typeof lanterns[number]) {
  const p = (dy: number) => at(u, y + dy, v);
  mesh.stem(p(.23), at(u, hook, v), .017, .013, bronze, 5, surface.gilt);
  mesh.lathe(p(0), [[0, -.29], [.114, -.13], [.152, .055], [.106, .17], [0, .22]],
    0xffe1a1, surface.lamp, 8);
  mesh.lathe(p(0), [[0, .155], [.18, .139], [.13, .21], [.032, .267], [.026, .321], [0, .34]],
    brass, surface.gilt, 8);
  mesh.stem(p(-.364), p(-.175), .014, .111, brass, 8, surface.gilt);
  for (const s of sides) for (const t of sides) {
    const elbow = at(u + s * .114, y, v + t * .114);
    mesh.stem(p(-.31), elbow, .012, .013, bronze, 4);
    mesh.stem(elbow, at(u + s * .107, y + .17, v + t * .107), .013, .014, bronze, 4);
  }
}

function spire(mesh: VistaMesh, u: number, y: number, v: number, radius: number, height: number) {
  const center = at(u, y, v);
  const profile = (points: Vec2[], tint: number, finish: number) =>
    mesh.lathe(center, points.map(([r, h]) => [radius * r, height * h]), tint, finish, 8);
  profile([[.68, 0], [.71, .166], [.83, .18], [.83, .21], [.56, .23], [.56, .42]], shell, surface.stone);
  profile([[.56, .42], [1, .43], [1, .45], [.76, .47], [.51, .53], [.30, .638],
    [.15, .81], [.058, .98], [0, 1]], jade, surface.slate);
  profile([[.067, .884], [.143, .90], [.136, .932], [.049, .945], [0, 1.075]], brass, surface.gilt);
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * i / 4;
    const pt = (r: number, h: number): Vec3 =>
      [center[0] + radius * r * Math.sin(angle), y + height * h, center[2] + radius * r * Math.cos(angle)];
    mesh.stem(pt(.694, .19), pt(.711, .442), .073 * radius, .058 * radius, pearl, 6, surface.stone);
    mesh.stem(pt(1, .447), pt(.51, .536), .032 * radius, .032 * radius, brass, 5, surface.gilt);
    mesh.stem(pt(.51, .535), pt(.15, .809), .033 * radius, .022 * radius, brass, 5, surface.gilt);
    jewel(mesh, pt(.561, .323), radius * .149, height * .085);
  }
}

// A tube section belongs exactly at each fold, not at equal distances along
// the spline. Otherwise its long segments detach from the bent roof panels.
class FoldedRib extends THREE.CatmullRomCurve3 {
  getPointAt(t: number, target?: THREE.Vector3) { return this.getPoint(t, target); }
  getTangentAt(t: number, target?: THREE.Vector3) { return this.getTangent(t, target); }
}

function canopy(mesh: VistaMesh) {
  const courses = [
    [6.46, 3.49, 6.16, 1.47], [6.04, 3.01, 6.24, 1.44], [5.71, 2.35, 6.57, 1.29],
    [5.27, 1.58, 7.10, 1.05], [4.76, .81, 7.91, .77], [4.37, .34, 8.76, .31], [4.14, .065, 9.28, 0],
  ];
  const rib = (points: Vec3[], radius: number, tint: number) => {
    const curve = new FoldedRib(points.map(p => new THREE.Vector3(...p)));
    mesh.add(new THREE.TubeGeometry(curve, points.length - 1, radius, 5), tint, surface.gilt);
  };
  for (const side of sides) for (const end of [false, true]) {
    const count = end ? 10 : 16;
    const point = (i: number, j: number, lift = 0) => {
      const [length, width, y, gable] = courses[i], t = 2 * j / count - 1;
      return end
        ? at(nave + side * length, y + lift + (1 - Math.abs(t)) ** 2 * gable, t * width)
        : at(nave + t * length, y + lift, side * width);
    };
    for (let j = 0; j <= count; j++) {
      const hip = j === 0 || j === count;
      if (!end || !hip) {
        const heavy = hip || (end && j === count / 2);
        rib(courses.map((_, i) => point(i, j, .013)), heavy ? .081 : .028, heavy ? brass : verdigris);
      }
      if (j === count) break;
      for (let i = 1; i < courses.length; i++) {
        const skin = [point(i - 1, j), point(i - 1, j + 1), point(i, j + 1), point(i, j)];
        if (side === (end ? 1 : -1)) skin.reverse();
        mesh.face(skin, [0x307470, 0x3d8177, 0x387870][j % 3], surface.slate);
        mesh.face([skin[0], skin[3], skin[2], skin[1]], j % 2 ? 0x7f5037 : 0x775039);
      }
      mesh.stem(point(0, j), point(0, j + 1), .146, .146, copper, 8, surface.gilt);
      const a = point(0, j, -.123), b = point(0, j + 1, -.123);
      mesh.stem(a, b, .052, .052, brass, 6, surface.gilt);
      const scallop = (t: number): Vec3 =>
        [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]) - .186, a[2] + t * (b[2] - a[2])];
      tendril(mesh, [a, scallop(.24), scallop(.76), b], .017, brass, surface.gilt);
      const drop = new THREE.OctahedronGeometry(1).scale(.047, .102, .047);
      mesh.add(drop.translate(...scallop(.5)), verdigris, surface.gilt);
    }
  }
  mesh.stem(at(nave - 4.19, 9.25, 0), at(nave + 4.19, 9.25, 0), .131, .131, brass, 8, surface.gilt);
  for (const side of sides) {
    const v = side * halfSpan;
    mesh.box(at(nave, 6.24, v), [10.64, .27, .35], shell, surface.stone, -crossing.angle);
    mesh.box(at(nave, 6.235, v), [10.68, .088, .37], jade, surface.stone, -crossing.angle);
    mesh.box(at(nave, 6.37, v), [10.71, .053, .41], brass, surface.gilt, -crossing.angle);
    for (const u of ribs) {
      mesh.stem(at(u, 3.8, v), at(u, 6.41, v), .19, .124, shell, 8, surface.stone);
      mesh.stem(at(u, 5.88, v), at(u, 6.14, v), .144, .27, pearl, 8, surface.stone);
      mesh.stem(at(u, 6.035, v), at(u, 6.105, v), .24, .271, brass, 8, surface.gilt);
      const rafters = courses.slice(2).map(([length, width, y]) =>
        at(nave + (u - nave) * length / courses[2][0], y - .122, side * width));
      rib([at(u, 6.29, v), ...rafters], .078, copper);
    }
    for (const u of [ribs[0], ribs[3]]) spire(mesh, u, 6.06, v, .54, 3.01);
  }
  spire(mesh, nave, 8.12, 0, 1.33, 5.68);
}

function orbit(mesh: VistaMesh, p: Vec3, radius: number, width: number, tilt = 0, turn = 0) {
  const g = new THREE.TorusGeometry(radius, width, 6, 48).rotateX(tilt).rotateZ(turn).rotateY(front);
  mesh.add(g.translate(...p), brass, surface.gilt);
}

export function addArmillary(parent: THREE.Group, material: THREE.ShaderMaterial) {
  const mesh = new VistaMesh();
  const y = 5.45, pole = (h: number) => at(nave, h, 0);
  mesh.stem(pole(y - 1.5), pole(9.24), .03, .023, brass, 7, surface.gilt);
  jewel(mesh, pole(y), .41, .82);
  jewel(mesh, pole(y - 1.50), .093, .206);
  orbit(mesh, pole(y), 1.28, .056);
  orbit(mesh, pole(y), 1.43, .038, 1.15, .47);
  orbit(mesh, pole(y), 1.44, .032, -.94, -.60);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    jewel(mesh, at(nave, y + 1.28 * Math.cos(a), 1.28 * Math.sin(a)), .077, .1);
  }
  const mount = new THREE.Group();
  const [x, , z] = pole(0);
  mesh.finish(mount, 'Starfall / suspended armillary', material).translate(-x, 0, -z);
  mount.position.set(x, 0, z);
  parent.add(mount);
  return (seconds: number) => { mount.rotation.y = .24 * seconds; };
}

function starDial(mesh: VistaMesh) {
  const { u, width, length, top, bottom } = dial, cy = top + 1.5;
  const stone = (y: number, h: number, inset: number, tint: number, style = surface.stone) =>
    mesh.box(at(u, y, 0), [length - inset, h, width - inset], tint, style, -crossing.angle);
  stone(bottom + .10, .2, 0, shell);
  stone(bottom + .39, .38, .095, jade);
  stone(top - .165, .104, .047, brass, surface.gilt);
  stone(top - .058, .118, 0, pearl);
  const plaque = new THREE.OctahedronGeometry(1).scale(.87, .146, .038).rotateY(front);
  mesh.add(plaque.translate(...at(u - length / 2 + .045, bottom + .39, 0)), brass, surface.gilt);
  jewel(mesh, at(u - length / 2, bottom + .39, 0), .071, .084);
  const center = at(u, cy, 0);
  orbit(mesh, center, 1.48, .061);
  orbit(mesh, center, 1.245, .025);
  orbit(mesh, center, .474, .042);
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8, r = i % 2 ? .90 : 1.33;
    const point = (radius: number) => at(u, cy + radius * Math.sin(angle), radius * Math.cos(angle));
    const ray = new THREE.OctahedronGeometry(1).scale(r / 2, .102, .115).rotateZ(angle).rotateY(front);
    mesh.add(ray.translate(...point(r / 2 + .157)), i % 2 ? verdigris : brass, surface.gilt);
    jewel(mesh, point(1.366), .101, .117);
  }
  jewel(mesh, center, .344, .522);
  for (const side of sides) {
    const p = (r: number, h: number) => at(u, top + h, side * r);
    tendril(mesh, [p(1.45, 0), p(.4, 1.4), p(2.66, 1.96), p(.86, 3.9)], .106, pearl, surface.stone);
    tendril(mesh, [p(1.2, 0), p(.1, 1.3), p(2.55, 2.46), p(.86, 3.9)], .038, brass, surface.gilt);
    jewel(mesh, p(.86, 3.9), .119, .24);
  }
}

export function buildArchitecture(mesh: VistaMesh) {
  for (const pier of columns) column(mesh, pier);
  for (const [i, pier] of threshold.slice(1).entries()) arch(mesh, threshold[i], pier, i === 1 ? 3.95 : 1.95);
  for (const [i, pier] of arbor.slice(1).entries()) arch(mesh, arbor[i], pier, 2.48);
  for (const { u, v, top } of [...threshold, ...arbor]) spire(mesh, u, top - .07, v, .368, 1.56);
  for (const aisle of aisles) {
    for (let i = 1; i < aisle.length; i++) arch(mesh, aisle[i - 1], aisle[i], 2.24);
  }
  for (let i = 0; i < ribs.length; i++)
    arch(mesh, aisles[0][i], aisles[1][i], i === 0 || i === ribs.length - 1 ? 3.53 : 4.78);
  canopy(mesh);
  starDial(mesh);
  for (const light of lanterns) lantern(mesh, light);
}
