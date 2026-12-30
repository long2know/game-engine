import * as THREE from 'three';
import { faceSurface, paintFace } from './athlete-head';
import { dyes, inks, outfit, type Outfit } from './athlete-kit';
import { athleteGeometry, head, joints, limbs, pelvis } from './athlete-model';
import type { AthleteMode, PlayerPose, UniformStyle } from './players';
import { breaker, canvas, print } from './stadium-art';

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

function transfers(mode: AthleteMode, sport: UniformStyle) {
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
    const label = sport !== mode ? (home ? 'HARBOR' : 'MESA') : basketball ? (home ? 'BREAKERS' : 'METEORS') :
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
    return paintFace(ctx, look, mode !== 'football');
  }
  return { texture, printKit };
}

// One matrix palette row per athlete. A rigid vertex needs just three
// fetches, and the shadow pass uses the same pose as the color pass.
// The portrait fit is static; its three signals share the crest texel.
const colors = joints.length * 3, fit = colors + inks.length, badge = fit + 1, row = (badge + 1) * 4;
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
  vec3 jawPose(out vec3 expression) {
    expression = vec3(0.0);
    vec3 rest = position;
    if (binding.w == 3.0) {
      expression = lookupKit(${badge}).yzw;
      vec2 p = position.xy - vec2(${joints[head].x}, ${joints[head].y});
      float chin = smoothstep(0.063, 0.098, -p.y) * smoothstep(0.01, 0.08, p.x);
      rest.xy -= vec2(0.0016, 0.0048) * chin * expression.y;
    }
    return rest;
  }
`;
const varying = /* glsl */`
  varying vec4 vFabric, vFit;
  varying vec3 vPrint, vFace;
  const vec2 sheet = vec2(${columns}.0, ${rows}.0);
`;

function uniform(roster: THREE.DataTexture, atlas: THREE.Texture, low: boolean) {
  const material = low ? new THREE.MeshPhongMaterial({ shininess: 44, specular: 0xb2bdc3 }) : new THREE.MeshStandardMaterial();
  material.onBeforeCompile = shader => {
    shader.uniforms.roster = { value: roster };
    shader.uniforms.patches = { value: atlas };
    shader.vertexShader = rig + varying + 'attribute vec4 fabric;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */`
        mat4 frame = uniformPose();
        // Cofactors keep the normal perpendicular through nonuniform builds and bent seams.
        mat3 axes = mat3(frame);
        vec3 objectNormal = mat3(cross(axes[1], axes[2]), cross(axes[2], axes[0]), cross(axes[0], axes[1])) * normal;
        vFabric = lookupKit(${colors} + int(fabric.x));
        vFabric.rgb *= fabric.y;
        vPrint = vec3(0.0);
        if (binding.w > 0.5) {
          float cell = float(gl_InstanceID);
          if (binding.w == 3.0) cell += ${portraits}.0;
          else if (binding.w == 2.0) cell = lookupKit(${badge}).x;
          vec2 tile = vec2(mod(cell, ${columns}.0), ${rows - 1}.0 - floor(cell / ${columns}.0));
          vPrint.xy = (tile + clamp(fabric.zw, 0.03, 0.97)) / sheet;
          vPrint.z = binding.w == 4.0 ? -fabric.y : fabric.y;
        }
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed = (frame * vec4(jawPose(vFace), 1.0)).xyz;')
      .replace('#include <project_vertex>', /* glsl */`
        #include <project_vertex>
        vFit = vec4(0.0);
        if (binding.w == 3.0) {
          if (vFace.x + vFace.y > 0.0) vFit = lookupKit(${fit});
          // Use projected size, not camera range: courtside replays zoom in place.
          vFace *= smoothstep(0.08, 0.15, projectionMatrix[1][1] / max(0.01, gl_Position.w));
        }
      `);
    shader.fragmentShader = varying + faceSurface + 'uniform sampler2D patches;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        diffuseColor.rgb *= vFabric.rgb;
        float finish = vFabric.a;
        if (vPrint.z != 0.0) {
          vec2 uv = vPrint.xy;
          vec4 lid = vec4(0.0);
          if (vFace.x + vFace.y + vFace.z > 0.0) {
            vec2 p = (fract(uv * sheet) - vec2(0.5, 1.0)) * vec2(${tile}.0, -${tile}.0);
            if (vFace.x > 0.0 && abs(p.y - 52.0) < 9.0) lid = eyelids(p);
            if (vFace.y > 0.0) uv.y += partLips(p) / ${tile * rows}.0;
            if (vFace.z > 0.0) finish -= exertion(p, diffuseColor.rgb);
          }
          vec4 mark = texture2D(patches, uv);
          vec3 ink = vPrint.z < 0.0 ? vec3(0.98) : mark.rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, ink * abs(vPrint.z), mark.a);
          diffuseColor.rgb = mix(diffuseColor.rgb, lid.rgb, lid.a);
        }
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = finish;')
      .replace('#include <specularmap_fragment>', 'float specularStrength = 0.014 + pow(1.0 - finish, 4.0);')
      .replace('#include <emissivemap_fragment>', /* glsl */`
        float rim = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        float grazing = rim * rim;
        diffuseColor.rgb += vec3(0.038, 0.055, 0.069) * grazing * smoothstep(0.66, 0.79, vFabric.a);
        totalEmissiveRadiance += vec3(0.12, 0.22, 0.3) * grazing * (1.0 - smoothstep(0.3, 0.55, vFabric.a));
      `);
  };
  material.addEventListener('dispose', () => { atlas.dispose(); roster.dispose(); });
  return material;
}

// Sample the sole at both ends so pressure moves from heel to toe as the foot rolls.
// On Low, project the silhouette along the venue's key light in the same batch.
function contacts(scene: THREE.Scene, low: boolean) {
  const key = low ? scene.children.find(light => light instanceof THREE.DirectionalLight) : undefined;
  const ray = key?.position.clone().sub(key.target.position);
  const cast = .34 * (key?.shadow.intensity ?? 1);
  const probes = joints.map((): [x: number, y: number, radius: number][] => []);
  for (const { foot, hand, shin } of limbs) {
    probes[foot].push([-.04, -.102, .185], [.16, -.099, .205]);
    probes[hand].push([0, -.107, .164]);
    probes[shin].push([0, 0, .224]);
  }
  const capacity = count * (1 + probes.flat().length + (ray ? 10 : 0));
  const ctx = canvas(64, 64), falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#ffffff');
  falloff.addColorStop(.54, '#ffffffc0');
  falloff.addColorStop(1, '#ffffff00');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const material = new THREE.MeshBasicMaterial({ map: print(ctx, 1), transparent: true, depthWrite: false,
    color: 0x091a20, vertexColors: true, toneMapped: false });
  const tint = new THREE.InstancedBufferAttribute(new Uint8Array(capacity * 4).fill(255), 4, true);
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  plane.setAttribute('color', tint.setUsage(THREE.DynamicDrawUsage));
  const marks = new THREE.InstancedMesh(plane, material, capacity);
  marks.frustumCulled = false;
  marks.renderOrder = -1;
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(marks);
  const m = new THREE.Matrix4(), point = new THREE.Vector3(), points = joints.map(() => new THREE.Vector3());
  let length = 0;
  function spot(x: number, z: number, a: number, b: number, opacity: number, dx = 1, dz = 0) {
    m.set(dx * a, 0, -dz * b, x, 0, 1, 0, .012, dz * a, 0, dx * b, z, 0, 0, 0, 1);
    tint.setW(length, opacity);
    marks.setMatrixAt(length++, m);
  }
  function joint(bone: number, frame: THREE.Matrix4) {
    points[bone].setFromMatrixPosition(frame);
    for (const [x, y, r] of probes[bone]) {
      point.set(x, y, 0).applyMatrix4(frame);
      const fade = THREE.MathUtils.smoothstep(point.y, .022, .31);
      const radius = r + .11 * fade;
      if (fade < 1) spot(point.x, point.z, radius, radius, .46 * (1 - fade));
    }
  }
  function line(first: number, last: number, radius: number, opacity = cast) {
    const a = points[first], b = points[last], dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    spot(a.x + dx * .5, a.z + dz * .5, radius + d * .5, radius, opacity, d ? dx / d : 1, d ? dz / d : 0);
  }
  function player(width: number) {
    const y = points[pelvis].y, lift = THREE.MathUtils.smoothstep(y, 1.04, 1.89);
    const prone = 1 - THREE.MathUtils.smoothstep(y, .29, .82);
    line(pelvis, head, .36 + .21 * width + .17 * lift, .28 + .13 * prone - .16 * lift);
    if (!ray || ray.y <= 0) return;
    for (const point of points) point.addScaledVector(ray, -point.y / ray.y);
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
    tint.needsUpdate = true;
    length = 0;
  }
  return { joint, player, finish };
}

export function athleteBatch(scene: THREE.Scene, low: boolean, mode: AthleteMode, sport: UniformStyle) {
  const root = new THREE.Matrix4(), frame = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
  const data = new Float32Array(count * row);
  const roster = new THREE.DataTexture(data, row / 4, count, THREE.RGBAFormat, THREE.FloatType);
  const atlas = transfers(mode, sport), looks: Outfit[] = [];
  const geometry = athleteGeometry(low, mode, sport), mesh = new THREE.Mesh(geometry, uniform(roster, atlas.texture, low));
  mesh.frustumCulled = false;
  mesh.name = sport !== mode ? `Sideline ${sport} / Harbor vs Mesa` : mode === 'basketball' ? 'Harbor Breakers / Mesa Meteors'
    : mode === 'soccer' ? clubs.join(' / ') : 'Harbor Tide / Mesa Comets';
  mesh.castShadow = mesh.receiveShadow = !low;
  if (!low) {
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = shader => {
      shader.uniforms.roster = { value: roster };
      shader.vertexShader = rig + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        vec3 expression;
        vec3 transformed = (uniformPose() * vec4(jawPose(expression), 1.0)).xyz;
      `);
    };
    mesh.customDepthMaterial = depth;
    mesh.material.addEventListener('dispose', () => depth.dispose());
  }
  scene.add(mesh);
  const shadows = contacts(scene, low);
  let next = 0, offset = 0, changed = false;
  function begin(id: number, p: PlayerPose) {
    const slot = next++, last = looks[slot];
    offset = slot * row;
    if (last?.id === id && last.home === p.home && last.number === p.number && last.role === p.role) return last;
    const look = looks[slot] = outfit(id, p, mode, sport);
    data.set(atlas.printKit(slot, look), offset + fit * 4);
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
  function face(closure: number, exhale: number, effort: number) {
    data[offset + row - 3] = closure;
    data[offset + row - 2] = exhale;
    data[offset + row - 1] = effort;
  }
  function bind(bone: number, at: THREE.Vector3, q: THREE.Quaternion, x = 1, y = 1, z = x) {
    frame.compose(at, q, scale.set(x, y, z)).premultiply(root);
    const origin = joints[bone], e = frame.elements;
    shadows.joint(bone, frame);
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
  return { low, mode, sport, root, begin, face, bind, end: shadows.player, finish };
}
