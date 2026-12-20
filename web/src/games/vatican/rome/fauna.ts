import * as THREE from 'three';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import type { StreetEdges } from './edges';
import { cats, pigeons } from './fauna-models';
import { castel, colosseum, navona, offset, pantheon, trevi, type Site } from './sites';

const { smoothstep, clamp } = THREE.MathUtils;
const turn = Math.PI * 2, hz = 60;
const apron = { x: 0, z: 0, turn: 0, height: 0 };

// Pair feeding spots *within* a pedestrian surface. edges.open is for parking:
// it excludes the bridge and the hand-laid paving of Piazza Navona.
function path(site: Site, a: number, b: number, c: number, d: number) {
  const [x, z] = offset(site, a, b), [u, v] = offset(site, c, d);
  const dx = u - x, dz = v - z, length = Math.hypot(dx, dz);
  return { x, z, dx, dz, nx: dz / length, nz: -dx / length, length, paving: site === navona ? .009 : 0 };
}
type Path = ReturnType<typeof path>;

function shadow() {
  const g = new THREE.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2);
  const p = g.attributes.position, rgba = [];
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    rgba.push(0, 0, 0, .61 * (1 - smoothstep(r, .04, .5)));
  }
  return g.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
}

function batches(s: Studio, edges: StreetEdges, count: number) {
  const coat = new THREE.MeshStandardMaterial({ name: 'Roma / penne e pelo', vertexColors: true, roughness: .83 });
  coat.userData.noShadow = true;
  coat.userData.movingShadow = true;
  coat.onBeforeCompile = shader => {
    const rest = 'varying vec3 vCoat;\n';
    shader.vertexShader = rest + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCoat = position;');
    shader.fragmentShader = rest + shader.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */`
      #include <roughnessmap_fragment>
      vec2 p = vec2(vCoat.z, vCoat.y + abs(vCoat.x) * .37);
      vec4 grain = texture2D(strata, p * vec2(5.1, 13.4)) - .5;
      float nap = .24 * grain.b + .36 * grain.a;
      if (vColor.r > vColor.b && vColor.g > .056) {
        vec4 tuft = texture2D(strata, p * vec2(2.31, 1.13));
        float stripe = cos(111. * p.x + 27. * p.y + 2.8 * tuft.r + .87 * tuft.g);
        float brindle = smoothstep(.47, .93, stripe + nap) * smoothstep(.047, .128, p.y);
        nap += .22 * (tuft.r - .5) - .49 * brindle;
      }
      diffuseColor.rgb *= max(.14, 1. + nap);
    `).replace('#include <aomap_fragment>', /* glsl */`
      #include <aomap_fragment>
      float rim = pow2(1. - saturate(dot(normal, geometryViewDir)));
      reflectedLight.indirectDiffuse += .079 * rim * irradiance * sqrt(max(vec3(.0), diffuseColor.rgb));
    `);
  };
  const shade = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function instances(name: string, g: THREE.BufferGeometry, material: THREE.Material, n: number) {
    const mesh = new THREE.InstancedMesh(g, material, n);
    mesh.name = `Roma / ${name}`;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    s.root.add(mesh);
    return mesh;
  }
  function animal(name: string, g: THREE.BufferGeometry, n: number) {
    const mesh = instances(name, g, coat, n), pose = new THREE.Mesh(g, coat);
    // Allocate the weight texture before reducing the active instance count.
    mesh.setMorphAt(0, pose);
    return { mesh, pose, weights: pose.morphTargetInfluences! };
  }
  const birds = animal('piccioni', pigeons(s.high), count), cat = animal('gatti', cats(s.high), 1);
  const shadows = instances('ombre / fauna', shadow(), shade, count + 1);
  const meshes = [birds.mesh, cat.mesh, shadows];
  const mat = new THREE.Matrix4(), position = new THREE.Vector3(), size = new THREE.Vector3();
  const angles = new THREE.Euler(), q = new THREE.Quaternion(), slope = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  const { ground } = edges;

  function place(model: typeof birds, x: number, z: number, paving: number, yaw: number, scale: number,
    tint: THREE.Color, lift = 0, pitch = 0, bank = 0) {
    const { mesh, pose } = model;
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const y = ground(x, z) + paving;
    if (lift < .86) {
      normal.set(ground(x - .1, z) - ground(x + .1, z), .2, ground(x, z - .1) - ground(x, z + .1)).normalize();
      slope.setFromUnitVectors(up, normal);
      q.setFromAxisAngle(up, yaw).premultiply(slope);
      const footprint = scale * (model === cat ? .45 : .247) * (1 - smoothstep(lift, 0, .86));
      mat.compose(position.set(x, y + .004, z), q, size.set(footprint, 1, 1.73 * footprint));
      shadows.setMatrixAt(shadows.count++, mat);
    }
    q.setFromEuler(angles.set(pitch, yaw, bank, 'YXZ'));
    if (!lift) q.premultiply(slope);
    mat.compose(position.set(x, y + lift, z), q, size.setScalar(scale));
    mesh.setMatrixAt(mesh.count, mat);
    mesh.setColorAt(mesh.count, tint);
    mesh.setMorphAt(mesh.count++, pose);
  }

  function begin() {
    for (const mesh of meshes) mesh.count = 0;
  }
  function end() {
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true;
    }
  }
  return { begin, end, birds, cat, place };
}

export function buildFauna(s: Studio, edges: StreetEdges) {
  const count = s.high ? 10 : 6, reach = s.high ? 44 : 30;
  const { begin, end, birds, cat, place } = batches(s, edges, count);
  const random = seed(1704);
  function clear(p: Path, x: number, z: number, bend: number) {
    for (let i = 0; i < 160; i++) {
      const a = turn * i / 160, along = (1 - Math.cos(a)) / 2, across = bend * Math.sin(a);
      const u = x + p.dx * along + p.nx * across, v = z + p.dz * along + p.nz * across;
      if (edges.blocked(u, v, edges.ground(u, v) + p.paving)) return false;
    }
    return true;
  }

  function flock(p: Path, width: number, n = count) {
    const r = seed(Math.floor(random() * 0x7fffffff)), angle = r() * turn;
    const start = Math.round((6 + r() * 7) * hz), period = Math.round((17 + r() * 6) * hz);
    const group = [];
    for (let i = 0; i < n; i++) {
      const radius = .421 * Math.sqrt(i + .28), a = angle + 2.4 * i;
      const x = p.x + radius * Math.cos(a), z = p.z + radius * Math.sin(a);
      const side = (x - p.x) * p.nx + (z - p.z) * p.nz;
      const lead = ((x - p.x) * p.dx + (z - p.z) * p.dz) / p.length;
      const bend = Math.sign(side) * width * (.4 + .42 * Math.abs(side) + .08 * r());
      if (!clear(p, x, z, bend)) continue;
      const tint = new THREE.Color(i % 5 ? 0xffffff : 0xffdfbd).multiplyScalar(.58 + r() * .88);
      group.push({ x, z, lead, bend, tint, size: .91 + .19 * r(), phase: turn * r(), yaw: turn * r(),
        delay: .27 + .06 * r(), duration: p.length / 7 + .62 + .08 * r(), height: 2.5 + r() * 2.44 });
    }
    return { p, group, start, period, advance: 0 };
  }
  const flocks = [
    flock(path(apron, 1.4, 302.8, 3, 314), 3.2),
    flock(path(castel, -211.7, -.3, -199.7, .15), 1.04, count - 2),
    flock(path(navona, 25, 9, 14.6, 5.3), 3.9),
    flock(path(navona, -77, -4, -63, -5.6), 4, count - 2),
    flock(path(pantheon, 81, 9.4, 67, 11.5), 2.4),
    flock(path(trevi, -2.3, 27.21, -15.7, 26.45), 1.32, count - 2),
    flock(path(colosseum, 1.7, -134, 6, -118), 4.2),
  ];

  const strays = [
    [path(apron, 18, 304.1, 18.3, 299.8), 0xc7d0da],
    [path(navona, 45.2, 16.1, 49.5, 16.45), 0xe6b88f],
    [path(pantheon, 60.4, -13.75, 56.2, -13.7), 0xffebc9],
    [path(colosseum, -7.9, -100.4, -3.7, -99.3), 0x98979e],
  ] as const;
  const routes = strays.filter(([p]) => clear(p, p.x, p.z, .67)).map(([p, color]) => ({
    p, tint: new THREE.Color(color), phase: random() * 5, rest: 8 + random() * 4, walk: 6.8 + random() * 1.8,
  }));

  function visibility(p: Path, x: number, z: number) {
    const d2 = (x - p.x - p.dx / 2) ** 2 + (z - p.z - p.dz / 2) ** 2;
    return 1 - smoothstep(d2, reach ** 2 * .56, reach ** 2);
  }

  let last = -1, px = Infinity, pz = Infinity;
  return (x: number, z: number, seconds: number, reduced: boolean) => {
    const tick = reduced ? Math.max(0, last) : Math.floor(seconds * hz + 1e-7), time = tick / hz;
    if (tick === last && x === px && z === pz) return;
    if (tick < last) for (const flock of flocks) flock.advance = 0;
    begin();
    for (const flock of flocks) {
      const { p, group, start, period } = flock, fade = visibility(p, x, z);
      if (!fade) continue;
      const clock = tick - start + flock.advance;
      let leg = Math.floor(clock / period), age = clock - leg * period;
      const perch = leg & 1 ? 0 : 1, dx = x - p.x - p.dx * perch, dz = z - p.z - p.dz * perch;
      if (!reduced && tick !== last && age > 4 * hz && dx * dx + dz * dz < 3.25 ** 2) {
        // A slow render may span several simulation ticks. Start the flush
        // on the first one in range, without sweeping across a Guide jump.
        let elapsed = 0;
        const span = tick - last;
        if (last >= 0 && span <= 8 && (x - px) ** 2 + (z - pz) ** 2 < 9) {
          for (let i = 1; i < span && age - i > 4 * hz; i++) {
            if ((dx + (px - x) * i / span) ** 2 + (dz + (pz - z) * i / span) ** 2 >= 3.25 ** 2) break;
            elapsed = i;
          }
        }
        flock.advance += period - age + elapsed;
        leg++;
        age = elapsed;
      }
      const direction = leg & 1 ? -1 : 1;
      for (const b of group) {
        // The front row lifts first on either heading; each bird fans out
        // on its own side of the flight line, rather than crossing its peers.
        const elapsed = age / hz - b.delay + .093 * direction * b.lead, u = clamp(elapsed / b.duration, 0, 1);
        const a = u * Math.PI, rise = u === 1 ? 0 : Math.sin(a), arc = Math.cos(a);
        const along = (1 - direction * arc) * .5, across = b.bend * rise;
        const bx = b.x + p.dx * along + p.nx * across, bz = b.z + p.dz * along + p.nz * across;
        const vx = direction * p.dx * rise * .5 + p.nx * b.bend * arc;
        const vz = direction * p.dz * rise * .5 + p.nz * b.bend * arc;
        const heading = Math.atan2(vx, vz);
        const idle = b.yaw + .38 * Math.sin(time * 1.28 + b.phase);
        const alert = smoothstep(elapsed, -.14, .02) * (1 - smoothstep(elapsed - b.duration, 0, .54));
        const yaw = idle + alert * Math.atan2(Math.sin(heading - idle), Math.cos(heading - idle));
        const wing = smoothstep(u, 0, .079) * (1 - smoothstep(u, .907, 1));
        const glide = smoothstep(u, .28, .42) * (1 - smoothstep(u, .59, .73));
        const beat = Math.sin(elapsed * 41 / b.size + b.phase) * (1 - .94 * glide);
        const w = birds.weights;
        w[0] = (1 - alert) * Math.max(0, Math.sin(8.3 * time / b.size + b.phase)) ** 3 *
          smoothstep(Math.sin(2.12 * time + b.phase), -.84, -.14);
        w[1] = wing * (1 - Math.abs(beat));
        w[2] = wing * Math.max(0, beat);
        w[3] = wing * Math.max(0, -beat);
        const pitch = wing * (-.39 * arc - .71 * smoothstep(u, .7, .94));
        place(birds, bx, bz, p.paving, yaw, b.size * fade, b.tint, rise * b.height, pitch,
          direction * Math.sign(b.bend) * rise * (.37 + .09 * Math.abs(b.bend)));
      }
    }
    for (const { p, tint, phase, rest, walk } of routes) {
      const fade = visibility(p, x, z);
      if (!fade) continue;
      const t = time + phase, cycle = rest + walk + 1.4;
      const elapsed = t % cycle - rest;
      const moving = smoothstep(elapsed, 0, .7) * (1 - smoothstep(elapsed - walk, .7, 1.4));
      const a = Math.PI * (Math.floor(t / cycle) + clamp((elapsed - .7) / walk, 0, 1));
      const along = (1 - Math.cos(a)) * .5, across = .67 * Math.sin(a);
      const cx = p.x + p.dx * along + p.nx * across, cz = p.z + p.dz * along + p.nz * across;
      const yaw = Math.atan2(.5 * p.dx * Math.sin(a) + .67 * p.nx * Math.cos(a),
        .5 * p.dz * Math.sin(a) + .67 * p.nz * Math.cos(a));
      // Slow the gait through the tight ends of the circuit. Blend back to
      // folded paws, with an occasional curl of the tail and lift of the chin.
      const stride = (a - .193 * Math.sin(2 * a)) * 40 / Math.PI;
      const k = Math.floor(stride), blend = stride - k, w = cat.weights;
      w.fill(0);
      w[0] = (1 - moving) * (.5 + .5 * Math.sin(3.8 * t + Math.sin(t * 2.4))) ** 4;
      w[1 + k % 4] = moving * (1 - blend);
      w[1 + (k + 1) % 4] = moving * blend;
      place(cat, cx, cz, p.paving, yaw, fade, tint);
    }
    end();
    last = tick; px = x; pz = z;
  };
}
