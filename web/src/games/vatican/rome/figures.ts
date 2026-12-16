import * as THREE from 'three';
import { clothes, outfits, ridingArms } from './figures-clothes';
import { createGait } from './figures-gait';
import { paletteOffset, pigments, rowWidth } from './figures-mesh';
import { cuts, portrait, zombieMask } from './figures-portrait';

/** Local metres from the root. Yaw 0 faces -Z, positive turns towards +X. */
export interface FigurePose {
  /** Stable integer for appearance and gait, independent of submission order. */
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Accumulated metres on foot, and speed in metres/second (zero when idle). */
  distance?: number;
  speed?: number;
  /** Blend from standing (0) to the low walking pose (1). */
  crouch?: number;
  player?: boolean;
  /** Add a costume mask and a reaching, uneven stride on foot. */
  zombie?: boolean;
  /** Punch progress, 0 to 1; full extension at .4. */
  punch?: number;
  /** Recoil strength, decaying from 1 to 0. */
  stun?: number;
  /** Helper progress (0 to 1). Face the recipient about 1 m away on foot. */
  pull?: number;
  /** Recipient's matching progress, from crouched to standing. Omit when not being helped. */
  pulled?: number;
  /** Y at the soles; sit and drive seats at Y + .45. Riders use the motorino's road origin and angles. */
  pose?: 'stand' | 'sit' | 'ride' | 'drive';
  /** Omit the driver's head or draw just the rider's arms inside the cockpit. */
  firstPerson?: boolean;
  /** For drive, the steering input in radians, positive to the right. */
  steer?: number;
  braking?: boolean;
  lean?: number;
  pitch?: number;
}

export interface Figures {
  begin(seconds: number, eye: { x: number; y: number; z: number }): void;
  place(pose: FigurePose): void;
  end(): void;
  dispose(): void;
}

// One row per person: common skeleton matrices followed by the fabric and
// skin swatches. Only these rows and the instance lists change between frames.
function fabric(rows: THREE.DataTexture) {
  const m = new THREE.MeshStandardMaterial({ name: 'Roma / abiti', vertexColors: true,
    roughness: .83, side: THREE.DoubleSide });
  m.userData.finish = 'cloth';
  m.userData.noShadow = true;
  m.userData.movingShadow = true;
  m.addEventListener('dispose', () => rows.dispose());
  m.onBeforeCompile = shader => {
    shader.uniforms.figurePoses = { value: rows };
    shader.vertexShader = /* glsl */`
      uniform highp sampler2D figurePoses;
      attribute float person;
      attribute vec4 binding;
      varying vec4 vGarment;
      vec4 swatch(int i) {
        return texelFetch(figurePoses, ivec2(i, int(person)), 0);
      }
      mat4 joint(float id) {
        int i = int(id) * 4;
        return mat4(swatch(i), swatch(i + 1), swatch(i + 2), swatch(i + 3));
      }
    ` + shader.vertexShader
      .replace('#include <color_vertex>', /* glsl */`
        #include <color_vertex>
        vec4 dye = swatch(${paletteOffset} + int(binding.w));
        vColor.rgb *= dye.rgb;
        vGarment = vec4(position, dye.a);
        mat4 pose = joint(binding.x);
        if (binding.z > .0) pose = pose * (1.0 - binding.z) + joint(binding.y) * binding.z;
      `)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        #include <beginnormal_vertex>
        mat3 axes = mat3(pose);
        objectNormal = mat3(cross(axes[1], axes[2]), cross(axes[2], axes[0]),
          cross(axes[0], axes[1])) * objectNormal;
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(position, 1.0)).xyz;');
    // Anchor the weave to the unposed garment. Fade it out before it can
    // alias as the walker recedes or a sleeve turns edge-on.
    shader.fragmentShader = 'varying vec4 vGarment;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = vGarment.w;
        float weave = smoothstep(.74, .84, vGarment.w)
          * (1.0 - smoothstep(.001, .004, length(fwidth(vGarment.xyz))));
        if (weave > .0) {
          vec3 yarn = fract(floor(vGarment.xyz * 532.) * vec3(.317, .633, .193));
          float fibre = fract(47.0 * dot(yarn, yarn.zxy)) - .5;
          diffuseColor.rgb *= 1.0 + .19 * weave * fibre;
        }
      `);
  };
  return m;
}

function contactShadows(capacity: number) {
  const geometry = new THREE.BufferGeometry(), xyz = [], colors = [], indices = [];
  for (const [radius, opacity] of [[0, .47], [.39, .33], [.71, .09], [1, 0]]) {
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6, i = xyz.length / 3, next = j === 11 ? i - 11 : i + 1;
      xyz.push(radius * Math.sin(a), 0, radius * Math.cos(a));
      colors.push(1, 1, 1, opacity);
      if (radius) indices.push(i - 12, i, next - 12, next - 12, i, next);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ color: 0x17120f, transparent: true, vertexColors: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.userData.noShadow = true;
  const marks = new THREE.InstancedMesh(geometry, material, capacity * 3);
  marks.name = 'Roma / passi';
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marks.count = 0;
  return marks;
}

const skin = [0xac7050, 0xe6ad89, 0x754633, 0xd59871, 0xb97b5b, 0xefbe9b, 0x985d40, 0xd99373];
const hair = [0x221d1b, 0x613c2b, 0x30241f, 0x4b362d, 0x77432c, 0x48362b, 0x99877b, 0xab7649];
const outer = [0x4f6464, 0x916041, 0xd3bea5, 0x384653, 0x736351, 0x944f48,
  0xb48a4d, 0x53654f, 0xdacbb4, 0x5e7690, 0x7d494c, 0x9da8aa];
const shirts = [0xe4d8bf, 0xa2b7ba, 0xe6c6bb, 0xeee9dc, 0xb1ae95, 0x365773];
const trims = [0x995542, 0x475e7b, 0x9c6835, 0x557268, 0x732f3d, 0xd6b988];
const trousers = [0x334553, 0x45413c, 0xa79981, 0x495d6b, 0x38363b, 0x545342, 0x654b40, 0x252e3b];
const leather = [0x5a3625, 0x323237, 0x37231e, 0x855840];
const bags = [0x925237, 0xc3a074, 0x695442, 0x6a3332, 0x334749, 0x7a8072];
const traveller = [0xffffff, 0xcb8965, 0x38261d, 0x295463, 0xe1d6bc, 0xbc5a3e, 0x3d4144, 0x61341f, 0xaf7840];
const finishes = { white: .57, skin: .74, hair: .62, coat: .88, shirt: .86, trim: .87,
  trousers: .93, leather: .54, bag: .84 };

function hash(id: number) {
  const n = Math.imul(id ^ id >>> 16, 0x45d9f3b);
  return (n ^ n >>> 16) >>> 0;
}

/** Submit the visible people between begin and end on each frame.
 * Includes shoe and body contact shadows. Riders and drivers share the vehicle's shadow. */
export function createFigures(root: THREE.Object3D, high: boolean, capacity: number): Figures {
  const data = new Float32Array(capacity * rowWidth * 4);
  const swatches = new Float64Array(capacity).fill(NaN);
  const texture = new THREE.DataTexture(data, rowWidth, capacity, THREE.RGBAFormat, THREE.FloatType);
  const material = fabric(texture), color = new THREE.Color();
  const shadows = contactShadows(capacity), animate = createGait(data, shadows);
  const group = new THREE.Group();
  group.name = 'Roma / passanti';
  group.add(shadows);
  root.add(group);
  const batches: { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; ids: THREE.InstancedBufferAttribute }[] = [];
  function batch(name: string, geometry: THREE.InstancedBufferGeometry) {
    const ids = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('person', ids);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Roma / ${name}`;
    group.add(mesh);
    batches.push({ mesh, ids });
    return (index: number) => ids.setX(geometry.instanceCount++, index);
  }
  const arms = batch('manubrio', ridingArms(high ? 2 : 1));
  const levels = [0, high ? 2 : 1].map(detail => ({
    suits: outfits.map(style => batch(style, clothes(style, detail))),
    heads: cuts.map(style => batch(style, portrait(style, detail))),
    mask: batch('maschera', zombieMask(detail)),
  }));
  for (const mesh of group.children) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.raycast = () => {};
  }
  let count = 0, seconds = 0, ex = 0, ey = 0, ez = 0;
  function place(p: FigurePose) {
    if (count === capacity) return;
    const a = hash(p.id + 173), b = hash(a + 8131), c = hash(b + 1021);
    const seed = p.player ? .02 : (a & 65535) / 65536;
    const suit = p.player ? 0 : b % outfits.length;
    const style = p.pose === 'ride' ? cuts.length - 1 : p.player ? 0 : c % (cuts.length - 1);
    const d2 = (p.x - ex) ** 2 + (p.y + .9 - ey) ** 2 + (p.z - ez) ** 2;
    const level = levels[Number(p.player || d2 < (high ? 144 : 64))];
    if (p.firstPerson && p.pose === 'ride') arms(count);
    else level.suits[suit](count);
    if (!p.firstPerson) {
      level.heads[style](count);
      if (p.zombie) level.mask(count);
    }
    const key = p.player ? -Infinity : p.id;
    if (swatches[count] !== key) {
      const palette = p.player ? traveller : [0xffffff, skin[b >> 8 & 7], hair[c >> 12 & 7],
        outer[(a >>> 12) % outer.length], shirts[(c >>> 9) % shirts.length], trims[(b >>> 14) % trims.length],
        trousers[a >> 17 & 7], leather[b >> 24 & 3], bags[(c >>> 19) % bags.length]];
      const start = 4 * (rowWidth * count + paletteOffset);
      for (let i = 0; i < pigments.length; i++) {
        color.setHex(palette[i]).toArray(data, start + i * 4);
        data[start + i * 4 + 3] = finishes[pigments[i]];
      }
      swatches[count] = key;
    }
    const slim = cuts[style] === 'bun' || cuts[style] === 'bob' || cuts[style] === 'straw';
    const height = p.player || p.pose === 'drive' ? 1 : (slim ? .904 : .94) + .141 * seed;
    const build = p.player ? 1 : (slim ? .83 : .916) + .236 * (c >>> 24) / 255;
    const hips = p.player ? 1 : (slim ? .83 : .735) + .17 * build + .154 * (b >>> 24) / 255;
    animate(p, count++, seconds, height, build, hips, seed, p.player ? undefined : outfits[suit]);
  }
  return {
    begin(time, eye) {
      seconds = time;
      ex = eye.x; ey = eye.y; ez = eye.z;
      count = shadows.count = 0;
      for (const { mesh } of batches) mesh.geometry.instanceCount = 0;
    },
    place,
    end() {
      for (const { mesh, ids } of batches) {
        mesh.visible = mesh.geometry.instanceCount > 0;
        if (mesh.visible) ids.needsUpdate = true;
      }
      shadows.visible = shadows.count > 0;
      if (shadows.visible) shadows.instanceMatrix.needsUpdate = true;
      if (count) texture.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      for (const { mesh } of batches) mesh.geometry.dispose();
      shadows.geometry.dispose();
      shadows.material.dispose();
      shadows.dispose();
      material.dispose();
    },
  };
}
