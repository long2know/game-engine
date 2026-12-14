import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DressingBatch } from './dressing-geometry';
import type { RenderContext, Vec3 } from './scene';

type MaintenanceRandom = () => number;

const maintenanceUp = new THREE.Vector3(0, 1, 0);
const maintenancePalette = {
  iron: 0x626963, oxide: 0x805038, zinc: 0xa39e91, graphite: 0x383932,
  timber: 0x796045, canvas: 0x8e6650, mortar: 0x928979,
};

function maintenanceRandom(seed: number): MaintenanceRandom {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function maintenanceTriangles(points: THREE.Vector3[], indices: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(p => p.toArray()), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(points.length * 2, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function maintenancePart(batch: DressingBatch, material: THREE.Material, geometry: THREE.BufferGeometry,
  tint: number, at?: Vec3, orientation?: THREE.Quaternion, shade?: (i: number) => number) {
  const count = geometry.getAttribute('position').count;
  const color = new THREE.Color(tint);
  const colors = new THREE.Float32BufferAttribute(count * 3, 3);
  for (let i = 0; i < count; i++) {
    const value = shade?.(i) ?? 1;
    colors.setXYZ(i, color.r * value, color.g * value, color.b * value);
  }
  geometry.setAttribute('color', colors);
  batch.add(material, geometry, at, orientation);
}

function maintenanceCastMetal() {
  const metal = new THREE.MeshStandardMaterial({
    name: 'Pitted castings and burnished fittings', vertexColors: true, roughness: .71, metalness: .26,
  });
  metal.onBeforeCompile = shader => {
    shader.vertexShader = `varying vec3 maintenancePosition;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nmaintenancePosition = position;');
    shader.fragmentShader = /* glsl */`
      varying vec3 maintenancePosition;
      float maintenanceHash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float maintenanceGrain(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(maintenanceHash(i), maintenanceHash(i + vec2(1, 0)), f.x),
          mix(maintenanceHash(i + vec2(0, 1)), maintenanceHash(i + vec2(1)), f.x), f.y);
      }
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        vec2 metalPoint = vec2(maintenancePosition.x + .63 * maintenancePosition.z,
          maintenancePosition.y - .57 * maintenancePosition.z);
        float peel = maintenanceGrain(metalPoint * 31.);
        float grainWeight = 1.0 - smoothstep(.35, 1.6, length(fwidth(metalPoint)) * 235.);
        float pores = mix(.5, maintenanceGrain(metalPoint * 235.), grainWeight);
        float rust = smoothstep(.57, .81, .81 * peel + .19 * pores);
        diffuseColor.rgb *= .79 + .18 * peel + .23 * pores;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.145, .070, .033) * (.66 + .54 * pores), rust * .78);
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += .18 * rust;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - .78 * rust;');
  };
  return metal;
}

function maintenancePipe(points: Vec3[], radius: number, segments = 14) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(path, segments, radius, 6, false);
}

function maintenanceFlange(radius: number, depth: number, bolts: number) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, 2 * Math.PI, false);
  for (let i = 0; i <= bolts; i++) {
    const a = i * 2 * Math.PI / bolts;
    const offset = i === bolts ? 0 : radius * .76;
    const hole = new THREE.Path();
    hole.absarc(offset * Math.cos(a), offset * Math.sin(a), radius * (i === bolts ? .55 : .068),
      0, 2 * Math.PI, true);
    shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 10, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
}

function maintenancePail(batch: DressingBatch, metal: THREE.Material, matte: THREE.Material) {
  const { zinc, graphite, timber, canvas } = maintenancePalette;
  const origin: Vec3 = [-1.76, -.006, 3.43];
  const pail = new THREE.LatheGeometry([
    [0, .006], [.122, .006], [.137, .013], [.144, .027], [.141, .038], [.169, .238],
    [.174, .251], [.178, .254], [.179, .263], [.174, .269], [.161, .268], [.160, .254],
    [.135, .040], [.120, .024], [0, .024],
  ].map(p => new THREE.Vector2(...p)), 28);
  const vertices = pail.getAttribute('position');
  maintenancePart(batch, metal, pail, zinc, origin, undefined, i => {
    const y = vertices.getY(i);
    return .57 + .40 * THREE.MathUtils.smoothstep(y, .025, .24) + .11 * Math.sin(vertices.getX(i) * 29 + y * 22);
  });
  const handle = new THREE.Quaternion().setFromAxisAngle(maintenanceUp, .42);
  maintenancePart(batch, metal, maintenancePipe([
    [-.170, .218, 0], [-.190, .262, -.019], [-.135, .359, -.066], [-.047, .387, -.097],
    [.044, .384, -.099], [.137, .348, -.066], [.194, .256, -.019], [.167, .219, 0],
  ], .0055, 24), graphite, origin, handle);
  maintenancePart(batch, matte, maintenancePipe([[-.048, .387, -.097], [0, .387, -.101], [.046, .383, -.098]],
    .012, 6), timber, origin, handle);
  for (const x of [-.166, .166])
    maintenancePart(batch, metal, new THREE.SphereGeometry(.018, 8, 5).scale(.58, 1, 1)
      .translate(x, .224, 0), zinc, origin, handle);

  const rag: THREE.Vector3[] = [];
  const folds: number[] = [];
  for (let z = 0; z < 5; z++) {
    for (let x = 0; x < 6; x++) {
      const crease = Math.sin(x * 2.45 + z * .68) * (.5 + .5 * Math.sin(z * .75));
      rag.push(new THREE.Vector3(x * .057 + .033 * Math.sin(z * 1.14),
        .010 + .020 * (1 + crease) + .008 * Math.cos(z * 1.22), z * .051 + x * .013));
      if (x && z) {
        const i = rag.length - 1;
        folds.push(i - 7, i - 1, i - 6, i - 6, i - 1, i);
      }
    }
  }
  maintenancePart(batch, matte, maintenanceTriangles(rag, folds), canvas, [-2.14, 0, 3.42],
    new THREE.Quaternion().setFromAxisAngle(maintenanceUp, -.49), i => .70 + 7 * rag[i].y);
}

function maintenanceCradle(batch: DressingBatch, metal: THREE.Material, matte: THREE.Material) {
  const { iron, zinc, timber, oxide, graphite } = maintenancePalette;
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.36, .21, -.12));
  const center: Vec3 = [2.973, .272, -7.713];
  maintenancePart(batch, metal, maintenanceFlange(.229, .035, 6), iron, center, tilt);
  maintenancePart(batch, metal, new THREE.TorusGeometry(.134, .007, 6, 32).translate(0, 0, .022),
    zinc, center, tilt);
  maintenancePart(batch, metal, new THREE.TorusGeometry(.214, .005, 5, 32).translate(0, 0, -.021),
    oxide, center, tilt);
  for (const [x, yaw] of [[2.638, -.11], [3.140, -.24]]) {
    maintenancePart(batch, matte, new RoundedBoxGeometry(.072, .043, .367, 1, .003), timber,
      [x, .022, -7.61], new THREE.Quaternion().setFromAxisAngle(maintenanceUp, yaw));
  }
  for (const [x, z, width, yaw] of [[2.879, -7.735, .691, -.09], [2.883, -7.593, .669, -.032],
    [2.862, -7.475, .624, .032]]) {
    const slat = new RoundedBoxGeometry(width, .025, .094, 1, .003);
    const position = slat.getAttribute('position');
    maintenancePart(batch, matte, slat, timber, [x, .054, z],
      new THREE.Quaternion().setFromAxisAngle(maintenanceUp, yaw),
      i => .79 + .23 * Math.sin(17 * position.getX(i) + 45 * position.getZ(i)));
    for (const dx of [-.246, .246])
      maintenancePart(batch, metal, new THREE.CylinderGeometry(.006, .006, .004, 6), graphite, [x + dx, .068, z]);
  }
}

function maintenancePumpParts(batch: DressingBatch, metal: THREE.Material) {
  const { iron, oxide, graphite, zinc } = maintenancePalette;
  for (const z of [-4.56, -3.46]) {
    maintenancePart(batch, metal, new RoundedBoxGeometry(.423, .048, .165, 1, .010), oxide, [.814, .424, z]);
    maintenancePart(batch, metal, new THREE.CylinderGeometry(.040, .045, .008, 14), iron, [.965, .452, z]);
    maintenancePart(batch, metal, new THREE.CylinderGeometry(.023, .027, .031, 6), zinc, [.965, .471, z]);
  }

  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, .17));
  maintenancePart(batch, metal, maintenanceFlange(.099, .024, 4), oxide, [1.153, .415, -3.52], flat);
  maintenancePart(batch, metal, new THREE.TorusGeometry(.060, .0065, 6, 26).rotateX(-Math.PI / 2),
    graphite, [1.139, .407, -3.77]);
  for (const [x, z, yaw] of [[1.184, -3.91, -.31], [1.201, -3.33, .85]]) {
    const angle = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, yaw, 'YXZ'));
    for (const [offset, radius, length, tint] of [[0, .008, .053, iron], [.022, .014, .012, zinc]]) {
      maintenancePart(batch, metal, new THREE.CylinderGeometry(radius, radius, length, 6).translate(0, offset, 0),
        tint, [x, .413, z], angle);
    }
  }

  const can: Vec3 = [.585, .002, -2.175];
  const turn = new THREE.Quaternion().setFromAxisAngle(maintenanceUp, -.47);
  const body = new THREE.LatheGeometry([
    [0, 0], [.066, 0], [.077, .006], [.079, .017], [.074, .021], [.074, .072],
    [.065, .087], [.034, .097], [.022, .097], [0, .099],
  ].map(p => new THREE.Vector2(...p)), 20).scale(1.05, 1, .84);
  maintenancePart(batch, metal, body, 0x986047, can, turn);
  maintenancePart(batch, metal, new THREE.CylinderGeometry(.026, .023, .017, 12).translate(0, .103, 0), zinc, can, turn);
  maintenancePart(batch, metal, maintenancePipe([
    [.011, .114, 0], [.071, .127, .006], [.128, .163, .014], [.170, .201, .030], [.195, .211, .036],
  ], .0048), 0x9a845e, can, turn);
  maintenancePart(batch, metal, maintenancePipe([[-.063, .056, 0], [-.108, .061, 0], [-.114, .106, 0],
    [-.064, .119, 0], [-.032, .106, 0]], .006), iron, can, turn);
  maintenancePart(batch, metal, new THREE.TorusGeometry(.025, .006, 6, 16).rotateX(-Math.PI / 2),
    graphite, [.39, .012, -2.186]);
}

function maintenanceScatter(batch: DressingBatch, matte: THREE.Material, random: MaintenanceRandom,
  x: number, z: number, spanX: number, spanZ: number, count: number) {
  const colors = [0x544e41, 0x635b4a, 0x766857, maintenancePalette.mortar, 0x625040, 0x827960];
  for (let i = 0; i < count; i++) {
    const radius = .008 + .047 * random() ** 3;
    const height = radius * (.15 + random() * .42);
    const points: THREE.Vector3[] = [], indices: number[] = [];
    for (let j = 0; j < 5; j++) {
      const angle = (j + .42 * random()) * Math.PI * .4;
      const dx = Math.cos(angle) * radius * (.6 + .4 * random());
      const dz = Math.sin(angle) * radius * (.6 + .4 * random());
      points.push(new THREE.Vector3(dx, .001, dz), new THREE.Vector3(dx * .72 - .19 * radius,
        height * (.42 + .58 * random()), dz * .62));
    }
    points.push(new THREE.Vector3(-radius * .15, height, radius * .05));
    for (let j = 0; j < 10; j += 2) {
      const next = (j + 2) % 10;
      indices.push(j, j + 1, next, next, j + 1, next + 1, 10, next + 1, j + 1);
    }
    const a = random() * 2 * Math.PI, r = random() ** 1.65;
    maintenancePart(batch, matte, maintenanceTriangles(points, indices), colors[i % colors.length],
      [x + Math.cos(a) * spanX * r, .001, z + Math.sin(a) * spanZ * r], undefined,
      j => j === 10 ? 1.08 : j % 2 ? .89 : .58);
  }
}

function maintenanceSpalls(batch: DressingBatch, matte: THREE.Material, random: MaintenanceRandom) {
  // Small exposed-aggregate faces on the pump plinth's east edge, not the proof receiver.
  for (const [z, y, width, height] of [[-3.465, .388, .063, .023], [-3.526, .398, .038, .017],
    [-3.255, .393, .097, .028], [-3.206, .376, .052, .017], [-3.936, .395, .039, .015]]) {
    const contour = [
      [z - width / 2, y + height * .32], [z - width * .38, y - height * .48],
      [z + width * .21, y - height * .52], [z + width / 2, y + height * .08],
      [z + width * .37, y + height * .38],
    ].map(([u, v]) => new THREE.Vector3(1.2916, Math.min(.399, v), u));
    contour.push(new THREE.Vector3(1.2922, y - .002, z + width * .09));
    maintenancePart(batch, matte, maintenanceTriangles(contour, [5, 1, 0, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 0, 4]),
      0xb1a190, undefined, undefined, i => i === 1 || i === 2 ? .39 + .25 * random() : .75 + .23 * random());
  }
}

function maintenanceLeaf(batch: DressingBatch, foliage: THREE.Material, base: THREE.Vector3, tip: THREE.Vector3,
  facing: THREE.Vector3, width: number, tint: number, lobed = false) {
  const along = tip.clone().sub(base).normalize();
  const side = along.clone().cross(facing).normalize();
  const ridge = side.clone().cross(along).normalize();
  const edge = (t: number, w: number) => base.clone().lerp(tip, t).addScaledVector(side, w * width);
  const points = lobed ?
    [base, edge(.27, -.91), edge(.40, -.59), edge(.60, -.62), tip, edge(.58, .50), edge(.36, .51), edge(.24, .81)] :
    [base, edge(.29, -.79), edge(.52, -.52), tip, edge(.51, .50), edge(.25, .75)];
  const center = points.length, triangles: number[] = [];
  points.push(edge(.39, 0).addScaledVector(ridge, width * .31));
  for (let i = 0; i < center; i++) triangles.push(center, i, (i + 1) % center);
  maintenancePart(batch, foliage, maintenanceTriangles(points, triangles), tint, undefined, undefined,
    i => i === center ? 1.15 : .65 + .42 * (1 - Math.abs(1 - 2 * i / center)));
}

function maintenanceGrowth(batch: DressingBatch, foliage: THREE.Material, random: MaintenanceRandom) {
  const greens = [0x646e3a, 0x838649, 0x57633a, 0xa29d59, 0x687a44, 0x899250];
  const runners: Vec3[][] = [
    [[2.88, 1.493, -7.75], [2.78, 1.525, -7.70], [2.60, 1.514, -7.663], [2.43, 1.510, -7.624]],
    [[2.89, 1.496, -7.77], [2.914, 1.647, -7.742], [2.87, 1.79, -7.727], [2.919, 1.94, -7.743]],
    [[2.808, 1.508, -7.694], [2.768, 1.456, -7.568], [2.789, 1.336, -7.556], [2.734, 1.208, -7.565]],
    [[2.896, 1.704, -7.73], [2.794, 1.748, -7.697], [2.709, 1.82, -7.675], [2.605, 1.837, -7.701]],
  ];
  for (const [index, points] of runners.entries()) {
    const stem = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    maintenancePart(batch, foliage, new THREE.TubeGeometry(stem, 15, .0038, 5, false), 0x535f3c);
    const count = index === 1 ? 12 : index === 3 ? 5 : 10;
    for (let i = 0; i < count; i++) {
      const base = stem.getPoint(((i + .18 + .6 * random()) / count) ** .82);
      const bearing = i % 2 ? 1 : -1;
      const reach = (.046 + .106 * random()) * (1 - .30 * i / count);
      const tip = base.clone().add(new THREE.Vector3(
        reach * (index ? bearing * .79 : -.62),
        reach * (index === 0 ? .13 + .52 * random() : -.37 - .48 * random()),
        reach * (index === 0 ? bearing * .53 : .2 + .44 * random())));
      maintenanceLeaf(batch, foliage, base, tip, new THREE.Vector3(.26, .52 + .4 * random(), .67),
        reach * (.33 + .23 * random()), greens[(i + 2 * index) % greens.length], true);
    }
  }

  // Shorter shoots follow the two seep lines without moving out onto the dry walks.
  for (const [x, z, width, depth, count] of [[3.31, -7.72, .34, .095, 21], [2.29, -7.75, .19, .053, 11],
    [5.74, -4.78, .074, .26, 15]]) {
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2, weight = random() ** 1.65;
      const base = new THREE.Vector3(x + Math.cos(angle) * width * weight, .003,
        z + Math.sin(angle) * depth * weight);
      const tip = base.clone().add(new THREE.Vector3(.15 * (random() - .5),
        .026 + .138 * random() ** 1.8, .14 * (random() - .38)));
      maintenanceLeaf(batch, foliage, base, tip, new THREE.Vector3(.5, .82, .64),
        .007 + .013 * random(), greens[i % greens.length]);
    }
  }
}

export function addMaintenanceDetails(ctx: RenderContext): void {
  const metal = maintenanceCastMetal();
  const matte = new THREE.MeshStandardMaterial({ name: 'Dunnage, canvas and fallen aggregate', roughness: .92, vertexColors: true });
  const foliage = new THREE.MeshStandardMaterial({
    name: 'Sill runners and seep growth', roughness: .88, side: THREE.DoubleSide, vertexColors: true,
  });
  const batch = new DressingBatch();
  const random = maintenanceRandom(ctx.scene.seed ^ 0x2643cb);
  maintenancePail(batch, metal, matte);
  maintenancePumpParts(batch, metal);
  maintenanceCradle(batch, metal, matte);
  maintenanceSpalls(batch, matte, random);
  maintenanceScatter(batch, matte, random, -1.99, 3.53, .42, .24, 22);
  maintenanceScatter(batch, matte, random, 1.42, -3.42, .24, .63, 31);
  maintenanceScatter(batch, matte, random, .52, -2.23, .29, .15, 13);
  maintenanceScatter(batch, matte, random, 2.51, -7.53, .56, .23, 29);
  maintenanceScatter(batch, matte, random, 3.29, -7.64, .37, .16, 16);
  maintenanceGrowth(batch, foliage, random);
  batch.finish(ctx.world, 'W1 / Lock Nine maintenance remnants');
}
