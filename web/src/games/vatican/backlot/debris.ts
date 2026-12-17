import * as THREE from 'three';
import type { Fracture } from '../../../engine/breakables';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import { cloudBatch } from '../rome/crash-effects-clouds';
import type { SetPiece } from './plan';

type Surface = 'plaster' | 'flake' | 'wood' | 'roof';
const cuts: Record<SetPiece['kind'], [count: number, length: number, breadth: number]> = {
  shop: [56, .69, .55], bay: [60, 1.02, .21], loft: [48, .66, .53],
  roof: [128, .62, .36], crate: [18, .53, .15], fence: [30, .87, .17],
};
const ochre = [0xffc477, 0xefb571, 0xffd794, 0xf3d4aa];
const salmon = [0xee9771, 0xda9068, 0xf8ae80, 0xefc69b];
const tile = [0xc7643e, 0x9e462e, 0xe57d49, 0xba5130];
const slats = [0x5a816b, 0x416452, 0x799780, 0xae7950];
const timber = [0xd4a467, 0xb37c47, 0x995d38, 0xe8bb7e];
const boards: Record<SetPiece['kind'], number[]> = {
  shop: slats, loft: slats, roof: timber, crate: timber,
  bay: [0xc73626, 0xb42e22, 0xd54b34, 0xffe6b9],
  fence: [0x7fa08a, 0x90ad95, 0x688e80, 0xbc8956],
};

// Broken skim, exposed coarse core and an undercut back. The rim winds
// around the origin so even the notches can be triangulated as a fan.
function plaster(flake: boolean) {
  const rim = flake ? [
    [-.47, -.45], [-.13, -.28], [.11, -.47], [.24, -.21], [.49, -.11],
    [.16, .12], [.24, .25], [-.14, .5], [-.22, .21], [-.42, .23], [-.34, -.06],
  ] : [
    [-.5, -.18], [-.21, -.48], [.19, -.31], [.29, -.39], [.47, -.33],
    [.32, .07], [.48, .21], [.41, .47], [-.07, .35], [-.27, .44], [-.24, .27], [-.48, .19],
  ];
  const xyz = [0, .5, 0, 0, -.5, 0], colors = [1, 1, .96, .39, .3, .22], faces = [];
  const random = seed(flake ? 241 : 129);
  for (const [i, [x, z]] of rim.entries()) {
    const a = 2 + 3 * i, b = 2 + 3 * ((i + 1) % rim.length);
    const inset = .77 + .19 * random(), back = .72 + .28 * random();
    xyz.push(inset * x, .41 + .09 * random(), inset * z, x, .05 + .24 * random(), z,
      back * x, -.5 + .16 * random(), back * z);
    colors.push(1, .97, .89, .87, .69, .48, .41, .3, .21);
    faces.push(0, b, a, 1, a + 2, b + 2);
    for (let j = a, k = b; j < a + 2; j++, k++) faces.push(j, k, j + 1, j + 1, k, k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// The broad face is XZ at rest. Split the ends across the grain
// and keep a hollow arch on each tile.
function fragment(kind: Surface) {
  if (kind === 'plaster' || kind === 'flake') return plaster(kind === 'flake');
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 4);
  const { position: p, normal: n } = g.attributes, colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const tooth = Math.sin(18 * z + 4 * x), end = Math.abs(n.getX(i)) > .5;
    if (kind === 'wood') {
      p.setXYZ(i, x * (.85 + .15 * tooth), y, z * (.9 - .2 * x));
    } else {
      p.setXYZ(i, x * (.9 + .1 * tooth), .3 - 2.4 * z * z + .4 * y, z * (.94 + .12 * x));
    }
    const light = n.getY(i) > .5 ? 1 : kind === 'wood' && end ? 1.6 : y < 0 ? .35 : .68;
    const grain = light * (.95 + .16 * tooth);
    colors.push(grain, grain * (end ? .84 : 1), grain * (end ? .65 : 1));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export function buildDebris(s: Studio, pieces: readonly SetPiece[]) {
  const capacity = { plaster: 0, flake: 0, wood: 0, roof: 0, contact: 0 };
  const sheets = pieces.map(piece => {
    let key = 0;
    for (const c of piece.id) key = Math.imul(31, key) + c.charCodeAt(0);
    const [count, length, breadth] = cuts[piece.kind], chunks = s.high ? count : Math.ceil(.55 * count);
    const stucco = piece.kind === 'shop' || piece.kind === 'loft';
    // Budget one fine chip per large fragment, even when the whole set falls at once.
    const surfaces = Array.from({ length: 2 * chunks }, (_, i): Surface => {
      let kind: Surface = 'wood';
      if (stucco && i % 5 !== 1) kind = i % 2 ? 'plaster' : 'flake';
      if (piece.kind === 'roof' && i % 9) kind = 'roof';
      capacity[kind]++;
      return kind;
    });
    capacity.contact += chunks;
    return { piece, key, length, breadth, chunks, stucco, surfaces,
      age: -1, duration: 0, hit: { tick: 0, damage: 0, dx: 0, dz: 0 } };
  });
  const batches: THREE.InstancedMesh[] = [];
  function batch(name: keyof typeof capacity, geometry: THREE.BufferGeometry, material: THREE.Material) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity[name]);
    mesh.name = `Backlot / ${name}`;
    mesh.userData.cameraIgnore = material.userData.noShadow = true;
    mesh.raycast = () => {};
    mesh.frustumCulled = mesh.visible = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batches.push(mesh);
    s.root.add(mesh);
    return mesh;
  }
  function fragments(kind: Surface) {
    const m = s.finish(kind === 'flake' ? 'plaster' : kind, '#ffffff').clone();
    m.vertexColors = m.flatShading = true;
    m.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        transformed *= smoothstep(.25, 1.15, length((modelViewMatrix * instanceMatrix[3]).xyz));
      `);
    };
    const mesh = batch(kind, fragment(kind), m);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity[kind]), 3).setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }
  const shards = {
    plaster: fragments('plaster'), flake: fragments('flake'), wood: fragments('wood'), roof: fragments('roof'),
  };
  const disk = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
  const rgba = new Float32Array(4 * disk.attributes.position.count);
  rgba[3] = .58;
  disk.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  const shade = batch('contact', disk, new THREE.MeshBasicMaterial({ vertexColors: true,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  const dust = cloudBatch(s, 'Backlot / dust', capacity.contact);
  const matrix = new THREE.Matrix4(), face = new THREE.Matrix4(), size = new THREE.Vector3(), tint = new THREE.Color();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const { smoothstep } = THREE.MathUtils, coarse = s.high ? 1 : 1.18;

  function scatter({ piece, key, length, breadth, chunks, stucco, surfaces, hit, age }: typeof sheets[number]) {
    const { kind, at: [cx, cy, cz], size: [width, height, depth], yaw } = piece;
    const crack = hit.damage < 1, roof = kind === 'roof', falling = !crack && (roof || kind === 'loft');
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const random = seed(key ^ Math.imul(hit.tick, 0x9e3779b1));
    const count = crack ? Math.ceil((.4 + hit.damage) * (s.high ? 10 : 6)) : surfaces.length;
    // Only the source belongs to the rotated flat. The strike is already in world space.
    const force = Math.hypot(hit.dx, hit.dz);
    const nx = force ? hit.dx / force : sn, nz = force ? hit.dz / force : c;
    const across = c * nx - sn * nz, into = sn * nx + c * nz;
    const end = Math.abs(across) > Math.abs(into);
    let duration = 0;
    for (let i = 0; i < count; i++) {
      const fine = crack || i >= chunks, board = surfaces[i] === 'wood', mesh = shards[surfaces[i]];
      const palette = board ? boards[kind] : roof ? tile : cx > 0 ? salmon : ochre;
      const color = palette[Math.floor(random() * palette.length)];
      const u = random() - .5, v = random();
      let a = u * (width - .12), b = (roof ? v - .5 : random() - .5) * depth;
      let y = roof ? cy - .5 * random() * (1 - 4 * u * u) : cy + (v - .5) * (height - .24);
      if (crack) {
        a = end ? -Math.sign(across) * (.5 * width + .06) : (random() - .5) * .68;
        b = end ? (random() - .5) * .6 * depth : -Math.sign(into) * (.5 * depth + .06);
        y = cy - .5 * height + (.31 + .54 * random()) * Math.min(1.8, height);
      }
      const x = c * a + sn * b, z = c * b - sn * a;
      const r = random(), spin = random() - .5, drift = random(), phase = random() * 6.28;
      const rest = crack ? 1 : fine || random() < .32 ? 0 : .65 + .18 * r;
      const roll = (random() - .5) * (board ? 1.54 : roof ? 1.92 : 6.28);
      const rake = 1.68 * (random() - .5), turns = fine ? 2 : random() < (falling ? .46 : .74) ? 1 : 0;
      // Sag immediately, then peel away in a ragged wave from the lost support.
      const wave = roof && into > 0 ? 1 - v : v;
      const lag = falling ? .09 * wave + .2 * random() ** 2 : .06 * Math.abs(u) + .08 * random() ** 2;
      const delay = crack ? 0 : Math.max(0, lag - .025), hold = fine ? 1 : .68;
      const t = age - hold * Math.min(age, delay);
      let w = coarse * (board && roof ? 1.3 : length) * (.51 + .71 * r);
      let d = coarse * (board && stucco ? .18 : breadth) * (.58 + .62 * random());
      let h = board ? .056 : roof ? .109 : .107 + .08 * r;
      if (fine) {
        w = (board ? .13 : .048) * (1 + 1.6 * r);
        d = w * (board ? .14 : .68);
        h = .015 + .021 * r;
      }

      // One free flight and a damped skip, sampled directly at the replay tick.
      const lift = falling ? .28 - 4.3 * drift : (crack ? .44 : 1) * (1.6 + (fine ? 4.5 : 2.4) * drift);
      const gravity = 13, down = Math.sqrt(lift * lift + 2 * gravity * (y - .5 * h)), flight = (lift + down) / gravity;
      const hop = down * (fine ? .045 : .029), air = Math.min(t, flight), skip = Math.min(t - air, hop);
      const travel = (air + .38 * skip) / (flight + .38 * hop);
      // Chips rebound off an intact face. Sweep the heavier chunks out of the driving line.
      const drive = Math.min(1, force) * (falling ? .72 : fine ? 4.7 : 3.1);
      const push = crack ? -.15 - .49 * drift : drive * (.22 + .78 * r) + .87 * Math.sin(phase);
      const side = nx * z - nz * x;
      const spread = crack ? spin * 2 : fine ? spin * 6 :
        Math.sign(side || spin) * (.09 + .6 * drift + Math.max(0, 1.25 + .45 * w - Math.abs(side)));
      const fan = spread * travel * (falling ? 2 - travel : 1);
      const px = cx + x + nx * push * travel - nz * fan;
      const pz = cz + z + nz * push * travel + nx * fan;
      const arc = gravity / 2 * (air * (flight - air) + skip * (hop - skip));
      const py = .5 * h + (y - .5 * h) * (1 - air / flight) + arc;

      const plume = (crack || !fine) && i % 4 === 0;
      const tail = Math.max(hop + (crack ? 0 : .32), plume && !fine ? 1.25 : 0);
      duration = Math.max(duration, delay * hold + flight + tail, crack ? .69 : 0);
      if (plume && age >= delay) {
        const life = t / (crack ? .69 : 1.19), soot = stucco ? .1 : .29;
        if (life < 1) {
          const radius = (crack ? .43 : 1.05) * (.2 + Math.sqrt(life));
          dust.puff(px, y + .58 * life, pz, radius, .78 * radius, phase + 2 * life, .32 * (1 - life), soot);
        }
        const landing = t - flight;
        if (!fine && landing > 0 && landing < 1.25) {
          const radius = .31 + .92 * landing;
          dust.puff(px, .12 + .43 * landing, pz, radius, .65 * radius, phase + 3 * landing,
            .28 * smoothstep(landing, 0, .1) * (1 - landing / 1.25), soot);
        }
      }

      const scale = 1 - (1 - rest) * smoothstep(t - flight - hop, 0, .32);
      if (!scale || (fine && age < delay)) continue;
      const upright = board && !roof, left = 1 - air / flight;
      const turn = yaw + (upright || roof ? Math.PI / 2 : 0) + spin * 9 * travel + .6 * Math.sin(phase) * left;
      const tumble = (rake + 2 * Math.PI * turns * Math.sign(spin)) * left;
      const tilt = roof ? 0 : Math.PI / 2 * left;
      const rock = .77 * Math.cos(phase) * left + spin * (.58 * arc + .33 * Math.sin(Math.PI * skip / hop));
      angles.set((upright ? 0 : tilt) + tumble, turn, (upright ? tilt : 0) + rock);
      matrix.makeRotationFromEuler(angles).multiply(face.makeRotationY(roll * left)).scale(size.set(w, h, d).multiplyScalar(scale));
      const m = matrix.elements, contact = .5 * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9]));
      matrix.setPosition(px, Math.max(py * scale, contact), pz);
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count++, tint.setHex(color));
      if (!fine && py < .33) {
        const foot = scale * (1 - smoothstep(py, .09, .33));
        matrix.makeRotationY(turn).scale(size.set(.86 * w * foot, 1, 1.1 * d * foot)).setPosition(px, .004, pz);
        shade.setMatrixAt(shade.count++, matrix);
      }
    }
    return duration;
  }

  return (hits: ReadonlyMap<string, Fracture>, tick: number, reduced: boolean) => {
    // A stopped replay or settled floor needs no buffer uploads. Compare the values,
    // not the map identity, so a seek or a reset at the same tick still takes effect.
    let changed = false;
    for (const sheet of sheets) {
      const hit = hits.get(sheet.piece.id);
      if (!hit || !hit.damage || !(tick >= hit.tick)) {
        if (sheet.age >= 0) changed = true;
        sheet.age = -1;
        continue;
      }
      const age = reduced ? Infinity : (tick - hit.tick) / 60, old = sheet.hit;
      const still = age >= sheet.duration && sheet.age >= sheet.duration;
      if ((still || age === sheet.age) && hit.tick === old.tick && hit.damage === old.damage &&
          hit.dx === old.dx && hit.dz === old.dz) continue;
      sheet.age = age;
      Object.assign(old, hit);
      changed = true;
    }
    if (!changed) return;
    for (const mesh of batches) mesh.count = 0;
    dust.begin();
    for (const sheet of sheets) if (sheet.age >= 0) sheet.duration = scatter(sheet);
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    dust.finish();
  };
}
