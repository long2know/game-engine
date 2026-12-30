import * as THREE from 'three';

const { sin, cos, abs, PI } = Math;
export const turn = PI * 2;
export const bell = (x: number) => Math.exp(-x * x);
export const round = (x: number, power = .8) => Math.sign(x) * abs(x) ** power;

export type Point = [x: number, y: number, z: number];
export type Ring = [y: number, depth: number, width: number, x?: number, z?: number, shade?: number];
export type Ink = [color: number, roughness: number, metal?: number];
export type Joint = THREE.Bone & { slot: number };
type Blend = (y: number) => [joint: Joint, amount: number];
type Vertex = [...Point, shade?: number, pigment?: Ink, warmth?: number, sheen?: number];

export function palette(home: boolean) {
  const ink = (blue: number, red: number, roughness: number, metal = 0): Ink =>
    [home ? blue : red, roughness, metal];
  return {
    home,
    skin: ink(0x99583e, 0xcf875e, .555),
    damp: ink(0x9c5b40, 0xd28a61, .438),
    blush: ink(0x9b513d, 0xc87554, .55),
    lip: ink(0x844037, 0xad5144, .43),
    hair: ink(0x191619, 0x281915, .68),
    dark: ink(0x161017, 0x180f12, .68),
    satin: ink(0x008b92, 0xd6192b, .45, .08),
    stripe: ink(0x0ad4c5, 0xf7f1e7, .42, .07),
    trim: ink(0xffc04e, 0xfff8ec, .37, home ? .35 : .09),
    piping: ink(0x072c42, 0x761326, .48),
    boot: ink(0x0b2436, 0xf1ece2, .51),
    outsole: ink(0x101720, 0x391e28, .69),
    glove: ink(0x00acb6, 0xeb231b, .28),
    palm: ink(0x076376, 0xa20f1e, .43),
    tape: ink(0xf3f1e6, 0xf3f1e6, .78),
  };
}
export type Kit = ReturnType<typeof palette>;

// Cubic section through measured stations. Use the same surface for the skin
// and its fine details so they meet, including around the jaw and temples.
export function profile(rings: Ring[], y: number) {
  let j = 0;
  while (j < rings.length - 2 && y > rings[j + 1][0]) j++;
  const a = rings[Math.max(0, j - 1)], b = rings[j], c = rings[j + 1], d = rings[Math.min(j + 2, rings.length - 1)];
  const h = c[0] - b[0], t = THREE.MathUtils.clamp((y - b[0]) / h, 0, 1);
  function at(i: number) {
    const lo = b[i] ?? 0, hi = c[i] ?? 0;
    const l = h * (hi - (a[i] ?? 0)) / (c[0] - a[0]), r = h * ((d[i] ?? 0) - lo) / (d[0] - b[0]);
    return lo + t * (l + t * (3 * (hi - lo) - 2 * l - r + t * (l + r - 2 * (hi - lo))));
  }
  return [at(1), at(2), at(3)];
}

export function tailor(low: boolean) {
  const bones: Joint[] = [], vertices: number[] = [], colors: number[] = [], finish: number[] = [];
  const joints: number[] = [], weights: number[] = [], faces: number[] = [];
  const color = new THREE.Color();
  const exertion = { value: 0 };
  const n = low ? 14 : 24;
  function joint(name: string, x = 0, y = 0, z = 0) {
    const bone = Object.assign(new THREE.Bone(), { name, slot: bones.length });
    bone.position.set(x, y, z);
    bones.push(bone);
    return bone;
  }

  function grid(bone: Joint, ink: Ink, cols: number, rows: number,
    sample: (u: number, v: number, j: number) => Vertex, wrap = true, blend?: Blend) {
    const base = vertices.length / 3, count = wrap ? cols : cols + 1, p = bone.position;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < count; i++) {
      const [x, y, z, shade = 1, pigment = ink, warmth = 0, sheen = 0] = sample(i / cols, j / rows, j);
      const [other, amount] = blend ? blend(y) : [bone, 0];
      vertices.push(p.x + x, p.y + y, p.z + z);
      joints.push(bone.slot, other.slot, 0, 0);
      weights.push(1 - amount, amount, 0, 0);
      color.setHex(pigment[0]).multiplyScalar(shade);
      colors.push(color.r, color.g, color.b);
      finish.push(pigment[1], pigment[2] ?? 0, warmth, sheen);
      if (i === cols || j === rows) continue;
      const a = base + j * count + i, b = i + 1 === count ? a - i : a + 1;
      faces.push(a, a + count, b, b, a + count, b + count);
    }
  }

  function loft(bone: Joint, ink: Ink, rings: Ring[], cols = n, blend?: Blend) {
    grid(bone, ink, cols, rings.length - 1, (u, _v, j) => {
      const [y, d, w, x = 0, z = 0, shade] = rings[j];
      return [x + d * cos(turn * u), y, z + w * sin(turn * u), shade];
    }, true, blend);
  }

  function oval(bone: Joint, ink: Ink, [x, y, z]: Point, d: number, h: number, w: number, cols = low ? 8 : 12) {
    grid(bone, ink, cols, Math.ceil(cols / 2), (u, v) => {
      const r = sin(PI * v);
      return [x + r * d * cos(turn * u), y - h * cos(PI * v), z + r * w * sin(turn * u), .74 + .26 * v];
    });
  }

  function cord(bone: Joint, ink: Ink, radius: number, path: Point[], taper = 0, blend?: Blend) {
    const along = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    grid(bone, ink, low ? 4 : 6, path.length - 1, (u, v, j) => {
      if (!u) {
        along.fromArray(path[Math.min(j + 1, path.length - 1)]).sub(b.fromArray(path[Math.max(0, j - 1)])).normalize();
        if (!j) abs(along.y) > .9 ? a.set(1, 0, 0) : a.set(0, 1, 0);
        a.projectOnPlane(along).normalize();
        b.crossVectors(a, along);
      }
      const r = radius * (1 - taper * (1 - sin(PI * v))), q = r * cos(turn * u), t = r * sin(turn * u);
      const [x, y, z] = path[j];
      return [x + a.x * q + b.x * t, y + a.y * q + b.y * t, z + a.z * q + b.z * t];
    }, true, blend);
  }

  function sew(name: string) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('finish', new THREE.Float32BufferAttribute(finish, 4));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    // One skin and one draw per athlete, including the embroidery. Satin,
    // leather and perspiration respond differently to the same ring lights.
    const material = new THREE.MeshStandardMaterial({ vertexColors: true });
    material.onBeforeCompile = shader => {
      shader.uniforms.exertion = exertion;
      shader.vertexShader = 'uniform float exertion; attribute vec4 finish; varying vec2 vFinish;\n' + shader.vertexShader
        .replace('#include <color_vertex>', /* glsl */`
          #include <color_vertex>
          vFinish = finish.xy;
          vFinish.x -= 0.115 * finish.w * exertion;
          vColor.rgb *= 1.0 + vec3(0.14, -0.1, -0.075) * finish.z * exertion;
        `);
      shader.fragmentShader = 'varying vec2 vFinish;\n' + shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
    };
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.9);
    mesh.add(...bones);
    mesh.bind(new THREE.Skeleton(bones));
    geometry.addEventListener('dispose', () => mesh.skeleton.dispose());
    return mesh;
  }
  return { joint, grid, loft, oval, cord, sew, low, n, exertion };
}
export type Tailor = ReturnType<typeof tailor>;
