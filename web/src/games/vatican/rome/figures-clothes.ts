import { chest, Pattern, pelvis, type Point, type Ring, sides, turn } from './figures-mesh';

export const outfits = ['rucksack', 'linen', 'market', 'blazer', 'breton'] as const;
export type Outfit = typeof outfits[number];
const { abs, cos, sin, exp, PI } = Math;
const cream = 0xe3d8c1, brass = 0xb88e50;
const zone = (y: number, at: number, width: number) => exp(-(((y - at) / width) ** 2));

function shoe(b: Pattern, s: number, casual: boolean) {
  // Longitudinal sections through the toe, instep, collar and heel.
  const sections = b.detail ? [
    [-.189, .006, -.057], [-.181, .035, -.044], [-.159, .052, -.029], [-.123, .055, -.022],
    [-.093, .051, -.012], [-.049, .046, .024], [-.023, .046, .036],
    [.025, .046, .037], [.055, .04, .024], [.068, .026, .012], [.07, .001, -.021],
  ] : [[-.181, .031, -.036], [-.135, .053, -.017], [-.028, .046, .033], [.052, .044, .028], [.066, .006, -.029]];
  b.grid('leather', b.n(12, 8, 6), sections.length - 1, (u, _, j) => {
    const [z, w, top] = sections[j], a = turn * u;
    const t = Math.max(0, cos(a)) ** .76;
    const sole = b.detail ? .065 : .087;
    const y = -sole + (top + sole) * t;
    return [w * sin(a) - s * .013 * Math.max(0, -z * 5), y, z, .53 + t * .52];
  });
  if (b.detail) {
    b.grid(casual ? 0xcfc6b7 : 0x252326, 2 * sections.length, 2, (u, _, j) => {
      const i = Math.round(u * sections.length * 2);
      const [z, w] = sections[i < sections.length ? i : 2 * sections.length - i - 1];
      const x = (w + .001) * (u < .5 ? 1 : -1) - s * .013 * Math.max(0, -z * 5);
      return [j ? x : 0, (j === 2 ? -.063 : -.087) + Math.max(0, -.164 - z) * .32, z, j === 2 ? 1.13 : .58];
    });
    b.loft(0x433e3a, [[-.01, .038, .044], [.103, .036, .04]], 8);
    for (let i = 0; i < b.n(5, 2, 0); i++) {
      const y = .023 - .0068 * i, z = -.053 - .008 * i, tilt = i % 2 ? .004 : -.004;
      b.line(casual ? cream : 0x271e1a, .0019, [[-.032, y - .016 + tilt, z + tilt],
        [-.004, y + .001, z], [.025, y - .016 - tilt, z - tilt]]);
    }
  }
}

// Bias each crease across the joint. Cloth gathers at the inside of a bend
// and stacks on a cuff, but the long stretches between them hang straight.
function tailoring(b: Pattern, rows: Ring[], style: Outfit, s: number, leg: boolean) {
  const ink = leg ? 'trousers' : 'coat', n = b.n(12, 8, 6);
  if (!b.detail) return b.loft(ink, rows, n);
  const surface = (a: number, j: number, seam = 0): [...Point, number] => {
    const [y, w, d, z = 0, x = 0, light = 1] = rows[j], front = cos(a), side = s * sin(a);
    const bend = zone(y, leg ? -.438 : -.306, .063), cuff = zone(y, rows[0][0] + .042, .049);
    const gather = bend * (.7 + (leg ? -.56 : .56) * front);
    const tension = sin(131 * y + 2.8 * side + 1.6 * front) * gather
      + .81 * cuff * cos(109 * y + 3.2 * side - 1.4 * front);
    const fold = (style === 'blazer' ? .64 : 1) *
      (.073 * tension + .024 * sin(5 * a + 8 * y) + .014 * cos(3 * a - 13 * y));
    const crease = leg && style === 'blazer' ? .004 * front ** 12 : 0;
    const height = y + (.008 * gather + .009 * cuff) * (side + .51 * sin(2 * a + s));
    const r = 1 + fold;
    const shade = light * (1 + 2 * fold - .135 * Math.max(0, -side) ** 4);
    return [x + (w * r + seam) * sin(a), height, z - (d * r + crease + seam) * front, shade];
  };
  b.grid(ink, n, rows.length - 1, (u, _, j) => {
    const [x, y, z, shade] = surface(turn * u, j);
    return [x, y, z, shade, [(u - .5) * (leg ? .47 : .36), y]];
  }, 'seam');
  if (b.detail === 2) b.grid(ink, 2, rows.length - 1, (u, _, j) => {
    const [x, y, z, shade] = surface(s * (PI * .5 + .076 * (u - .5)), j, .001);
    return [x, y, z, shade * (u === .5 ? 1.23 : .67)];
  }, false);
}

function trousers(b: Pattern, style: Outfit) {
  b.bind(pelvis);
  b.loft('trousers', [[-.061, .022, .044, .003, 0, .62], [-.056, .083, .079, .004, 0, .74],
    [-.037, .142, .103, .004, 0, .91], [-.009, .169, .116, .005], [.079, .157, .104, .006], [.12, .134, .092]]);
  const wide = style === 'market' || style === 'linen';
  for (const { s, hip, knee, ankle } of sides) {
    b.bind(hip, [knee, -.375, -.478], [pelvis, -.171, -.034]);
    const w = wide ? .067 : style === 'blazer' ? .061 : .052;
    const rows: Ring[] = [
      [-.823, w, .064, 0, 0, .8], [-.803, w + .002, .067, -.002],
      [-.78, w + .005, .072, -.003], [-.758, w, .066, .003],
      [-.735, w + .002, .065, .005], [-.699, w + .003, .066, .009],
      [-.609, wide ? .072 : .064, .078, .014], [-.525, .065, .076, .011],
      [-.484, .066, .075, .004], [-.457, .066, .076, -.001],
      [-.436, .068, .078, -.006], [-.419, .069, .079, -.005], [-.399, .07, .082, -.004],
      [-.36, .071, .085], [-.259, .079, .093], [-.169, .086, .1, .003, -.003 * s],
      [-.114, .09, .105, .005, -.005 * s], [-.078, .092, .111, .004, -.006 * s],
      [-.038, .092, .111, .006, -.008 * s], [.039, .077, .09],
    ];
    tailoring(b, b.detail === 2 ? rows : (b.detail ? [0, 2, 3, 5, 6, 7, 9, 10, 12, 13, 14, 16, 18, 19]
      : [0, 6, 10, 13, 16, 18]).map(i => rows[i]), style, s, true);
    if (b.detail && (style === 'breton' || style === 'rucksack')) {
      b.loft('trousers', [[-.822, w + .004, .069, 0, 0, .78],
        [-.795, w + .008, .074, -.002, 0, 1.13], [-.792, w, .065]], 10);
    }
    b.bind(ankle);
    shoe(b, s, style !== 'blazer' && style !== 'linen');
  }
}

function sleeves(b: Pattern, style: Outfit) {
  const rolled = style === 'linen' || style === 'breton';
  for (const { s, shoulder, elbow, hand, fingers } of sides) {
    b.bind(shoulder, [elbow, -.255, -.351], [chest, -.024, .042]);
    const lower: Ring[] = [
      [-.584, .025, .03], [-.538, .028, .031], [-.465, .034, .04],
      [-.385, .044, .048], [-.341, .043, .047, .002], [-.317, .044, .049, .007],
      [-.302, .046, .049, .007], [-.279, .046, .048, .004], [-.202, .05, .051, 0, 0, .68],
    ];
    if (rolled) b.loft('skin', b.detail ? lower : [lower[0], lower[3], lower[6], lower[8]]);
    const cuff = rolled ? -.245 : -.536;
    const upper: Ring[] = [
      [cuff, rolled ? .058 : .036, rolled ? .062 : .045, 0, 0, .77],
      [cuff + .033, rolled ? .062 : .047, rolled ? .068 : .051],
      [-.477, .045, .048], [-.426, .048, .05], [-.365, .051, .055], [-.336, .054, .057],
      [-.312, .055, .06, .004], [-.29, .056, .061, .006], [-.268, .054, .057, .004],
      [-.186, .057, .062], [-.117, .06, .066], [-.068, .062, .07], [-.028, .061, .072],
      [.002, .054, .067, 0, -.006 * s], [.021, .042, .058, 0, -.018 * s],
      [.036, .027, .043, 0, -.033 * s], [.044, .001, .001, 0, -.062 * s],
    ];
    tailoring(b, b.detail ? rolled ? [...upper.slice(0, 2), ...upper.slice(9)] : upper :
      [upper[0], ...(rolled ? [] : [upper[4], upper[7]]), upper[10], upper[13], upper[16]], style, s, false);
    if (b.detail) {
      const w = rolled ? .063 : .042;
      b.loft(rolled ? 'shirt' : 'coat', [[cuff - .009, w * .67, w * .77, 0, 0, .51],
        [cuff - .012, w, w + .006, 0, 0, .83], [cuff - .006, w + .003, w + .008],
        [cuff + .024, w + .004, w + .009, 0, 0, 1.06], [cuff + .031, w - .003, w + .003]], 10, .021);
      if (!rolled && b.detail === 2) b.oval(brass, [s * .045, cuff + .01, .005], .003, .005, .005, 6);
      if (s < 0 && rolled) {
        b.loft('leather', [[-.537, .032, .036], [-.514, .033, .037]], 8);
        b.oval(brass, [-.033, -.525, 0], .008, .018, .018);
      }
    }
    b.bind(hand, [fingers, -.072, -.099], [elbow, -.033, .009]);
    // Continue the wrist inside long cuffs, even when the palm turns across the forearm.
    b.loft('skin', [[-.116, .012, .025, .003, -.008 * s], [-.092, .021, .037, 0, -.004 * s],
      [-.062, .025, .042], [-.034, .025, .036], [rolled ? .01 : .047, .024, .03]], b.n(9, 7, 5));
    if (b.detail) {
      b.loft('skin', [[-.097, .004, .005, -.041, -.023 * s], [-.09, .009, .01, -.042, -.022 * s],
        [-.069, .012, .016, -.041, -.015 * s],
        [-.037, .015, .016, -.025, -.01 * s]], 6);
      for (let i = 0; i < 4; i++) {
        const z = -.027 + .018 * i, end = -.166 + .006 * (i - 1) ** 2;
        b.loft('skin', [[end, .003, .003, z, -.026 * s, .82], [end + .007, .008, .007, z, -.022 * s],
          [-.126, .009, .008, z, -.01 * s], [-.091, .011, .01, z, -.004 * s]], 5);
      }
    }
  }
}

const torso: Ring[] = [
  [-.034, .184, .132, .006, 0, .74], [-.018, .186, .135, .006], [.022, .182, .132, .007],
  [.048, .18, .129, .006], [.069, .178, .126, .006], [.093, .175, .124, .004],
  [.119, .173, .122, .003], [.146, .17, .119], [.176, .168, .117], [.239, .172, .119],
  [.315, .19, .13], [.384, .198, .133, -.002], [.422, .202, .125, -.001],
  [.453, .203, .114], [.486, .194, .099], [.514, .152, .082],
  [.537, .082, .065, -.006, 0, .8], [.542, .047, .048, -.009, 0, .6],
];

function panels(b: Pattern, style: Outfit) {
  const blazer = style === 'blazer', linen = style === 'linen', market = style === 'market';
  const open = !linen && style !== 'breton', striped = style === 'breton' && b.detail;
  const rows = b.detail ? torso.slice() : [torso[0], torso[8], torso[11], torso[14], torso[16]];
  if (striped) {
    const stripes: Ring[] = [];
    for (let i = 0; i < 5; i++) {
      const y = .211 + .052 * i;
      const w = [.17, .178, .19, .198, .204][i], d = [.119, .124, .131, .134, .126][i];
      for (const dy of [-.001, 0, .016, .017]) stripes.push([y + dy, w + .14 * dy, d]);
    }
    rows.splice(9, 4, ...stripes);
  }
  const last = rows.length - 1;
  // Let each half of the hem ride up with its thigh when seated.
  b.bind(pelvis, (x, y, z) => y < .016 ? [sides[Number(x > 0)].hip, .016, -.223 - Math.max(z, 0)] : [chest, .016, .224]);
  const gap = (j: number) => !open ? 0 : (blazer ? .031 : .176)
    + Math.max(0, (.109 - rows[j][0]) * 1.38, (rows[j][0] - .236) * 1.66);
  // The same surface drives both the cut of the garment and the placement
  // of its facings, pockets and stitching, even across the bent waist.
  function at(a: number, j: number, offset = 0): [...Point, number] {
    const [y, w, d, z = 0, , shade = 1] = rows[j], s = sin(a), c = cos(a);
    const waist = zone(y, .094, .098), underarm = zone(y, .375, .093) * s ** 4;
    const hem = Math.max(0, (.188 - y) / .222) ** 1.5;
    const tail = market ? .116 : blazer ? .069 : linen ? .016 + .032 * c * c : .023;
    const drag = .34 * sin(7 * a + 9 * y) + .28 * cos(5 * a - 14 * y)
      + waist * (.34 + abs(s)) * sin(112 * y + 3.7 * s - 2.5 * c)
      + .74 * underarm * cos(53 * y + 4 * c);
    const crease = (blazer ? .0034 : .0067) * drag;
    const ease = (open ? .007 : 0) + (market ? .022 : blazer ? .006 : 0) * hem + offset + crease;
    const power = .88 - .09 * hem;
    return [(w + ease) * Math.sign(s) * abs(s) ** power,
      y - tail * hem + waist * (.017 * sin(2 * a + 7 * y) + .008 * s) - .011 * underarm,
      z - (d + ease) * Math.sign(c) * abs(c) ** power,
      shade * (1 + .102 * drag - .18 * underarm)];
  }
  const n = open ? b.n(24, 16, 9) : b.n(20, 12, 8);
  b.grid(j => striped && j >= 9 && j < 29 && (j % 4 === 2 || j % 4 === 3) ? 'shirt' : 'coat', n, last,
    (u, _, j) => {
      const [x, y, z, light] = at(gap(j) + (turn - 2 * gap(j)) * u, j);
      return [x, y, z, light, [u - .5, y]];
    }, open ? false : 'seam');
  if (open) b.grid('shirt', b.n(8, 6, 4), last, (u, _, j) => {
    const [x, , z, shade] = at((u - .5) * 2.15, j, -.018);
    return [x, rows[j][0], z, shade * (.72 + .28 * sin(PI * u))];
  }, false);
  if (!b.detail && style === 'breton') {
    for (let i = 0; i < 3; i++) b.grid('shirt', n, 1, (u, v) => {
      const [x1, y1, z1] = at(turn * u, 1, .003), [x2, y2, z2] = at(turn * u, 2, .003);
      const t = .13 + .32 * i + .12 * v;
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z1 + (z2 - z1) * t];
    });
  }
  if (!b.detail) return;
  if (b.detail === 2 && (blazer || linen || market)) b.grid('coat', 2, last, (u, _, j) => {
    const [x, y, z] = at(PI + .026 * (u - .5), j, .0016);
    return [x, y, z, u === .5 ? 1.14 : .69];
  }, false);
  if (linen) {
    b.grid('coat', 4, last, (u, _, j) => {
      const [x, y, z] = at(.124 * (u - .5), j, .0021);
      return [x, y, z, u === 0 || u === 1 ? .57 : 1.09];
    }, false);
    for (const j of [4, 7, 9, 10, 11, 13]) {
      const [x, y, z] = at(0, j, .004);
      b.oval(cream, [x, y, z], .005, .005, .002, 6);
    }
    b.grid('coat', 5, 3, (u, _, j) => {
      const [x, y, z] = at(.222 + .43 * u, 10 + j, .003);
      return [x, y - (j ? 0 : .014 * sin(PI * u)), z, u === 0 || u === 1 || !j ? .68 : j === 3 ? 1.19 : 1];
    }, false);
  }
  if (open) for (const s of [-1, 1]) {
    b.grid('coat', 3, last, (u, _, j) => {
      const [x, y, z, shade] = at(s * (gap(j) + .105 * u), j, .0025);
      return [x, y, z, shade * (u === 0 ? .51 : u === 1 ? .74 : 1.14)];
    }, false);
    b.grid('coat', 3, 4, (u, v, j) => {
      const [x, y, z] = at(s * (.51 + .47 * v + .122 * (u - .5)), 5 + j, .0035);
      return [x, y, z, u < .4 ? .49 : u === 1 ? .73 : 1.18];
    }, false);
    if (blazer) b.grid('coat', 3, 6, (u, _, j) => {
      const width = [.022, .207, .39, .295, .427, .31, .114][j];
      const [x, y, z] = at(s * (gap(9 + j) + width * u), 9 + j, .005 + .006 * sin(PI * u));
      return [x, y - .011 * u, z, u === 1 ? .64 : 1.09];
    }, false);
  }
}

function jacket(b: Pattern, style: Outfit) {
  b.bind(pelvis, [chest, .016, .224]);
  b.loft('skin', [[.462, .071, .068, -.009, 0, .51], [.525, .065, .061, -.011, 0, .74],
    [.559, .053, .054, -.012, 0, .83], [.604, .05, .053, -.017, 0, .73],
    [.637, .055, .058, -.025, 0, .66], [.659, .061, .063, -.029]]);
  panels(b, style);
  b.bind(pelvis, [chest, .016, .224]);
  const scarf = style === 'market' || style === 'rucksack';
  if (scarf) {
    b.grid('trim', b.n(18, 12, 7), 6, (u, v, j) => {
      const a = turn * u, c = cos(a), s = sin(a);
      const r = [.082, .106, .097, .098, .084, .083, .05][j] + .005 * sin(5 * a + 3 * v);
      return [s * r, .505 + .068 * v - .023 * c * (1 - v) + .008 * s + .007 * sin(2 * a + 3 * v),
        -.014 - .904 * c * r, [.53, .98, .66, 1.12, .71, 1.04, .69][j]];
    });
    if (b.detail) b.grid('trim', 7, 7, (u, v) => {
      const x = (u - .5) * .071, f = .006 * sin(13 * u + 4 * v);
      return [x + .059 * v - .039, .263 + v * .263 + x * .36, -.153 + .045 * v ** 3 - f,
        (.92 + f * 35) * (u === 0 || u === 1 ? .69 : 1)];
    }, false);
  } else if (b.detail) {
    b.loft('shirt', [[.522, .103, .082, -.009, 0, .71], [.542, .077, .067, -.012],
      [.548, .054, .054, -.012]], 14);
    if (style !== 'breton') for (const s of [-1, 1]) {
      b.grid('shirt', 2, 2, (u, _, j) => {
        const [x, y, z, width] = [[.054, .462, -.125, .001], [.018, .509, -.107, .078], [.046, .551, -.077, .023]][j];
        return [s * (x + u * width), y, z + .023 * u, u === 1 ? .72 : 1.07];
      }, false);
    }
  }
}

function luggage(b: Pattern, style: Outfit) {
  function strap(path: Point[], width: number) {
    b.grid('leather', b.n(4, 2, 1), path.length - 1, (u, _, j) => {
      const [x, y, z] = path[j], pad = sin(PI * u);
      return [x + (u - .5) * width, y, z * (1 + .032 * pad), b.detail ? .65 + .49 * pad : .9];
    }, false);
  }
  if (style === 'rucksack') {
    b.loft('bag', [[.079, .092, .043, .177, 0, .6], [.097, .145, .069, .179], [.166, .15, .084, .182],
      [.346, .145, .086, .18], [.43, .133, .08, .166], [.47, .113, .068, .158],
      [.491, .085, .036, .147], [.494, .001, .001, .144]], b.n(16, 12, 8), .018, .56);
    for (const s of [-1, 1]) {
      strap([[s * .158, .121, -.079], [s * .147, .34, -.111], [s * .129, .45, -.102],
        [s * .115, .512, -.067], [s * .114, .533, .008], [s * .113, .52, .058],
        [s * .109, .492, .101], [s * .102, .462, .137]], .034);
    }
    if (!b.detail) return;
    b.line('leather', .009, [[-.056, .482, .134], [-.041, .515, .151], [.041, .515, .151], [.056, .482, .134]]);
    b.loft('leather', [[.084, .119, .057, .182], [.122, .149, .08, .182], [.133, .151, .082, .182]], 16, 0, .52);
    b.loft('bag', [[.149, .091, .017, .26, 0, .62], [.16, .112, .026, .263],
      [.237, .11, .029, .262], [.248, .098, .027, .26], [.255, .083, .021, .259]], 14, .015, .45);
    b.line('leather', .005, [[-.091, .227, .286], [0, .224, .296], [.094, .227, .286]]);
    b.oval(brass, [-.08, .219, .293], .006, .013, .004);
    const flap = (x: number, v: number): Point =>
      [x * (.14 - .037 * v * v), .283 + .186 * v + .031 * x * x * (1 - v), .286 - .057 * v ** 3 - .034 * x ** 4];
    b.grid('bag', 10, 4, (u, v) => [...flap(2 * u - 1, v), .85 + .22 * v], false);
    b.line('leather', .002, Array.from({ length: 11 }, (_, i) => flap(i / 5 - 1, 0)));
    b.loft(0x476d69, [[.226, .034, .034, .192, .152], [.317, .034, .034, .192, .152],
      [.331, .021, .021, .192, .152], [.346, .019, .019, .192, .152]], 10);
    b.loft(0xc1b6a3, [[.337, .023, .023, .192, .152], [.354, .023, .023, .192, .152],
      [.355, .001, .001, .192, .152]], 10);
    b.loft('bag', [[.123, .019, .038, .192, .14, .73], [.152, .041, .047, .192, .151],
      [.234, .043, .045, .192, .151], [.249, .038, .041, .192, .151, .71]], 10, .019);
    for (const s of [-1, 1]) {
      b.grid('leather', 2, 5, (u, _, j) => {
        const [x, y, z] = flap(s * .57 + .16 * (u - .5), (j - 1) / 4);
        return [x, y, z + .006, u === .5 ? 1.28 : .77];
      }, false);
      b.oval(brass, [s * .081, .299, .289], .016, .012, .006);
    }
    if (b.detail === 2) {
      b.grid('leather', 2, 2, (u, v) => [u * .065 - .0325, .34 + .041 * v, .291 - .013 * v], false);
      for (const s of [-1, 1]) b.line(cream, .0018, [[.023 * s, .35, .291], [0, .369, .286]]);
    }
  } else if (style === 'market' || style === 'breton') {
    const tote = style === 'market', x = tote ? .204 : -.141, z = tote ? .114 : -.125;
    const w = tote ? .104 : .115, y = tote ? -.071 : .012, top = y + (tote ? .18 : .112);
    b.loft('bag', [[y - .083, .079, .039, z, x, .61], [y - .053, w, .063, z, x],
      [y + .091, w, .067, z, x], [top, w, .057, z, x]], 10, .032, .49);
    strap(tote ? [[.158, .096, .148], [.144, .437, .1], [.161, .509, .032],
      [.18, .461, -.086], [.219, .272, -.082], [.274, .107, .091]] :
      [[x, .118, -.153], [-.065, .234, -.142], [.024, .346, -.162], [.062, .419, -.149],
        [.124, .527, -.047], [.136, .497, .098], [.067, .374, .162], [-.021, .236, .154],
        [-.171, .09, .094], [-.201, .081, .019], [-.208, .088, -.09]], tote ? .028 : .035);
    if (!b.detail) return;
    b.loft('bag', [[top - .019, w + .002, .062, z, x, .71], [top, w + .004, .061, z, x, 1.12],
      [top + .002, w - .004, .054, z, x], [top - .019, .001, .001, z, x, .32]], 10, .011, .49);
    if (tote) {
      b.loft(0xc18c4e, [[.058, .032, .032, .14, .184], [.199, .033, .033, .149, .239],
        [.254, .023, .026, .154, .258], [.271, .004, .004, .16, .266]], 9);
    } else {
      b.grid('bag', 8, 3, (u, v) => {
        const a = 2 * u - 1;
        return [x + .106 * a, .038 + .084 * v + .039 * a * a * (1 - v),
          -.199 + .01 * v ** 2 + .017 * a ** 4, .76 + .32 * v];
      }, false);
      b.oval(brass, [x, .048, -.197], .016, .011, .004);
    }
  } else if (style === 'linen') {
    if (b.detail) b.line('leather', .006, [[-.058, .231, -.144], [-.095, .397, -.128], [-.09, .479, -.109],
      [-.087, .534, -.067], [0, .532, .04], [.087, .534, -.067], [.09, .479, -.109],
      [.095, .397, -.128], [.058, .231, -.144]]);
    b.loft(0x282827, [[.163, .065, .023, -.149], [.172, .077, .029, -.149],
      [.242, .077, .029, -.149], [.247, .047, .02, -.149]], b.n(12, 10, 6), 0, .4);
    if (!b.detail) return;
    b.line(0x39373a, .031, [[0, .206, -.161], [0, .206, -.217]], 12);
    b.oval(0x283a45, [0, .206, -.216], .026, .026, .006);
  }
}

export function ridingArms(detail: number) {
  const b = new Pattern(detail);
  const palm = [
    [.081, .001, .04, .001], [.073, .022, .04, .02], [.062, .029, .041, .023], [.052, .035, .036, .025],
    [.03, .042, .036, .021], [.011, .043, .037, .017], [-.004, .04, .035, .014], [-.013, .023, .032, .006],
  ];
  for (const { s, elbow, hand, fingers } of sides) {
    b.bind(elbow);
    b.loft('coat', [[-.26, .035, .038], [-.226, .046, .048], [-.192, .043, .045, 0, 0, .86],
      [-.166, .048, .049], [-.107, .054, .055], [-.084, .053, .054, 0, 0, .8],
      [-.05, .058, .06], [.045, .061, .065], [.19, .065, .07]], 14, .036);
    b.loft('coat', [[-.262, .001, .001, 0, 0, .38], [-.261, .035, .037, 0, 0, .61],
      [-.26, .042, .044], [-.235, .047, .049, 0, 0, 1.16],
      [-.23, .045, .048, 0, 0, .67]], 14, .013);
    b.bind(hand);
    b.grid('skin', 16, palm.length - 1, (u, _, j) => {
      const [z, width, y, h] = palm[j];
      return [width * sin(turn * u), y - h * cos(turn * u), z, .9 - .1 * cos(turn * u)];
    });
    b.oval('skin', [-.026 * s, .024, .033], .017, .021, .019, 10);
    b.line('skin', .012, [[-.025 * s, .031, .037], [-.036 * s, .021, .032],
      [-.041 * s, .002, .029], [-.038 * s, -.014, .022], [-.029 * s, -.024, .004]], 10);
    b.oval('skin', [-.029 * s, -.024, .004], .012, .011, .012, 8);
    // Ring and little fingers wrap the rubber. The other two follow the lever.
    for (let i = 0; i < 4; i++) {
      const x = s * (.021 * i - .0315), r = i === 3 ? .009 : .0105;
      b.bind(hand);
      b.oval('skin', [x, .042 - .001 * i, .009], r, .012, .018, 10);
      if (i < 2) b.bind(fingers);
      const curve = i < 2
        ? [[.04, .012], [.039, -.011], [.032, -.046], [.019, -.075], [.002, -.095], [-.012, -.091], [-.018, -.077]]
        : [[.04, .012], [.035, -.006], [.026, -.02], [.009, -.032], [-.01, -.031], [-.025, -.02], [-.032, -.003]];
      const points: Point[] = curve.map(([y, z]) => [x, y, z]);
      b.line('skin', r, points, 10);
      b.oval('skin', points[points.length - 1], r, r, r, 8);
    }
  }
  return b.geometry();
}

export function clothes(style: Outfit, detail: number) {
  const b = new Pattern(detail);
  trousers(b, style);
  sleeves(b, style);
  jacket(b, style);
  luggage(b, style);
  return b.geometry();
}
