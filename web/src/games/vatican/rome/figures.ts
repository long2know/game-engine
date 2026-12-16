import * as THREE from 'three';
import { clothes, outfits, ridingArms } from './figures-clothes';
import { createGait } from './figures-gait';
import { gazeOffset, head, paletteOffset, pigments, rowWidth } from './figures-mesh';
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

// A single tile for pores, mottling, strands and twill. Mipmaps filter the
// fibres down to a neutral value as a surface turns away or recedes.
function fibres() {
  const size = 64, data = new Uint8Array(size * size * 4);
  let seed = 7161;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 24);
  const strands = Array.from({ length: size }, random);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, u = x * Math.PI / 32, v = y * Math.PI / 32;
    const k = x + size + 1.24 * Math.sin(v) + .56 * Math.cos(3 * v + 2 * u);
    const j = Math.floor(k);
    data[i] = random();
    data[i + 1] = 127 + 46 * Math.sin(3 * u + 4 * v) + 36 * Math.cos(4 * u - 7 * v) + 29 * Math.sin(7 * u + v);
    data[i + 2] = THREE.MathUtils.lerp(strands[j % size], strands[(j + 1) % size], k - j);
    data[i + 3] = 127 + 48 * Math.cos(32 * u) + 43 * Math.cos(32 * v) + 32 * Math.sin(16 * (u - v));
  }
  const tile = new THREE.DataTexture(data, size, size);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.magFilter = THREE.LinearFilter;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;
  return tile;
}

// One row per person: common skeleton matrices followed by the swatches
// and gaze. Only these rows and the instance lists change between frames.
function fabric(rows: THREE.DataTexture) {
  const tile = fibres();
  const m = new THREE.MeshStandardMaterial({ name: 'Roma / abiti', vertexColors: true,
    roughness: .83, side: THREE.DoubleSide });
  m.userData.finish = 'cloth';
  m.userData.noShadow = true;
  m.userData.movingShadow = true;
  m.addEventListener('dispose', () => { rows.dispose(); tile.dispose(); });
  m.onBeforeCompile = shader => {
    shader.uniforms.figurePoses = { value: rows };
    shader.uniforms.figureFibres = { value: tile };
    shader.vertexShader = /* glsl */`
      uniform highp sampler2D figurePoses;
      attribute float person;
      attribute vec4 binding;
      varying vec4 vGarment;
      varying vec3 vPortrait;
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
        vColor.rgb *= 2.0 * dye.rgb;
        vGarment = vec4(uv * 12.5, binding.w, dye.a);
        vPortrait = vec3(.0);
        if (binding.x == ${head.index}.0 && binding.w == ${pigments.indexOf('skin')}.0) {
          vec3 p = position - vec3(.0, ${head.at.y}, ${head.at.z});
          float tile = swatch(${gazeOffset}).w;
          vec2 st = clamp(vec2(.5 + p.x / .16, (.116 + p.y) / .196), .008, .992);
          vPortrait.xy = (vec2(mod(tile, 4.), 1. - floor(tile / 4.)) + st) * vec2(.25, .5);
          vPortrait.z = smoothstep(.027, .058, -p.z);
        }
        if (binding.w == ${pigments.indexOf('skin')}.0) vGarment.xy = uv * 21.;
        if (binding.w == ${pigments.indexOf('hair')}.0) vGarment.xy = uv * vec2(31., 5.);
        if (binding.w == ${pigments.indexOf('iris')}.0) {
          vec3 gaze = swatch(${gazeOffset}).xyz;
          vGarment.xy = vec2(uv.x, (uv.y + .002) * gaze.z - .002) / .0061 - gaze.xy;
        }
        mat4 pose = joint(binding.x);
        if (binding.z > .0) {
          float w = binding.z / 255.;
          pose = pose * (1.0 - w) + joint(binding.y) * w;
        }
      `)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        #include <beginnormal_vertex>
        mat3 axes = mat3(pose);
        objectNormal = mat3(cross(axes[1], axes[2]), cross(axes[2], axes[0]),
          cross(axes[0], axes[1])) * objectNormal;
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec4 vGarment;\nvarying vec3 vPortrait;\nuniform sampler2D figureFibres, portraitAtlas;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        vec4 grain = texture2D(figureFibres, vGarment.xy) - .5;
        float pixel = length(fwidth(vGarment.xy));
        bool skin = abs(vGarment.z - ${pigments.indexOf('skin')}.0) < .25;
        roughnessFactor = vGarment.w;
        if (skin) {
          float fleck = smoothstep(.32, .46, grain.r) * smoothstep(.08, .29, grain.g);
          diffuseColor.rgb *= 1. + .104 * grain.r + vec3(.062, .12, .118) * grain.g - .18 * fleck;
          roughnessFactor += .16 * grain.r;
          if (vPortrait.z > .0) {
            vec3 detail = texture2D(portraitAtlas, vPortrait.xy).rgb * 2. - 1.;
            diffuseColor.rgb *= exp(vPortrait.z * detail);
            roughnessFactor = clamp(roughnessFactor + .135 * detail.g * vPortrait.z, .36, .91);
          }
        } else if (abs(vGarment.z - ${pigments.indexOf('hair')}.0) < .25) {
          diffuseColor.rgb *= 1. + .91 * grain.b + .14 * grain.r;
          roughnessFactor -= .22 * grain.b;
        } else if (abs(vGarment.z - ${pigments.indexOf('iris')}.0) < .25) {
          // The aperture closes over a round iris, not a squashed eyeball.
          vec2 p = vGarment.xy;
          float r = length(p), aa = clamp(.35 * pixel, .035, .5);
          float rim = 1. - .64 * smoothstep(.68, .95, r);
          float pupil = smoothstep(.39 - aa, .39 + aa, r);
          vec3 iris = mix(vec3(.009, .006, .005), diffuseColor.rgb * rim * (1. - .35 * p.y), pupil);
          vec3 white = vec3(.55, .5, .46) * (1. - .56 * smoothstep(1., 2.4, r));
          diffuseColor.rgb = mix(iris, white, smoothstep(.98 - aa, .98 + aa, r));
          diffuseColor.rgb *= 1. - .45 * smoothstep(.04, .91, p.y);
          float glint = length(p - vec2(-.27, .26));
          diffuseColor.rgb += (1. - smoothstep(.07, .22 + aa, glint)) * min(.96, .29 / max(.01, pixel));
        } else if (vGarment.w > .8) {
          diffuseColor.rgb *= 1. + .24 * grain.a + .11 * grain.r + .064 * grain.g;
        }
      `).replace('#include <aomap_fragment>', /* glsl */`
        #include <aomap_fragment>
        if (skin) {
          float rim = 1. - saturate(dot(normal, geometryViewDir));
          reflectedLight.indirectDiffuse *= vec3(1.09, 1.02, 1.) + rim * rim * vec3(.32, .12, .08);
          reflectedLight.directSpecular *= .69;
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
const irises = [0x563a25, 0x485f64, 0x39281e, 0x72512c, 0x595837, 0x3b3029, 0x674531, 0x3f4f56];
const outer = [0x4f6464, 0x916041, 0xd3bea5, 0x384653, 0x736351, 0x944f48,
  0xb48a4d, 0x53654f, 0xdacbb4, 0x5e7690, 0x7d494c, 0x9da8aa];
const shirts = [0xe4d8bf, 0xa2b7ba, 0xe6c6bb, 0xeee9dc, 0xb1ae95, 0x365773];
const trims = [0x995542, 0x475e7b, 0x9c6835, 0x557268, 0x732f3d, 0xd6b988];
const trousers = [0x334553, 0x45413c, 0xa79981, 0x495d6b, 0x38363b, 0x545342, 0x654b40, 0x252e3b];
const leather = [0x5a3625, 0x323237, 0x37231e, 0x855840];
const bags = [0x925237, 0xc3a074, 0x695442, 0x6a3332, 0x334749, 0x7a8072];
const traveller = [0xffffff, 0xcb8965, 0x38261d, 0x295463, 0xe1d6bc, 0xbc5a3e, 0x3d4144, 0x61341f, 0xaf7840, 0x64492a];
const finishes = { white: .57, skin: .635, hair: .59, coat: .88, shirt: .86, trim: .87,
  trousers: .93, leather: .54, bag: .84, iris: .32 };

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
        trousers[a >> 17 & 7], leather[b >> 24 & 3], bags[(c >>> 19) % bags.length], irises[a >> 22 & 7]];
      const start = 4 * (rowWidth * count + paletteOffset);
      for (let i = 0; i < pigments.length; i++) {
        color.setHex(palette[i]).toArray(data, start + i * 4);
        data[start + i * 4 + 3] = finishes[pigments[i]];
      }
      swatches[count] = key;
    }
    const slim = cuts[style] === 'bun' || cuts[style] === 'bob' || cuts[style] === 'straw';
    data[(count * rowWidth + gazeOffset) * 4 + 3] = (slim ? 4 : 0) + (a >> 19 & 3);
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
