import * as THREE from 'three';

export type Point = [x: number, y: number, z: number];
type Vertex = [...Point, light?: number | Point, grain?: [number, number]];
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
export const pigments = ['white', 'skin', 'hair', 'coat', 'shirt', 'trim', 'trousers', 'leather', 'bag', 'iris'] as const;
export const paletteOffset = count * 4, gazeOffset = paletteOffset + pigments.length, rowWidth = gazeOffset + 1;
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
  private joint = pelvis;
  private seam?: Binding;
  private upper?: Seam;
  detail: number;

  constructor(detail: number) {
    this.detail = detail;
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

  grid(ink: Ink, columns: number, rows: number,
    sample: (u: number, v: number, row: number) => Vertex, loop: boolean | 'seam' = true) {
    const color = new THREE.Color(typeof ink === 'number' ? ink : 0xffffff);
    const slot = typeof ink === 'string' ? pigments.indexOf(ink) : 0;
    const width = columns + Number(loop !== true);
    const origin = this.joint.at;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < width; i++) {
      const [x, y, z, light = 1, grain] = sample(i / columns, j / rows, j);
      const k = this.positions.length / 3;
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
