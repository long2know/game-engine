import { MathUtils } from 'three';
import type { Vec3 } from '../../../scene';
import { fitting, skins, type Skin } from './automobile-finish';
import type { AutomobileKind, Press } from './automobiles';
import { mirrorPane, mirrorSegments } from './rear-views';

const { alloy, black, chrome, ivory, rubber, steel } = skins;
const sides = [-1, 1], tau = 2 * Math.PI;
const { sin, cos } = Math;
const mix = MathUtils.lerp;
const round = (x: number) => Math.sign(x) * Math.abs(x) ** .39;
const vintage = (kind: AutomobileKind) => kind === 'beetle' || kind === 'microbus';

// Loft the metal perimeter into a recessed seal. Nothing spans the aperture
// except the glass, so both seats and the opposite street have real parallax.
export function windowFrames(b: Press, vintage: boolean) {
  const rows = b.distant ? [0, .5, 1] : [0, .013, .058, .125, .32, .5, .68, .875, .942, .987, 1];
  const last = rows.length - 1;
  function pane(skin: Skin, columns: number, at: (u: number, v: number, lift: number) => Vec3,
    left: number, right: number, lo = .045, hi = .94, reverse = false) {
    const layers = b.distant ? 1 : vintage ? 3 : 2;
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
  const outer = { ...skins.vinyl, colour: classic ? 0x77412b : estate ? 0x6e5845 : 0x292c32 };
  const cloth = { ...skins.upholstery, colour: classic ? 0xb2734d : estate ? 0xa28863 : kind === 'van' ? 0x56595e : 0x424b55 };
  const width = kind === 'microbus' ? .303 : classic ? .218 : .246;
  for (const s of sides) {
    const x = s * cx;
    pad(b, black, [x, (y + floor - .1) / 2, z - .119], [.173, (y - floor - .1) / 2, .19]);
    pad(b, outer, [x, y - .065, z - .105], [width, .069, .245]);
    pad(b, outer, [x, y + (lowBack ? .228 : .299), z + .159], [width, lowBack ? .231 : .301, .092], .047);
    pad(b, cloth, [x, y - .012, z - .14], [width * .67, .024, .182]);
    b.sheet(cloth, b.high ? 12 : 8, 8, (u, v) => {
      const q = 2 * u - 1;
      const roll = .5 - .5 * cos(8 * Math.PI * v);
      const bolster = .025 * q ** 4 + (.011 * sin(Math.PI * v) + .006 * roll) * (1 - q ** 2);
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
      // Raised bolsters roll into the centre fabric and cast a narrow
      // seam shadow, visible through the glass as well as in the cabin.
      b.sheet(outer, b.high ? 8 : 5, 8, (u, v) => {
        const curve = sin(Math.PI * v), bulge = sin(Math.PI * u) ** .64;
        return [x + d * width * (.645 + .337 * u) * (.96 + .04 * curve),
          y + .029 + .504 * v, z - .019 + .082 * v + .095 * u - (.044 + .028 * curve) * bulge * curve];
      });
      if (b.high) {
        const piping = x + d * width * .66;
        b.trim(outer, [[piping, y + .033, z - .024], [piping, y + .1, z - .016],
          [piping, y + .462, z + .046], [piping, y + .523, z + .062]], .004, 6);
      }
    }
    pad(b, outer, [x, y + .721, z + .181], [.133, .106, .077], -.016);
    pad(b, cloth, [x, y + .717, z + .132], [.112, .087, .04], -.011);
    const buckle = x - s * (width + .019);
    pad(b, rubber, [buckle, y + .014, z + .023], [.023, .053, .029], -.013);
    pad(b, { colour: 0x942a1c }, [buckle, y + .066, z + .009], [.016, .007, .019]);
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
  for (const d of sides) {
    b.trim(rubber, [rim(0, 0, -.09), rim(d * .173, .018, -.08), rim(d * .204, .022, -.068)], .011, 6);
    b.oval(black, rim(d * .202, .02, -.068), [.029, .018, .018]);
  }
  b.bind(fitting.steering, hub);
  b.sheet(classic ? skins.walnut : skins.hide, b.high ? 96 : 72, b.high ? 16 : 12, (u, v) => {
    const recess = (1 - sin(v * tau)) ** 2 * .00045 * (.5 - .5 * cos(24 * tau * u));
    const t = (classic ? .0165 : .018) - recess, r = .17 + t * cos(v * tau);
    return rim(r * cos(u * tau), r * sin(u * tau), t * sin(v * tau));
  });
  if (!classic) for (const d of sides) {
    const points = Array.from({ length: 44 }, (_, i) => {
      const a = (i / 43 + (d > 0 ? 0 : 1)) * Math.PI;
      return rim(.156 * cos(a), .156 * sin(a), .0119);
    });
    b.trim({ colour: 0x5b5149 }, points, .0013, 4);
    for (let i = 1; i < 43; i++) {
      const a = (i / 43 + (d > 0 ? 0 : 1)) * Math.PI;
      b.trim({ colour: 0x9e9482 }, [rim(.154 * cos(a), .154 * sin(a), .0086),
        rim(.158 * cos(a + .026), .158 * sin(a + .026), .0143)], .00064, 3);
    }
  }
  if (classic) {
    const arc = (radius: number, h: number, start: number, length: number) =>
      Array.from({ length: 57 }, (_, i): Vec3 => {
        const a = start + length * i / 56;
        return rim(radius * cos(a), radius * sin(a), h);
      });
    b.trim(alloy, arc(.112, .021, Math.PI + .11, Math.PI - .22), .0038, 12);
    b.trim({ colour: 0x391e15 }, arc(.162, .0145, 0, tau), .00125);
    for (const d of sides)
      b.trim(alloy, [rim(.04 * d, -.005, .019), rim(.113 * d, -.012, .021)], .004, 12);
  }
  for (const a of [Math.PI + .135, -.135, -Math.PI / 2]) {
    const dx = cos(a), dy = sin(a);
    if (!classic) {
      b.trim(rubber, [rim(0, 0, 0), rim(.082 * dx, .082 * dy, -.018), rim(.166 * dx, .166 * dy, 0)], .023, 6);
      b.trim(steel, [rim(.04 * dx, .04 * dy, .013), rim(.154 * dx, .154 * dy, .016)], .005, 12);
      continue;
    }
    // The metal is let into the curved spoke, not a straight chrome
    // wire suspended over it. Give the inset a broad face and rolled edges.
    const spoke = (u: number, offset: number, rise: number) => {
      const r = .039 + .127 * u;
      return rim(r * dx - offset * dy, r * dy + offset * dx, rise - .009 * sin(Math.PI * u));
    };
    b.sheet(ivory, 10, 16, (u, v) =>
      spoke(u, (.018 - .006 * u) * cos(tau * v), .011 * sin(tau * v)));
    b.sheet(alloy, 10, 8, (u, v) => {
      const across = 2 * v - 1;
      return spoke(u, (.009 - .003 * u) * across, .0127 - .002 * across ** 2 - .0036 * across ** 6);
    });
  }
  b.oval(classic ? ivory : rubber, hub, classic ? [.051, .051, .035] : [.084, .061, .042], b.high ? 36 : 30);
  b.oval(chrome, rim(0, 0, .031), [.028, .028, .013], b.high ? 32 : 26);
  const button = [[0, .0496], [.015, .0494], [.018, .0488], [.02, .047], [.02, .034]];
  const face = (v: number) => button[Math.round(4 * v)];
  b.sheet(skins.badge, b.high ? 40 : 32, 4, (u, v) => {
    const [r, depth] = face(v);
    return rim(r * cos(u * tau), r * sin(u * tau), depth);
  }, (u, v) => [face(v)[0] * 50 * cos(u * tau), face(v)[0] * 50 * sin(u * tau)]);
  b.bind();
}

function dashboard(b: Press, kind: AutomobileKind, hub: Vec3, w: number, front: number, belt: number, floor: number) {
  const [x, y, z] = hub, classic = kind === 'classic' || vintage(kind);
  const face = z - .232, fascia = kind === 'beetle' ? skins.enamel : kind === 'microbus' ? ivory :
    classic ? { colour: 0x856444 } : skins.vinyl;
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
  if (!classic) {
    b.trim(black, Array.from({ length: 13 }, (_, i): Vec3 => {
      const q = i / 6 - 1;
      return [(w - .082) * q, y + .024 - .047 * q ** 4, face + .016 * q * q];
    }), .0025);
    // The demister slots follow the same crowned pad as the fascia.
    for (const s of sides) {
      const vent = (u: number, v: number): Vec3 => {
        const q = s * (.12 + .57 * u);
        return [(w - .079) * q, y + .028 + .002 * v - .047 * q ** 4, face - .076 + .031 * v + .016 * q * q];
      };
      b.sheet(black, 8, 1, vent);
      for (let i = 1; i < 12; i++) b.trim(rubber, [vent(i / 12, 0), vent(i / 12, 1)], .0017);
    }
  }
  b.trim(classic ? ivory : steel, [[.145, y - .061, face + .031], [w - .13, y - .072, face + .049]], .008, 6);
  b.trim(black, [[-x - .069, y - .106, face + .047], [-x + .061, y - .106, face + .047]], .009, 6);
  for (const center of classic ? [.083] : [0, w - .194]) {
    const at = face + .048;
    b.sheet(black, 1, 1, (u, v) => [center + .157 * (u - .5), y - .047 + .054 * v, at]);
    for (let i = 0; i < 4; i++) b.trim(steel, [[center - .074, y - .04 + .012 * i, at + .003],
      [center + .074, y - .04 + .012 * i, at + .003]], .002);
    pad(b, rubber, [center + .026, y - .023, at + .009], [.013, .007, .009]);
  }
  if (vintage(kind)) {
    // Rolled glovebox reveal and the slotted radio grille.
    const left = .177, right = w - .137, at = face + .053;
    b.trim(rubber, [[left, y - .058, at], [left, y - .152, at], [left + .01, y - .162, at],
      [right - .01, y - .162, at], [right, y - .152, at], [right, y - .065, at], [left, y - .058, at]], .0026);
    b.oval(chrome, [-x + .074, y - .106, face + .054], [.013, .013, .01], 10);
    for (let k = 0; k < 7; k++) {
      const x = -.129 + .014 * k;
      b.trim(black, [[x, y - .078, face + .042], [x, y + .002, face + .022]], .0037, 5);
    }
    for (let i = -2; i <= 2; i++) {
      const at = .065 * i;
      b.oval(chrome, [at, y - .124, face + .043], [.02, .02, .012], 8);
      b.oval(rubber, [at, y - .124, face + .06], [.016, .016, .017], 8);
    }
  } else if (!classic) {
    pad(b, skins.vinyl, [0, y - .124, face + .027], [.116, .091, .031]);
    b.sheet(skins.radio, 1, 1, (u, v) => [.201 * (u - .5), y - .209 + .159 * v, face + .062]);
    for (const at of [-.0587, 0, .0587]) {
      const knob = (radius: number, depth: number, u: number): Vec3 =>
        [at + radius * sin(u * tau), y - .182 + radius * cos(u * tau), face + depth];
      b.sheet(steel, 20, 2, (u, v) => knob(v === 1 ? .018 : .022, .063 + .011 * v, u));
      b.sheet(rubber, 20, 2, (u, v) => knob(.018 * v, .076 - .002 * v, u));
      b.trim(ivory, [knob(.012, .076, .072), knob(.017, .076, .072)], .001);
    }
  }
  const dial = y + .016, span = classic ? .075 : .136;
  if (classic) {
    b.sheet(black, 44, 2, (u, v) => {
      const r = v < .4 ? .086 : v < .9 ? .081 : .075;
      return [x + r * sin(u * tau), dial + r * cos(u * tau), face + .082 - .091 * (1 - v) ** 2];
    });
    b.sheet(black, 32, 1, (u, v) => [x + .077 * v * sin(u * tau), dial + .077 * v * cos(u * tau), face + .08]);
  } else pad(b, black, [x, dial, face - .012], [span + .029, .094, .091]);
  if (!classic) b.sheet(rubber, 12, 3, (u, v) => {
    const q = 2 * u - 1;
    return [x + q * (span + .036), dial + .1 - .083 * q ** 4 - .114 * v * v, face + .093 - .217 * v];
  });
  if (classic) b.sheet(skins.speedometer, 40, 1,
    (u, v) => [x + span * v * sin(u * tau), dial + .071 * v * cos(u * tau), face + .081],
    (u, v) => [.5 + .5 * v * sin(u * tau), .5 + .5 * v * cos(u * tau)]);
  else b.sheet(skins.dials, 2, 1, (u, v) => [x + span * (2 * u - 1), dial + .139 * (v - .5), face + .081]);
  for (const offset of classic ? [0] : [-.068, .068]) {
    const needle: Vec3 = [x + offset, dial, face + .084];
    const n = b.high ? 64 : 48;
    const ring = Array.from({ length: n + 1 }, (_, i): Vec3 =>
      [needle[0] + (classic ? .07 : .064) * sin(i * tau / n), dial + .065 * cos(i * tau / n), needle[2]]);
    b.trim(classic ? chrome : steel, ring, classic ? .005 : .002, 10);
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
  b.trim(black, [mount, [-.02, top + .037, mirror - .014], [-.031, top, mirror - .01]], .009, 10);
  // Sweep a rounded housing behind the same aperture as the live glass.
  // The back and lip share an outline even in the cheaper cockpit mesh.
  const sections = [[0, -.021], [.887, -.013], [1, -.002], [1, .018], [.965, .023], [.72, .023]];
  b.sheet(rubber, 40, sections.length - 1, (u, v) => {
    const [scale, depth] = sections[Math.round(v * (sections.length - 1))];
    const edge = (t: number) => Math.sign(t) * Math.abs(t) ** .31;
    return [-.031 + .12 * scale * edge(sin(tau * u)), top + .039 * scale * edge(cos(tau * u)), mirror + depth];
  });
  b.oval(black, [-.031, top - .038, mirror + .004], [.014, .007, .019], 12);
  b.rearView = [-.031, top, mirror + .026];
  b.sheet(skins.mirror, ...mirrorSegments, (u, v) => {
    const [x, y, z] = mirrorPane(u, v);
    return [x - .031, top + y, mirror + .026 + z];
  });
}
