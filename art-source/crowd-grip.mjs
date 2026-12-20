import assert from 'node:assert/strict';
import * as THREE from 'three';

// The steering hand is much closer to the lens than a pedestrian. Round
// the knuckles with one Loop step, keeping the wrist open for the sleeve.
function smoothGrip(position, texels, triangles, cuff, wrist, finger) {
  const edges = new Map(), neighbours = texels.map(() => new Set());
  const count = texels.length, indices = [];
  const key = (a, b) => Math.min(a, b) * count + Math.max(a, b);
  function split(a, b, c) {
    neighbours[a].add(b);
    neighbours[b].add(a);
    const pair = key(a, b);
    if (!edges.has(pair)) edges.set(pair, { a, b, opposite: [], index: count + edges.size });
    const edge = edges.get(pair);
    edge.opposite.push(c);
    return edge.index;
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.slice(i, i + 3);
    const ab = split(a, b, c), bc = split(b, c, a), ca = split(c, a, b);
    indices.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const points = [];
  function add(v) {
    const [x, y, z] = v.map((q, i) => q * .1 + wrist[i]);
    const r = Math.hypot(x, y), distance = Math.hypot(r - 170, z);
    const press = Math.max(1, 16.45 / distance);
    const scale = (170 + (r - 170) * press) / r;
    points.push(...[x * scale, y * scale, z * press].map((q, i) => Math.round(10 * (q - wrist[i]))));
  }
  for (const [i, near] of neighbours.entries()) {
    const beta = cuff.includes(i) || !near.size ? 0 : near.size === 3 ? .1875 : .375 / near.size;
    const v = position.slice(i * 3, i * 3 + 3);
    add(v.map((q, k) => q + beta * [...near].reduce((sum, j) => sum + position[3 * j + k] - q, 0)));
  }
  for (const { a, b, opposite } of edges.values()) {
    const [c = a, d = b] = opposite.length === 2 ? opposite : [];
    add([0, 1, 2].map(i => (3 * (position[3 * a + i] + position[3 * b + i])
      + position[3 * c + i] + position[3 * d + i]) / 8));
    // UVs can jump across the seam along a finger. In that case use
    // one of the actual skin samples, not a texel between the islands.
    texels.push(Math.hypot(...texels[a].map((u, k) => u - texels[b][k])) < 337
      ? texels[a].map((u, k) => (u + texels[b][k]) / 2) : texels[a]);
    finger.push(Math.round((finger[a] + finger[b]) / 2));
  }
  const ring = cuff.flatMap((i, j) => [i, edges.get(key(i, cuff[(j + 1) % cuff.length])).index]);
  assert.ok(points.every(Number.isFinite) && points.length === texels.length * 3);
  return { wrist, position: points, triangles: indices, cuff: ring, texels, finger };
}

// Fold one continuous source hand around the 170 mm steering rim. Keep
// the thumb and index weights so the two digits can release independently.
export function wheelHand({ xyz, uv, joints, weights, indices }, skeleton, bind) {
  const wrist = [178, -55, 74];
  const origin = new THREE.Vector3(...bind.wrist);
  const toHand = new THREE.Quaternion().fromArray(bind.align);
  const y = new THREE.Vector3(-.23, -.63, .74).normalize();
  const x = y.clone().cross(new THREE.Vector3(.19, -.76, -.61)).normalize();
  const rotation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  const local = (p, i = 0) => new THREE.Vector3().fromArray(p, i).sub(origin).applyQuaternion(toHand).multiplyScalar(928);
  const palm = v => v.clone().applyQuaternion(rotation).add(new THREE.Vector3(...wrist));
  const near = skeleton.indexOf('Bip01_R_Hand');
  const transforms = [palm];
  const targets = [
    [[154, 9, 39], [144, 25, 15], [145, 45, -11]],
    [[194, 27, -2], [180, 31, -22], [157, 35, -21]],
    [[192, 7, -15], [170, 7, -26], [150, 9, -16]],
    [[184, -12, -21], [165, -11, -25], [148, -9, -13]],
    [[177, -31, -23], [163, -28, -24], [150, -26, -16]],
  ];
  for (const [i, chain] of bind.fingers.entries()) {
    let pivot = palm(local(chain));
    for (let j = 0; j < 3; j++) {
      const from = local(chain, j * 3);
      const axis = local(chain, j === 2 ? 3 : (j + 1) * 3).sub(from);
      if (j === 2) axis.negate();
      const here = pivot;
      pivot = new THREE.Vector3(...targets[i][j]);
      const aim = pivot.clone().sub(here).normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(axis.applyQuaternion(rotation).normalize(), aim);
      turn.multiply(rotation);
      transforms.push(v => v.clone().sub(from).applyQuaternion(turn).add(here));
    }
  }
  const position = [], texels = [], triangles = [], finger = [], lookup = new Map(), weld = new Map();
  const open = new Map();
  for (let i = 0; i < xyz.length / 3; i++) {
    if (joints[i * 4] < near) continue;
    const vTile = (uv[i * 2 + 1] * 6 / 65535) % 1;
    if ((vTile * 64 - 1) / 62 < .84) continue; // Source jacket cuff.
    const p = local(xyz, i * 3), key = p.toArray().map(q => Math.round(q * 10)).join('/');
    if (!weld.has(key)) {
      weld.set(key, position.length / 3);
      const v = new THREE.Vector3();
      let index = 0, thumb = 0;
      for (let j = i * 4; j < i * 4 + 4; j++) {
        if (!weights[j]) continue;
        const move = transforms[Math.max(0, joints[j] - near)];
        v.addScaledVector(move(p), weights[j] / 255);
        if (joints[j] >= near + 4 && joints[j] <= near + 6) index += weights[j];
        if (joints[j] > near && joints[j] <= near + 3) thumb += weights[j];
      }
      finger.push(THREE.MathUtils.clamp(index - thumb, -255, 255));
      // Press the palm against the rim while preserving the volume of
      // the back of the hand. Leave the wrist inside the sleeve.
      const flat = THREE.MathUtils.smoothstep(-p.y, 9, 48);
      v.z -= 12 * flat * (1 - THREE.MathUtils.smoothstep(-p.y, 66, 92));
      const r = Math.hypot(v.x, v.y), d = Math.hypot(r - 170, v.z);
      if (d < 16.4) {
        const scale = (170 + (r - 170) * 16.4 / d) / r;
        v.set(v.x * scale, v.y * scale, v.z * 16.4 / d);
      }
      position.push(...v.toArray().map((n, k) => Math.round((n - wrist[k]) * 10)));
      texels.push(uv.slice(i * 2, i * 2 + 2));
    }
    lookup.set(i, weld.get(key));
  }
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [0, 1, 2].map(j => lookup.get(indices[i + j]));
    if (tri.includes(undefined)) continue;
    triangles.push(...tri);
    for (let j = 0; j < 3; j++) {
      const a = tri[j], b = tri[(j + 1) % 3];
      if (!open.delete(`${b}/${a}`)) open.set(`${a}/${b}`, [a, b]);
    }
  }
  assert.ok(texels.length > 300 && triangles.length > 2100);
  // Continue the only open edge loop onto the animated forearm. Start
  // near its +Z seam with the steering centred.
  const next = new Map(open.values());
  assert.equal(next.size, open.size);
  const seam = i => -(.657 * position[3 * i] + .464 * position[3 * i + 1] + .594 * position[3 * i + 2]);
  const first = [...next.keys()].sort((a, b) => seam(b) - seam(a))[0];
  const cuff = [first];
  while (cuff.length < next.size) cuff.push(next.get(cuff.at(-1)));
  assert.equal(new Set(cuff).size, open.size);
  assert.equal(next.get(cuff.at(-1)), first);
  const grip = smoothGrip(position, texels, triangles, cuff, wrist, finger);
  const pivot = i => palm(local(bind.fingers[i])).sub(new THREE.Vector3(...wrist)).toArray().map(Math.round);
  return { ...grip, knuckle: pivot(1), thumb: pivot(0) };
}
