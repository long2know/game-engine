import { MathUtils } from 'three';
import { seed } from '../museums-paint';
import { chest, eyes, head, Pattern, type Point, turn } from './figures-mesh';
import type { Cut } from './figures-portrait';
import surface from './head-forms.json';

const { sin, cos } = Math;
const { lerp, smoothstep } = MathUtils;

function distant(b: Pattern, cut: Cut) {
  const beard = cut === 'beard', soft = cut === 'bun' || cut === 'bob' || cut === 'straw' || cut === 'loose';
  b.loft('skin', [[-.111, .018, .021, -.054, 0, .56], [-.093, soft ? .041 : .051, .066, -.019, 0, .84],
    [-.064, soft ? .053 : .061, .079, -.014], [-.023, .071, .092, -.003],
    [.011, .074, .092, .001, 0, .81], [.05, .075, .088, .003], [.097, .043, .062, .01]], 10, 0, .85);
  b.loft('skin', [[-.044, .011, .014, -.096, 0, .55], [-.034, .015, .012, -.099],
    [.016, .005, .007, -.089]], 5);
  for (const s of [-1, 1]) b.grid(0x37251f, 6, 1, (u, v) => {
    const sun = cut === 'straw', x = s * (.032 + (sun ? .029 : .015) * v * sin(turn * u));
    // Tag the narrow, uncovered eyes, never the opaque sunglasses.
    return [x, .004 + (sun ? .019 : .005) * v * cos(turn * u), -.105 + 6 * x * x,
      1, sun ? undefined : [x - .032 * s, -1]];
  });
  if (beard) b.loft('hair', [[-.113, .026, .034, -.045], [-.07, .063, .084, -.014]], 10);
}

// Shape the planes before computing normals, so the cheek and jaw turn
// through the light in profile too. Measurements here are millimetres.
function planes(cut: Cut) {
  const model = cut === 'helmet' ? 'waves' : cut === 'loose' ? 'straw' : cut;
  const tapered = model === 'bun' || model === 'bob' || model === 'straw';
  const form = surface.models[model].slice();
  for (let i = 0; i < form.length; i += 3) {
    const x = Math.abs(form[i]) / 10, down = -form[i + 1] / 10, z = form[i + 2] / 10;
    if (down <= 10 || z <= 15) continue;
    const front = smoothstep(z, 29, 71);
    const arch = smoothstep(down, 10, 23) * (1 - smoothstep(down, 29, 49))
      * smoothstep(x, 16, 39) * (1 - smoothstep(x, 48, 67));
    const hollow = smoothstep(down, 32, 54) * (1 - smoothstep(down, 56, 77)) * smoothstep(x, 25, 46);
    const jaw = smoothstep(down, 34, 84) * smoothstep(x, 9, 38) * smoothstep(z, 15, 44);
    const chin = smoothstep(down, 78, 94) * (1 - smoothstep(x, 10, 29));
    const fold = smoothstep(down, 35, 44) * (1 - smoothstep(down, 56, 72))
      * (1 - smoothstep(Math.abs(x - 16 - .41 * (down - 38)), .6, 5.6));
    form[i] *= 1 + (tapered ? -.074 : .062) * jaw + front * (.019 * arch - .021 * hollow);
    form[i + 2] += 10 * front * (1.7 * arch - (tapered ? 1.2 : 2.1) * hollow
      + (tapered ? .6 : 2.1) * chin - .68 * fold);
  }
  return form;
}

// Place short tufts on the actual cheeks and jaw. Sampling by surface
// area avoids dark clumps where the topology tightens around the lips.
function stubble(b: Pattern, vertex: (i: number) => Point) {
  const random = seed(479);
  const span = (u: Point, v: Point) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
  const density = b.detail === 2 ? 36_000 : 10_000;
  for (let i = 0; i < surface.quads.length; i += 4) {
    const a = vertex(surface.quads[i]), c = vertex(surface.quads[i + 2]);
    if (a[1] > -.01 || a[2] > -.006) continue;
    const d = vertex(surface.quads[i + 1]), e = vertex(surface.quads[i + 3]);
    const count = Math.min(13, Math.floor(density * span(a, c) * span(d, e) + random()));
    for (let j = 0; j < count; j++) {
      const t = random(), s = random();
      const sample = (axis: number) => lerp(lerp(a[axis], d[axis], t), lerp(e[axis], c[axis], t), s);
      const x = sample(0), y = sample(1), z = sample(2), side = Math.abs(x);
      const lip = side < .024 && Math.abs(y + .054 + 9 * x * x) < .0048;
      const edge = -.081 + .069 * MathUtils.smoothstep(side, .016, .077);
      if (y < -.109 || z > -.016 || side > .074 || (!lip && y > edge + .007 * (random() - .5))) continue;
      const width = .00024 + random() * .00048, reach = .0013 + .0029 * random();
      const angle = Math.sign(x) * (lip ? .45 : .21) + (random() - .5) * .5;
      const shade = .49 + random() * .7;
      const anchor = surface.quads[i + (s < .5 ? (t < .5 ? 0 : 1) : (t < .5 ? 3 : 2))];
      b.grid('hair', 1, 1, (u, v) => {
        const w = width * (u - .5) * (1 - .88 * v);
        const tip = (v - .18) * reach;
        return [x + angle * tip + w, y - tip, z - (.44 + .46 * v) * reach, shade, [x + w, y - tip], anchor];
      }, false);
    }
  }
}

function sockets(b: Pattern, vertex: (i: number) => Point) {
  const lid = surface.lid.map(vertex);
  const front = Math.min(...lid.map(p => p[2])) - .00085;
  const blinkY = head.at.y - eyes.at.y;
  b.bind(eyes);
  for (const [side, socket] of surface.eyes.entries()) {
    const rim = socket.map(vertex), sign = side === 0 ? -1 : 1;
    // The peak of the upper lid is nasal to the visual axis by a
    // different amount on each form. Centre the globe on the canthi.
    const across = rim.map(p => p[0]), heights = rim.map(p => p[1]);
    const center = .5 * (Math.min(...across) + Math.max(...across)) - sign * .00034;
    const mid = .5 * (Math.min(...heights) + Math.max(...heights));
    // The upper and lower edges of the socket are much closer together
    // than its corners. Fit a round globe, then tuck just the last ring
    // behind the lids. The colour channel measures distance to that rim.
    b.grid('iris', rim.length, b.n(5, 3, 0), (u, v) => {
      const p = rim[Math.round(u * rim.length)];
      const x = lerp(center, p[0], v), y = lerp(mid, p[1], v);
      const dx = x - center, dy = y - mid;
      const r2 = dx * dx + dy * dy;
      const dome = front + 39 * r2 + .00046 * smoothstep(r2, 0, .000046);
      return [x, y + blinkY, lerp(dome, p[2], smoothstep(v, .74, 1)), v, [dx, dy]];
    });
    if (b.detail === 2) {
      // The scan already includes the lash bed. Break up its outer
      // margin with separate lashes rather than drawing a second rim.
      const fringe = (i: number): Point => [-sign * lid[i][0], lid[i][1] + blinkY, lid[i][2] - .00014];
      for (let i = 0; i < 18; i++) {
        const t = 1.81 + i * .43 + .11 * sin(4 * i + sign), j = Math.floor(t);
        const a = fringe(j), c = fringe(j + 1);
        const x = lerp(a[0], c[0], t - j), y = lerp(a[1], c[1], t - j), z = lerp(a[2], c[2], t - j);
        const length = .0011 + .0027 * sin(t * .314) + .00062 * sin(t * 8);
        const fan = sign * (.14 * t - .33 + .12 * cos(4 * i));
        b.grid(0x533731, 1, 2, (u, v) => {
          const width = (u - .5) * .00021 * (1 - .91 * v);
          return [x + width + v * length * fan, y + length * v * (.51 * v - .05), z - v * length, .76 + .69 * v];
        }, false);
      }
    }
  }
  b.bind(head);
}

function features(b: Pattern, cut: Cut) {
  const form = planes(cut);
  b.face(form, surface);
  function vertex(i: number): Point {
    return [form[3 * i] / 10000, form[3 * i + 1] / 10000, -form[3 * i + 2] / 10000];
  }
  const lips = surface.mouth.map(vertex);
  b.grid(0x371719, lips.length, 1, (u, v) => {
    const i = Math.round(u * lips.length), [x, y, z] = lips[i];
    return [x * v, lerp(-.064, y, v), lerp(-.064, z, v), 1, undefined, v ? surface.mouth[i] : undefined];
  });
  if (b.detail === 2) b.grid(0xd7bda8, 12, 2, (u, v) => {
    const i = Math.round(2 + u * 12), [x, y, z] = lips[i];
    const arch = 1 - .67 * Math.abs(2 * u - 1);
    const edge = arch * (.23 + .47 * v);
    return [x, y - (.002 + .0017 * arch) * v, z + .0022 + v * .0006, edge, undefined, surface.mouth[i]];
  }, false);
  sockets(b, vertex);
  if (cut === 'beard') stubble(b, vertex);
  if (cut === 'bun' || cut === 'loose') {
    const [x, y, z] = vertex(surface.lobe);
    for (const s of [-1, 1]) {
      b.oval(0xd3a35b, [s * x, y, z], .0027, .003, .003);
      if (b.detail === 2) b.line(0xc99c62, .00089, Array.from({ length: 15 }, (_, i) => {
        const a = turn * i / 14;
        return [s * (x - .003 + .003 * cos(a)), y - .008 + .008 * cos(a), z - .002 + .007 * sin(a)];
      }));
    }
  }
}

function rim(s: number, u: number, v: number, square: boolean, fitted = false): Point {
  const curve = (x: number) => square ? Math.sign(x) * Math.abs(x) ** .61 : x;
  const x = s * (.034 + .028 * v * curve(sin(turn * u)));
  const y = .002 + (square ? .017 : .019) * v * curve(cos(turn * u)) + .047 * s * x;
  // Leave room for the cheek to rise. The nose pads stand proud of
  // the bridge on the scanned heads, unlike the procedural head.
  return [x, y, fitted ? -.116 + 5.22 * x * x : -.109 + 5.92 * x * x];
}

function spectacles(b: Pattern, s: number, sun: boolean, square: boolean, fitted: boolean) {
  const frame = (u: number, v: number) => rim(s, u, v, square, fitted);
  const n = fitted ? b.n(36, 26, 0) : b.n(22, 14, 0);
  if (sun) b.grid(0x373431, n, 3, (u, v) => {
    const [x, y, z] = frame(u, v);
    return [x, y, z - .002 * (1 - v), [.86 + 19 * y, .83 + 32 * y, .78 + 42 * y]];
  });
  b.line(square ? 0x614c42 : 0x362820, sun ? .0022 : .00135, Array.from({ length: n + 1 }, (_, i) => frame(i / n, 1)), 6);
  const hinge = frame(.25, 1);
  b.line(0x362820, .0018, [hinge, [.072 * s, .007, -.069],
    [.078 * s, .011, -.029], [.08 * s, .009, .006]]);
  b.oval(0xc4a072, hinge, .0022, .0013, .0017);
  if (fitted) {
    b.line(0xb39c7d, .00074, [frame(.718, 1), [.011 * s, -.003, -.108], [.012 * s, -.006, -.106]]);
    b.oval(0xaa896b, [.012 * s, -.006, -.106], .0015, .0043, .0024);
  }
}

export function face(b: Pattern, cut: Cut) {
  if (!b.detail) return distant(b, cut);
  features(b, cut);
  if (cut === 'bob' || cut === 'straw') frames(b, cut === 'straw');
}

function frames(b: Pattern, sun: boolean, square = false, fitted = false) {
  for (const s of [-1, 1]) spectacles(b, s, sun, square, fitted);
  const z = fitted ? -.116 : -.108;
  b.line(0x403128, .0014, [[-.007, .006, z], [0, .009, z - .003], [.007, .006, z]]);
}

export function eyewear(detail: number, square: boolean, lenses: boolean) {
  const b = new Pattern(detail);
  b.bind(head);
  if (lenses) {
    for (const s of [-1, 1]) b.grid(0xffffff, b.n(36, 26, 0), 5, (u, v) => {
      const [x, y, z] = rim(s, u, v, square, true);
      return [x, y, z - .0016 * (1 - v * v)];
    });
  } else frames(b, false, square, true);
  return b.geometry();
}

// The swept-back and cropped cuts expose the ear. The lobe coordinates
// are measured from their respective eye planes in the rest meshes.
export function earrings(detail: number, hoop: boolean) {
  const b = new Pattern(detail);
  b.bind(head);
  for (const side of [-1, 1]) {
    const x = side * (hoop ? .074 : .071);
    const y = hoop ? -.036 : -.035;
    const z = hoop ? -.009 : -.006;
    b.oval(0xd8a35a, [x, y, z], .0029, .0036, .0036, 10);
    if (hoop) {
      const n = b.n(24, 16, 8);
      b.line(0xe3b779, .0013, Array.from({ length: n + 1 }, (_, i): Point => {
        const a = turn * i / n;
        return [x + side * .0034 * sin(a), y + .0134 * (cos(a) - 1), z + .0094 * sin(a)];
      }), 6);
    } else b.oval(0xffecd6, [x + .0026 * side, y, z], .0023, .0028, .0028, 9);
  }
  if (hoop) {
    // The open lapels meet the neck on the chest joint. Fit a chain
    // to that profile so the pendant doesn't follow a turn of the head.
    b.bind(chest);
    for (const side of [-1, 1]) {
      const points: Point[] = [[.069, .418, -.006], [.067, .406, -.033], [.056, .393, -.048], [.044, .377, -.06],
        [.032, .363, -.067], [.021, .353, -.074], [.008, .343, -.082], [0, .34, -.084]];
      b.line(0xe0b270, .00114, points.map(([x, y, z]) => [side * x, y, z]), 5);
    }
    b.oval(0xf4c477, [0, .338, -.086], .0021, .0039, .0025);
    b.oval(0xd9ac60, [0, .331, -.091], .0069, .0085, .003, 12);
    b.oval(0x345d5b, [0, .331, -.093], .0053, .0069, .0027, 10);
    b.oval(0xffedbc, [.0016, .334, -.095], .0011, .0013, .0007);
  }
  return b.geometry();
}
