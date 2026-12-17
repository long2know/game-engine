import * as THREE from 'three';
import type { Vec3 } from '../../../../scene';
import { half, sheet, turn } from '../../basilica-masonry';
import { sides } from '../../piazza-stone';
import { amber, Batch, type Car, iron, ivory, red, seal, silver, steel, windowFrame } from './coach-build';
import { tile } from './coach-paint';

const { cos, sin, PI } = Math;
const { lerp, smoothstep } = THREE.MathUtils;

function lower(c: Car, s: number, from: number, to: number) {
  const { body, belt, w, sill, floor, high } = c, length = to - from;
  const panel = (a: number, b: number) => {
    body.box(c.enamel, [s * (w - .04), (belt + sill) / 2, (a + b) / 2], [.08, belt - sill, b - a]);
    body.box(ivory, [s * (w - .091), (belt + floor) / 2, (a + b) / 2], [.022, c.waist, b - a]);
    body.box(iron, [s * (w - .106), floor + .063, (a + b) / 2], [.016, .126, b - a]);
    if (!high) return;
    body.box(iron, [s * w, sill + .04, (a + b) / 2], [.008, .022, b - a]);
    body.box(steel, [s * (w - .103), floor + .144, (a + b) / 2], [.012, .013, b - a]);
    const n = Math.ceil((b - a) / 1.74);
    for (let i = 1; i < n; i++) {
      const z = lerp(a, b, i / n);
      body.box(iron, [s * w, (sill + belt) / 2, z], [.003, belt - sill - .08, .008]);
      body.box(steel, [s * (w - .104), floor + .47, z], [.011, .64, .012]);
      for (const y of [sill + .103, belt - .102])
        body.add(tile.white, new THREE.CircleGeometry(.009, 6).rotateY(s * half), [s * (w + .005), y, z + .024], steel);
    }
  };
  let start = from;
  if (c.bus) for (const axle of c.axles) {
    if (axle < from || axle > to) continue;
    const r = .545, n = high ? 18 : 10;
    panel(start, axle - r);
    start = axle + r;
    body.add(tile.white, sheet(n, 1, (u, v) =>
      [s * w, lerp(c.radius + r * sin(PI * u), belt, v), axle - r * cos(PI * u)]), [0, 0, 0], c.enamel);
    body.add(tile.white, sheet(n, 2, (u, v) => {
      const radius = v === 1 ? r + .029 : r;
      return [s * (w + (v ? .004 : -.36)), c.radius + radius * sin(PI * u), axle - radius * cos(PI * u)];
    }), [0, 0, 0], iron);
    body.box(iron, [s * .8, .68, axle], [.052, .78, 1.12]);
    body.box(iron, [s * .973, 1.05, axle], [.4, .05, 1.12]);
    for (const d of sides) body.box(iron, [s * .973, .68, axle + d * .55], [.4, .78, .035]);
  }
  panel(start, to);
  if (c.express) {
    // Two rising ribbons echo the sweep of the cab rather than a flat decal.
    for (const [dy, h, colour] of [[.09, .045, red], [.17, .192, c.stripe]]) {
      body.add(tile.white, sheet(12, 1, (u, v) => {
        const z = lerp(from, to, u);
        return [s * (w + .003), floor + dy + v * h + .38 * smoothstep(-z, 3, 8), z];
      }), [0, 0, 0], colour);
    }
  } else {
    const h = c.bus ? .04 : .205;
    body.box(c.stripe, [s * w, belt - h / 2 - .029, (from + to) / 2], [.009, h, length]);
    if (high && !c.bus) for (let i = 0; i < 4; i++)
      body.box(steel, [s * w, floor + .014 + i * .058, (from + to) / 2], [.009, .016, length]);
  }
}

function flank(c: Car, s: number) {
  const { body, panes, lights, high, w, floor, belt, start, end, leaf } = c;
  const top = floor + 2.07, x = s * w;
  body.box(c.bus ? ivory : c.enamel, [s * (w - .06), top + .12, (start + end) / 2], [.12, .24, end - start]);
  body.box(seal, [x, top + .029, (start + end) / 2], [.008, .058, end - start]);
  function bay(a: number, b: number) {
    const n = Math.max(1, Math.round((b - a) / (c.express ? 1.91 : 1.64))), span = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const z = a + (i + .5) * span;
      windowFrame(body, panes, s, [x, (belt + top) / 2, z], span, top - belt, c.express ? .097 : .059, high);
      if (c.express) body.box(c.enamel, [x, (belt + top) / 2, z - span / 2 + .027], [.01, top - belt, .054]);
      if (high && c.bus) {
        body.box(iron, [s * (w - .023), top - .229, z], [.028, .024, span - .065]);
        body.box(steel, [s * (w - .043), top - .206, z], [.02, .03, .125]);
      }
    }
  }
  const doors = c.bus && s < 0 ? [] : c.doors;
  function wall(from: number, to: number) {
    lower(c, s, from, to);
    if (from < c.partition && c.partition < to) {
      bay(from, c.partition); bay(c.partition, to);
    } else bay(from, to);
  }
  let from = start;
  for (const z of doors) {
    wall(from, z - leaf);
    for (const d of sides) {
      const jamb = z + d * (leaf + .032);
      body.box(iron, [s * (w - .056), floor + 1.035, jamb], [.118, 2.07, .064]);
      body.box(amber, [s * (w - .119), floor + .992, jamb], [.012, .54, .028]);
    }
    body.box(steel, [s * (w - .083), floor - .036, z], [.169, .072, 2 * leaf]);
    body.box(amber, [s * (w - .15), floor + .004, z], [.084, .008, 2 * leaf]);
    if (high) {
      for (let j = 0; j < 5; j++) body.box(iron, [s * (w - .016 - .018 * j), floor + .0006, z],
        [.007, .002, 2 * leaf - .019]);
      for (let j = -3; j <= 3; j++) body.add(tile.white, new THREE.CircleGeometry(.008, 6).rotateX(-half),
        [s * (w - .049), floor + .002, z + .28 * leaf * j], silver);
    }
    lights.plate(tile.route, [s * (w - .124), top + .068, z], [1.351, .133], -s * half);
    lights.box(0xffb030, [x, top + .133, z], [.015, .045, .178]);
    from = z + leaf;
  }
  wall(from, end);
  const label = c.bus ? -1.47 : -2.77, level = c.express ? .628 : .38;
  body.plate(tile.name, [x + s * .008, floor + level, label], [c.bus ? 1.32 : 1.96, c.bus ? .205 : .285], s * half);
  body.plate(tile.number, [x + s * .008, floor + level, 1.35], [.54, .15], s * half);
  lights.plate(tile.display, [x + s * .009, top + .14, -2.68], [1.47, .182], s * half);
  if (!c.bus) return;
  body.plate(tile.vents, [x + s * .008, .704, 5.338], [.565, .61], s * half);
  for (const z of [-5.44, -2.1, 2.1, 5.39]) lights.box(0xff932a, [x, .414, z], [.012, .045, .107]);
}

function roofRise(c: Car, q: number) {
  return c.crown * Math.sqrt(1 - q ** 6);
}

// The lower shells, glass, destination board and lamps all follow one bowed
// end pressing. The express has a much longer taper than the upright city cab.
function cabEnd(c: Car, d: number, signals: Batch) {
  const { bus, express, body, panes, lights, w, floor, eave, sill, high } = c;
  const edge = d < 0 ? c.start : c.end, rear = d > 0, n = high ? 24 : 12;
  const width = bus ? .895 : express ? .754 : .826, top = floor + 1.96;
  const waist = (q: number) => floor + (bus ? rear ? 1.03 : .569 : express ? 1.076 : .861)
    + (bus && !rear ? .213 : .125) * q * q;
  function at(q: number, y: number, lift = 0): Vec3 {
    const rake = Math.max(0, (y - sill - .3) / (eave - sill - .3));
    const run = 1 - (bus ? .23 : express ? .73 : .45) * rake * rake - .08 * Math.max(0, 1 - (y - sill) / .26);
    return [q * w, y, edge + d * (lift + c.nose * run * Math.sqrt(1 - Math.abs(q) ** (bus ? 7 : express ? 2 : 4)))];
  }
  function band(a: number, b: number, low: (q: number) => number, hi: (q: number) => number,
    lift = 0, count = n) {
    return sheet(count, 1, (u, v) => {
      const q = lerp(a, b, d > 0 ? u : 1 - u);
      return at(q, v ? hi(q) : low(q), lift);
    });
  }
  const black = (q: number) => waist(q) - .066;
  for (const [a, b, count] of [[-1, -width, n / 4], [-width, width, n], [width, 1, n / 4]]) {
    const middle = a === -width;
    body.add(tile.white, band(a, b, () => sill, () => sill + .135, 0, count), [0, 0, 0], iron);
    body.add(tile.white, band(a, b, () => sill + .135, black, 0, count), [0, 0, 0], c.enamel);
    body.add(tile.white, band(a, b, black, waist, 0, count), [0, 0, 0], bus ? seal : c.stripe);
    const screen = band(a, b, waist, () => top, 0, count);
    if (middle) panes.add(tile.glass, screen);
    else body.add(tile.white, screen, [0, 0, 0], seal);
    body.add(tile.white, band(a, b, () => top, () => eave, 0, count), [0, 0, 0], seal);
    body.add(tile.white, sheet(count, high ? 5 : 3, (u, v) => {
      const q = lerp(a, b, u), [x, , z] = at(q, eave);
      return [x, eave + roofRise(c, q) * sin(v * half), lerp(edge, z, cos(v * half))];
    }), [0, 0, 0], silver);
    body.add(tile.white, sheet(count, 1, (u, v) => {
      const q = lerp(a, b, u), [x, , z] = at(q, sill);
      return [x, sill, v ? edge : z];
    }), [0, 0, 0], iron);
  }
  lights.add(tile.display, band(-.675, .675, () => top + .035, () => eave - .058, .018));
  if (rear) body.add(tile.vents, band(-.619, .619, () => sill + .36, () => waist(0) - .128, .023));
  if (bus) body.add(tile.number, band(-.211, .211, () => sill + .136, () => sill + .287, .015));
  else {
    body.add(tile.white, band(-.84, .84, () => sill + .17, q => sill + .315 + .27 * q * q, .018), [0, 0, 0], c.stripe);
    body.box(iron, at(0, sill + .041, -.068), [.48, .21, .168]);
    body.box(seal, at(0, sill + .032, .015), [.232, .116, .05]);
  }
  for (const s of sides) {
    const y = (q: number) => sill + (bus ? .285 : .474) + .174 * q * q;
    const lamp = (l: number, r: number, dy: number, h: number, lift: number) =>
      band(s * l, s * r, q => y(q) + dy, q => y(q) + dy + h, lift, high ? 8 : 4);
    body.add(tile.white, lamp(.51, .867, -.038, .199, .031), [0, 0, 0], seal);
    const lens = lamp(.556, .764, 0, .105, .045);
    if (!bus) signals.add(tile.white, lens.clone().rotateY(PI).translate(0, 0, c.next), [0, 0, 0], 0xff1b13);
    signals.add(tile.white, lens, [0, 0, 0], rear ? 0xff1b13 : 0xfff6d3);
    lights.add(tile.white, lamp(.775, .84, .012, .092, .044), [0, 0, 0], 0xff9216);
    if (rear) continue;
    const blade = (u: number) => at(s * (.065 + u * .61), waist(0) + .15 + u * .172, .038);
    for (let j = 0; j < 4; j++) body.rod(seal, blade(j / 4), blade((j + 1) / 4), .012, 4);
    body.rod(iron, at(.178 * s, waist(0) - .028, .034), blade(.62), .014);
    if (bus) {
      body.rod(iron, at(s * .855, top + .08), [s * 1.177, top, -5.95], .028);
      body.box(seal, [s * 1.177, top - .153, -5.949], [.145, .32, .087]);
      body.box(steel, [s * 1.177, top - .153, -5.902], [.12, .283, .01]);
    }
  }
}

function roof(c: Car) {
  const { body, bus, high, w, start, end, eave } = c, top = eave + c.crown;
  body.add(tile.white, sheet(high ? 32 : 16, 1, (u, v) => {
    const q = sin((u - .5) * PI);
    return [w * q, eave + roofRise(c, q), lerp(start, end, v)];
  }), [0, 0, 0], silver);
  body.box(ivory, [0, eave - .051, (start + end) / 2], [2 * w - .18, .102, end - start]);
  for (const z of bus ? [1.37] : [-3.83, 2.79]) {
    body.box(steel, [0, top + .046, z], [1.78, .186, 2.93]);
    body.box(silver, [0, top + .159, z], [1.701, .086, 2.836]);
    for (const s of sides) {
      body.add(tile.vents, new THREE.PlaneGeometry(2.28, .13).rotateY(s * half), [s * .894, top + .06, z]);
      if (!high) continue;
      body.add(tile.white, new THREE.CylinderGeometry(.325, .325, .021, 24), [0, top + .209, z + s * .662], iron);
      for (let j = 0; j < 8; j++) {
        const a = j * turn / 8;
        body.rod(steel, [0, top + .224, z + s * .662],
          [.318 * cos(a), top + .224, z + s * .662 + .318 * sin(a)], .011, 4);
      }
    }
  }
  if (bus) {
    body.box(steel, [0, top + .015, -3.48], [.71, .113, .936]);
    return;
  }
  const y = top + .12;
  for (const s of sides) {
    const x = s * .435;
    for (const z of [5.71, 7.42]) body.rod(iron, [x, top - .013, z], [x, y, z], .088);
    body.box(steel, [x, y, 6.565], [.084, .081, 2.18]);
    body.rod(iron, [x, y, 7.42], [x, y + .256, 5.96], .038);
    body.rod(red, [x, y + .256, 5.96], [x, y + .529, 7.084], .027);
    body.rod(iron, [x, y + .529, 7.084], [s * .936, y + .415, 7.084], .022);
  }
  body.box(iron, [0, y + .546, 7.084], [1.397, .05, .16]);
}

function gangway(c: Car) {
  const { body, w, end, eave, floor } = c;
  body.add(tile.white, sheet(16, 1, (u, v) =>
    [w * (2 * u - 1), eave + v * roofRise(c, 2 * u - 1), end]), [0, 0, 0], steel);
  body.box(iron, [0, floor - .05, end + .1], [1.328, .1, .20]);
  body.box(iron, [0, eave - .148, end + .055], [2 * w, .296, .29]);
  for (const s of sides) {
    body.box(ivory, [s * (w + .622) / 2, floor + 1, end - .064], [w - .622, 2.02, .128]);
    body.box(seal, [s * .675, floor + 1, end + .1], [.125, 2.03, .2]);
    for (let i = 0; i < 4; i++) body.box(iron, [s * .74, floor + 1, end + .025 + i * .05], [.112, 2.1, .021]);
    body.rod(steel, [s * .595, floor + .02, end], [s * .595, floor + 1.93, end], .031);
  }
}

export function shell(c: Car, signals: Batch) {
  for (const s of sides) flank(c, s);
  roof(c);
  cabEnd(c, -1, signals);
  if (c.bus) cabEnd(c, 1, signals);
  else gangway(c);
}
