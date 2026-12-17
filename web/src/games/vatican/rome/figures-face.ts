import { MathUtils } from 'three';
import { seed } from '../museums-paint';
import { eyes, head, Pattern, type Point, turn } from './figures-mesh';
import type { Cut } from './figures-portrait';
import surface from './head-forms.json';

const { sin, cos } = Math;
const { lerp } = MathUtils;

function distant(b: Pattern, cut: Cut) {
  const beard = cut === 'beard', soft = cut === 'bun' || cut === 'bob' || cut === 'straw' || cut === 'loose';
  b.loft('skin', [[-.111, .018, .021, -.054, 0, .56], [-.093, soft ? .041 : .051, .066, -.019, 0, .84],
    [-.064, soft ? .053 : .061, .079, -.014], [-.023, .071, .092, -.003],
    [.011, .074, .092, .001, 0, .81], [.05, .075, .088, .003], [.097, .043, .062, .01]], 10, 0, .85);
  b.loft('skin', [[-.044, .011, .014, -.096, 0, .55], [-.034, .015, .012, -.099],
    [.016, .005, .007, -.089]], 5);
  for (const s of [-1, 1]) b.grid(0x37251f, 6, 1, (u, v) => {
    const sun = cut === 'straw', x = s * (.032 + (sun ? .029 : .015) * v * sin(turn * u));
    return [x, .004 + (sun ? .019 : .005) * v * cos(turn * u), -.105 + 6 * x * x];
  });
  if (beard) b.loft('hair', [[-.113, .026, .034, -.045], [-.07, .063, .084, -.014]], 10);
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
      const width = .00031 + random() * .00064, reach = .0015 + .0031 * random();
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

function features(b: Pattern, cut: Cut) {
  const form = surface.models[cut === 'helmet' ? 'waves' : cut === 'loose' ? 'straw' : cut];
  b.face(form, surface);
  function vertex(i: number): Point {
    return [form[3 * i] / 10000, form[3 * i + 1] / 10000, -form[3 * i + 2] / 10000];
  }
  const lips = surface.mouth.map(vertex);
  b.grid(0x351714, lips.length, 1, (u, v) => {
    const i = Math.round(u * lips.length), [x, y, z] = lips[i];
    return [x * v, lerp(-.064, y, v), lerp(-.064, z, v), 1, undefined, v ? surface.mouth[i] : undefined];
  });
  if (b.detail === 2) b.grid(0xb09c81, 12, 2, (u, v) => {
    const i = Math.round(2 + u * 12), [x, y, z] = lips[i];
    return [x, y - .0032 * v, z + .0021 + v * .0013, .62 - .26 * v, undefined, surface.mouth[i]];
  }, false);
  const lid = surface.lid.map(vertex);
  const blinkY = head.at.y - eyes.at.y;
  b.bind(eyes);
  for (const [side, socket] of surface.eyes.entries()) {
    const rim = socket.map(vertex), sign = side === 0 ? -1 : 1;
    const center = rim[0][0], front = Math.min(...rim.map(p => p[2])) - .0043;
    // Follow the open loop exactly and move the iris behind the blinking
    // lids in the shader. No separate eyeballs can pierce the brow.
    b.grid('iris', rim.length, b.n(5, 3, 0), (u, v) => {
      const p = rim[Math.round(u * rim.length)];
      const x = lerp(center, p[0], v), y = v * p[1];
      return [x, y + blinkY, lerp(front, p[2], v * v), .99 - .69 * v ** 3, [x - center, y]];
    });
    const fringe = (i: number): Point => [-sign * lid[i][0], lid[i][1] + blinkY, lid[i][2] - .00038];
    b.line(0x432924, .00053, lid.map((_, i) => fringe(i)));
    if (b.detail === 2) {
      for (let i = 0; i < 22; i++) {
        const t = .82 + i * .397, j = Math.floor(t);
        const a = fringe(j), c = fringe(j + 1);
        const x = lerp(a[0], c[0], t - j), y = lerp(a[1], c[1], t - j), z = lerp(a[2], c[2], t - j);
        const length = .001 + .0023 * Math.sin(t * .314) + .0006 * sin(t * 8);
        b.line(0x3d2922, .00014, [[x, y, z], [x + sign * .0015, y + length * .36, z - length]], 3);
      }
    }
  }
  b.bind(head);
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

function spectacles(b: Pattern, s: number, sun: boolean) {
  const frame = (u: number, v: number): Point => {
    const x = s * (.034 + .028 * v * sin(turn * u));
    return [x, .002 + .019 * v * cos(turn * u) + .047 * s * x, -.109 + 5.92 * x * x];
  };
  const n = b.n(22, 14, 0);
  if (sun) b.grid(0x373431, n, 3, (u, v) => {
    const [x, y, z] = frame(u, v);
    return [x, y, z - .002 * (1 - v), [.86 + 19 * y, .83 + 32 * y, .78 + 42 * y]];
  });
  b.line(0x362820, sun ? .0022 : .00135, Array.from({ length: n + 1 }, (_, i) => frame(i / n, 1)), 6);
  b.line(0x362820, .0018, [[.062 * s, .006, -.086], [.072 * s, .007, -.069],
    [.078 * s, .011, -.029], [.08 * s, .009, .006]]);
  b.oval(0xc4a072, [.063 * s, .005, -.087], .0022, .0013, .0017);
}

export function face(b: Pattern, cut: Cut) {
  if (!b.detail) return distant(b, cut);
  features(b, cut);
  if (cut === 'bob' || cut === 'straw') {
    for (const s of [-1, 1]) spectacles(b, s, cut === 'straw');
    b.line(0x403128, .0014, [[-.007, .006, -.108], [0, .009, -.111], [.007, .006, -.108]]);
  }
}
