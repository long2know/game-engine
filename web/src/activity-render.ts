import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ActivityBody, RenderContext } from './scene';

type Kind = ActivityBody['kind'];
type XYZ = [number, number, number];
type Profile = [number, number][];

const tau = 2 * Math.PI;
const nominalRadius: Record<Kind, number> = { drone: .26, roller: .30, probe: .075, marker: .30 };
const capacity: Record<Kind, number> = { drone: 1, roller: 1, probe: 4, marker: 1 };
const lerp = THREE.MathUtils.lerp;
const modulo = THREE.MathUtils.euclideanModulo;

function angleAt(from: number, to: number, alpha: number) {
  return from + (modulo(to - from + Math.PI, tau) - Math.PI) * alpha;
}

function turned(profile: Profile, segments = 32, start = 0, sweep = tau) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments, start, sweep);
}

class Parts {
  private readonly batches = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(material: THREE.Material, shape: THREE.BufferGeometry, at: XYZ = [0, 0, 0]) {
    const piece = shape.index ? shape.toNonIndexed() : shape;
    if (piece !== shape) shape.dispose();
    piece.translate(...at);
    let batch = this.batches.get(material);
    if (!batch) this.batches.set(material, batch = []);
    batch.push(piece);
  }

  box(material: THREE.Material, at: XYZ, size: XYZ, bevel: number) {
    this.add(material, new RoundedBoxGeometry(...size, 1, bevel), at);
  }

  build() {
    const group = new THREE.Group();
    for (const [material, batch] of this.batches) {
      const mesh = new THREE.Mesh(mergeGeometries(batch)!, material);
      mesh.receiveShadow = material instanceof THREE.MeshStandardMaterial;
      group.add(mesh);
      for (const part of batch) part.dispose();
    }
    return group;
  }
}

function finishes() {
  const coat = (color: number, roughness: number, metalness = 0, shadeTint = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity: shadeTint });
  return {
    blue: coat(0x397d9e, .46, .22),
    orange: coat(0xef8736, .56, .02, .065),
    mint: coat(0x54a59e, .55, .14, .04),
    amber: coat(0xe2a746, .49, .10),
    rubber: coat(0x26323a, .85),
    alloy: coat(0x849ca0, .51, .42),
    ivory: coat(0xf1d3a2, .70, 0, .025),
  };
}

function droneParts({ blue, amber, rubber, alloy }: ReturnType<typeof finishes>) {
  const hull = new Parts();
  hull.box(blue, [0, .005, -.014], [.167, .105, .321], .031);
  hull.box(rubber, [0, -.031, -.014], [.153, .037, .288], .017);
  hull.box(amber, [0, .010, -.153], [.149, .055, .061], .015);
  hull.box(alloy, [0, .058, .042], [.101, .025, .094], .009);
  hull.box(rubber, [0, .008, -.184], [.098, .036, .023], .010);
  const surveyLens = new THREE.MeshBasicMaterial({ color: 0x86d4d7 });
  const amberLed = new THREE.MeshBasicMaterial({ color: 0xffc15d });
  hull.box(surveyLens, [0, .009, -.197], [.059, .013, .005], .002);
  for (const side of [-1, 1]) {
    const x = side * .139, z = .013;
    hull.box(alloy, [side * .082, -.016, z], [.082, .040, .080], .010);
    hull.box(rubber, [side * .060, -.065, .018], [.026, .035, .211], .012);
    hull.box(amberLed, [side * .053, .068, -.055], [.028, .009, .036], .004);
    hull.add(blue, turned([
      [.077, -.025], [.091, -.034], [.100, -.026], [.106, -.013], [.106, .020],
      [.101, .034], [.093, .040], [.083, .037], [.079, .028], [.078, .008], [.077, -.025],
    ]), [x, .011, z]);
    hull.add(rubber, turned([[.0775, .025], [.077, .012], [.076, -.023]]), [x, .011, z]);
    hull.add(amber, new THREE.TorusGeometry(.098, .004, 6, 14, .99)
      .rotateX(-Math.PI / 2).rotateY(side > 0 ? 2.4 : -.53), [x, .045, z]);
    hull.box(rubber, [x, -.014, z], [.168, .014, .016], .005);
  }
  for (const z of [.010, .025, .040, .055]) hull.box(rubber, [0, .070, z], [.077, .004, .005], .001);

  const wheel = new Parts();
  const blade = new THREE.Shape();
  blade.moveTo(.014, -.007);
  blade.quadraticCurveTo(.039, -.029, .071, -.019);
  blade.quadraticCurveTo(.078, -.010, .067, -.001);
  blade.quadraticCurveTo(.044, .014, .014, .008);
  blade.closePath();
  for (let i = 0; i < 3; i++) {
    wheel.add(alloy, new THREE.ExtrudeGeometry(blade, { depth: .005, bevelEnabled: false, curveSegments: 5 })
      .rotateX(-Math.PI / 2).rotateY(i * tau / 3));
  }
  wheel.add(alloy, new THREE.CylinderGeometry(.017, .024, .016, 16), [0, .006, 0]);
  wheel.add(amber, new THREE.CylinderGeometry(.010, .010, .004, 12), [0, .016, 0]);
  return { hull: hull.build(), rotor: wheel.build() };
}

function rollerParts({ orange, rubber, alloy, ivory }: ReturnType<typeof finishes>) {
  const float = new Parts();
  const edge: Profile = [
    [0, -.268], [.108, -.268], [.129, -.262], [.151, -.251], [.188, -.230], [.219, -.204],
    [.249, -.166], [.272, -.123], [.288, -.082], [.295, -.050], [.297, -.025], [.297, 0],
  ];
  const opposite: Profile = edge.slice(0, -1).reverse().map(([r, x]) => [r, -x]);
  const axle = (profile: Profile, segments = 40, start = 0, sweep = tau) =>
    turned(profile, segments, start, sweep).rotateZ(-Math.PI / 2);
  float.add(orange, axle([...edge, ...opposite]));
  float.add(rubber, axle([[.295, -.036], [.299, -.026], [.300, -.013], [.300, .013],
    [.299, .026], [.295, .036]]));

  for (const [start, sweep] of [[.13, .57], [2.28, .36], [4.23, .49]]) {
    const stripe: Profile = [[.273, -.122], [.289, -.082], [.296, -.050], [.2975, -.037]];
    float.add(ivory, axle(stripe, 8, start, sweep));
    float.add(ivory, axle(stripe.map(([r, x]): [number, number] => [r, -x]).reverse(),
      8, start + .19, sweep));
  }
  const signal = new THREE.MeshBasicMaterial({ color: 0xe9ad54 });
  for (let i = 0; i < 4; i++) {
    float.add(signal, axle([[.3003, -.012], [.3003, .012]], 8, i * tau / 4 + .12, .39));
  }
  for (const side of [-1, 1]) {
    const cap = (radius: number, length: number, segments = 24) =>
      new THREE.CylinderGeometry(radius, radius, length, segments).rotateZ(-Math.PI / 2);
    float.add(rubber, cap(.101, .017), [side * .267, 0, 0]);
    float.add(alloy, cap(.073, .024, 12), [side * .273, 0, 0]);
    float.add(signal, new THREE.TorusGeometry(.043, .005, 6, 24).rotateY(Math.PI / 2), [side * .286, 0, 0]);
    float.add(rubber, cap(.028, .017, 6), [side * .279, 0, 0]);
  }
  return { model: float.build(), signal };
}

function rollerContact(scene: RenderContext['scene']) {
  const deck = scene.objects.filter(o => o.solid && o.visible !== false && o.material === 'floor' && !o.yaw)
    .map(({ at: [x, y, z], size: [w, h, d] }) => ({
      top: y + h / 2, limits: new THREE.Vector4(x - w / 2, z - d / 2, x + w / 2, z + d / 2),
    }));
  const strength = { value: 0 };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    defines: { DECK_COUNT: Math.max(1, deck.length) },
    uniforms: {
      strength,
      deckBounds: { value: deck.length ? deck.map(tile => tile.limits) : [new THREE.Vector4()] },
      deckTop: { value: deck.length ? deck.map(tile => tile.top) : [0] },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 deckPoint;
      varying vec2 offset;
      void main() {
        vec4 point = modelMatrix * vec4(position, 1.0);
        deckPoint = point.xyz;
        offset = position.xz;
        gl_Position = projectionMatrix * viewMatrix * point;
      }
    `,
    fragmentShader: `
      uniform vec4 deckBounds[DECK_COUNT];
      uniform float deckTop[DECK_COUNT];
      uniform float strength;
      varying vec3 deckPoint;
      varying vec2 offset;
      void main() {
        bool onDeck = false;
        for (int i = 0; i < DECK_COUNT; ++i) {
          vec4 bounds = deckBounds[i];
          onDeck = onDeck || (abs(deckPoint.y - deckTop[i]) < .004
            && all(greaterThanEqual(deckPoint.xz, bounds.xy)) && all(lessThanEqual(deckPoint.xz, bounds.zw)));
        }
        float r2 = dot(offset, offset);
        if (!onDeck || r2 >= 1.0) discard;
        float core = 1.0 - smoothstep(0.0, .28, r2);
        float edge = 1.0 - smoothstep(.03, 1.0, r2);
        gl_FragColor = vec4(0.0, 0.0, 0.0, strength * (.58 * core + .42 * edge));
      }
    `,
  }));
  shadow.name = 'W1 / float contact shading';
  return {
    shadow,
    update({ x, y, z }: THREE.Vector3, radius: number) {
      const tile = deck.find(({ top, limits }) => y - radius >= top - .008 && y - radius < top + .12
        && x >= limits.x && x <= limits.z && z >= limits.y && z <= limits.w);
      shadow.visible = tile !== undefined;
      if (!tile) return;
      const lift = THREE.MathUtils.smoothstep(y - radius - tile.top, .005, .12);
      strength.value = .80 * (1 - lift);
      shadow.position.y = tile.top - y + .0015;
      shadow.scale.set(radius * (1.11 + .16 * lift), 1, radius * (1.02 + .16 * lift));
    },
  };
}

function probeParts({ alloy, rubber }: ReturnType<typeof finishes>) {
  const puck = new Parts();
  const glass = new THREE.MeshBasicMaterial({ color: 0x65ded4 });
  const flash = new THREE.MeshBasicMaterial({ color: 0xd5f9e1 });
  puck.add(rubber, turned([[0, -.022], [.055, -.022], [.069, -.015], [.072, -.006],
    [.072, .011], [.066, .022], [.051, .027], [0, .027]], 24));
  puck.add(alloy, new THREE.TorusGeometry(.060, .009, 6, 24).rotateX(-Math.PI / 2), [0, .013, 0]);
  puck.add(glass, new THREE.TorusGeometry(.070, .004, 6, 24).rotateX(-Math.PI / 2), [0, .001, 0]);
  puck.add(glass, new THREE.CylinderGeometry(.045, .052, .010, 20), [0, .024, 0]);
  puck.add(flash, new THREE.CylinderGeometry(.026, .032, .007, 6), [0, .032, 0]);

  const samples = [];
  for (let i = 0; i < 3; i++) {
    const dot = new THREE.OctahedronGeometry(1).scale(.015 - i * .0035, .012 - i * .0025, .15 - i * .036)
      .translate(0, 0, .17 + i * .31);
    const color = new THREE.Color(0x86eddb).multiplyScalar(1 - .25 * i);
    const colors = new Float32Array(dot.getAttribute('position').count * 3);
    for (let j = 0; j < colors.length; j += 3) color.toArray(colors, j);
    dot.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    samples.push(dot);
  }
  const traceGeometry = mergeGeometries(samples)!;
  for (const sample of samples) sample.dispose();
  return { model: puck.build(), traceGeometry };
}

type Model = { root: THREE.Group; solid: THREE.Group };
type Visual = Model & (
  | { kind: 'drone'; left: THREE.Group; right: THREE.Group }
  | { kind: 'roller' | 'marker'; contact: ReturnType<typeof rollerContact>; signal: THREE.MeshBasicMaterial }
  | { kind: 'probe'; trace: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }
);

export function createActivityRenderer(ctx: RenderContext): {
  update(previous: readonly ActivityBody[], current: readonly ActivityBody[], alpha: number): void;
} {
  const materials = finishes();
  const drone = droneParts(materials);
  const roller = rollerParts(materials);
  const marker = rollerParts({ ...materials, orange: materials.mint });
  const probe = probeParts(materials);
  const bay = new THREE.Group();
  bay.name = 'W1 / live inspection models';
  // Enroll shared probe materials before any body spawns.
  const palette = new THREE.Mesh(new THREE.BufferGeometry(), Object.values(materials));
  palette.name = 'W1 / inspection material registration';
  palette.layers.disableAll();
  bay.add(palette);
  ctx.world.add(bay);

  function make(kind: Kind): Visual {
    const root = new THREE.Group();
    if (kind === 'drone') {
      const solid = drone.hull.clone();
      const left = drone.rotor.clone(), right = drone.rotor.clone();
      left.position.set(-.139, .019, .013);
      right.position.set(.139, .019, .013);
      solid.add(left, right);
      root.add(solid);
      return { kind, root, solid, left, right };
    }
    if (kind === 'roller' || kind === 'marker') {
      const source = kind === 'roller' ? roller : marker;
      const solid = source.model.clone();
      const contact = rollerContact(ctx.scene);
      root.add(solid, contact.shadow);
      return { kind, root, solid, signal: source.signal, contact };
    }
    const solid = probe.model.clone();
    const trace = new THREE.Mesh(probe.traceGeometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    root.add(solid, trace);
    return { kind, root, solid, trace };
  }

  const active = new Map<number, Visual>();
  const free: Record<Kind, Visual[]> = { drone: [], roller: [], probe: [], marker: [] };
  const allocated: Record<Kind, number> = { drone: 0, roller: 0, probe: 0, marker: 0 };
  const from = new Map<number, ActivityBody>(), to = new Map<number, ActivityBody>();
  const backwards = new THREE.Vector3(), trailAxis = new THREE.Vector3(0, 0, 1);
  const pending = new THREE.Color(0xe9ad54), recorded = new THREE.Color(0x76e7b6);

  return {
    update(previous, current, alpha) {
      alpha = THREE.MathUtils.clamp(alpha, 0, 1);
      from.clear();
      to.clear();
      for (const body of previous) from.set(body.id, body);
      for (const body of current) to.set(body.id, body);
      for (const [id, visual] of active) {
        if (to.get(id)?.kind === visual.kind) continue;
        visual.root.removeFromParent();
        free[visual.kind].push(visual);
        active.delete(id);
      }

      for (const body of to.values()) {
        const { id, kind } = body;
        let visual = active.get(id);
        if (!visual) {
          visual = free[kind].pop();
          if (!visual) {
            if (allocated[kind] >= capacity[kind]) continue;
            visual = make(kind);
            allocated[kind]++;
          }
          active.set(id, visual);
          visual.root.name = `W1 / ${kind} ${id}`;
          bay.add(visual.root);
        }

        const old = from.get(id);
        const start = old?.kind === kind ? old : body;
        const radius = lerp(start.radius, body.radius, alpha);
        const scale = radius / nominalRadius[kind];
        visual.root.position.set(lerp(start.x, body.x, alpha), lerp(start.y, body.y, alpha), lerp(start.z, body.z, alpha));
        visual.solid.scale.setScalar(scale);
        const yaw = angleAt(start.yaw, body.yaw, alpha);
        // Local forward is -Z; positive gameplay yaw turns it toward +X.
        const roll = kind === 'roller' || kind === 'marker' ? angleAt(start.roll, body.roll, alpha) : 0;
        visual.solid.rotation.set(-roll, -yaw, 0, 'YXZ');

        if (visual.kind === 'drone') {
          const spin = (start.phase + modulo(body.phase - start.phase, 1) * alpha) * tau;
          visual.left.rotation.y = spin;
          visual.right.rotation.y = -spin;
        } else if (visual.kind === 'roller' || visual.kind === 'marker') {
          visual.signal.color.copy(body.phase > 0 ? recorded : pending);
          visual.contact.update(visual.root.position, radius);
        } else if (visual.kind === 'probe') {
          // A short sample trace from snapshot displacement only; neither pose nor lifetime advances here.
          const travel = backwards.set(start.x - body.x, start.y - body.y, start.z - body.z).length();
          visual.trace.visible = travel > .002;
          if (visual.trace.visible) {
            backwards.divideScalar(travel);
            visual.trace.position.copy(backwards).multiplyScalar(.060 * scale);
            visual.trace.quaternion.setFromUnitVectors(trailAxis, backwards);
            visual.trace.scale.set(scale, scale, Math.min(.38 * scale, 1.65 * travel));
            const life = lerp(start.phase, body.phase, alpha);
            visual.trace.material.opacity = .48 * THREE.MathUtils.smoothstep(life, 0, .28);
          }
        }
      }
    },
  };
}
