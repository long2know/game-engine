import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { stem, up, type Yard } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { skin, turn } from './navona-carving';
import type { Water } from './navona-water';
import { drainage, installSetts } from './pavement-setts';

export const spacing = 93;
export const levels = { basin: .174, shell: 1.036, rivers: .352 };

export function stadium({ b }: Yard, art: CommonSurfaces) {
  // The same paving scans also cover St Peter's Square, at a different scale.
  const map = art.paving.clone(), bumpMap = art.depth.clone();
  const tile = 2.24;
  map.repeat.setScalar(1 / tile);
  bumpMap.repeat.copy(map.repeat);
  const paving = new THREE.MeshStandardMaterial({
    name: 'Navona / sampietrini e travertino', map, bumpMap, bumpScale: .019, roughness: .67,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  paving.userData.noShadow = true;
  installSetts(paving, tile, /* glsl */`
    vec2 navona = abs(via);
    float bend = max(.0, navona.x - ${spacing}.);
    float circuit = length(vec2(bend, navona.y));
    float court = length(navona * vec2(.877, 1.));
    float end = length((navona - vec2(${spacing}., .0)) * vec2(.81, 1.));
    float spray = min(court, end) + .88 * (grain.r - .5) + .21 * (grit.r - .5);
    float damp = 1. - smoothstep(7.33, 9.85, spray);
    float scaleLine = (1. - smoothstep(.03, .42, abs(spray - 8.49))) * grain.g;
    float path = abs(circuit - 13.83 + 1.92 * (district.b - .5) + .48 * (grain.r - .5));
    float tread = (1. - smoothstep(.52, 2.9, path)) * (.3 + .7 * district.a) * sett.crown;
    sett.color *= (1. - .19 * tread + .23 * scaleLine) * mix(vec3(1.), vec3(.47, .54, .62), damp);
    sett.rough = mix(mix(sett.rough, .39, tread), .34, damp);
    sett.height *= 1. - .24 * tread;
    float along = mod(via.x + 6.31 * sign(via.y), 15.78) - 7.89;
    if (navona.x < 93.) drain(sett, vec2(along, navona.y - 15.78), grit, pixel);

    // The travertine is laid in individual lengths around the two bends.
    // Its cut joints replace, rather than inherit, the relief of the basalt.
    float radius = circuit < 14.4 ? 10.08 : 18.72;
    float halfWidth = .116 - .018 * (grit.g - .5) - .009 * (grit.b - .5);
    float joint = abs(circuit - radius) - halfWidth;
    float edgeWidth = max(.001, .45 * fwidth(circuit));
    float ribbon = smoothstep(-edgeWidth, edgeWidth, circuit - radius + halfWidth)
      - smoothstep(-edgeWidth, edgeWidth, circuit - radius - halfWidth);
    float rim = closeUp * (1. - smoothstep(.002, .017 + .31 * pixel, abs(joint)));
    if (ribbon + rim > .0) {
      float run = min(navona.x, ${spacing}.) + radius * atan(bend, max(.001, navona.y));
      float bond = run * .971 + .152 * (district.b - .5) + .031 * (grain.r - .5);
      float slab = viaSeed(sign(via) * vec2(floor(bond), radius)).x;
      float gap = closeUp * (1. - smoothstep(.002, .011 + .33 * pixel, abs(fract(bond + .5) - .5)));
      float seam = max(gap * ribbon, rim);
      vec3 lime = vec3(.491, .438, .367) * (.78 + .26 * mix(.5, slab, closeUp) + .19 * grain.b + .08 * (grit.a - .5));
      sett.color = mix(sett.color, lime, ribbon) * (1. - .53 * seam);
      sett.height = mix(sett.height, .0015 * (slab - .5) + .00065 * (grit.g - .5), ribbon) - .0028 * seam;
      sett.rough = min(.98, mix(sett.rough, .54 + .17 * grain.g, ribbon) + .12 * seam);
    }
  `, /* glsl */`
    // The travertine ribbons separate the transverse edge courses
    // from the long paving runs down the centre of the old stadium.
    if (abs(via.y) > 10.08 && abs(via.y) < 18.72 && abs(via.x) < 93.) settUV = settUV.yx;
    courseShift = 1.27;
  `, drainage);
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
