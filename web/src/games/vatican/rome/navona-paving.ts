import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { stem, up, type Yard } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { skin, turn } from './navona-carving';
import type { Water } from './navona-water';

export const spacing = 93;
export const levels = { basin: .174, shell: 1.036, rivers: .352 };

export function stadium({ b }: Yard, art: CommonSurfaces) {
  // The same paving scans also cover St Peter's Square, at a different scale.
  const map = art.paving.clone(), bumpMap = art.depth.clone();
  map.repeat.setScalar(1 / 2.24);
  bumpMap.repeat.copy(map.repeat);
  const paving = new THREE.MeshStandardMaterial({
    name: 'Navona / sampietrini e travertino', map, bumpMap, bumpScale: .019, roughness: .67,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  paving.userData.noShadow = true;
  paving.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      #include <map_fragment>
      vec2 navona = abs(vMapUv * 2.24);
      float circuit = length(vec2(max(.0, navona.x - ${spacing}.), navona.y));
      float joint = min(abs(circuit - 10.08), abs(circuit - 18.72));
      float edgeWidth = .45 * fwidth(circuit);
      float ribbon = 1. - smoothstep(.116 - edgeWidth, .116 + edgeWidth, joint);
      float court = length(navona * vec2(.877,1.));
      float end = length((navona - vec2(${spacing}., 0.)) * vec2(.81,1.));
      float wet = smoothstep(7.21, 8.93, min(court, end));
      vec3 setts = diffuseColor.rgb * (.85 + .26 * wet + .13 * step(10.08,circuit));
      vec3 line = vec3(.525, .475, .411) * (.88 + setts.g);
      diffuseColor.rgb = mix(setts, line, ribbon);
    `);
  };
  const plan = new THREE.Shape();
  plan.absarc(99, 0, 22, -Math.PI / 2, Math.PI / 2, false);
  plan.absarc(-99, 0, 22, Math.PI / 2, 3 * Math.PI / 2, false);
  plan.closePath();
  b.add(paving, new THREE.ShapeGeometry(plan, 32).rotateX(-Math.PI / 2), [0, .009, 0]);
}

function quatrefoil(x: number, z: number) {
  const lobe: Vec2[] = Array.from({ length: 6 }, (_, i) => [.317 * Math.sin(.223 * i), .702 + .298 * Math.cos(.223 * i)]);
  const steps: Vec2[] = [...lobe, [.504, .834], [.569, .735]];
  const quarter: Vec2[] = [...steps, [.735, .735], ...steps.slice(1).reverse().map(([u, v]): Vec2 => [v, u])];
  return Array.from({ length: 4 * quarter.length }, (_, i): Vec2 => {
    const j = Math.floor(i / quarter.length);
    const [u, v] = quarter[i % quarter.length];
    return [x * (j === 0 ? u : j === 1 ? v : j === 2 ? -u : -v),
      z * (j === 0 ? v : j === 1 ? -u : j === 2 ? -v : u)];
  });
}

function ellipse(rx: number, rz: number, count: number) {
  return Array.from({ length: count }, (_, i): Vec2 => [rx * Math.sin(turn * i / count), rz * Math.cos(turn * i / count)]);
}

function parapet({ b, m, s }: Yard, x: number, plan: Vec2[]) {
  const post = s.finish('granite', '#67615d');
  for (const [i, [u, v]] of plan.entries()) {
    const [r, t] = plan[(i + 1) % plan.length];
    const base: Vec3 = [x + u, 0, v];
    b.turned(post, base, up, [[.202, .01], [.202, .55], [.175, .597], [.149, .709], [.074, .772], [0, .781]], 8);
    stem(b, m.iron, [x + u, .534, v], [x + r, .534, t], .034, .034, 5);
    const yaw = Math.atan2(v - t, r - u);
    s.solid(`Navona / railing ${x}/${i}`, [x + (u + r) / 2, .386, (v + t) / 2],
      [Math.hypot(u - r, v - t) + .042, .772, .372], yaw);
  }
}

export function basins(w: Yard, water: Water, x: number) {
  const { b, m, s } = w;
  function edge(plan: Vec2[], profile: Vec2[], mat: THREE.Material) {
    const g = skin(profile.length, plan.length, (i, t) => {
      const [r, y] = profile[i], [u, v] = plan[Math.round(t * plan.length)];
      return [x + u * r, y, v * r];
    }).toNonIndexed();
    g.computeVertexNormals();
    b.add(mat, g);
  }
  if (!x) {
    const oval = ellipse(8.71, 7.68, 64);
    edge(oval, [[1, .009], [1, .101], [.991, .152], [.983, .167], [.983, .36],
      [.998, .389], [1, .449], [.993, .475], [.952, .475], [.946, .431], [.946, .216]], m.limestone);
    water.fill(0, levels.rivers, oval, .951);
    parapet(w, 0, ellipse(9.34, 8.31, 28));
    return;
  }
  const pool = quatrefoil(8.94, 7.07), tazza = quatrefoil(5.87, 4.44);
  edge(pool, [[1, .008], [1, .195], [.993, .222], [.965, .222], [.961, .19], [.961, .106]], m.pale);
  water.fill(x, levels.basin, pool, .966);
  edge(tazza, [[.914, .15], [.948, .218], [.989, .302], [1, .452], [.978, .548], [.971, .58],
    [.971, .861], [.986, .887], [.993, .951]], s.finish('granite', '#bd998a'));
  edge(tazza, [[.985, .922], [1, .985], [1, 1.069], [.991, 1.101],
    [.926, 1.101], [.917, 1.056], [.917, .939]], s.finish('granite', '#dfbeb0'));
  water.fill(x, levels.shell, tazza, .923);
  s.solid(`Navona / conca ${x}`, [x, .55, 0], [8.527, 1.1, 6.43]);
  parapet(w, x, quatrefoil(9.59, 7.71).filter((_, i) => i % 2 === 0));
}
