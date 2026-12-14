import { MathUtils } from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { crossing, waterline } from './heritage-vista-materials';
import { surface, VistaMesh } from './heritage-vista-mesh';

const travertine = [0xbb9f79, 0xcbb38f, 0xd1bb97, 0xb69b77, 0xc4aa83];
const iron = 0x4d5650;

function frame(x: number, z: number, angle: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return (u: number, y: number, v: number): Vec3 => [x + c * u - s * v, y, z + s * u + c * v];
}

function block(mesh: VistaMesh, place: ReturnType<typeof frame>, profile: Vec2[],
  near: number, far: number, tint: number, finish: number, edges = true) {
  const low = profile.map(([x, y]) => place(x, y, near));
  const high = profile.map(([x, y]) => place(x, y, far));
  mesh.face(high, tint, finish);
  mesh.face([...low].reverse(), tint, finish);
  if (!edges) return;
  for (let i = 0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    mesh.face([low[i], low[j], high[j], high[i]], tint, finish);
  }
}

export function bridge(mesh: VistaMesh) {
  const b = crossing, place = frame(b.x, b.z, b.angle);
  const height = (u: number) => b.crown - b.fall * (Math.abs(u) / b.length) ** 1.72;
  const span = b.span + .42, outerRise = b.rise + .31, count = 24;
  for (let i = 0; i < count; i++) {
    const t0 = Math.PI * i / count, t1 = Math.PI * (i + 1) / count;
    const a = span * Math.cos(t0), c = span * Math.cos(t1);
    const ya = b.spring + outerRise * Math.sin(t0), yc = b.spring + outerRise * Math.sin(t1);
    block(mesh, place, [[c, yc], [a, ya], [a, height(a)], [c, height(c)]],
      -b.halfWidth, b.halfWidth, 0xad9476, surface.courses, false);

    const p0 = t0 + .003, p1 = t1 - .003;
    const ring = (theta: number, w: number, h: number): Vec2 => [w * Math.cos(theta), b.spring + h * Math.sin(theta)];
    const boss = i === count / 2 || i === count / 2 - 1 ? .105 : .026;
    block(mesh, place, [
      ring(p0, b.span, b.rise), ring(p0, span, outerRise),
      ring(p1, span, outerRise), ring(p1, b.span, b.rise),
    ], -b.halfWidth - boss, b.halfWidth + boss, travertine[(i * 3) % travertine.length], surface.stone);
  }
  for (const sign of [-1, 1]) {
    const [a, c] = sign < 0 ? [-b.length, -span] : [span, b.length];
    block(mesh, place, [[a, waterline - .21], [c, waterline - .21], [c, height(c)], [a, height(a)]],
      -b.halfWidth, b.halfWidth, 0xb49b7b, surface.courses);
    const u = sign * (span + .48);
    for (const side of [-1, 1]) {
      mesh.box(place(u, .47, side * (b.halfWidth + .05)), [.7, 1.86, .46], travertine[0], surface.courses, -b.angle);
      mesh.box(place(u, 1.43, side * (b.halfWidth + .05)), [.79, .145, .55], travertine[2], surface.stone, -b.angle);
    }
  }
  const cells = 28, rail = .59;
  for (let i = 0; i < cells; i++) {
    const a = -b.length + 2 * b.length * i / cells, c = -b.length + 2 * b.length * (i + 1) / cells;
    const topA = height(a), topC = height(c);
    block(mesh, place, [[a, topA - .085], [c, topC - .085], [c, topC + .06], [a, topA + .06]],
      -b.halfWidth - .10, b.halfWidth + .10, travertine[i % travertine.length], surface.stone);
    for (const side of [-1, 1]) {
      const outside = side * (b.halfWidth + .006), inside = side * (b.halfWidth - .18);
      block(mesh, place, [[a, topA + .06], [c, topC + .06], [c, topC + .16], [a, topA + .16]],
        Math.min(outside, inside), Math.max(outside, inside), travertine[3], surface.stone, false);
      const u = .5 * (a + c), y = height(u);
      const column = i % 4 === 0 || i === cells - 1;
      const width = column ? .22 : .092;
      mesh.stem(place(u, y + .14, inside), place(u, y + rail, inside), width, width * .73,
        travertine[(i + 1) % travertine.length], column ? 4 : 7, surface.stone);
      block(mesh, place, [[a, topA + rail - .042], [c, topC + rail - .042],
        [c, topC + rail + .061], [a, topA + rail + .061]],
      inside - .13, inside + .13, travertine[2], surface.stone);
    }
  }
  for (const side of [-1, 1]) {
    const base = place(0, b.crown - .13, side * (b.halfWidth + .105));
    const top = place(0, b.crown - .13, side * (b.halfWidth + .153));
    mesh.stem(base, top, .153, .132, 0x595d4f, 10);
    mesh.stem(top, place(0, b.crown - .13, side * (b.halfWidth + .162)), .065, .065, 0xc2a675, 4);
  }
}

type Pavilion = {
  x: number; z: number; y: number; angle: number; width: number; depth: number; cupola: boolean;
};

export function pavilion(mesh: VistaMesh, { x, z, y, angle, width, depth, cupola }: Pavilion) {
  const place = frame(x, z, angle);
  const eave = y + (cupola ? 3.19 : 2.71), front = -depth * .5, rear = -front;
  const opening = width / 3, radius = opening * .345, ring = .177, spring = eave - .997;
  const wallTint = cupola ? 0xb7a286 : 0xb09572;
  const box = (u: number, h: number, v: number, dimensions: Vec3, tint: number, style = surface.stone) =>
    mesh.box(place(u, h, v), dimensions, tint, style, -angle);

  box(0, y - .12, 0, [width + .34, .27, depth + .48], travertine[3]);
  box(0, y + .04, 0, [width + .48, .10, depth + .60], travertine[1]);
  box(0, (eave + y) * .5, rear - .06, [width, eave - y, .21], wallTint, surface.courses);
  for (const side of [-1, 1]) {
    box(side * (width * .5 - .115), (eave + y) * .5, 0, [.23, eave - y, depth], wallTint, surface.courses);
  }
  for (let i = 0; i <= 3; i++) {
    const u = (i - 1.5) * opening;
    const pier = opening - 2 * radius;
    box(u, (spring + y) * .5, front, [pier, spring - y, .43], wallTint, surface.courses);
    box(u, y + .14, front, [pier + .12, .23, .51], travertine[i]);
    box(u, spring - .079, front, [pier + .10, .125, .53], travertine[2]);
    box(u, (spring + eave) * .5, front,
      [Math.max(.09, pier - 2 * ring), eave - spring, .402], wallTint, surface.courses);
    box(u, (eave + y) * .5, rear + .085, [.105, eave - y, .12], travertine[3]);
  }
  for (let i = -1; i <= 1; i++) {
    const u = i * opening;
    for (let j = 0; j < 11; j++) {
      const a = j * Math.PI / 11, b = (j + 1) * Math.PI / 11;
      const pt = (r: number, t: number): Vec2 => [u + r * Math.cos(t), spring + r * Math.sin(t)];
      const hi = radius + ring;
      const left = pt(hi, b), right = pt(hi, a);
      block(mesh, place, [left, right, [right[0], eave], [left[0], eave]],
        front - .195, front + .195, wallTint, surface.courses, false);
      block(mesh, place, [pt(radius, a + .010), pt(hi, a + .010), pt(hi, b - .010), pt(radius, b - .010)],
        front - .246 - (j === 5 ? .058 : 0), front + .195, travertine[(j * 3 + 1) % travertine.length], surface.stone);
    }
    box(u, y + .88, rear - .181, [radius * 1.59, 1.68, .055], cupola ? 0x4b625b : 0x665a4d);
    for (const d of [-.61, -.32, 0, .32, .61]) {
      box(u + radius * d, y + .88, rear - .215, [.027, 1.67, .027], cupola ? 0x6a8275 : 0x837161);
    }
    if (i !== 0 || !cupola) {
      box(u, y + .72, front + .22, [.054, 1.20, .061], iron);
      box(u, y + 1.29, front + .22, [1.73 * radius, .042, .059], iron);
      for (const d of [-.70, -.35, .35, .70]) box(u + radius * d, y + .72, front + .22, [.034, 1.20, .045], iron);
    }
  }
  box(0, eave, 0, [width + .47, .24, depth + .48], travertine[2]);
  box(0, eave + .132, 0, [width + .57, .086, depth + .55], travertine[1]);

  const side = width * .5 + .31, rim = rear + .32, ridge = side * .72;
  const roofBase = eave + .19, roofTop = roofBase + (cupola ? .62 : .95);
  const a = place(-side, roofBase, -rim), b = place(side, roofBase, -rim);
  const c = place(side, roofBase, rim), d = place(-side, roofBase, rim);
  const p = place(-ridge, roofTop, 0), q = place(ridge, roofTop, 0);
  const roofTint = cupola ? 0x698078 : 0xa3694d, roofStyle = cupola ? surface.plain : surface.clay;
  mesh.face([a, p, q, b], roofTint, roofStyle);
  mesh.face([c, q, p, d], roofTint, roofStyle);
  mesh.face([b, q, c], roofTint, roofStyle);
  mesh.face([d, p, a], roofTint, roofStyle);
  mesh.stem(p, q, .072, .072, cupola ? 0x87908a : 0xbb8465, 8);
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, u = MathUtils.lerp(-ridge, ridge, t), v = MathUtils.lerp(-side, side, t);
    for (const s of [-1, 1]) mesh.stem(place(v, roofBase + .022, s * rim), place(u, roofTop + .021, 0),
      .026, .019, cupola ? 0x84938a : 0xbc8463, 5);
  }
  if (cupola) {
    const tower = roofTop - .13;
    mesh.lathe(place(0, tower, 0), [[.87, 0], [.87, .21], [.71, .24], [.71, .64], [.87, .70], [.87, .80]],
      travertine[1]);
    mesh.lathe(place(0, tower + .79, 0), [[.91, 0], [.92, .08], [.87, .26], [.75, .48],
      [.56, .65], [.33, .77], [.12, .87], [.0, .93]], 0x5d7974);
    for (let i = 0; i < 10; i++) {
      const t = i * Math.PI * .2;
      const cx = Math.cos(t), cz = Math.sin(t);
      for (const [r0, y0, r1, y1] of [[.88, .97, .76, 1.25], [.76, 1.25, .48, 1.49], [.48, 1.49, .15, 1.67]]) {
        mesh.stem(place(cx * r0, tower + y0, cz * r0), place(cx * r1, tower + y1, cz * r1), .019, .017, 0x84978b, 5);
      }
    }
    mesh.lathe(place(0, tower + 1.63, 0), [[.115, 0], [.107, .24], [.058, .29], [0, .47]], 0x8c7d57, surface.plain, 10);
  } else {
    box(side * .5, roofTop - .09, .56, [.57, 1.03, .57], wallTint, surface.courses);
    box(side * .5, roofTop + .44, .56, [.70, .12, .70], travertine[1]);
    box(side * .5, roofTop + .55, .56, [.32, .14, .35], 0x845d49);
  }
}

export function bench(mesh: VistaMesh, x: number, y: number, z: number, angle: number, length = 1.6) {
  const place = frame(x, z, angle);
  for (const u of [-.33 * length, .33 * length]) {
    mesh.box(place(u, y + .049, 0), [.29, .095, .55], travertine[0], surface.stone, -angle);
    mesh.box(place(u, y + .227, 0), [.207, .31, .362], travertine[3], surface.stone, -angle);
    mesh.box(place(u, y + .39, 0), [.277, .12, .50], travertine[1], surface.stone, -angle);
  }
  mesh.box(place(0, y + .489, 0), [length, .13, .57], travertine[2], surface.stone, -angle);
  mesh.box(place(0, y + .554, 0), [length - .09, .045, .483], travertine[1], surface.stone, -angle);
}

export function urn(mesh: VistaMesh, x: number, y: number, z: number, r: number, tint: number) {
  const profile: Vec2[] = [[0, 0], [.68, 0], [.70, .13], [.49, .21], [.55, .29], [.87, .43],
    [1, .77], [.95, 1.07], [.76, 1.26], [.78, 1.35], [.91, 1.38], [.90, 1.51], [.72, 1.52], [.70, 1.34]];
  mesh.lathe([x, y, z], profile.map(([a, b]) => [a * r, b * r]), tint, surface.stone);
  mesh.stem([x, y + 1.28 * r, z], [x, y + 1.39 * r, z], .69 * r, .69 * r, 0x594337, 14);
}

export function stairs(mesh: VistaMesh, x: number, z: number, low: number, rise: number, angle: number,
  width: number, run: number, steps: number) {
  const place = frame(x, z, angle);
  for (let i = 0; i < steps; i++) {
    const step = (i + .5) * run / steps, y = low + (i + 1) * rise / steps;
    mesh.box(place(step, (y + low) * .5 - .04, 0), [run / steps, y - low + .08, width],
      travertine[i % travertine.length], surface.stone, -angle);
    mesh.box(place(step - run / steps * .45, y - .012, 0), [.087, .069, width + .073],
      travertine[2], surface.stone, -angle);
  }
}
