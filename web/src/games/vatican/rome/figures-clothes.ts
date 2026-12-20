import { Vector3 } from 'three';
import { drivingHand, hand, wrist } from './figures-clothing-hands';
import { collar, neck } from './figures-clothing-neck';
import { shoe } from './figures-clothing-shoes';
import { chest, type Joint, Pattern, pelvis, type Point, type Ring, sides, strapBuckle, turn } from './figures-mesh';

export { ridingArms } from './figures-clothing-hands';
export const outfits = ['rucksack', 'linen', 'market', 'blazer', 'breton', 'commuter'] as const;
export type Outfit = typeof outfits[number];
const { abs, cos, sin, exp, min, max, PI } = Math;
const cream = 0xe3d8c1, brass = 0xb88e50;
const zone = (y: number, at: number, width: number) => exp(-(((y - at) / width) ** 2));
const ridge = (d: number, w: number) => zone(d, -.45 * w, w) - .78 * zone(d, .71 * w, .74 * w);
const ramp = (t: number) => min(1, max(0, t));
const slope = (x: number, y: number) => {
  const t = ramp((abs(x) - .104) / .09);
  return t * t * (3 - 2 * t) * ramp((y - .355) / .133);
};
type Armhole = (s: number, outside: number, front: number) => Point;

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

// The long break over the instep, the hollow behind the knee and the pull
// off the pocket have different directions. Keep the shin relatively quiet.
function trouserLeg(row: Ring, style: Outfit, s: number, side: number, front: number, hem: number): [...Point, number] {
  const [y, w, d, z = 0, x = 0, light = 1] = row;
  const pressed = style === 'blazer', knee = zone(y, -.433, .065), seat = zone(y, -.112, .079);
  const h = y - hem, ankle = zone(h, .031, .064), inside = max(0, -side);
  const pinch = (.68 - .57 * front) * (ridge(y + .445 + .021 * side + .006 * s, .02)
    + .88 * ridge(y + .402 - .032 * side, .021) + .7 * ridge(y + .492 - .023 * side, .023));
  const stack = ramp((h - .017) / .022) * (ridge(h - .051 + .013 * side + .008 * s, .019)
    + .85 * ridge(h - .081 - .023 * side + .019 * front, .024)) * (.82 + .38 * front);
  const pull = seat * max(0, front) * (ridge(y + .103 - .042 * side, .021)
    + .68 * ridge(y + .152 + .029 * side - .009 * s, .025));
  const crease = ridge(side - .52 + .36 * (y + .23), .19) * zone(y, -.212, .128) * front;
  const fold = (pressed ? .61 : 1) * (.91 * pinch + stack + .85 * pull + .72 * crease);
  const relief = .0061 * fold + .0022 * side * front * (1 - seat);
  const line = (pressed ? .0063 : .002) * front ** 24 * (1 - .68 * knee - .42 * seat);
  const kneecap = .008 * max(0, front) ** 5 * zone(y, -.433, .038);
  const height = y + ankle * (.007 * front - .005 * side + .003 * s)
    + knee * (.009 * side - .006 * side * front + .004 * s) + .007 * seat * side;
  const shade = light * (1 + .29 * fold - .064 * knee - (.14 + .23 * seat) * inside ** 4);
  return [x + s * side * (w + relief), height, z - front * (d + relief + line + kneecap), shade];
}

function sleeve(row: Ring, style: Outfit, s: number, side: number, front: number, cuff: number,
  armhole: Point): [...Point, number] {
  const [y, w, d, z = 0, x = 0, light = 1] = row;
  const t = ramp((y + .157) / .173), h = y - cuff, bend = zone(y, -.305, .076);
  const pressed = style === 'blazer', knit = style === 'breton', loose = style === 'market';
  const cloth = pressed ? .61 : style === 'linen' ? 1.16 : knit ? .82 : 1;
  const pinch = (.68 + .59 * front) * (ridge(y + .313 + .018 * side + .006 * s, .021)
    + .89 * ridge(y + .358 - .025 * side, .018) + .68 * ridge(y + .269 - .03 * side, .022));
  const bunch = ridge(h - .056 + .021 * side + .008 * front, .017)
    + .62 * ridge(h - .091 - .024 * side + .017 * front + .008 * s, .021);
  const pull = (.72 - .38 * side) * (ridge(y + .159 + .042 * front - .008 * s, .026)
    + .62 * ridge(y + .112 - .032 * front + .017 * side, .024));
  const fold = cloth * ramp((h - .015) / .02) * (pinch + .83 * bunch + pull);
  const ease = loose ? .006 * zone(y, -.269, .15) : pressed ? -.002 * zone(y, -.249, .12)
    : style === 'rucksack' ? .004 * zone(y, -.442, .062) : 0;
  const relief = .0056 * fold + .0021 * front * side * (1 - t) + ease;
  const elbow = .008 * max(0, -front) ** 4 * zone(y, -.31, .039);
  let px = x + s * side * (w + relief), pz = z - front * (d + relief + elbow);
  let height = y + bend * (.008 * side + .004 * s * front)
    + zone(h, .007, .067) * ((knit ? .009 : .004) * side + .006 * front + .002 * s + .003 * front * side);
  let shade = light * (1 + .33 * fold - .16 * max(0, -side) ** 3 - .08 * bend * max(0, front));
  if (t > 0) {
    // Turn the outer sleeve over the deltoid and shorten the inside into
    // the axilla. The last two stations roll into the actual jacket panel.
    const [ax, ay, az] = armhole;
    const arc = t ** (2.52 + .94 * side) * (1 + 1.17 * t * (1 - t) * max(0, side));
    const join = ramp((t - .958) / .042);
    const roll = .34 * (ay + .157) + (pressed ? .044 : .026) * max(0, side) ** 2 + .023 * front ** 2;
    px += arc * (ax - px) + s * (.024 * t * (1 - t) * front ** 2 - .004 * join);
    height += t * (ay - .016) + roll * t * (1 - t) - .003 * join * max(0, side);
    pz += t * t * (az - pz) + .004 * join * front;
    shade *= 1 - .21 * max(0, -side) * t - .17 * join;
  }
  return [px, height, pz, shade];
}

function elbowSeam(elbow: Joint, z: number): [Joint, number, number] {
  const span = .057 + .056 * ramp((.041 - z) / .091);
  return [elbow, -.305 + span, -.305 - span];
}

function tailoring(b: Pattern, rows: Ring[], style: Outfit, s: number, hem: number, armhole?: Armhole) {
  const leg = !armhole, n = b.n(leg ? 16 : 20, 10, 6);
  if (!b.detail) return b.loft(leg ? 'trousers' : 'coat', rows, n);
  const stripes = !leg && style === 'breton' ? bands(rows, -.211, 4) : undefined;
  const ink = leg ? 'trousers' : stripes?.ink ?? 'coat';
  if (stripes) rows = stripes.knit;
  // Sew the seam into the cloth so the welt cannot float over a fold.
  const angles = Array.from({ length: n + 1 }, (_, i) => turn * i / n);
  const seam = PI * (1 - s * (leg ? .5 : .4));
  if (b.detail === 2) angles.splice(Math.round(n * seam / turn), 1, seam - .049, seam, seam + .049);
  const cut = angles.map(a => {
    const side = s * sin(a), front = cos(a);
    return { a, side, front, join: armhole?.(s, side, front) };
  });
  // Bind by the station on the flat pattern, not the final height. Otherwise
  // the top of a lifted arm pins to the chest before the underside does.
  let rake = 0;
  if (armhole) {
    const { shoulder, elbow } = sides[Number(s > 0)];
    b.bind(shoulder, (_, y, z) => {
      if (y < -.19) return elbowSeam(elbow, z);
      // The front and back of the cap need to travel with a reaching arm.
      const span = .138 - .069 * ramp(abs(z) / .06) ** 2;
      return [chest, rake - span, rake + .014];
    });
  }
  b.grid(ink, angles.length - 1, rows.length - 1, (u, _, j) => {
    const { a, side, front, join } = cut[Math.round(u * (angles.length - 1))];
    const sewn = b.detail === 2 && abs(a - seam) < .05;
    const fade = sewn ? ramp((-rows[j][0] - .016) / .046) : 0, welt = a === seam ? .00085 * fade : 0;
    const [x, y, z, shade] = join ? sleeve(rows[j], style, s, side, front, hem, join)
      : trouserLeg(rows[j], style, s, side, front, hem);
    rake = y - rows[j][0];
    return [x + s * side * welt, y, z - front * welt, shade * (1 + fade * (welt ? .09 : -.16)),
      [(a / turn - .5) * (leg ? .47 : .36), rows[j][0]]];
  }, 'seam');
}

function trousers(b: Pattern, style: Outfit) {
  b.bind(pelvis);
  b.loft('trousers', [[-.053, .026, .048, .015, 0, .55], [-.046, .084, .08, .013, 0, .71],
    [-.031, .145, .101, .01, 0, .91], [-.006, .169, .114, .009], [.073, .159, .105, .006],
    [.12, .137, .093]], b.n(10, 9, 6));
  const wide = style === 'market' || style === 'linen', rolled = style === 'rucksack' || style === 'breton';
  const hem = style === 'breton' ? -.791 : style === 'linen' ? -.803 : style === 'blazer' ? -.835 : -.822;
  const w = rolled ? .048 : wide ? .063 : style === 'blazer' ? .057 : .053;
  for (const side of sides) {
    const { s, hip, knee } = side;
    b.bind(hip, (_, __, z) => {
      const span = .057 + .051 * ramp((z + .045) / .11);
      return [knee, -.433 + span, -.433 - span];
    }, [pelvis, -.171, -.034]);
    const rows: Ring[] = [
      [hem + .005, w - .011, .049, 0, 0, .42], [hem, w + .001, .062, -.003, 0, .84],
      [hem + (rolled ? .027 : .013), w, .062, -.003, 0, .97], [hem + .042, w + .002, .064, -.002],
      [hem + .067, w, .061, .004], [-.693, w + .002, .062, .009],
      [-.618, wide ? .069 : .058, .071, .017, -.004 * s],
      [-.56, wide ? .07 : .062, .075, .016, -.005 * s], [-.517, wide ? .065 : .058, .069, .009, -.002 * s],
      [-.482, .057, .065, .002], [-.458, .059, .066, -.003], [-.434, .062, .069, -.006],
      [-.415, .063, .073, -.005], [-.394, .062, .075, -.003], [-.354, .066, .078],
      [-.278, .074, .087, -.003, .002 * s], [-.2, .08, .096, .002],
      [-.148, .084, .101, .006, -.003 * s], [-.12, .086, .104, .008, -.004 * s],
      [-.096, .088, .109, .01, -.005 * s], [-.065, .089, .11, .01, -.006 * s],
      [-.032, .088, .109, .008, -.007 * s], [.039, .075, .092, .005],
    ];
    const cut = b.detail === 2 ? rows : (b.detail ? [0, 1, 3, 5, 7, 8, 10, 11, 13, 14, 15, 17, 19, 21, 22]
      : [1, 7, 9, 11, 13, 15, 18, 21]).map(i => rows[i]);
    if (b.detail && rolled) cut.splice(1, 1, [hem - .003, w + .003, .065, -.002, 0, .72],
      [hem, w + .006, .067, -.002], [hem + .02, w + .007, .069, -.002, 0, 1.11],
      [hem + .023, w + .001, .062, -.002, 0, .67]);
    tailoring(b, cut, style, s, hem);
    shoe(b, side, style);
  }
}

function sleeves(b: Pattern, style: Outfit, armhole: Armhole, driving: boolean) {
  const linen = style === 'linen', knit = style === 'breton', rolled = linen || knit;
  const cuff = linen ? -.218 : knit ? -.391 : style === 'blazer' ? -.524 : -.536;
  const field = style === 'rucksack', w = linen ? .051 : knit ? .047 : field ? .036 : .039;
  const turnback = linen ? .016 : knit ? .021 : field ? .028 : style === 'market' ? .033 : .012;
  for (const side of sides) {
    const { s, shoulder, elbow } = side;
    b.bind(shoulder, (_, __, z) => elbowSeam(elbow, z), [chest, -.061, .016]);
    if (rolled) {
      const lower: Ring[] = [
        [-.551, .023, .03], [-.538, .024, .031], [-.495, .027, .033, -.001],
        [-.45, .032, .039, -.002, .002 * s], [-.402, .039, .045, -.004, .003 * s],
        [-.365, .042, .046, -.003], [-.34, .04, .044, .001, -.001 * s], [-.318, .038, .042, .003],
        [-.302, .039, .043, .004], [-.28, .04, .044, .003], [-.246, .042, .046, .001],
        [-.193, .046, .049, 0, 0, .68],
      ];
      const arm = b.detail ? lower.slice(0, knit ? 6 : undefined)
        : [lower[0], lower[5], ...(knit ? [] : [lower[7], lower[9], lower[11]])];
      b.grid('skin', b.n(24, 12, 5), arm.length - 1, (u, _, j) => {
        const [y, w, d, z = 0, x = 0, light = 1] = arm[j], a = turn * u, c = cos(a);
        if (j === 0 || (b.detail && j === 1)) return wrist(u, y, y - arm[0][0]);
        const outer = s * sin(a);
        const extensor = zone(y, -.407, .076) * zone(c, .35 + 2.9 * (y + .403), .37) * outer;
        const crease = zone(y, -.302 + .009 * outer, .013) * max(0, c);
        const point = zone(y, -.31, .024) * max(0, -c) ** 4;
        const relief = .0035 * extensor - .0009 * crease + .0047 * point;
        const tone = light * (1 + .065 * extensor - .082 * crease - .07 * point - .19 * zone(y, cuff, .024));
        const px = x + (w + relief) * sin(a), pz = z - (d + relief) * c;
        return [px, y, pz, [tone, .961 * tone, .956 * tone], [px + .53 * pz, y + shoulder.at.y - side.hand.at.y - .29 * pz]];
      });
    }
    const pad = style === 'blazer' ? .003 : linen || knit ? -.002 : 0;
    const upper: Ring[] = [
      [cuff, w, w + .005, 0, 0, .77], [cuff + .027, w, w + .006],
      [-.482, .04, .045], [-.451, .043, .049, -.003], [-.41, .047, .053, -.004, .002 * s],
      [-.367, .049, .053, -.002], [-.344, .049, .053], [-.321, .048, .052, .004],
      [-.299, .05, .054, .006], [-.269, .049, .054, .004], [-.208, .051, .057, .001],
      [-.157, .052, .059, -.002], [-.125, .052 + pad, .059, -.002], [-.094, .053 + pad, .06],
      [-.068, .054 + pad, .061], [-.047, .054 + pad, .062], [-.032, .053 + pad, .063],
      [-.017, .051 + pad, .063], [-.005, .05, .064], [.006, .05, .064],
      [.013, .05, .064], [.016, .05, .064],
    ];
    const cut = upper.filter(([y], i) => i < 2 || y > cuff + .033);
    // One continuous turn, including the underside of the cuff.
    cut.splice(0, 2, [cuff + .002, rolled ? w - .012 : .021, rolled ? w - .007 : .027, 0, 0, .45],
      [cuff - .007, w - .002, w + .003, 0, 0, .81], [cuff - .004, w, w + .005, 0, 0, field ? .78 : 1.04],
      [cuff + turnback, w + .001, w + .006, 0, 0, linen ? 1.19 : field ? .84 : 1.05],
      [cuff + turnback + .003, w - .001, w + .004, 0, 0, .81],
      [cuff + turnback + .008, w + (field ? .005 : .001), w + (field ? .011 : .006)]);
    if (linen) cut.splice(6, 0, [cuff + .041, w - .001, w + .006]);
    const distant: Ring[] = [upper[0], ...(linen ? [] : [upper[5], upper[7], upper[9]]), upper[12],
      upper[14], [-.029, .043 + pad, .056, -.002, -.01 * s], [.004, .022, .028, 0, -.048 * s]];
    tailoring(b, b.detail ? cut : distant, style, s, cuff, armhole);
    if (b.detail) {
      if (style === 'blazer') b.loft('shirt', [[-.549, .023, .029, 0, 0, .66], [-.527, .037, .041]], 10);
      if (b.detail === 2 && (style === 'blazer' || style === 'market')) {
        const count = style === 'blazer' ? 3 : 1;
        for (let i = 0; i < count; i++) b.oval(0x514238, [s * .04, cuff + .008 + .011 * i, .007], .003, .0046, .0046, 5);
      }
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
    if (driving) drivingHand(b, side);
    else hand(b, side, rolled);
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

function panels(b: Pattern, style: Outfit, driving: boolean) {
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
    const tail = market ? .108 : blazer ? .064 : linen ? .004 + .044 * c * c : style === 'breton' ? 0
      : commuter ? .008 : .038;
    const reach = zone(abs(s), .68, .33) * (ridge(y - .21 - .184 * abs(s) + .019 * s, .026)
      + .68 * ridge(y - .336 + .083 * c + .023 * s, .021));
    const tuck = zone(s, .62, .36) * (ridge(y - .118 + .077 * s - .024 * c, .018)
      + .72 * ridge(y - .106 - .054 * s, .021)) + zone(s, -.67, .42)
      * (ridge(y - .105 - .037 * s + .025 * c, .016) + .58 * ridge(y - .177 - .064 * s, .021));
    const fall = zone(y, .216, .158) * (ridge(abs(s) - .58 + .4 * (y - .27) + .045 * c, .098)
      - .55 * ridge(abs(s) - .84 - .21 * y, .087));
    const clavicle = max(0, c) * zone(abs(s), .53, .3) * ridge(y - .47 + .039 * abs(s) - .008 * s, .016);
    const patch = linen && c > 0 ? zone(s, .62, .34) * zone(y, .295, .094) : 0;
    const pleat = hem * (ridge(s - .48 + .33 * y, .133) - .71 * ridge(s + .68 - .44 * y, .118));
    const drag = (1.12 * tuck + 1.08 * reach + .84 * fall) * (1 - .87 * patch)
      - .63 * clavicle + (market || linen ? .86 : .39) * pleat;
    const dart = zone(abs(s), .54 + .32 * (y - .26), .081) * zone(y, .25, .145);
    const crease = (blazer ? .0052 : linen ? .0093 : .0078) * drag - (blazer ? .004 : .0017) * dart;
    const fit = (market ? .009 : linen ? .006 : blazer ? -.007 : 0) * zone(y, .166, .119);
    const ribbing = (commuter || style === 'breton') ? zone(y, -.028, .029) : 0;
    const yoke = commuter ? ramp((y - .388 + .024 * s * s) / .026) : 0;
    const ease = (open ? .009 : .002) + (market ? .024 : blazer ? .008 : !b.detail ? .006 : 0) * hem
      + fit + offset + crease - .006 * ribbing + .003 * yoke;
    // The cloth bridges the sternum, sits on the ribs and shoulder blades,
    // then drops away from the hollow of the lower back.
    const front = max(0, c), back = max(0, -c), ribs = zone(y, .345, .082);
    const power = .93 - .092 * hem - .09 * ribs;
    const chestLine = ribs * (.012 * zone(abs(s), .405, .31) - .004 * zone(s, 0, .17));
    const abdomen = .008 * zone(y, .133, .087) - .004 * zone(y, .23, .061);
    const blades = zone(y, .383, .084) * (.014 * zone(abs(s), .49, .29) - .006 * zone(s, 0, .2));
    const contour = front ** 2 * (chestLine + abdomen) + back ** 2 * (blades - .009 * zone(y, .173, .103));
    const scoop = .026 * max(0, c) ** 2 * max(0, (y - .435) / .096) ** 1.4;
    const x = (w + ease - .008 * underarm + .003 * zone(y, .45, .045)) * Math.sign(s) * abs(s) ** power;
    const shoulder = (blazer ? .016 : .024) * slope(x, y);
    const edge = hem * (.006 * s * c + .004 * sin(3 * a + .27));
    return [x, y - tail * hem + edge + waist * (.009 * sin(2 * a + 7 * y) + .005 * s) - .006 * underarm - scoop - shoulder,
      z - (d + ease + contour) * Math.sign(c) * abs(c) ** power,
      shade * (1 + .266 * drag - .22 * underarm - (blazer ? .15 : .071) * dart) * (1 - .15 * ribbing - .18 * yoke)];
  }
  sleeves(b, style, (s, side, front) => {
    const height = .443 + .055 * side - .006 * max(0, -side), i = rows.findIndex(([y]) => y > height);
    const j = i - (rows[i][0] - height) / (rows[i][0] - rows[i - 1][0]);
    const [x, y, z] = at(s * (PI / 2 - .566 * front - .021), j, .001);
    const shoulder = sides[Number(s > 0)].shoulder.at;
    return [x - shoulder.x - s * .032 * max(0, -side) ** 2, y - shoulder.y, z];
  }, driving);
  // Each skirt lifts with the corresponding thigh, fading to a common
  // pelvis weight at centre back so a seated pose cannot split the seam.
  b.bind(pelvis, (x, y, z) => y < .016 ? [sides[Number(x > 0)].hip, .016,
    .016 - (.239 + max(z, 0)) / max(.01, min(1, abs(x) / .071))] : [chest, .016, .224]);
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
    collar(b, style, last, band);
    b.grid('coat', n, 6, (u, _, j) => {
      const edge = gap(last - 1), end = ramp(13 * min(u, 1 - u));
      const a = edge + (turn - 2 * edge) * u, h = [-.005, .01, .023, .03, .029, .013, -.007][j];
      const lift = [.001, .003, .001, -.004, -.011, -.026, -.046][j];
      const [x, y, z] = at(a, last - 1, lift * (.23 + .77 * end));
      const rise = h * (.19 + .81 * end) * (1 - .57 * cos(a));
      return [x, y + rise, z + .17 * rise, [.71, .94, 1.08, .94, .58, .43, .31][j]];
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
    const row = j === 2 ? .51 : 0, edge = gap(row);
    const [x, y, z] = at(edge + (turn - 2 * edge) * u, row, [-.008, .002, .0016][j]);
    return [x, y + [.004, -.001, 0][j], z, [.38, .96, .73][j], [u - .5, y]];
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
  if (commuter && b.detail === 2) {
    // A bound yoke and the slant zipper sit on the same curved shell.
    b.grid('coat', n, 2, (u, v) => {
      const a = .25 + (turn - .5) * u, row = 11.17 - .42 * sin(a) ** 2 + .164 * v;
      return [...lay(a, row, .0017 + .001 * v), v === .5 ? .94 : .62];
    }, false);
    const zipper = (u: number, v: number): Point => lay(-.349 - .505 * u, 10.09 + .45 * u + .17 * v, .0035);
    b.grid('coat', 8, 4, (u, v, j) => [...zipper(u, v), [.78, 1.11, .32, .53, .93][j]], false);
    const [x, y, z] = zipper(.07, .5);
    b.line(0x74675a, .0026, [[x, y, z - .001], [x - .003, y - .017, z - .005]]);
  }
  if (linen) b.grid('coat', 8, 9, (u, v, j) => {
    const t = min(1.02, max(-.02, (8 * u - 1) / 6));
    const row = [9.52, 9.54, 9.77, 10, 10.5, 11, 11.65, 11.72, 12, 12.028][j] - (j < 2 ? .21 * sin(PI * t) : 0);
    const join = !u || u === 1 || !v || v === 1, edge = t <= 0 || t >= 1 || j === 1;
    const lift = join ? .0011 : edge ? .0034 : .005;
    return [...lay(.228 + .491 * t, row, lift), join ? .55 : edge ? .77 : j === 6 ? .8 : j === 7 ? 1.15 : 1];
  }, false);
  if (blazer) b.grid('coat', 5, 2, (u, v) =>
    [...lay(.61 + .49 * u, 11.21 + .27 * u + .29 * v, .003 + .002 * v), v === .5 ? 1.11 : .71], false);
  if (blazer && b.detail === 2) b.grid('shirt', 8, 2, (u, v) => {
    const peak = max(0, 1 - 3 * abs(u - .37), .79 - 3 * abs(u - .69));
    return [...lay(.67 + .36 * u, 11.45 + .23 * u + (.18 + .47 * peak) * v, .0028),
      (.78 + .3 * v) * (1 - .19 * zone(u, .52, .09))];
  }, false);
  if (open) for (const s of [-1, 1]) {
    b.grid('coat', 3, samples.indexOf(blazer ? 9 : last - 2), (u, _, i) => {
      const j = samples[i], k = Math.round(3 * u), angle = gap(j) + [.003, -.004, .022, .086][k];
      const [x, y, z, shade] = at(s * angle, j, [-.012, .002, .0034, .0016][k]);
      return [x, y, z, shade * [.42, .85, 1.09, .73][k]];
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

function jacket(b: Pattern, style: Outfit, driving: boolean) {
  neck(b);
  panels(b, style, driving);
  if (style !== 'market' && style !== 'rucksack') return;
  scarf(b, style === 'market');
}

function scarf(b: Pattern, wrap: boolean, overcoat = false) {
  b.bind(pelvis, [chest, .016, .224]);
  b.grid('trim', overcoat ? b.n(36, 24, 8) : b.n(24, 14, 8), 7, (u, v, j) => {
    const a = turn * (u - .5), c = cos(a), s = sin(a);
    const crease = sin(4 * a + 5 * v) + .58 * cos(3 * a - 7 * v);
    const r = [.076, .103, .107, .098, .094, .086, .074, .047][j]
      + (wrap ? .009 : -.004) * (1 - v) + .003 * crease + (overcoat ? .028 * (1 - v) + .009 : 0);
    const drop = (wrap ? .069 : .036) * (1 - v) * max(0, c);
    const bias = (wrap ? .016 : -.009) * s * (1 - .4 * v) + .005 * sin(2 * a + 3 * v);
    return [s * r, (overcoat ? .526 : .51) + (wrap ? .061 : .047) * v - drop + bias,
      (overcoat ? .003 : -.014) - .936 * c * r,
      [.53, .92, 1.06, .7, 1.01, .76, 1.06, .68][j] + .065 * crease, [u * .58, v * .088]];
  });
  if (b.detail) b.grid('trim', 9, 9, (u, v) => {
    const x = (u - .5) * (wrap ? .082 : .062), f = .004 * sin(13 * u + 4 * v) + .002 * sin(23 * u - 4 * v);
    const y = (wrap ? .237 + v * .263 : .35 + v * .151) + (wrap ? .28 : -.49) * x * (1 - v);
    const z = overcoat ? -.174 + .053 * v ** 2 + .008 * cos(4.2 * v) - f :
      -.14 + .036 * ((y - .352) / .18) ** 2 - f + .024 * v ** 7;
    return [x + (wrap ? .021 - .054 * v : .043 - .046 * v), y, z,
      (.92 + f * 32) * (u === 0 || u === 1 || !v ? .73 : 1)];
  }, false);
}

function luggage(b: Pattern, style: Outfit, overcoat = false) {
  // Roll the webbing round the ribcage and over the shoulder. A flat
  // ribbon in X would cut into the shoulder and go edge-on at the bag.
  function strap(path: Point[], width: number, adjuster: number) {
    const points = path.map(([x, y, z]) => {
      // The packed jackets sit above the old control shoulders. Keep
      // the centre of the buckle fixed where the hand grips it.
      const rise = overcoat ? ramp((y - .41) / .112) : 0;
      const side = overcoat ? Math.sign(z) * ramp(abs(z) / .073) : 0;
      const padding = style === 'breton' ? .019 : .014 * ramp((y - .34) / .064);
      return new Vector3(x, y - .021 * slope(x, y) + .029 * rise, z + padding * side);
    });
    const frames = points.map(({ x, y, z }, i) => {
      const normal = new Vector3(.54 * x, 1.52 * max(0, y - .447), z).normalize();
      const along = new Vector3().subVectors(points[min(i + 1, path.length - 1)], points[max(i - 1, 0)]);
      const across = new Vector3().crossVectors(along, normal).normalize();
      return { normal, across, along: along.normalize() };
    });
    b.grid('leather', b.n(4, 2, 1), path.length - 1, (u, _, j) => {
      const { normal, across } = frames[j], edge = u === 0 || u === 1, lip = !edge && u !== .5;
      const span = (u - .5) * (lip ? 1.56 : 1), lift = edge ? 0 : lip ? .054 : .036;
      const p = points[j].clone().addScaledVector(across, width * span).addScaledVector(normal, width * lift);
      const rub = .12 * sin(j * 2.7 + 3 * u) + .19 * zone(j, adjuster, 1.4);
      return [p.x, p.y, p.z, b.detail ? edge ? .58 : lip ? 1.19 + rub : .91 + .43 * rub : .9];
    }, false);
    if (b.detail !== 2) return;
    const { normal, along, across } = frames[adjuster];
    const at = (x: number, y: number, h: number): Point => {
      const p = points[adjuster].clone().addScaledVector(across, width * x)
        .addScaledVector(along, width * y).addScaledVector(normal, width * h);
      return [p.x, p.y, p.z];
    };
    const metal = style === 'linen' ? 0x8c8983 : brass;
    b.grid(metal, 4, 2, (u, _, j) => {
      const x = (u < .5 ? 1 : -1) * [.63, .59, .48][j];
      const y = (u > 0 && u < .75 ? 1 : -1) * [.37, .33, .24][j];
      return [...at(x, y, [.041, .136, .083][j]), [.67, 1.29, .62][j]];
    });
    b.line(metal, width * .057, [at(-.56, 0, .119), at(.56, 0, .119)]);
  }
  if (style === 'rucksack') {
    b.loft('bag', [[.079, .092, .043, .177, 0, .6], [.097, .145, .069, .179], [.166, .15, .084, .182],
      [.346, .145, .086, .18], [.43, .133, .08, .166], [.47, .113, .068, .158],
      [.491, .085, .036, .147], [.494, .001, .001, .144]], b.n(16, 12, 8), .018, .56);
    for (const s of [-1, 1]) {
      strap([[s * .137, .129, .162], [s * .169, .139, .084], [s * .182, .154, .003],
        [s * .172, .173, -.049], [s * .158, .207, -.074], [s * .152, .255, -.091],
        [s * strapBuckle[0], strapBuckle[1], strapBuckle[2]], [s * .145, .38, -.126], [s * .142, .407, -.118], [s * .135, .452, -.102],
        [s * .126, .484, -.081], [s * .115, .507, -.061], [s * .111, .52, -.032],
        [s * .11, .526, .008], [s * .111, .516, .046], [s * .109, .493, .086],
        [s * .102, .462, .137]], .034, 6);
    }
    if (!b.detail) return;
    b.line('leather', .009, [[-.056, .482, .134], [-.041, .515, .151], [.041, .515, .151], [.056, .482, .134]]);
    b.loft('leather', [[.084, .119, .057, .182], [.122, .149, .08, .182], [.133, .151, .082, .182]], 16, 0, .52);
    b.loft('bag', [[.149, .091, .017, .26, 0, .62], [.16, .112, .026, .263],
      [.237, .11, .029, .262], [.248, .098, .027, .26], [.255, .083, .021, .259]], 14, .015, .45);
    b.line('leather', .005, [[-.091, .227, .286], [0, .224, .296], [.094, .227, .286]]);
    b.oval(brass, [-.08, .219, .293], .006, .013, .004);
    const flap = (x: number, v: number): Point =>
      [x * (.14 - .037 * v * v), .28 + .19 * v + .031 * x * x * (1 - v) + .005 * x,
        .286 - .057 * v ** 3 - .034 * x ** 4 - .006 * zone(abs(x), .57, .16) * (1 - v)];
    b.grid('bag', 10, 4, (u, v) => {
      const x = 2 * u - 1;
      return [...flap(x, v), .83 + .22 * v + .24 * x ** 4 - .17 * zone(abs(x), .57, .16)];
    }, false);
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
    b.grid('bag', 12, 3, (u, v, j) => {
      const a = turn * u, s = sin(a), c = cos(a), corner = abs(2 * s * c);
      const sag = .006 * sin(3 * a + 2 * v) - .009 * (1 - s * s) * (1 - v);
      const width = [.073, w, w, w - .003][j], depth = [.039, .063, .066, .057][j];
      return [x + width * Math.sign(s) * abs(s) ** .54, [y - .083, y - .053, y + .078, top][j] + sag,
        z - depth * Math.sign(c) * abs(c) ** .56, [.59, 1.01, .91, .69][j] + .21 * corner * (1 - v)];
    });
    strap(tote ? [[.178, .122, .156], [.151, .214, .108], [.144, .327, .11], [.14, .423, .1],
      [.142, .478, .073], [.146, .505, .047], [.15, .515, .012], [.154, .508, -.042],
      [.163, .468, -.083], [.181, .399, -.097], [.206, .306, -.091],
      [.234, .229, -.067], [.267, .182, .004], [.294, .126, .095]] :
      [[x + .071, .109, -.163], [-.031, .212, -.141], [.011, .298, -.147], [.036, .346, -.15],
        [.068, .419, -.132], [.096, .473, -.099], [.109, .496, -.072], [.116, .512, -.045],
        [.117, .521, -.012], [.116, .518, .03], [.108, .499, .069], [.095, .464, .096],
        [.067, .374, .128], [-.021, .236, .127], [-.115, .126, .111],
        [-.178, .09, .094], [-.216, .094, .019], [-.224, .097, -.09]], tote ? .023 : .029, tote ? 9 : 2);
    if (!b.detail) return;
    b.loft('bag', [[top - .019, w + .002, .062, z, x, .71], [top, w + .004, .061, z, x, 1.12],
      [top + .002, w - .004, .054, z, x], [top - .019, .001, .001, z, x, .32]], 10, .011, .49);
    if (tote) {
      b.loft(0xc18c4e, [[.068, .032, .032, .133, .21], [.179, .032, .032, .145, .25],
        [.22, .025, .028, .15, .267], [.232, .005, .005, .154, .274]], 10);
    } else {
      const flap = (a: number, v: number): Point => [x + .106 * a, .031 + .093 * v + .037 * a * a * (1 - v),
        -.2 + .014 * v ** 2 + .021 * a ** 4 + .003 * sin(4 * a + v) * (1 - v)];
      b.grid('bag', 8, b.detail === 2 ? 5 : 3, (u, v, j) => {
        const a = 2 * u - 1, t = b.detail === 2 ? [0, .049, .12, .62, .94, 1][j] : v;
        const worn = (.18 + .09 * sin(14 * a)) * (1 - t + a ** 4);
        return [...flap(a, t), (t === 0 ? .54 : t === .049 ? 1.14 : .86) + worn];
      }, false);
      if (b.detail === 2) {
        b.line('leather', .0021, Array.from({ length: 9 }, (_, i) => flap(i / 4 - 1, 0)));
        b.grid('leather', 2, 3, (u, v, j) => [x + .022 * (u - .5), .007 + .058 * v,
          [-.187, -.201, -.204, -.201][j], u === .5 ? 1.17 : .83], false);
      }
      b.oval(brass, [x, .043, -.204], .011, .008, .004, 6);
    }
  } else if (style === 'linen') {
    if (b.detail) {
      const path: Point[] = [[.069, .23, -.152], [.082, .306, -.139], [.096, .382, -.142],
        [.098, .427, -.12], [.097, .463, -.102], [.096, .482, -.086], [.095, .502, -.07],
        [.091, .516, -.06], [.089, .526, -.05], [.088, .531, -.038], [.088, .536, -.02],
        [.087, .537, 0], [.083, .537, .016], [.075, .537, .034], [.061, .537, .051], [.038, .537, .064]];
      strap([...path, [0, .537, .072], ...path.map(([x, y, z]): Point => [-x, y, z]).reverse()], .012, 1);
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

export function carry(style: 'rucksack' | 'breton' | 'scarf', detail: number) {
  const b = new Pattern(detail);
  b.bind(pelvis, [chest, .096, .425]);
  if (style === 'scarf') scarf(b, true, true);
  else luggage(b, style, true);
  return b.geometry();
}

export function clothes(style: Outfit, detail: number, driving = false) {
  const b = new Pattern(detail);
  trousers(b, style);
  jacket(b, style, driving);
  luggage(b, style);
  return b.geometry();
}

// The moving collar and neck cross the near plane at a gallop. Keep the
// visible sleeves, hands, trousers and boots on the same joints as in chase.
export function saddleView(detail: number) {
  const b = new Pattern(detail);
  trousers(b, 'rucksack');
  panels(b, 'rucksack', false);
  return b.geometry();
}
