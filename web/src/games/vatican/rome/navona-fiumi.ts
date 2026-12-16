import * as THREE from 'three';
import type { Yard } from '../piazza-stone';
import { Chisel, figure, skin, turn } from './navona-carving';
import { dolphin, dragon, horse, lion } from './navona-beasts';
import { obelisk } from './navona-obelisk';
import { levels } from './navona-paving';
import type { Water } from './navona-water';

const { sin, cos, PI } = Math;

function travertine(w: Yard) {
  const stone = w.s.finish('plaster', '#c9b79f').clone();
  stone.name = 'Quattro Fiumi / travertino';
  stone.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vCliff;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vCliff = position;');
    shader.fragmentShader = 'varying vec3 vCliff;\n' + shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      #include <map_fragment>
      float strataY = vCliff.y + .048 * sin(vCliff.x * 2.15) + .062 * cos(vCliff.z * 3.84);
      float bands = sin(22. * strataY) + .5 * cos(38. * strataY + .35 * sin(vCliff.x * 13.));
      float seam = abs(fract(1.74 * strataY) - .5);
      float wash = smoothstep(.22, 1.57, strataY + bands * .102);
      float exposed = smoothstep(1., 3.38, length(vCliff.xz) + .11 * vCliff.y);
      float grain = .036 * bands - .133 * (1. - smoothstep(.004,.038,seam));
      diffuseColor.rgb *= (.6 + .4 * exposed) * (1. + grain);
      diffuseColor.rgb *= mix(vec3(.51, .602, .513), vec3(1.), wash);
    `);
  };
  return stone;
}

// Each travertine pier leans inward above the figure's seat. The gaps
// between them connect under the obelisk, opening onto all four axes.
function cliffs(c: Chisel, seed: number, stone: THREE.Material) {
  function rock(rows: number[][], n: number) {
    const edge = (v: number) => Math.sign(v) * Math.abs(v) ** .585;
    const g = skin(rows.length, n, (i, t) => {
      const [y, z, w, d] = rows[i];
      const a = t * turn, b = a + .098 * sin(5 * a + i + seed);
      const rough = 1 + .086 * sin(11 * a + seed + .41 * i) + .053 * cos(7 * a - i * 3.215);
      return [w * edge(sin(b)) * rough, y + .141 * cos(3 * a - seed + .318 * i), z + d * edge(cos(b)) * rough];
    }).toNonIndexed();
    const smooth = g.getAttribute('normal').clone();
    g.computeVertexNormals();
    const facets = g.getAttribute('normal');
    for (let i = 0; i < facets.count; i++) {
      const n = new THREE.Vector3().fromBufferAttribute(facets, i)
        .lerp(new THREE.Vector3().fromBufferAttribute(smooth, i), .369).normalize();
      facets.setXYZ(i, n.x, n.y, n.z);
    }
    c.add(g, stone);
  }
  rock([[.157, 3.371, 1.243, 1.156], [.81, 3.191, 1.455, 1.287], [1.19, 3.409, 1.253, 1.104],
    [1.49, 3.27, 1.323, .956], [1.748, 3.352, 1.264, 1.034], [2.11, 3.116, 1.463, 1.209],
    [2.654, 3.154, 1.397, 1.578], [3.23, 2.828, 1.276, 1.148], [3.63, 2.591, 1.262, 1.075],
    [4.212, 2.642, 1.398, .907], [5.035, 2.266, 1.441, 1.057], [5.741, 1.951, 1.675, 1.303],
    [6.31, 1.745, 1.462, 1.544], [6.494, 1.534, 1.482, 1.369], [7.14, 1.494, 1.171, 1.066],
    [7.707, 1.443, .938, .846], [7.95, 1.337, .109, .088]], 17);
  rock([[1.627, 4.17, .443, .616], [2.213, 4.182, 1.42, .956], [2.481, 4.162, 1.693, 1.252],
    [2.848, 4.085, 1.559, 1.346], [2.951, 4.07, 1.154, 1.013], [3.026, 4.019, .093, .047]], 14);
  if (!seed) rock([[5.272, 0, .725, .787], [5.774, 0, 2.334, 2.308], [6.669, 0, 2.628, 2.507],
    [7.535, 0, 2.45, 2.292], [7.756, 0, .411, .445]], 16);
  for (let j = 0; j < 9; j++) {
    const a = 2.456 * j + seed, y = .814 + j * .841;
    const outcrop = new THREE.DodecahedronGeometry(1).scale(.436, .72 + .293 * sin(5 * a), .582)
      .rotateZ(.594 * sin(a)).rotateX(.27 * cos(3 * a)).translate(1.21 * sin(a), y, 4.146 - y * .296);
    c.add(outcrop, stone);
  }
}

function palm(c: Chisel) {
  const bark = c.w.m.limestone;
  c.add(skin(45, 9, (i, u) => {
    const t = i / 44, r = .253 - .109 * t + .054 * (i % 2);
    return [1.496 - 1.35 * t * t + r * sin(turn * u), .134 + t * 6.857 + .044 * sin(3 * turn * u),
      3.616 - .507 * t + r * cos(turn * u)];
  }), bark);
  for (let j = 0; j < 15; j++) {
    const crown = c.local(.143, 6.91, 3.114, j * 2.39996);
    const rise = 1.278 + .916 * cos(5.317 * j), length = 1.274 + .49 * sin(4.37 * j);
    crown.add(skin(14, 6, (i, u) => {
      const t = i / 13, width = (.238 + .141 * (i % 2)) * sin(.983 * PI * t);
      return [width * sin(turn * u) + t * .148 * sin(7 * j), rise * t + .671 * sin(PI * t) - .38 * t ** 5,
        length * t * t + .073 * cos(turn * u)];
    }), j % 3 === 1 ? bark : c.w.m.pale);
  }
}

function nile(c: Chisel, cloth: THREE.Material) {
  figure(c, {
    head: 'veil', gaze: [-.537, .121, -.228], shoulders: [.397, 1.312, -.378], tilt: .139,
    arms: [[[-.514, 1.17, .67], [-1.18, 1.533, .688]], [[.689, 1.418, .41], [-.747, 1.625, .88]]],
    legs: [[[-.915, .337, .891], [-1.157, -.37, 1.478]], [[.314, -.267, 1.163], [.619, -1.445, 1.42]]],
  });
  c.add(skin(12, 10, (i, t) => {
    const v = i / 11, drape = .104 * sin(v * 23 + t * 1.9);
    return [-1.147 + t * 1.662, 1.483 + .219 * v + t * (.756 * v - .083) - .278 * sin(t * PI),
      .765 - t * .835 + drape];
  }, true), cloth);
}

function plata(c: Chisel, cloth: THREE.Material) {
  figure(c, {
    head: 'bald', gaze: [-.68, -.254, .339], shoulders: [.265, 1.253, -.531], tilt: .231, openHand: 1,
    arms: [[[-1.034, .684, -.148], [-1.221, -.064, .226]], [[1.186, 2.062, .355], [.941, 2.754, .777]]],
    legs: [[[-.861, .588, .947], [-.966, -.323, 1.632]], [[.193, -.166, 1.287], [.067, -1.361, 1.555]]],
  });
  c.add(skin(14, 12, (i, t) => {
    const v = i / 13, a = 3.251 * t - .261, fold = .072 * sin(15 * v + 4 * t);
    return [.206 + (.714 + fold) * sin(a) + .254 * t, .286 + .589 * sin(a) - .382 * t +
      (.427 + .196 * sin(a) + .127 * t) * v - .24 * t * t, -.37 + (.51 + fold) * cos(a)];
  }, true), cloth);
  c.oval(-1.074, -.451, .821, .513, .196, .657, 8, c.w.m.limestone);
  for (let i = 0; i < 13; i++) {
    c.oval(-1.244 + .279 * sin(3.28 * i), -.351 + .141 * cos(i * 1.317), .396 + i * .065, .105, .037, .105);
  }
}

function danube(c: Chisel) {
  figure(c, {
    head: 'beard', gaze: [.981, -.384, -.134], shoulders: [.414, 1.239, -.27], tilt: .241,
    arms: [[[-.219, 1.109, .762], [.623, 1.452, .583]], [[1.491, 1.943, -.326], [2.184, 2.573, -.661]]],
    legs: [[[-.59, .289, 1.176], [-1.203, -.793, 1.069]], [[.903, -.414, .756], [.636, -1.636, 1.041]]],
  });
  c.carve([[-.776, -.37, -.591, .074], [-.938, .247, -.204, .226], [-.704, .667, .052, .236],
    [-.412, .907, .312, .223], [-.13, 1.169, .406, .152]], 8, c.w.m.pale);
}

function ganges(c: Chisel, cloth: THREE.Material) {
  figure(c, {
    head: 'beard', gaze: [.245, .043, -.127], shoulders: [-.263, 1.283, -.359], tilt: -.1,
    arms: [[[-1.127, .419, .081], [-1.31, -.183, .651]], [[.611, .469, -.117], [1.122, .918, .553]]],
    legs: [[[-.221, .432, 1.121], [.528, -.549, 2.016]], [[.676, -.051, 1.071], [.939, -1.218, 1.283]]],
  });
  c.carve([[-.52, -2.922, 2.16, .025], [-.482, -2.84, 2.13, .23, .066], [-.158, -2.062, 1.813, .224, .057],
    [.029, -1.623, 1.62, .082], [1.41, 1.615, .274, .096], [1.456, 1.714, .233, .02]], 9, c.w.m.pale);
  c.add(skin(12, 14, (i, t) => {
    const v = i / 11, a = 2.856 * t + 2 * v;
    return [-1.341 + .344 * sin(a) + .893 * v * v + .089 * sin(26 * t), -1.917 + 3.43 * v,
      .434 - v + .556 * cos(a) + .093 * sin(29 * t + v)];
  }, true), cloth);
}

export async function rivers(w: Yard, water: Water, pause?: () => Promise<void>) {
  const base = new Chisel(w), stone = travertine(w), cloth = w.m.white.clone();
  cloth.name = 'Quattro Fiumi / drappeggi';
  cloth.side = THREE.DoubleSide;
  for (let i = 0; i < 4; i++) {
    const a = (i + .5) * PI / 2, c = base.local(0, 0, 0, a);
    cliffs(c, i, stone);
    w.s.solid(`Navona / sperone ${i}`, c.at(0, 1.416, 3.33), [2.494, 2.832, 2.053], a);
    const seat = c.local(0, 3.244, 4.438, [-.861, -.443, .819, .377][i], 1.072);
    [nile, plata, danube, ganges][i](seat, cloth);
    const offset = [-.434, .725, -.546, .184][i];
    water.spill(c.at(offset, 2.826, 4.933), c.at(offset + .076, levels.rivers, 6.593), 2.426, i % 2 ? .303 : .196);
    water.spill(c.at(-offset, 2.617, 4.916), c.at(-offset, levels.rivers, 6.117), 2.061, .063);
  }
  await pause?.();
  palm(base);
  lion(base.local(0, .554, 3.115, .113, 1.222));
  horse(base.local(.014, .643, -2.041, PI, 1.224), false);
  dragon(base.local(-2.743, .298, 3.742, -.096, 1.146));
  dolphin(base.local(-5.987, .272, .766, -1.781, 1.049, -.169));
  const snake = base.local(5.234, .226, .698, 1.017);
  snake.carve([[-.761, .071, -.734, .08], [-.419, .526, -.466, .183], [-.201, .851, -.126, .147],
    [.187, .983, .034, .142], [.462, .875, .298, .149], [.573, .471, .711, .176],
    [.482, .02, 1.083, .124], [.142, -.091, 1.269, .008]], 8);
  obelisk(w);
}
