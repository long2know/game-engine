import { chest, Pattern, pelvis, type Point, type Ring, sides, turn } from './figures-mesh';

export const outfits = ['rucksack', 'linen', 'market', 'blazer', 'breton'] as const;
export type Outfit = typeof outfits[number];
const { cos, sin } = Math;
const cream = 0xe3d8c1, brass = 0xb88e50;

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
    const y = -.065 + (top + .065) * t;
    return [w * sin(a) - s * .013 * Math.max(0, -z * 5), y, z, .69 + t * .37];
  });
  if (b.detail) {
    b.grid(casual ? 0xcfc6b7 : 0x252326, 2 * sections.length, 2, (u, _, j) => {
      const i = Math.round(u * sections.length * 2);
      const [z, w] = sections[i < sections.length ? i : 2 * sections.length - i - 1];
      const x = (w + .001) * (u < .5 ? 1 : -1) - s * .013 * Math.max(0, -z * 5);
      return [j ? x : 0, (j === 2 ? -.063 : -.087) + Math.max(0, -.164 - z) * .32, z, j === 2 ? 1.13 : .58];
    });
    b.loft(0x433e3a, [[-.01, .038, .044], [.103, .036, .04]], 8);
    for (let i = 0; i < b.n(4, 2, 0); i++) {
      const y = .02 - .0074 * i, z = -.056 - .009 * i;
      b.line(casual ? cream : 0x271e1a, .0023, [[-.032, y - .012, z], [0, y + .003, z], [.032, y - .012, z]]);
    }
  }
}

function trousers(b: Pattern, style: Outfit) {
  b.bind(pelvis);
  b.loft('trousers', [[-.102, .034, .05, .003, 0, .69], [-.094, .09, .079, .004, 0, .8],
    [-.063, .138, .102, .004, 0, .92], [-.016, .169, .117, .005], [.079, .157, .104, .006], [.12, .134, .092]]);
  const wide = style === 'market' || style === 'linen';
  for (const { s, hip, knee, ankle } of sides) {
    b.bind(hip, [knee, -.375, -.478], [pelvis, -.171, -.034]);
    const w = wide ? .073 : .057;
    const rows: Ring[] = [
      [-.809, w, .067, 0, 0, .62], [-.785, w + .005, .071, -.002],
      [-.754, w, .065, .006, 0, .86], [-.704, w + .002, .066, .008],
      [-.606, wide ? .074 : .065, .079, .011], [-.516, .066, .072, .008],
      [-.473, .068, .076, .002, 0, .84], [-.445, .072, .079, -.006],
      [-.426, .07, .076, -.004, 0, .84], [-.41, .073, .083, -.003],
      [-.361, .071, .085], [-.235, .082, .096], [-.138, .091, .103, .005],
      [-.089, .093, .113, .004], [-.038, .091, .111, .006], [.039, .077, .09],
    ];
    b.loft('trousers', b.detail ? rows : [rows[0], rows[4], rows[7], rows[10], rows[12], rows[14]],
      b.n(12, 8, 6), b.n(.036, .029, 0));
    if (b.detail) b.loft('trousers', [[-.811, w + .004, .069, 0, 0, .75],
      [-.784, w + .009, .074, -.002, 0, 1.18], [-.78, w, .065]], 10);
    b.bind(ankle);
    shoe(b, s, style !== 'blazer' && style !== 'linen');
  }
}

function sleeves(b: Pattern, style: Outfit) {
  const rolled = style === 'linen' || style === 'breton';
  for (const { s, shoulder, elbow, hand, fingers } of sides) {
    b.bind(shoulder, [elbow, -.255, -.351], [chest, .002, .051]);
    const lower: Ring[] = [
      [-.584, .025, .03], [-.538, .029, .032], [-.465, .034, .04],
      [-.385, .044, .048], [-.341, .042, .045], [-.295, .039, .042], [-.202, .05, .051],
    ];
    if (rolled) b.loft('skin', b.detail ? lower : [lower[0], lower[3], lower[6]]);
    const cuff = rolled ? -.245 : -.536;
    const upper: Ring[] = [
      [cuff, rolled ? .058 : .036, rolled ? .062 : .045, 0, 0, .77],
      [cuff + .033, rolled ? .062 : .047, rolled ? .068 : .051],
      [-.443, .046, .05], [-.364, .056, .058], [-.328, .054, .057, 0, 0, .79],
      [-.302, .057, .061], [-.276, .053, .057, .004, 0, .87],
      [-.191, .06, .067], [-.089, .065, .073], [-.018, .063, .076],
      [.014, .055, .069, 0, -.009 * s], [.038, .039, .052, 0, -.026 * s], [.047, .012, .029, 0, -.045 * s],
      [.048, .001, .001, 0, -.069 * s],
    ];
    b.loft('coat', b.detail ? rolled ? [...upper.slice(0, 2), ...upper.slice(7)] : upper :
      [upper[0], ...(rolled ? [] : [upper[5]]), upper[8], upper[10], upper[13]], b.n(10, 8, 6), b.detail ? .045 : 0);
    if (b.detail) {
      const w = rolled ? .066 : .045;
      b.loft(rolled ? 'shirt' : 'coat', [[cuff - .007, w, w + .004, 0, 0, .74],
        [cuff + .024, w + .004, w + .007, 0, 0, 1.06], [cuff + .031, w - .003, w + .003]], 9, .021);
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
      b.loft('skin', [[-.097, .007, .009, -.041, -.023 * s], [-.069, .012, .016, -.041, -.015 * s],
        [-.037, .015, .016, -.025, -.01 * s]], 6);
      for (let i = 0; i < 4; i++) {
        const z = -.027 + .018 * i;
        b.loft('skin', [[-.158 + .006 * (i - 1) ** 2, .005, .006, z, -.024 * s, .82],
          [-.127, .011, .009, z, -.012 * s], [-.091, .011, .01, z, -.004 * s]], 5);
      }
    }
  }
}

const torso: Ring[] = [
  [-.036, .198, .142, .006, 0, .67], [-.018, .197, .139, .006], [.023, .19, .139, .008],
  [.057, .183, .13, .006, 0, .76], [.075, .185, .132, .006], [.108, .172, .119, .004, 0, .78],
  [.127, .177, .124, .003], [.171, .166, .116], [.24, .171, .119], [.319, .191, .131],
  [.386, .199, .134, -.002], [.453, .204, .113], [.486, .201, .1],
  [.516, .164, .082], [.539, .082, .065, -.006, 0, .8], [.541, .047, .048, -.009, 0, .6],
];

function jacket(b: Pattern, style: Outfit) {
  b.bind(pelvis, [chest, .016, .224]);
  const open = style !== 'linen' && style !== 'breton';
  const rows = b.detail ? torso : [torso[0], torso[7], torso[10], torso[12], torso[14]];
  b.loft('skin', [[.462, .071, .068, -.009, 0, .51], [.543, .054, .057, -.012, 0, .76],
    [.623, .051, .055, -.022, 0, .74], [.657, .057, .059, -.029]]);
  if (!open) {
    if (style === 'breton' && b.detail) {
      const stripes = rows.slice(0, 8);
      for (let i = 0; i < 5; i++) {
        const y = .213 + .052 * i;
        const w = [.17, .178, .19, .198, .204][i], d = [.119, .124, .131, .134, .126][i];
        for (const dy of [-.001, 0, .016, .017]) stripes.push([y + dy, w + .14 * dy, d]);
      }
      stripes.push(...rows.slice(11));
      b.loft(j => j >= 8 && j < 28 && (j % 4 === 1 || j % 4 === 2) ? 'shirt' : 'coat',
        stripes, b.n(18, 12, 8), .023, .84);
    } else b.loft('coat', rows, b.n(20, 14, 8), .026, .84);
    if (style === 'linen' && b.detail) for (let i = 0; i < 5; i++) {
      b.oval(cream, [0, .14 + .072 * i, [-.122, -.123, -.13, -.137, -.129][i]], .005, .005, .004);
    }
  } else {
    b.loft('shirt', rows.map(([y, w, d, z]) => [y + (y < .4 ? .012 : -.006), .94 * w, .955 * d, z]), b.n(16, 10, 7));
    const n = b.n(22, 16, 9);
    const edge = (u: number, j: number): Point => {
      const [y, w, d, z = 0] = rows[j];
      const gap = (style === 'blazer' ? .055 : .186) + .5 * Math.max(0, (.09 - y) * 2, (y - .26) * 3.2);
      const a = gap + (turn - 2 * gap) * u;
      const fold = .022 * sin(6 * a - y * 29) + .018 * cos(9 * a + y * 17);
      const power = .73 + .27 * Math.min(1, Math.max(0, (y + .03) / .195));
      return [(w + .008) * Math.sign(sin(a)) * Math.abs(sin(a)) ** power * (1 + fold),
        y + .23 * fold - (style === 'market' ? .087 * Math.max(0, .6 - y * 5) : 0),
        z - (d + .009) * Math.sign(cos(a)) * Math.abs(cos(a)) ** power * (1 + fold)];
    };
    b.grid('coat', n, rows.length - 1, (u, _, j) => [...edge(u, j), (rows[j][5] ?? 1) *
      (u === 0 || u === 1 ? .56 : 1 + .045 * sin(u * 64 + j))], false);
    if (b.detail) for (const s of [-1, 1]) {
      b.line('coat', .005, rows.map((_, j) => edge(s < 0 ? 1 : 0, j)));
      b.line('coat', .007, [[s * .085, .106, -.116], [s * .146, .174, -.081]]);
      if (style === 'blazer') {
        b.grid('coat', 2, 2, (u, _, j) => {
          const [x, y, z, w] = [[.014, .214, -.132, 0], [.062, .415, -.139, .071], [.063, .528, -.086, .041]][j];
          return [s * (x + w * u), y - .025 * u, z + .036 * u, u === .5 ? 1.22 : .77];
        }, false);
      }
    }
  }
  const scarf = style === 'market' || style === 'rucksack';
  if (scarf) {
    b.loft('trim', [[.509, .103, .087, -.011, 0, .68], [.532, .094, .089, -.014],
      [.552, .081, .074, -.014, 0, .81], [.568, .079, .068, -.01], [.574, .052, .052, -.01]], b.n(18, 12, 7), .055);
    if (b.detail) b.grid('trim', 5, 5, (u, v) => {
      const x = (u - .5) * .067, f = .006 * sin(10 * u + 3 * v);
      return [x + .057 * v - .031, .281 + v * .25 + x * .23, -.097 - .052 * (1 - v * v) - f, .9 + f * 39];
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
  if (style === 'rucksack') {
    b.loft('bag', [[.079, .092, .043, .177, 0, .6], [.097, .145, .069, .179], [.166, .15, .084, .182],
      [.346, .145, .086, .18], [.43, .133, .08, .166], [.47, .113, .068, .158],
      [.491, .085, .036, .147], [.494, .001, .001, .144]], b.n(16, 12, 8), .018, .56);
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
      const strap: Point[] = [[s * .158, .121, -.079], [s * .147, .34, -.12], [s * .129, .45, -.112],
        [s * .115, .524, -.076], [s * .114, .55, .008], [s * .113, .54, .062],
        [s * .109, .505, .106], [s * .102, .462, .137]];
      b.grid('leather', 2, strap.length - 1, (u, _, j) => {
        const [x, y, z] = strap[j];
        return [x + (u - .5) * .034, y, z, u === .5 ? 1.29 : .75];
      }, false);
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
    const w = tote ? .104 : .115, y = tote ? -.071 : .012;
    b.loft('bag', [[y - .083, .079, .039, z, x, .61], [y - .053, w, .063, z, x],
      [y + .091, w, .067, z, x], [y + (tote ? .18 : .112), w, .057, z, x]], 10, .032, .49);
    if (!b.detail) return;
    if (tote) {
      b.line('leather', .011, [[.158, .096, .148], [.144, .437, .1], [.161, .529, .032],
        [.18, .461, -.086], [.219, .272, -.082], [.274, .107, .091]]);
      b.loft(0xc18c4e, [[.058, .032, .032, .14, .184], [.199, .033, .033, .149, .239],
        [.254, .023, .026, .154, .258], [.271, .004, .004, .16, .266]], 9);
    } else {
      b.line('leather', .013, [[x, .118, -.153], [-.065, .234, -.142], [.024, .346, -.162],
        [.062, .419, -.149], [.124, .527, -.047], [.136, .497, .098], [.067, .374, .162],
        [-.021, .236, .154], [-.171, .09, .094], [-.201, .081, .019], [-.208, .088, -.09]]);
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
