import * as THREE from 'three';
import type { Ride } from '../ride';
import { hand } from './figures-clothing-hands';
import { Pattern, pigments, sides } from './figures-mesh';

const { lerp, smoothstep } = THREE.MathUtils;
const handLayer = 2;

// Bake one closed hand and its turned-back jacket cuff. Mirror it for
// the guard rather than running a second figure skeleton at the lens.
function forearm(high: boolean) {
  const b = new Pattern(high ? 2 : 1), right = sides[1];
  hand(b, right, false);
  b.bind(right.hand);
  b.loft('coat', [
    [.034, .021, .027, 0, 0, .45], [.025, .034, .039, 0, 0, .81], [.028, .036, .041],
    [.06, .037, .042, 0, 0, .84], [.063, .035, .04, 0, 0, .62], [.068, .041, .047],
    [.089, .043, .049], [.11, .041, .047, 0, 0, .78], [.128, .049, .055],
    [.15, .046, .052], [.24, .052, .057], [.45, .064, .072],
  ], high ? 20 : 12, .021);
  const { index, attributes: { binding, position, color } } = b.geometry().applyMatrix4(right.hand.inverse);
  const tint = new THREE.Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  const skin = new THREE.Color(0xcb8965), coat = new THREE.Color(0x295463);
  const pivot = new THREE.Vector2(0, right.fingers.at.y - right.hand.at.y);
  const tip = new THREE.Vector2(-.004, -.113), bent = new THREE.Vector2();
  for (let i = 0; i < position.count; i++) {
    const dye = binding.getW(i) === pigments.indexOf('skin') ? skin : coat;
    if (dye === skin) {
      const weight = binding.getX(i) === right.fingers.index ? 1 :
        binding.getY(i) === right.fingers.index ? binding.getZ(i) / 255 : 0;
      const x = position.getX(i), y = position.getY(i);
      bent.set(x, y);
      if (y < tip.y) bent.rotateAround(tip, -.84);
      bent.rotateAround(pivot, -1.91);
      position.setXYZ(i, 1.19 * lerp(x, bent.x, weight), .84 * lerp(y, bent.y, weight), 1.07 * position.getZ(i));
    }
    tint.setXYZ(i, 2 * dye.r * color.getX(i), 2 * dye.g * color.getY(i), 2 * dye.b * color.getZ(i));
  }
  const geometry = new THREE.BufferGeometry().setIndex(index).setAttribute('position', position).setAttribute('color', tint);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildBodycamHands(scene: THREE.Scene, high: boolean) {
  const root = new THREE.Group(), geometry = forearm(high);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .72 });
  material.userData.finish = 'cloth';
  material.userData.noShadow = true;
  material.onBeforeCompile = shader => {
    const varying = 'varying vec3 cuff;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n cuff = position;`);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */`
      #include <roughnessmap_fragment>
      vec2 uvHand = cuff.xy + vec2(1., .28) * cuff.z;
      vec4 pores = texture2D(strata, uvHand * 4.38) - .5;
      float grit = texture2D(strata, uvHand * 11.39).b - .5;
      float skin = 1. - smoothstep(.025, .037, cuff.y);
      float tendons = abs(fract(56. * cuff.z - 1.4 * cuff.y + .087 * pores.g) - .5);
      float fold = smoothstep(.014, .079, -cuff.y) * smoothstep(.006, .014, cuff.x)
        * (1. - smoothstep(.01, .16, tendons));
      float ash = smoothstep(.092, .39, .53 * pores.g + .33 * pores.b + .33 * grit);
      diffuseColor.rgb *= 1. + (.41 - .21 * skin) * grit + .25 * pores.b - .21 * fold;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .058, .046), .51 * ash);
      roughnessFactor = .83 - .33 * skin + .16 * pores.r;
    `);
  };
  root.name = 'Roma / mani';
  root.visible = false;
  root.userData.cameraIgnore = true;
  // Keep the sleeves clear of nearby actors and out of all but the main lens.
  root.scale.setScalar(.55);
  scene.add(root);
  const arms = sides.map(({ s }) => {
    const arm = new THREE.Mesh(geometry, material);
    arm.layers.set(handLayer);
    arm.raycast = () => {};
    root.add(arm);
    return { arm, s };
  });
  return (camera: THREE.PerspectiveCamera, ride: Ride | undefined, tick: number, active: boolean, reduced: boolean) => {
    root.visible = false;
    const event = ride?.arcade?.event;
    if (!active || !event || event.type === 'pulse') return;
    // Both a miss and a cure share the 24-tick swing. Use fractional ticks
    // to match the full-body extension at .4, including on a replay seek.
    const t = (tick - event.tick) / 24;
    if (t <= 0 || t >= 1) return;
    const guard = smoothstep(t, 0, .22) * (1 - smoothstep(t, .59, 1));
    const reach = smoothstep(t, .15, .4) * (1 - smoothstep(t, .46, .85)) * (reduced ? .35 : 1);
    const height = 1 / camera.projectionMatrix.elements[5], width = height * Math.min(camera.aspect, 1.6);
    const size = height * Math.min(1.63, .74 + camera.aspect);
    camera.layers.enable(handLayer);
    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);
    root.visible = true;
    for (const { arm, s } of arms) {
      const extend = s > 0 ? reach : 0, depth = .34 + .18 * extend;
      const lift = (reduced ? .67 : .96) * guard + (s > 0 ? .44 : -.06) * reach;
      arm.position.set(s * width * depth * (.71 - .47 * extend), height * depth * (lift - 1.83), -depth);
      arm.scale.set(s * size, size, size);
      arm.rotation.set(s > 0 ? 2.48 - .53 * extend : 2.28, s * (.36 + .26 * extend), 0, 'YXZ');
      arm.rotateY(s > 0 ? 1.19 + .74 * extend : -1.78);
    }
  };
}
