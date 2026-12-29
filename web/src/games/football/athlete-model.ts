import * as THREE from 'three';
import { portrait } from './athlete-head';
import { inks, type Dye } from './athlete-kit';
import type { AthleteMode, UniformStyle } from './players';

const { PI, sin, cos, abs } = Math;
const { clamp, smoothstep } = THREE.MathUtils;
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
export const crown = pivot(.04, .895, 0), accessory = pivot(.04, .837, 0);

export type Point = [x: number, y: number, z: number];
type Sample = [...Point, shade?: number, u?: number, v?: number];
export type Ring = [height: number, depth: number, width: number, x?: number, z?: number, shade?: number];
type Bind = number | [bone: number, other: number, from: number, to: number];

function pattern(low: boolean) {
  const vertices: number[] = [], weights: number[] = [], finish: number[] = [], faces: number[] = [];
  const n = low ? 8 : 14;

  // Only seams need two influences. Everything else, including the entire
  // helmet and its hardware, can use a single rigid transform.
  // Transfer slots: team number, crest, portrait, or number in white on shorts.
  function grid(bind: Bind, dye: Dye, cols: number, rows: number,
    sample: (u: number, v: number, j: number) => Sample, wrap = true, print = 0) {
    const [bone, other, from, to] = typeof bind === 'number' ? [bind, bind, 0, 1] : bind;
    const at = joints[bone], start = vertices.length / 3, ink = inks.indexOf(dye);
    const width = wrap ? cols : cols + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < width; i++) {
      const [x, y, z, light = 1, u = 0, v = 0] = sample(i / cols, j / rows, j);
      vertices.push(x + at.x, y + at.y, z + at.z);
      const mix = bone === other ? 0 : clamp((y - from) / (to - from), 0, 1);
      if (mix === 1) weights.push(other, other, 0, print);
      else weights.push(bone, other, mix, print);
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

  function finishMesh() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('binding', new THREE.Float32BufferAttribute(weights, 4));
    geometry.setAttribute('fabric', new THREE.Float32BufferAttribute(finish, 4));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    geometry.instanceCount = 0;
    return geometry;
  }
  return { low, n, grid, loft, oval, cord, finishMesh };
}
export type Pattern = ReturnType<typeof pattern>;

// A compressed seam has a bright roll and a tighter hollow immediately
// below it. Bake both relief and occlusion into the cut, not a noise map.
function fold(distance: number, width: number) {
  const u = distance / width;
  return Math.exp(-u * u) - .81 * Math.exp(-1.42 * (u + 1.19) ** 2);
}

export function athleteGeometry(low: boolean, mode: AthleteMode, sport: UniformStyle = mode) {
  const soccer = mode === 'soccer', basketball = mode === 'basketball', unpadded = mode !== 'football';
  const baseball = sport === 'baseball', beach = sport === 'volleyball';
  const trousers = baseball || sport === 'hockey' || !unpadded;
  const build = pattern(low);
  const { n, grid, loft, oval, cord } = build;
  const shirt: Bind = [torso, pelvis, .245, .065];
  const panels: Ring[] = [
    soccer ? [.014, .152, .194, -.009, 0, .49] : [.058, .143, .187, 0, 0, .49],
    soccer ? [.023, .171, .212, -.009, 0, .79] : [.089, .157, .199, 0, 0, .79],
    [.109, .166, .209], [.141, .156, .201, 0, 0, .94], [.174, .159, .203], [.2, .154, .199],
    [.245, .158, .205], [.283, .162, .218], [.323, .17, .226, .005], [.384, .179, .242, .004],
    [.436, .189, .259, .007], [.476, .193, .27, .008], [.527, .196, .286, .005], [.574, .188, .29],
    [.617, .169, .281, -.008], [.646, .144, .249, -.012], [.667, .118, .202, -.013],
    [.682, .076, .086, -.005, 0, .55],
  ];
  function round(x: number) { return Math.sign(x) * abs(x) ** .76; }
  function jersey(a: number, j: number, seam = 0): Sample {
    const [y, d, w, dx = 0, , light = 1] = panels[j], side = sin(a), front = cos(a);
    const pad = unpadded ? clamp((y - .28) * 3, 0, 1) : 0;
    const shoulder = pad * clamp((y - .53) * 8.2, 0, 1) * side ** 2;
    const crease = fold(y - .125 - .023 * side - .013 * front, .021)
      + .81 * fold(y - .18 + .032 * side * front, .025) + .69 * fold(y - .244 - .054 * side, .029)
      + .58 * fold(y - .325 - .12 * side * side + .049 * side * front, .043)
      + side * side * (.82 * fold(y - .318 + .099 * side * front, .035) + .58 * fold(y - .408 - .12 * front, .041));
    const lift = .008 * crease + seam, ease = soccer && y < .245 ? .021 * (1 - y / .245) : 0;
    const x = dx + round(front) * (d - .017 * pad + lift + ease);
    const z = round(side) * (w - .019 * pad + lift + ease);
    const underarm = side * side * smoothstep(y, .236, .414) * (1 - smoothstep(y, .48, .644));
    const neck = smoothstep(y, .487, .66) * (1 - smoothstep(abs(side), .19, .68));
    const ao = light * (1 + .21 * crease) * (1 - .3 * abs(side) ** 5 - .26 * underarm - .33 * neck);
    return [x, y - .035 * shoulder, z, ao];
  }
  const stations = low ? [0, 1, 2, 4, 6, 8, 10, 11, 13, 14, 16, 17] : panels.map((_, i) => i);
  // Narrow the front and back panels over each deltoid. Skin and piping
  // share the curved edge so that a raised arm can't pull the jersey up.
  const armhole = basketball ? stations.map(i => {
    const y = panels[i][0];
    return .94 * smoothstep(y, .33, .535) * (1 - smoothstep(y, .59, .682));
  }) : null;
  for (const side of [-1, 1]) {
    const small = unpadded && side > 0;
    grid(shirt, 'shirt', low ? 8 : 16, stations.length - 1, (u, _v, j) => {
      const a = (u - .5 * side) * PI + (armhole ? (1 - 2 * u) * armhole[j] : 0);
      const [x, y, z, light] = jersey(a, stations[j]);
      return [x, y, z, light, .5 - side * z / (small ? (basketball ? .358 : .307) : .42),
        small ? (y - .166) / (basketball ? .4 : .343) : (y - .127) / .437];
    }, false, 1);
    const seam = armhole ? stations.indexOf(8) : low ? 8 : 12;
    grid(shirt, unpadded ? 'shade' : 'yoke', low ? 2 : 4, seam, (u, v, j) =>
      jersey(side * PI / 2 + (u - .5) * (.42 + .22 * v), stations[j], .005), false);
    if (armhole) {
      const rows = stations.length - seam - 1;
      grid(torso, 'skin', low ? 4 : 8, rows, (u, _v, j) =>
        jersey(side * PI / 2 + (2 * u - 1) * armhole[seam + j], stations[seam + j]), false);
      for (const edge of [-1, 1]) grid(torso, 'stripe', 1, rows, (u, _v, j) =>
        jersey(side * PI / 2 + edge * armhole[seam + j] + .107 * (u - .5), stations[seam + j], .007), false);
      grid(shirt, 'edge', 1, seam, (u, v, j) =>
        jersey(side * (PI / 2 - .21 - .11 * v) + .062 * (u - .5), stations[j], .009), false);
      continue;
    }
    if (!low) {
      grid(shirt, 'stripe', 1, 12, (u, v, j) =>
        jersey(side * (PI / 2 - .21 - .11 * v) + .039 * (u - .5), j, .008), false);
      if (!soccer) cord(torso, 'stripe', .006, [[.129, .579, side * .194], [.088, .634, side * .164],
        [.017, .668, side * .151], [-.103, .646, side * .14], [-.154, .587, side * .19]]);
    }
  }
  if (!basketball) loft(torso, 'shade', [[.643, .115, .116], [.665, .125, .122], [.689, .101, .106]]);
  if (sport === 'rugby' || sport === 'hockey' || sport === 'lacrosse') {
    for (const [band, dye] of [[3, 'stripe'], [4, 'edge']] as const) {
      grid(shirt, dye, n, 1, (u, _v, j) => jersey(u * turn, band + j, .006));
    }
  }
  loft([torso, head, .67, .787], 'skin', [[.654, .104, .098, 0, 0, .46],
    [.719, unpadded ? .073 : .088, unpadded ? .069 : .085, .008, 0, .77],
    [.803, .078, .074, .017, 0, .57]]);
  if (basketball) {
    const neck = [.03, .355, .51, .765, 1.14];
    grid(torso, 'skin', n, 4, (u, _v, j) => jersey((2 * u - 1) * neck[j], j + 13, .005), false);
    for (const s of [-1, 1]) grid(torso, 'stripe', 1, 4, (u, _v, j) =>
      jersey(s * neck[j] + .116 * (u - .5), j + 13, .009), false);
    loft(torso, 'stripe', [[.654, .131, .138], [.674, .118, .126]], n, .85, turn - 1.7);
  } else if (soccer) {
    loft(torso, 'stripe', [[.658, .127, .134], [.677, .119, .12]]);
    grid(torso, 'shirt', 6, 3, (u, v, j) => {
      const [x, y, z, light] = jersey(-.527 + (u - .5) * .48, j + 11, .006);
      return [x, y, z, light, 1 - u, v];
    }, false, 2);
  } else {
    cord(torso, 'stripe', .014, [[.03, .674, -.126], [.134, .639, -.085], [.184, .582, 0],
      [.134, .639, .085], [.03, .674, .126]]);
    oval(torso, 'edge', [.19, .582, 0], .009, .02, .018, 5);
  }
  loft(pelvis, 'pants', [[-.138, 0, 0, -.035, 0, .49], [-.127, .064, .146, -.035, 0, .54], [-.068, .158, .219, -.023, 0, .82],
    [.025, .172, .222, -.009], [.09, .15, .197]]);
  if (basketball) {
    loft(pelvis, 'shade', [[.017, .181, .228, -.006], [.083, .172, .222]]);
    loft(pelvis, 'stripe', [[.027, .183, .231, -.006], [.043, .182, .23, -.004]]);
  } else if (!soccer) {
    loft(pelvis, 'shade', [[.048, .176, .226], [.088, .166, .212], [.095, .158, .205]]);
    oval(pelvis, 'chrome', [.168, .071, 0], .011, .019, .035, 6);
    if (!low) for (const s of [-1, 1]) {
      cord(pelvis, 'pants', .011, [[.124, .045, .157 * s], [.118, .095, .148 * s]], 4);
      cord(pelvis, 'pants', .011, [[-.114, .045, .172 * s], [-.108, .095, .159 * s]], 4);
    }
  }

  for (const { s, thigh, shin, foot, arm, forearm, hand } of limbs) {
    const leg: Bind = [thigh, shin, -.415, -.546];
    const outside = s * PI / 2;
    const pants: Ring[] = basketball && !trousers ? [
      [-.389, .097, .094, .01, 0, .43], [-.408, .143, .138, .01, 0, .74],
      [-.386, .143, .137, .01], [-.355, .139, .133, .01], [-.284, .136, .129, .012],
    ] : soccer && !trousers ? [
      [-.336, .103, .096, .013, 0, .41], [-.35, .129, .132, .013, 0, .71],
      [-.33, .131, .131, .013], [-.299, .128, .129, .013], [-.264, .134, .125, .012],
    ] : [
      [-.578, .079, .082, .001, 0, .61], [-.557, .094, .09, .007], [-.522, .107, .096, .013],
      [-.482, .106, .103, .016], [-.442, .101, .097, .016], [-.405, .096, .096, .015, 0, .9],
      [-.372, .102, .098, .017], [-.324, .115, .107, .021], [-.264, .124, .112, .022],
    ];
    pants.push([-.212, .138, .119, .016], [-.173, .145, .121, .009], [-.131, .148, .122, .004],
      [-.097, .151, .123, -.006], [-.051, .15, .119, -.015, 0, .93], [.046, .121, .097, -.013, 0, .76]);
    function cut(a: number, j: number, seam = 0): Sample {
      const [y, d, w, x = 0, , light = 1] = pants[j], front = cos(a), side = sin(a);
      const pull = fold(y + .109 + .048 * side * s, .026) + .79 * fold(y + .175 - .041 * front, .029);
      const pinch = unpadded ? .83 * fold(y + (basketball ? .367 : .31) + .016 * side, .024)
        : fold(y + .397 - .026 * side, .023) + .63 * fold(y + .455 + .017 * side, .021);
      const crease = pull + (1 - .52 * front) * pinch, relief = .007 * crease + seam;
      const hem = basketball ? .042 * Math.max(0, side * s) ** 8 * clamp((-y - .27) * 8, 0, 1)
        : soccer ? -.012 * side * s * clamp((-y - .21) * 10, 0, 1) : 0;
      return [x + (d + relief) * front, y + hem, (w + relief) * side,
        light * (1 + .24 * crease) * (1 - .37 * Math.max(0, -side * s) ** 2)];
    }
    const shorts: Bind = trousers ? leg : [thigh, pelvis, -.162, .007];
    grid(shorts, 'pants', n, pants.length - 1, (u, _v, j) => cut(u * turn, j));
    grid(shorts, 'piping', 3, pants.length - 1, (u, _v, j) => cut(outside + .56 * (u - .5), j, .004), false);
    grid(shorts, 'edge', 1, pants.length - 1, (u, _v, j) => cut(outside + .114 * (u - .5), j, .006), false);
    if (!trousers) {
      loft(leg, 'skin', [[-.626, .072, .069, -.005], [-.544, .078, .077, .002], [-.508, .089, .083, .012],
        [-.477, .089, .088, .011], [-.423, .09, .091, .005, 0, basketball ? .72 : 1], [-.372, .103, .097, .009, 0, .69],
        [-.31, .111, .101, .012, 0, .55]]);
      if (basketball) {
        grid(shorts, 'stripe', n, 1, (u, _v, j) => cut(u * turn, j + 1, .004));
        if (s < 0) grid(shorts, 'pants', 6, 3, (u, v, j) => {
          const [x, y, z, light] = cut((u - .5) * 1.45, j + 3, .006);
          return [x, y, z, light, 1 - u, v];
        }, false, 2);
      }
      if (s > 0) grid(shorts, 'pants', 6, basketball ? 2 : 4, (u, v, j) => {
        const [x, y, z, light] = cut((u - .5) * (basketball ? 1.15 : 1.31), j + (basketball ? 3 : 2), .006);
        return [x, y, z, light, 1 - u, .069 + .753 * v];
      }, false, basketball ? 1 : 4);
    } else {
      loft(thigh, 'pants', [pants[pants.length - 1], [.089, .01, .01, -.013, 0, .73]]);
    }
    loft(shin, basketball || beach || sport === 'handball' ? 'skin' : 'sock', [[-.505, .052, .05], [-.428, .054, .056], [-.404, .061, .059],
      [-.389, .056, .055, 0, 0, .84], [-.363, .061, .06], [-.281, .075, .068, -.011],
      [-.188, .089, .08, -.014], [-.104, .083, .077, -.006], [unpadded ? -.065 : -.021, .079, .076, -.004, 0, .78]]);
    if (baseball) {
      loft(shin, 'pants', [[-.372, .082, .077], [-.352, .091, .083], [-.303, .086, .08],
        [-.194, .108, .1, -.014], [-.098, .106, .099, -.008], [-.016, .095, .091]]);
      loft(shin, 'piping', [[-.369, .085, .079], [-.352, .092, .086]]);
    } else if (!beach && (basketball || sport === 'handball')) {
      loft(shin, 'sock', [[-.486, .06, .059], [-.407, .066, .063], [-.39, .062, .062],
        [-.361, .067, .065], [-.31, .077, .071, -.009], [-.292, .078, .072, -.01]]);
      loft(shin, 'stripe', [[-.336, .076, .071, -.006], [-.318, .08, .073, -.009]]);
    } else if (soccer && !beach) {
      loft(shin, 'stripe', [[-.125, .09, .082, -.009], [-.086, .086, .081, -.006]]);
      loft(shin, 'edge', [[-.159, .092, .082, -.012], [-.142, .092, .081, -.011]]);
    } else if (!beach) {
      loft(shin, 'stripe', [[-.217, .092, .083, -.014], [-.172, .092, .082, -.013]]);
      loft(shin, 'edge', [[-.167, .092, .082, -.013], [-.149, .09, .081, -.012]]);
      loft(shin, 'white', [[-.475, .06, .057], [-.406, .061, .06]]);
    }

    if (beach) {
      loft(foot, 'skin', [[-.103, .08, .04, .065, 0, .52], [-.092, .134, .06, .062],
        [-.067, .142, .061, .065], [-.032, .112, .058, .034], [.009, .061, .054], [.04, .044, .042]]);
      if (!low) for (let toe = 0; toe < 5; toe++)
        oval(foot, 'skin', [.207 - .011 * toe, -.08, s * (toe - 2) * .024], .027, .019, .015 - toe * .001, 5);
    } else {
      loft(foot, 'dark', [[-.103, 0, 0, .063], [-.102, .132, .057, .063], [-.09, .158, .072, .067], [-.073, .164, .075, .067]]);
    }
    if (!beach && (basketball || sport === 'handball')) {
      loft(foot, 'white', [[-.09, .159, .074, .067], [-.079, .168, .078, .066], [-.058, .169, .078, .065]]);
      loft(foot, 'boot', [[-.061, .166, .076, .066], [-.033, .16, .076, .06], [-.013, .136, .071, .041],
        [.026, .104, .07, .006], [.071, .084, .073, -.009], [.084, .073, .068, -.013], [.068, .037, .038, -.006, 0, .5]]);
      loft(foot, 'stripe', [[.049, .096, .075, -.003], [.07, .087, .076, -.008]]);
      cord(foot, 'edge', .012, [[-.065, .02, s * .053], [.019, -.028, s * .077], [.132, -.036, s * .067]]);
    } else if (!beach) {
      loft(foot, 'boot', [[-.075, .165, .076, .067], [-.048, .166, .076, .066], [-.028, .157, .071, .059],
        [-.012, .131, .069, .039], [.021, .093, .067, .004], [soccer ? .031 : .055, .064, .06, -.012, 0, .72],
        [soccer ? .026 : .046, .033, .03, 0, 0, .48]]);
      cord(foot, 'trim', .008, [[-.071, -.006, s * .046], [.031, -.044, s * .074], [.158, -.043, s * .06]]);
    }
    if (!low && !beach) {
      for (let i = 0; i < 3; i++) {
        const x = .077 + i * .027, y = (basketball ? .051 : .032) - i * .012;
        cord(foot, 'white', .0045, [[x, y - .013, -.036], [x, y, 0], [x, y - .013, .036]], 4);
      }
      if (!basketball && sport !== 'handball' && sport !== 'hockey') for (const dx of [-.032, .109, .178]) for (const dz of [-.039, .039]) {
        loft(foot, 'chrome', [[-.11, .011, .01, dx, dz], [-.087, .016, .013, dx, dz]], 5);
      }
    }

    const armSkin = s < 0 ? 'left' : 'right';
    loft([arm, forearm, -.288, -.413], armSkin, [[-.667, .049, .046], [-.593, .052, .048],
      [-.508, .065, .06, .004], [-.433, .077, .071], [-.39, .075, .07, 0, 0, .93],
      [-.354, .081, .067, -.005, 0, .83], [-.301, .075, .076, .005, 0, soccer ? .82 : 1],
      [-.218, .097, .086, .01, 0, basketball ? 1 : .67],
      [-.148, .092, .089, .009, 0, .61], [-.088, .089, .087, 0, 0, .5]]);
    if (basketball) {
      loft(arm, 'skin', [[-.237, .096, .085, .01], [-.201, .101, .095, .01],
        [-.144, .097, .094, .01], [-.087, .105, .103, .002], [-.033, .116, .111],
        [.022, .106, .103], [.063, .076, .073], [.085, .041, .04], [.094, 0, 0]]);
      loft(forearm, s < 0 ? 'tape' : 'cuff', [[-.3, .054, .052], [-.246, .057, .055]]);
    } else {
      const sleeve: Bind = [arm, torso, soccer ? -.098 : -.132, .046];
      const cap: Ring[] = soccer ? [
        [-.256, .099, .094, 0, 0, .58], [-.243, .113, .105], [-.197, .116, .106],
        [-.168, .108, .099, .005, 0, .91], [-.13, .113, .107, .003], [-.096, .112, .103],
        [-.043, .116, .104], [.013, .101, .089, -.006, -.009 * s], [.045, .076, .068, -.008, -.024 * s],
        [.062, .04, .034, -.011, -.039 * s], [.067, 0, 0, -.012, -.05 * s],
      ] : [
        [-.212, .098, .093, 0, 0, .56], [-.174, .109, .1], [-.124, .123, .114],
        [-.093, .126, .119, .002, 0, .89], [-.054, .141, .131], [.016, .149, .138, -.008],
        [.065, .137, .122, -.008, -.013 * s], [.09, .11, .098, -.011, -.024 * s],
        [.105, .062, .067, -.011, -.036 * s], [.11, 0, 0, -.01, -.046 * s],
      ];
      const around = low ? 8 : 16;
      grid(sleeve, 'yoke', around, cap.length - 1, (u, _v, j) => {
        const a = outside + (u - .5) * turn, [y, d, w, x = 0, z = 0, light = 1] = cap[j];
        const crease = fold(y + .116 - .029 * cos(a), .023) + .63 * fold(y + .074 + .029 * cos(a), .022);
        return [x + (d + .005 * crease) * cos(a), y, z + (w + .005 * crease) * sin(a),
          light * (1 + .19 * crease) * (1 - .35 * Math.max(0, -sin(a) * s) ** 2), .5 - (u - .5) * 4.18, (y + .11) / .204];
      }, false, soccer ? 0 : 1);
      if (soccer) {
        loft(sleeve, 'stripe', [[-.248, .115, .106], [-.224, .119, .11]], around);
        loft(sleeve, 'edge', [[-.215, .119, .111], [-.204, .12, .111]], around);
      } else {
        loft(sleeve, 'stripe', [[-.176, .114, .105], [-.131, .132, .119]], around);
        loft(sleeve, 'edge', [[-.201, .105, .099], [-.182, .112, .104]], around);
      }
      loft(forearm, 'tape', [[-.286, .054, .052], [-.232, .057, .055]]);
      loft(forearm, 'cuff', [[-.305, .054, .053], [-.281, .054, .052]]);
    }
    loft(hand, 'glove', [[-.134, .033, .021, .007], [-.127, .056, .033, .007], [-.094, .066, .04, .006],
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
      if (!basketball) cord(hand, soccer ? 'palm' : 'trim', .006,
        [[-.035, -.059, s * .032], [.009, -.08, s * .044], [.04, -.067, s * .033]]);
    }
  }

  portrait(build, head, crown, accessory, unpadded);
  return build.finishMesh();
}
