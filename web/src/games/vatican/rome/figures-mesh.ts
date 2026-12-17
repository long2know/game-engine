import * as THREE from 'three';

export type Point = [x: number, y: number, z: number];
type Vertex = [...Point, light?: number | Point, grain?: [number, number], follow?: number];
export type Ring = [y: number, width: number, depth: number, z?: number, x?: number, light?: number];
export const turn = 2 * Math.PI;

// Rest positions in metres relative to the pelvis. All the garments and
// hairstyles use this same pattern, even when their meshes are drawn separately.
let count = 0;
function joint(x: number, y: number, z = 0) {
  return { index: count++, at: new THREE.Vector3(x, y, z), inverse: new THREE.Matrix4().makeTranslation(-x, -y, -z) };
}
export type Joint = ReturnType<typeof joint>;
export const pelvis = joint(0, 0), chest = joint(0, .105), head = joint(0, .69, -.035), eyes = joint(0, .688, -.035);
export const sides = [-1, 1].map(s => ({
  s, hip: joint(s * .092, 0), knee: joint(s * .092, -.433), ankle: joint(s * .092, -.856),
  shoulder: joint(s * .193, .479), elbow: joint(s * .193, .174), hand: joint(s * .193, -.089),
  fingers: joint(s * .193, -.169),
}));
export const pigments = ['white', 'skin', 'hair', 'coat', 'shirt', 'trim', 'trousers', 'leather', 'bag', 'iris', 'face'] as const;
export const paletteOffset = count * 4, gazeOffset = paletteOffset + pigments.length;
export const expressionOffset = gazeOffset + 1, detailOffset = expressionOffset + 1;
export const shadeOffset = detailOffset + 1, shadeCount = 3 + 3 * sides.length, rowWidth = shadeOffset + shadeCount;
type Dye = typeof pigments[number];
type Ink = Dye | number | ((row: number) => Dye);
type Seam = [joint: Joint, start: number, end: number];
type Binding = Seam | ((x: number, y: number, z: number) => Seam);

export class Pattern {
  private positions: number[] = [];
  private colors: number[] = [];
  private grain: number[] = [];
  private bindings: number[] = [];
  private triangles: number[] = [];
  private joins: number[] = [];
  private muscle?: { first: number; weights: number[] };
  private follows: number[] = [];
  private joint = pelvis;
  private seam?: Binding;
  private upper?: Seam;
  detail: number;

  constructor(detail: number) {
    this.detail = detail;
  }

  // The local sun map resolves about three centimetres per texel. The
  // shoulder, hands and soles matter there, but seams and lashes do not.
  static silhouette() {
    const b = new Pattern(0);
    b.bind(pelvis, [chest, .02, .19]);
    b.loft('coat', [[-.048, .149, .092], [.14, .155, .102], [.391, .18, .114],
      [.473, .175, .091], [.519, .086, .069], [.603, .043, .043]]);
    b.bind(head);
    b.oval('hair', [0, .008, .009], .078, .119, .093);
    for (const { hip, ankle, knee, shoulder, elbow, hand } of sides) {
      b.bind(hip, [knee, -.363, -.477]);
      b.loft('trousers', [[-.826, .049, .054], [-.422, .06, .064], [-.157, .079, .087], [.009, .075, .091]]);
      b.bind(ankle);
      b.loft('leather', [[-.087, .046, .113, -.056], [-.028, .046, .113, -.056], [.02, .037, .05]]);
      b.bind(shoulder, [elbow, -.25, -.37]);
      b.loft('coat', [[-.555, .03, .031], [-.307, .046, .048], [-.067, .057, .059], [.014, .041, .042]]);
      b.bind(hand);
      b.oval('skin', [0, -.073, 0], .021, .076, .038);
    }
    return b.geometry();
  }

  n(high: number, low: number, far: number) {
    return this.detail === 2 ? high : this.detail ? low : far;
  }

  // Local coordinates at the first joint; blend into the second over a
  // short band. Knees, elbows and the waist remain continuous as they flex.
  bind(a: Joint, seam?: Binding, upper?: Seam) {
    this.joint = a;
    this.seam = seam;
    this.upper = upper;
  }

  // Baked head coordinates are in tenths of a millimetre relative to
  // the head pivot. Mirror Z and reverse the winding to face local -Z.
  face(form: number[], surface: { quads: number[]; shade: number[]; blink: number[]; uv: number[]; motion: number[] }) {
    const { quads, shade, blink, uv } = surface;
    const first = this.positions.length / 3, slot = pigments.indexOf('face');
    this.muscle = { first, weights: surface.motion };
    for (let i = 0; i < shade.length; i++) {
      const light = Math.round(32767 * shade[i] / 255);
      this.positions.push(form[3 * i] / 10000, head.at.y + form[3 * i + 1] / 10000, head.at.z - form[3 * i + 2] / 10000);
      this.colors.push(light, light, light);
      this.grain.push(uv[2 * i], uv[2 * i + 1]);
      this.bindings.push(head.index, eyes.index, blink[i], slot);
    }
    for (let i = 0; i < quads.length; i += 4) {
      const a = first + quads[i], b = first + quads[i + 1], c = first + quads[i + 2], d = first + quads[i + 3];
      this.triangles.push(a, d, b, b, d, c);
    }
  }

  grid(ink: Ink, columns: number, rows: number,
    sample: (u: number, v: number, row: number) => Vertex, loop: boolean | 'seam' = true) {
    const color = new THREE.Color(typeof ink === 'number' ? ink : 0xffffff);
    const slot = typeof ink === 'string' ? pigments.indexOf(ink) : 0;
    const width = columns + Number(loop !== true);
    const origin = this.joint.at;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < width; i++) {
      const [x, y, z, light = 1, grain, follow] = sample(i / columns, j / rows, j);
      const k = this.positions.length / 3;
      if (follow !== undefined) this.follows.push(k, follow);
      const seam = this.upper && y > this.upper[1] ? this.upper :
        typeof this.seam === 'function' ? this.seam(x, y, z) : this.seam;
      const weight = seam ? Math.round(255 * THREE.MathUtils.smoothstep((y - seam[1]) / (seam[2] - seam[1]), 0, 1)) : 0;
      const other = seam ? seam[0].index : this.joint.index;
      this.positions.push(origin.x + x, origin.y + y, origin.z + z);
      const r = typeof light === 'number' ? light : light[0];
      const g = typeof light === 'number' ? light : light[1];
      const b = typeof light === 'number' ? light : light[2];
      this.colors.push(Math.round(color.r * r * 32767), Math.round(color.g * g * 32767), Math.round(color.b * b * 32767));
      this.grain.push(Math.round((grain ? grain[0] : x + .53 * z) * 32767),
        Math.round((grain ? grain[1] : y - .29 * z) * 32767));
      // Fully transferred vertices need only one joint fetch on the GPU.
      this.bindings.push(weight === 255 ? other : this.joint.index, other, weight === 255 ? 0 : weight,
        typeof ink === 'function' ? pigments.indexOf(ink(j)) : slot);
      if (loop === 'seam' && i === columns) this.joins.push(k - columns, k);
      if (!j || i === columns) continue;
      const l = i + 1 === width ? k + 1 - width : k + 1;
      this.triangles.push(k - width, k, l - width, l - width, k, l);
    }
  }

  loft(ink: Ink, profile: Ring[], n = this.n(12, 9, 6), fold = 0, power = 1) {
    this.grid(ink, n, profile.length - 1, (u, _, j) => {
      const [y, w, d, z = 0, x = 0, shade = 1] = profile[j];
      const a = u * turn, s = Math.sin(a), c = Math.cos(a);
      const wave = fold * (Math.sin(5 * a + y * 22) + .62 * Math.sin(3 * a - y * 38));
      return [x + Math.sign(s) * Math.abs(s) ** power * w * (1 + wave),
        y + wave * .108, z - Math.sign(c) * Math.abs(c) ** power * d * (1 + wave), shade * (1 + 1.7 * wave)];
    });
  }

  oval(ink: Ink, [x, y, z]: Point, w: number, h: number, d: number, n = this.n(8, 6, 5)) {
    this.grid(ink, n, Math.max(3, n >> 1), (u, v) => {
      const a = u * turn, r = Math.sin(v * Math.PI);
      return [x + w * r * Math.sin(a), y - h * Math.cos(v * Math.PI), z - d * r * Math.cos(a), .75 + .32 * v];
    });
  }

  line(ink: Ink, radius: number, points: Point[], n = 4) {
    const path = points.map(p => new THREE.Vector3(...p));
    const along = new THREE.Vector3(), across = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
    this.grid(ink, n, points.length - 1, (u, _, j) => {
      if (!u) {
        along.subVectors(path[Math.min(j + 1, path.length - 1)], path[Math.max(0, j - 1)]).normalize();
        if (Math.abs(along.dot(up)) > .98) up.set(1, 0, 0);
        across.crossVectors(along, up).normalize();
        up.crossVectors(across, along);
      }
      const a = radius * Math.sin(turn * u), b = radius * Math.cos(turn * u), p = path[j];
      return [p.x + across.x * a + up.x * b, p.y + across.y * a + up.y * b, p.z + across.z * a + up.z * b];
    });
  }

  geometry() {
    const mesh = new THREE.InstancedBufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    // Keep positions in metres at full precision. A half-range colour leaves
    // room for highlights; joint and palette indices fit in single bytes.
    mesh.setAttribute('color', new THREE.Uint16BufferAttribute(this.colors, 3, true));
    mesh.setAttribute('uv', new THREE.Int16BufferAttribute(this.grain, 2, true));
    mesh.setAttribute('binding', new THREE.Uint8BufferAttribute(this.bindings, 4));
    if (this.muscle) {
      const { first, weights } = this.muscle, n = this.positions.length / 3;
      const lift = new Int8Array(n * 4), part = new Int8Array(n * 3);
      const attach = (to: number, source: number) => {
        for (let k = 0; k < 4; k++) lift[4 * to + k] = weights[7 * source + k];
        for (let k = 0; k < 3; k++) part[3 * to + k] = weights[7 * source + 4 + k];
      };
      for (let i = 0; i < weights.length / 7; i++) attach(first + i, i);
      for (let i = 0; i < this.follows.length; i += 2) attach(this.follows[i], this.follows[i + 1]);
      mesh.setAttribute('lift', new THREE.BufferAttribute(lift, 4));
      mesh.setAttribute('part', new THREE.BufferAttribute(part, 3));
    }
    mesh.setIndex(this.triangles);
    mesh.computeVertexNormals();
    const normal = mesh.getAttribute('normal'), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < this.joins.length; i += 2) {
      const j = this.joins[i], k = this.joins[i + 1];
      a.fromBufferAttribute(normal, j).add(b.fromBufferAttribute(normal, k)).normalize();
      normal.setXYZ(j, a.x, a.y, a.z);
      normal.setXYZ(k, a.x, a.y, a.z);
    }
    const packed = new Int16Array(normal.array.length);
    for (let i = 0; i < packed.length; i++) packed[i] = Math.round(normal.array[i] * 32767);
    mesh.setAttribute('normal', new THREE.BufferAttribute(packed, 3, true));
    return mesh;
  }
}
