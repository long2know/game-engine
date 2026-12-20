import * as THREE from 'three';

const { PI, sin, cos, abs } = Math;
const { lerp, clamp } = THREE.MathUtils;
const turn = 2 * PI;

// Bind pose in yards, with the pelvis at the origin and the arms hanging.
export const joints: THREE.Vector3[] = [];
function pivot(x: number, y: number, z: number) {
  return joints.push(new THREE.Vector3(x, y, z)) - 1;
}
export const pelvis = pivot(0, 0, 0), torso = pivot(0, 0, 0), head = pivot(.04, .837, 0);
export const limbs = [-1, 1].map(s => ({
  s, thigh: pivot(0, 0, s * .111), shin: pivot(0, -.507, s * .111), foot: pivot(0, -.995, s * .111),
  arm: pivot(0, .575, s * .253), forearm: pivot(0, .219, s * .253), hand: pivot(0, -.083, s * .253),
}));

// Harbor, Mesa, surface roughness. The last three dyes are personalized per athlete.
export const dyes = {
  shirt: [0x083854, 0xfffefa, .84], yoke: [0x064e64, 0xf5f5ef, .8], shade: [0x041c37, 0x841d26, .81],
  stripe: [0x0de2cc, 0xec3520, .68], edge: [0xffbf41, 0x981624, .64], trim: [0xf8ffff, 0xe62f19, .7],
  pants: [0xdae6ea, 0xd82a1b, .74], piping: [0x073454, 0xfffaf3, .7], sock: [0x062a47, 0xfffcf6, .89],
  boot: [0x102337, 0xc42419, .48], glove: [0x12cbbb, 0xf5f5ef, .55], palm: [0xe9feff, 0xe33322, .67],
  shell: [0x034357, 0xe72f17, .24], crest: [0x0ee1d2, 0xfffaf0, .29], cage: [0xe3f8fa, 0x4c151e, .34],
  visor: [0x103b55, 0x232836, .14], white: [0xf3f6f5, 0xf3f6f5, .6], chrome: [0xc1ccd2, 0xc1ccd2, .28],
  dark: [0x101623, 0x101623, .62], skin: [0, 0, .62], left: [0, 0, .66], right: [0, 0, .66],
};
export const inks = Object.keys(dyes) as (keyof typeof dyes)[];
type Dye = keyof typeof dyes;
type Point = [x: number, y: number, z: number];
type Sample = [...Point, shade?: number, u?: number, v?: number];
type Ring = [height: number, depth: number, width: number, x?: number, z?: number, shade?: number];
type Bind = number | [bone: number, other: number, from: number, to: number];

export function athleteGeometry(low: boolean) {
  const vertices: number[] = [], weights: number[] = [], finish: number[] = [], faces: number[] = [];
  const n = low ? 8 : 14;

  // Only seams need two influences. Everything else, including the entire
  // helmet and its hardware, can use a single rigid transform.
  function grid(bind: Bind, dye: Dye, cols: number, rows: number,
    sample: (u: number, v: number, j: number) => Sample, wrap = true, print = 0) {
    const [bone, other, from, to] = typeof bind === 'number' ? [bind, bind, 0, 1] : bind;
    const at = joints[bone], start = vertices.length / 3, ink = inks.indexOf(dye);
    const width = wrap ? cols : cols + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < width; i++) {
      const [x, y, z, light = 1, u = 0, v = 0] = sample(i / cols, j / rows, j);
      vertices.push(x + at.x, y + at.y, z + at.z);
      weights.push(bone, other, bone === other ? 0 : clamp((y - from) / (to - from), 0, 1), print);
      finish.push(ink, light, u, v);
      if (j < rows && i < cols) {
        const a = start + j * width + i, b = i + 1 === width ? a - i : a + 1;
        faces.push(a, a + width, b, b, a + width, b + width);
      }
    }
  }

  function loft(bind: Bind, dye: Dye, rings: Ring[], sides = n, angle = 0, span = turn) {
    grid(bind, dye, sides, rings.length - 1, (u, _v, j) => {
      const [y, d, w, x = 0, z = 0, light] = rings[j], a = angle + span * u;
      return [x + d * cos(a), y, z + w * sin(a), light];
    }, span === turn);
  }

  function oval(bind: Bind, dye: Dye, [x, y, z]: Point, d: number, h: number, w: number, sides = 8) {
    grid(bind, dye, sides, Math.ceil(sides * .57), (u, v) => {
      const r = sin(PI * v);
      return [x + d * r * cos(turn * u), y - h * cos(PI * v), z + w * r * sin(turn * u), .77 + .23 * v];
    });
  }

  function cord(bind: Bind, dye: Dye, radius: number, path: Point[], sides = low ? 4 : 6) {
    const tangent = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    grid(bind, dye, sides, path.length - 1, (u, _v, j) => {
      if (!u) {
        tangent.fromArray(path[Math.min(j + 1, path.length - 1)])
          .sub(b.fromArray(path[Math.max(0, j - 1)])).normalize();
        if (!j) abs(tangent.y) > .9 ? a.set(1, 0, 0) : a.set(0, 1, 0);
        a.projectOnPlane(tangent).normalize();
        b.crossVectors(a, tangent);
      }
      const [x, y, z] = path[j], c = radius * cos(u * turn), s = radius * sin(u * turn);
      return [x + c * a.x + s * b.x, y + c * a.y + s * b.y, z + c * a.z + s * b.z];
    });
  }

  // A wide, flattened chest plate tapers into the tucked fabric at the belt.
  const shirt: Bind = [torso, pelvis, .23, .04];
  const panels: Ring[] = [
    [.063, .144, .189, 0, 0, .54], [.124, .16, .202], [.193, .15, .199, 0, 0, .82],
    [.32, .17, .226, .005], [.475, .193, .27, .008], [.556, .193, .29],
    [.62, .168, .29, -.01], [.667, .118, .202, -.013], [.682, .076, .086, -.005, 0, .55],
  ];
  function round(x: number) { return Math.sign(x) * abs(x) ** .72; }
  for (const side of [-1, 1]) {
    grid(shirt, 'shirt', low ? 8 : 14, panels.length - 1, (u, _v, j) => {
      const [y, d, w, dx = 0, , light = 1] = panels[j], a = (u - .5) * PI;
      const x = side * d * round(cos(a)), z = side * w * round(sin(a));
      return [x + dx, y, z, light * (1 - .29 * abs(sin(a)) ** 5),
        clamp(.5 - side * z / .438, 0, 1), clamp((y - .128) / .435, 0, 1)];
    }, false, 1);
    grid(shirt, 'yoke', 4, 5, (u, v, j) => {
      const [y, d, w, dx = 0] = panels[j], a = side * PI / 2 + (u - .5) * (.51 + .23 * v);
      return [dx + d * round(cos(a)), y, (w + .004) * round(sin(a)), .84 - .36 * v];
    }, false);
    if (!low) {
      cord(torso, 'stripe', .007, [[.13, .573, side * .225], [.095, .635, side * .182],
        [.017, .664, side * .158], [-.103, .648, side * .162], [-.156, .603, side * .211]]);
    }
  }
  loft(torso, 'shade', [[.611, .132, .135], [.665, .126, .12], [.694, .103, .11]]);
  loft([torso, head, .67, .787], 'skin', [[.66, .106, .101, 0, 0, .46], [.729, .087, .087, .018, 0, .63],
    [.807, .095, .091, .032, 0, .42]]);
  cord(torso, 'stripe', .017, [[.03, .674, -.126], [.134, .639, -.085], [.184, .582, 0],
    [.134, .639, .085], [.03, .674, .126]]);
  oval(torso, 'edge', [.19, .582, 0], .009, .02, .018, 5);
  loft(pelvis, 'pants', [[-.138, 0, 0, -.035, 0, .49], [-.127, .064, .146, -.035, 0, .54], [-.068, .158, .219, -.023, 0, .82],
    [.025, .172, .222, -.009], [.09, .15, .197]]);
  loft(pelvis, 'shade', [[.052, .17, .224], [.095, .162, .209]]);
  oval(pelvis, 'chrome', [.166, .074, 0], .012, .022, .039, 6);

  for (const { s, thigh, shin, foot, arm, forearm, hand } of limbs) {
    const leg: Bind = [thigh, shin, -.415, -.546];
    const pants: Ring[] = [
      [-.574, .082, .083, .002, 0, .68], [-.548, .096, .09, .008], [-.502, .112, .099, .018],
      [-.446, .103, .101, .018], [-.39, .094, .098, .013, 0, .76], [-.28, .122, .111, .024],
      [-.149, .145, .119, .008], [-.056, .151, .118, -.01, 0, .86], [.046, .118, .102, -.013, 0, .78],
    ];
    loft(leg, 'pants', pants);
    loft(thigh, 'pants', [pants[pants.length - 1], [.089, .01, .01, -.013, 0, .73]]);
    const outside = s * PI / 2;
    loft(leg, 'piping', pants.map(([y, d, w, x]) => [y, d, w + .003, x]), 3, outside - .32, .64);
    loft(leg, 'edge', pants.map(([y, d, w, x]) => [y, d, w + .005, x]), 1, outside - .065, .13);
    loft(shin, 'sock', [[-.505, .052, .05], [-.394, .054, .056], [-.281, .073, .067, -.011],
      [-.188, .087, .078, -.014], [-.104, .079, .076, -.006], [-.02, .064, .065, 0, 0, .45]]);
    loft(shin, 'stripe', [[-.217, .089, .08, -.014], [-.172, .089, .081, -.013]]);
    loft(shin, 'edge', [[-.167, .088, .081, -.013], [-.149, .087, .08, -.012]]);
    loft(shin, 'white', [[-.475, .06, .057], [-.406, .056, .057]]);

    loft(foot, 'dark', [[-.103, 0, 0, .063], [-.102, .132, .057, .063], [-.09, .158, .077, .067], [-.073, .164, .079, .067]]);
    loft(foot, 'boot', [[-.075, .165, .08, .067], [-.044, .166, .08, .066], [-.012, .141, .074, .043],
      [.024, .093, .072, .004], [.055, .064, .06, -.012, 0, .72], [.046, .033, .03, 0, 0, .48]]);
    cord(foot, 'trim', .01, [[-.065, -.018, s * .048], [.031, -.046, s * .079], [.158, -.047, s * .063]]);
    if (!low) {
      for (let i = 0; i < 3; i++) {
        const x = .075 + i * .026, y = .015 - i * .01;
        cord(foot, 'white', .005, [[x, y - .009, -.036], [x, y, 0], [x, y - .009, .036]], 4);
      }
      for (const dx of [-.032, .109, .178]) for (const dz of [-.039, .039]) {
        loft(foot, 'chrome', [[-.11, .011, .01, dx, dz], [-.087, .016, .013, dx, dz]], 5);
      }
    }

    const armSkin = s < 0 ? 'left' : 'right';
    loft([arm, forearm, -.288, -.413], armSkin, [[-.667, .049, .046], [-.593, .052, .048],
      [-.508, .065, .06, .004], [-.433, .077, .071], [-.39, .075, .07, 0, 0, .93],
      [-.354, .081, .067, -.005, 0, .83], [-.301, .075, .076, .005], [-.218, .097, .086, .01],
      [-.148, .092, .089, .009, 0, .61], [-.088, .089, .087, 0, 0, .5]]);
    const pad: Bind = [arm, torso, -.135, .045];
    loft(pad, 'yoke', [[-.212, .098, .093, 0, 0, .56], [-.153, .115, .105], [-.058, .146, .134],
      [.025, .154, .138, -.008], [.083, .126, .114, -.008, -.016 * s],
      [.105, .083, .079, -.011, -.036 * s], [.112, 0, 0, -.01, -.046 * s]]);
    loft(pad, 'stripe', [[-.176, .111, .103], [-.129, .127, .117]]);
    loft(pad, 'edge', [[-.201, .104, .098], [-.182, .111, .102]]);
    const shoulder: Ring[] = [[-.108, .137, .126], [-.058, .151, .139],
      [.025, .159, .143, -.008], [.075, .137, .123, -.008, -.012 * s]];
    grid(pad, 'yoke', low ? 4 : 8, shoulder.length - 1, (u, _v, j) => {
      const a = outside + (u - .5) * 1.41, [y, d, w, x = 0, z = 0] = shoulder[j];
      return [x + d * cos(a), y, z + w * sin(a), 1, 1 - u, (y + .108) / .216];
    }, false, 1);
    loft(forearm, 'white', [[-.286, .054, .052], [-.232, .056, .054]]);
    loft(forearm, 'shade', [[-.305, .054, .053], [-.281, .054, .052]]);
    loft(hand, 'glove', [[-.127, .056, .033, .007], [-.094, .066, .04, .006],
      [-.048, .059, .042], [.009, .049, .045]]);
    oval(hand, 'palm', [.055, -.074, -.023 * s], .024, .052, .026, low ? 5 : 8);
    if (low) {
      oval(hand, 'palm', [.002, -.126, -.013 * s], .059, .038, .04, 6);
    } else {
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * .027, y = -.159 - .017 * sin(i);
        loft(hand, 'palm', [[y, .007, .008, x, -.031 * s], [y + .009, .014, .015, x, -.023 * s],
          [-.132, .015, .023, x, -.005 * s], [-.107, .016, .025, x]], 6);
      }
      cord(hand, 'trim', .006, [[-.035, -.059, s * .032], [.009, -.08, s * .044], [.04, -.067, s * .033]]);
    }
  }

  // The shell stops at the brow. Separate ear flaps leave an actual face
  // opening behind the visor, cage, cheek straps and chin cup.
  const shell = low ? 14 : 24;
  grid(head, 'shell', shell, low ? 4 : 7, (u, v) => {
    const a = turn * u, b = v * PI / 2;
    return [.168 * cos(a) * cos(b) - .009, .043 + .131 * sin(b), .145 * sin(a) * cos(b)];
  });
  grid(head, 'shell', shell, 3, (u, v) => {
    const a = .88 + (turn - 1.76) * u, bottom = -.072 - .053 * sin(a) ** 2;
    return [(.14 + .028 * v) * cos(a) - .009, lerp(bottom, .043, v),
      (.133 + .012 * v) * sin(a), .61 + .39 * v];
  }, false);
  for (const [half, dye] of [[.03, 'edge'], [.02, 'crest']] as const) {
    grid(head, dye, low ? 10 : 18, 2, (u, v) => {
      const z = (1 - v * 2) * half, r = Math.sqrt(1 - (z / .145) ** 2) + (dye === 'crest' ? .024 : .01);
      return [.168 * cos(PI * u) * r - .009, .043 + .131 * sin(PI * u) * r, z];
    }, false);
    grid(head, dye, 2, 1, (u, v) => {
      const z = (1 - u * 2) * half, r = Math.sqrt(1 - (z / .145) ** 2) + (dye === 'crest' ? .024 : .01);
      return [-.009 - (.142 + .026 * v) * r, -.064 + .107 * v, z];
    }, false);
  }
  loft(head, 'skin', [[-.141, .041, .041, .064, 0, .51], [-.12, .09, .071, .043, 0, .72],
    [-.076, .113, .092, .023], [-.02, .127, .1, .015, 0, .68], [.058, .13, .11, .011, 0, .51]]);
  grid(head, 'visor', low ? 8 : 14, 3, (u, v, j) => {
    const a = (u - .5) * 2.07;
    return [.168 * cos(a), -.039 + .089 * v + .011 * a * a, .136 * sin(a), [.25, .45, 1.65, .35][j]];
  }, false);
  loft(head, 'white', [[.034, .173, .146, -.007], [.058, .172, .146, -.007]], 6, -.37, .74);
  oval(head, 'white', [.115, -.122, 0], .039, .032, .072, low ? 6 : 10);
  if (!low) {
    oval(head, 'skin', [.141, -.046, 0], .019, .027, .021);
    oval(head, 'dark', [.137, -.083, 0], .006, .006, .032);
    loft(head, 'white', [[-.075, .149, .136, -.009], [-.049, .158, .141, -.009]], 7, PI - .55, 1.1);
  }
  for (const s of [-1, 1]) {
    grid(head, 'shell', low ? 5 : 10, 4, (u, v) => {
      const a = s * PI / 2 + (u - .5) * 1.22, y = -.047 + .158 * v;
      const r = y < .043 ? 1 + (y - .043) * .54 : Math.sqrt(1 - ((y - .043) / .131) ** 2);
      return [.17 * cos(a) * r - .009, y, .149 * sin(a) * r, 1, .5 + s * (.5 - u), v];
    }, false, 2);
    oval(head, 'dark', [-.006, -.068, .136 * s], .02, .021, .005, low ? 5 : 9);
    cord(head, 'white', .01, [[.029, -.063, s * .136], [.083, -.107, s * .109], [.117, -.132, s * .055]]);
    cord(head, 'cage', .008, [[.071, .025, s * .122], [.117, .007, s * .133],
      [.148, -.044, s * .121], [.152, -.116, s * .091]]);
    cord(head, 'cage', .007, [[.213, -.048, s * .059], [.21, -.12, s * .054]]);
    if (!low) {
      oval(head, 'chrome', [.078, .022, s * .124], .014, .015, .011);
      oval(head, 'chrome', [.029, -.065, s * .135], .009, .009, .006, 6);
      cord(head, 'cage', .006, [[.041, -.084, s * .131], [.145, -.08, s * .119], [.202, -.079, s * .077]]);
      cord(head, 'dark', .005, [[-.074, .144, s * .057], [-.042, .162, s * .058]], 4);
    }
  }
  for (const y of [-.048, -.117]) {
    const bar: Point[] = [];
    for (let i = -4; i <= 4; i++) {
      const a = i * .33;
      bar.push([.066 + .159 * cos(a) + .086 * y, y + .007 * sin(a) ** 2, (.144 + y * .16) * sin(a)]);
    }
    cord(head, 'cage', .008, bar);
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('binding', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setAttribute('fabric', new THREE.Float32BufferAttribute(finish, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}
