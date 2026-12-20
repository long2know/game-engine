import { MathUtils } from 'three';
import type { Vec3 } from '../../../scene';
import { fitting, lensUV, skins, type Skin } from './automobile-finish';
import type { Press } from './automobiles';
import { interior, windowFrames } from './car-interior';

const { sin, cos, PI } = Math, tau = 2 * PI, mix = MathUtils.lerp;
const { enamel, rubber, chrome, black, amber, steel } = skins;
const sides = [-1, 1];
const front = -.823, brow = -.543, rear = .768, back = 1.204;
const hinge = -.687, pillar = .277, sill = .184, threshold = .267, end = 1.842;
const pivot: Vec3 = [-.642, 0, hinge];
export const beetleSeat = { x: -.306, y: 1.211, z: .005 };
const sample = (n: number, at: (t: number) => Vec3) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
const crown = (q: number) => 1 - .57 * q * q - .43 * q ** 8;
const belt = (z: number) => .92 + .015 * z;
const half = (z: number) => .654 - .029 * z * z - .22 * (z / end) ** 6;
const eave = (z: number) => 1.38 - .25 * (z - .052) ** 2;

function shoulder(z: number) {
  const t = z < front ? (front - z) / (end + front) : z > back ? (z - back) / (end - back) : 0;
  return belt(z) - (z < 0 ? .531 : .511) * (.52 * t + .48 * t * t);
}

function side(d: number, z: number, y: number, lift = 0): Vec3 {
  const t = (y - sill) / (shoulder(z) - sill);
  const well = MathUtils.smoothstep(Math.abs(z), .748, .892) * (1 - MathUtils.smoothstep(y, .45, .69));
  const w = half(z) + .041 * sin(PI * t) - .05 * (1 - t) ** 4;
  return [d * (mix(w, Math.min(.526, w), well) + lift), y, z];
}

// The bonnet, windscreens, arched roof and engine lid meet on the same bowed seams.
function deck(d: number, q: number, t: number, lift = 0): Vec3 {
  const z = mix(d < 0 ? front : back, d * end, t);
  const arch = crown(q), height = mix(.081, .041, t) + .076 * sin(PI * t);
  const spine = d < 0 ? .012 * (1 - q * q) ** 7 * sin(PI * t) : 0;
  return [q * half(z), shoulder(z) + height * arch + spine + lift, z + d * (.048 + .054 * t) * arch];
}

function body(b: Press) {
  const n = b.distant ? 6 : b.high ? 18 : 16;
  function moulding(d: number, from: number, to: number) {
    // A polished half-round on a flat backing. The old square wire
    // alternated between a sky highlight and the dark panel beneath it.
    b.sheet(chrome, 12, 6, (u, v) => {
      const z = mix(from, to, u), a = PI * v;
      return side(d, z, shoulder(z) - .058 + .012 * cos(a), .004 + .009 * sin(a));
    }, undefined, true);
  }
  for (const d of sides) {
    b.sheet(enamel, n, n / 2, (u, v) => deck(d, 2 * u - 1, v));
    b.sheet(enamel, n, 3, (u, v) => {
      const q = 2 * u - 1, [x, y, z] = deck(d, q, 1);
      const p = side(1, d * end, mix(sill, shoulder(d * end), v));
      return [mix(q * p[0], x, v), mix(sill, y, v), z - d * .076 * (1 - v) ** 3 * crown(q)];
    });
    if (!b.distant) {
      for (const s of sides) b.trim(rubber, sample(16, t => deck(d, s * (.875 - .192 * t), t, .002)), .004);
      if (d < 0) {
        b.trim(chrome, sample(18, t => deck(-1, 0, .055 + .735 * t, .004)), .007, 6);
        b.trim(chrome, [.77, .803, .88, .916].map((t, i) => deck(-1, 0, t, i % 3 ? .037 : .007)), .013, 6);
      } else {
        for (let i = -15; i <= 15; i++) if (i % 8)
          b.trim(black, sample(3, t => deck(1, .048 * i, .046 + .104 * t, .005)), .007);
        for (const s of sides) for (let i = 0; i < 5; i++)
          b.trim(rubber, sample(5, t => deck(1, s * (.044 + .437 * t), .216 + .031 * i, .005)), .006);
      }
    }
    const panel = (start: number, stop: number, base: number, top: (z: number) => number, count: number) => {
      const indices = b.sheet(enamel, count, b.distant ? 3 : 7, (u, v) => {
        const z = mix(start, stop, u);
        return side(d, z, mix(base, top(z), v));
      });
      b.panel(indices, hinge, pillar, threshold, d);
    };
    panel(-end, front, sill, shoulder, n / 2);
    panel(front, hinge, sill, shoulder, 4);
    panel(pillar, back, sill, shoulder, n);
    panel(back, end, sill, shoulder, n / 2);
    panel(hinge, pillar, sill, () => threshold, 6);
    if (!b.distant) {
      for (const z of [hinge, pillar]) b.sheet(rubber, 2, 6, (u, v) => side(d, z, mix(threshold, belt(z), v), -.096 * u));
      b.sheet(steel, 6, 1, (u, v) => side(d, mix(hinge, pillar, u), threshold, -.105 * v));
      moulding(d, -.959, hinge);
      moulding(d, pillar, back);
    }
    if (d < 0) b.bind(fitting.door, pivot);
    panel(hinge, pillar, threshold, shoulder, 6);
    if (!b.distant) {
      const inner = (u: number, v: number, inset = 0) => {
        const z = mix(hinge, pillar, u);
        return side(d, z, mix(threshold, belt(z), v), -.064 - inset);
      };
      for (const z of [hinge, pillar]) {
        b.sheet(enamel, 2, 7, (u, v) => side(d, z, mix(threshold, belt(z), v), -.064 * u));
      }
      for (const edge of [0, 1]) b.sheet(enamel, 6, 1, (u, v) => {
        const z = mix(hinge, pillar, u);
        return side(d, z, edge ? belt(z) : threshold, -.064 * v);
      });
      b.sheet(skins.canvas, 6, 6, (u, v) => inner(u, v));
      b.sheet({ ...skins.upholstery, colour: 0x9b6041 }, 6, 4, (u, v) => inner(u, .134 + .696 * v, .009));
      b.trim(rubber, [inner(.38, .59), inner(.43, .5, .05), inner(.68, .5, .05), inner(.72, .57)], .019);
      b.trim(chrome, [inner(.25, .668, .02), inner(.31, .719, .035)], .009);
      moulding(d, hinge, pillar);
      b.oval({ colour: 0x73716e, finish: 1 }, side(d, .169, .801, .002), [.006, .024, .066]);
      b.trim(chrome, sample(6, u => side(d, .098 + .14 * u, .81, .01 + .022 * sin(PI * u))), .012, 6);
      if (b.high) b.oval(steel, side(d, .113, .811, .022), [.005, .01, .01], 6);
    }
    b.bind();
    const board = [[.546, .234], [.752, .234], [.761, .223], [.761, .179], [.552, .179]];
    b.sheet(rubber, 4, 1, (u, v) => {
      const [x, y] = board[4 * u];
      return [d * x, y, -.793 + 1.586 * v];
    });
    b.trim(chrome, [[d * .761, .203, -.778], [d * .761, .203, .778]], .013);
  }
  b.sheet(black, 1, n * 2, (u, v) => {
    const z = (2 * v - 1) * end;
    return [(2 * u - 1) * side(1, z, sill)[0], sill, z];
  });
}

function cabin(b: Press) {
  const { rows, last, pane } = windowFrames(b, true);
  const n = b.distant ? 6 : b.high ? 16 : 14;
  const start = (t: number) => mix(front, brow, t) - .035 * sin(PI * t);
  const stop = (t: number) => mix(back, rear, t) + .043 * sin(PI * t);
  function flank(d: number, z: number, t: number, h = 0): Vec3 {
    const roll = t - t ** 7;
    return [d * (half(z) - .105 * t ** 2 + .019 * roll + h), mix(belt(z), eave(z), t + .056 * roll), z];
  }
  function screen(d: number, q: number, t: number, h = 0): Vec3 {
    const [w, y, z] = flank(1, d < 0 ? start(t) : stop(t), t);
    return [w * q, y + mix(.081, .12, t) * crown(q) + .5 * h, z + d * (.048 * crown(q) + h)];
  }
  function roof(q: number, v: number, h = 0): Vec3 {
    const [w, y, z] = flank(1, mix(brow, rear, v), 1);
    return [w * q, y + .12 * crown(q) + h, z + .048 * (2 * v - 1) * crown(q)];
  }
  b.sheet(enamel, n, n, (u, v) => roof(2 * u - 1, v));
  if (!b.distant) {
    const cloth = { ...skins.upholstery, colour: 0xb4a792 };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++)
      b.sheet(cloth, 4, 2, (u, v) => roof(.5 * (i + u) - 1, (j + v) / 6, -.021));
    for (const v of [.094, .36, .66, .89])
      b.trim({ colour: 0x7d725f }, sample(n, u => roof(2 * u - 1, v, -.023)), .004);
  }
  for (const d of sides) {
    const inset = d < 0 ? .046 : .116;
    pane(d < 0 ? skins.front : skins.rear, n, (u, t, h) => screen(d, d * (2 * u - 1), t, h),
      inset, inset, d < 0 ? .062 : .118, d < 0 ? .937 : .853);
    const lead = (t: number) => Math.max(hinge, start(t) + .031);
    b.sheet(enamel, 1, last, (u, v) => {
      const t = rows[Math.round(v * last)];
      return flank(d, mix(start(t), lead(t), u), t);
    });
    pane(skins.rear, n / 2, (u, v, h) => {
      const taper = u * u * (1 - u) * (.22 - .63 * (2 * v - 1) ** 4);
      return flank(d, mix(pillar, stop(v), u + taper), v, h);
    }, .043, .231, .062, .919, d > 0);
    if (!b.distant) {
      b.trim(chrome, sample(n, u => roof(d, u, .002)), .012, 6);
      const blade = (u: number) => screen(-1, .395 * d + .664 * (u - .5), .137 + .053 * u, .009);
      b.trim(black, sample(6, blade), .007);
      b.trim(chrome, [screen(-1, .395 * d - .27, .043, .007), blade(.56)], .006, 10);
      // Follow the real bowed aperture on the inside too. A straight
      // dash leaves the underside of the curved bonnet visible at the ends.
      if (d < 0) {
        b.sheet(rubber, n, 5, (u, v) => {
          const q = 2 * u - 1;
          const [x, y, z] = screen(-1, q, .054, -.014);
          return [mix(x, q * .583, v), mix(y, .926 - .047 * q ** 4, v) + .007 * sin(v * PI), mix(z, -.714, v)];
        });
        b.trim(black, sample(24, u => screen(-1, 2 * u - 1, .066, -.018)), .009);
      }
    }
    if (d < 0) b.bind(fitting.door, pivot);
    pane(skins.side, n / 2, (u, v, h) => flank(d, mix(lead(v), pillar, u), v, h), .046, .032, .067, .926, d > 0);
    if (!b.distant) {
      b.trim(chrome, sample(7, u => flank(d, -.439, .052 + u * .886)), .012);
      for (const edge of [lead, () => pillar]) {
        b.sheet(rubber, 1, last, (u, v) => {
          const t = rows[Math.round(v * last)];
          return flank(d, edge(t), t, -.03 * u);
        });
        b.trim(black, rows.map(t => flank(d, edge(t), t, .003)), .004);
      }
      b.trim(chrome, [flank(d, -.602, .108), [d * .73, .978, -.649], [d * .826, 1.044, -.629]], .012, 6);
      b.oval(chrome, [d * .828, 1.047, -.629], [.07, .051, .023], 24);
      b.oval(skins.mirror, [d * .828, 1.047, -.611], [.064, .045, .009], 24);
    }
    b.bind();
  }
  if (!b.distant) interior(b, 'beetle', beetleSeat, { w: .653, pillar, cabin: [front, brow, rear, back] },
    { sill, threshold, hinge, shoulder }, roof(0, .04, -.014));
}

// A separate rolled wing bridges each open wheel well. Its teardrop section
// rises from the running board and closes beyond the axle under the lamp.
function wings(b: Press, d: number) {
  const steps = b.distant ? 8 : b.high ? 20 : 16;
  const sections = [
    [.594, .193, .721, .244], [.687, .191, .758, .44], [.782, .194, .77, .596], [.824, .223, .777, .659],
  ];
  for (let i = 0; i <= steps; i++) {
    const z = 1.2 - .363 * cos(PI * i / steps);
    sections.push([z, .314 + .363 * sin(PI * i / steps), .789 - .08 * (z - 1.2) ** 2,
      .816 - .69 * (z - 1.29) ** 2]);
  }
  sections.push([1.595, .266, .77, .749], [1.69, .275, .76, .717], [1.776, .302, .733, .642],
    [1.858, .321, .684, .516], [1.905, .347, .597, .387], [1.912, .355, .536, .355]);
  const last = sections.length - 1;
  for (const s of sides) {
    function at(i: number, u: number): Vec3 {
      const [z, low, outer, top] = sections[i];
      const inside = Math.min(.386, half(z) - .071);
      return [s * mix(inside, outer, .5 - .5 * cos(u * PI)), low + (top - low) * sin(u * PI) ** .8, d * z];
    }
    b.sheet(enamel, b.distant ? 6 : b.high ? 16 : 10, last, (u, v) => at(Math.round(v * last), u));
    b.sheet(black, 1, last, (u, v) => at(Math.round(v * last), u));
    if (!b.distant) {
      b.trim(enamel, sections.map((_, i) => at(i, 1)), .009, 6);
      b.trim(rubber, sections.slice(4, steps + 5).map((_, i) => {
        const [x, y, z] = at(i + 4, 1);
        return [x - s * .012, y - .008, z];
      }), .009);
    }
    const frontLamp = d < 0;
    const x = s * .575, y = frontLamp ? .639 : .563, z = 1.808;
    const size = frontLamp ? .116 : .078, tilt = frontLamp ? .455 : .431;
    function lens(skin: Skin, profile: [radius: number, protrusion: number][]) {
      b.sheet(skin, b.distant ? 10 : b.high ? 22 : 14, profile.length - 1, (u, v) => {
        const [r, h] = profile[Math.round(v * (profile.length - 1))];
        const rise = r * (frontLamp ? .114 : .095) * sin(u * tau);
        return [x + r * size * cos(u * tau), y + rise * cos(tilt) + h * sin(tilt),
          d * (z + h * cos(tilt) - rise * sin(tilt))];
      }, skin.tile ? (u, v) => lensUV(u, profile[Math.round(v * (profile.length - 1))][0] / profile[0][0]) : undefined);
    }
    lens(enamel, [[.35, -.213], [.91, -.116], [1.03, -.051], [1.013, 0]]);
    if (b.high) lens(rubber, [[1.04, -.008], [1.021, .003]]);
    lens(chrome, [[1.019, -.003], [1, .012], [.926, .024], [.84, .015]]);
    lens(frontLamp ? skins.lamp : skins.tail, [[.86, .014], [.74, .029], [0, .047]]);
    if (b.distant) continue;
    if (frontLamp) {
      b.oval(chrome, [x, .81, -1.402], [.054, .032, .107]);
      b.oval(amber, [x, .814, -1.463], [.049, .026, .052]);
    } else {
      b.oval(amber, [x, y + .064, z + .016], [.047, .026, .013]);
    }
  }
}

function bumper(b: Press, d: number) {
  const n = b.distant ? 10 : 22;
  const rail = (u: number, y: number, lift = 0): Vec3 => [.784 * u, y, d * (1.993 - .044 * u ** 2 - .138 * u ** 10 + lift)];
  b.sheet(chrome, n, 4, (u, v) => rail(2 * u - 1, .3285 - .0455 * cos(PI * v), .019 * sin(PI * v) - .003));
  const plate = (skin: Skin, w: number, h: number, lift: number) => b.sheet(skin, 4, 1, (u, v) => {
    const y = (d > 0 ? .548 : .329) + h * (v - .5);
    return [d * w * (u - .5), y, d * ((d > 0 ? 1.923 - .065 * v : 2.02) + lift)];
  });
  plate(black, .428, .12, 0);
  plate(skins.period, .406, .099, .009);
  if (b.distant) return;
  for (const y of [.283, .374]) b.trim(chrome, sample(n, u => rail(2 * u - 1, y)), .009);
  for (const s of sides) {
    b.oval(chrome, rail(.52 * s, .373, .002), [.044, .119, .042]);
    b.trim(steel, [rail(.52 * s, .328, -.18), rail(.52 * s, .328)], .018);
    if (d < 0) {
      b.oval(black, [s * .317, .438, -1.886], [.062, .034, .025]);
      for (const dy of [-.014, 0, .014])
        b.trim(chrome, [[s * .26, .438 + dy, -1.905], [s * .371, .438 + dy, -1.909]], .004);
    } else {
      b.trim(chrome, [[s * .179, .231, 1.8], [s * .179, .215, 2.012]], .026, 10);
      b.oval(black, [s * .179, .215, 2.012], [.022, .022, .002]);
    }
  }
  if (d > 0) b.oval(enamel, [0, .626, 1.821], [.154, .036, .071]);
}

export function beetle(b: Press) {
  body(b);
  cabin(b);
  for (const end of sides) {
    wings(b, end);
    bumper(b, end);
  }
}
