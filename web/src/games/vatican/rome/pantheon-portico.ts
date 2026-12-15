import * as THREE from 'three';
import { barrel, half, sheet } from '../basilica-masonry';
import { plaque, relief, sides } from '../piazza-stone';
import { arch, chord, clear, column, detail, face, pilaster, portal, type Face, type Works } from './pantheon-stone';

const back = 33.25, front = 48.05, order = 14.15;
const opening = 4.45, doorHeight = 7.53, spring = 13.34;

function transom() {
  const grille = plaque('Pantheon / bronze transenna', 128, 128, c => {
    for (const [size, color] of [[16, '#382f28'], [9, '#7f7461'], [3, '#c6b694']] as const) {
      c.strokeStyle = color;
      c.lineWidth = size;
      for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) {
        c.beginPath();
        c.arc(64 * i + 32 * (j % 2), j * 64, 32, Math.PI, 2 * Math.PI);
        c.stroke();
      }
    }
  });
  grille.map!.wrapS = grille.map!.wrapT = THREE.RepeatWrapping;
  grille.side = THREE.DoubleSide;
  return grille;
}

function doorway(w: Works) {
  const { m, b } = w;
  const f = face(w, [portal, 0, 0], half);
  const passage = portal - chord;
  const grille = transom();
  const window = new THREE.PlaneGeometry(5.68, 2.34);
  window.getAttribute('uv').setXY(0, 0, 6).setXY(1, 15, 6).setXY(3, 15, 0);
  f.add(grille, window, [0, 9.56, .69]);
  for (let j = -3; j <= 3; j++) f.box(m.bronze, [j * .945, 9.56, .698], [.12, 2.52, .23]);
  for (const h of [8.35, 10.78]) f.box(m.bronze, [0, h, .718], [6.38, .184, .24]);
  f.box(m.bronze, [0, 7.95, .38], [6.57, .84, 1.11]);
  f.box(m.cream, [0, 14.47, .4], [11.5, 7.17, 1.39]);
  for (const [y, width, height, depth] of [[11.1, 6.86, .42, 1.36], [11.58, 7.7, .6, 1.66],
    [12.05, 8.27, .36, 2.02], [12.35, 8.58, .29, 2.33]]) {
    f.box(m.pale, [0, y, .533], [width, height, depth]);
  }
  f.panel(m.front, [1520, 888, 528, 88], [0, 12.06, 1.55], 8.24, .22);
  f.add(m.worn, barrel(clear, passage, 28), [0, spring, 0]);
  const depth = back - portal, vault = 5.46, height = 12.78;
  f.add(m.pale, barrel(vault, depth - 1.04, 36), [0, height, depth]);
  f.add(m.worn, sheet(36, 1, (u, v) => [
    -vault * Math.cos(u * Math.PI), height + vault * Math.sin(u * Math.PI) * (1 - v) + 5.82 * v, depth,
  ]));
  arch(f, height, vault, .33, depth + .022, m.pale);
  for (let j = 0; j < 7; j++) for (let k = 0; k < 2; k++) {
    const relief = sheet(6, 1, (u, v) => {
      const t = (j + .05 + .9 * u) * Math.PI / 7;
      return [-(vault - .056) * Math.cos(t), height + (vault - .056) * Math.sin(t), 1.34 + 2.38 * k + 2.22 * v];
    });
    f.add(m.relief, detail(m.relief, [1714, 1368, 334, 168], relief));
  }
  for (const side of sides) {
    f.box(m.stone, [side * 5.09, 6.69, -passage * .5], [1.29, 13.39, passage]);
    f.hit('vestibule', [side * 5.001, 6.69, -passage * .5], [1.641, 13.39, passage]);
    f.box(m.pale, [side * 4.46, 6.44, .55], [2.56, 12.88, 1.11], 'door frame');
    f.box(m.bronze, [side * 2.72, 5.506, .41], [.99, 11.012, 1.14], 'bronze jamb');
    f.panel(m.relief, [832, 1024, 160, 512], [side * 2.72, 3.95, .987], .876, 6.92);
    for (const y of [.138, .349, 7.297, 7.48]) f.box(m.bronze, [side * 2.72, y, 1.051], [1.02, .178, .24]);
    for (let j = 0; j < 3; j++) f.box(j === 1 ? m.cream : m.pale,
      [side * (3.31 + .145 * j), 5.55, 1.12 + .046 * j], [.152, 11.1, .18]);
    f.panel(m.relief, [608, 1024, 224, 512], [side * 4.635, 6.043, 1.118], 1.847, 8.181);
    f.box(m.pale, [side * 5.602, height * .5, 3.54], [.33, height, 5.37], 'entrance anta');
    const post = face(w, [portal + 3.599, 0, side * 5.443], side < 0 ? 0 : Math.PI);
    for (const x of [-1.856, 1.798]) pilaster(post, x, .057, height);
    post.panel(m.front, [1520, 656, 528, 232], [0, 8.74, .054], 2.381, 1.27);
    post.box(m.cream, [0, .432, .101], [5.24, .86, .364], 'marble dado');
    const jamb = face(w, [portal - opening / 4, 0, side * 2.245], side < 0 ? 0 : Math.PI);
    jamb.box(m.bronze, [0, doorHeight / 2, 0], [opening / 2, doorHeight, .18]);
    jamb.hit('open door leaf', [0, doorHeight / 2, .053], [opening / 2, doorHeight, .287]);
    for (const y of [2.12, 5.46]) {
      jamb.box(m.black, [0, y, .113], [1.79, 2.92, .066]);
      jamb.box(m.bronze, [0, y, .159], [1.63, 2.78, .061]);
      for (const edge of sides) {
        jamb.box(m.bronze, [edge * .924, y, .143], [.089, 3.06, .118]);
        jamb.box(m.brass, [0, y + edge * 1.49, .152], [1.89, .043, .09]);
      }
    }
    for (const y of [.36, 3.595, 3.911, 7.15]) for (const x of [-.9, -.45, 0, .45, .9]) {
      b.add(m.brass, new THREE.IcosahedronGeometry(.073), jamb.toWorld(x, y, .148));
    }
    for (const x of sides) jamb.add(m.brass, new THREE.TorusGeometry(.142, .023, 5, 12), [x * .413, 2.669, .21]);
    const wall = face(w, [portal - passage / 2, 0, side * clear], side < 0 ? 0 : Math.PI);
    wall.box(m.cream, [0, 6.05, .119], [passage, 12.09, .28]);
    for (const y of [.54, 4.9, 9.8]) {
      wall.box(m.green, [0, y, .273], [passage, .193, .083]);
      wall.box(m.pale, [0, y + .16, .29], [passage, .124, .13]);
    }
    for (const x of [-1.65, 1.65]) wall.panel(m.relief, [0, 1024, 352, 512], [x, 7.4, .269], 2.38, 4.22);
  }
}

function recess(w: Works, side: number) {
  const { m, solid } = w;
  const r = 2.94, y = 8.76, centre = 11.27;
  const f = face(w, [back, 0, centre * side], half);
  f.box(m.stone, [0, 8.95, -7.49], [11.216, 17.9, 9.01], 'porch wing');
  for (const end of sides) {
    const width = end * side > 0 ? 2.67 : 2.4;
    f.box(m.stone, [end * (r + width / 2), 8.95, -1.5], [width, 17.9, 3], 'pronaos pier');
    pilaster(f, end * 4.45, .14, order);
    f.box(m.stone, [end * 4.45, .37, .41], [1.82, .74, 1.16], 'anta');
  }
  f.box(m.stone, [0, 14.83, -1.5], [2 * r, 6.32, 3]);
  f.add(m.worn, sheet(20, 1, (u, v) => [-r * Math.cos(Math.PI * u), v * y, -r * Math.sin(Math.PI * u)]));
  f.add(m.cream, sheet(20, 6, (u, v) => [
    -r * Math.cos(Math.PI * u) * Math.cos(half * v), y + r * Math.sin(half * v),
    -r * Math.sin(Math.PI * u) * Math.cos(half * v),
  ]));
  f.add(m.stone, sheet(20, 1, (u, v) => [-r * Math.cos(Math.PI * u), y + r * (v + (1 - v) * Math.sin(u * Math.PI)), 0]));
  arch(f, y, r, .32, .055, m.cream);
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * Math.PI / 8;
    solid('porch exedra', f.toWorld(-r * Math.cos(a), 4, -r * Math.sin(a)), [1.19, 8, .17], -a);
  }
  for (const h of [.41, y]) f.add(m.cream, sheet(20, 1, (u, v) =>
    [-(r - .05) * Math.cos(Math.PI * u), h + .22 * v, -(r - .05) * Math.sin(Math.PI * u)]));
}

function rake(f: Face, y: number, width: number, height: number, depth: number) {
  const rise = Math.atan2(height, width), run = Math.hypot(width, height);
  for (const side of sides) {
    for (const [dy, h, z, d, m] of [
      [0, .31, .08, depth, f.w.m.cream], [.245, .18, .22, depth, f.w.m.stone],
      [.44, .24, .33, depth + .19, f.w.m.pale],
    ] as const) {
      f.add(m, new THREE.BoxGeometry(run + .33, h, d).rotateZ(-side * rise), [side * width * .5, y + height / 2 + dy, z]);
    }
    const frieze = detail(f.w.m.front, [0, 528, 1024, 128], new THREE.PlaneGeometry(run + .1, .545));
    f.add(f.w.m.front, frieze.rotateZ(-side * rise), [side * width / 2, y + height / 2 - .165, .09 + depth * .5]);
  }
}

function entablature(w: Works) {
  const { b, m } = w;
  const f = face(w, [front + .88, 0, 0], half);
  const width = 17.04, height = 6.09, base = 17.84;
  f.box(m.stone, [0, 15.71, -.982], [33.56, 3.13, 1.947]);
  f.panel(m.front, [0, 384, 2048, 144], [0, 15.46, .02], 33.59, 2.5);
  f.box(m.pale, [0, 14.25, -.67], [33.76, .2, 1.51]);
  f.box(m.cream, [0, 16.73, -.53], [33.88, .155, 1.25]);
  f.box(m.cream, [0, 17.53, -.47], [34.45, .53, 2.11]);
  f.box(m.pale, [0, 17.79, -.43], [34.7, .174, 2.27]);
  for (let i = -2; i <= 2; i++) f.panel(m.front, [0, 528, 1024, 128], [6.752 * i, 17.068, .185], 6.754, .61);
  for (let i = -22; i <= 22; i++) f.box(m.cream, [i * .751, 17.176, .294], [.285, .263, .493]);
  relief(b, m.worn, f.toWorld(0, base - .075, -1.25), [[-width, 0], [width, 0], [0, height]], 1.35, half);
  const pediment = sheet(2, 1, (u, v) => [(u - .5) * 2 * width, base + height * v * (1 - Math.abs(u * 2 - 1)), .112]);
  pediment.getAttribute('uv').setY(3, 0).setY(5, 0);
  f.add(m.front, detail(m.front, [0, 0, 2048, 384], pediment));
  rake(f, base + .1, width + .16, height, .71);
  const span = front - back + 1.32, middle = (front + back) / 2;
  const roof = face(w, [middle, 0, 0], half), slope = Math.atan2(height, width);
  for (const sign of sides) {
    const flank = face(w, [middle, 0, 16.67 * sign], sign > 0 ? 0 : Math.PI);
    flank.box(m.stone, [0, 15.76, -.911], [span - 1, 3.22, 1.8]);
    for (let i = -1; i <= 1; i++) {
      for (const [y, h] of [[14.96, 1.46], [16.22, 1.07]]) {
        flank.panel(m.front, [1024, 528, 1024, 128], [i * 5.08, y, .01], 5.08, h);
      }
      flank.panel(m.front, [0, 528, 1024, 128], [i * 5.08, 17.05, .019], 5.08, .58);
    }
    flank.box(m.cream, [0, 17.59, -.55], [span - 1, .49, 2.18]);
    roof.add(m.roof, new THREE.BoxGeometry(18.5, .37, span).rotateZ(-sign * slope),
      [sign * width / 2, base + height / 2 + .33, 0]);
    for (let j = 0; j < 4; j++) {
      const truss = detail(m.front, [1360, 976, 320, 560], new THREE.PlaneGeometry(18.21, span / 4));
      roof.add(m.front, truss.rotateX(half).rotateZ(-sign * slope),
        [sign * width / 2, base + height / 2 + .112, span * (j - 1.5) / 4]);
    }
    for (let i = 0; i < 7; i++) {
      roof.add(m.wood, new THREE.BoxGeometry(18.23, .28, .31).rotateZ(-sign * slope),
        [sign * width / 2, base + height / 2 - .01, i * 2.354 - 7.07]);
    }
    for (let i = 1; i <= 6; i++) roof.box(m.wood, [i * sign * 2.49, 23.69 - .89 * i, 0], [.32, .42, span]);
    for (const axis of [6.82, 15.72]) {
      roof.box(m.cream, [axis * sign, 14.5, 0], [1.85, .71, span - .15]);
      roof.box(m.shadow, [axis * sign, 15.76, 0], [1.31, 1.84, span - .15]);
      roof.box(m.worn, [axis * sign, 16.77, 0], [1.63, .21, span - .15]);
    }
  }
  for (let i = -1; i <= 1; i++) {
    const z = i * 4.707;
    roof.box(m.wood, [0, 17.36, z], [31.72, .57, .59]);
    roof.box(m.wood, [0, 20.49, z], [.55, 5.87, .57]);
    for (const sign of sides) roof.add(m.wood, new THREE.BoxGeometry(8.53, .44, .43).rotateZ(sign * .423),
      [sign * 4.09, 19.21, z]);
  }
}

function atticBlock(w: Works) {
  const { m, b } = w;
  const f = face(w, [back + .04, 0, 0], half);
  f.box(m.brick, [0, 23.68, -5.08], [33.4, 10.68, 10.141]);
  f.box(m.worn, [0, 29.04, -5.09], [33.77, .341, 10.37]);
  f.box(m.cream, [0, 29.22, -5.09], [34.1, .17, 10.68]);
  for (let i = -2; i < 2; i++) {
    f.panel(m.front, [560, 1024, 576, 512], [(i + .5) * 8.35, 23.67, .014], 8.354, 10.689);
  }
  for (const side of sides) {
    const outer = face(w, [27.6, 0, 16.81 * side], side > 0 ? 0 : Math.PI);
    outer.box(m.brick, [0, 14.38, -.308], [11.38, 28.76, .54], 'connector flank');
    outer.panel(m.front, [0, 656, 560, 880], [0, 9.2, 0], 11.42, 18.4);
    outer.panel(m.front, [560, 656, 576, 368], [0, 23.59, 0], 11.42, 10.48);
    for (const y of [1.2, 18.4, 28.72]) outer.box(m.stone, [0, y, .055], [11.59, .34, .42]);
    pilaster(outer, 4.87 * side, .066, order);
    b.box(m.stone, [back, 16.12, 11.48 * side], [.88, 3.93, 10.54]);
    for (let j = -1; j <= 1; j++) f.panel(m.front, [1520, 656, 528, 232], [11.28 * side + j * 3.36, 15.85, .436], 3.32, 1.42);
  }
  rake(f, 21.96, 16.63, 5.76, .46);
}

export function portico(w: Works) {
  const { b, m } = w;
  const grey = m.front.clone(), rose = m.front.clone();
  for (const shaft of [grey, rose]) {
    shaft.roughness = .54;
    shaft.userData.finish = 'granite';
  }
  grey.color.set('#e6e0d8');
  rose.color.set('#ddb7a4');
  const width = 34.2;
  b.box(m.stone, [38.3, -.086, 0], [22.27, .196, width]);
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 3; j++) {
    const x = back + 2.85 + j * 4.56;
    const disc = (i + j) % 2 === 0;
    b.add(m.grey, (disc ? new THREE.CircleGeometry(1.52, 24) : new THREE.PlaneGeometry(3.06, 3.06)).rotateX(-half),
      [x, .014, i * 4.5]);
    b.add(m.relief, detail(m.relief, [1536, 1536, 512, 512], new THREE.PlaneGeometry(4.48, 4.53).rotateX(-half)),
      [x, .013, i * 4.5]);
  }
  doorway(w);
  const axis = face(w, [front, 0, 0], half);
  for (const sign of sides) {
    recess(w, sign);
    for (const x of [2.37, 6.82, 11.27, 15.72]) {
      column(axis, sign * x, 0, order, .743, x === 15.72 && sign < 0 ? rose : grey, true);
    }
    for (const x of [6.82, 15.72]) for (let j = 1; j <= 2; j++) {
      const replaced = x === 15.72 && sign < 0 && j === 2;
      column(axis, sign * x, -4.707 * j, order, .743, replaced ? grey : rose, true);
    }
  }
  atticBlock(w);
  entablature(w);
}
