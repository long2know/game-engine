import { MathUtils } from 'three';
import type { Vec2, Vec3 } from '../../scene';
import { bridgeLantern, bridgePortal } from './heritage-bridge-gate';
import { abutment, bridgeApron, bridgeTreads, crossing, endWalls, frame, landings, quay, rails } from './heritage-gardens';
import { waterline } from './heritage-vista-materials';
import { surface, VistaMesh } from './heritage-vista-mesh';

export { addBridgeGate } from './heritage-bridge-gate';

const travertine = [0xbb9f79, 0xcbb38f, 0xd1bb97, 0xb69b77, 0xc4aa83];
const iron = 0x4d5650;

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
  const box = (u: number, y: number, v: number, size: Vec3, tint: number, style = surface.stone) =>
    mesh.box(place(u, y, v), size, tint, style, -b.angle);
  const count = 31;
  const ring = (t: number, w: number, h: number): Vec2 => [w * Math.cos(t), b.spring + h * Math.sin(t)];
  for (let i = 0; i < count; i++) {
    const p0 = Math.PI * i / count + .0015, p1 = Math.PI * (i + 1) / count - .0015;
    const key = i === (count - 1) / 2;
    const outer = (t: number) => ring(t, b.span + .36, b.rise + (key ? .34 : .26));
    const half = b.halfWidth + (key ? .094 : .036);
    block(mesh, place, [
      ring(p0, b.span, b.rise), outer(p0), outer(p1), ring(p1, b.span, b.rise),
    ], -half, half, travertine[key ? 2 : (i * 3) % travertine.length], surface.stone);
  }
  for (const side of [-1, 1]) {
    const boss = (d: number) => place(0, b.spring + b.rise + .155, side * (b.halfWidth + d));
    mesh.stem(boss(.09), boss(.126), .135, .119, 0x36534f, 12);
    mesh.stem(boss(.126), boss(.158), .102, .043, 0xe0b464, 8, surface.gilt);
  }

  for (const { start, half, top } of bridgeApron) {
    box((start - b.length) / 2, top / 2 - .03, 0, [-b.length - start, top + .06, 2 * half], travertine[1]);
    box(start, top - .035, 0, [.047, .058, 2 * half + .04], travertine[2]);
  }

  // Back the joints between arch stones, keeping the whole underside clear of the water.
  const soffit = (u: number) => b.spring + (b.rise + .095) * Math.sqrt(1 - (u / (b.span + .08)) ** 2);
  const toe = waterline - .25;
  const baluster: Vec2[] = [[.097, .18], [.098, .31], [.068, .333], [.052, .408], [.084, .504],
    [.081, .573], [.048, .687], [.046, .811], [.091, .864], [.092, 1.02]];
  for (const [i, { start, end, top }] of bridgeTreads.entries()) {
    const mid = (start + end) / 2, length = end - start, bed = top - .16;
    const left = MathUtils.clamp(start, -b.span, b.span), right = MathUtils.clamp(end, -b.span, b.span);
    if (left < right) {
      block(mesh, place, [[left, soffit(left)], [right, soffit(right)], [right, bed], [left, bed]],
        -b.halfWidth, b.halfWidth, 0xaa906e, surface.courses);
    }
    for (const [a, c] of [[start, Math.min(end, -b.span)], [Math.max(start, b.span), end]]) {
      if (c > a) box((a + c) / 2, (bed + toe) / 2, 0, [c - a, bed - toe, 2 * b.halfWidth],
        0xad9476, surface.courses);
    }
    if (start < abutment.end) {
      const stop = Math.min(end, abutment.end);
      box((start + stop) / 2, (bed + toe) / 2, b.rail, [stop - start, bed - toe, .215],
        travertine[3], surface.courses);
    }

    box(mid, top - .086, 0, [length, .148, 2 * b.rail], travertine[3]);
    const rows = Math.ceil(length / .61);
    for (let j = 0; j < rows; j++) {
      const u = start + (j + .5) * length / rows, joint = (i + j) % 2 ? .29 : -.29;
      for (const [a, c] of [[-1.05, joint], [joint, 1.05]]) {
        box(u, top - .026, (a + c) / 2, [length / rows - .012, .052, c - a - .011],
          travertine[(i + 2 * j + (a < -1 ? 1 : 3)) % travertine.length], surface.flag);
      }
    }
    if (mid !== 0 && end < b.length)
      box(mid < 0 ? start : end, top - .041, 0, [.052, .072, 2.08], travertine[2]);

    // A continuous sloping balustrade straddles the hard edges of the stair profile.
    const y0 = (top + (bridgeTreads[i - 1]?.top ?? top)) / 2;
    const y1 = (top + (bridgeTreads[i + 1]?.top ?? top)) / 2;
    const n = Math.max(1, Math.round(length / .37));
    for (const side of [-1, 1]) {
      const v = side * b.rail;
      const course = (lo: number, hi: number, half: number, tint: number) =>
        block(mesh, place, [[start, y0 + lo], [end, y1 + lo], [end, y1 + hi], [start, y0 + hi]],
          v - half, v + half, tint, surface.stone);
      course(-.245, .198, .122, travertine[i % travertine.length]);
      course(.198, .252, .145, travertine[2]);
      course(.923, .974, .114, travertine[3]);
      course(.974, 1.092, .14, travertine[1]);
      for (let j = 0; j < n; j++) {
        const t = (j + .5) / n, u = start + t * length, y = MathUtils.lerp(y0, y1, t);
        if (u < b.gate + .3) continue;
        const crown = Math.abs(u) < .01;
        if (crown || (i % 5 === 2 && !j)) {
          box(u, y + .603, v, [.241, 1.04, .238], travertine[0]);
          box(u, y + 1.124, v, [.296, .092, .299], travertine[2]);
          if (crown) bridgeLantern(mesh, u, y + 1.17, v);
        } else mesh.lathe(place(u, y, v), baluster, travertine[(i + j) % travertine.length], surface.stone, 8);
      }
    }
  }
  bridgePortal(mesh);
}

export function gardenEdges(mesh: VistaMesh) {
  for (const panels of rails) for (const [i, { length, point, angle }] of panels.entries()) {
    const box = (s: number, y: number, size: Vec3, tint = iron) =>
      mesh.box(point(s, y, 0), size, tint, surface.plain, -angle);
    const post = (s: number) => {
      box(s, .818, [.082, 1.017, .082]);
      box(s, .407, [.147, .176, .147]);
      box(s, .496, [.16, .028, .16], 0x88744d);
      box(s, quay.rail, [.128, .06, .128], 0xa48e60);
    };
    if (!i) post(-length / 2);
    post(length / 2);
    for (const h of [.475, 1.112, quay.rail - .036]) box(0, h, [length, .043, .055]);
    box(0, quay.rail - .007, [length, .018, .074], 0x98774f);
    const count = Math.ceil(length / .23);
    for (let j = 1; j < count; j++) {
      const s = length * (j / count - .5);
      box(s, .876, [.023, .812, .023]);
      if (j % 2) box(s, 1.197, [.053, .058, .053], 0xa88c58);
    }
  }
  for (const { length, point, angle } of endWalls) {
    const stone = (u: number, y: number, size: Vec3, tint: number, finish = surface.stone) =>
      mesh.box(point(u, y, 0), size, tint, finish, -angle);
    stone(0, 1.22, [length, 2.58, .31], 0xb39d7c, surface.courses);
    stone(0, .18, [length, .41, .405], travertine[3]);
    stone(0, .417, [length, .081, .45], travertine[1]);
    stone(0, 2.54, [length, .16, .405], travertine[2]);
    const bays = Math.ceil(length / 3);
    for (let i = 0; i <= bays; i++) {
      const s = length * (i / bays - .5);
      stone(s, 1.29, [.327, 2.63, .42], travertine[0]);
      stone(s, .234, [.43, .51, .48], travertine[3]);
      stone(s, 2.63, [.47, .15, .50], travertine[2]);
      stone(s, 2.73, [.39, .071, .42], travertine[1]);
    }
  }
  for (const { x, z, angle, width, run } of landings)
    stairs(mesh, x, z, .002, quay.lip / 2, angle, width, run, 2);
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
