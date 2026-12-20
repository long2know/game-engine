import * as THREE from 'three';
import { movingReceiver } from '../../daylight';

export const tau = Math.PI * 2, sides = [-1, 1];
export type Point = [x: number, y: number, z: number];
export type Ring = [...Point, width: number, depth?: number, light?: number, tint?: number];
export const seatHeight = 1.53;
export const grip = (s: number): Point => [s * .15, 1.76, -.39];
export const stirrup = (s: number): Point => [s * .38, .84, -.16];
export const ear = (s: number): Point => [s * .067, 1.895, -1.062];
type Vertex = [point: Point, light?: number, tint?: number, grain?: [number, number]];
export type Joint = THREE.Bone & { slot: number };
export type Weight = Joint | [Joint, Joint, number];
type Binding = Weight | ((v: number, row: number, u: number) => Weight);
type Finish = 'coat' | 'hair' | 'hide' | 'wool' | 'horn' | 'metal' | 'wet';
const finishes: Record<Finish, number> = { coat: 0, hair: 1, hide: 2, wool: 3, horn: 4, metal: 5, wet: 6 };

// The comb and the mottling live on the unposed surface. Mipmaps soften
// individual fibres to a continuous highlight on the far side of a lock.
function coat() {
  const n = 128, data = new Uint8Array(n * n * 4);
  let seed = 873;
  const noise = () => (seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 24;
  const streak = Array.from({ length: n }, noise);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (n * y + x) * 4, u = tau * x / n, v = tau * y / n;
    const w = x + n + 1.3 * Math.sin(v + 2 * u) + .51 * Math.sin(4 * v - u);
    const k = Math.floor(w);
    data[i] = 127 + 51 * Math.cos(3 * u + 4 * v) + 38 * Math.sin(5 * v - 2 * u) + 37 * Math.sin(7 * u + 3 * v);
    data[i + 1] = noise();
    data[i + 2] = THREE.MathUtils.lerp(streak[k % n], streak[(k + 1) % n], w - k);
    data[i + 3] = 127 + 57 * Math.cos(32 * u) + 51 * Math.cos(32 * v);
  }
  const grain = new THREE.DataTexture(data, n, n);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ name: 'Roma / sauro', vertexColors: true,
    roughness: .61, side: THREE.DoubleSide });
  m.userData.finish = 'cloth';
  m.userData.noShadow = m.userData.movingShadow = true;
  m.addEventListener('dispose', () => grain.dispose());
  m.onBeforeCompile = shader => {
    shader.uniforms.horseGrain = { value: grain };
    const varying = 'centroid varying vec3 vHorse;\n';
    shader.vertexShader = varying + 'attribute vec3 surface;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHorse = surface;');
    shader.fragmentShader = varying + 'uniform sampler2D horseGrain;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        vec2 fibre = vHorse.xy;
        float kind = vHorse.z;
        vec4 tuft = texture2D(horseGrain, fibre * vec2(1.53, 1.02)) - .5;
        vec4 nap = texture2D(horseGrain, fibre * vec2(7.7, 2.8) + .047 * tuft.r) - .5;
        if (kind < .5) {
          float gloss = .056 * tuft.r + .04 * nap.b + .113 * nap.g;
          diffuseColor.rgb *= 1. + gloss;
          roughnessFactor = .565 - .21 * gloss;
        } else if (kind < 1.5) {
          float strands = .62 * nap.b + .33 * tuft.b + .18 * nap.g;
          diffuseColor.rgb *= 1. + strands;
          roughnessFactor = .625 - .14 * strands;
        } else if (kind < 2.5) {
          diffuseColor.rgb *= 1. + .21 * nap.g + .092 * nap.r;
          roughnessFactor = .43 + .13 * nap.g;
        } else if (kind < 3.5) {
          vec2 quilt = vec2(fibre.x + fibre.y, fibre.x - fibre.y) * 13.;
          vec2 seam = abs(fract(quilt) - .5);
          float thread = 1. - smoothstep(.01, .053 + .35 * fwidth(quilt.x), min(seam.x, seam.y));
          diffuseColor.rgb *= 1. + .23 * nap.a + .17 * nap.g - .37 * thread;
          roughnessFactor = .87;
        } else if (kind < 4.5) {
          diffuseColor.rgb *= 1. + .31 * nap.b;
        } else roughnessFactor = kind < 5.5 ? .285 : .16;
      `).replace('#include <metalnessmap_fragment>', /* glsl */`
        #include <metalnessmap_fragment>
        if (kind > 4.5 && kind < 5.5) metalnessFactor = .62;
      `).replace('#include <aomap_fragment>', /* glsl */`
        #include <aomap_fragment>
        if (kind < 1.5) {
          float edge = 1. - saturate(dot(normal, geometryViewDir));
          vec3 hair = sqrt(max(vec3(.0), diffuseColor.rgb));
          reflectedLight.directSpecular *= kind < .5 ? .66 : .41;
          reflectedLight.indirectSpecular *= .61;
          reflectedLight.indirectDiffuse += irradiance * hair * edge * edge * (kind < .5 ? .058 : .104);
        }
      `).replace('#include <opaque_fragment>', /* glsl */`
        #include <opaque_fragment>
        bool diffuseSkin = false;
        ${movingReceiver}
      `);
  };
  return m;
}

export class HorseForm {
  readonly high: boolean;
  private bones: Joint[] = [];
  private xyz: number[] = [];
  private rgb: number[] = [];
  private grain: number[] = [];
  private slots: number[] = [];
  private weights: number[] = [];
  private triangles: number[] = [];

  constructor(high: boolean) { this.high = high; }

  private joint() {
    const bone = Object.assign(new THREE.Bone(), { slot: this.bones.length });
    this.bones.push(bone);
    return bone;
  }

  readonly body = this.joint();
  readonly neck = this.joint();
  readonly head = this.joint();
  readonly blink = this.joint();
  readonly forelock = this.joint();
  readonly ears = sides.map(() => this.joint());
  readonly hands = sides.map(() => this.joint());
  readonly reinLoop = this.joint();
  readonly mane = Array.from({ length: 13 }, () => ({ roots: this.joint(), ends: this.joint() }));
  readonly tail = Array.from({ length: 7 }, () => this.joint());
  readonly legs = [true, false].flatMap(front => sides.map(s => {
    const x = s * (front ? .145 : .153), z = front ? -.587 : .549;
    return {
      front, s,
      origin: new THREE.Vector3(s * .181, front ? 1.119 : 1.194, front ? -.65 : .531),
      bend: new THREE.Vector3(s * (front ? .148 : .18), front ? .824 : .836, front ? -.474 : .292),
      joint: new THREE.Vector3(x, front ? .518 : .523, front ? -.53 : .625),
      fetlock: new THREE.Vector3(x, .201, z + .07),
      coronet: new THREE.Vector3(x, .077, z + .02),
      sole: new THREE.Vector3(x, 0, z),
      upper: this.joint(), lower: this.joint(), cannon: this.joint(), pastern: this.joint(), hoof: this.joint(),
    };
  }));

  grid(bind: Binding, finish: Finish, color: number, n: number, rows: number,
    sample: (u: number, v: number, j: number) => Vertex, loop = true) {
    const width = loop ? n : n + 1;
    const dye = new THREE.Color();
    for (let j = 0; j <= rows; j++) for (let i = 0; i < width; i++) {
      const u = i / n, v = j / rows, k = this.xyz.length / 3;
      const [[x, y, z], light = 1, hex = color, uv] = sample(u, v, j);
      this.xyz.push(x, y, z);
      dye.setHex(hex).multiplyScalar(light);
      this.rgb.push(dye.r, dye.g, dye.b);
      this.grain.push(uv?.[0] ?? y + .63 * x, uv?.[1] ?? z - .45 * x, finishes[finish]);
      const weight = typeof bind === 'function' ? bind(v, j, u) : bind;
      if (Array.isArray(weight)) {
        this.slots.push(weight[0].slot, weight[1].slot, 0, 0);
        this.weights.push(1 - weight[2], weight[2], 0, 0);
      } else {
        this.slots.push(weight.slot, 0, 0, 0);
        this.weights.push(1, 0, 0, 0);
      }
      if (!j || i === n) continue;
      const l = i + 1 === width ? k - i : k + 1;
      this.triangles.push(k - width, l - width, k, k, l - width, l);
    }
  }

  sweep(bind: Binding, finish: Finish, color: number, rings: Ring[], n = 6, across: Point = [1, 0, 0]) {
    const t = new THREE.Vector3(), a = new THREE.Vector3(...across), b = new THREE.Vector3();
    let length = 0;
    this.grid(bind, finish, color, n, rings.length - 1, (u, _, j) => {
      const [x, y, z, w, d = w, light = 1, tint] = rings[j];
      if (!u) {
        const p = rings[Math.max(0, j - 1)], q = rings[Math.min(j + 1, rings.length - 1)];
        length += Math.hypot(x - p[0], y - p[1], z - p[2]);
        t.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
        if (Math.abs(a.dot(t)) > .985) Math.abs(t.y) > .95 ? a.set(1, 0, 0) : a.set(0, 1, 0);
        b.crossVectors(t, a).normalize();
        a.crossVectors(b, t);
      }
      const c = Math.cos(tau * u), h = w * c, r = d * Math.sin(tau * u);
      return [[x + h * a.x + r * b.x, y + h * a.y + r * b.y, z + h * a.z + r * b.z],
        light * (.94 + .07 * c), tint, [h + rings[0][2], length]];
    });
  }

  line(bind: Binding, finish: Finish, tint: number, points: Point[], r: number, n = 5,
    across?: Point, thickness = r) {
    this.sweep(bind, finish, tint, points.map(p => [...p, r, thickness]), n, across);
  }

  oval(bind: Binding, finish: Finish, tint: number, [x, y, z]: Point, w: number, h: number, d: number,
    n = this.high ? 12 : 8) {
    this.grid(bind, finish, tint, n, n / 2, (u, v) => {
      const r = Math.sin(Math.PI * v);
      return [[x + w * r * Math.sin(tau * u), y + h * Math.cos(Math.PI * v), z - d * r * Math.cos(tau * u)],
        1.14 - .39 * v];
    });
  }

  mesh() {
    const g = new THREE.BufferGeometry().setIndex(this.triangles);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute('surface', new THREE.Float32BufferAttribute(this.grain, 3));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.slots, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4));
    g.computeVertexNormals();
    this.xyz = []; this.rgb = []; this.grain = []; this.slots = []; this.weights = []; this.triangles = [];
    const m = coat(), mesh = new THREE.SkinnedMesh(g, m);
    // Joint transforms are evaluated directly in metres about the saddle.
    // Keep far-away world translations out of the float bone texture.
    mesh.bindMode = THREE.DetachedBindMode;
    mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    m.addEventListener('dispose', () => mesh.skeleton.dispose());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.26);
    mesh.name = m.name;
    mesh.raycast = () => {};
    return mesh;
  }
}

export type Leg = HorseForm['legs'][number];
