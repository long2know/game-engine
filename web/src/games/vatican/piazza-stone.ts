import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import { brush, type Studio } from './art';
import { centre, focus, fontana, portico, squareScale } from './route';

export const up: Vec3 = [0, 1, 0];
export const sides = [-1, 1];
export const obeliskZ = (centre - portico) / squareScale;
export const fountains = { x: fontana / squareScale, z: obeliskZ, r: 3.76 };
// These are two *circles*, not an ellipse. All four files of columns line up
// exactly when viewed from the corresponding stone disc in the pavement.
export const arms = {
  focus: focus / squareScale, z: obeliskZ, radii: [34.2, 36.85, 40.1, 42.75], edge: 44.15,
  start: -1.19, end: 1.395, bays: 34,
};

export function workshop(s: Studio) {
  const m = {
    limestone: s.finish('stone', '#dac6a6'), white: s.finish('marble', '#f0e1c5'),
    pale: s.finish('stone', '#ead6b6'), sand: s.finish('stone', '#bfa588'),
    dusk: s.finish('stone', '#917961'), recess: s.finish('stone', '#65554a'),
    plaster: s.finish('plaster', '#cba781'), rose: s.finish('granite', '#b57762'),
    grey: s.finish('granite', '#85746a'), iron: s.finish('bronze', '#384338'),
    bronze: s.finish('bronze', '#866341'), gold: s.finish('gold', '#ebbb5a'),
    shade: s.finish('glass', '#20242a'), red: s.finish('cloth', '#902c32'),
  };
  return { s, m, b: new DressingBatch() };
}
export type Yard = ReturnType<typeof workshop>;

export function point([x, y, z]: Vec3, yaw: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return (u: number, v: number, d = 0): Vec3 => [x + c * u + s * d, y + v, z - s * u + c * d];
}

export function stem(b: DressingBatch, m: THREE.Material, from: Vec3, to: Vec3,
  r: number, top = r, edges = 6) {
  const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a);
  b.add(m, new THREE.CylinderGeometry(top, r, d.length(), edges, 1, true), a.addScaledVector(d, .5).toArray(),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
}

export function relief(b: DressingBatch, m: THREE.Material, at: Vec3, polygon: Vec2[], depth: number, yaw = 0) {
  const outline = new THREE.Shape(polygon.map(([x, y]) => new THREE.Vector2(x, y)));
  b.add(m, new THREE.ExtrudeGeometry(outline, { bevelEnabled: false, depth }).rotateY(yaw), at);
}

export function plaque(name: string, width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(brush(canvas));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ name, map, roughness: .79, alphaTest: .32 });
  m.userData.noShadow = true;
  return m;
}

export function saint({ b, m }: Yard, at: Vec3, h: number, yaw: number, pose: number) {
  const near = at[1] < 4, detailed = h > 2.2, n = near ? 30 : detailed ? 18 : 8;
  const face = point(at, yaw);
  const p = (x: number, y: number, z: number) => face(x * h, y * h, z * h);
  const lean = .027 * Math.cos(pose * 1.72);
  const stone = pose % 4 ? m.white : m.pale;
  const oval = (x: number, y: number, z: number, w: number, l: number, d: number, detail = 0) =>
    b.add(stone, new THREE.IcosahedronGeometry(1, detail).scale(w * h, l * h, d * h).rotateY(yaw), p(x, y, z));

  // Off-axis sections from the neck to the hem. Pleats spiral across the
  // bent knee and the hem lifts over the forward foot.
  const sections = [
    [.87, lean, 0, .049, .044], [.817, lean, 0, .151, .087], [.68, lean * .3, -.012, .132, .105],
    [.555, -lean, .006, .122, .088], [.42, -lean * 1.4, 0, .141, .101],
    [.27, 0, .025, .148, .113], [.016, .018, 0, .188, .136],
  ];
  const robe = new THREE.CylinderGeometry(1, 1, 1, n, sections.length - 1, true);
  const xyz = robe.getAttribute('position');
  for (const [i, [y, x, z, w, d]] of sections.entries()) for (let j = 0; j <= n; j++) {
    const a = j * 2 * Math.PI / n + Math.PI;
    const fold = 1 + .138 * Math.sin(7 * a + y * 4 + pose) + .087 * Math.sin(3 * a - y * 9);
    const lift = i === sections.length - 1 ? .027 * (1 + Math.cos(a + .7)) : 0;
    xyz.setXYZ(i * (n + 1) + j, h * (x + w * fold * Math.sin(a)), h * (y + lift),
      h * (z + d * fold * Math.cos(a)));
  }
  robe.computeVertexNormals();
  b.add(stone, robe.rotateY(yaw), at);
  oval(lean, .91, .013, .069, .09, .077, near ? 2 : detailed ? 1 : 0);
  if (detailed) {
    oval(lean, .943, -.013, .079, .075, .077);
    oval(lean, .905, .085, .016, .027, .017);
    if (pose % 3) oval(lean, .857, .061, .051, .064, .045, near ? 1 : 0);
    for (const side of sides) oval(side * .068, .038, .079, .046, .048, .103);
    const wrap = new THREE.PlaneGeometry(1, 1, near ? 20 : 8, near ? 12 : 5);
    const pos = wrap.getAttribute('position'), uv = wrap.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i), v = uv.getY(i), a = 3.437 * (u - .5);
      const y = .664 - .169 * u + .171 * v - .092 * Math.sin(Math.PI * u);
      const t = .014 * Math.sin(17.514 * v + 3 * u);
      pos.setXYZ(i, h * ((.152 + t) * Math.sin(a) + lean * (y - .61) * 5),
        h * y, h * ((.128 + t) * Math.cos(a) + .022));
    }
    wrap.computeVertexNormals();
    b.add(stone, wrap.rotateY(yaw), at);
  }
  if (near) {
    for (const side of sides) {
      oval(lean + .026 * side, .933, .082, .023, .009, .012);
      oval(lean + .026 * side, .921, .083, .012, .005, .007);
      oval(lean + .064 * side, .905, .01, .014, .022, .016);
      for (let j = 0; j < 4; j++) {
        oval(lean + side * (.022 + j * .016), .984 - .009 * j ** 2, .046, .026, .029, .023);
        oval(lean + side * (.006 + j * .011), .846 + j * .006, .077 - .006 * j, .017, .039, .024);
      }
    }
    oval(lean, .876, .091, .026, .008, .013);
  }
  for (const side of sides) {
    const blessing = side < 0 && pose % 4 < 2;
    const staff = side > 0 && pose % 3 === 0;
    const ex = side * (blessing ? .222 : .163), ey = blessing ? .734 : .61;
    const elbow = p(ex, ey, .058);
    const hand = p(side * (blessing ? .284 : staff ? .206 : .069), blessing ? .912 : .69, .169);
    stem(b, stone, p(lean + side * .094, .77, 0), elbow, .077 * h, .059 * h, detailed ? 8 : 5);
    stem(b, stone, elbow, hand, .061 * h, .026 * h, detailed ? 8 : 5);
    if (detailed) {
      oval(ex, ey, .058, .062, .068, .063, near ? 1 : 0);
      b.add(stone, new THREE.IcosahedronGeometry(h * .038, near ? 1 : 0), hand);
    }
    if (near && blessing) {
      for (let j = 0; j < 3; j++) oval(-.299 + j * .014, .951 - j * .005, .173, .009, .027, .012);
      oval(-.253, .931, .171, .013, .025, .012);
    }
    if (staff) {
      const material = pose === 0 ? m.bronze : stone;
      b.box(material, p(.206, .593, .169), [h * .027, h * 1.18, h * .029], 0, yaw);
      if (pose % 2 === 0) b.box(material, p(.206, 1.023, .169), [h * .29, h * .027, h * .029], 0, yaw);
    } else if (side > 0 && pose % 2) {
      b.add(stone, new THREE.BoxGeometry(.145 * h, .183 * h, .04 * h).rotateZ(-.3).rotateY(yaw),
        p(.075, .681, .135));
    }
  }
}
