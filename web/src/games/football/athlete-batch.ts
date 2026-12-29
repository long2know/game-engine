import * as THREE from 'three';
import { paintFace } from './athlete-head';
import { dyes, inks, outfit, type Outfit } from './athlete-kit';
import { athleteGeometry, head, joints, limbs, pelvis } from './athlete-model';
import type { AthleteMode, PlayerPose } from './players';
import { breaker, canvas, print, sunDirection } from './stadium-art';

const count = 22, tile = 128, columns = 8, rows = 6, portraits = count + 2;
const clubs = ['Harbor Athletic', 'Mesa United'];
const type = [
  'M0 3L3 0H8L11 3V15L8 18H3L0 15ZM3 4V14L4 15H7L8 14V4L7 3H4Z',
  'M1 3L5 0H7V15H10V18H1V15H4V4L1 6Z',
  'M0 3L3 0H8L11 3V8L3 14V15H11V18H0V12L8 6V4L7 3H4L3 4V6H0Z',
  'M0 0H8L11 3V7L9 9L11 11V15L8 18H0V15H7L8 14V11L7 10.5H3V7.5H7L8 7V4L7 3H0Z',
  'M6 0H10V11H11V14H10V18H7V14H0V10ZM3 11H7V4Z',
  'M0 0H11V3H3V7H8L11 10V15L8 18H0V15H7L8 14V11L7 10H0Z',
  'M0 3L3 0H11V3H4L3 4V7H8L11 10V15L8 18H3L0 15ZM3 10V14L4 15H7L8 14V11L7 10Z',
  'M0 0H11V4L5 18H1L8 3H3V6H0Z',
  'M0 3L3 0H8L11 3V7L9 9L11 11V15L8 18H3L0 15V11L2 9L0 7ZM3 4V7L4 7.5H7L8 7V4L7 3H4ZM3 11V14L4 15H7L8 14V11L7 10.5H4Z',
  'M0 3L3 0H8L11 3V15L8 18H0V15H7L8 14V11H3L0 8ZM3 4V7L4 8H8V4L7 3H4Z',
];

function transfers(mode: AthleteMode) {
  const basketball = mode === 'basketball', soccer = mode === 'soccer';
  const ctx = canvas(tile * columns, tile * rows), texture = print(ctx);
  const glyphs = type.map(path => new Path2D(path));
  function cell(slot: number) {
    ctx.setTransform(1, 0, 0, 1, slot % columns * tile, Math.floor(slot / columns) * tile);
    ctx.clearRect(0, 0, tile, tile);
  }
  cell(count);
  breaker(ctx, 64, 64, 111);
  cell(count + 1);
  ctx.translate(6, 6);
  ctx.scale(.91, .91);
  ctx.fillStyle = '#fffaf3';
  const star = new Path2D('M4 89L67 51L76 21L88 47L122 38L98 65L112 91L80 79L52 105L61 76ZM9 104L55 78L49 90Z');
  if (mode !== 'football') {
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#a51d28';
    ctx.stroke(star);
  }
  ctx.fill(star);
  ctx.fillStyle = '#ffc341';
  ctx.fill(new Path2D('M36 77L74 55L78 40L85 55L103 50L90 64L97 77L80 71L65 84L70 66Z'));

  function printKit(slot: number, look: Outfit) {
    const { home, keeper, number } = look;
    cell(slot);
    ctx.fillStyle = keeper ? (home ? '#09213a' : '#ffffff') : home ? '#ffffff' : '#d92311';
    ctx.strokeStyle = keeper ? (home ? '#ffc76a' : '#361445') : home ? (basketball ? '#ffbf41' : '#0fdac4') : '#7d1625';
    ctx.textAlign = 'center';
    ctx.font = basketball ? '900 15px sans-serif' : soccer ? '900 10px sans-serif' : '900 11px sans-serif';
    const label = basketball ? (home ? 'BREAKERS' : 'METEORS') :
      soccer ? clubs[look.team].toUpperCase() : home ? 'T I D E' : 'C O M E T S';
    ctx.fillText(label, 64, 18, 105);
    const digits = String(number), span = 14 * digits.length - 3, scale = Math.min(4.22, 97 / span);
    ctx.translate(64 - scale * span / 2, 27);
    ctx.scale(scale, 4.85);
    ctx.lineJoin = 'bevel';
    ctx.lineWidth = 1.25;
    for (const digit of digits) {
      const path = glyphs[Number(digit)];
      ctx.stroke(path);
      ctx.fill(path, 'evenodd');
      ctx.translate(14, 0);
    }
    cell(portraits + slot);
    paintFace(ctx, look, mode !== 'football');
  }
  return { texture, printKit };
}

// One matrix palette row per athlete. A rigid vertex needs just three
// fetches, and the shadow pass uses the same pose as the color pass.
const colors = joints.length * 3, row = (colors + inks.length + 1) * 4;
const rig = /* glsl */`
  uniform highp sampler2D roster;
  attribute vec4 binding;
  vec4 lookupKit(int column) {
    return texelFetch(roster, ivec2(column, gl_InstanceID), 0);
  }
  mat4 joint(float jointIndex) {
    int i = int(jointIndex) * 3;
    return transpose(mat4(lookupKit(i), lookupKit(i + 1), lookupKit(i + 2), vec4(0.0, 0.0, 0.0, 1.0)));
  }
  mat4 uniformPose() {
    mat4 bone = joint(binding.x);
    if (binding.z > 0.0) bone += (joint(binding.y) - bone) * binding.z;
    return bone;
  }
`;
const varying = 'varying vec4 vFabric; varying vec3 vPrint;\n';

function uniform(roster: THREE.DataTexture, atlas: THREE.Texture, low: boolean) {
  const material = low ? new THREE.MeshPhongMaterial({ shininess: 44, specular: 0xb2bdc3 }) : new THREE.MeshStandardMaterial();
  material.onBeforeCompile = shader => {
    shader.uniforms.roster = { value: roster };
    shader.uniforms.patches = { value: atlas };
    shader.vertexShader = rig + varying + 'attribute vec4 fabric;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */`
        mat4 frame = uniformPose();
        vec3 objectNormal = mat3(frame) * normal;
        vFabric = lookupKit(${colors} + int(fabric.x));
        vFabric.rgb *= fabric.y;
        vPrint = vec3(0.0);
        if (binding.w > 0.5) {
          float cell = float(gl_InstanceID);
          if (binding.w == 3.0) cell += ${portraits}.0;
          else if (binding.w == 2.0) cell = lookupKit(${colors + inks.length}).x;
          vec2 tile = vec2(mod(cell, ${columns}.0), ${rows - 1}.0 - floor(cell / ${columns}.0));
          vPrint.xy = (tile + clamp(fabric.zw, 0.03, 0.97)) / vec2(${columns}.0, ${rows}.0);
          vPrint.z = binding.w == 4.0 ? -fabric.y : fabric.y;
        }
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed = (frame * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = varying + 'uniform sampler2D patches;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        diffuseColor.rgb *= vFabric.rgb;
        if (vPrint.z != 0.0) {
          vec4 mark = texture2D(patches, vPrint.xy);
          vec3 ink = vPrint.z < 0.0 ? vec3(0.98) : mark.rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, ink * abs(vPrint.z), mark.a);
        }
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFabric.a;')
      .replace('#include <specularmap_fragment>', 'float specularStrength = 0.014 + pow(1.0 - vFabric.a, 4.0);')
      .replace('#include <emissivemap_fragment>', /* glsl */`
        float rim = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += vec3(0.12, 0.22, 0.3) * rim * rim * (1.0 - smoothstep(0.3, 0.55, vFabric.a));
      `);
  };
  material.addEventListener('dispose', () => { atlas.dispose(); roster.dispose(); });
  return material;
}

// Cleat and hip occlusion stay attached to the turf even between steps.
// Without a live sun map, project the articulated silhouette onto the turf too.
function contacts(scene: THREE.Scene, cast: boolean) {
  const ctx = canvas(64, 64), falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#ffffff');
  falloff.addColorStop(.54, '#ffffffc0');
  falloff.addColorStop(1, '#ffffff00');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const material = new THREE.MeshBasicMaterial({ map: print(ctx, 1), transparent: true, depthWrite: false,
    color: 0x091a20, opacity: .34, toneMapped: false });
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material, count * (cast ? 15 : 3));
  marks.frustumCulled = false;
  marks.renderOrder = -1;
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(marks);
  const m = new THREE.Matrix4(), points = joints.map(() => new THREE.Vector3());
  let length = 0;
  function spot(x: number, z: number, a: number, b: number, dx = 1, dz = 0) {
    m.set(dx * a, 0, -dz * b, x, 0, 1, 0, .012, dz * a, 0, dx * b, z, 0, 0, 0, 1);
    marks.setMatrixAt(length++, m);
  }
  function line(first: number, last: number, radius: number) {
    const a = points[first], b = points[last], dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.max(.0001, Math.hypot(dx, dz));
    spot(a.x + dx * .5, a.z + dz * .5, radius + d * .5, radius, dx / d, dz / d);
  }
  function player(width: number) {
    const center = points[pelvis];
    const weight = 1 - .57 * THREE.MathUtils.smoothstep(center.y, 1.06, 1.61);
    spot(center.x, center.z, .73 * weight, .54 * width * weight);
    for (const { foot } of limbs) {
      const p = points[foot], w = 1 - THREE.MathUtils.smoothstep(p.y, .11, .46);
      if (w > 0) spot(p.x, p.z, .27 * w, .23 * w);
    }
    if (!cast) return;
    for (const point of points) point.addScaledVector(sunDirection, -point.y / sunDirection.y);
    line(pelvis, head, .36 * width);
    line(limbs[0].arm, limbs[1].arm, .24 * width);
    for (const { thigh, shin, foot, arm, forearm, hand } of limbs) {
      line(thigh, shin, .166 * width);
      line(shin, foot, .128);
      line(arm, forearm, .13 * width);
      line(forearm, hand, .105);
    }
  }
  function finish() {
    marks.count = length;
    marks.instanceMatrix.needsUpdate = true;
    length = 0;
  }
  return { points, player, finish };
}

export function athleteBatch(scene: THREE.Scene, low: boolean, mode: AthleteMode) {
  const root = new THREE.Matrix4(), frame = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
  const data = new Float32Array(count * row);
  const roster = new THREE.DataTexture(data, row / 4, count, THREE.RGBAFormat, THREE.FloatType);
  const atlas = transfers(mode), looks: Outfit[] = [];
  const geometry = athleteGeometry(low, mode), mesh = new THREE.Mesh(geometry, uniform(roster, atlas.texture, low));
  mesh.frustumCulled = false;
  mesh.name = mode === 'basketball' ? 'Harbor Breakers / Mesa Meteors'
    : mode === 'soccer' ? clubs.join(' / ') : 'Harbor Tide / Mesa Comets';
  mesh.castShadow = mesh.receiveShadow = !low;
  if (!low) {
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = shader => {
      shader.uniforms.roster = { value: roster };
      shader.vertexShader = rig + shader.vertexShader.replace('#include <begin_vertex>',
        'vec3 transformed = (uniformPose() * vec4(position, 1.0)).xyz;');
    };
    mesh.customDepthMaterial = depth;
    mesh.material.addEventListener('dispose', () => depth.dispose());
  }
  scene.add(mesh);
  const shadows = contacts(scene, low && mode !== 'basketball');
  let next = 0, offset = 0, changed = false;
  function begin(id: number, p: PlayerPose) {
    const slot = next++, last = looks[slot];
    offset = slot * row;
    if (last?.id === id && last.home === p.home && last.number === p.number && last.role === p.role) return last;
    const look = looks[slot] = outfit(id, p, mode);
    atlas.printKit(slot, look);
    changed = true;
    for (let i = 0; i < inks.length; i++) {
      const name = inks[i], dye = dyes[name];
      const tint = look.colors[name] ?? dye[look.team];
      const start = offset + (colors + i) * 4;
      color.setHex(tint).toArray(data, start);
      data[start + 3] = dye[2];
    }
    data[offset + row - 4] = count + look.team;
    return look;
  }
  function bind(bone: number, at: THREE.Vector3, q: THREE.Quaternion, x = 1, y = 1, z = x) {
    frame.compose(at, q, scale.set(x, y, z)).premultiply(root);
    const origin = joints[bone], e = frame.elements;
    shadows.points[bone].setFromMatrixPosition(frame);
    for (let i = 0; i < 3; i++) {
      const p = offset + bone * 12 + i * 4;
      data[p] = e[i];
      data[p + 1] = e[i + 4];
      data[p + 2] = e[i + 8];
      data[p + 3] = e[i + 12] - e[i] * origin.x - e[i + 4] * origin.y - e[i + 8] * origin.z;
    }
  }
  function finish() {
    geometry.instanceCount = next;
    if (changed) atlas.texture.needsUpdate = true;
    changed = false;
    roster.needsUpdate = true;
    shadows.finish();
    next = 0;
  }
  return { root, begin, bind, end: shadows.player, finish };
}
