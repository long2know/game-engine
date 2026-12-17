import { Vector3 } from 'three';
import { hand } from './figures-clothing-hands';
import { collar, neck } from './figures-clothing-neck';
import { shoe } from './figures-clothing-shoes';
import { chest, Pattern, pelvis, type Point, type Ring, sides, turn } from './figures-mesh';

export { ridingArms } from './figures-clothing-hands';
export const outfits = ['rucksack', 'linen', 'market', 'blazer', 'breton', 'commuter'] as const;
export type Outfit = typeof outfits[number];
const { abs, cos, sin, exp, min, max, PI } = Math;
const cream = 0xe3d8c1, brass = 0xb88e50;
const zone = (y: number, at: number, width: number) => exp(-(((y - at) / width) ** 2));
const ridge = (d: number, w: number) => zone(d, -.45 * w, w) - .78 * zone(d, .71 * w, .74 * w);
const slope = (x: number, y: number) => {
  const t = min(1, max(0, (abs(x) - .104) / .09));
  return t * t * (3 - 2 * t) * min(1, max(0, (y - .355) / .133));
};

// Cut bands into the knit rather than laying a second surface over the folds.
function bands(rows: Ring[], start: number, count: number) {
  const first = rows.findIndex(([y]) => y > start - .004);
  const knit = rows.slice(0, first);
  for (let i = 0; i < count; i++) for (const dy of [-.001, 0, .014, .015]) {
    const y = start + .046 * i + dy, j = rows.findIndex(r => r[0] > y);
    const a = rows[j - 1], c = rows[j], t = (y - a[0]) / (c[0] - a[0]);
    const mix = (k: number) => (1 - t) * (a[k] ?? 0) + t * (c[k] ?? 0);
    knit.push([y, mix(1), mix(2), mix(3), mix(4)]);
  }
  const stop = knit.length;
  knit.push(...rows.filter(([y]) => y > start + .046 * (count - 1) + .018));
  const ink = (j: number): 'shirt' | 'coat' =>
    j >= first && j < stop && ((j - first) % 4 === 1 || (j - first) % 4 === 2) ? 'shirt' : 'coat';
  return { knit, ink };
}

// Bias each crease across the joint. Cloth gathers at the inside of a bend
// and stacks on a cuff, but the long stretches between them hang straight.
function tailoring(b: Pattern, rows: Ring[], style: Outfit, s: number, leg: boolean) {
  const n = b.n(leg ? 16 : 20, 10, 6), pressed = style === 'blazer';
  if (!b.detail) return b.loft(leg ? 'trousers' : 'coat', rows, n);
  const stripes = !leg && style === 'breton' ? bands(rows, -.211, 4) : undefined;
  const ink = leg ? 'trousers' : stripes?.ink ?? 'coat';
  if (stripes) rows = stripes.knit;
  const surface = (a: number, j: number, seam = 0): [...Point, number] => {
    const [y, w, d, z = 0, x = 0, light = 1] = rows[j], front = cos(a), side = s * sin(a);
    const bend = zone(y, leg ? -.438 : -.306, .066), cuff = zone(y, rows[0][0] + .048, .05);
    const compression = bend * (.71 + (leg ? -.58 : .58) * front);
    const seat = leg ? zone(y, -.125, .069) : 0, inside = max(0, -side);
    const tension = leg ? sin(124 * y + 1.8 * side + 1.6 * front + .48 * s) * compression
      + .91 * cuff * cos(110 * y + 2.6 * side - 1.4 * front + .73 * s)
      + .67 * seat * max(0, front) * sin(82 * y + 4 * side)
      : compression * (ridge(y + .304 + .021 * side, .018) + .76 * ridge(y + .348 - .016 * side, .014))
        + cuff * ridge(y - rows[0][0] - .059 + .019 * side + .01 * front, .017)
        + .82 * zone(y, -.128, .078) * ridge(y + .135 + .046 * front - .019 * side, .019);
    const pull = .61 * sin(5 * a + 8 * y) + .39 * cos(3 * a - 13 * y);
    const smoothCap = leg ? 1 : min(1, max(0, (-y - .007) / .102));
    const fold = (pressed ? .62 : 1) * smoothCap * ((leg ? .069 : .087) * tension + .029 * pull);
    const crease = leg && pressed ? .0042 * front ** 16 : 0;
    const kneecap = leg ? .006 * max(0, front) ** 5 * zone(y, -.436, .041) : 0;
    const height = y + (.009 * compression + .006 * cuff) * (side + .48 * sin(2 * a + s));
    const shade = light * (1 + 2.4 * fold - (.14 + .18 * seat) * inside ** 4 * smoothCap - .04 * bend);
    return [x + (w * (1 + fold) + seam) * sin(a), height,
      z - (d * (1 + fold) + crease + kneecap + seam) * front, shade];
  };
  // Set the back sleeve seam into the fabric itself. A separate straight
  // welt would disappear into the bent elbow and float across its creases.
  const angles = Array.from({ length: n + 1 }, (_, i) => turn * i / n);
  const seam = s > 0 ? .6 * PI : 1.4 * PI;
  if (!leg && b.detail === 2) angles.splice(Math.round(n * seam / turn), 1, seam - .049, seam, seam + .049);
  b.grid(ink, angles.length - 1, rows.length - 1, (u, _, j) => {
    const a = angles[Math.round(u * (angles.length - 1))];
    const sewn = !leg && b.detail === 2 && abs(a - seam) < .05;
    const fade = sewn ? min(1, max(0, (-rows[j][0] - .047) / .058)) : 0;
    const [x, y, z, shade] = surface(a, j, a === seam ? .00064 * fade : 0);
    return [x, y, z, shade * (1 + fade * (a === seam ? .09 : -.12)), [(a / turn - .5) * (leg ? .47 : .36), y]];
  }, 'seam');
  if (leg && b.detail === 2) b.grid(ink, 2, rows.length - 3, (u, _, j) => {
    const [x, y, z, shade] = surface(s * (PI * .5 + .088 * (u - .5)), j, .0008);
    return [x, y, z, shade * (u === .5 ? 1.13 : .68)];
  }, false);
}

function trousers(b: Pattern, style: Outfit) {
  b.bind(pelvis);
  b.loft('trousers', [[-.065, .028, .051, .012, 0, .61], [-.057, .081, .084, .011, 0, .75],
    [-.033, .145, .101, .01, 0, .91], [-.006, .169, .114, .009], [.073, .159, .105, .006], [.12, .137, .093]]);
  const wide = style === 'market' || style === 'linen', rolled = style === 'rucksack' || style === 'breton';
  const hem = style === 'breton' ? -.791 : style === 'linen' ? -.803 : style === 'blazer' ? -.835 : -.822;
  const w = rolled ? .051 : style === 'market' ? .067 : .06;
  for (const side of sides) {
    const { s, hip, knee } = side;
    b.bind(hip, [knee, -.375, -.478], [pelvis, -.171, -.034]);
    const rows: Ring[] = [
      [hem, w, .063, -.002, 0, .76], [hem + .016, w + .002, .066, -.004],
      [hem + .034, w + .003, .067, -.002], [hem + .053, w, .063, .003],
      [hem + .071, w + .002, .064, .006], [-.693, w + .003, .066, .01],
      [-.618, wide ? .071 : .061, .073, .015, -.002 * s],
      [-.559, wide ? .072 : .065, .077, .016, -.003 * s], [-.519, .064, .073, .01],
      [-.48, .063, .07, .004], [-.456, .062, .071, -.002], [-.436, .064, .072, -.006],
      [-.417, .065, .075, -.005], [-.397, .065, .078, -.003], [-.359, .068, .081],
      [-.278, .077, .091, -.001, .001 * s], [-.2, .081, .096, .002],
      [-.148, .084, .101, .006, -.003 * s], [-.12, .086, .104, .008, -.004 * s],
      [-.096, .088, .109, .01, -.005 * s], [-.065, .089, .11, .01, -.006 * s],
      [-.032, .088, .109, .008, -.007 * s], [.039, .075, .092, .005],
    ];
    tailoring(b, b.detail === 2 ? rows : (b.detail ? [0, 2, 3, 5, 7, 8, 10, 11, 13, 14, 15, 17, 19, 21, 22]
      : [0, 7, 9, 11, 13, 15, 18, 21]).map(i => rows[i]), style, s, true);
    if (b.detail && rolled) {
      b.loft('trousers', [[hem + .002, w - .007, .054, 0, 0, .45], [hem - .003, w + .005, .07, -.002, 0, .78],
        [hem, w + .006, .071, -.002], [hem + .021, w + .008, .073, -.002, 0, 1.12],
        [hem + .024, w + .003, .067, -.002, 0, .81]], b.n(14, 9, 6), .012);
    }
    shoe(b, side, style);
  }
}

function sleeves(b: Pattern, style: Outfit) {
  const linen = style === 'linen', knit = style === 'breton', rolled = linen || knit;
  const cuff = linen ? -.218 : knit ? -.391 : style === 'blazer' ? -.524 : -.536;
  const w = linen ? .061 : knit ? .052 : .042;
  for (const side of sides) {
    const { s, shoulder, elbow } = side;
    b.bind(shoulder, [elbow, -.215, -.397], [chest, -.061, .016]);
    if (rolled) {
      const lower: Ring[] = [
        [-.551, .024, .031, 0, 0, .98], [-.539, .025, .032], [-.494, .029, .035, -.001],
        [-.45, .034, .041, -.002, .002 * s], [-.403, .041, .047, -.003, .003 * s],
        [-.367, .044, .047, -.002], [-.341, .043, .045, .003, -.001 * s], [-.316, .04, .045, .008],
        [-.302, .041, .046, .008], [-.28, .043, .047, .005], [-.247, .045, .048, .002],
        [-.193, .05, .051, 0, 0, .68],
      ];
      const arm = b.detail ? lower.slice(0, knit ? 6 : undefined)
        : [lower[0], lower[5], ...(knit ? [] : [lower[7], lower[9], lower[11]])];
      b.grid('skin', b.n(24, 12, 6), arm.length - 1, (u, _, j) => {
        const [y, w, d, z = 0, x = 0, light = 1] = arm[j], a = turn * u, c = cos(a);
        const extensor = zone(y, -.424, .073) * zone(c, .6, .33) * s * sin(a);
        const crease = zone(y, -.302 + .01 * s * sin(a), .014) * max(0, c);
        const relief = j ? .0029 * extensor - .0013 * crease : 0;
        const tone = light * (1 + .061 * extensor - .13 * crease);
        return [x + (w + relief) * sin(a), y, z - (d + relief) * c, [tone, .97 * tone, .973 * tone]];
      });
    }
    const pad = style === 'blazer' ? .004 : linen || knit ? -.003 : 0;
    const upper: Ring[] = [
      [cuff, w - .004, w + .003, 0, 0, .77], [cuff + .027, w, w + .006],
      [-.477, .044, .048], [-.455, .048, .051], [-.411, .049, .054], [-.365, .052, .056],
      [-.341, .053, .056], [-.318, .053, .058, .005], [-.298, .054, .059, .006], [-.271, .052, .056, .004],
      [-.196, .054, .059], [-.157, .055, .061, -.002], [-.122, .056, .062, -.001],
      [-.091, .057 + pad, .064, -.001], [-.068, .057 + pad, .065, -.002, -.002 * s],
      [-.047, .054 + pad, .064, -.003, -.005 * s], [-.032, .051 + pad, .061, -.003, -.012 * s],
      [-.017, .046 + pad, .055, -.002, -.025 * s], [-.005 + pad, .041, .05, 0, -.04 * s],
      [.006 + pad, .034, .043, 0, -.058 * s], [.016, .025, .031, 0, -.076 * s],
      [.023, .013, .018, 0, -.095 * s],
    ];
    const cut = upper.filter(([y], i) => i < 2 || y > cuff + .033);
    // One continuous turn, including the underside of the cuff.
    if (linen) cut.splice(0, 2, [cuff - .004, .041, .046, 0, 0, .51],
      [cuff - .012, .057, .063, 0, 0, .73], [cuff - .01, .063, .069, 0, 0, .93],
      [cuff + .012, .065, .071, 0, 0, 1.08], [cuff + .02, .065, .07],
      [cuff + .025, .059, .065, 0, 0, .76], [cuff + .032, .058, .064]);
    else cut.splice(0, 2, [cuff - .004, w * .58, w * .71, 0, 0, .45],
      [cuff - .012, w - .002, w + .004, 0, 0, .79], [cuff - .009, w, w + .006],
      [cuff + .017, w + .002, w + .007, 0, 0, 1.04], [cuff + .02, w, w + .006, 0, 0, .84],
      [cuff + .025, w + .001, w + .006]);
    const distant = [0, ...(linen ? [] : [5, 7, 9]), 12, 15, 18, 21];
    tailoring(b, b.detail ? cut : distant.map(i => upper[i]), style, s, false);
    if (b.detail) {
      if (style === 'blazer') b.loft('shirt', [[-.547, .031, .037], [-.53, .036, .04]], 10);
      if (!rolled && b.detail === 2) b.oval(0x514238, [s * .044, cuff + .01, .005], .003, .005, .005, 6);
      if (s < 0 && rolled) {
        b.loft('leather', [[-.536, .028, .035], [-.515, .029, .036]], 10);
        b.grid(0xb9ad97, 12, 3, (u, _, j) => {
          const r = [.016, .017, .015, .014][j];
          return [j ? -.034 : -.026, -.525 + r * cos(turn * u), r * sin(turn * u), j === 2 ? 1.17 : .64];
        });
        b.grid(0x34383a, 12, 1, (u, v) =>
          [-.0335, -.525 + v * .015 * cos(turn * u), v * .015 * sin(turn * u)]);
        if (b.detail === 2) b.line(cream, .00057, [[-.034, -.517, .004], [-.034, -.525, 0], [-.034, -.529, .01]]);
      }
    }
    hand(b, side, rolled);
  }
}

const torso: Ring[] = [
  [-.034, .181, .129, .009, 0, .74], [-.018, .183, .13, .009], [.022, .18, .128, .008],
  [.048, .176, .125, .006], [.069, .174, .122, .004], [.093, .17, .12, .003],
  [.119, .166, .117, .002], [.146, .164, .115], [.176, .163, .113], [.239, .168, .115, -.002],
  [.315, .181, .124, -.004], [.378, .186, .129, -.005], [.418, .19, .122, -.003],
  [.45, .192, .111], [.481, .182, .098], [.503, .149, .085, -.002],
  [.519, .105, .074, -.006, 0, .91], [.531, .07, .066, -.011, 0, .75],
];

function panels(b: Pattern, style: Outfit) {
  const blazer = style === 'blazer', linen = style === 'linen', market = style === 'market';
  const open = !linen && style !== 'breton';
  const stripes = style === 'breton' && b.detail ? bands(torso, .176, 6) : undefined;
  const rows = b.detail ? stripes?.knit ?? torso : [torso[0], torso[8], torso[11], torso[14], torso[17]];
  const last = rows.length - 1;
  // Keep the cut lines fixed, but sample between them where the fabric
  // bridges a long span. The facings and placket use those same samples.
  const samples = [0];
  for (let j = 1; j <= last; j++) {
    const steps = b.detail === 2 ? Math.ceil((rows[j][0] - rows[j - 1][0]) / .026) : 1;
    for (let k = 1; k <= steps; k++) samples.push(j - 1 + k / steps);
  }
  const rowAt = (j: number): Ring => {
    if (Number.isInteger(j)) return rows[j];
    const k = Math.floor(j), t = j - k, a = rows[k], p = rows[k + 1];
    const mix = (i: number) => (1 - t) * (a[i] ?? 0) + t * (p[i] ?? 0);
    return [mix(0), mix(1), mix(2), mix(3)];
  };
  // Each skirt lifts with the corresponding thigh, fading to a common
  // pelvis weight at centre back so a seated pose cannot split the seam.
  b.bind(pelvis, (x, y, z) => y < .016 ? [sides[Number(x > 0)].hip, .016,
    .016 - (.239 + max(z, 0)) / max(.01, min(1, abs(x) / .071))] : [chest, .016, .224]);
  const commuter = style === 'commuter';
  const gap = (j: number) => {
    const y = rowAt(j)[0];
    return !open ? 0 : commuter ? .015 + 2.48 * max(0, y - .312) : (blazer ? .009 : market ? .224 : .139)
      + max(0, (.117 - y) * (blazer ? .94 : 1.25), (y - .213) * (blazer ? 1.87 : 1.46));
  };
  // The same surface drives both the cut of the garment and the placement
  // of its facings, pockets and stitching, even across the bent waist.
  function at(a: number, j: number, offset = 0): [...Point, number] {
    const [y, w, d, z = 0, , shade = 1] = rowAt(j), s = sin(a), c = cos(a);
    const waist = zone(y, .097, .094), underarm = zone(y, .363, .082) * s ** 4;
    const hem = max(0, (.188 - y) / .222) ** 1.5;
    const tail = market ? .108 : blazer ? .064 : linen ? .009 + .034 * c * c : style === 'breton' ? 0 : .014;
    const reach = zone(abs(s), .845, .254) * (ridge(y - .228 - .155 * abs(s) + .017 * s, .021)
      + .62 * ridge(y - .328 + .064 * c + .016 * s, .016));
    const tuck = zone(s, .62, .36) * (ridge(y - .118 + .077 * s - .024 * c, .018)
      + .72 * ridge(y - .106 - .054 * s, .021)) + zone(s, -.67, .42)
      * (ridge(y - .105 - .037 * s + .025 * c, .016) + .58 * ridge(y - .177 - .064 * s, .021));
    const fall = zone(y, .216, .158) * (ridge(abs(s) - .58 + .4 * (y - .27) + .045 * c, .098)
      - .55 * ridge(abs(s) - .84 - .21 * y, .087));
    const clavicle = max(0, c) * zone(abs(s), .53, .3) * ridge(y - .47 + .039 * abs(s) - .008 * s, .016);
    const patch = linen && c > 0 ? zone(s, .62, .34) * zone(y, .295, .094) : 0;
    const drag = (.94 * tuck + .73 * reach + .79 * fall) * (1 - .87 * patch) - .48 * clavicle;
    const dart = zone(abs(s), .54 + .32 * (y - .26), .081) * zone(y, .25, .145);
    const crease = (blazer ? .0036 : linen ? .0066 : .0053) * drag - (blazer ? .004 : .0017) * dart;
    const ease = (open ? .009 : .002) + (market ? .024 : blazer ? .008 : !b.detail ? .006 : 0) * hem + offset + crease;
    const power = .93 - .092 * hem;
    const blade = zone(y, .38, .069) * zone(abs(s), .52, .28);
    const scoop = .026 * max(0, c) ** 2 * max(0, (y - .435) / .096) ** 1.4;
    const x = (w + ease) * Math.sign(s) * abs(s) ** power;
    const shoulder = (blazer ? .016 : .024) * slope(x, y);
    return [x, y - tail * hem + waist * (.009 * sin(2 * a + 7 * y) + .005 * s) - .006 * underarm - scoop - shoulder,
      z - (d + ease + .005 * blade) * Math.sign(c) * abs(c) ** power,
      shade * (1 + .174 * drag - .16 * underarm - (blazer ? .12 : .057) * dart)];
  }
  const n = open ? b.n(36, 20, 10) : b.n(32, 16, 10);
  b.grid(stripes ? i => stripes.ink(Math.floor(samples[i])) : 'coat', n, samples.length - 1,
    (u, _, i) => {
      const j = samples[i], edge = gap(j);
      const [x, y, z, light] = at(edge + (turn - 2 * edge) * u, j);
      return [x, y, z, light, [u - .5, y + .003 * sin(turn * u + y * 6)]];
    }, open ? false : 'seam');
  const inset = (j: number) => .016 - .009 * max(0, (rowAt(j)[0] - .426) / .105);
  if (open) b.grid('shirt', b.n(10, 6, 4), samples.length - 1, (u, _, i) => {
    const j = samples[i];
    const [x, y, z, shade] = at((u - .5) * 2.15, j, -inset(j));
    const h = rowAt(j)[0];
    return [x, h < .15 ? h + .24 * (y - h) : y, z, shade * (.69 + .31 * sin(PI * u))];
  }, false);
  if (!b.detail && style === 'breton') {
    for (let i = 0; i < 3; i++) b.grid('shirt', n, 1, (u, v) => {
      const [x1, y1, z1] = at(turn * u, 1, .003), [x2, y2, z2] = at(turn * u, 2, .003);
      const t = .13 + .32 * i + .12 * v;
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z1 + (z2 - z1) * t];
    });
  }
  if (!b.detail) return;
  if (commuter) {
    const band = (a: number, j: number, lift: number) => at(a, j, lift - inset(j));
    collar(b, 'breton', last, band);
    b.grid('coat', n, 6, (u, _, j) => {
      const a = .61 + (turn - 1.22) * u, h = [-.006, .012, .024, .036, .033, .015, -.009][j];
      const [x, y, z] = at(a, last - 1, [.001, .004, .002, -.002, -.009, -.027, -.052][j]);
      return [x, y + h * (1 - .53 * cos(a)), z + h * .27, [.71, .94, 1.08, .94, .51, .36, .24][j]];
    }, false);
    for (const s of [-1, 1]) {
      const teeth = (j: number) => at(s * (gap(j) + .016), j, .0038);
      b.line(0x706963, .0021, samples.slice(0, -1).map(j => {
        const [x, y, z] = teeth(j);
        return [x, y, z];
      }));
      const [x, y, z] = teeth(10);
      b.oval(0xb4afa3, [x, y, z - .006], .005, .009, .005, 6);
      if (s > 0) b.line(0x333131, .004,
        [[x, y, z - .009], [x + .004, y - .016, z - .012], [x, y - .042, z - .008]]);
    }
  }
  if (linen || blazer || style === 'breton') collar(b, style, last, (a, j, lift) =>
    at(a, j, lift - (blazer ? inset(j) * max(0, cos(a)) ** 2 : 0)));
  if (b.detail === 2) b.grid('coat', n, 2, (u, _, j) => {
    const [x, y, z] = at(gap(0) + (turn - 2 * gap(0)) * u, 0, [-.006, -.002, 0][j]);
    return [x, y + [.001, -.001, 0][j], z, [.39, .59, .86][j]];
  }, !open);
  if (b.detail === 2 && (blazer || linen || market)) b.grid('coat', 2, samples.length - 1, (u, _, i) => {
    const [x, y, z] = at(PI + .026 * (u - .5), samples[i], .0016);
    return [x, y, z, u === .5 ? 1.14 : .69];
  }, false);
  if (linen || blazer) {
    const first = blazer ? samples.indexOf(8) : 0;
    b.grid(linen ? 'coat' : 'shirt', 4, samples.length - first - 1, (u, _, j) => {
      const row = samples[first + j];
      const [x, y, z, light] = at(.106 * (u - .5), row, .0021 - (blazer ? inset(row) : 0));
      return [x, y, z, light * (u === 0 || u === 1 ? .64 : 1.07)];
    }, false);
    for (const j of linen ? [4, 7, 9, 10, 11, 13] : [9, 10, 11, 13]) {
      const [x, y, z] = at(0, j, .0038 - (blazer ? inset(j) : 0));
      b.oval(cream, [x, y, z], .0046, .0046, .0018, 6);
    }
  }
  // Fractional rows let the rolled edges of the pockets track the folds
  // instead of bridging a hollow in the underlying panel.
  const lay = (a: number, row: number, lift: number): Point => {
    const [x, y, z] = at(a, row, lift);
    return [x, y, z];
  };
  if (linen) b.grid('coat', 8, 9, (u, v, j) => {
    const t = min(1.02, max(-.02, (8 * u - 1) / 6));
    const row = [9.52, 9.54, 9.77, 10, 10.5, 11, 11.65, 11.72, 12, 12.028][j] - (j < 2 ? .21 * sin(PI * t) : 0);
    const join = !u || u === 1 || !v || v === 1, edge = t <= 0 || t >= 1 || j === 1;
    const lift = join ? .0011 : edge ? .0034 : .005;
    return [...lay(.228 + .491 * t, row, lift), join ? .55 : edge ? .77 : j === 6 ? .8 : j === 7 ? 1.15 : 1];
  }, false);
  if (blazer) b.grid('coat', 5, 2, (u, v) =>
    [...lay(.61 + .49 * u, 11.21 + .27 * u + .29 * v, .003 + .002 * v), v === .5 ? 1.11 : .71], false);
  if (open) for (const s of [-1, 1]) {
    b.grid('coat', 3, samples.indexOf(blazer ? 9 : last - 2), (u, _, i) => {
      const j = samples[i];
      const [x, y, z, shade] = at(s * (gap(j) + .086 * u), j, .002);
      return [x, y, z, shade * (u === 0 ? .48 : u === 1 ? .74 : 1.11)];
    }, false);
    if (blazer) {
      b.grid('coat', 7, 3, (u, v, j) => {
        const row = [5.49, 5.61, 6.44, 6.57][j] + .35 * u - .11 * sin(PI * u);
        return [...lay(s * (.41 + .75 * u), row, .003 + .004 * (1 - v)), [.54, 1, 1.11, .73][j]];
      }, false);
      const notch = [[8, .012], [9, .113], [10, .23], [11, .304], [12, .328], [12.25, .178],
        [12.47, .302], [13, .268], [14, .204], [15, .137], [15.65, .08]];
      b.grid('coat', 5, notch.length - 1, (u, _, j) => {
        const [row, width] = notch[j], k = Math.floor(row);
        const edge = gap(k) + (gap(k + 1) - gap(k)) * (row - k);
        const p = lay(s * (edge + width * u), row, .0035 + .006 * sin(PI * u));
        return [...p, u === 1 ? .62 : u === 0 ? .92 : 1.08];
      }, false);
    } else if (market) {
      b.grid('coat', 6, 6, (u, v, j) => {
        const row = [2, 3, 4, 5, 6, 6.37, 6.5][j] + .8 * u - .23 * sin(PI * u) * (1 - v);
        return [...lay(s * (.47 + .746 * u), row, .002 + .006 * sin(PI * u) * v),
          !u || u === 1 || !j ? .73 : j === 4 ? .79 : j === 5 ? 1.16 : 1];
      }, false);
    } else {
      b.grid('coat', 4, 4, (u, v, j) => {
        const [x, y, z] = at(s * (.477 + .427 * v + .13 * (u - .5)), 5 + j, .003);
        return [x, y, z, u === .5 ? .31 : !u || u === 1 ? .68 : 1.13];
      }, false);
    }
    if (s > 0 && (blazer || market)) for (const j of blazer ? [6, 8] : [3, 6, 8, 10, 11]) {
      const [x, y, z] = at(gap(j) + .088, j, .0035);
      b.oval(0x48362b, [x, y, z], .008, .008, .003, 8);
    }
  }
}

function jacket(b: Pattern, style: Outfit) {
  neck(b);
  panels(b, style);
  if (style !== 'market' && style !== 'rucksack') return;
  b.bind(pelvis, [chest, .016, .224]);
  const wrap = style === 'market';
  b.grid('trim', b.n(24, 14, 8), 7, (u, v, j) => {
    const a = turn * u, c = cos(a), s = sin(a);
    const crease = sin(4 * a + 5 * v) + .58 * cos(3 * a - 7 * v);
    const r = [.076, .103, .107, .098, .094, .086, .074, .047][j]
      + (wrap ? .009 : -.004) * (1 - v) + .003 * crease;
    const drop = (wrap ? .059 : .035) * (1 - v) * max(0, c);
    return [s * r, .51 + (wrap ? .06 : .047) * v - drop + .006 * s + .004 * sin(2 * a + 3 * v),
      -.014 - .936 * c * r, [.53, .92, 1.06, .7, 1.01, .76, 1.06, .68][j] + .065 * crease];
  });
  if (b.detail) b.grid('trim', 9, 9, (u, v) => {
    const x = (u - .5) * (wrap ? .082 : .062), f = .004 * sin(13 * u + 4 * v) + .002 * sin(23 * u - 4 * v);
    const y = (wrap ? .237 + v * .263 : .35 + v * .151) + (wrap ? .28 : -.49) * x * (1 - v);
    const z = -.14 + .036 * ((y - .352) / .18) ** 2 - f + .024 * v ** 7;
    return [x + (wrap ? .021 - .054 * v : .043 - .046 * v), y, z,
      (.92 + f * 32) * (u === 0 || u === 1 || !v ? .73 : 1)];
  }, false);
}

function luggage(b: Pattern, style: Outfit) {
  // Roll the webbing round the ribcage and over the shoulder. A flat
  // ribbon in X would cut into the shoulder and go edge-on at the bag.
  function strap(path: Point[], width: number) {
    const points = path.map(([x, y, z]) => new Vector3(x, y - .021 * slope(x, y), z));
    const frames = points.map(({ x, y, z }, i) => {
      const normal = new Vector3(.54 * x, 1.52 * max(0, y - .447), z).normalize();
      const along = new Vector3().subVectors(points[min(i + 1, path.length - 1)], points[max(i - 1, 0)]);
      return { normal, across: along.cross(normal).normalize() };
    });
    b.grid('leather', b.n(4, 2, 1), path.length - 1, (u, _, j) => {
      const { normal, across } = frames[j], pad = sin(PI * u);
      const p = points[j].clone().addScaledVector(across, width * (u - .5)).addScaledVector(normal, .065 * width * pad);
      return [p.x, p.y, p.z, b.detail ? .61 + .43 * pad : .9];
    }, false);
  }
  if (style === 'rucksack') {
    b.loft('bag', [[.079, .092, .043, .177, 0, .6], [.097, .145, .069, .179], [.166, .15, .084, .182],
      [.346, .145, .086, .18], [.43, .133, .08, .166], [.47, .113, .068, .158],
      [.491, .085, .036, .147], [.494, .001, .001, .144]], b.n(16, 12, 8), .018, .56);
    for (const s of [-1, 1]) {
      strap([[s * .137, .129, .162], [s * .169, .139, .084], [s * .182, .154, .003],
        [s * .172, .173, -.049], [s * .158, .207, -.074], [s * .152, .255, -.091],
        [s * .148, .337, -.115], [s * .145, .38, -.118], [s * .142, .407, -.113], [s * .135, .452, -.102],
        [s * .126, .484, -.081], [s * .115, .507, -.061], [s * .111, .52, -.032],
        [s * .11, .526, .008], [s * .111, .516, .046], [s * .109, .493, .086],
        [s * .102, .462, .137]], .034);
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
    const tote = style === 'market', x = tote ? .242 : -.141, z = tote ? .128 : -.121;
    const w = tote ? .089 : .115, y = tote ? -.046 : .012, top = y + (tote ? .18 : .112);
    b.loft('bag', [[y - .083, .073, .039, z, x, .61], [y - .053, w, .063, z, x],
      [y + .078, w, .065, z, x], [top, w, .057, z, x]], 12, .024, .56);
    strap(tote ? [[.178, .122, .156], [.151, .214, .108], [.144, .327, .11], [.14, .423, .1],
      [.142, .478, .073], [.146, .505, .047], [.15, .515, .012], [.154, .508, -.042],
      [.163, .468, -.083], [.181, .399, -.097], [.206, .306, -.091],
      [.234, .229, -.067], [.267, .182, .004], [.294, .126, .095]] :
      [[x, .118, -.153], [-.076, .207, -.124], [-.021, .298, -.135], [.024, .346, -.143],
        [.062, .419, -.126], [.096, .473, -.099], [.109, .496, -.072], [.116, .512, -.045],
        [.117, .521, -.012], [.116, .518, .03], [.108, .499, .069], [.095, .464, .096],
        [.067, .374, .128], [-.021, .236, .127], [-.115, .126, .111],
        [-.171, .09, .094], [-.201, .081, .019], [-.208, .088, -.09]], tote ? .023 : .032);
    if (!b.detail) return;
    b.loft('bag', [[top - .019, w + .002, .062, z, x, .71], [top, w + .004, .061, z, x, 1.12],
      [top + .002, w - .004, .054, z, x], [top - .019, .001, .001, z, x, .32]], 10, .011, .49);
    if (tote) {
      b.loft(0xc18c4e, [[.068, .032, .032, .133, .21], [.179, .032, .032, .145, .25],
        [.22, .025, .028, .15, .267], [.232, .005, .005, .154, .274]], 10);
    } else {
      b.grid('bag', 8, 3, (u, v) => {
        const a = 2 * u - 1;
        return [x + .106 * a, .038 + .084 * v + .039 * a * a * (1 - v),
          -.199 + .01 * v ** 2 + .017 * a ** 4, .76 + .32 * v];
      }, false);
      b.oval(brass, [x, .048, -.197], .016, .011, .004);
    }
  } else if (style === 'linen') {
    if (b.detail) {
      const path: Point[] = [[.069, .23, -.15], [.082, .306, -.131], [.096, .382, -.133],
        [.098, .427, -.121], [.097, .463, -.1], [.096, .482, -.086], [.095, .502, -.07],
        [.091, .516, -.06], [.085, .53, -.05], [.083, .538, -.038], [.08, .543, -.02],
        [.078, .543, 0], [.076, .544, .014], [.069, .545, .031], [.06, .545, .044], [.038, .547, .056]];
      strap([...path, [0, .552, .061], ...path.map(([x, y, z]): Point => [-x, y, z]).reverse()], .012);
    }
    b.loft(0x282827, [[.162, .0001, .0001, -.152], [.163, .065, .023, -.152], [.172, .077, .029, -.152],
      [.242, .077, .029, -.152], [.247, .068, .023, -.152], [.248, .0001, .0001, -.152]], b.n(12, 10, 6), 0, .4);
    if (!b.detail) return;
    const lens = [[-.17, .034, .49], [-.184, .034, .46], [-.185, .033, 1],
      [-.199, .033, .71], [-.199, .034, 1.61], [-.204, .034, 1.65],
      [-.205, .035, .47], [-.217, .035, .62], [-.219, .029, .67], [-.219, .022, .26]];
    b.grid(0x49494b, b.n(20, 12, 0), lens.length - 1, (u, _, i) => {
      const [z, r, light] = lens[i];
      return [r * cos(u * turn), .206 + r * sin(u * turn), z, light];
    });
    b.oval(0x192632, [0, .206, -.216], .026, .026, .006, 12);
    b.oval(0x888b8e, [-.045, .248, -.158], .015, .007, .015);
    b.oval(0x29282b, [.053, .25, -.152], .018, .01, .016);
    if (b.detail === 2) {
      b.oval(0x7ca0b6, [.009, .214, -.222], .004, .0024, .0007, 6);
      b.oval(0xbdb6a4, [-.052, .223, -.18], .011, .004, .002, 6);
      for (let i = 0; i < 28; i++) {
        const x = .033 * cos(turn * i / 28), y = .206 + .033 * sin(turn * i / 28);
        b.line(0x282729, .0016, [[x, y, -.199], [x, y, -.184]], 3);
      }
    }
  }
}

export function clothes(style: Outfit, detail: number) {
  const b = new Pattern(detail);
  trousers(b, style);
  sleeves(b, style);
  jacket(b, style);
  luggage(b, style);
  return b.geometry();
}
