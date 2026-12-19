import * as THREE from 'three';
import cast from './citizens.json';
import type { Crowd } from './crowd';

const root = cast.joints.length * 2 + 3;
const motion = /* glsl */`
  uniform highp sampler2D crowdPoses;
  attribute float person;
  attribute vec4 links, weights;
  vec4 pose(int slot) {
    return texelFetch(crowdPoses, ivec2(slot, int(person)), 0);
  }
  vec3 turnBy(vec3 v, vec4 q) {
    return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v);
  }
  // Dual quaternions keep volume at flexed shoulders, wrists and knees.
  // Match the hemisphere of the largest influence before summing.
  void poseBody(out mat4 world, out vec4 rotation, out vec3 offset) {
    const int first = ${root};
    world = mat4(pose(first), pose(first + 1), pose(first + 2), pose(first + 3));
    int j = 2 * int(links.x);
    vec4 base = pose(j), q = base * weights.x, d = pose(j + 1) * weights.x;
    for (int i = 1; i < 4; i++) {
      if (weights[i] == .0) break;
      j = 2 * int(links[i]);
      vec4 r = pose(j);
      float w = dot(base, r) < .0 ? -weights[i] : weights[i];
      q += w * r;
      d += w * pose(j + 1);
    }
    float len = inversesqrt(max(1e-8, dot(q, q)));
    rotation = q * len;
    offset = (2. * len * len) * (q.w * d.xyz - d.w * q.xyz + cross(q.xyz, d.xyz));
  }
`;

function shadow(rows: THREE.DataTexture) {
  return new THREE.ShaderMaterial({
    uniforms: { crowdPoses: { value: rows } }, side: THREE.BackSide, colorWrite: false,
    vertexShader: motion + /* glsl */`
      void main() {
        mat4 world; vec4 rotation; vec3 offset;
        poseBody(world, rotation, offset);
        gl_Position = projectionMatrix * modelViewMatrix * (world * vec4(turnBy(position, rotation) + offset, 1.));
      }
    `,
    fragmentShader: 'void main() { gl_FragColor = vec4(.0); }',
  });
}

export function crowdMaterials(art: Crowd, rows: THREE.DataTexture, high: boolean) {
  const material = new THREE.MeshStandardMaterial({ name: 'Roma / passanti', map: art.atlas,
    alphaTest: high ? .218 : .34, alphaToCoverage: high, side: THREE.DoubleSide,
    normalMap: art.relief, normalScale: new THREE.Vector2(.8, .8) });
  material.userData.finish = 'cloth';
  material.userData.noShadow = true;
  material.addEventListener('dispose', () => rows.dispose());
  material.onBeforeCompile = shader => {
    shader.uniforms.crowdPoses = { value: rows };
    const varying = 'flat varying vec2 vCostume;\ncentroid varying vec3 vTailor, vScalp;\n';
    shader.vertexShader = varying + motion + /* glsl */`
      attribute float region;
      attribute vec3 blink, smile, jaw, brow;
    ` + shader.vertexShader.replace('#include <beginnormal_vertex>', /* glsl */`
      #include <beginnormal_vertex>
      mat4 world; vec4 rotation; vec3 offset;
      poseBody(world, rotation, offset);
      vec4 face = pose(${root + 4});
      vCostume = vec2(region, face.w);
      vec4 gaze = pose(${root + 5});
      vec3 rest = position + .0004 * (blink * face.x + smile * face.y + jaw * face.z + brow * gaze.w);
      vec3 eye = pose(${root + 6}).xyz;
      if (region == 3.) {
        eye.x *= sign(rest.x);
        vec2 angles = gaze.xy - vec2(sign(rest.x) * gaze.z, .0);
        vec2 s = sin(angles), c = cos(angles);
        mat2 yaw = mat2(c.x, -s.x, s.x, c.x), pitch = mat2(c.y, s.y, -s.y, c.y);
        rest -= eye;
        rest.yz = pitch * rest.yz;
        rest.xz = yaw * rest.xz;
        rest += eye;
        objectNormal.yz = pitch * objectNormal.yz;
        objectNormal.xz = yaw * objectNormal.xz;
      }
      vec3 n = turnBy(objectNormal, rotation);
      mat3 axes = mat3(world);
      objectNormal = mat3(cross(axes[1], axes[2]), cross(axes[2], axes[0]), cross(axes[0], axes[1])) * n;
      vec3 point = turnBy(rest, rotation) + offset;
      vec3 toHead = pose(${root - 1}).xyz + vec3(.0, .077, .054) - point;
      float r = inversesqrt(max(.01, dot(toHead, toHead)));
      float shade = saturate(.011 * r * r * (.23 + dot(n, toHead) * r));
      vTailor = vec3(position.y, rest.y - eye.y, shade);
      vScalp = normalMatrix * (axes * (-toHead * vec3(1., .58, .77)));
    `).replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = (world * vec4(point, 1.)).xyz;
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */`
      float rough = texture2D(normalMap, vNormalMapUv).a;
      bool hair = vCostume.x == 2.;
      bool face = vCostume.x == 1.;
      bool eye = vCostume.x == 3.;
      float skin = face ? 1. : .0;
      float cheek = smoothstep(-.179, -.075, vTailor.y);
      vec4 thread = texture2D(strata, vMapUv * 24.) - .5;
      if (vCostume.x == .0) {
        float luma = dot(diffuseColor.rgb, vec3(.25, .62, .13));
        float warm = smoothstep(.42, .93, (diffuseColor.r - diffuseColor.b) / (.012 + luma));
        skin = warm * smoothstep(.033, .15, luma) * smoothstep(.83, .96, vTailor.x);
        float panel = smoothstep(.78, .92, vTailor.x) * (1. - skin);
        float tone = 6.283 * fract(19.7 * vCostume.y);
        vec3 dye = vec3(.94, .89, .85) + vec3(.36, .21, .34) * cos(tone + vec3(.0, 1.54, 2.86));
        vec3 garment = mix(diffuseColor.rgb, vec3(luma), .21);
        diffuseColor.rgb = mix(diffuseColor.rgb, garment * dye * (1.08 + .26 * sin(37. * vCostume.y)), panel);
      }
      float roughnessFactor = clamp(rough * (1. - .23 * skin), .39, .91);
      if (eye) {
        roughnessFactor = .295;
        diffuseColor.rgb *= .96 - .37 * smoothstep(-.002, .005, vTailor.y);
      } else if (hair) {
        roughnessFactor = .68 + .12 * thread.b;
      } else {
        diffuseColor.rgb *= 1. + (.17 - .076 * skin) * thread.r + .058 * thread.a;
        roughnessFactor += .08 * thread.g;
      }
      diffuseColor.rgb *= 1. - .54 * vTailor.z;
    `).replace('#include <normal_fragment_maps>', /* glsl */`
      #include <normal_fragment_maps>
      // Thin double-sided hair cards need the broad shape of the cut,
      // not a separate flat highlight on every strip.
      if (hair) normal = normalize(mix(normalize(vScalp), normal, .33));
      else normal = normalize(mix(normal, nonPerturbedNormal, .78 * skin * (1. - cheek)));
    `).replace('#include <aomap_fragment>', /* glsl */`
      #include <aomap_fragment>
      float edge = pow(1. - saturate(dot(normal, geometryViewDir)), 3.);
      if (eye) {
        vec3 reflection = reflect(-geometryViewDir, normal);
        float pane = smoothstep(.978, .998, dot(reflection, normalize(vec3(-.42, .53, .81))));
        reflectedLight.indirectSpecular *= .48;
        reflectedLight.directSpecular *= .42;
        reflectedLight.indirectSpecular += vec3(.16, .18, .21) * pane * min(vec3(1.), irradiance);
      } else if (hair) {
        float sky = smoothstep(-.43, .69, vcN.y);
        vec3 fibre = sqrt(max(vec3(.0), diffuseColor.rgb));
        reflectedLight.indirectSpecular *= .25;
        reflectedLight.directSpecular *= .32;
        reflectedLight.indirectDiffuse += (.022 + .05 * sky + .042 * edge) * fibre * irradiance;
      } else {
        reflectedLight.indirectDiffuse *= vec3(1.) + vec3(.065, .0, -.02) * skin;
        reflectedLight.indirectSpecular *= .32 + .28 * skin;
        reflectedLight.directSpecular *= .64;
        vec3 wrap = mix(vec3(.05 * edge), vec3(1.17, .83, .66) * (.029 + .048 * edge), skin);
        reflectedLight.indirectDiffuse += wrap * sqrt(max(vec3(.0), diffuseColor.rgb)) * irradiance;
        #if NUM_DIR_LIGHTS > 0
          float scatter = 1. - smoothstep(.0, .55, abs(dot(normal, directionalLights[0].direction)));
          reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * vec3(.031, .012, .007) * scatter * skin;
        #endif
      }
    `).replace('#include <opaque_fragment>', /* glsl */`
      #include <opaque_fragment>
      // The moving shadow pass cannot reconstruct a smooth skin normal
      // from depth. Carry the actual sun contribution above opaque alpha
      // in the HDR target. Leave cutout coverage and wet pavement alone.
      if (!hair) {
        vec3 key = reflectedLight.directDiffuse + reflectedLight.directSpecular;
        vec3 luma = vec3(.25, .62, .13);
        float share = dot(key, luma) / max(.002, dot(totalDiffuse + totalSpecular, luma));
        gl_FragColor.a = 1.01 + saturate(share);
      }
    `);
  };
  return { material, depth: high ? shadow(rows) : undefined };
}
