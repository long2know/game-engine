import * as THREE from 'three';
import { movingReceiver } from '../daylight';
import { level } from '../route';
import cast from './citizens.json';
import type { Crowd } from './crowd';
import { combDirection, groom, looseHair, sheen } from './crowd-groom';
import { cornea, cornealNormal, portraitMap, portraitSurface, portraitVertex } from './crowd-portrait';
import { trevi } from './sites';
import { copingRadius, court, drop, poolLevel } from './trevi-plan';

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
  vec3 gripFit(vec3 point) {
    vec4 wrist = pose(${root + 8});
    if (wrist.w == .0) return point;
    vec4 grip = step(vec4(${cast.joints.indexOf('Bip01_R_Hand')}.), links);
    if (links.x < ${cast.joints.indexOf('Bip01_R_Clavicle')}.) {
      wrist = pose(${root + 9});
      if (wrist.w == .0) return point;
      grip = step(vec4(${cast.joints.indexOf('Bip01_L_Hand')}.), links)
        - step(vec4(${cast.joints.indexOf('Bip01_R_Clavicle')}.), links);
    }
    float hand = dot(weights, grip);
    return mix(point, wrist.xyz, hand * (1. - wrist.w));
  }
`;

function shadow(rows: THREE.DataTexture) {
  return new THREE.ShaderMaterial({
    uniforms: { crowdPoses: { value: rows } }, side: THREE.BackSide, colorWrite: false,
    vertexShader: motion + /* glsl */`
      void main() {
        mat4 world; vec4 rotation; vec3 offset;
        poseBody(world, rotation, offset);
        gl_Position = projectionMatrix * modelViewMatrix * (world * vec4(gripFit(turnBy(position, rotation) + offset), 1.));
      }
    `,
    fragmentShader: 'void main() { gl_FragColor = vec4(.0); }',
  });
}

export function crowdMaterials(art: Pick<Crowd, 'atlas' | 'relief'>, rows: THREE.DataTexture, high: boolean, deck: number) {
  const material = new THREE.MeshStandardMaterial({ name: 'Roma / passanti', map: art.atlas,
    alphaTest: high ? .239 : .252, alphaToCoverage: true, side: THREE.DoubleSide,
    normalMap: art.relief, normalScale: new THREE.Vector2(.8, .8) });
  material.userData.finish = 'cloth';
  material.userData.noShadow = true;
  material.addEventListener('dispose', () => rows.dispose());
  material.onBeforeCompile = shader => {
    shader.uniforms.crowdPoses = { value: rows };
    shader.uniforms.coachDeck = { value: deck };
    const varying = `uniform float coachDeck;
      flat varying vec4 vCostume;
      centroid varying vec4 vTailor, vFeatures;
      centroid varying vec3 vScalp, vCarLight, vBrush;\n`;
    shader.vertexShader = varying + motion + /* glsl */`
      attribute vec2 region;
      attribute vec3 blink, smile, jaw, brow, squint, press, furrow, rounding;
      void shape(vec3 packedDelta, float weight, inout vec3 displacement, inout vec3 slope) {
        vec3 shift = floor(packedDelta / 256.);
        displacement += shift * weight;
        slope += (packedDelta - 256. * shift - 128.) * weight;
      }
      // Measure the inside of a bend in the skinned joint frame. A screen
      // area ratio changes abruptly along the edges of MSAA triangles.
      float compression(vec3 n) {
        int link = int(links.x);
        int first = -1;
        if (link == ${cast.joints.indexOf('Bip01_L_Thigh')} || link == ${cast.joints.indexOf('Bip01_L_Calf')})
          first = ${cast.joints.indexOf('Bip01_L_Thigh')};
        if (link == ${cast.joints.indexOf('Bip01_R_Thigh')} || link == ${cast.joints.indexOf('Bip01_R_Calf')})
          first = ${cast.joints.indexOf('Bip01_R_Thigh')};
        if (link == ${cast.joints.indexOf('Bip01_L_UpperArm')} || link == ${cast.joints.indexOf('Bip01_L_Forearm')})
          first = ${cast.joints.indexOf('Bip01_L_UpperArm')};
        if (link == ${cast.joints.indexOf('Bip01_R_UpperArm')} || link == ${cast.joints.indexOf('Bip01_R_Forearm')})
          first = ${cast.joints.indexOf('Bip01_R_UpperArm')};
        if (first < 0) return .0;
        vec3 along = first < ${cast.joints.indexOf('Bip01_Spine1')} ? vec3(.0, -1., .0)
          : vec3(.704 * sign(position.x), -.686, .184);
        vec3 change = turnBy(along, normalize(pose(2 * first + 2))) - turnBy(along, normalize(pose(2 * first)));
        return smoothstep(.16, 1.23, dot(n, change));
      }
    ` + shader.vertexShader.replace('#include <beginnormal_vertex>', /* glsl */`
      #include <beginnormal_vertex>
      mat4 world; vec4 rotation; vec3 offset;
      poseBody(world, rotation, offset);
      vec4 face = pose(${root + 4});
      vec4 gaze = pose(${root + 5});
      vec4 socket = pose(${root + 6});
      vec3 eye = socket.xyz;
      vec4 tension = pose(${root + 7});
      vec4 pivot = pose(${root - 1});
      vCostume = vec4(region.x, face.w, face.x, smoothstep(.22, .96, fract(4.71 * face.w)));
      if (region.x == 1.) vCostume.w = pose(${root - 3}).w;
      ${portraitVertex}
      vec3 n = turnBy(objectNormal, rotation);
      mat3 axes = mat3(world);
      objectNormal = mat3(cross(axes[1], axes[2]), cross(axes[2], axes[0]), cross(axes[0], axes[1])) * n;
      vec3 point = gripFit(turnBy(rest, rotation) + offset);
      vec3 toHead = pivot.xyz + vec3(.0, .092, .028) - point;
      float r = inversesqrt(max(.01, dot(toHead, toHead)));
      float shade = saturate(.011 * r * r * (.23 + dot(n, toHead) * r));
      if (position.y > 1. && abs(position.x) < .2 && region.x <= 1.) {
        vec4 hand = pose(${root + 8});
        if (hand.w == .0 && hand.y > 1.) {
          vec3 ray = hand.xyz - point;
          float reach = length(ray);
          shade += (1. - smoothstep(.024, .134, reach)) * saturate(.17 + dot(n, ray) / max(.01, reach));
        }
      }
      vec4 card = pose(${root + 10});
      if (card.w != .0 && (region.x == .0 || (card.w == .038 && region.x <= 2.))) {
        // Project a fingertip onto the live phone or paper, not a plane
        // fixed to the torso. Darken the pads where daylight can't enter.
        vec4 toCard = pose(${root + 11});
        vec3 local = turnBy(point - card.xyz, toCard);
        vec2 extent = vec2(card.w, card.w > .1 ? .103 : card.w > .06 ? .038 : .077);
        vec3 nearest = card.w < .0 ? vec3(.0, .0, clamp(local.z, -.15, .15))
          : vec3(.0, clamp(local.yz, -extent, extent));
        vec3 ray = nearest - local;
        float facing = dot(turnBy(n, toCard), ray) / max(.002, length(ray));
        float distanceToProp = length(ray) + min(.0, card.w);
        shade += (1. - smoothstep(.005, .037, distanceToProp)) * saturate(.51 + facing);
      }
      vTailor = vec4(position.y, rest.y - eye.y, shade, region.y / 255.);
      vec3 radial = local + vec3(.0, -.012, .081);
      if (tail > .0) {
        vec3 tuft = vec3(local.x, .34 * (local.y + .02), local.z + .219);
        radial = mix(radial, tuft, tail);
      }
      vScalp = normalMatrix * (axes * turnBy(radial * vec3(1., .64, .83), rotation));
      ${combDirection}
      if (region.x == .0) {
        vFeatures.w = floor(blink.z / 256.) / 127.;
        vScalp = floor(jaw / 256.);
        if (vFeatures.w > .0) vBrush = vec3(floor(blink.xy / 256.) * .25, floor(smile.x / 256.) / 127.);
        else vBrush = vec3(.0, .0, compression(n));
      }
      if (region.x == 3.) {
        vScalp = normalMatrix * (axes * turnBy(vec3(1., .0, .0), rotation));
        vBrush = normalMatrix * (axes * turnBy(vec3(.0, 1., .0), rotation));
        vTailor.xyz = vec3(.006 / globeRadius, lids);
      } else if ((style == .0 || style == 10.) && region.x < 2. && local.y < -.14 && abs(local.x) < .13) {
        // The two open collars have broad triangles that end at the
        // shirt. Interpolate one shoulder frame across both UV islands.
        vec4 chest = normalize(pose(${2 * cast.joints.indexOf('Bip01_Spine2')}));
        vScalp = normalMatrix * (axes * turnBy(vec3(1., .0, .0), chest));
        vBrush = normalMatrix * (axes * turnBy(vec3(.0, 1., .0), chest));
      } else if (region.x == 4.) {
        vScalp = normalMatrix * objectNormal;
        vCostume.w = floor(blink.z / 256.) / 127.;
        vFeatures = vec4(normalMatrix * (axes * turnBy(floor(smile / 256.) / 127., rotation)), floor(blink.x / 256.) / 127.);
        vTailor = vec4(uv, region.y / 255., floor(blink.y / 256.) / 127.);
      }
    `).replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = (world * vec4(point, 1.)).xyz;
      if (coachDeck > .0) {
        float height = transformed.y - coachDeck;
        vec3 normal = normalize(objectNormal);
        vec2 source = vec2(.503 * sign(transformed.x) - transformed.x, 2.166 - height);
        float strip = max(.0, dot(normal.xy, normalize(source)));
        float wall = smoothstep(.35, 1.21, height) * (.45 + .55 * abs(normal.x));
        float bay = .5 + .5 * cos(3.7 * transformed.z);
        vCarLight = vec3((.31 + 1.22 * strip) / (1. + .76 * dot(source, source)), wall * (.58 + .42 * bay),
          1. - .61 * (1. - smoothstep(.05, .66, height)));
      }
    `);
    // An island edge can cover an MSAA sample but miss the pixel centre.
    // Sample that material's own texels, not the black atlas gutter.
    shader.vertexShader = shader.vertexShader.replace('#include <uv_pars_vertex>',
      THREE.ShaderChunk.uv_pars_vertex.replace('varying vec2 vMapUv;', 'centroid varying vec2 vMapUv;'));
    shader.fragmentShader = varying + 'uniform sampler2D portraitAtlas;\n' + shader.fragmentShader
      .replace('#include <uv_pars_fragment>',
        THREE.ShaderChunk.uv_pars_fragment.replace('varying vec2 vMapUv;', 'centroid varying vec2 vMapUv;'))
      .replace('#include <map_fragment>', portraitMap + looseHair)
      .replace('#include <alphatest_fragment>', /* glsl */`
        if (strand && vTailor.w < .0) {
          // The hanging locks carry fractional coverage already. A second
          // derivative threshold erases unrelated pixels along each edge.
          if (diffuseColor.a < .16) discard;
        } else {
          #include <alphatest_fragment>
        }
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
      float skin = face ? 1. : .0;
      float throat = 1. - smoothstep(-.179, -.075, vTailor.y);
      bool hand = vCostume.x == .0 && vFeatures.w > .0;
      vec4 thread = texture2D(strata, vMapUv * 24.) - .5;
      float stitch = .0;
      if (vCostume.x == .0) {
        float luma = dot(diffuseColor.rgb, vec3(.25, .62, .13));
        // The two rigs put their hands at opposite ends of the UV sheet.
        // Only the short sleeves also expose skin above the wrist.
        float outfit = floor(cell.y) * 2. + step(3., cell.x);
        float u = abs(art.x - .5);
        skin = step(.242, u) * (mod(outfit, 2.) < 1. ? step(art.y, .263) : step(.834, art.y));
        if (outfit == 4.) skin = max(skin, step(.173, u) * step(.246, art.y) * step(art.y, .528));
        if (outfit == 11.) skin = max(skin, step(.242, u) * step(.733, art.y));
        skin *= smoothstep(.76, .89, vTailor.x);
        if (outfit == .0 || outfit == 10.) {
          float neckline = step(u, .062) * step(.43, art.y) * step(art.y, .541);
          skin = max(skin, neckline * smoothstep(.127, .251, luma));
        }
        float panel = smoothstep(.78, .92, vTailor.x) * (1. - skin);
        // Preserve the original stitched pockets and closures. Sample
        // luminance from the inset before recolouring a garment; it is
        // a replacement for lost texels, not a derivative of the dye.
        vec2 front = (art * 2048. - vec2(672., 736.)) / vec2(704., 896.);
        vec2 inset = min(front, 1. - front);
        float fabric = panel * smoothstep(.0, .032, min(inset.x, inset.y))
          * (1. - smoothstep(1.7, 4.2, length(vViewPosition)));
        vec2 panelDx = dFdx(front) / 6., panelDy = dFdy(front) / 6.;
        if (fabric > .0) {
          vec2 at = (floor(cell) + vec2(2., .0) + front) / 6.;
          float scan = (textureGrad(normalMap, at, .78 * panelDx, .78 * panelDy).a * 255. - 80.) / 175.;
          float clean = dot(sqrt(max(vec3(.0), albedo.rgb)), vec3(.299, .587, .114));
          float value = scan < .04045 ? scan / 12.92 : pow((scan + .055) / 1.055, 2.4);
          stitch = fabric * clamp((sqrt(max(.0, value)) - clean) / (.159 + clean), -.37, .48);
          diffuseColor.rgb *= pow2(1. + 1.05 * stitch);
          luma = dot(diffuseColor.rgb, vec3(.25, .62, .13));
        }
        float tone = 6.283 * fract(19.7 * vCostume.y);
        vec3 dye = vec3(.981, .879, .846) + vec3(.43, .33, .37) * cos(tone + vec3(.0, 1.43, 2.93));
        float wash = .5 + .5 * sin(37. * vCostume.y);
        // Dye the body and sleeves independently, but not the exposed
        // hands and throat. A light canvas shell can be worn over dark wool.
        vec3 garment = mix(diffuseColor.rgb, vec3(luma), .28 + .44 * wash);
        if (outfit == 7. && u > .235) dye = mix(dye, dye.bgr, .64);
        vec3 canvas = garment * dye * (1.53 - .98 * wash);
        canvas *= 1. + .44 * (1. - smoothstep(.017, .093, luma));
        diffuseColor.rgb = mix(diffuseColor.rgb, canvas, panel);
        float denim = smoothstep(.21, .69, vTailor.x) * (1. - smoothstep(.79, .89, vTailor.x));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.73, .81, .94) + .57 * sin(52. * vCostume.y), denim);
      }
      float roughnessFactor = clamp(relief.a * (1. - .147 * skin), .41, .91);
      ${portraitSurface}
      ${groom}
      float weaveHeight = .0;
      float nail = .0;
      if (!face && !eye && !hair) {
        vec3 clothPoint = vFeatures.xyz;
        vec2 bias = vec2(clothPoint.x + .54 * clothPoint.z, clothPoint.y - .39 * clothPoint.z);
        vec4 nap = texture2D(strata, bias * vec2(4.4, 7.9)) - .5;
        vec2 grain = vec2(clothPoint.x - clothPoint.y, clothPoint.x + clothPoint.y + .58 * clothPoint.z) * 1680.;
        vec2 weave = sin(grain) * (1. - smoothstep(vec2(.43), vec2(3.3), fwidth(grain)));
        float cloth = 1. - skin;
        float near = 1. - smoothstep(4.5, 9.8, length(vViewPosition));
        float cuff = abs(clothPoint.x);
        float elbow = 1. - smoothstep(.014, .135, abs(cuff - (mod(cut, 2.) < 1. ? .357 : .42)));
        float knee = 1. - smoothstep(.0, .14, abs(vTailor.x - .495));
        float waist = 1. - smoothstep(.0, .159, abs(vTailor.x - .98));
        float pull = max(max(knee, elbow), .71 * waist);
        float fold = .0;
        float threadSlope = .0;
        if (near > .0) {
          // Match the stitch and button relief to this jacket rather than
          // embossing the same weave across a lapel, a shoe and a palm.
          vec3 backing = textureLod(map, atlas, 2.32).rgb;
          vec3 luma = vec3(.25, .62, .13);
          threadSlope = near * clamp(dot(albedo.rgb - backing, luma) /
            (.115 + dot(backing, luma)), -.39, .49);
          // The two sleeves and the legs change grain direction at the
          // elbow and knee. Keep folds in the rest mesh as each joint bends.
          vec2 foldUv = vec2(cuff + .58 * clothPoint.z, vTailor.x + .21 * cuff + .53 * clothPoint.z);
          foldUv.y += .014 * nap.r + .003 * thread.b;
          vec2 creases = texture2D(strata, foldUv * vec2(.21, .95)).ba - .5;
          fold = near * pull * (.52 * creases.x + .73 * creases.y);
          float compression = hand ? .0 : max(.0, vBrush.z);
          float pleat = mix(vTailor.x, cuff, elbow) + .42 * clothPoint.z + .013 * nap.g;
          float ridge = sin(158. * pleat + .94 * sin(43. * pleat));
          fold += near * pull * compression * (.38 * ridge + .17 * creases.y);
        }
        diffuseColor.rgb *= 1. + (.23 - .147 * skin) * thread.r + .075 * thread.a
          + cloth * (.26 * nap.g + .18 * weave.x * weave.y + .077 * nap.a + .32 * threadSlope + .38 * fold);
        roughnessFactor += .07 * thread.g + .078 * nap.b - .053 * threadSlope - .086 * fold - .124 * stitch;
        weaveHeight = cloth * near * (.00021 * nap.g + .00011 * weave.x * weave.y
          + .00046 * threadSlope + .0031 * fold + .00054 * stitch);
        if (hand && skin > .0) {
          vec2 uv = abs(vBrush.xy) / vec2(4.04, 5.74);
          float shape = length(max(uv - vec2(.45, .53), .0)) - .49;
          float aa = clamp(.49 * fwidth(shape), .079, .49);
          float back = smoothstep(.24, .77, vBrush.z);
          nail = (1. - smoothstep(-aa, aa, shape)) * back * (1. - .38 * aa);
          float rim = exp(-19. * shape * shape) * back;
          float tip = smoothstep(3.9, 6.2, vBrush.y);
          float joint = smoothstep(.09, .96, vFeatures.w);
          float crease = joint * smoothstep(.07, .39, nap.r + thread.b);
          // The passive side of a curl stretches over the tendons. On
          // the inside, the fold by the thumb crosses the two palm lines.
          vec2 palm = vScalp.xy + vec2(.0, 62.);
          float front = smoothstep(19., 93., vScalp.z);
          float life = palm.x + 2. + .022 * pow2(palm.y - 31.);
          float heart = palm.y - 79. + .29 * palm.x - .005 * pow2(palm.x - 22.);
          float head = palm.y - 61. + .39 * palm.x + .006 * pow2(palm.x - 9.);
          float arc = abs(life) + max(.0, max(7. - palm.y, palm.y - 68.));
          float line = min(arc, min(abs(heart) + max(.0, -palm.x - 12.), abs(head) + max(.0, palm.x - 26.)));
          float pad = 1. - smoothstep(67., 98., palm.y);
          float ridge = exp(-pow2(.78 * line + .92 * thread.g)) * (1. - smoothstep(1., 3., length(fwidth(palm))));
          float thenar = exp(-pow2(.059 * (life + 16.)) - pow2(.041 * (palm.y - 39.)));
          // Tendons converge at the wrist instead of making parallel
          // bands across the entire back of the hand.
          float ray = (palm.x - 3.) / max(.61, .57 + .0051 * palm.y);
          float tendon = cos(.31 * ray + .37 * nap.b) * (1. - front) * pad * smoothstep(5., 38., palm.y);
          float vein = exp(-pow2(.55 * (ray + 9. + 3. * sin(.103 * palm.y) + 2. * thread.b))) * (1. - front) * pad;
          float grain = texture2D(strata, .017 * palm + vCostume.y).a - .5;
          float hollow = exp(-pow2(.047 * (palm.x - 4.)) - pow2(.052 * (palm.y - 51.)));
          // Creases follow the flexing side of the digit. A change of
          // nail frame at the knuckle is not a groove across the skin.
          float bend = vBrush.y + 13.7 - .042 * pow2(vBrush.x);
          float lines = exp(-pow2(.96 * bend)) + .63 * exp(-pow2(1.21 * (bend + 2.7)));
          float palmFold = front * (.132 * ridge + .24 * hollow + .118 * crease);
          float knuckle = lines * joint * (.24 + .76 * front) * (1. - smoothstep(.93, 3.1, fwidth(bend)));
          diffuseColor.rgb *= vec3(.823, .804, .774) + vec3(.126, -.098, -.071) * joint
            - .128 * crease - .24 * knuckle - palmFold + .059 * tendon + .081 * grain
            - vein * vec3(.143, .039, .023) + front * pad * vec3(-.07, -.113, -.106);
          diffuseColor.rgb = max(vec3(.0), diffuseColor.rgb);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .014, .013) + diffuseColor.rgb
            * vec3(1.056, .943, .946) + vec3(.096, .081, .069) * tip, nail) * (1. - .26 * rim);
          roughnessFactor = mix(.617 + .081 * thread.r, .39, nail);
          weaveHeight = near * (.00032 * nail - .00027 * rim + .00016 * nap.b - .00019 * crease - .00036 * knuckle
            - .0011 * palmFold + .0024 * front * thenar + .00068 * tendon + .00047 * vein + .00014 * grain);
        }
      }
      // Across an open collar the head and jacket islands meet on the
      // same piece of skin. Blend to a common, unlit swatch at that join.
      float collar = .0;
      if (skin > .0 && (cut == .0 || cut == 10.)) {
        vec3 p = vFeatures.xyz;
        float join = 1. - smoothstep(.003, .022, abs(p.y + .247 - 17. * p.x * p.x));
        join *= (1. - smoothstep(.026, .042, abs(p.x))) * smoothstep(-.026, -.006, p.z);
        vec3 tone = textureLod(map, vec2(1.5, floor(cell.y) + .862) / 6., 1.).rgb;
        collar = skin * smoothstep(.191, .228, -p.y) * (1. - smoothstep(.29, .322, -p.y));
        collar *= (1. - smoothstep(.027, .051, abs(p.x))) * smoothstep(-.037, -.011, p.z);
        float hollow = exp(-pow2(126. * p.x)) * smoothstep(.217, .287, -p.y);
        float edge = smoothstep(.017, .038, abs(p.x)) * smoothstep(.232, .27, -p.y);
        float bone = p.y + .223 - .36 * abs(p.x) + .024 * p.x;
        float ridge = exp(-pow2(137. * bone)) - .84 * exp(-pow2(98. * (bone + .011)));
        float lift = .8 + .2 * smoothstep(-.291, -.239, p.y) + .09 * thread.b - .091 * hollow - .19 * edge;
        lift += .091 * ridge * smoothstep(.003, .018, abs(p.x));
        lift += .043 * (texture2D(strata, p.xy * vec2(8.7, 6.4)).a - .5);
        diffuseColor.rgb = mix(diffuseColor.rgb, tone * lift, max(skin * join, .88 * collar));
        roughnessFactor = mix(roughnessFactor, .67, collar);
      }
      if (!strand && !eye) diffuseColor.rgb *= 1. - .46 * min(1.29, vTailor.z);
    `).replace('#include <normal_fragment_maps>', /* glsl */`
      #include <normal_fragment_maps>
      if (eye) {
        ${cornealNormal}
      } else if (hair) normal = nonPerturbedNormal;
      if (face) {
        vec3 detail = relief.rgb * 2. - 1.;
        detail.xy *= .64 * (1. - .84 * orbit * vCostume.z);
        normal = normalize(tbn * detail);
      } else if (!eye && !hair && !hand) {
        normal = normalize(mix(nonPerturbedNormal, normal, .68 + .32 * skin));
      }
      if (!eye && !hair) {
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 nx = cross(dy, normal), ny = cross(normal, dx);
        float area = dot(dx, nx);
        float fold = .00081 * furrows - weaveHeight;
        vec3 change = nx * dFdx(fold) + ny * dFdy(fold);
        if (!face && !hand) change *= min(1., .243 * abs(area) / max(1e-10, length(change)));
        normal = normalize(max(1e-9, abs(area)) * normal + sign(area) * change);
      }
      if (coat > .0) {
        vec3 scalp = normalize(vScalp);
        if (strand && dot(scalp, vViewPosition) < .0) scalp = -scalp;
        normal = normalize(mix(normal, scalp, coat * (strand ? 1. : .94)));
      }
      else if (!hand) normal = normalize(mix(normal, nonPerturbedNormal, skin * throat));
      else {
        vec3 view = normalize(vViewPosition);
        vec3 finger = normalize(mix(nonPerturbedNormal, normal, .59 + .23 * nail));
        normal = normalize(finger + view * max(.0, .13 - dot(finger, view)));
      }
      if (collar > .0) {
        vec3 p = vFeatures.xyz;
        float transition = smoothstep(.229, .293, -p.y);
        float curve = p.x * (1.9 - 10.1 * transition);
        vec3 plane = normalize(cross(vScalp, vBrush)) + curve * normalize(vScalp)
          + (.716 - .36 * transition + .016 * thread.r) * normalize(vBrush);
        normal = normalize(mix(normal, normalize(plane), .97 * collar));
      }
    `).replace('#include <lights_fragment_maps>', /* glsl */`
      #include <lights_fragment_maps>
      if (coachDeck > .0) {
        // Same overhead strips and side windows as the carriage shell.
        float daylight = coachDeck > 1. ? .12 : coachDeck > .6 ? .56 : dusk ? .23 : 1.;
        vec3 panels = vec3(1.49, 1.37, 1.16) * vCarLight.x;
        vec3 side = vec3(.47, .61, .792) * vCarLight.y * daylight;
        irradiance = (.34 * irradiance + panels + side) * vCarLight.z;
        radiance = .43 * radiance + panels * .59 + side;
        reflectedLight.directDiffuse *= .19 + .27 * vCarLight.y;
        reflectedLight.directSpecular *= .24;
      } else if (tourPoint.x > 1400. && tourPoint.x < 2500.) {
        // Cool light from the track and warmer light returning from the
        // tiled wall break up the broad overhead wash at head height.
        vec3 edge = vec3(.29, .444, .682) * saturate(dot(vcN, vec3(-.61, .14, -.78)));
        vec3 wall = vec3(.438, .29, .157) * saturate(dot(vcN, vec3(.44, -.15, .84)));
        irradiance = .59 * irradiance + edge + wall;
        radiance += .41 * edge + .26 * wall;
      } else if (tourPoint.x > 2500.) {
        // The glazed railway roofs transmit only part of the direct key.
        vec3 daylight = normalize(vec3(-.57, .41, .72));
        float side = smoothstep(-.49, .76, dot(vcN, daylight));
        irradiance *= mix(vec3(.769, .729, .691), vec3(1.05, 1.103, 1.163), side);
        reflectedLight.directDiffuse *= .57;
        reflectedLight.directSpecular *= .46;
      } else if (!dusk && !outbreak) {
        // The open basin below the steps returns light to faces and
        // clothing even when the shops shelter them from direct sun.
        vec2 offset = tourPoint.xz - vec2(${trevi.x}., ${trevi.z}.);
        if (dot(offset, offset) < 900.) {
          vec2 right = vec2(${Math.cos(trevi.turn)}, ${-Math.sin(trevi.turn)});
          vec2 outwards = vec2(-right.y, right.x);
          vec2 local = vec2(dot(offset, right), dot(offset, outwards));
          vec2 nearest = clamp(local, vec2(-${court.half}, .0), vec2(${court.half}, ${court.straight}));
          vec2 toPool = nearest - local;
          float range = length(toPool);
          float above = tourPoint.y - ${(level.street + trevi.height - drop + poolLevel).toFixed(3)};
          vec2 source = (right * toPool.x + outwards * toPool.y) / max(.1, range);
          vec3 toward = normalize(vec3(source.x, -.34, source.y));
          float light = (1. - smoothstep(${copingRadius}, ${copingRadius + 5.9}, range))
            * smoothstep(.14, .74, above) * smoothstep(.11, 1.17, local.y);
          float facing = saturate(.29 + .77 * dot(toward, vcN));
          irradiance += vec3(.43, .589, .612) * facing * light;
          radiance += vec3(.39, .547, .594) * light * smoothstep(.32, .97, dot(toward, ray));
        }
      }
    `).replace('#include <aomap_fragment>', /* glsl */`
      #include <aomap_fragment>
      float edge = pow(1. - saturate(dot(normal, geometryViewDir)), 3.);
      float access = strand ? 1. : mix(eye ? .72 : .24, 1., vTailor.w);
      float neckline = abs(vFeatures.x) + .56 * max(.0, -vFeatures.y - .238);
      access = mix(access, .959 - .43 * smoothstep(.008, .056, neckline), collar);
      reflectedLight.indirectDiffuse *= mix(vec3(access), pow(vec3(access), vec3(.69, .88, 1.)), skin);
      reflectedLight.indirectSpecular *= access;
      if (oral) {
        // The upper incisors sit behind the lip in the neutral bake.
        // Let reflected light through the aperture as the jaw drops.
        float enamel = smoothstep(.098, .41, albedo.g);
        float rim = 1. - smoothstep(.003, .021, abs(vFeatures.x));
        float tooth = vFeatures.x / .0085 + .043 * sin(223. * vFeatures.x);
        float seam = 1. - smoothstep(.0, .068 + .28 * fwidth(tooth), abs(fract(tooth + .5) - .5));
        vec3 shadow = mix(vec3(.43, .28, .219), vec3(.97, .94, .897), rim) * (1. - .37 * seam);
        vec3 fill = sqrt(max(vec3(.0), irradiance)) * diffuseColor.rgb;
        reflectedLight.indirectDiffuse += fill * (.093 + .119 * enamel) * (.42 + .58 * rim);
        reflectedLight.indirectDiffuse *= mix(vec3(1.), shadow, enamel);
        reflectedLight.directDiffuse *= mix(vec3(1.), shadow * .47, enamel);
        reflectedLight.indirectSpecular *= .18;
        reflectedLight.directSpecular *= .15;
      } else if (eye) {
        ${cornea}
      } else {
        skin *= 1. - coat;
        reflectedLight.indirectDiffuse *= vec3(1.) + vec3(.065, .0, -.02) * skin;
        // Broad diffuse return at the temples and jaw, a smaller oil
        // lobe at the nose and lip. Avoid a clearcoat across the face.
        float sebum = smoothstep(.12, .81, oil);
        reflectedLight.indirectSpecular *= mix(.32 - .16 * skin + .164 * sebum, 1., coat);
        reflectedLight.directSpecular *= mix(.49 - .19 * skin + .195 * sebum, 1., coat);
        vec3 wrap = mix(vec3(.057 * edge), vec3(1.24, .85, .68) * (.023 + .074 * edge), skin) * access;
        reflectedLight.indirectDiffuse += (1. - coat) * wrap * sqrt(max(vec3(.0), diffuseColor.rgb)) * irradiance;
        if (face) {
          vec3 soft = sqrt(max(vec3(.0), diffuseColor.rgb * irradiance));
          reflectedLight.indirectDiffuse += skin * (.016 + .024 * orbit) * soft * vec3(1.26, .85, .73);
          if (dusk && tourPoint.x < 1400. && coachDeck == .0)
            reflectedLight.indirectDiffuse += skin * orbit * vec3(.056, .039, .051) * sqrt(max(vec3(.0), diffuseColor.rgb));
          float contour = smoothstep(.032, .087, abs(vFeatures.x));
          float red = .43 * contour + .41 * max(.0, vFeatures.w);
          reflectedLight.indirectDiffuse += skin * (.015 + .036 * edge) * red * soft * vec3(1., .35, .23);
        }
        if (coat > .0) {
          ${sheen}
        }
        // Cool skylight from above, warmer paving below. Preserve night
        // contrast and let the local platform lights take over indoors.
        if (!outbreak && tourPoint.x < 1400. && coachDeck == .0) {
          float sky = smoothstep(-.63, .82, vcN.y);
          vec3 bounce = mix(vec3(.159, .125, .097), vec3(.192, .229, .326), sky);
          if (dusk) {
            // Low sunset and wet paving return light from opposite
            // hemispheres. Give dark coats a rim, not a grey emissive tint.
            vec3 west = eveningSky(normalize(vec3(vcN.x, .063, vcN.z)));
            float open = clamp(streetBounce.b, .39, 1.);
            bounce = mix(vec3(.19, .138, .185), vec3(.21, .262, .411), sky);
            bounce += open * (.29 + .38 * edge) * west;
            vec3 sheen = mix(vec3(.19, .14, .23), eveningSky(ray), smoothstep(-.17, .42, ray.y));
            reflectedLight.indirectSpecular += open * access * sheen * (.019 + .14 * edge) * (1. - .66 * skin);
          }
          reflectedLight.indirectDiffuse += bounce * access * (.47 + .18 * edge) * (1. - coat) *
            sqrt(max(vec3(.0), diffuseColor.rgb)) * (1. - smoothstep(.29, dusk ? 1.84 : 1.37, irradiance.g));
        }
        #if NUM_DIR_LIGHTS > 0
          float scatter = 1. - smoothstep(.0, .55, abs(dot(normal, directionalLights[0].direction)));
          reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * vec3(.031, .012, .007) * scatter * skin;
        #endif
      }
    `).replace('#include <opaque_fragment>', /* glsl */`
      #include <opaque_fragment>
      if (!hair) {
        bool diffuseSkin = skin > .5;
        ${movingReceiver}
      }
    `);
  };
  return { material, depth: shadow(rows) };
}
