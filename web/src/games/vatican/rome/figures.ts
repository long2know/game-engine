import * as THREE from 'three';
import { streetShadowLayer } from '../daylight';
import { clothes, outfits, ridingArms } from './figures-clothes';
import { phone } from './figures-clothing-hands';
import { createGait } from './figures-gait';
import { detailOffset, expressionOffset, gazeOffset, head, paletteOffset, Pattern, pigments, rowWidth } from './figures-mesh';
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
  gesture?: 'chat' | 'point' | 'read';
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
    const varyings = 'centroid varying vec4 vGarment, vPortrait, vColor;\n';
    shader.vertexShader = varyings + joints + /* glsl */`
      attribute vec4 lift;
      attribute vec3 part;
    ` + shader.vertexShader
      .replace('#include <color_pars_vertex>', '')
      .replace('#include <color_vertex>', /* glsl */`
        #include <color_vertex>
        vec4 dye = swatch(${paletteOffset} + int(binding.w));
        vColor.rgb *= 2.0 * dye.rgb;
        vGarment = vec4(uv * 12.5, binding.w, dye.a);
        vPortrait = vec4(.0);
        vec3 rest = position;
        if (binding.w == ${pigments.indexOf('face')}.0 || any(notEqual(lift.xyz, vec3(.0))) || any(notEqual(part, vec3(.0)))) {
          vec3 p = position - vec3(.0, ${head.at.y}, ${head.at.z});
          vec4 mood = swatch(${expressionOffset});
          float slack = swatch(${detailOffset}).x;
          float side = abs(p.x);
          float front = smoothstep(.044, .082, -p.z);
          float jaw = (1. - smoothstep(-.091, -.024, p.y)) * smoothstep(.0, .055, -p.z);
          float sideBias = mood.y * clamp(p.x * 45., -1., 1.);
          float smile = mood.x + .32 * sideBias;
          rest += .0001 * (lift.xyz * smile + part * slack);
          rest.y += .0001 * lift.w * (mood.z + .63 * sideBias);
          rest.x += mood.w * p.x * .094 * jaw;
          rest.z -= .0027 * jaw * mood.w;
          float cheek = front * smoothstep(.018, .036, side) * (1. - smoothstep(.043, .065, side))
            * (1. - smoothstep(.004, .028, abs(p.y + .028)));
          rest.z -= .0033 * cheek * (smile + mood.w);
          rest.y += .0036 * cheek * max(.0, smile);
          float nose = smoothstep(.093, .109, -p.z) * (1. - smoothstep(.002, .021, abs(p.y + .034)));
          rest.z -= .0043 * mood.y * nose;
          float style = swatch(${gazeOffset}).w;
          float tile = mod(style, 8.);
          vPortrait.xy = (vec2(mod(tile, 4.), 1. - floor(tile / 4.)) + uv) * vec2(.25, .5);
          vGarment.xy = uv * vec2(6.2, 9.3);
          float jawline = smoothstep(.016, .077, side);
          float chin = 1. - smoothstep(-.094 + .076 * jawline, -.067 + .079 * jawline, p.y);
          float lip = 1. - smoothstep(.002, .009, abs(p.y + .054 + 11. * side * side));
          float whiskers = lip * (.47 + .53 * smoothstep(.0, .005, side)) * (1. - smoothstep(.021, .03, side));
          vPortrait.w = step(8., style) * max(chin, whiskers) * smoothstep(.0, .027, -p.z)
            + step(style, 3.) * .28 * chin * front;
          vPortrait.z = smoothstep(.058, .078, side);
          float blood = .54 * cheek + .47 * nose + .78 * vPortrait.z;
          vColor.rgb *= vec3(1.) + vec3(.124, -.113, -.075) * blood;
          float socket = front * smoothstep(.012, .023, side) * (1. - smoothstep(.038, .052, side))
            * (1. - smoothstep(.004, .019, abs(p.y - .003)));
          vColor.rgb *= 1. - .34 * smoothstep(.038, .073, p.y) - .17 * socket;
          vGarment.w -= .08 * nose + .044 * cheek;
        }
        if (binding.w == ${pigments.indexOf('coat')}.0) {
          vPortrait.rgb = swatch(${paletteOffset + pigments.indexOf('trim')}).rgb;
          vPortrait.w = swatch(${detailOffset}).z;
        }
        if (binding.w == ${pigments.indexOf('skin')}.0) vGarment.xy = uv * 21.;
        if (binding.w == ${pigments.indexOf('hair')}.0) vGarment.xy = uv * vec2(31., 5.);
        if (binding.w == ${pigments.indexOf('iris')}.0) {
          vec3 gaze = swatch(${gazeOffset}).xyz;
          vPortrait.xyz = vec3(uv / .0061, sign(position.x));
          gaze.x -= sign(position.x) * swatch(${detailOffset}).y;
          vGarment.xy = vec2(uv.x, (uv.y + .002) * gaze.z - .002) / .0061 - gaze.xy;
        }
        mat4 pose = skinning();
      `)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        #include <beginnormal_vertex>
        mat3 axes = mat3(pose);
        objectNormal = mat3(cross(axes[1], axes[2]), cross(axes[2], axes[0]),
          cross(axes[0], axes[1])) * objectNormal;
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(rest, 1.0)).xyz;');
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
        float relief = .0, wet = .0;
        roughnessFactor = vGarment.w;
        if (skin) {
          float fleck = smoothstep(.32, .46, grain.r) * smoothstep(.08, .29, grain.g);
          diffuseColor.rgb *= 1. + .103 * grain.r - .21 * fleck;
          roughnessFactor += .16 * grain.r;
          if (face) {
            vec3 detail = texture2D(portraitAtlas, vPortrait.xy).rgb - .502;
            detail *= mix(vec3(4.5), vec3(2.11), step(vec3(.0), detail));
            diffuseColor.rgb *= exp(.94 * detail);
            float growth = smoothstep(.0, 1., vPortrait.w * (1. + .94 * grain.r + .64 * grain.g));
            diffuseColor.rgb *= mix(vec3(1.), vec3(.19, .215, .246) * (1. + 1.16 * grain.r), growth);
            roughnessFactor = clamp(roughnessFactor - .051 * detail.g + .17 * growth, .37, .86);
            relief = (.033 * grain.r + .116 * detail.g + .19 * growth * grain.r) * .001;
          }
        } else if (hair) {
          diffuseColor.rgb *= .92 + 1.14 * grain.b + .21 * grain.r;
          roughnessFactor -= .22 * grain.b;
          relief = .000125 * grain.b;
        } else if (cornea) {
          // The aperture closes over a round iris, not a squashed eyeball.
          vec2 p = vGarment.xy;
          float r = length(p), aa = clamp(.35 * pixel, .035, .5);
          float rim = 1. - .77 * smoothstep(.65, .95, r);
          float pupil = smoothstep(.39 - aa, .39 + aa, r);
          float strands = texture2D(figureFibres, vec2(atan(p.y, p.x) * .31831, r * .36)).b;
          vec3 iris = diffuseColor.rgb * rim * (.77 + .86 * strands - .36 * p.y);
          iris += vec3(.067, .039, .014) * (1. - smoothstep(.45, .7, r));
          iris = mix(vec3(.004, .003, .002), iris, pupil);
          float edge = smoothstep(.89, 2.15, r);
          float corner = smoothstep(1.28, 1.86, -vPortrait.z * vPortrait.x);
          vec3 white = mix(vec3(.43, .386, .354), vec3(.274, .107, .086), max(.77 * edge, corner));
          diffuseColor.rgb = mix(iris, white, smoothstep(.93 - aa, .93 + aa, r));
          diffuseColor.rgb *= 1. - .64 * smoothstep(.0, .83, vPortrait.y);
          wet = (1. - smoothstep(.07, .45, pixel)) * (1. - edge) * (1. - smoothstep(.39, .92, vPortrait.y));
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
          diffuseColor.rgb *= 1. + .31 * grain.a + .17 * grain.r + .085 * grain.g;
          relief = .00023 * grain.a + .00008 * grain.r;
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
        if (skin) {
          float rim = 1. - saturate(dot(normal, geometryViewDir));
          vec3 wrap = vec3(.32, .136, .076) * (rim * rim + vPortrait.z);
          reflectedLight.indirectDiffuse *= vec3(1.24, 1.164, 1.124) + wrap;
          // Pale stone and open sky return light from opposite directions
          // in shade. Retain that modelling on darker complexions too.
          float sky = smoothstep(-.72, .7, vcN.y);
          vec3 bounce = mix(vec3(.164, .108, .081), vec3(.094, .151, .224), sky);
          reflectedLight.indirectDiffuse += bounce * sqrt(max(vec3(.0), diffuseColor.rgb)) *
            (.21 - .17 * smoothstep(.19, .91, irradiance.g));
          reflectedLight.directSpecular *= .52;
          reflectedLight.indirectSpecular *= .47;
          #if NUM_DIR_LIGHTS > 0
            // Scatter some of the light into the terminator, without
            // illuminating people in tunnels or behind a shadow caster.
            float facing = dot(normal, directionalLights[0].direction);
            float scatter = 1. - smoothstep(.0, .53, abs(facing));
            reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color *
              (vec3(.035, .012, .007) * scatter + .079 * wrap * max(.0, -facing));
          #endif
        } else if (hair) {
          // U runs across each lock. The broad reflection runs along
          // the fibres rather than over the surface like a plastic cap.
          strand *= inversesqrt(max(1e-16, dot(strand, strand)));
          float alignment = dot(strand, geometryViewDir);
          float gloss = exp(-9. * alignment * alignment) * (.79 + .97 * grain.b);
          reflectedLight.directSpecular *= .11 + .43 * gloss;
          reflectedLight.indirectSpecular *= .18 + .45 * gloss;
          #if NUM_DIR_LIGHTS > 0
            vec3 h = normalize(geometryViewDir + directLight.direction);
            float tilt = dot(strand, h) + .071 * dot(normal, h);
            float band = exp(-52. * tilt * tilt) * saturate(.14 + dot(normal, directLight.direction));
            reflectedLight.directSpecular += directLight.color * band * (.013 + .016 * grain.b)
              * (vec3(.53) + sqrt(max(diffuseColor.rgb, vec3(.0))));
          #endif
        } else if (cornea) {
          // The moist surface catches a high window or the sky. Its glint
          // changes direction with the viewer, not with the painted iris.
          vec3 r = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          float glint = pow(max(.0, dot(r, vec3(-.483, .755, .442))), 33.);
          float sky = 1. - smoothstep(.083, .21 + .29 * pixel, length(vGarment.xy - vec2(-.223, .204)));
          reflectedLight.indirectSpecular = wet * irradiance *
            (.017 * smoothstep(.31, .87, r.y) + .094 * glint + .41 * sky);
          reflectedLight.directSpecular *= .12 * wet;
        } else if (vGarment.w > .8) {
          float fuzz = pow(1. - saturate(dot(normal, geometryViewDir)), 3.);
          reflectedLight.indirectDiffuse += .049 * fuzz * irradiance * sqrt(max(vec3(.0), diffuseColor.rgb));
          reflectedLight.indirectSpecular *= .32;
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

const skin = [0xac7154, 0xd9a487, 0x7b4b38, 0xca9374, 0xb98066, 0xe8b498, 0x985f46, 0xcf967b];
const hair = [0x221d1b, 0x58382b, 0x30241f, 0x4b362d, 0x714331, 0x48362b, 0x5a4a41, 0x906744];
const irises = [0x563a25, 0x3f4a47, 0x39281e, 0x72512c, 0x595837, 0x3b3029, 0x674531, 0x3f4f56];
const outer = [0x4f6464, 0x916041, 0xd3bea5, 0x384653, 0x736351, 0x944f48,
  0xb48a4d, 0x53654f, 0xdacbb4, 0x5e7690, 0x7d494c, 0x9da8aa];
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
export function createFigures(root: THREE.Object3D, high: boolean, capacity: number): Figures {
  const data = new Float32Array(capacity * rowWidth * 4);
  const swatches = new Float64Array(capacity).fill(NaN);
  const texture = new THREE.DataTexture(data, rowWidth, capacity, THREE.RGBAFormat, THREE.FloatType);
  const material = fabric(texture), color = new THREE.Color();
  const shadows = contactShadows(capacity), animate = createGait(data, shadows);
  const group = new THREE.Group();
  const observer = new THREE.Vector3();
  group.name = 'Roma / passanti';
  group.add(shadows);
  root.add(group);
  const batches: { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; ids: THREE.InstancedBufferAttribute }[] = [];
  function batch(name: string, detail: number, make: () => THREE.InstancedBufferGeometry, depth?: THREE.ShaderMaterial) {
    const geometry = pattern(name, detail, make);
    const ids = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('person', ids);
    if (!depth && !geometry.hasAttribute('lift')) {
      // A neutral instance value on clothes and distant heads avoids two
      // unused weights per vertex and a separate shader program.
      geometry.setAttribute('lift', new THREE.InstancedBufferAttribute(new Int8Array(capacity * 4), 4));
      geometry.setAttribute('part', new THREE.InstancedBufferAttribute(new Int8Array(capacity * 3), 3));
    }
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, depth ?? material);
    if (depth) mesh.layers.set(streetShadowLayer);
    mesh.name = `Roma / ${name}`;
    group.add(mesh);
    batches.push({ mesh, ids });
    return (index: number) => ids.setX(geometry.instanceCount++, index);
  }
  const arms = batch('manubrio', high ? 2 : 1, () => ridingArms(high ? 2 : 1));
  const handset = batch('telefono', high ? 2 : 1, () => phone(high ? 2 : 1));
  const commuter = outfits.indexOf('commuter'), loose = cuts.indexOf('loose');
  const levels = [0, high ? 2 : 1].map(detail => ({
    suits: outfits.map(style => batch(style, detail, () => clothes(style, detail))),
    heads: cuts.map(style => batch(style, detail, () => portrait(style, detail))),
    mask: batch('maschera', detail, () => zombieMask(detail)),
  }));
  const depth = high ? shadowMaterial(texture) : undefined;
  const cast = depth && batch('ombra', 0, Pattern.silhouette, depth);
  for (const mesh of group.children) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.raycast = () => {};
  }
  let count = 0, seconds = 0;
  function place(p: FigurePose) {
    if (count === capacity) return;
    const a = hash(p.id + 173), b = hash(a + 8131), c = hash(b + 1021);
    const seed = p.player ? .02 : (a & 65535) / 65536;
    // Preserve the existing crowd IDs and vary a subset of the original looks.
    const plain = p.pose === 'drive' || (c >> 20 & 7) === 3 || (c >> 20 & 7) === 6;
    const suit = p.player ? 0 : plain ? commuter : b % commuter;
    const cut = c % loose;
    const style = p.pose === 'ride' ? cuts.indexOf('helmet') : p.player ? 0 :
      cuts[cut] === 'bun' && !(a & 1) ? loose : cut;
    const reading = p.pose === 'sit' && !p.player && !p.zombie && (p.gesture === 'read' || (b >> 16 & 3) === 3);
    const d2 = (p.x - observer.x) ** 2 + (p.y + .9 - observer.y) ** 2 + (p.z - observer.z) ** 2;
    const level = levels[Number(p.player || d2 < (high ? 81 : 49))];
    if (cast && d2 < 30 ** 2 && p.pose !== 'drive') cast(count);
    if (p.firstPerson && p.pose === 'ride') arms(count);
    else level.suits[suit](count);
    if (!p.firstPerson) {
      level.heads[style](count);
      if (p.zombie) level.mask(count);
      if (reading && level !== levels[0]) handset(count);
    }
    const key = p.player ? -Infinity : p.id;
    if (swatches[count] !== key) {
      const complexion = skin[b >> 8 & 7], silver = (a >> 19 & 3) === 3;
      const palette = p.player ? traveller : [0xffffff, complexion, silver ? 0x75675d : hair[c >> 12 & 7],
        outer[(a >>> 12) % outer.length], shirts[(c >>> 9) % shirts.length], trims[(b >>> 14) % trims.length],
        trousers[a >> 17 & 7], leather[b >> 24 & 3], bags[(c >>> 19) % bags.length], irises[a >> 22 & 7], complexion];
      const start = 4 * (rowWidth * count + paletteOffset);
      for (let i = 0; i < pigments.length; i++) {
        color.setHex(palette[i]).toArray(data, start + i * 4);
        data[start + i * 4 + 3] = finishes[pigments[i]];
      }
      swatches[count] = key;
    }
    const slim = cuts[style] === 'bun' || cuts[style] === 'bob' || cuts[style] === 'straw' || style === loose;
    const height = p.player || p.pose === 'drive' ? 1 : (slim ? .904 : .94) + .141 * seed;
    const build = p.player ? 1 : (slim ? .83 : .916) + .236 * (c >>> 24) / 255;
    const hips = p.player ? 1 : (slim ? .83 : .735) + .17 * build + .154 * (b >>> 24) / 255;
    const attention = animate(p, count, seconds, height, build, hips, seed, p.player ? undefined : outfits[suit],
      reading, !p.player && d2 < 18 ? observer : undefined);
    const controls = (count * rowWidth + detailOffset) * 4;
    data[controls + 2] = p.player || outfits[suit] === 'breton' ? 0 : Math.max(0, (b >> 25 & 7) - 5);
    data[(count * rowWidth + gazeOffset) * 4 + 3] = (cuts[style] === 'beard' ? 8 : slim ? 4 : 0) + (a >> 19 & 3);
    if (level !== levels[0] && !p.firstPerson) {
      const expression = (count * rowWidth + expressionOffset) * 4;
      const t = seconds + seed * 37;
      const interest = Math.max(0, Math.sin(t * .81 + 13 * seed));
      const speak = p.gesture === 'chat' ? Math.max(0, Math.sin(1.9 * t)) : 0;
      const smile = .17 + .23 * Math.sin(seed * 47);
      data[expression] = smile + .21 * interest ** 3 + .31 * attention * (.6 + .4 * Math.sin(52 * seed));
      data[expression + 1] = ((b & 255) / 255 - .5) * .85;
      data[expression + 2] = .18 * Math.cos(83 * seed) + .23 * interest ** 6 + .19 * attention + .19 * speak;
      data[expression + 3] = (c >> 8 & 255) / 127.5 - 1;
      data[controls] = .23 * interest ** 4 + .09 * attention + speak * (.33 + .26 * Math.sin(18.4 * t));
    }
    count++;
  }
  return {
    begin(time, eye) {
      seconds = time;
      observer.copy(eye);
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
      depth?.dispose();
      material.dispose();
    },
  };
}
