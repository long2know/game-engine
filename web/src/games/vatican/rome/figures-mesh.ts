import * as THREE from 'three';

export type Point = [x: number, y: number, z: number];
type Vertex = [...Point, light?: number];
export type Ring = [y: number, width: number, depth: number, z?: number, x?: number, light?: number];
export const turn = 2 * Math.PI;

// Rest positions in metres relative to the pelvis. All the garments and
// hairstyles use this same pattern, even when their meshes are drawn separately.
let count = 0;
function joint(x: number, y: number, z = 0) {
  return { index: count++, at: new THREE.Vector3(x, y, z), inverse: new THREE.Matrix4().makeTranslation(-x, -y, -z) };
}
export type Joint = ReturnType<typeof joint>;
export const pelvis = joint(0, 0), chest = joint(0, .105), head = joint(0, .69, -.035), eyes = joint(0, .692, -.035);
export const sides = [-1, 1].map(s => ({
  s, hip: joint(s * .092, 0), knee: joint(s * .092, -.433), ankle: joint(s * .092, -.856),
  shoulder: joint(s * .193, .479), elbow: joint(s * .193, .174), hand: joint(s * .193, -.089),
  fingers: joint(s * .193, -.169),
}));
export const pigments = ['white', 'skin', 'hair', 'coat', 'shirt', 'trim', 'trousers', 'leather', 'bag'] as const;
export const paletteOffset = count * 4, rowWidth = paletteOffset + pigments.length;
type Dye = typeof pigments[number];
type Ink = Dye | number | ((row: number) => Dye);
type Seam = [joint: Joint, start: number, end: number];

export class Pattern {
  private positions: number[] = [];
  private colors: number[] = [];
  private bindings: number[] = [];
  private triangles: number[] = [];
  private joint = pelvis;
  private seam?: Seam;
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
  bind(a: Joint, seam?: Seam, upper?: Seam) {
    this.joint = a;
    this.seam = seam;
    this.upper = upper;
  }

  grid(ink: Ink, columns: number, rows: number,
    sample: (u: number, v: number, row: number) => Vertex, loop = true) {
    const color = new THREE.Color(typeof ink === 'number' ? ink : 0xffffff);
    const slot = typeof ink === 'string' ? pigments.indexOf(ink) : 0;
    const width = columns + Number(!loop);
    const origin = this.joint.at;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < width; i++) {
      const [x, y, z, light = 1] = sample(i / columns, j / rows, j);
      const k = this.positions.length / 3;
      const seam = this.upper && y > this.upper[1] ? this.upper : this.seam;
      const weight = seam ? THREE.MathUtils.smoothstep((y - seam[1]) / (seam[2] - seam[1]), 0, 1) : 0;
      this.positions.push(origin.x + x, origin.y + y, origin.z + z);
      this.colors.push(color.r * light, color.g * light, color.b * light);
      this.bindings.push(this.joint.index, seam ? seam[0].index : this.joint.index, weight,
        typeof ink === 'function' ? pigments.indexOf(ink(j)) : slot);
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
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    mesh.setAttribute('binding', new THREE.Float32BufferAttribute(this.bindings, 4));
    mesh.setIndex(this.triangles);
    mesh.computeVertexNormals();
    return mesh;
  }
}
