import { MathUtils } from 'three';
import type { Vec3 } from '../../../scene';
import { fitting, skins, type Skin } from './automobile-finish';
import type { AutomobileKind, Press } from './automobiles';

const { alloy, black, chrome, ivory, rubber, steel } = skins;
const sides = [-1, 1], tau = 2 * Math.PI;
const { sin, cos } = Math;
const mix = MathUtils.lerp;
const round = (x: number) => Math.sign(x) * Math.abs(x) ** .39;
const vintage = (kind: AutomobileKind) => kind === 'beetle' || kind === 'microbus';

// Loft the metal perimeter into a recessed seal. Nothing spans the aperture
// except the glass, so both seats and the opposite street have real parallax.
export function windowFrames(b: Press, vintage: boolean) {
  const rows = b.distant ? [0, .5, 1] : b.high ? [0, .023, .09, .3, .49, .72, .91, .977, 1] : [0, .07, .33, .64, .93, 1];
  const last = rows.length - 1;
  function pane(skin: Skin, columns: number, at: (u: number, v: number, lift: number) => Vec3,
    left: number, right: number, lo = .045, hi = .94, reverse = false) {
    const layers = b.distant ? 1 : vintage && b.high ? 3 : 2;
    function rim(u: number, v: number, layer: number) {
      const t = rows[Math.round(v * last)];
      if (!layer) return at(u, t, 0);
      const round = Math.max(0, 1 - 8 * Math.min(t, 1 - t));
      const lip = layer === 1 ? 0 : layer === layers ? .015 : .008;
      const inset = lip + (vintage ? .076 : .046) * (1 - Math.sqrt(1 - round * round));
      const depth = layer === 1 ? .002 : layer === layers ? -.012 : .004;
      return at(mix(left + inset, 1 - right - inset, u), mix(lo + lip, hi - lip, t), depth);
    }
    for (let layer = 0; layer < layers; layer++) {
      const edge = !layer ? skins.enamel : vintage && layer === 1 ? chrome : black;
      for (const end of [0, 1]) {
        b.sheet(edge, columns, 1, (u, v) => rim(u, end, layer + v));
        b.sheet(edge, 1, last, (u, v) => rim(end, v, layer + u));
      }
    }
    b.sheet(skin, columns, last, (u, v) => rim(reverse ? 1 - u : u, v, layers),
      (u, v) => [u, rows[Math.round(v * last)]]);
  }
  return { rows, last, pane };
}

// Rounded rectangular sections. Shift the higher rings back for the seat rake.
function pad(b: Press, skin: Skin, [x, y, z]: Vec3, [w, h, depth]: Vec3, rake = 0) {
  const section = b.high ? [[-1, 0], [-1, .8], [-.76, 1], [.72, 1], [.94, .89], [1, .71], [1, 0]]
    : [[-1, 0], [-.78, 1], [.75, 1], [1, .78], [1, 0]];
  b.sheet(skin, b.high ? 12 : 8, section.length - 1, (u, v) => {
    const [t, k] = section[Math.round(v * (section.length - 1))];
    return [x + w * k * round(sin(u * tau)), y + h * t, z + rake * t - depth * k * round(cos(u * tau))];
  });
}

function seats(b: Press, kind: AutomobileKind, [cx, y, z]: Vec3, floor: number, w: number, back: number, shelf: number) {
  const lowBack = vintage(kind), classic = kind === 'classic' || lowBack, estate = kind === 'estate';
  const outer = { colour: classic ? 0x77412b : estate ? 0x6e5845 : 0x292c32 };
  const cloth = { colour: classic ? 0xb2734d : estate ? 0xa28863 : kind === 'van' ? 0x56595e : 0x424b55 };
  const width = kind === 'microbus' ? .303 : classic ? .218 : .246;
  for (const s of sides) {
    const x = s * cx;
    pad(b, black, [x, (y + floor - .1) / 2, z - .119], [.173, (y - floor - .1) / 2, .19]);
    pad(b, outer, [x, y - .065, z - .105], [width, .069, .245]);
    pad(b, outer, [x, y + (lowBack ? .228 : .299), z + .159], [width, lowBack ? .231 : .301, .092], .047);
    pad(b, cloth, [x, y - .012, z - .14], [width * .67, .024, .182]);
    b.sheet({ ...skins.upholstery, colour: cloth.colour }, b.high ? 8 : 4, 5, (u, v) => {
      const q = 2 * u - 1;
      const bolster = .025 * q ** 4 + .011 * sin(Math.PI * v) * (1 - q ** 2);
      return [x + width * .676 * q, y + .032 + (lowBack ? .373 : .483) * v, z + .006 + .078 * v - bolster];
    });
    if (lowBack) {
      if (b.high) for (let i = -2; i <= 2; i++) {
        const u = i / 3, at = x + width * .676 * u;
        b.trim(outer, [[at, y + .032, z + .003 - .018 * u * u], [at, y + .402, z + .081 - .018 * u * u]], .003);
      }
      continue;
    }
    for (const d of sides) {
      const post = x + .058 * d;
      b.trim(steel, [[post, y + .563, z + .196], [post, y + .677, z + .196]], .008);
      if (!b.high) continue;
      const piping = x + d * width * .685;
      b.trim(cloth, [[piping, y + .033, z - .04], [piping, y + .1, z - .011],
        [piping, y + .462, z + .045], [piping, y + .523, z + .092]], .013, 6);
    }
    pad(b, outer, [x, y + .721, z + .181], [.133, .106, .077], -.016);
    if (b.high) pad(b, cloth, [x, y + .717, z + .132], [.112, .087, .04], -.011);
  }
  if (kind === 'van') {
    b.sheet(rubber, 1, 1, (u, v) => [(2 * u - 1) * (w - .08), floor + .67 * v, .34]);
    for (let i = -5; i <= 5; i++) b.trim(steel, [[.134 * i, floor + .66, .34], [.134 * i, 1.846, .34]], .009);
    return;
  }
  const rear = kind === 'microbus' ? 1.186 : classic ? .769 : estate ? 1.115 : .927;
  b.sheet(black, 1, 1, (u, v) => [(2 * u - 1) * (w - .095), shelf, rear + (back - rear) * v]);
  for (const row of kind === 'microbus' ? [.22, rear] : [rear]) {
    pad(b, outer, [0, y + .255, row], [w - .117, .251, .092], .047);
    pad(b, cloth, [0, y - .022, row - .258], [w - .148, .075, .19]);
  }
  if (!classic) for (const d of sides) pad(b, outer, [d * cx, y + .58, rear + .048], [.125, .082, .075]);
}

function steering(b: Press, classic: boolean, hub: Vec3) {
  const [x, y, z] = hub;
  function rim(u: number, v: number, h: number): Vec3 {
    return [x + u, y + v * cos(.34) + h * sin(.34), z - v * sin(.34) + h * cos(.34)];
  }
  b.trim(black, [rim(0, -.017, -.248), rim(0, 0, -.035)], .045, 10);
  if (b.high) for (const d of sides) {
    b.trim(rubber, [rim(0, 0, -.09), rim(d * .173, .018, -.08), rim(d * .204, .022, -.068)], .011, 6);
    b.oval(black, rim(d * .202, .02, -.068), [.029, .018, .018]);
  }
  b.bind(fitting.steering, hub);
  b.sheet(classic ? { colour: 0x683724, finish: 10 } : rubber, b.high ? 36 : 24, b.high ? 8 : 5, (u, v) => {
    const t = classic ? .013 : .018, r = .17 + t * cos(v * tau);
    return rim(r * cos(u * tau), r * sin(u * tau), t * sin(v * tau));
  });
  for (const a of [Math.PI + .135, -.135, -Math.PI / 2]) {
    const dx = cos(a), dy = sin(a);
    b.trim(classic ? ivory : rubber, [rim(0, 0, 0), rim(.082 * dx, .082 * dy, -.018),
      rim(.166 * dx, .166 * dy, 0)], classic ? .013 : .023, 6);
    b.trim(classic ? chrome : steel, [rim(.04 * dx, .04 * dy, .013), rim(.154 * dx, .154 * dy, .016)], .005);
  }
  b.oval(classic ? ivory : rubber, hub, classic ? [.051, .051, .035] : [.084, .061, .042], 12);
  b.oval(alloy, rim(0, 0, .041), [.022, .022, .009], 10);
  b.oval({ colour: 0x812730 }, rim(0, 0, .048), [.016, .016, .006], 10);
  b.bind();
}

function dashboard(b: Press, kind: AutomobileKind, hub: Vec3, w: number, front: number, belt: number, floor: number) {
  const [x, y, z] = hub, classic = kind === 'classic' || vintage(kind);
  const face = z - .232, fascia = kind === 'beetle' ? skins.enamel : kind === 'microbus' ? ivory :
    classic ? { colour: 0x856444 } : { colour: 0x34373c, finish: 11 };
  const cross = [[belt - .012, front + .009], [y + .025, face - .093], [y + .029, face - .021],
    [y + .012, face + .016], [y - .164, face + .041], [y - .212, face + .022],
    [y - .25, face - .103], [floor, front + .026]];
  b.sheet(fascia, 12, cross.length - 1, (u, v) => {
    const q = u * 2 - 1, [h, depth] = cross[Math.round(v * (cross.length - 1))];
    return [(w - .079) * q, h - .047 * q ** 4, depth + .016 * q * q];
  });
  for (const side of sides) b.sheet(rubber, 1, cross.length - 1, (u, v) => {
    const [h, depth] = cross[Math.round(v * (cross.length - 1))];
    return [side * (w - .079), h - .047, depth + .016 + (front - depth) * u];
  });
  if (b.high && !classic) {
    b.trim(black, Array.from({ length: 13 }, (_, i): Vec3 => {
      const q = i / 6 - 1;
      return [(w - .082) * q, y + .024 - .047 * q ** 4, face + .016 * q * q];
    }), .0025);
  }
  b.trim(classic ? ivory : steel, [[.145, y - .061, face + .031], [w - .13, y - .072, face + .049]], .008, 6);
  b.trim(black, [[-x - .069, y - .106, face + .047], [-x + .061, y - .106, face + .047]], .009, 6);
  for (const center of classic ? [.083] : [0, w - .194]) {
    const at = face + .048;
    b.sheet(black, 1, 1, (u, v) => [center + .157 * (u - .5), y - .047 + .054 * v, at]);
    if (b.high) for (let i = 0; i < 4; i++) b.trim(steel, [[center - .074, y - .04 + .012 * i, at + .003],
      [center + .074, y - .04 + .012 * i, at + .003]], .002);
  }
  if (vintage(kind)) {
    for (let i = -2; i <= 2; i++) {
      const at = .065 * i;
      b.oval(chrome, [at, y - .124, face + .043], [.02, .02, .012], 8);
      b.oval(rubber, [at, y - .124, face + .06], [.016, .016, .017], 8);
    }
  } else if (!classic) {
    pad(b, rubber, [0, y - .124, face + .027], [.116, .091, .031]);
    b.sheet(skins.radio, 1, 1, (u, v) => [.201 * (u - .5), y - .209 + .159 * v, face + .062]);
  }
  const dial = y + .016, span = classic ? .075 : .136;
  pad(b, black, [x, dial, face - .012], [span + .029, .094, .091]);
  b.sheet(rubber, 12, 3, (u, v) => {
    const q = 2 * u - 1;
    return [x + q * (span + .036), dial + .1 - .083 * q ** 4 - .114 * v * v, face + .093 - .217 * v];
  });
  b.sheet(classic ? skins.speedometer : skins.dials, 2, 1, (u, v) =>
    [x + span * (2 * u - 1), dial + .139 * (v - .5), face + .081]);
  for (const offset of classic ? [0] : [-.068, .068]) {
    const needle: Vec3 = [x + offset, dial, face + .084];
    if (b.high || classic) {
      const ring = Array.from({ length: 25 }, (_, i): Vec3 =>
        [needle[0] + (classic ? .07 : .064) * sin(i * tau / 24), dial + .065 * cos(i * tau / 24), needle[2]]);
      b.trim(classic ? chrome : steel, ring, classic ? .005 : .002);
    }
    b.bind(offset > 0 ? fitting.revs : fitting.speed, needle);
    b.trim({ colour: 0xee582c, finish: 9 }, [needle, [needle[0] - .038, dial - .038, needle[2]]], .0026);
    b.bind();
    b.oval(steel, needle, [.008, .008, .004], 6);
  }
  steering(b, classic, hub);
}

export function interior(b: Press, kind: AutomobileKind, eye: { x: number; y: number; z: number },
  { w, pillar, cabin: [front, brow, , back] }: { w: number; pillar: number; cabin: number[] },
  shell: { sill: number; threshold: number; hinge: number; shoulder(z: number): number }, mount: Vec3) {
  const x = eye.x, y = eye.y - .79, z = eye.z + .11;
  const floor = Math.max(y - .22, shell.sill + .022);
  b.sheet(rubber, 1, 1, (u, v) => [(2 * u - 1) * (w - .101), floor, front + (back - front) * v]);
  for (const d of sides) {
    b.sheet(black, 1, 1, (u, v) => [d * (w - .103), floor + (shell.threshold - floor) * v,
      shell.hinge + (pillar - shell.hinge) * u]);
    b.sheet(rubber, 2, 3, (u, v) => {
      const nose = front + (shell.hinge - front) * u;
      return [d * (w - .097 - .162 * (1 - u)), floor + (shell.shoulder(nose) - floor) * v, nose];
    });
    b.sheet(rubber, 5, 2, (u, v) => {
      const rear = pillar + (back - pillar) * u;
      return [d * (w - .27 + .191 * v), floor + (shell.shoulder(rear) - floor) * v, rear];
    });
    const pedal = (u: number, v: number): Vec3 =>
      [x + .11 * d + .087 * (u - .5), floor + .038 + .111 * v, z - .594 - .133 * v];
    b.trim(black, [pedal(.5, .81), [x + .11 * d, y + .272, z - .833]], .012);
    b.sheet(steel, 1, 1, pedal);
    if (b.high) for (const v of [.15, .42, .69, .91]) b.trim(black, [pedal(0, v), pedal(1, v)], .006);
  }
  seats(b, kind, [x, y, z], floor, w, back, shell.shoulder(back) - .024);
  dashboard(b, kind, [x, y + .485, z - .555], w, front, shell.shoulder(front), floor);
  pad(b, rubber, [0, y - .039, z - .29], [.083, .117, .414]);
  b.trim(steel, [[0, y + .045, z - .398], [0, y + .228, z - .37]], .012, 8);
  b.oval(kind === 'classic' || vintage(kind) ? ivory : black, [0, y + .228, z - .37], [.033, .039, .033]);

  const mirror = brow - (kind === 'van' || kind === 'classic' || vintage(kind) ? .023 : .106), top = eye.y + .105;
  b.trim(black, [mount, [-.02, top + .037, mirror - .014], [-.031, top, mirror - .01]], .009, 6);
  pad(b, black, [-.031, top, mirror], [.121, .039, .022]);
  b.sheet(skins.mirror, 8, 4, (u, v) => {
    const q = 2 * u - 1, t = 2 * v - 1;
    return [(.109 - .009 * t ** 6) * q - .031, top + (.031 - .005 * q ** 6) * t, mirror + .025 - .001 * q * q];
  });
}
