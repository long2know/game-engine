import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { reproduction } from '../museums-paint';
import { sides, workshop, type Yard } from '../piazza-stone';
import { Chisel } from './navona-carving';
import { basin, shelfDepth } from './trevi-basin';
import { palace, register } from './trevi-palace';
import source from './trevi.webp';

const { sin, cos, PI } = Math;
const { lerp, smoothstep } = THREE.MathUtils;

type Section = [py: number, left: number, right: number, z: number, radius?: number];

function sculptures(yard: Yard, art: THREE.MeshStandardMaterial) {
  const { s, b } = yard, c = new Chisel(yard);
  const marble = s.finish('plaster', '#cdc5b9'), hair = s.finish('plaster', '#bcb3a7');
  const shadow = s.finish('plaster', '#756b62');
  // Each ring follows a feature in the original plate. The front half carries
  // the photograph; the matching stone back closes at the same two poles.
  function carve(rows: Section[], sample?: (px: number, py: number) => Vec2, shell = false) {
    for (const side of sides) {
      const g = new THREE.SphereGeometry(1, shell ? 48 : s.high ? 16 : 10, rows.length - 1, 0, PI);
      register(g, (u, v) => {
        const [py, l, r, z, depth = .019 * (r - l)] = rows[Math.round((1 - v) * (rows.length - 1))];
        const a = PI * (side > 0 ? u : 1 + u);
        const px = lerp(l, r, .5 - .5 * cos(a));
        const [tx, ty] = sample ? sample(px, py) : [px, py];
        const flute = shell ? .16 * cos(22 * a) * sin(PI * v) : 0;
        return [(px - 622) * .043, 2.96 + (602 - py) * .043, z + (depth + flute) * sin(a), tx, ty, 1];
      });
      if (side < 0) g.deleteAttribute('color');
      b.add(side > 0 ? art : marble, g);
    }
  }

  // Shell beneath Oceanus; the two teams stand clear of the palace plinth.
  carve([[540, 622, 622, 1.46], [542, 591, 655, 1.66, .62], [548, 586, 660, 1.93, .84],
    [558, 584, 663, 2.37, 1.07], [569, 577, 668, 2.96, 1.37], [576, 565, 680, 3.24, 1.48],
    [585, 561, 683, 3.53, 1.41], [593, 571, 675, 3.62, 1.34], [607, 622, 622, 3.61]],
  undefined, true);

  // Only the projecting heads carry the faces. Sample the mane behind them
  // so an oblique view doesn't reveal a second eye or muzzle on the neck.
  carve([[537, 494, 494, 5.66], [544, 486, 502, 5.68], [552, 482, 503, 5.68, .49],
    [562, 480, 508, 5.67, .63], [569, 475, 517, 5.62], [577, 476, 526, 5.51],
    [587, 483, 532, 5.32], [601, 489, 535, 5.1], [613, 516, 516, 5.03]],
  (x, y) => [x, y + 12 * (1 - smoothstep(y, 537, 560))]);
  carve([[529, 505, 505, 6.28], [531, 496, 511, 6.27, .22], [535, 491, 514, 6.24, .31],
    [539, 488, 512, 6.18, .37], [544, 486, 504, 6.02, .37], [549, 488, 501, 5.9],
    [552, 495, 495, 5.79]]);
  carve([[547, 549, 549, 5.51], [550, 543, 554, 5.61], [556, 539, 558, 5.66],
    [563, 533, 557, 5.5], [573, 527, 551, 5.47], [587, 524, 555, 5.39],
    [601, 519, 552, 5.27], [613, 539, 539, 5.22]]);
  carve([[537, 510, 510, 6.24], [541, 507, 515, 6.21], [549, 512, 522, 5.94],
    [553, 517, 529, 5.83], [557, 523, 542, 5.69, .18], [561, 533, 543, 5.57],
    [565, 540, 540, 5.46]]);
  carve([[543, 564, 564, 5.24], [547, 559, 568, 5.28], [554, 555, 567, 5.3],
    [561, 563, 570, 5.35], [565, 550, 570, 5.38, .13], [569, 547, 566, 5.44, .15],
    [571, 549, 549, 5.43]]);

  // Quiet horse and its guide.
  carve([[537, 714, 714, 5.63], [542, 706, 724, 5.69], [548, 702, 725, 5.71, .51],
    [558, 698, 727, 5.58], [571, 695, 732, 5.6], [579, 692, 738, 5.54],
    [590, 693, 745, 5.33], [604, 698, 749, 5.1], [615, 723, 723, 5.04]],
  (x, y) => [lerp(702 + .38 * (x - 700), x, smoothstep(y, 565, 578)), y - .58 * Math.max(0, y - 580)]);
  carve([[536, 722, 722, 6.06], [539, 712, 729, 6.03, .31], [545, 709, 730, 6.1, .44],
    [550, 711, 729, 6.25, .41], [556, 715, 728, 6.47, .33], [561, 717, 728, 6.65, .24],
    [565, 718, 727, 6.68, .17], [567, 723, 723, 6.59]]);
  carve([[542, 771, 771, 5.57], [546, 764, 778, 5.62], [553, 762, 778, 5.71],
    [558, 753, 780, 5.54], [567, 749, 779, 5.41], [576, 745, 775, 5.3],
    [587, 745, 773, 5.29], [603, 743, 774, 5.18], [613, 756, 756, 5.12]]);
  carve([[538, 727, 727, 6.14], [543, 726, 735, 6.12], [548, 733, 744, 5.97],
    [551, 737, 760, 5.86, .17], [555, 747, 764, 5.61, .19], [561, 761, 761, 5.38]]);
  c.carve([[6.56, 4.88, 5.33, .16], [6.83, 4.8, 5.53, .203], [6.98, 4.15, 5.81, .148],
    [6.93, 4.26, 5.98, .163], [6.61, 4.74, 6.03, .107], [6.47, 4.87, 5.95, .121]], 9, marble);

  // The foreshortened knees and hooves have to turn out of the picture.
  for (const side of sides) {
    const far = side < 0;
    const leg = c.local(far ? -5.78 : -5.41, 4.17, far ? 5.65 : 6.09, far ? -1.1 : -.68);
    leg.carve([[0, .11, -.16, .238], [0, .064, .17, .27], [0, .135, .64, .187],
      [0, .174, .92, .181], [0, .083, 1.065, .14], [0, -.301, 1.31, .116],
      [0, -.42, 1.366, .132], [0, -.572, 1.417, .163]], 11, marble);
    leg.oval(0, -.578, 1.424, .168, .177, .18, 10, hair);
    const quiet = c.local(4.06 + side * .42, 3.87 + .103 * side, 5.95, side * .095);
    quiet.carve([[0, .14, -.3, .236], [0, .056, .103, .28], [0, .17, .379, .204],
      [0, .173, .647, .18], [0, .014, .797, .156], [.068, -.427, .951, .122],
      [.082, -.568, .968, .14], [.086, -.72, .98, .18]], 11, marble);
    quiet.oval(.086, -.74, .98, .181, .183, .187, 10, hair);
    for (const poll of [c.local(-5.49, 5.91, 6.09, .78), c.local(4.12, 5.69, 6.08)]) {
      poll.carve([[.123 * side, -.18, .02, .106], [.154 * side, .034, -.04, .093],
        [.231 * side, .205, -.131, .015]], 8, marble);
    }
    c.oval(4.2 + side * .228, 5.21, 6.567, .053, .036, .043, 9, shadow);
    c.oval(4.323 + side * .114, 4.705, 6.85, .046, .055, .049, 8, shadow);
  }
  c.oval(-5.234, 5.791, 6.558, .056, .038, .047, 8, shadow);
  c.oval(-4.849, 5.879, 6.482, .053, .042, .048, 8, shadow);
  for (const side of sides) {
    const mane = side < 0 ? c.local(-5.45, 5.82, 5.94) : c.local(4.02, 5.69, 5.93);
    for (let i = 0; i < 7; i++) {
      const lock = mane.local(-.039 * i, -.164 * i, -.05 * i, -.4 + .078 * i);
      lock.carve([[0, -.065, 0, .131], [-.19, .085, -.23, .16], [-.31, .06, -.47, .132],
        [-.39, -.123, -.625, .095], [-.47, -.171, -.773, .036], [-.53, -.113, -.856, .009]], 8, hair);
    }
  }
}

function cliff({ s, b }: Yard, art: THREE.MeshStandardMaterial) {
  const across = s.high ? 176 : 112, deep = s.high ? 34 : 22, rows = s.high ? 32 : 20;
  const stone = s.finish('plaster', '#b0a394');
  // The same section defines the face, both returns and their cap. Never
  // project the wall or figures across the nearly horizontal rock bed.
  function point(u: number, v: number, t: number): Vec3 {
    // Snap the painted faces' float UVs to the cap's exact stations.
    const a = 2 * Math.round(across * u) / across - 1, w = 16.85 * a;
    t = Math.round(deep * t) / deep;
    const fault = .24 * sin(1.18 * w) + .14 * cos(2.4 * w + .81) + .074 * sin(4.27 * w);
    const crest = 3.05 + .71 * Math.exp(-.135 * w * w) - .65 * a * a + fault;
    const y = v * crest;
    const x = w * (1 - .046 * v) + a * (.17 * sin(y * 5.7) - .14 * cos(y * 3.17) - 1.96 * a ** 4);
    const beds = .23 * sin(4.4 * y + w * .65) + .097 * cos(8.51 * y + 2.7 * w);
    const toe = 8.58 - 1.52 * a * a + .45 * sin(w * .71) + fault + beds;
    const apron = lerp(1.83 * smoothstep(y, 2.37, 3.06), .3 + .85 * smoothstep(y, .85, 3.4),
      smoothstep(Math.abs(x), 3.3, 6.2));
    const z = shelfDepth(x, y, toe - apron - 2.47 * smoothstep(y, 3.07, 3.68));
    const chip = v * sin(PI * t) * (.28 * cos(17 * t + w) + .14 * sin(31 * t - 2.8 * w));
    return [lerp(x, a * (17.4 - .6 * v), t) + .47 * a * chip,
      lerp(y, v * (3.97 - .94 * a * a), t) + chip, lerp(z, -.26, t)];
  }
  b.add(art, register(new THREE.PlaneGeometry(1, 1, across, rows), (u, v) => {
    const p = point(u, v, 0);
    const edge = smoothstep(Math.abs(p[0]), 10, 13), center = Math.exp(-.12 * p[0] ** 2);
    const py = Math.max(609 - 25 * center, 684 - 23 * edge - p[1] * (22.5 + 3.6 * center - 4 * edge));
    return [...p, 622 + 384 * (2 * u - 1), py, .69 + .27 * v];
  }));
  for (const side of sides) {
    b.add(art, register(new THREE.PlaneGeometry(1, 1, deep, rows), (u, v) => {
      const t = side > 0 ? u : 1 - u;
      return [...point(side > 0 ? 1 : 0, v, t), 622 + side * (380 - 157 * t), 661 - 52 * v, .67 + .27 * v];
    }));
  }
  b.add(stone, sheet(across, deep, (u, t) => point(u, 1, t)));
  b.add(stone, sheet(across, 1, (u, t) => point(u, 0, 1 - t)));
  b.add(stone, sheet(across, 1, (u, v) => point(1 - u, v, 1)));
}

export async function buildTrevi(s: Studio, hdr: boolean, pause?: () => Promise<void>) {
  const yard = workshop(s), { b } = yard;
  const art = await reproduction(source, 'Trevi / Palazzo Poli', s.high);
  art.material.alphaTest = .48;
  art.material.color.setRGB(.937, 1.072, 1.443);
  art.material.emissive.setRGB(.065, .081, .108);
  art.material.vertexColors = true;
  // The cutout includes small wedges beyond the flanking figures. Follow their
  // heads and shoulders as well as keying the sky out of the openwork.
  art.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      #include <map_fragment>
      if (vMapUv.y > .789) {
        vec2 crest = vec2(1280. * vMapUv.x - 622., 777. * (1. - vMapUv.y));
        float sky = smoothstep(.3,.45,sampledDiffuseColor.b)
          * smoothstep(-.075,.04,sampledDiffuseColor.b - sampledDiffuseColor.r);
        diffuseColor.a *= 1. - sky;
        if (crest.y < 140.) {
          float head = 1. - smoothstep(2.,10.,abs(crest.y - (crest.x < 0. ? 91. : 81.)));
          float shoulder = 39. + 23. * smoothstep(82.,126.,crest.y);
          float outline = max(shoulder,36. + 14. * head);
          diffuseColor.a *= 1. - smoothstep(outline - 1.,outline,abs(crest.x));
        }
      }
    `);
  };
  art.material.map!.userData.caption = (uv: THREE.Vector2) => {
    const x = uv.x * 1280, y = (1 - uv.y) * 777;
    if (y > 426 && x > 552 && x < 683) return 'Oceanus / Pietro Bracci';
    if (x > 448 && x < 800 && y > 420 && y < 530) return 'Abundance and Salubrity / Filippo della Valle';
    return 'Trevi Fountain / Nicola Salvi and Giuseppe Pannini, 1732–62';
  };
  await pause?.();
  palace(yard, art.material);
  await pause?.();
  sculptures(yard, art.material);
  cliff(yard, art.material);
  await pause?.();
  const water = basin(yard, hdr, art.material.map!);
  await pause?.();
  b.finish(s.root, 'Roma / Fontana di Trevi');
  return { water, palace: art.material.map! };
}
