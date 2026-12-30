import * as THREE from 'three';
import type { WalkingSurface } from '../../../engine/footing';
import { fountainLayer, movingReceiver, streetShadowLayer } from '../../../engine/outdoor-light';
import type { WalkingLeg } from '../../../engine/walking-path';
import type { Crowd } from './crowd';
import { carry, clothes, outfits, ridingArms, saddleView } from './figures-clothes';
import { foldout, phone, ticket } from './figures-clothing-hands';
import { earrings, eyewear } from './figures-face';
import { createGait, driverPose, figureBreath, photoAim, speechBeat } from './figures-gait';
import { hairSurface, hairVertex } from './figures-hair-locks';
import { detailOffset, expressionOffset, gazeOffset, paletteOffset, Pattern, pigments, rowWidth, shadeCount, shadeOffset, sides } from './figures-mesh';
import type { cameraPhone } from './phone-view';
import { cuts, portrait, sunHat } from './figures-portrait';
import { eyeLighting, eyeSurface, faceVertex, skinLighting, skinSurface } from './figures-skin';

/** Local metres from the root. Yaw 0 faces -Z, positive turns towards +X. */
export interface FigurePose extends WalkingLeg {
  /** Stable integer for appearance and gait, independent of submission order. */
  id: number;
  /** A fixed seat can reserve a look distinct from its neighbors. */
  likeness?: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Accumulated metres on foot. */
  distance?: number;
  /** Visual effort, from resting (0) to exerted (1). Defaults to walking speed / 4, clamped. */
  effort?: number;
  /** Cruising pace, unchanged while accelerating or turning. */
  pace?: number;
  /** Signed path curvature in inverse metres; positive turns left. */
  curvature?: number;
  /** Progress through a standing half turn (+1 right, -1 left), already included in yaw. */
  pivot?: number;
  /** Optional walking surface, in the same coordinates and metres as x, y and z. */
  ground?: WalkingSurface;
  /** Blend from standing (0) to the low walking pose (1). */
  crouch?: number;
  player?: boolean;
  /** Weather the person's own clothes and complexion; stagger and reach on foot. */
  zombie?: boolean;
  /** Punch progress, 0 to 1; full extension at .4. */
  punch?: number;
  /** Recoil strength, decaying from 1 to 0. */
  stun?: number;
  /** Helper progress (0 to 1). Face the recipient about 1 m away on foot. */
  pull?: number;
  /** Recipient's matching progress, from crouched to standing. Omit when not being helped. */
  pulled?: number;
  /** Keep the same driver on the transfer and street action rigs. */
  formerDriver?: boolean;
  /** Y at the soles; sit and drive seats at Y + .45. Riders use the motorino's road origin and angles. */
  pose?: 'stand' | 'sit' | 'ride' | 'drive';
  /** Tack contacts in the mount's moving frame, left then right. */
  saddle?: {
    seat: THREE.Vector3;
    grips: readonly [THREE.Vector3, THREE.Vector3];
    stirrups: readonly [THREE.Vector3, THREE.Vector3];
  };
  gesture?: 'chat' | 'point' | 'read' | 'guide' | 'photo' | 'call' | 'ticket' | 'table' | 'listen' | 'fold' | 'lean' | 'rest' | 'wave';
  companion?: { x: number; z: number; map?: Pick<FigurePose, 'x' | 'y' | 'z' | 'yaw'>; photographer?: number };
  portrait?: { leg: number; hold: number; phase: number };
  suitcase?: { side: number; x: number; y: number; z: number; turn?: number };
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
  place(pose: FigurePose, photo?: ReturnType<typeof cameraPhone>['offer']): void;
  end(): void;
  dispose(): void;
}

export function pair(a?: FigurePose, b?: FigurePose) {
  if (!a || !b) return;
  const target = (p: FigurePose) => ({ x: p.x, z: p.z,
    photographer: p.gesture === 'photo' ? figureSeed(p.id) : undefined });
  a.companion = target(b);
  b.companion = target(a);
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

// The depth and colour draws read the same joint matrices and pose rows.
const joints = /* glsl */`
  uniform highp sampler2D figurePoses;
  attribute float person;
  attribute vec4 binding;
  vec4 swatch(int i) {
    return texelFetch(figurePoses, ivec2(i, int(person)), 0);
  }
  mat4 joint(float id) {
    int i = int(id) * 4;
    return mat4(swatch(i), swatch(i + 1), swatch(i + 2), swatch(i + 3));
  }
  mat4 skinning() {
    mat4 pose = joint(binding.x);
    if (binding.z > .0) {
      float w = binding.z / 255.;
      pose = pose * (1.0 - w) + joint(binding.y) * w;
    }
    return pose;
  }
`;

function shadowMaterial(rows: THREE.DataTexture) {
  return new THREE.ShaderMaterial({
    uniforms: { figurePoses: { value: rows } }, side: THREE.DoubleSide, colorWrite: false,
    vertexShader: /* glsl */`
      ${joints}
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * (skinning() * vec4(position, 1.));
      }
    `,
    fragmentShader: 'void main() { gl_FragColor = vec4(.0); }',
  });
}

function lenses(rows: THREE.DataTexture) {
  // Alpha carries the skin's direct-light fraction to the shadow pass.
  // Blending the lens opacity into it turns clear glasses into sunglasses.
  const glass = new THREE.MeshStandardMaterial({ name: 'Roma / lenti', transparent: true, color: 0x344d63,
    blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    opacity: .08, roughness: .12, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  glass.userData.finish = 'cloth';
  glass.userData.noShadow = true;
  glass.onBeforeCompile = shader => {
    shader.uniforms.figurePoses = { value: rows };
    shader.vertexShader = joints + shader.vertexShader.replace('#include <beginnormal_vertex>', /* glsl */`
      mat4 pose = skinning();
      vec3 objectNormal = mat3(pose) * normal;
    `).replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(position, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      float incidence = 1. - saturate(dot(normal, geometryViewDir));
      float pane = smoothstep(.12, .32, ray.y) * (1. - smoothstep(.51, .64, ray.y));
      float sky = smoothstep(-.03, .61, ray.y);
      diffuseColor.a = .036 + .076 * pane + .083 * sky + .55 * pow4(incidence);
      outgoingLight = outgoingLight * .49 + .42 * radiance * (.28 + .52 * pane + .43 * sky);
      #include <opaque_fragment>
    `);
  };
  return glass;
}

// One row per person: skeleton, swatches, gaze and facial controls.
function fabric(rows: THREE.DataTexture) {
  const tile = fibres();
  const m = new THREE.MeshStandardMaterial({ name: 'Roma / abiti', vertexColors: true,
    roughness: .83, side: THREE.DoubleSide });
  m.userData.finish = 'cloth';
  m.userData.noShadow = true;
  m.addEventListener('dispose', () => { rows.dispose(); tile.dispose(); });
  m.onBeforeCompile = shader => {
    shader.uniforms.figurePoses = { value: rows };
    shader.uniforms.figureFibres = { value: tile };
    // Keep interpolated swatches inside the covered triangle. On MSAA
    // targets a thin stripe may cover a sample but not the pixel centre.
    const varyings = 'centroid varying vec4 vGarment, vPortrait, vColor, vCut;\ncentroid varying vec2 vCover;\nflat varying float vAsh;\n';
    shader.vertexShader = varyings + joints + /* glsl */`
      attribute vec4 lift;
      attribute vec3 part;
    ` + shader.vertexShader
      .replace('#include <color_pars_vertex>', '')
      .replace('#include <color_vertex>', /* glsl */`
        #include <color_vertex>
        vec4 dye = swatch(${paletteOffset} + int(binding.w));
        vColor.rgb *= 2.0 * dye.rgb;
        vGarment = vec4(uv * 12.5, binding.w, abs(dye.a));
        vPortrait = vec4(.0);
        float phase = swatch(${detailOffset}).w;
        vAsh = dye.a < .0 ? abs(phase) : .0;
        vCut = vec4(position, abs(phase) - 1.);
        vec3 rest = position;
        mat4 pose = skinning();
        ${faceVertex}
        if (binding.w == ${pigments.indexOf('coat')}.0) {
          vPortrait.rgb = swatch(${paletteOffset + pigments.indexOf('trim')}).rgb;
          vPortrait.w = floor(swatch(${detailOffset}).z);
        }
        if (binding.w == ${pigments.indexOf('skin')}.0) vGarment.xy = uv * 21.;
        ${hairVertex}
      `)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        #include <beginnormal_vertex>
        if (globe) objectNormal = cornealNormal;
        mat3 axes = mat3(pose);
        objectNormal = mat3(cross(axes[1], axes[2]), cross(axes[2], axes[0]),
          cross(axes[0], axes[1])) * objectNormal;
      `)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = (pose * vec4(rest, 1.0)).xyz;
        vCover = vec2(0.);
        if (phase > 0.) {
          // Project nearby body volumes onto both sides of a garment.
          // This follows bent limbs and the chin even outside screen space.
          vec3 n = objectNormal * inversesqrt(max(1e-12, dot(objectNormal, objectNormal)));
          for (int i = 0; i < ${shadeCount}; i++) {
            vec4 ball = swatch(${shadeOffset} + i);
            vec3 v = ball.xyz - transformed;
            float r = inversesqrt(max(dot(v, v), ball.w));
            vec2 facing = vec2(1., -1.) * dot(v, n) * r;
            vCover += ball.w * r * r * max(vec2(.0), .137 + facing);
          }
        }
      `);
    shader.fragmentShader = varyings + 'uniform sampler2D figureFibres, portraitAtlas;\n' + shader.fragmentShader
      .replace('#include <color_pars_fragment>', '')
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        vec4 grain = texture2D(figureFibres, vGarment.xy) - .5;
        float pixel = length(fwidth(vGarment.xy));
        bool face = abs(vGarment.z - ${pigments.indexOf('face')}.0) < .25;
        bool skin = face || abs(vGarment.z - ${pigments.indexOf('skin')}.0) < .25;
        bool hair = abs(vGarment.z - ${pigments.indexOf('hair')}.0) < .25;
        bool cornea = abs(vGarment.z - ${pigments.indexOf('iris')}.0) < .25;
        float relief = .0, wet = .0, fibreTilt = .0;
        roughnessFactor = vGarment.w;
        if (skin) {
          ${skinSurface}
        } else if (hair) {
          ${hairSurface}
          if (vAsh > .0) {
            diffuseColor.rgb += vec3(.026, .024, .019) * smoothstep(-.38, .51, streak + .28 * grain.g);
            roughnessFactor += .16;
          }
        } else if (cornea) {
          ${eyeSurface}
        } else if (vGarment.w > .8) {
          // The repeat follows the fabric panels, not the street. Fade
          // narrow threads before the check itself drops below a pixel.
          if (vPortrait.w > .5) {
            vec2 freq = vPortrait.w > 1.5 ? vec2(.8, .92) : vec2(1.26, 1.12);
            vec2 weave = fract(vGarment.xy * freq + .023 * grain.g);
            vec2 yarn = 1. - smoothstep(vec2(.11), vec2(.14 + .37 * pixel), abs(weave - .5));
            vec2 edge = 1. - smoothstep(vec2(.013), vec2(.027 + .47 * pixel), abs(abs(weave - .5) - .217));
            float check = vPortrait.w > 1.5 ? yarn.x + yarn.y : .0;
            float thread = vPortrait.w > 1.5 ? edge.x + edge.y : edge.x;
            float dye = .195 * check + .49 * thread * (1. - smoothstep(.036, .21, pixel));
            diffuseColor.rgb = mix(diffuseColor.rgb, vPortrait.rgb,
              min(.67, dye) * (1. - smoothstep(.12, .39, pixel)));
          }
          // Wrinkles run across the inside of bent limbs and fan out from
          // the waist and underarms. Sample in the unposed garment's metres.
          vec3 p = vCut.xyz;
          float leg = 1. - smoothstep(-.12, -.025, p.y);
          float sleeve = smoothstep(.159, .216, abs(p.x));
          float limb = max(leg, sleeve);
          float joint = mix(.174, -.433, leg);
          float stretch = 1. - smoothstep(.02, .14, abs(p.y - joint));
          float waist = 1. - smoothstep(.0, .157, abs(p.y - .13));
          float tension = mix(.61 * waist + .27, .23 + .77 * stretch, limb);
          vec2 warp = vec2(p.x + .68 * p.z, p.y + p.x * (.17 + .58 * p.z) + .36 * limb * p.z);
          vec4 nap = texture2D(strata, warp * vec2(1.1, 2.8) + vCut.w) - .5;
          vec2 fold = vec2(warp.x, warp.y + .031 * nap.r + .008 * nap.g);
          vec2 cloth = texture2D(strata, fold * vec2(.38, 1.13)).ba - .5;
          float pinch = tension * (.64 * cloth.x + .52 * cloth.y);
          float fleck = .24 * grain.r + .19 * grain.g + .23 * nap.b;
          float worn = .31 * smoothstep(.045, .41, pinch) + .11 * nap.a;
          diffuseColor.rgb *= 1. + .37 * grain.a + fleck + .46 * pinch + .12 * nap.r;
          diffuseColor.rgb += vec3(.067, .059, .051) * max(.0, worn);
          roughnessFactor = clamp(roughnessFactor + .12 * fleck - .09 * worn, .64, .96);
          relief = .00024 * grain.a + .00011 * grain.r + .0037 * pinch + .00046 * nap.b;
          if (vAsh > .0) {
            // Dust catches on the yoke, knees and elbows; dark damp patches
            // climb the hems. Use the same rest-space folds at both distances.
            float rub = max(stretch * limb, smoothstep(.36, .51, p.y));
            float hem = 1. - smoothstep(-.82, -.59, p.y);
            vec2 streak = texture2D(strata, warp * vec2(1.71, .73) + vAsh).gb - .5;
            float soot = smoothstep(-.11, .41, .66 * streak.x + .48 * nap.r + .38 * nap.g + .33 * hem + .31 * fleck);
            float scuff = smoothstep(.04, .49, .47 * streak.y + .42 * nap.b + .31 * grain.r + .27 * rub + .19 * pinch);
            float value = dot(diffuseColor.rgb, vec3(.24, .62, .14));
            diffuseColor.rgb = mix(vec3(value), diffuseColor.rgb, .61) * (.83 - .45 * soot) / (1. + 1.43 * value);
            diffuseColor.rgb += vec3(.073, .067, .054) * scuff * (1. - .58 * soot);
            roughnessFactor = min(.97, roughnessFactor + .09 * scuff);
          }
        } else if (vAsh > .0) {
          diffuseColor.rgb *= vec3(.61, .65, .66);
          roughnessFactor += .19;
        }
      `).replace('#include <normal_fragment_maps>', /* glsl */`
        #include <normal_fragment_maps>
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 strand = dFdx(vGarment.x) * dy - dFdy(vGarment.x) * dx;
        vec3 slopeX = cross(dy, normal), slopeY = cross(normal, dx);
        float det = dot(dx, slopeX);
        normal = normalize(max(.000000001, abs(det)) * normal - sign(det) *
          (dFdx(relief) * slopeX + dFdy(relief) * slopeY));
      `).replace('#include <aomap_fragment>', /* glsl */`
        #include <aomap_fragment>
        float cover = gl_FrontFacing ? vCover.x : vCover.y;
        float figureAmbient = exp(-.758 * min(1.74, cover));
        reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(figureAmbient), vec3(.91, .97, 1.));
        reflectedLight.indirectSpecular *= figureAmbient;
        if (skin) {
          ${skinLighting}
        } else if (hair) {
          // U runs across each lock. The broad reflection runs along
          // the fibres rather than over the surface like a plastic cap.
          strand *= inversesqrt(max(1e-16, dot(strand, strand)));
          float alignment = dot(strand, geometryViewDir);
          float gloss = exp(-12. * alignment * alignment) * (.75 + .56 * grain.b);
          reflectedLight.directSpecular *= .11 + .43 * gloss;
          reflectedLight.indirectSpecular *= .18 + .45 * gloss;
          #if NUM_DIR_LIGHTS > 0
            vec3 h = normalize(geometryViewDir + directLight.direction);
            float tilt = dot(strand, h) + (.068 + fibreTilt) * dot(normal, h);
            float band = exp(-64. * tilt * tilt) * saturate(.13 + dot(normal, directLight.direction));
            float scatter = exp(-17. * (tilt - .18) * (tilt - .18));
            vec3 pigment = sqrt(max(diffuseColor.rgb, vec3(.0)));
            reflectedLight.directSpecular += directLight.color *
              (band * (.011 + .009 * grain.b) * (vec3(.5) + pigment) + .013 * scatter * pigment);
          #endif
        } else if (cornea || vPortrait.w < .0) {
          ${eyeLighting}
        } else if (vGarment.w > .8) {
          float fuzz = pow(1. - saturate(dot(normal, geometryViewDir)), 3.);
          reflectedLight.indirectDiffuse += .081 * fuzz * irradiance * sqrt(max(vec3(.0), diffuseColor.rgb));
          reflectedLight.indirectSpecular *= .32;
        }
      `).replace('#include <opaque_fragment>', /* glsl */`
        #include <opaque_fragment>
        bool diffuseSkin = skin;
        ${movingReceiver}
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

const skin = [0xac7154, 0xd9a487, 0x7b4b38, 0xca9374, 0xb98066, 0xe8b498, 0x985f46, 0xcf967b];
const ashen = [0x9ca099, 0xc3c5b3, 0x858780, 0xb1b29d, 0xa6aaa1, 0xcecbbd, 0x92978d, 0xbabab0];
const hair = [0x221d1b, 0x58382b, 0x30241f, 0x4b362d, 0x714331, 0x48362b, 0x5a4a41, 0x906744];
const irises = [0x563a25, 0x3f4a47, 0x39281e, 0x72512c, 0x595837, 0x3b3029, 0x674531, 0x3f4f56];
const outer = [0x334546, 0x80583f, 0xc5b8ab, 0x263544, 0x756a5d, 0x984e44,
  0xab7637, 0x465140, 0xd8cbbc, 0x455e79, 0x713b40, 0x849094,
  0x2e313a, 0x333935, 0x213a50, 0xdddfe2, 0x824035, 0x453835, 0x312e2e, 0x42556a];
const shirts = [0xe4d8bf, 0xa2b7ba, 0xe6c6bb, 0xeee9dc, 0xb1ae95, 0x365773];
const trims = [0x995542, 0x475e7b, 0x9c6835, 0x557268, 0x732f3d, 0xd6b988];
const trousers = [0x334553, 0x45413c, 0xa79981, 0x495d6b, 0x38363b, 0x545342, 0x654b40, 0x252e3b];
const leather = [0x5a3625, 0x323237, 0x37231e, 0x855840];
const bags = [0x925237, 0xc3a074, 0x695442, 0x6a3332, 0x334749, 0x7a8072];
const traveller = [0xffffff, 0xcb8965, 0x38261d, 0x295463, 0xe1d6bc, 0xbc5a3e, 0x3d4144, 0x61341f, 0xaf7840, 0x64492a, 0xcb8965];
const finishes = { white: .57, skin: .635, hair: .59, coat: .88, shirt: .86, trim: .87,
  trousers: .93, leather: .54, bag: .84, iris: .3, face: .52 };

function hash(id: number) {
  const n = Math.imul(id ^ id >>> 16, 0x45d9f3b);
  return (n ^ n >>> 16) >>> 0;
}

export function figureSeed(id: number) {
  return (hash(id + 173) & 65535) / 65536;
}

// Transit carriages and station crowds have independent instance lists and
// disposal lifetimes, but only one set of rest shapes per level of detail.
const patterns = new Map<string, THREE.InstancedBufferGeometry>();
function pattern(name: string, detail: number, make: () => THREE.InstancedBufferGeometry) {
  const key = `${name}/${detail}`;
  let source = patterns.get(key);
  if (!source) {
    source = make();
    patterns.set(key, source);
  }
  const instance = new THREE.InstancedBufferGeometry();
  for (const [slot, attr] of Object.entries(source.attributes))
    instance.setAttribute(slot, new THREE.BufferAttribute(attr.array, attr.itemSize, attr.normalized));
  instance.setIndex(new THREE.BufferAttribute(source.index!.array, 1));
  return instance;
}

/** Submit the visible people between begin and end on each frame.
 * Includes shoe and body contact shadows. Riders and drivers share the vehicle's shadow. */
export function createFigures(root: THREE.Object3D, high: boolean, capacity: number, art?: Crowd,
  setting: 'street' | 'station' | 'trail' | { deck: number } = 'street'): Figures {
  const data = new Float32Array(capacity * rowWidth * 4);
  const swatches = new Float64Array(capacity).fill(NaN);
  const texture = new THREE.DataTexture(data, rowWidth, capacity, THREE.RGBAFormat, THREE.FloatType);
  const material = fabric(texture), color = new THREE.Color();
  const shadows = contactShadows(capacity), animate = createGait(data, shadows);
  const breath = { chest: 0, shoulders: 0, exhale: 0, effort: 0 };
  const group = new THREE.Group();
  const observer = new THREE.Vector3(), hand = new THREE.Matrix4();
  group.name = 'Roma / passanti';
  group.add(shadows);
  root.add(group);
  const batches: { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; ids: THREE.InstancedBufferAttribute }[] = [];
  function batch(name: string, detail: number, make: () => THREE.InstancedBufferGeometry, finish: THREE.Material = material) {
    const geometry = pattern(name, detail, make);
    const ids = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('person', ids);
    if (finish === material && !geometry.hasAttribute('lift')) {
      // A neutral instance value on clothes and distant heads avoids two
      // unused weights per vertex and a separate shader program.
      geometry.setAttribute('lift', new THREE.InstancedBufferAttribute(new Int8Array(capacity * 4), 4));
      geometry.setAttribute('part', new THREE.InstancedBufferAttribute(new Int8Array(capacity * 3), 3));
    }
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, finish);
    if (finish instanceof THREE.ShaderMaterial) mesh.layers.set(streetShadowLayer);
    else if (setting === 'street' && art) mesh.layers.enable(fountainLayer);
    mesh.name = `Roma / ${name}`;
    group.add(mesh);
    batches.push({ mesh, ids });
    return (index: number) => ids.setX(geometry.instanceCount++, index);
  }
  const arms = batch('manubrio', high ? 2 : 1, () => ridingArms(high ? 2 : 1));
  const reins = setting === 'trail' && batch('redini', high ? 2 : 1, () => saddleView(high ? 2 : 1));
  const steering = batch('volante', high ? 2 : 1, () => clothes(outfits[0], high ? 2 : 1, true));
  const handset = batch('telefono', high ? 2 : 1, () => phone(high ? 2 : 1));
  const camera = batch('fotocamera', high ? 2 : 1, () => phone(high ? 2 : 1, true));
  const paper = batch('itinerario', high ? 2 : 1, () => foldout(high ? 2 : 1));
  const stub = batch('biglietto', high ? 2 : 1, () => ticket(high ? 2 : 1));
  const commuter = outfits.indexOf('commuter'), loose = cuts.indexOf('loose');
  const levels = [0, high ? 2 : 1].map(detail => ({
    suits: outfits.map(style => batch(style, detail, () => clothes(style, detail))),
    heads: cuts.map(style => batch(style, detail, () => portrait(style, detail))),
  }));
  const depth = shadowMaterial(texture);
  const cast = batch('ombra', 0, Pattern.silhouette, depth);
  const detail = high ? 2 : 1;
  const glass = art && lenses(texture);
  const crowd = art && {
    ...art.createBatch(high, capacity, shadows, batch, typeof setting === 'object' ? setting.deck : 0),
    glasses: [false, true].map(square => ({
      frame: batch(`occhiali-${square}`, detail, () => eyewear(detail, square, false)),
      lenses: batch(`lenti-${square}`, detail, () => eyewear(detail, square, true), glass),
    })),
    backpack: batch('zaino', detail, () => carry('rucksack', detail)),
    satchel: batch('tracolla', detail, () => carry('breton', detail)),
    scarf: batch('sciarpa', detail, () => carry('scarf', detail)),
    hat: batch('cappello', detail, () => sunHat(detail)),
    hoops: batch('cerchi', detail, () => earrings(detail, true)),
    studs: batch('perle', detail, () => earrings(detail, false)),
  };
  for (const mesh of group.children) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.raycast = () => {};
  }
  let count = 0, seconds = 0, posed = false, animated = false;
  function place(p: FigurePose, photo?: ReturnType<typeof cameraPhone>['offer']) {
    if (count === capacity) return;
    const a = hash(p.id + 173), b = hash(a + 8131), c = hash(b + 1021);
    const seed = p.player ? .02 : (a & 65535) / 65536;
    figureBreath(p, seconds, seed, breath);
    // Preserve the existing crowd IDs and vary a subset of the original looks.
    const plain = p.pose === 'drive' || (c >> 20 & 7) === 3 || (c >> 20 & 7) === 6;
    const suit = p.player ? 0 : plain ? commuter : b % commuter;
    const cut = c % loose;
    const style = p.pose === 'ride' ? cuts.indexOf('helmet') : p.player ? 0 :
      cuts[cut] === 'bun' && !(a & 1) ? loose : cut;
    const reading = !p.player && !p.zombie && (p.gesture === 'read' || p.gesture === 'guide' ||
      (p.pose === 'sit' && !p.gesture && (b >> 16 & 3) === 3));
    const d2 = (p.x - observer.x) ** 2 + (p.y + .9 - observer.y) ** 2 + (p.z - observer.z) ** 2;
    const level = levels[Number(p.player || d2 < (high ? 81 : 49))];
    const driver = driverPose(p);
    const civilian = crowd && !p.player && !p.firstPerson && p.pose !== 'ride' && !p.zombie &&
      (driver || (!p.crouch && p.pull === undefined && p.punch === undefined && p.stun === undefined));
    const holding = !p.firstPerson && (reading || p.gesture === 'photo' || civilian && (p.gesture === 'call' || p.gesture === 'ticket')) &&
      d2 < (high ? 46 : 32) ** 2;
    let strap = 0;
    if (civilian) {
      animated = true;
      if (d2 >= 400 && !driver && !p.suitcase && !p.gesture && !reading) {
        crowd.place(p, count++, seconds, seed, breath, d2);
        return;
      }
      if (d2 < 81 && ((reading && (c & 1)) || (c >> 5 & 15) === 2)) {
        const shape = crowd.glasses[(c >> 14) & 1];
        shape.frame(count);
        shape.lenses(count);
        posed = true;
      }
      if (d2 < 36 && (p.likeness === 6 || p.likeness === 10)) {
        (p.likeness === 10 ? crowd.hoops : crowd.studs)(count);
        posed = true;
      }
      if (!driver && !p.suitcase && p.pose !== 'sit' && d2 < 400 && (b & 7) < 3) {
        const backpack = (b & 7) < 2;
        (backpack ? crowd.backpack : crowd.satchel)(count);
        if (backpack && p.gesture === 'call') strap = -1;
        else if (backpack && (!p.gesture || p.gesture === 'listen')) strap = (b & 1) ? -1 : 1;
        posed = true;
      }
      if (d2 < 400 && p.likeness !== undefined && setting === 'street') {
        const look = p.likeness;
        if ([1, 5, 7, 9, 11].includes(look) && (c >> 2 & 3) === 0) {
          crowd.hat(count);
          posed = true;
        }
        if ((a >> 17 & 7) === 1 || (look === 7 && p.gesture === 'listen')) {
          crowd.scarf(count);
          posed = true;
        }
      }
    } else {
      if (d2 < (high ? 30 : 17) ** 2 && p.pose !== 'drive') cast(count);
      if (p.firstPerson && p.saddle && reins) reins(count);
      else if (p.firstPerson && p.pose === 'ride') arms(count);
      else if (p.player && p.pose === 'drive') steering(count);
      else level.suits[suit](count);
      if (!p.firstPerson) level.heads[style](count);
    }
    if (holding) {
      if (p.gesture === 'guide') paper(count);
      else if (p.gesture === 'photo') camera(count);
      else if (p.gesture === 'ticket') stub(count);
      else handset(count);
    }
    if (holding || !civilian) posed = true;
    const key = p.player ? -Infinity : p.id;
    const start = 4 * (rowWidth * count + paletteOffset);
    // A cure often leaves the same person in the same slot. Store the
    // condition in the sign of each finish so it changes with the palette.
    if (swatches[count] !== key || (data[start + 3] < 0) !== !!p.zombie) {
      const complexion = (p.zombie ? ashen : skin)[b >> 8 & 7], silver = (a >> 19 & 3) === 3;
      const palette = p.player ? traveller : [0xffffff, complexion, silver ? 0x75675d : hair[c >> 12 & 7],
        outer[(a >>> 12) % outer.length], shirts[(c >>> 9) % shirts.length], trims[(b >>> 14) % trims.length],
        trousers[a >> 17 & 7], leather[b >> 24 & 3], bags[(c >>> 19) % bags.length], irises[a >> 22 & 7], complexion];
      for (let i = 0; i < pigments.length; i++) {
        color.setHex(palette[i]).toArray(data, start + i * 4);
        data[start + i * 4 + 3] = (p.zombie ? -1 : 1) * finishes[pigments[i]];
      }
      swatches[count] = key;
    }
    const slim = cuts[style] === 'bun' || cuts[style] === 'bob' || cuts[style] === 'straw' || style === loose;
    const height = civilian ? crowd.height(p, seed) : p.player || p.pose === 'drive' ? 1 : (slim ? .904 : .94) + .141 * seed;
    const build = p.player || civilian ? 1 : (slim ? .83 : .916) + .236 * (c >>> 24) / 255;
    const hips = p.player ? 1 : (slim ? .83 : .735) + .17 * build + .154 * (b >>> 24) / 255;
    const shadeBody = level !== levels[0] && !p.firstPerson;
    const attention = animate(p, count, seconds, height, build, hips, seed, breath, p.player || civilian ? undefined : outfits[suit],
      reading, !p.player && d2 < 18 ? observer : undefined, shadeBody && !civilian, civilian);
    const controls = (count * rowWidth + detailOffset) * 4;
    // The integer selects the coat pattern, the fraction drives the complexion.
    const pattern = p.player || outfits[suit] === 'breton' ? 0 : Math.max(0, (b >> 25 & 7) - 5);
    data[controls + 2] = pattern + (p.zombie ? 0 : .25 * breath.effort);
    // Encode the near-body flag in the sign, keeping seed zero unambiguous.
    data[controls + 3] = (shadeBody ? 1 : -1) * (1 + seed);
    data[(count * rowWidth + gazeOffset) * 4 + 3] = (cuts[style] === 'beard' ? 8 : slim ? 4 : 0) + (a >> 19 & 3);
    if (shadeBody && p.zombie) {
      const expression = (count * rowWidth + expressionOffset) * 4;
      const catchBreath = Math.sin(seconds * (1.4 + .5 * seed) + 51 * seed);
      data[expression] = -.29 - .13 * Math.cos(37 * seed);
      data[expression + 1] = .68 * Math.sin(47 * seed);
      data[expression + 2] = -.46 + .37 * Math.cos(23 * seed);
      data[expression + 3] = (c >> 8 & 255) / 127.5 - 1;
      data[controls] = .64 + .26 * Math.cos(32 * seed) + .1 * catchBreath;
    } else if (shadeBody) {
      const expression = (count * rowWidth + expressionOffset) * 4;
      const t = seconds + seed * 37;
      const interest = Math.max(0, Math.sin(t * .81 + 13 * seed));
      const speak = p.gesture === 'chat' || p.gesture === 'call' ? Math.max(0, speechBeat(seconds, seed)) : 0;
      // Acknowledgement lifts a brow first and then draws the cheek up.
      // Talking, listening and posing for a photo aren't the same expression.
      const warmth = .5 + .5 * Math.cos(34 * seed);
      const lift = Math.max(0, Math.sin(t * .81 + 13 * seed + .31));
      const social = p.gesture === 'photo' ? .19 + .48 * photoAim(seconds, seed, p.portrait) :
        p.companion ? .21 + .36 * speak : .29 * speak;
      const smile = .072 + .214 * Math.sin(seed * 47) + .33 * interest ** 3 + social + .38 * data[expression];
      const response = .5 + .5 * Math.sin(3.61 * t + .31 * Math.cos(7 * t));
      data[expression] = Math.min(1.04, smile + attention * (.4 + .28 * warmth + .224 * response));
      data[expression + 1] = ((b & 255) / 255 - .5) * .93 + .17 * Math.sin(t * 1.34);
      data[expression + 2] = .273 * Math.cos(83 * seed) + .397 * lift ** 6 + attention * (.49 - .19 * warmth) + .23 * speak;
      data[expression + 3] = (c >> 8 & 255) / 127.5 - 1;
      data[controls] = Math.min(.61, .14 * interest ** 4 + .082 * attention + speak * (.33 + .26 * Math.sin(18.4 * t)));
      if (!civilian) data[controls] = Math.max(data[controls], .19 * breath.exhale);
    }

    if (civilian) {
      crowd.place(p, count, seconds, seed, breath, d2, data, reading, attention, observer, strap);
      if (!holding) data[controls + 3] = -(1 + seed);
      if (holding && p.gesture === 'photo')
        photo?.(p.id, hand.fromArray(data, count * rowWidth * 4 + sides[1].hand.index * 16), observer);
    }
    count++;
  }
  return {
    begin(time, eye) {
      seconds = time;
      observer.copy(eye);
      count = shadows.count = 0;
      posed = animated = false;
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
      if (posed) texture.needsUpdate = true;
      if (crowd && animated) crowd.rows.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      for (const { mesh } of batches) mesh.geometry.dispose();
      shadows.geometry.dispose();
      shadows.material.dispose();
      shadows.dispose();
      depth.dispose();
      glass?.dispose();
      crowd?.depth.dispose();
      crowd?.material.dispose();
      material.dispose();
    },
  };
}
