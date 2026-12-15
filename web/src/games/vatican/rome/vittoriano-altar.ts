import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import { plaque, point, relief, sides, stem, up } from '../piazza-stone';
import { carving, figure } from './vittoriano-sculpture';
import { altar, king, north, panel, rail, type Site } from './vittoriano-stone';

// One of the rotating detachments, here in olive service dress and berets.
// https://vive.cultura.gov.it/en/altar-fatherland/not-miss/guard-honour-tomb-unknown-soldier
function guard(w: Site, side: number) {
  const { b, s, m, solid } = w;
  const at: Vec3 = [12.54, altar + .69, side * 2.36];
  const { p, oval, loft, link } = carving(w, at);
  const olive = s.finish('cloth', '#68614c'), crease = s.finish('cloth', '#504937');
  const cap = s.finish('cloth', '#19191f'), leather = s.finish('wood', '#28211d');
  const skin = s.finish('paint', side > 0 ? '#c78c66' : '#d7a27e'), glove = s.finish('cloth', '#f2ece1');
  const pennant = s.finish('cloth', '#235897');
  b.box(m.red, p(0, -.096), [1.08, .19, 1.023]);
  solid("Guardia d'onore", p(0, .95), [.87, 1.92, .92]);
  for (const hand of sides) {
    const foot = hand * .111;
    b.box(leather, p(.042, .023, foot), [.273, .042, .116], 0, -hand * .14);
    oval(leather, .071, .066, foot, .147, .056, .068, -.094, 9);
    link(leather, [-.017, .051, foot], [.002, .253, foot], .073, .067, 9);
    loft(olive, [[.917, 0, .134, .095, hand * .073], [.731, .007, .115, .086, hand * .086],
      [.516, .015, .084, .073, foot], [.453, .012, .087, .076, foot], [.294, 0, .082, .073, foot],
      [.24, .003, .086, .082, foot], [.203, 0, .069, .066, foot]], 8, .048);
    link(crease, [.117, .768, hand * .082], [.092, .467, foot], .005);
    b.box(leather, p(.059, .168, foot), [.036, .088, .034]);
    for (let j = 0; j < 3; j++) b.box(crease, p(.072, .131 + j * .023, foot), [.012, .009, .054]);
    const elbow: Vec3 = [hand > 0 ? .086 : -.056, 1.141, .224 * hand];
    const wrist: Vec3 = hand > 0 ? [.201, 1.365, .15] : [-.166, 1.002, -.095];
    link(olive, [0, 1.426, hand * .186], elbow, .078, .061, 8);
    oval(olive, ...elbow, .059, .068, .061);
    link(olive, elbow, wrist, .064, .047, 8);
    oval(glove, ...wrist, .055, .063, .053, .15, 8);
    oval(olive, 0, 1.435, .174 * hand, .092, .067, .073);
    b.box(crease, p(0, 1.491, .164 * hand), [.081, .016, .151]);
    oval(m.brass, .039, 1.507, .132 * hand, .013, .01, .012);
    b.box(crease, p(.104, 1.303, hand * .109), [.031, .113, .092]);
    b.box(olive, p(.124, 1.343, hand * .109), [.013, .032, .1]);
    oval(m.gold, .139, 1.333, hand * .107, .008, .008, .008);
    b.box(crease, p(.112, .961, hand * .128), [.015, .034, .101]);
    link(glove, [.02, 1.558, .056 * hand], [.121, 1.458, .034 * hand], .035, .028);
    link(crease, [.025, 1.503, .111 * hand], [.143, 1.295, 0], .041, .013);
    link(olive, [.041, 1.488, .117 * hand], [.145, 1.318, 0], .036, .01);
  }
  loft(olive, [[1.51, 0, .061, .103], [1.467, -.009, .121, .224], [1.311, 0, .145, .196],
    [1.091, -.005, .117, .152], [1.04, -.002, .124, .161], [.85, .007, .147, .201]], 14);
  link(crease, [.119, 1.483, 0], [.14, 1.365, 0], .015, .029);
  loft(leather, [[1.121, -.002, .126, .163], [1.058, 0, .132, .167]], 14);
  b.box(m.gold, p(.134, 1.091), [.016, .052, .064]);
  for (let i = 0; i < 4; i++) oval(m.gold, .149 - i * .004, 1.302 - i * .055, 0, .012, .012, .012);
  for (const [i, cloth] of [s.finish('cloth', '#3c6e4a'), glove, m.red].entries())
    b.box(cloth, p(.137, 1.379, -.08 - .024 * i), [.012, .025, .024]);

  link(skin, [0, 1.461, 0], [0, 1.624, 0], .064, .069, 10);
  loft(skin, [[1.759, -.027, .064, .065], [1.702, 0, .108, .089], [1.64, .009, .098, .084],
    [1.601, .013, .091, .074], [1.558, .04, .061, .059], [1.539, .06, .031, .039]], 14);
  oval(leather, -.061, 1.681, 0, .067, .115, .087, .124, 9);
  for (const hand of sides) {
    oval(skin, -.004, 1.633, hand * .087, .025, .037, .017);
    oval(crease, .106, 1.678, hand * .036, .009, .007, .026);
    oval(glove, .107, 1.659, hand * .036, .008, .006, .014);
    oval(leather, .113, 1.658, hand * .035, .006, .007, .006);
  }
  oval(skin, .108, 1.631, 0, .023, .036, .016, .308, 7);
  oval(s.finish('paint', '#955d4b'), .106, 1.592, 0, .008, .008, .026);
  loft(cap, [[1.838, -.004, .036, .021, -.023], [1.812, 0, .103, .101],
    [1.772, 0, .129, .139, .031], [1.734, .001, .125, .129, .024], [1.712, 0, .109, .098]], 14);
  oval(m.gold, .121, 1.763, -.027, .009, .027, .022, 0, 7);
  oval(cap, .13, 1.765, -.027, .004, .019, .014);
  link(m.iron, [.194, 0, .174], [.194, 2.91, .174], .012, .009, 8);
  oval(m.brass, .194, 2.933, .174, .022, .03, .022);
  for (let i = 0; i < 4; i++) oval(glove, .227, 1.394 - i * .016, .162, .016, .013, .04);
  relief(b, pennant, p(.183, 2.794, .174), [[0, 0], [.094, -.3], [.025, -.255], [0, -.325]], .017, -north);
}

function memorial(w: Site) {
  const { b, m, solid } = w;
  for (const [i, width] of [7.61, 7.13, 6.63, 3.83, 3.31].entries()) {
    const depth = 3.48 - i * .309;
    b.box(i % 2 ? m.pale : m.white, [10.64 + depth / 2, altar + .083 + .166 * i, 0], [depth, .166, width]);
  }
  solid('Sacello', [12.39, altar + .249, 0], [3.5, .5, 7.62]);
  solid('Milite Ignoto', [11.96, altar + 1.28, 0], [2.53, 2.56, 3.83]);
  b.box(m.white, [11.946, altar + 1.271, 0], [1.713, .882, 2.834]);
  const tablet = plaque('Ignoto Militi / 1921', 1024, 320, c => {
    c.fillStyle = '#40382d';
    c.textAlign = 'center';
    c.letterSpacing = '6px';
    c.font = '54px "Times New Roman", serif';
    c.fillText('IGNOTO  MILITI', 512, 182);
    c.font = '24px "Times New Roman", serif';
    c.fillText('MCMXV', 173, 226);
    c.fillText('MCMXVIII', 835, 226);
    c.font = '47px serif';
    c.fillText('✚', 512, 53);
    c.fillText('★', 512, 300);
    for (const sign of sides) {
      c.save();
      c.translate(512, 160);
      c.scale(sign, sign);
      for (let j = 0; j < 57; j++) {
        const x = j < 45 ? j * 20.9 - 466 : 461;
        const y = j < 45 ? 0 : (j - 44) * 21.1;
        for (const s of sides) {
          c.fillStyle = j % 2 ? '#53452c' : '#827050';
          c.beginPath();
          c.ellipse(x < 440 ? x : x + s * 7, y - 126 + (x < 440 ? s * 9 : 0),
            16, 7, s * .53 + (j < 45 ? 0 : north), 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
    }
  });
  panel(w, tablet, [12.818, altar + 1.269, 0], 2.68, .801);
  const at: Vec3 = [12.27, altar + 2.505, 0], r = .561;
  b.box(m.pale, [11.817, altar + 1.812, 0], [1.611, .2, 1.32]);
  b.box(m.brass, [12.187, altar + 1.956, 0], [.742, .123, 1.226]);
  b.add(m.brass, new THREE.TorusGeometry(r, .089, 7, 28).rotateY(north), at);
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * i / 20;
    b.add(i % 3 ? m.brass : m.bronze, new THREE.IcosahedronGeometry().scale(.058, .08, .151)
      .rotateX(a + .39 * (i % 2 ? 1 : -1)), [at[0] + .06, at[1] - r * Math.cos(a), -r * Math.sin(a)]);
  }
  for (const side of sides) guard(w, side);
}

function braziers(w: Site) {
  const { m, b, solid } = w;
  const fire = new THREE.MeshStandardMaterial({ name: 'Vittoriano / fuoco', emissive: '#ff7321', emissiveIntensity: 2.2 });
  fire.userData.noShadow = true;
  for (const side of sides) {
    const at: Vec3 = [14.56, altar, side * 7.96], { p, loft } = carving(w, at);
    solid('Braciere', p(0, 1.05), [1.57, 2.1, 1.57]);
    for (const [lo, hi, width] of [[0, .27, 1.57], [.27, .54, 1.397], [.54, 1.34, 1.189], [1.34, 1.56, 1.28]])
      b.box(m.pale, p(0, (lo + hi) / 2), [width, hi - lo, width]);
    panel(w, m.festoon, p(.609, .983), 1.12, .473);
    b.turned(m.brass, at, up, [[.492, 1.54], [.322, 1.713], [.603, 1.86], [.623, 1.959],
      [.668, 2.014], [.624, 2.053], [.53, 2.02], [.493, 1.937], [0, 1.894]], 14);
    for (let i = 0; i < 4; i++) {
      const a = i * north;
      b.add(m.brass, new THREE.TorusGeometry(.12, .034, 5, 10).rotateY(a), p(.626 * Math.sin(a), 1.807, .626 * Math.cos(a)));
    }
    for (let i = -2; i <= 2; i++) {
      const h = 2.515 - .123 * Math.abs(i) + .077 * Math.sin(i + side);
      loft(fire, [[h, -.071, .002, .002, .148 * i + .148], [h - .172, .037, .06, .049, .137 * i],
        [2.005, -.02, .124, .13, .109 * i], [1.917, 0, .157, .114, .117 * i]], 6);
    }
  }
}

function roma(w: Site) {
  const { b, m } = w;
  const tesserae = plaque('Dea Roma / mosaic', 256, 512, c => {
    c.fillStyle = '#97692d';
    c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 64; i++) for (let j = 0; j < 128; j++) {
      c.fillStyle = `hsl(42 71% ${60 + 17 * Math.sin(73 * i + j * 53.652)}%)`;
      c.fillRect(i * 4, j * 4, 3.81, 3.78);
    }
  });
  tesserae.metalness = .34;
  panel(w, tesserae, [10.42, 17.652, 0], 3.54, 6.588);
  for (const side of sides) {
    const z = side * 2.186;
    b.box(m.pale, [11, 17.615, z], [1.2, 6.597, .831]);
    for (const y of [14.401, 14.58, 20.63, 20.872]) b.box(m.white, [11.06, y, z], [1.48, .195, 1.14]);
  }
  b.box(m.white, [11.261, 14.411, 0], [1.896, .289, 2.066]);
  const { p, loft, link, oval } = carving(w, [11.142, 14.534, 0]);
  loft(m.white, [[3.407, .054, .487, .602], [2.656, .098, .509, .64], [1.588, .071, .546, .629],
    [.263, .044, .586, .707], [.016, .068, .596, .766]], 28, .122);
  loft(m.pale, [[4.99, .084, .224, .239], [4.676, .047, .26, .291], [4.506, .026, .468, .943],
    [4.028, .06, .589, .787], [3.502, .051, .529, .769], [3.209, .058, .572, .766]], 20, .059);
  loft(m.white, [[5.645, .154, .163, .189], [5.436, .117, .334, .327], [5.259, .166, .303, .328],
    [5.014, .188, .276, .22], [4.933, .215, .191, .141]], 14);
  link(m.white, [.471, 5.36, 0], [.552, 5.197, 0], .042, .066);
  oval(m.pale, .46, 5.112, 0, .049, .026, .108);
  b.cylinder(m.white, p(.029, 5.565), .323, .292, up, 12, .433);
  oval(m.pale, -.12, 5.821, 0, .567, .243, .111, .175, 10);
  for (const side of sides) {
    oval(m.white, .517, .101, .241 * side, .288, .106, .163, 0, 9);
    link(m.white, [.391, 4.582, .382 * side], [.612, 4.218, -.113 * side], .077, .036);
    link(m.white, [.326, 4.519, .803 * side], [.238, 2.764, .773 * side], .166, .126);
    link(m.pale, [.092, 5.377, .285 * side], [.246, 4.532, .313 * side], .114, .068);
    oval(m.white, .443, 5.353, .139 * side, .046, .038, .117);
    oval(m.pale, .449, 5.295, .147 * side, .025, .026, .079);
    oval(m.pale, .094, 5.369, .449 * side, .145, .128, .241, 0, 8);
    for (let j = 0; j < 3; j++) link(m.white, [.326, 5.499, side * (.061 + .122 * j)],
      [.396, 5.727 + j * .045, side * (.127 + .141 * j)], .076, .017);
  }
  link(m.white, [0, 4.331, .776], [.159, 4.279, 1.28], .293, .226, 9);
  link(m.white, [.159, 4.279, 1.28], [.942, 5.638, 1.098], .247, .148, 9);
  oval(m.white, .976, 5.718, 1.083, .168, .233, .125, -.33, 8);
  link(m.white, [.079, 4.336, -.761], [.254, 3.574, -.991], .28, .222, 9);
  link(m.white, [.254, 3.574, -.991], [.876, 3.913, -1.134], .217, .133, 9);
  oval(m.white, .995, 3.923, -1.162, .225, .124, .211, .124, 8);
  for (const side of sides) loft(m.pale, [[4.193, .164, .282, .278, side * 1.082],
    [3.546, .136, .306, .214, side * 1.122], [2.912, -.073, .216, .193, side * .876],
    [2.534, -.123, .098, .115, side * .784]], 12, .164);
  const silver = w.s.finish('bronze', '#acaeac');
  link(silver, [.98, .004, 1.081], [.98, 6.094, 1.081], .042);
  figure(w, p(.992, 4.036, -1.164), 1.228, 0, silver, 1, 'high');
  b.box(m.pale, [11.123, 21.027, 0], [1.71, .337, 5.43]);
  relief(b, m.grey, [10.43, 21.15, 0], [[-2.946, 0], [2.946, 0], [0, 1.11]], 1.26, north);
  for (const side of sides) b.add(m.white, new THREE.BoxGeometry(1.91, .214, 3.34)
    .rotateX(side * .366), [11.273, 21.762, side * 1.476]);
}

function procession(w: Site, side: number) {
  const { b, m } = w;
  const { p, link, oval } = carving(w, [5.778, 13.584, side * 20.766], 1, side * north);
  if (side > 0) {
    oval(m.pale, 0, 1.689, 0, 1.936, .822, .447, 0, 10);
    oval(m.white, 1.479, 1.988, 0, .809, .773, .553, .463, 9);
    oval(m.white, 2.254, 2.272, 0, .719, .419, .419, -.555, 9);
    for (const sign of sides) {
      const ankle = sign * .212;
      link(m.white, [1.772, 2.404, 0], [2.362, 2.922, sign * .533], .174, .018);
      link(m.pale, [1.136, 1.289, ankle], [1.214 + sign * .274, .019, ankle], .24, .131);
      link(m.pale, [-1.278, 1.687, ankle], [-1.67 + sign * .124, .523, ankle], .296, .167);
      link(m.pale, [-1.67 + sign * .124, .523, ankle], [-1.492 + sign * .231, .022, ankle], .154, .118);
    }
  } else {
    const hub = p(0, 1.125);
    b.add(m.white, new THREE.TorusGeometry(1.071, .124, 5, 18).rotateY(north), hub);
    for (let i = 0; i < 6; i++) {
      const u = 1.089 * Math.cos(i * Math.PI / 6), v = 1.089 * Math.sin(i * Math.PI / 6);
      link(m.pale, [-u, 1.125 - v, 0], [u, 1.125 + v, 0], .066);
    }
    oval(m.pale, 0, 1.125, 0, .197, .197, .198, 0, 7);
  }
}

// Zanelli's processions follow the projecting, faceted altar. Work is east
// (the visitor's left), Love of Country west.
export function buildAltar(w: Site) {
  const { m, b, solid } = w;
  b.box(m.block, [8.19, king / 2, 0], [4.42, king, 11.24]);
  solid('Altare', [8.768, king / 2, 0], [5.56, king, 11.24]);
  rail(w, king, [10.14, -5.58], [10.14, 5.58]);
  for (const [y, h, d] of [[11.17, 1.221, .42], [11.93, .292, .55], [14.17, .308, .663],
    [21.34, .28, .342], [22.51, .417, .47]])
    b.box(m.pale, [10.394 + d / 2, y, 0], [d, h, 11.28]);
  for (const side of sides) {
    const z = side * 26.92;
    b.box(m.block, [.5, 9.54, z], [9, 19.08, 23.86]);
    solid('Processione', [.952, 9.54, z], [10.08, 19.08, 23.86]);
    rail(w, king, [-4, side * 14.71], [6.11, side * 14.71]);
    rail(w, king, [6.11, side * 14.71], [10.14, side * 5.58]);
    for (const slope of [false, true]) {
      const width = slope ? Math.hypot(9.38, 4.4) : 19.8;
      const yaw = slope ? -side * Math.atan2(4.4, 9.38) : 0;
      const p = point(slope ? [8.2, 0, 10.31 * side] : [5, 0, 24.91 * side], yaw);
      const high = slope ? king : 19.08;
      if (slope) {
        b.box(m.block, p(-2.31, high / 2), [4.62, high, width], 0, yaw);
        solid('Fregio', p(-1.72, high / 2), [5.99, high, width], yaw);
      }
      for (const [h, depth] of [[11.19, .423], [12.01, .31], [slope ? 14.16 : 13.38, .58],
        [high - 1.59, .151], [high - .736, .272], [high - .228, .469]])
        b.box(m.pale, p(depth / 2, h), [depth, h < 11.3 ? 1.22 : .299, width + .18], 0, yaw);
      const count = slope ? 7 : 12;
      for (let j = 0; j < count; j++) {
        const d = side * width * ((j + .5) / count - .5);
        const y = (slope ? 14.222 : 13.46) + .059 * Math.cos(j * 4);
        figure(w, p(.061 + .119 * Math.sin(j), y, d), (slope ? 4.78 : 3.927) + .296 * Math.sin(j * 2),
          yaw + side * (.73 + .617 * Math.cos(j + side)), j % 3 ? m.pale : m.white, j + side + 2);
      }
      if (!slope) {
        procession(w, side);
        const beam = p(.494, 16.898, side * 3.21);
        b.box(m.pale, beam, [.346, .314, 6.21]);
        for (const d of [-.69, .69]) stem(b, m.white, p(.619, 15.58, side * 3.21 + d),
          p(.619, 16.91, side * 3.21 + d), .074);
        b.box(m.pale, p(.638, 15.436, side * 3.21), [.601, .654, 1.923]);
      }
    }
    for (const [x, d] of [[10.42, 4.34], [6.174, 14.573]]) {
      b.box(m.pale, [x, 18.573, d * side], [1.364, 8.289, 1.375]);
      b.box(m.white, [x, 22.57, d * side], [1.668, 1.38, 1.687]);
      panel(w, m.festoon, [x + .85, 22.56, d * side], 1.627, 1.106);
    }
  }
  roma(w);
  memorial(w);
  braziers(w);
}
