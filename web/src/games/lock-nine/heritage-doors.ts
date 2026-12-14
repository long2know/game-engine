import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { SlidingDoor, Vec3 } from '../../scene';
import { enamelSign } from './heritage-architecture';
import { gardenDoors, leafProfile } from './heritage-layout';
import type { HeritageMaterials } from './heritage-materials';

function rolledGlass() {
  return new THREE.ShaderMaterial({
    name: 'Heritage / bevelled door glass',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */`
      varying vec2 pane;
      varying vec3 eye, axis;
      void main() {
        pane = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        eye = cameraPosition - world.xyz;
        axis = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 pane;
      varying vec3 eye, axis;
      void main() {
        vec2 d = min(pane, 1.0 - pane) * vec2(1.0, 1.97);
        float edge = min(d.x, d.y);
        float bevel = 1.0 - smoothstep(.026, .035, edge);
        float line = min(abs(edge - .057), abs(length(d - .097) - .04));
        float pixel = max(.001, fwidth(line));
        float frost = (1.0 - smoothstep(.001, .003 + pixel, line)) * min(1.0, .005 / pixel);
        vec3 ray = normalize(eye);
        float grazing = 1.0 - abs(dot(normalize(axis), ray));
        float ripple = sin(24.0 * pane.x + sin(9.0 * pane.y)) * .013;
        float sky = smoothstep(-.17, .28, ripple - ray.y);
        vec3 tint = mix(vec3(.084, .18, .16), vec3(.62, .84, .95), sky);
        tint = mix(tint, vec3(.15, .53, .52), bevel);
        gl_FragColor = vec4(mix(tint, vec3(.79, .87, .74), frost),
          .046 + .28 * grazing * grazing + .25 * bevel + .34 * frost);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// Mitred beads run through the leaf, with the same rolled edge on either face.
function bead(width: number, height: number, rim: number, depth: number) {
  const corners = (x: number, y: number) => [
    new THREE.Vector2(-x, -y), new THREE.Vector2(-x, y), new THREE.Vector2(x, y), new THREE.Vector2(x, -y),
  ];
  const outline = new THREE.Shape(corners(width / 2, height / 2));
  outline.holes.push(new THREE.Path(corners(width / 2 - rim, height / 2 - rim).reverse()));
  return new THREE.ExtrudeGeometry(outline, {
    depth: depth - .008, bevelThickness: .004, bevelSize: .004, bevelSegments: 1,
  }).translate(0, 0, .004 - depth / 2);
}

function joinery(m: HeritageMaterials, room: 'gallery' | 'baths') {
  return {
    green: m.make(room, 'enamel', '#295659'), field: m.make(room, 'enamel', '#497771'),
    dark: m.make(room, 'enamel', '#213233'), brass: m.make(room, 'bronze', '#dfb971'),
    stone: m.make(room, 'limestone'),
  };
}

type Joinery = ReturnType<typeof joinery>;

function leaf(door: SlidingDoor, { green, field, dark, brass }: Joinery, glass: THREE.Material) {
  const batch = new DressingBatch();
  const w = door.width / 2, h = door.height;
  const lo = leafProfile.meeting, hi = w - leafProfile.outer, span = hi - lo, u = (lo + hi) / 2;
  const bottom = leafProfile.bottom, top = h - leafProfile.top;
  batch.box(green, [(lo + .003) / 2, (h + .016) / 2, 0], [lo - .003, h - .042, .083], .004);
  batch.box(green, [(hi + w) / 2, (h + .016) / 2, 0], [w - hi, h - .042, .083], .004);
  batch.box(dark, [.004, (h + .016) / 2, 0], [.008, h - .042, .073]);
  batch.box(green, [u, h - .069, 0], [span, .112, .079]);
  batch.box(green, [u, .301, 0], [span, .55, .064]);
  batch.box(field, [u, .321, 0], [span - .15, .238, .085], .011);
  batch.add(brass, bead(span - .092, .292, .012, .08), [u, .321, 0]);
  batch.box(brass, [w / 2, .086, 0], [w - .038, .073, .092], .004);
  batch.box(green, [u, .539, 0], [span, .072, .092]);
  batch.add(brass, bead(span, top - bottom, .017, .074), [u, (bottom + top) / 2, 0]);
  batch.plane(glass, [u, (top + bottom) / 2, 0], [span - .027, top - bottom - .027]);

  for (const face of [-1, 1]) {
    const normal: Vec3 = [0, 0, face];
    batch.turned(brass, [u, .321, face * .041], normal,
      [[.065, 0], [.068, .009], [.057, .014], [.048, .008], [.023, .014], [0, .023]], 24);
    // Escutcheon, slotted screws, turned sockets and a pull low enough to clear the pocket.
    const x = .067, y = 1.134;
    batch.box(brass, [x, y, face * .045], [.083, .521, .015], .006);
    batch.box(dark, [x, y, face * .052], [.061, .391, .008], .003);
    for (const side of [-1, 1]) {
      const screw = y + side * .232;
      batch.cylinder(dark, [x, screw, face * .054], .009, .005, normal, 10);
      batch.box(brass, [x, screw, face * .057], [.011, .002, .002]);
      batch.turned(brass, [x, y + side * .166, face * .055], normal,
        [[.031, 0], [.032, .006], [.028, .011], [.016, .014], [.013, .037], [0, .046]], 14);
    }
    batch.turned(brass, [x, y, face * .096], [0, 1, 0], [
      [0, -.198], [.013, -.194], [.021, -.182], [.021, -.158], [.015, -.143], [.018, -.137],
      [.015, -.129], [.013, 0], [.015, .129], [.018, .137], [.015, .143], [.021, .158], [.021, .182],
      [.013, .194], [0, .198],
    ], 14);
  }
  const group = new THREE.Group();
  batch.finish(group, `Heritage / ${door.id} / glazed leaf`);
  return group;
}

function lining(parent: THREE.Group, door: SlidingDoor, { green, dark, brass, stone }: Joinery) {
  const batch = new DressingBatch();
  const { width: w, height: h } = door;
  batch.box(stone, [0, -.027, .02], [w + .16, .078, .68], .008);
  batch.box(dark, [0, .012, 0], [w + .02, .005, .067]);
  for (const side of [-1, 1]) {
    batch.box(brass, [0, .016, side * .037], [w, .009, .012]);
    batch.box(dark, [side * (w / 2 + .058), h / 2, 0], [.104, h, .253]);
    for (const face of [-1, 1]) {
      batch.box(green, [side * (w / 2 + .045), h / 2, face * .172], [.09, h, .091]);
      batch.box(brass, [side * (w / 2 + .02), h / 2, face * .221], [.017, h, .011]);
    }
  }
  batch.box(green, [0, h + leafProfile.header / 2, 0], [w + .148, leafProfile.header, .334]);
  for (const dy of [.016, .188]) batch.box(brass, [0, h + dy, -.17], [w + .11, .013, .02]);
  batch.finish(parent, `Heritage / ${door.id} / pocket and runner`);
  const sign = enamelSign('Garden Court', 1.44, .158);
  sign.position.set(0, h + .102, -.176);
  sign.rotation.y = Math.PI;
  parent.add(sign);
}

export function addGardenDoors(parent: THREE.Group, m: HeritageMaterials) {
  const glass = rolledGlass();
  const pairs = gardenDoors.map(door => {
    // Local +Z faces the court. Both leaves share the same geometry and turn their meeting stiles in.
    const frame = new THREE.Group();
    frame.name = `Heritage / ${door.id}`;
    frame.position.set(...door.at);
    if (door.axis === 'x') frame.rotation.y = Math.PI / 2;
    const trim = joinery(m, door.axis === 'x' ? 'gallery' : 'baths');
    lining(frame, door, trim);
    const right = leaf(door, trim, glass), left = right.clone();
    left.rotation.y = Math.PI;
    frame.add(right, left);
    parent.add(frame);
    return { right, left, travel: door.width / 2 + leafProfile.recess };
  });
  return (fractions: readonly number[]) => {
    for (let i = 0; i < pairs.length; i++) {
      const { right, left, travel } = pairs[i];
      const open = fractions[i];
      right.position.x = open * travel;
      left.position.x = -right.position.x;
      right.visible = left.visible = open < 1;
    }
  };
}
