import * as THREE from 'three';
import type { Point } from '../football/stadium-geometry';

const { sin, cos, PI } = Math;
const { lerp, smoothstep } = THREE.MathUtils;
const bone = 0xfff9df, steel = 0xc7dbdf, charcoal = 0x152735;

// Build each equipment type once; its rails, lacing and tape share a draw.
class Shape {
  private vertices: number[] = [];
  private inks: number[] = [];
  private faces: number[] = [];

  grid(ink: number, cols: number, rows: number, sample: (u: number, v: number, j: number) => Point) {
    const color = new THREE.Color(ink);
    for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
      const a = this.vertices.length / 3, b = a + 1 - (i === cols - 1 ? cols : 0);
      this.vertices.push(...sample(i / cols, j / rows, j));
      this.inks.push(color.r, color.g, color.b);
      if (j < rows) this.faces.push(a, a + cols, b, b, a + cols, b + cols);
    }
  }

  oval(ink: number, [x, y, z]: Point, w: number, h: number, d: number) {
    this.grid(ink, 10, 6, (u, v) => [x + w * sin(v * PI) * cos(2 * PI * u),
      y - h * cos(v * PI), z + d * sin(v * PI) * sin(2 * PI * u)]);
  }

  wire(ink: number, radius: number, path: Point[], sides = 5) {
    const tangent = new THREE.Vector3(), side = new THREE.Vector3(), normal = new THREE.Vector3();
    this.grid(ink, sides, path.length - 1, (u, _v, j) => {
      if (!u) {
        tangent.fromArray(path[Math.min(path.length - 1, j + 1)])
          .sub(normal.fromArray(path[Math.max(0, j - 1)])).normalize();
        if (!j) Math.abs(tangent.y) > .85 ? side.set(1, 0, 0) : side.set(0, 1, 0);
        side.projectOnPlane(tangent).normalize();
        normal.crossVectors(side, tangent);
      }
      const [x, y, z] = path[j], c = radius * cos(2 * PI * u), s = radius * sin(2 * PI * u);
      return [x + side.x * c + normal.x * s, y + side.y * c + normal.y * s, z + side.z * c + normal.z * s];
    });
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.inks, 3));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    return g;
  }
}

export const short = { shaft: .84, height: .34, width: .124, handle: .08, grip: .43 };
export const pole = { shaft: 1.43, height: .34, width: .124, handle: .24, grip: .51 };
export const goalie = { shaft: .98, height: .49, width: .216, handle: .2, grip: .5 };

function stick(spec: typeof short, low: boolean) {
  const shape = new Shape();
  const { shaft, height, width } = spec;
  const keeper = spec === goalie;
  function wrap(from: number, to: number, color: number, r: number) {
    shape.wire(color, r, [[0, from, 0], [0, to, 0]], 8);
  }
  wrap(0, shaft, steel, .021);
  wrap(0, .21, charcoal, .023);
  wrap(.002, .043, bone, .026);
  wrap(.164, .19, 0x38c5be, .024);
  wrap(shaft - .16, shaft - .06, charcoal, .022);
  wrap(shaft - .12, shaft - .106, bone, .024);
  wrap(shaft - .065, shaft + .024, bone, .031);
  shape.oval(charcoal, [0, 0, 0], .028, .008, .028);

  function edge(t: number) {
    return width * (.21 + .75 * smoothstep(t, 0, .82) + .094 * sin(PI * t) - .09 * t ** 10);
  }
  function pocket(x: number, t: number): Point {
    const depth = keeper ? .14 : .077;
    return [x * edge(t), shaft + height * (t - .058 * x * x * t ** 5),
      depth * (1 - x * x) * sin(PI * t) + .026 * t * t];
  }
  const steps = low ? 7 : 11;
  for (const s of [-1, 1]) {
    const rail = Array.from({ length: steps + 1 }, (_, i) => pocket(s, i / steps));
    const brace = rail.map(([x, y, z], i): Point =>
      [x, y, z + .034 * sin(PI * i / steps)]);
    shape.wire(bone, .013, rail, 6);
    shape.wire(bone, .008, brace);
    for (let i = 1; i < steps; i += 2) shape.wire(bone, .005, [rail[i - 1], brace[i], rail[i + 1]]);
  }
  shape.wire(bone, .015, Array.from({ length: 9 }, (_, i) => pocket(i / 4 - 1, 1)), 7);
  shape.wire(bone, .015, [pocket(-1, 0), pocket(1, 0)]);

  // Cross both runs of string on the same curved pocket, not a flat decal.
  const cols = low ? 4 : keeper ? 8 : 6, rows = low ? 7 : keeper ? 12 : 10;
  for (const s of [-1, 1]) for (let start = 1 - rows; start < cols; start++) {
    const cord: Point[] = [];
    for (let j = 0; j <= rows; j++) {
      const i = start + j;
      if (i >= 0 && i <= cols) cord.push(pocket(s * (2 * i / cols - 1), j / rows));
    }
    if (cord.length > 1) shape.wire(0xd6efe9, keeper ? .0035 : .0028, cord, 3);
  }
  for (const t of [.72, .82]) shape.wire(0xf7d379, .004,
    Array.from({ length: 9 }, (_, i) => pocket(i / 4 - 1, t)), 4);
  return shape.geometry();
}

function helmet(home: boolean, low: boolean) {
  const shape = new Shape();
  const shell = home ? 0x064762 : 0xc42a20, stripe = home ? 0x13ebcd : 0xfff9f1;
  const trim = home ? 0xffbd3f : 0x6b1725;
  shape.grid(shell, low ? 16 : 28, low ? 6 : 10, (u, v) => {
    const c = cos(2 * PI * u), s = sin(2 * PI * u);
    const bottom = -.088 + .146 * smoothstep(c, .17, .6);
    const y = lerp(bottom, .182, sin(v * PI * .5));
    const r = Math.max(0, 1 - (Math.max(0, y - .02) / .162) ** 2) ** .45;
    return [-.012 + .15 * c * r, y, .131 * s * r];
  });
  shape.oval(shell, [.111, .071, 0], .098, .017, .151);
  shape.wire(trim, .007, [[.106, .067, -.149], [.176, .063, -.105], [.205, .065, 0],
    [.176, .063, .105], [.106, .067, .149]]);
  for (const s of [-1, 1]) {
    shape.oval(shell, [.003, -.032, s * .102], .075, .084, .035);
    shape.oval(charcoal, [.009, -.034, s * .137], .012, .017, .003);
    shape.wire(stripe, .011, Array.from({ length: 10 }, (_, i): Point => {
      const a = .35 + i * .315;
      return [-.012 + .15 * cos(a), .019 + .164 * sin(a), s * .022];
    }));
    for (const y of [.016, .047]) shape.wire(stripe, .009, [[-.129, y + .031, s * .082],
      [-.071, y + .016, s * .121], [.028, y - .018, s * .131]]);
    shape.wire(steel, .007, [[.019, -.052, s * .125], [.094, -.107, s * .112], [.141, -.137, s * .046]]);
    shape.wire(steel, .005, [[.153, .068, s * .107], [.162, -.038, s * .094], [.131, -.122, s * .058]]);
    shape.wire(charcoal, .005, [[.18, .064, s * .041], [.184, -.057, s * .04], [.157, -.131, s * .035]]);
  }
  for (const y of [-.017, -.055, -.092]) {
    const x = y < -.08 ? .166 : .18;
    shape.wire(steel, .006, [[.049, y, -.127], [.137, y, -.111], [x, y, -.064],
      [x + .006, y, 0], [x, y, .064], [.137, y, .111], [.049, y, .127]]);
  }
  shape.oval(shell, [.135, -.135, 0], .039, .026, .079);
  shape.oval(stripe, [.164, -.13, 0], .013, .012, .052);
  return shape.geometry();
}

function glove(home: boolean) {
  const shape = new Shape();
  const color = home ? 0x064860 : 0xaf201f;
  shape.oval(color, [0, 0, 0], .086, .089, .083);
  for (let i = -1; i <= 1; i++) {
    shape.oval(i === 0 ? (home ? 0x18dcc5 : 0xf64d39) : bone, [0, i * .048, 0],
      .09 - .009 * i * i, .02, .088 - .008 * i * i);
  }
  return shape.geometry();
}

export function gear(scene: THREE.Scene, low: boolean) {
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true, side: THREE.DoubleSide, shininess: 38, specular: 0x434752,
  });
  const batches: THREE.InstancedMesh[] = [];
  function batch(geometry: THREE.BufferGeometry) {
    const mesh = new THREE.InstancedMesh(geometry, material, 20);
    mesh.castShadow = !low;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batches.push(mesh);
    scene.add(mesh);
    return (m: THREE.Matrix4) => mesh.setMatrixAt(mesh.count++, m);
  }
  const shafts = new Map([short, pole, goalie].map(spec => [spec, batch(stick(spec, low))]));
  const heads = [batch(helmet(true, low)), batch(helmet(false, low))];
  const hands = [batch(glove(true)), batch(glove(false))];
  return {
    shafts, heads, hands,
    begin() { for (const m of batches) m.count = 0; },
    finish() { for (const m of batches) m.instanceMatrix.needsUpdate = true; },
  };
}
