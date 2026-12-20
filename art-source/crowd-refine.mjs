import * as THREE from 'three';

// Front of the jacket in the same shoulder frame as the accessories.
// A hand on a thin open lapel can otherwise disappear into a thick coat.
export function lapel({ xyz, region }, { arms }) {
  const [width, height, depth] = arms[0].shoulder;
  let front = 0;
  for (let i = 0; i < region.length; i++) {
    if (region[i] !== 0) continue;
    const x = -xyz[3 * i], y = xyz[3 * i + 1] - height + .349;
    if (x < -.008 || x > .149 || y < .307 || y > .387) continue;
    const z = (xyz[3 * i + 2] - depth - .016) / (.32 + .705 * width / .2);
    front = Math.max(front, z + .39 * (y - .338));
  }
  if (front < .07 || front > .22) throw new Error(`Missing lapel surface: ${front}`);
  return Math.ceil(front * 1000) / 1000;
}

// Fit the receiver to the ear and hair over its full arc. The rounded
// corners clear locks that would prop a rectangular handset off the ear.
export function earpiece({ xyz, region }, eye) {
  let surface = 0;
  const c = Math.cos(.826), s = Math.sin(.826), slope = Math.tan(.085);
  for (let i = 0; i < region.length; i++) {
    if (region[i] !== 1 && region[i] !== 2) continue;
    const x = -xyz[3 * i], y = xyz[3 * i + 1] - eye[1] + .018, z = xyz[3 * i + 2] - eye[2] + .073;
    const across = c * y + s * z, down = c * z - s * y;
    const corner = Math.hypot(Math.max(0, Math.abs(across) - .029), Math.max(0, Math.abs(down - .053) - .068));
    if (corner < .01 + .057 * Math.hypot(across, down))
      surface = Math.max(surface, x + slope * down);
  }
  if (surface < .07 || surface > .117) throw new Error(`Missing handset support: ${surface}`);
  return Math.round(surface * 1000) / 1000;
}

// Project the real lid opening onto the globe, including the tear ducts.
// Each column stores the visible limits in the eye's unused blink channel.
// The face still animates and occludes the eye in the normal depth pass.
export function eyelids({ xyz, uv, indices, region, changes }, eye) {
  const triangles = [], centres = [];
  // Match the centre of the source iris used in crowd-maps.py. The two
  // skull pivots are not the optical centres of the textured hemispheres.
  const iris = new THREE.Vector3(538.5, 1910), bary = new THREE.Vector3();
  const pixel = i => ((uv[i] * 6 / 65535 % 1) * 64 - 1) * 2048 / 62;
  for (let i = 0; i < indices.length; i += 3) {
    const part = region[indices[i]];
    if (part !== 1 && part !== 3) continue;
    const [a, b, c] = [0, 1, 2].map(j => new THREE.Vector3().fromArray(xyz, 3 * indices[i + j]));
    if (part === 3) {
      const [u, v, w] = indices.slice(i, i + 3).map(j => new THREE.Vector3(pixel(2 * j), pixel(2 * j + 1)));
      if (THREE.Triangle.getBarycoord(iris, u, v, w, bary) && Math.min(bary.x, bary.y, bary.z) >= 0) {
        const centre = a.clone().multiplyScalar(bary.x).addScaledVector(b, bary.y).addScaledVector(c, bary.z);
        centres[Number(a.x > 0)] = [Math.round(32000 * (centre.x - Math.sign(a.x) * eye[0])),
          Math.round(32000 * (centre.y - eye[1])), Math.round(4000 * (centre.z - eye[2]))];
      }
    }
    if (Math.min(a.y, b.y, c.y) > eye[1] + .012 || Math.max(a.y, b.y, c.y) < eye[1] - .012) continue;
    if (Math.max(a.z, b.z, c.z) > eye[2]) triangles.push({ a, b, c, part });
  }
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 0, -1)), hit = new THREE.Vector3();
  for (let i = 0; i < region.length; i++) {
    if (region[i] !== 3) continue;
    const x = xyz[3 * i];
    const centre = centres[Number(x > 0)];
    if (!centre || centre.some(n => Math.abs(n) > 127) || centre[2] <= 0) throw new Error('Invalid optical centre');
    for (let j = 0; j < 3; j++) changes[1][3 * i + j] = centre[j];
    const section = triangles.filter(({ a, b, c }) => x >= Math.min(a.x, b.x, c.x) && x <= Math.max(a.x, b.x, c.x));
    let top = -Infinity, bottom = Infinity;
    for (let y = -40; y <= 40; y++) {
      ray.origin.set(x, eye[1] + y / 4000, eye[2] + .048);
      let z = eye[2], visible = false;
      for (const { a, b, c, part } of section) {
        if (ray.intersectTriangle(a, b, c, false, hit) && hit.z > z) {
          z = hit.z;
          visible = part === 3;
        }
      }
      if (visible) {
        top = y;
        bottom = Math.min(bottom, y);
      }
    }
    if (top >= bottom) {
      changes[0][3 * i] = top;
      changes[0][3 * i + 1] = bottom;
    }
  }
}

// The head and body use independently quantized GLB primitives. They can
// disagree by a fraction of a millimetre along the common collar edge.
export function joinCollar({ xyz, region, joints, weights }, eye) {
  const head = [];
  for (let i = 0; i < region.length; i++) {
    if (region[i] === 1 && xyz[i * 3 + 1] < eye[1] - .119) head.push(i);
  }
  for (let i = 0; i < region.length; i++) {
    const a = 3 * i;
    if (region[i] !== 0 || xyz[a + 1] < eye[1] - .27 || Math.abs(xyz[a]) > .15) continue;
    for (const j of head) {
      const b = 3 * j;
      if (Math.hypot(xyz[a] - xyz[b], xyz[a + 1] - xyz[b + 1], xyz[a + 2] - xyz[b + 2]) > .00026) continue;
      for (let k = 0; k < 3; k++) xyz[a + k] = xyz[b + k];
      for (let k = 0; k < 4; k++) {
        joints[4 * i + k] = joints[4 * j + k];
        weights[4 * i + k] = weights[4 * j + k];
      }
      break;
    }
  }
}

// Reconnect the skin across the two UV islands along each finger. Keep
// the duplicated texels, but round the knuckle once on the welded surface.
function roundHands(xyz, normal, joints, indices, hands) {
  const points = new Map(), vertices = new Map();
  for (let i = 0; i < joints.length / 4; i++) {
    if (!hands.has(joints[4 * i])) continue;
    const p = new THREE.Vector3().fromArray(xyz, 3 * i);
    const key = p.toArray().join('/');
    if (!points.has(key)) points.set(key, { p, n: new THREE.Vector3(), ring: new Set(), copies: [] });
    const vertex = points.get(key);
    vertex.n.add(new THREE.Vector3().fromArray(normal, 3 * i));
    vertex.copies.push(i);
    vertices.set(i, vertex);
  }
  for (let i = 0; i < indices.length; i += 3) for (let j = 0; j < 3; j++) {
    const a = vertices.get(indices[i + j]), b = vertices.get(indices[i + (j + 1) % 3]);
    a?.ring.add(b);
    b?.ring.add(a);
  }
  const shift = new THREE.Vector3(), axis = new THREE.Vector3();
  for (const { p, n, ring, copies } of points.values()) {
    if (ring.has(undefined) || ring.size < 3) continue;
    shift.setScalar(0);
    for (const other of ring) shift.add(other.p);
    shift.divideScalar(ring.size).sub(p);
    axis.copy(n).normalize();
    // Preserve the thickness of the pad and keep the wrist opening fixed.
    shift.addScaledVector(axis, -.46 * shift.dot(axis)).multiplyScalar(.34).clampLength(0, .0016).add(p);
    axis.multiplyScalar(127).round();
    for (const i of copies) {
      shift.toArray(xyz, 3 * i);
      axis.toArray(normal, 3 * i);
    }
  }
}

// Round the long edges that break the silhouette at arm's length. Leave
// the far index buffer intact.
export function refine({ xyz, normal, uv, region, joints, weights, indices, changes, sky }, hands) {
  roundHands(xyz, normal, joints, indices, hands);
  const edge = (a, b) => Math.min(a, b) * 65536 + Math.max(a, b);
  const counts = new Map(), split = new Map(), out = [];
  function count(a, b) {
    const key = edge(a, b);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    count(a, b); count(b, c); count(c, a);
  }

  function middle(a, b) {
    const key = edge(a, b);
    const digit = hands.has(joints[4 * a]) && hands.has(joints[4 * b]);
    if ((!digit && counts.get(key) !== 2) || region[a] > 1) return;
    if (split.has(key)) return split.get(key);
    const first = 3 * a, last = 3 * b;
    const d = [0, 1, 2].map(i => xyz[last + i] - xyz[first + i]);
    const span = Math.hypot(...d);
    if (span < (digit ? .0041 : region[a] ? .014 : .043)) return;
    const dot = (n, m) => n[0] * m[0] + n[1] * m[1] + n[2] * m[2];
    const normals = i => normal.slice(i, i + 3).map(x => x / 127);
    const p = normals(first), q = normals(last), cosine = dot(p, q);
    if (digit ? cosine < -.06 || cosine > .994 : cosine > .982 || cosine < .36) return;
    const n = p.map((x, i) => x + q[i]), length = Math.hypot(...n);
    const id = region.length;
    split.set(key, id);
    region.push(region[a]);
    sky.push(Math.round((sky[a] + sky[b]) * .5));
    for (let i = 0; i < 2; i++) uv.push(Math.round(.5 * (uv[a * 2 + i] + uv[b * 2 + i])));
    // Project the edge midpoint toward both tangent planes.
    const lift = Math.min(.125, (digit ? .0015 : .004) / span);
    for (let i = 0; i < 3; i++) {
      xyz.push(.5 * (xyz[first + i] + xyz[last + i]) + lift * (q[i] * dot(q, d) - p[i] * dot(p, d)));
      normal.push(Math.round(127 * n[i] / length));
      for (const shape of changes) shape.push(Math.round(.5 * (shape[first + i] + shape[last + i])));
    }

    const sums = new Map();
    for (const vertex of [a, b]) for (let i = 4 * vertex; i < 4 * vertex + 4; i++)
      sums.set(joints[i], (sums.get(joints[i]) ?? 0) + weights[i]);
    const influence = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = influence.reduce((n, pair) => n + pair[1], 0);
    for (let i = 0; i < 4; i++) {
      joints.push(influence[i]?.[0] ?? 0);
      weights.push(Math.round(255 * (influence[i]?.[1] ?? 0) / sum));
    }
    return id;
  }

  function join(a, b, c, ab, bc) {
    if (bc) out.push(a, ab, c, ab, bc, c, ab, b, bc);
    else out.push(a, ab, c, ab, b, c);
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const ab = middle(a, b), bc = middle(b, c), ca = middle(c, a);
    if (ab && bc && ca) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    else if (ab && !ca) join(a, b, c, ab, bc);
    else if (bc) join(b, c, a, bc, ca);
    else if (ca) join(c, a, b, ca, ab);
    else out.push(a, b, c);
  }
  indices.length = 0;
  for (const i of out) indices.push(i);
}

// The body doesn't use face morphs. Store nail coordinates and knuckle
// shading there so they follow the digits as the grip changes.
export function fingertips({ xyz, normal, joints, weights, changes }, skeleton, rig) {
  for (const [i, bind] of rig.arms.entries()) {
    const hand = skeleton.indexOf(`Bip01_${i ? 'R' : 'L'}_Hand`);
    const origin = new THREE.Vector3(...bind.wrist);
    const rotation = new THREE.Quaternion().fromArray(bind.align);
    function local(array, offset) {
      const p = new THREE.Vector3().fromArray(array, offset).sub(origin).applyQuaternion(rotation);
      p.x *= i ? 1 : -1;
      return p.multiplyScalar(1000);
    }
    const fingers = bind.fingers.map((chain, finger) => {
      const [root, middle, end] = [0, 3, 6].map(j => local(chain, j));
      const along = end.clone().sub(middle).normalize();
      const back = finger ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, -1);
      const across = new THREE.Vector3().crossVectors(along, back).normalize();
      back.crossVectors(across, along);
      const size = finger === 0 ? 1.21 : finger === 4 ? .8 : 1;
      return { root, middle, end, along, across, back, size };
    });
    const thumb = fingers[0].middle.z;
    for (let j = 0; j < joints.length / 4; j++) {
      const joint = joints[j * 4] - hand;
      if (joint < 0 || joint > 15) continue;
      const p = local(xyz, j * 3), n = new THREE.Vector3().fromArray(normal, j * 3).applyQuaternion(rotation).normalize();
      n.x *= i ? 1 : -1;
      // The web between thumb and index stretches across a grasped bar.
      // Blending the thumb's full rotation through it folds the middle of
      // its triangles into the grip, even when both edges are clear.
      if (joint <= 2 && p.z > thumb && p.y < -46) {
        const web = THREE.MathUtils.smoothstep(p.z - thumb, 0, 15) * THREE.MathUtils.smoothstep(-p.y, 46, 61);
        const links = joints.slice(4 * j, 4 * j + 4).map((bone, k) => [bone, weights[4 * j + k]]);
        const palm = links.find(([bone, w]) => bone === hand && w);
        if (palm) {
          for (const link of links) if (link[0] === hand + 1 || link[0] === hand + 2) {
            const shift = Math.round(link[1] * web);
            palm[1] += shift;
            link[1] -= shift;
          }
          links.sort((a, b) => b[1] - a[1]);
          for (const [k, [bone, w]] of links.entries()) {
            joints[j * 4 + k] = bone;
            weights[j * 4 + k] = Math.min(255, w);
          }
        }
      }
      let knuckle = 0;
      for (const { root, middle, end } of fingers) {
        knuckle = Math.max(knuckle, Math.exp(-p.distanceToSquared(root) / 276),
          Math.exp(-p.distanceToSquared(middle) / 146), Math.exp(-p.distanceToSquared(end) / 102));
      }
      const { end, along, across, back, size } = fingers[Math.max(0, Math.floor((joint - 1) / 3))];
      // Both palms share the same crease pattern in millimetres. Keep
      // the signed palm normal so it can't bleed through onto the nails.
      const at = j * 3;
      changes[2][at] = Math.round(p.z);
      changes[2][at + 1] = Math.round(-p.y - 62);
      changes[2][at + 2] = Math.round(-127 * n.x);
      const v = p.sub(end).divideScalar(size);
      changes[0][at] = Math.round(v.dot(across) * 4);
      changes[0][at + 1] = Math.round((v.dot(along) - 13.7) * 4);
      changes[0][at + 2] = Math.round(1 + 126 * knuckle);
      changes[1][at] = Math.round(127 * n.dot(back));
    }
  }
}
