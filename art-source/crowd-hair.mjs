import * as THREE from 'three';

// Match the part, exposed hairline, length and base dye of each source cut.
// Angles are measured up from the eye plane at the front and side.
const cuts = {
  Female_Adult_04: [.69, .24, .32, .078, 0xc6ae8b],
  Female_Adult_14: [.54, -.09, .61, .088, 0x533728],
  Female_Adult_08: [.56, -.07, -.72, .094, 0x372419],
  Business_Female_01: [.61, .04, -.69, .087, 0x372a26],
  Female_Adult_05: [.59, .02, .68, .093, 0x291c18],
  Female_Adult_07: [.756, .19, .10, .086, 0x51372c],
  Male_Adult_03: [.75, .21, .17, .026, 0x928275],
  Male_Adult_04: [.43, -.21, .31, .061, 0x231817],
  Male_Adult_07: [.69, .34, -.26, .04, 0x4c433e],
  Male_Adult_05: [.68, .18, .53, .049, 0x55453e],
  Male_Adult_08: [.64, .22, -.33, .053, 0x422d23],
};

// Sample the actual head silhouette, not a cap of a guessed radius. Ignore
// the alpha cards and sample inside out to keep roots on solid geometry.
function scalp(points, faces, regions, centre) {
  const triangles = [];
  for (let i = 0; i < faces.length; i += 3) {
    if (regions[faces[i]] !== 1) continue;
    const tri = [0, 1, 2].map(k => new THREE.Vector3().fromArray(points, 3 * faces[i + k]));
    if (tri.some(p => p.y > centre.y - .091)) triangles.push(tri);
  }
  const ray = new THREE.Ray(centre), hit = new THREE.Vector3();
  const samples = new Float32Array(80 * 41);
  function direction(a, y) {
    return new THREE.Vector3(Math.sin(a) * Math.cos(y), Math.sin(y), Math.cos(a) * Math.cos(y));
  }
  for (let i = 0; i < 80; i++) for (let j = 0; j <= 40; j++) {
    ray.direction.copy(direction(i * Math.PI / 40, (j - 20) * Math.PI / 40));
    let radius = .0;
    for (const [p, q, r] of triangles) {
      if (ray.intersectTriangle(p, q, r, false, hit)) radius = Math.max(radius, centre.distanceTo(hit));
    }
    samples[j * 80 + i] = radius;
  }
  return normal => {
    const x = 80 + Math.atan2(normal.x, normal.z) * 40 / Math.PI;
    const y = Math.asin(normal.y) * 40 / Math.PI + 20;
    const a = Math.floor(x), b = Math.min(39, Math.floor(y));
    const row = j => THREE.MathUtils.lerp(samples[j * 80 + a % 80], samples[j * 80 + (a + 1) % 80], x - a);
    return THREE.MathUtils.lerp(row(b), row(b + 1), y - b);
  };
}

export function hair(name, eye, head, { xyz, normal, uv, region, joints, weights, indices, changes, sky }) {
  if (name === 'Male_Adult_12') return; // Close crop, no projecting locks.
  const [front, temple, part, length, dye] = cuts[name];
  const centre = new THREE.Vector3(0, eye[1] + .009, eye[2] - .075);
  const sample = scalp(xyz, indices, region, centre);
  let state = 37 + dye;
  const random = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296;
  const curly = name === 'Male_Adult_04', tied = name === 'Female_Adult_07' || name === 'Female_Adult_04';
  const tint = [dye >> 16, dye >> 8 & 255, dye & 255];
  // A lock carries a continuous width coordinate and a comb direction.
  // Reuse two of the face shape slots: the hair never takes a facial pose.
  function lock(path, width, shade, hanging = false, bank = 0, loose = false, phase = 0) {
    const first = region.length, n = path.length - 1;
    const along = new THREE.Vector3(), across = new THREE.Vector3();
    for (const [j, { dir, p, t }] of path.entries()) {
      along.subVectors(path[Math.min(j + 1, n)].p, path[Math.max(j - 1, 0)].p).normalize();
      across.crossVectors(along, dir).normalize();
      if (bank) across.applyAxisAngle(along, bank * Math.sin(Math.PI * t));
      const brightness = shade * (.74 + .26 * Math.sin(t * Math.PI));
      const rgb = tint.map(value => Math.min(255, Math.round(value * brightness)));
      const taper = hanging ? (1 - THREE.MathUtils.smoothstep(t, loose ? .31 : .45, 1)) ** .71 : 1 - t * t;
      const radius = width * taper * Math.min(1, 4 * t);
      for (const side of [-1, 1]) {
        xyz.push(...p.clone().addScaledVector(across, side * radius).toArray());
        normal.push(...dir.toArray().map(x => Math.round(127 * x)));
        uv.push(257 * rgb[0], 257 * rgb[1]);
        region.push(4);
        sky.push(rgb[2]);
        joints.push(head, 0, 0, 0);
        weights.push(255, 0, 0, 0);
        changes[0].push(side * 127, Math.round((hanging ? -127 : 127) * t), loose ? 127 : 0);
        changes[1].push(...along.toArray().map(x => Math.round(127 * x)));
        changes[2].push(hanging ? Math.round(127 * Math.sin(phase)) : 0,
          hanging ? Math.round(127 * Math.cos(phase)) : 0, 0);
        for (let k = 3; k < changes.length; k++) changes[k].push(0, 0, 0);
      }
      const l = first + j * 2;
      if (j > 1) indices.push(l - 2, l - 1, l);
      if (j && j < n) indices.push(l, l - 1, l + 1);
    }
  }
  const swept = name === 'Business_Female_01' || name === 'Female_Adult_14' || name === 'Female_Adult_08';
  for (let i = 0; i < (swept ? 471 : length > .05 ? 312 : 159); i++) {
    const a = (random() - .5) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    const hairline = temple + (front - temple) * c + .048 * Math.sin(4 * a + part) + .057 * (random() - .5);
    const e = THREE.MathUtils.lerp(hairline, 1.43, random() ** 1.74);
    const start = new THREE.Vector3(s * Math.cos(e), Math.sin(e), c * Math.cos(e));
    const span = length * (.42 + .68 * random());
    const turn = part + .39 * (random() - .5);
    const fringe = swept && c > .31 && e < 1.19;
    const flow = tied ? new THREE.Vector3(0, .245, -1)
      : fringe ? new THREE.Vector3(1.64 * turn - .21 * s, .38 * c - .76 * Math.abs(s), -.34)
        : new THREE.Vector3(turn - .22 * s, .67 * c - .3 * Math.abs(s), -.72);
    flow.addScaledVector(start, -flow.dot(start)).normalize();
    const across = new THREE.Vector3().crossVectors(flow, start).normalize();
    const width = .00067 + (fringe ? .00137 : .00088) * random() ** 2;
    const lift = Math.min(.22 * span, (fringe ? .0064 : .0035) + (tied ? .0028 : .0071) * random() ** 3);
    const bend = (random() - .5) * (curly ? .022 : tied ? .0038 : .009);
    const shade = (.79 + .42 * random()) * (i % 13 ? 1 : 1.13);
    const n = length > .05 ? 7 : 5;
    const path = [];
    for (let j = 0; j <= n; j++) {
      const t = j / n, wave = Math.sin(Math.PI * t), u = span * (t - .063) * 9.6;
      const dir = start.clone().multiplyScalar(Math.cos(u)).addScaledVector(flow, Math.sin(u));
      dir.addScaledVector(across, bend * 9.6 * Math.sin((curly ? 3.8 : 1.63) * Math.PI * t)).normalize();
      const r = sample(dir);
      if (r < .061 || r > .168) break;
      const p = dir.clone().multiplyScalar(r + lift * wave - .0023 + .0021 * t).add(centre);
      // A ray behind the tie can hit the far side of the hanging tail.
      // Do not grow a second set of scalp flyaways on top of those locks.
      if (name === 'Female_Adult_07' && p.z < eye[2] - .176) break;
      if (j && p.distanceTo(path[j - 1].p) > .026) break;
      path.push({ dir, p, t });
    }
    if (path.length === n + 1) lock(path, width, shade, false, .71 * Math.sin(i * 2.4));
  }
  if (name !== 'Female_Adult_07') return;
  // An elastic band around the narrowest section of the actual tie.
  const band = region.length;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 20; i++) {
    const angle = i * Math.PI / 10, x = Math.cos(angle), y = Math.sin(angle);
    const r = .0179 + .00071 * Math.cos(3.14 * j) - (j === 0 || j === 6 ? .004 : 0);
    xyz.push(r * x, eye[1] + .052 + .84 * r * y, eye[2] - .183 - .0023 * j + .003 * y);
    normal.push(Math.round(127 * x), Math.round(127 * y), 0);
    const tone = j % 2 ? 33 : 52;
    uv.push(257 * (tone + 14), 257 * tone);
    region.push(4);
    sky.push(tone + 1);
    joints.push(head, 0, 0, 0);
    weights.push(255, 0, 0, 0);
    changes[0].push(0, 64, -127);
    changes[1].push(Math.round(-127 * y), Math.round(127 * x), 0);
    for (let k = 2; k < changes.length; k++) changes[k].push(0, 0, 0);
    const l = band + j * 20 + i, next = band + j * 20 + (i + 1) % 20;
    if (j) indices.push(l - 20, l, next, l - 20, next, next - 20);
  }
  // Bend all the locks around the tie at the same physical distance.
  // The shorter layers peel away earlier; each has its own returning curl.
  const lengths = [.164, .181, .2, .149, .185, .214, .178, .177, .202, .198, .225, .209];
  for (const [bundle, span] of lengths.entries()) {
    const core = bundle >= 9;
    const phase = bundle * Math.PI * 2 / (core ? 3 : 9);
    const shade = .78 + .33 * random(), twist = .97 * (random() - .5);
    const curl = .011 * Math.sin(2.4 * bundle + .9);
    for (let i = 0; i < 15; i++) {
      const loose = i >= 12;
      const path = [], around = 2.4 * i, length = span + (loose ? .035 : .021) * (random() - .5);
      const width = i < 6 ? .0054 : loose ? .00121 : .0032;
      const extent = loose ? .008 + .002 * random() : .0048 + .002 * random();
      // Past the tie, the long inner locks curl back toward the neck.
      // Each shorter layer peels off along a different tangent.
      const drift = (.001 + (loose ? .005 : .0017) * random()) * Math.sin(around);
      const twistEnd = 1.23 + .64 * Math.sin(phase + around);
      for (let j = 0; j <= 20; j++) {
        const t = j / 20, d = t * length, bend = Math.min(Math.PI / 2, 37 * d);
        const angle = around + twist * t + .68 * Math.sin(32 * d + phase);
        const dir = new THREE.Vector3(Math.sin(angle), Math.cos(angle) * Math.cos(bend), -Math.cos(angle) * Math.sin(bend));
        const tip = THREE.MathUtils.smoothstep(t, .47, 1);
        const group = phase + twist * t + .38 * Math.sin(34 * d + phase);
        const flare = .39 + .71 * Math.sin(bend) - .59 * tip;
        const radius = extent * flare * (1 - .29 * tip);
        const sep = (core ? .006 : .015) * flare;
        const bow = -.011 * Math.sin(34 * d - .52) * Math.sin(bend);
        const flick = tip * (curl * Math.sin(twistEnd + (t - .87) * 5.1) + drift);
        const p = new THREE.Vector3(sep * Math.sin(group) + radius * dir.x + .57 * bow + flick * Math.cos(phase),
          eye[1] + .052 - d + (.009 + sep * Math.cos(group)) * Math.cos(bend) + radius * dir.y + .35 * tip * Math.abs(curl),
          eye[2] - .192 - (.047 + sep * Math.cos(group)) * Math.sin(bend) + radius * dir.z + bow + flick);
        path.push({ p, dir, t });
      }
      lock(path, width, shade + .21 * random(), true, .41 * Math.sin(around), loose, phase);
    }
  }
}
