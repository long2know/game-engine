import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import type { Studio } from '../art';

interface ResonanceEvent {
  tick: number;
  type: 'pulse' | 'punch' | 'cure';
  from: Vec3;
  to: Vec3;
  hit: boolean;
}

type Band = [radius: number, depth: number, red: number, green: number, blue: number, opacity: number];

// Sweep the colour profile around a circle, insetting alternate vertices for stars.
function sweep(sides: number, inset: number, bands: Band[]) {
  const xyz = [], colors = [], indices = [];
  for (const [radius, depth, ...rgba] of bands) for (let i = 0; i < sides; i++) {
    const a = i * Math.PI * 2 / sides, r = i % 2 ? radius * inset : radius;
    const j = xyz.length / 3, next = i + 1 === sides ? j + 1 - sides : j + 1;
    xyz.push(-r * Math.sin(a), r * Math.cos(a), depth);
    colors.push(...rgba);
    if (j >= sides) indices.push(j - sides, j, next, j - sides, next, next - sides);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}

function light() {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  material.userData.noShadow = true;
  return material;
}

function stars(geometry: THREE.BufferGeometry, count: number) {
  const material = light();
  // Project the centres in street space, but keep the silhouettes legible even overhead.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', /* glsl */`
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      mvPosition.xy += mat2(instanceMatrix) * transformed.xy;
      gl_Position = projectionMatrix * mvPosition;
    `);
  };
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

export function resonance(s: Studio) {
  const group = new THREE.Group();
  group.name = 'Roma / risonanza';
  group.userData.cameraIgnore = true;
  group.visible = false;
  s.root.add(group);

  const crest = sweep(s.high ? 64 : 36, 1, [
    [.72, -.19, .01, 1.4, 1.1, 0], [.93, -.03, .01, 1.7, 1.3, .78],
    [.98, 0, .51, 3.4, 2.8, 1], [1.03, -.03, .01, 1.6, 1.3, .84], [1.19, -.16, .01, 1.4, 1.1, 0],
  ]);
  const rings = Array.from({ length: 3 }, () => {
    const material = light();
    material.side = THREE.DoubleSide;
    material.forceSinglePass = true;
    return new THREE.Mesh(crest, material);
  });
  const gold = stars(sweep(8, .25, [
    [0, 0, 4, 3, 1, 1], [.51, 0, 3, 1.42, .06, 1], [1, 0, 2.6, .72, .02, 0],
  ]), s.high ? 18 : 12);
  const comic = stars(sweep(10, .49, [
    [0, 0, 4, 3, 1.1, 1], [.79, 0, 3, 1.33, .02, 1],
    [.81, 0, .035, .019, .065, 1], [1, 0, .035, .019, .065, 1],
  ]), 3);
  const spray = stars(sweep(9, 1, [
    [0, 0, .93, 1.86, 1.48, .92], [.29, 0, .14, 1.36, 1.21, .69], [1, 0, .08, .71, .52, 0],
  ]), s.high ? 26 : 14);
  group.add(...rings, gold, comic, spray);
  for (const mesh of group.children) mesh.raycast = () => {};

  const origin = new THREE.Vector3(), target = new THREE.Vector3(), axis = new THREE.Vector3(0, 0, 1);
  const direction = new THREE.Vector3(), size = new THREE.Vector3(), matrix = new THREE.Matrix4();
  return (tick: number, event: ResonanceEvent | undefined, reduced: boolean, outbreak: boolean) => {
    group.visible = false;
    if (!event || (event.type === 'punch' && !event.hit)) return;
    const age = tick - event.tick, t = age / (event.type === 'punch' ? 16 : 30);
    if (t < 0 || t >= 1) return;
    group.visible = true;
    origin.fromArray(event.from);
    target.fromArray(event.to);
    direction.subVectors(target, origin).normalize();
    const fade = (reduced ? .75 : 1) * (1 - THREE.MathUtils.smoothstep(t, .48, 1));
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i], elapsed = age - 3 * i;
      ring.visible = event.type === 'pulse' && elapsed >= 0 && (!reduced || i === 0);
      if (!ring.visible) continue;
      const travel = reduced ? 1 : Math.min(elapsed / 14, 1);
      const spread = reduced ? 0 : Math.max(0, elapsed - 14) * .036;
      ring.position.lerpVectors(origin, target, travel);
      ring.quaternion.setFromUnitVectors(axis, direction);
      ring.scale.setScalar((.23 + .35 * travel + spread) * (1 - .16 * i));
      ring.material.opacity = .66 * fade * (1 - .31 * i);
    }
    spray.visible = outbreak && event.hit && (event.type === 'cure' || age >= 12);
    gold.visible = !outbreak && event.type === 'cure';
    comic.visible = event.type === 'punch';
    if (spray.visible) {
      const delay = event.type === 'pulse' ? 12 : 0;
      const elapsed = reduced ? .31 : (age - delay) / (30 - delay);
      spray.position.copy(target);
      spray.material.opacity = .83 * fade;
      for (let i = 0; i < spray.count; i++) {
        const a = i * 2.4, r = .12 + elapsed * (.19 + .061 * (i % 7)), w = .009 + .007 * (i % 3);
        matrix.makeRotationZ(a).scale(size.set(w, 2.1 * w, 1));
        matrix.setPosition(r * Math.cos(a), (.14 * (i % 9) - .38) * elapsed, r * Math.sin(a));
        spray.setMatrixAt(i, matrix);
      }
      spray.instanceMatrix.needsUpdate = true;
    }
    if (!gold.visible && !comic.visible) return;

    const batch = gold.visible ? gold : comic, progress = reduced ? .46 : 1 - (1 - t) ** 2;
    batch.position.copy(target);
    batch.material.opacity = fade;
    batch.count = reduced && gold.visible ? 6 : batch.instanceMatrix.count;
    const yaw = Math.atan2(-direction.x, -direction.z);
    for (let i = 0; i < batch.count; i++) {
      if (gold.visible) {
        const a = i * 2.399963 + .45 * progress, radius = .31 + (.31 + i % 3 * .12) * progress;
        const rise = -.25 + i % 5 * .14 + (.73 + i % 4 * .18) * progress;
        matrix.makeRotationZ(.31 * Math.sin(i) + .45 * progress).scale(size.setScalar(.082 + i % 3 * .027));
        matrix.setPosition(radius * Math.cos(a), rise, radius * Math.sin(a));
      } else {
        const side = (i - 1) * (.15 + .21 * progress), lift = .04 + (i === 1 ? .42 : .14) * progress;
        matrix.makeRotationZ(.6 * (i - 1) + progress).scale(size.setScalar(i === 1 ? .086 : .065));
        matrix.setPosition(side * Math.cos(yaw) + .22 * Math.sin(yaw), lift, .22 * Math.cos(yaw) - side * Math.sin(yaw));
      }
      batch.setMatrixAt(i, matrix);
    }
    batch.instanceMatrix.needsUpdate = true;
  };
}
