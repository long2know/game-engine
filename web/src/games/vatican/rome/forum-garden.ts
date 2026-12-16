import * as THREE from 'three';
import { plaque, point, sides, stem } from '../piazza-stone';
import { half, tau, Plot } from './forum-yard';

function poppies(rand: () => number) {
  const tufts = plaque('Gramigna e papaveri', 256, 174, c => {
    for (let i = 0; i < 176; i++) {
      const x = 25 + rand() * 206, h = rand() * 109, lean = 94 * (rand() - .5);
      c.fillStyle = ['#586629', '#777e38', '#898647', '#b1a35b', '#b4a753'][i % 5];
      c.beginPath();
      c.moveTo(x, 173);
      c.quadraticCurveTo(x + .22 * lean, 123, x + lean, 137 - h);
      c.quadraticCurveTo(x + 8 + .29 * lean, 113, x + 7, 173);
      c.fill();
      if (i % 28 === 0) {
        c.fillStyle = i % 3 ? '#d05730' : '#ffe39c';
        c.beginPath();
        c.ellipse(x + lean, 137 - h, 5, 3.34, -.38, 0, tau);
        c.fill();
      }
    }
  });
  tufts.side = THREE.DoubleSide;
  return tufts;
}

async function trees(p: Plot, pause?: () => Promise<void>) {
  const { m, rand, yard: { b, s } } = p;
  const bark = s.finish('wood', '#64503b');
  const pine = (x: number, z: number, h: number) => {
    const turn = rand() * tau, foot = p.p(x, 0, z);
    const fork = point(foot, turn)(.024 * h, .532 * h, -.034 * h);
    const knee = point(foot, turn)(-.004 * h, .243 * h, -.016 * h);
    stem(b, bark, foot, knee, .024 * h, .019 * h, 8);
    stem(b, bark, knee, fork, .02 * h, .015 * h, 8);
    p.solid(x, 0, z, .044 * h, .55 * h, .044 * h);
    for (let i = 0; i < 7; i++) {
      const angle = turn + i * 2.4;
      const branch = point(fork, angle);
      const reach = i ? h * (.158 + .133 * rand()) : .014 * h;
      const radius = h * (.173 + .064 * rand());
      const elbow = branch(0, h * (.116 + .057 * rand()), reach * .672);
      const crown = branch(0, h * (i ? .237 + rand() * .111 : .378), reach);
      stem(b, bark, fork, elbow, h * .0118, h * .007, 5);
      stem(b, bark, elbow, crown, h * .007, h * .0037, 5);
      const core = new THREE.IcosahedronGeometry(1);
      core.setAttribute('normal', core.getAttribute('position').clone());
      const top = new Plot(p.yard, crown, angle, p.name);
      top.mesh(m.pine, core.scale(radius * .79, radius * .397, radius * .809), 0, 0, 0, .83 + .291 * rand());
      for (let j = 0; j < (s.high ? 7 : 5); j++) {
        const a = j * 2.4 + turn, lift = .184 * Math.sin(a * 2.967);
        const g = new THREE.PlaneGeometry(2.315 * radius, 1.29 * radius, 2);
        const pos = g.getAttribute('position');
        for (const k of [1, 4]) pos.setZ(k, radius * .472);
        g.computeVertexNormals();
        g.rotateZ(.251 * Math.cos(a)).rotateX(-.216 + lift * 1.59).rotateY(a);
        b.add(m.needles, g, point(crown, a)(0, radius * lift, radius * .513));
      }
    }
  };
  const cypress = (x: number, z: number, h: number) => {
    const r = h * .078, f = p.at(x, z);
    stem(b, bark, p.p(x, 0, z), p.p(x, .56 * h, z), r * .21, r * .08, 6);
    f.solid(0, 0, 0, 1.22 * r, h * .66, 1.22 * r);
    f.profile(m.pine, 0, 0, 0, [[0, .136 * h], [.633 * r, .176 * h], [r, .289 * h],
      [.93 * r, .59 * h], [.44 * r, .888 * h], [0, h]], 9, .69);
    for (let j = 0; j < (s.high ? 18 : 10); j++) {
      const u = j / (s.high ? 18 : 10), a = j * 2.4;
      const sprig = new THREE.PlaneGeometry(1.94 * r * (1 - .66 * u), h * (.283 - .112 * u))
        .rotateX(-.27).rotateY(a);
      b.add(m.needles, sprig, point(f.p(0, h * (.226 + .671 * u)), a)(0, 0, r * (.82 - .661 * u * u)));
    }
  };
  for (const [i, [x, z, h]] of [[-89, -42, 17], [-74, -37, 19], [21, -38, 16], [53, -26, 21],
    [59, 54, 16.7], [61, 77, 15], [64, 108, 20], [58, 132, 17], [60, 151, 19],
    [53, 208, 20], [54, 236, 16], [63, 253, 19], [64, 358, 16], [51, 381, 20],
    [43, 407, 19], [-14, 398, 17], [-20, 426, 18], [-30, 447, 16], [-27, 476, 20],
    [-21, 501, 17], [-19, 534, 20], [-37, 490, 19], [-65, 455, 18], [-94, 429, 16],
    [-52, 386, 18], [-77, 381, 20], [-53, 362, 18], [-39, 342, 14], [-34, 306, 17],
    [-43, 282, 19], [-62, 260, 17], [-70, 177, 17], [-83, 166, 18], [-103, 147, 20],
    [-117, 41, 16], [-115, 61, 20], [-108, 103, 16], [-135, 18, 19], [-143, 48, 17],
    [-98, 252, 20], [-109, 311, 17], [-126, 372, 19], [-132, 348, 17], [-148, 314, 20],
    [-153, 279, 17], [-155, 251, 21], [-143, 222, 18], [-146, 189, 17], [-163, 146, 15],
    [-148, 110, 18], [-102, -21, 17], [-99, 141, 14]].entries()) {
    pine(x, z, h);
    if ((i + 1) % 12 === 0) await pause?.();
  }
  for (const [x, z] of [[20, -35], [25, -34], [15, 38], [14, 49], [61, 98], [58, 158],
    [51, 213], [62, 269], [44, 380], [-8, 405], [-15, 436], [-56, 411], [-57, 431], [-48, 357],
    [-46, 351], [-31, 259], [-26, 206], [-82, 238], [-81, 227], [-81, 214], [-71, 167],
    [-96, 164], [-112, 11], [-121, 40], [-129, 37], [-106, 276], [-121, 301], [-104, 331],
    [-125, 355], [-87, 365], [-62, 368], [-131, 341], [-122, 327], [-144, 171]])
    cypress(x, z, 8.689 + rand() * 6.331);
}

async function debris(p: Plot, grass: THREE.Material, pause?: () => Promise<void>) {
  const { m, rand, yard: { b, s } } = p;
  for (const [i, [x, z, length, yaw]] of [[-56, -33.4, 12, .15], [-38, -17, 12, .032], [-72, 2, 14, half],
    [11, 22, 7, .498], [11, 43, 12, -.05], [25, 54, 15, half], [7.6, 82, 21, .04],
    [8.1, 137, 22, .052], [13, 155, 13, half], [8.13, 188, 7, -.073], [9, 209, 12, .332],
    [21, 252, 10, -.15], [-13, 273, 14, -.066], [-14.4, 310, 11, .15], [20, 341, 9, .133],
    [15, 359, 21, half], [-2, 379, 11, -.224], [-53, 392, 12, half], [-19, 410, 21, .34],
    [-12, 443, 17, .331], [-31, 461, 18, -.113], [-107, 343, 24, .348], [-82, 319, 17, -.041],
    [-48, 271, 16, -.076], [-95, 215, 18, .22], [-67, 185, 13, .132], [-28, 172, 11, -.109],
    [-72, 110, 14, half], [-35, 99, 13, .101], [-25, 115, 13, half], [-16, 76, 11, -.161],
    [-11, 26, 8, .083], [-16, 10, 9, .27], [-92, 132, 13, -.166], [-114, 95, 16, .057]].entries()) {
    if (i && i % 16 === 0) await pause?.();
    const f = p.at(x, z, yaw);
    for (let a = -length / 2; a < length / 2;) {
      const w = .37 + 1.26 * rand(), l = .569 + rand() * 1.59;
      const chip = f.at((rand() - .5) * 2, a, rand() * .781 - .389);
      const h = .164 + .664 * rand(), t = rand() < .44 ? m.chalk : m.ashlar;
      if (rand() < .22) {
        const r = w * .397;
        const drum = new THREE.CylinderGeometry(r, r * .937, l, 10).rotateX(half);
        chip.mesh(rand() < .36 ? m.rose : m.pale, drum, 0, r * .89, 0);
        chip.solid(0, 0, 0, r * 1.87, 1.846 * r, l);
      } else {
        const stone = new THREE.BoxGeometry(w, h, l);
        const pts = stone.getAttribute('position'), phase = rand() * tau;
        for (let j = 0; j < pts.count; j++) if (pts.getY(j) > 0) {
          const u = pts.getX(j), v = pts.getZ(j);
          const wear = Math.sin(phase + 4.4 * u + 2.17 * v);
          pts.setXYZ(j, u * (.828 + .112 * wear), h * (.376 + .197 * wear), v * (.797 - .138 * wear));
        }
        stone.computeVertexNormals();
        chip.mesh(t, stone, 0, h / 2, 0, .72 + .484 * rand());
        if (h > .208) chip.solid(0, 0, 0, w, .86 * h, l);
      }
      for (let k = 0; k < 2; k++) {
        const r = .123 + rand() * .27;
        chip.mesh(t, new THREE.IcosahedronGeometry(r).scale(1.36, .74, .996), rand() * 1.744 - .824, .055, .438 - rand());
      }
      for (let k = 0; k < 6; k++) {
        const r = .363 + rand() * .47, angle = rand() * Math.PI;
        const at = chip.p((.5 - rand()) * 3.766, r * .489, 1.5 * (rand() - .5));
        if (s.high || k < 3) b.add(grass, new THREE.PlaneGeometry(r * 1.81, r).rotateY(angle), at);
      }
      a += l + rand() * 1.147;
    }
  }
}

export async function planting(p: Plot, pause?: () => Promise<void>) {
  await trees(p, pause);
  await pause?.();
  await debris(p, poppies(p.rand), pause);
}

const captions: [number, number, number, string, string, string][] = [
  [-5.41, 14, .32, 'Arco di Settimio Severo', 'Arch of Septimius Severus', '203 AD  ·  The three passages are linked by small cross vaults.'],
  [-49, -11, half, 'Tempio di Saturno', 'Temple of Saturn', 'The columns were reused after a fire in late antiquity.'],
  [21, 36, -half, 'Curia Iulia', 'Senate House', 'Three high windows light the single assembly chamber.'],
  [-23, 32, half, 'Colonna di Foca', 'Column of Phocas', '608 AD  ·  The last monument erected in the Forum.'],
  [-34, 125, half, 'Tempio dei Dioscuri', 'Temple of Castor and Pollux', 'The three columns belonged to one long side of the temple.'],
  [5.86, 167, -half, 'Tempio di Antonino e Faustina', 'Temple of Antoninus and Faustina', 'The high church doorway marks a later street level.'],
  [-37, 183, half, 'Tempio di Vesta', 'Temple of Vesta', 'Three marble columns were reassembled here in the 1930s.'],
  [11, 226, -half, 'Tempio di Romolo', 'Temple of Romulus', 'A Roman bronze door survives between the porphyry columns.'],
  [3, 316, -half, 'Basilica di Massenzio', 'Basilica of Maxentius', 'The surviving vaults covered just the north aisle.'],
  [-42, 388, half, 'Arco di Tito', 'Arch of Titus', 'Look inside the passage for the menorah and the chariot.'],
  [-12, 451, -half, 'Tempio di Venere e Roma', 'Temple of Venus and Roma', 'The two sanctuaries face in opposite directions.'],
  [37, 67, half, 'Foro Romano', 'Via Sacra', '←   Arco di Tito                  Arco di Settimio Severo   →'],
];

export function visitorPath(p: Plot) {
  const { b } = p.yard, { m } = p;
  const signs = plaque('Foro Romano / Percorso', 2048, 1536, c => {
    for (const [i, [, , , italian, english, note]] of captions.entries()) {
      c.save();
      c.translate(i % 2 * 1024, Math.floor(i / 2) * 256);
      c.fillStyle = '#323b37';
      c.fillRect(0, 0, 1024, 256);
      c.fillStyle = '#ba775c';
      c.fillRect(24, 17, 8, 215);
      c.fillStyle = '#f3eede';
      c.font = '54px "Times New Roman", serif';
      c.fillText(italian, 55, 81, 918);
      c.fillStyle = '#dfbf9d';
      c.font = '34px sans-serif';
      c.fillText(english, 57, 137, 913);
      c.fillStyle = '#f3eede';
      c.font = '30px sans-serif';
      c.fillText(note, 57, 207, 918);
      c.restore();
    }
  });
  for (const [i, [x, z, a]] of captions.entries()) {
    const f = p.at(x, z, a);
    for (const side of sides) f.block(m.bronze, side * .596, 0, 0, .08, 1.173, .074);
    f.block(m.bronze, 0, .947, 0, 1.872, .481, .11);
    f.solid(0, 0, 0, 1.872, 1.428, .115);
    const plane = new THREE.PlaneGeometry(1.84, .46), uv = plane.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % 2 + .004 + .992 * uv.getX(k)) / 2,
      (5 - Math.floor(i / 2) + .009 + .982 * uv.getY(k)) / 6);
    b.add(signs, plane.rotateY(f.yaw), f.p(0, 1.187, .064));
  }
  for (const [x, z, length, yaw] of [[5.64, 83, 20, half], [5.72, 128, 28, half],
    [-52.663, 54.18, 28.1, half + .096], [-49.283, 89.68, 23.53, half + .114],
    [-42.693, 132.58, 23, half], [-6.78, 226, 26, half], [-12.3, 288.12, 21, half - .124],
    [4.181, 344.873, 13.11, half + .141], [-41.239, 391.763, 7.432, .17], [-26.75, 402.72, 6.21, .17]]) {
    const f = p.at(x, z, yaw), n = Math.ceil(length / 2.68), span = length / n;
    for (let i = 0; i <= n; i++) {
      const u = span * i - length / 2;
      f.block(m.bronze, u, 0, 0, .065, .886, .061);
      if (i < n) for (const side of sides) f.mesh(m.umber,
        new THREE.BoxGeometry(.506 * span, .027, .027).rotateZ(.143 * side), u + span * (.5 + .25 * side), .76, 0);
    }
    f.solid(0, 0, 0, length + .06, .872, .07);
  }
}
