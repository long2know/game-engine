import * as THREE from 'three';
import { barrel, half, sheet } from '../basilica-masonry';
import { plaque, relief, sides } from '../piazza-stone';
import {
  arch, brickwork, chord, clear, column, detail, face, laterizio, limestone, modillion, pilaster, portal, type Face, type Works,
} from './pantheon-stone';

const back = 33.25, front = 48.05, order = 14.15;
const opening = 4.45, doorHeight = 7.53, spring = 13.34;
const axes = [2.37, 6.82, 11.27, 15.72], aisle = [6.82, 15.72], bay = 4.707;
const { smoothstep } = THREE.MathUtils;

// Diffuse light from the square and the two open sides of the porch. Direct
// sun and moving shadows still come from the city's shared light pass.
function shelter(x: number, y: number, z: number) {
  const open = smoothstep(x, back, front);
  const side = smoothstep(Math.abs(z), 10.5, 17);
  const sky = .057 + .09 * smoothstep(x, portal + 1, back) + .13 * side + .79 * open ** 2;
  const cover = 1 - (.72 - .45 * open) * smoothstep(y, 3, 14.5);
  return sky * cover * (.53 + .47 * smoothstep(y, 0, 1.3));
}

function pavingLight(x: number, _: number, z: number) {
  let d = Infinity;
  for (const axis of axes) d = Math.min(d, Math.max(Math.abs(x - front), Math.abs(Math.abs(z) - axis)));
  for (const axis of aisle) for (let j = 1; j <= 2; j++) {
    d = Math.min(d, Math.max(Math.abs(x - front + j * bay), Math.abs(Math.abs(z) - axis)));
  }
  return shelter(x, 2, z) * (.27 + .73 * smoothstep(d, .78, 1.84));
}

function transom() {
  const grille = plaque('Pantheon / bronze transenna', 128, 128, c => {
    // Filter the bright marble seen between the ribs. Binary cutouts broke
    // into rows of bright, letter-like strokes at the scale of the square.
    c.fillStyle = 'rgba(24, 19, 15, .82)';
    c.fillRect(0, 0, 128, 128);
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
  grille.color.set('#967451');
  grille.side = THREE.DoubleSide;
  grille.alphaTest = 0;
  grille.transparent = grille.forceSinglePass = true;
  grille.depthWrite = false;
  return grille;
}

function doorway(w: Works) {
  const { m, b } = w;
  const f = face(w, [portal, 0, 0], half, shelter);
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
    f.box(m.cream, [0, y, .533], [width, height, depth]);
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
    for (let j = 0; j < 3; j++) f.box(j === 1 ? m.cream : m.yellow,
      [side * (3.31 + .145 * j), 5.55, 1.12 + .046 * j], [.152, 11.1, .18]);
    f.panel(m.relief, [608, 1024, 224, 512], [side * 4.635, 6.043, 1.118], 1.847, 8.181);
    f.box(m.pale, [side * 5.602, height * .5, 3.54], [.33, height, 5.37], 'entrance anta');
    const post = face(w, [portal + 3.599, 0, side * 5.443], side < 0 ? 0 : Math.PI, shelter);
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
    const wall = face(w, [portal - passage / 2, 0, side * clear], side < 0 ? 0 : Math.PI, shelter);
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
  const f = face(w, [back, 0, centre * side], half, shelter);
  f.box(m.stone, [0, 8.95, -7.49], [11.216, 17.9, 9.01], 'porch wing');
  for (const end of sides) {
    const width = end * side > 0 ? 2.67 : 2.4;
    f.box(m.stone, [end * (r + width / 2), 8.95, -1.5], [width, 17.9, 3], 'pronaos pier');
    pilaster(f, end * 4.45, .14, order);
    f.box(m.stone, [end * 4.45, .37, .41], [1.82, .74, 1.16], 'anta');
  }
  f.box(m.stone, [0, 14.83, -1.5], [2 * r, 6.32, 3]);
  f.add(m.worn, sheet(20, 3, (u, v) => [-r * Math.cos(Math.PI * u), v * y, -r * Math.sin(Math.PI * u)]));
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
      [-.237, .335, .019, depth - .1, f.w.m.shadow],
      [0, .31, .08, depth, f.w.m.cream], [.154, .097, .18, depth, f.w.m.shadow],
      [.245, .14, .22, depth, f.w.m.stone],
      [.44, .24, .33, depth + .19, f.w.m.pale],
    ] as const) {
      f.add(m, new THREE.BoxGeometry(run + .33, h, d).rotateZ(-side * rise), [side * width * .5, y + height / 2 + dy, z]);
    }
    for (let j = -1; j <= 1; j++) {
      const length = (run + .1) / 3, shift = j * length;
      const frieze = detail(f.w.m.front, [50, 528, 864, 128], new THREE.PlaneGeometry(length, .545));
      f.add(f.w.m.front, frieze.rotateZ(-side * rise), [side * (width / 2 + shift * Math.cos(rise)),
        y + height / 2 - .165 - shift * Math.sin(rise), .09 + depth * .5]);
    }
  }
}

function brackets(f: Face, count: number, span: number) {
  const { front } = f.w.m;
  const centres = [104, 212, 315, 423, 533, 640, 747, 860, 969];
  const block = modillion(.326, .309, .58);
  for (let i = 0; i < count; i++) {
    const crop = centres[i % centres.length];
    f.add(front, detail(front, [crop - 16, 541, 32, 36], block.clone(), (_, v) => .87 + .36 * v),
      [(i + .5 - count / 2) * span / count, 17.126, .273]);
  }
}

function architrave(f: Face) {
  const { m } = f.w;
  // Trace the ledges between the two inscriptions in plate coordinates:
  // the lettering must remain registered as each fascia steps forward.
  const ledges = [[526, .11], [521, .133], [516, .028], [506, .028], [502, .095], [498, .095],
    [494, .051], [486, .051], [481, .105], [479, .171], [473, .171], [468, .054],
    [464, .045], [411, .045], [405, .045], [402, .113], [398, .182], [386, .182]];
  const fascia = sheet(1, ledges.length - 1, (u, v) => {
    const [line, depth] = ledges[Math.round(v * (ledges.length - 1))];
    return [33.59 * (u - .5), 14.21 + 2.5 * (526 - line) / 140, depth];
  });
  const uv = fascia.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, (526 - ledges[Math.floor(i / 2)][0]) / 140);
  f.add(m.front, detail(m.front, [0, 384, 2048, 144], fascia, (_, v) => 1.33 - .75 * v ** 8, limestone));
  f.box(m.stone, [0, 15.71, -.982], [33.56, 3.13, 1.947]);
  f.box(m.worn, [0, 14.25, -.747], [33.76, .2, 1.51]);
  f.box(m.pale, [0, 14.19, -.67], [33.76, .08, 1.51]);
  f.box(m.pale, [0, 16.73, -.53], [33.88, .155, 1.46]);
  f.box(m.shadow, [0, 17.35, -.47], [34.39, .18, 2.1]);
  f.box(m.pale, [0, 17.57, -.47], [34.45, .32, 2.11]);
  f.box(m.pale, [0, 17.79, -.43], [34.7, .174, 2.27]);
  for (let i = -2; i <= 2; i++) {
    const gap = new THREE.PlaneGeometry(6.752, .57);
    f.add(m.front, detail(m.front, [50, 528, 970, 128], gap, (_, v) => .63 - .44 * v), [6.752 * i, 17.074, .06]);
    f.add(m.front, detail(m.front, [1024, 599, 1024, 57], new THREE.PlaneGeometry(6.89, .295),
      undefined, limestone), [6.89 * i, 17.561, .594]);
  }
  brackets(f, 45, 33.76);
}

function tympanum(f: Face, base: number, width: number, height: number) {
  const { front } = f.w.m, joints = [0, .085, .354, .548, .786, 1];
  for (let i = 1; i < joints.length; i++) {
    const slab = sheet(10, 1, (u, v) => {
      const h = joints[i - 1] + v * (joints[i] - joints[i - 1] - .002);
      return [(2 * u - 1) * width * (1 - h), base + height * h, .138 + .019 * Math.sin(i * 4)];
    });
    const p = slab.getAttribute('position'), uv = slab.getAttribute('uv');
    for (let j = 0; j < uv.count; j++) uv.setXY(j, .5 + p.getX(j) / (2 * width), (p.getY(j) - base) / height);
    f.add(front, detail(front, [0, 0, 2048, 384], slab, (u, v) =>
      .49 + .73 * smoothstep(1 - v - Math.abs(2 * u - 1), 0, .18) + .047 * Math.sin(i * 4), limestone));
  }
}

function entablature(w: Works) {
  const { b, m } = w;
  const f = face(w, [front + .88, 0, 0], half);
  const width = 17.04, height = 6.09, base = 17.84;
  architrave(f);
  relief(b, m.worn, f.toWorld(0, base - .075, -1.25), [[-width, 0], [width, 0], [0, height]], 1.35, half);
  tympanum(f, base, width, height);
  rake(f, base + .1, width + .16, height, .71);
  const span = front - back + 1.32, middle = (front + back) / 2;
  const roof = face(w, [middle, 0, 0], half, shelter), slope = Math.atan2(height, width);
  for (const sign of sides) {
    const flank = face(w, [middle, 0, 16.67 * sign], sign > 0 ? 0 : Math.PI);
    flank.box(m.stone, [0, 15.76, -.911], [span - 1, 3.22, 1.8]);
    for (let i = -1; i <= 1; i++) {
      for (const [y, h, z] of [[14.96, 1.46, .015], [16.22, 1.07, .063]]) {
        flank.add(m.front, detail(m.front, [1024, 528, 1024, 128], new THREE.PlaneGeometry(5.08, h),
          undefined, limestone), [i * 5.08, y, z]);
      }
      flank.add(m.front, detail(m.front, [50, 528, 752, 128], new THREE.PlaneGeometry(5.08, .58),
        (_, v) => .63 - .44 * v), [i * 5.08, 17.05, .019]);
    }
    flank.box(m.shadow, [0, 17.35, -.47], [span - 1, .18, 2.1]);
    flank.box(m.pale, [0, 17.625, -.55], [span - 1, .42, 2.18]);
    if (w.s.high) brackets(flank, 21, 15.24);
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
    for (const axis of aisle) {
      roof.box(m.cream, [axis * sign, 14.5, 0], [1.85, .71, span - .15]);
      roof.box(m.shadow, [axis * sign, 15.76, 0], [1.31, 1.84, span - .15]);
      roof.box(m.worn, [axis * sign, 16.77, 0], [1.63, .21, span - .15]);
    }
  }
  for (let i = -1; i <= 1; i++) {
    const z = i * bay;
    roof.box(m.wood, [0, 17.36, z], [31.72, .57, .59]);
    roof.box(m.wood, [0, 20.49, z], [.55, 5.87, .57]);
    for (const sign of sides) roof.add(m.wood, new THREE.BoxGeometry(8.53, .44, .43).rotateZ(sign * .423),
      [sign * 4.09, 19.21, z]);
  }
}

function atticBlock(w: Works) {
  const { m, b } = w;
  const f = face(w, [back + .04, 0, 0], half);
  const soffit = face(w, [back + .04, 0, 0], half, shelter);
  f.box(m.brick, [0, 23.68, -5.08], [33.4, 10.68, 10.141]);
  f.box(m.shadow, [0, 28.857, -5.09], [33.68, .154, 10.303]);
  f.box(m.worn, [0, 29.04, -5.09], [33.77, .341, 10.37]);
  f.box(m.pale, [0, 29.22, -5.09], [34.1, .17, 10.68]);
  for (let i = -2; i < 2; i++) {
    f.add(m.front, detail(m.front, [560, 1024, 576, 512], new THREE.PlaneGeometry(8.354, 10.689),
      undefined, laterizio), [(i + .5) * 8.35, 23.67, .014]);
  }
  for (const side of sides) {
    const outer = face(w, [27.6, 0, 16.81 * side], side > 0 ? 0 : Math.PI);
    outer.box(m.brick, [0, 14.38, -.308], [11.38, 28.76, .54], 'connector flank');
    // The lower porch wing reaches 16.878 m, beyond the attic's 16.81 m face.
    outer.add(m.front, brickwork(m.front, false, side, (u, v) => [(u - .5) * 11.42, 18.4 * v, .085]));
    outer.add(m.front, brickwork(m.front, true, side, (u, v, depth) =>
      [(u - .5) * 11.42, 18.35 + 10.48 * v, -Math.min(.029, depth)]));
    for (const y of [1.2, 18.4, 28.72]) outer.box(m.stone, [0, y, .055], [11.59, .34, .42]);
    pilaster(outer, 4.87 * side, .066, order);
    b.box(m.shadow, [back, 16.12, 11.48 * side], [.88, 3.93, 10.54]);
    for (let j = -1; j <= 1; j++)
      soffit.panel(m.front, [1520, 656, 528, 232], [11.28 * side + j * 3.36, 15.85, .436], 3.32, 1.42);
  }
  rake(f, 21.96, 16.63, 5.76, .46);
}

export function portico(w: Works) {
  const { m } = w;
  const grey = new THREE.Color('#e8edf3'), rose = new THREE.Color('#d6b6a9');
  const width = 34.2, floor = face(w, [0, 0, 0], 0, pavingLight);
  floor.box(m.stone, [38.3, -.086, 0], [22.27, .196, width]);
  floor.add(m.stone, new THREE.PlaneGeometry(1.975, width, 3, 36).rotateX(-half), [48.4475, .013, 0]);
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 3; j++) {
    const x = back + 2.85 + j * 4.56;
    const disc = (i + j) % 2 === 0;
    floor.add(m.grey, (disc ? new THREE.CircleGeometry(1.52, 24) : new THREE.PlaneGeometry(3.06, 3.06, 2, 2)).rotateX(-half),
      [x, .014, i * 4.5]);
    floor.add(m.relief, detail(m.relief, [1536, 1536, 512, 512], new THREE.PlaneGeometry(4.48, 4.53, 3, 3).rotateX(-half)),
      [x, .013, i * 4.5]);
  }
  doorway(w);
  const axis = face(w, [front, 0, 0], half, shelter);
  for (const sign of sides) {
    recess(w, sign);
    for (const x of axes) column(axis, sign * x, 0, order, .743, grey);
    for (const x of aisle) for (let j = 1; j <= 2; j++) {
      column(axis, sign * x, -bay * j, order, .743, x === 15.72 ? grey : rose);
    }
  }
  atticBlock(w);
  entablature(w);
}
