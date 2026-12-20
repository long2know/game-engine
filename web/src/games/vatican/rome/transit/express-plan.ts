import { MathUtils } from 'three';
import type { BuildingKind } from './express-buildings';
import { platforms } from './layout.ts';

const { abs, min, max, sin, cos } = Math;
const { lerp, clamp, smoothstep } = MathUtils;
export const span = 96;
export const terminus = platforms.termini[2] - platforms.fiumicino[2];
export const stationZ = (m: number) => platforms.termini[2] - m;
export const apron = { x: 58, m: 31156, y: -9.55, width: 71, length: 304 };
export function apronEdge(x: number, m: number) {
  return max(abs(x - apron.x) - apron.width / 2, abs(m - apron.m) - apron.length / 2);
}

export const depots = [
  { m: 17466, parking: 34, storage: 26 }, { m: 19156, parking: 73, storage: 94 },
  { m: 19378, parking: 54, storage: 75 }, { m: 25450, parking: -49, storage: -63 },
];
export function loadingBay(x: number, m: number) {
  return depots.find(d => abs(m - d.m) < 29 && x > min(d.parking, d.storage) - 6 && x < max(d.parking, d.storage) + 6);
}

export type Lot = [m: number, x: number, width: number, height: number, depth: number, angle: number, kind: BuildingKind];
interface Site {
  m: number; x: number; w: number; h: number; d: number; yaw: number; kind: BuildingKind;
  base: number; c: number; s: number;
}
export interface Survey {
  stops: { name: string; m: number }[];
  flyovers: number[];
  terrain: { step: number; offsets: number[]; heights: number[][] };
  lots: Lot[];
}

// All distances increase towards Fiumicino, even on the return service.
// Positive X faces the Portuense hills, negative X the flood plain.
export function railPlan({ terrain, lots, stops, flyovers }: Survey) {
  const { step, offsets, heights } = terrain;
  const plots = new Map<number, Site[]>(), pads = new Map<number, Site[]>();

  function relief(x: number, m: number) {
    // Fit the last kilometre of skyline inside the walk camera's far plane.
    const u = clamp(x + Math.sign(x) * 3.4 * max(0, abs(x) - 465), offsets[0], offsets.at(-1)!);
    let l = 0, r = offsets.length - 1;
    while (r - l > 1) {
      const mid = (r + l) >> 1;
      if (offsets[mid] > u) r = mid;
      else l = mid;
    }
    const d = clamp(m / step, 0, heights.length - 1), j = min(Math.floor(d), heights.length - 2);
    const row = heights[j], next = heights[j + 1];
    const t = (u - offsets[l]) / (offsets[r] - offsets[l]);
    return .1 * lerp(lerp(row[l], row[r], t), lerp(next[l], next[r], t), d - j);
  }

  function grade(x: number, m: number) {
    const pitch = .63 * sin(.0077 * m) + .52 * cos(.0029 * m);
    return 1.08 * relief(x, m) - 2.36 - pitch - smoothstep(m, 30070, 30750) * 8.4;
  }

  function carriageway(m: number, x = motorway(m)) {
    return max(waterline(m) + 1.9 - smoothstep(m, 30070, 30750) * 8.4, grade(x, m) + .46);
  }

  // Cut a level forecourt into the hillside at the street entrance. Index
  // the full footprint across tile edges before planting either neighbour.
  for (const [m, x, w, h, d, angle, kind] of lots) {
    const yaw = angle * Math.PI / 180 - Math.sign(x) * Math.PI / 2;
    const c = cos(yaw), s = sin(yaw);
    const dx = (abs(c) * w + abs(s) * d) / 2, dm = (abs(s) * w + abs(c) * d) / 2;
    if (shore(x, m) < max(dx, dm) + 3 || abs(x - motorway(m)) < dx + 11 ||
        abs(x - localRoad(m)) < dx + 4 || apronEdge(x, m) < min(dx, dm)) continue;
    let base = lerp(grade(x, m), grade(x + s * d / 2, m - c * d / 2), .65);
    if (shore(x, m) < max(dx, dm) + 24) base = max(base, waterline(m) + .91);
    if (apronEdge(x, m) < dx + 8) base = apron.y;
    const site = { m, x, w, h, d, yaw, kind, base, c, s };
    const key = Math.floor(m / span);
    if (!plots.has(key)) plots.set(key, []);
    plots.get(key)!.push(site);
    for (let j = Math.floor((m - dm - 17) / 16); j <= Math.floor((m + dm + 17) / 16); j++) {
      if (!pads.has(j)) pads.set(j, []);
      pads.get(j)!.push(site);
    }
  }
  function terrace(x: number, m: number, y: number) {
    const sites = pads.get(Math.floor(m / 16));
    if (!sites || abs(x) > 511 || abs(x) < 13) return y;
    let edge = 12, sum = 0, weights = 0;
    for (const p of sites) {
      const u = x - p.x, v = m - p.m;
      if (abs(u) > .5 * (p.w + p.d) + 17) continue;
      const d = max(abs(u * p.c + v * p.s) - p.w / 2, abs(u * p.s - v * p.c) - p.d / 2);
      if (d >= 12) continue;
      edge = min(d, edge);
      const weight = (1 - smoothstep(d, 4, 12)) / (.1 + max(0, d) ** 2);
      sum += weight * p.base;
      weights += weight;
    }
    if (!weights) return y;
    return lerp(y, sum / weights, (1 - smoothstep(edge, 3.7, 12)) * smoothstep(abs(x), 13, 19));
  }

  function ground(x: number, m: number, bank = shore(x, m), road = motorway(m), street = localRoad(m)) {
    const edge = abs(x + 2.3);
    const roadbed = smoothstep(edge, 6.1, 14.5);
    const lift = smoothstep(m, 30070, 30750);
    const roll = .43 * sin(.037 * x + .017 * m) + .32 * cos(.064 * x - .029 * m)
      + .21 * sin(.16 * x + .073 * m) + .08 * cos(.69 * x - .28 * m);
    // Preserve the ballast profile while letting the line rise onto the
    // airport viaduct. The authored concourse and apron sit above the plain.
    const rail = -.53 - lift * 10;
    let y = lerp(rail, grade(x, m) + roll * (.43 + .57 * smoothstep(edge, 9, 64)), roadbed);
    if (m < 1800) y = lerp(y, -.55, (1 - smoothstep(edge, 40, 57)) * (1 - smoothstep(m, 1540, 1800)));
    y = terrace(x, m, y);
    if (abs(x - road) < 18)
      y = lerp(y, carriageway(m, road), (1 - smoothstep(abs(x - road), 11, 18)) *
        smoothstep(abs(road), 17, 23) * (1 - smoothstep(abs(road), 515, 640)));
    if (abs(x - street) < 9)
      y = lerp(y, carriageway(m, street), (1 - smoothstep(abs(x - street), 4.6, 9)) * streetMix(m));
    if (bank < 24) {
      const water = waterline(m);
      const lip = lerp(clamp(y, water + .91, water + 10.9), y, smoothstep(bank, 9, 24));
      const margin = m < 8900 ? 18 : 8;
      y = lerp(water, lip, smoothstep(bank, 0, margin));
    }
    if (m > 30900) y = lerp(apron.y - .08, y, smoothstep(apronEdge(x, m), 1, 9));
    if (m > 17400 && m < 25500) {
      const bay = loadingBay(x, m);
      if (bay) {
        const u = (bay.parking + bay.storage) / 2, half = abs(bay.parking - bay.storage) / 2;
        y = lerp(grade(u, bay.m), y, smoothstep(max(abs(x - u) - half - 6, abs(m - bay.m) - 29), -2, 0));
      }
    }
    return lerp(y, -1, smoothstep(abs(x), 610, 757));
  }

  const stations = stops.map(s => ({ z: stationZ(s.m), name: s.name }));
  const bridges = flyovers.map(stationZ);
  return { ground, carriageway, plots, stations, bridges };
}

export type RailPlan = ReturnType<typeof railPlan>;

// Fitted to crossings of the OSM waterways with the unrolled rail line.
// The bends at Villa Bonelli and Magliana run beside, not across, the train.
export const tevere = 8147;
export const waterline = (m: number) => -10.8 + 2.2 * smoothstep(m, 17000, 18500) + 2.9 * smoothstep(m, 21600, 22500);
export const tiberAxis = (x: number) => tevere + .21 * x + Math.sign(x) * .00146 * max(0, abs(x) - 321) ** 2;
export const streams = [
  { at: 16104, skew: -.307, radius: 7 }, { at: 21176, skew: 0, radius: 4.2 },
  { at: 23047, skew: .24, radius: 11 }, { at: 23514, skew: .12, radius: 6 },
  { at: 28359, skew: .09, radius: 3.6 },
];
export function streamAxis(x: number, stream: typeof streams[number]) {
  const bend = stream.at === 16104 || stream.at === 23047 ? 1 : .21;
  return stream.at + stream.skew * x + bend * (9 * sin(.031 * x) + 2.3 * sin(.073 * x));
}
function channel(x: number, m: number, i: number) {
  return abs(m - streamAxis(x, streams[i])) - streams[i].radius - .73 * cos(x * .16);
}
export function shore(x: number, m: number) {
  if (m > 7400 && m < 8900) return abs(m - tiberAxis(x)) - 46 - 3.5 * sin(x * .037) - 1.76 * sin(x * .165);
  if (m > 9100 && m < 11650) return abs(x + 147 + .00053 * (m - 10423) ** 2) - 39;
  if (m > 14200 && m < 16900) {
    const river = abs(x + 105 + .00056 * (m - 15530) ** 2) - 36;
    const fosso = max(channel(x, m, 0), -x - 217);
    return min(river, fosso);
  }
  if (m > 18900 && m < 22300) {
    const drain = max(abs(x + 25 + 8 * sin(m * .014)) - 2.6, abs(m - 20035) - 977);
    return min(drain, channel(x, m, 1));
  }
  if (m > 22500 && m < 24000) return min(channel(x, m, 2), channel(x, m, 3));
  if (m > 24700 && m < 30800) {
    const south = max(abs(x + 19 + 2.6 * sin(m * .005)) - 3.1, abs(m - 27700) - 2920);
    const north = max(abs(x - 22) - 3.4, abs(m - 29410) - 1050);
    const ponds = min(Math.hypot(.3 * (m - 27670), x - 142) - 37, Math.hypot(.63 * (m - 28515), x + 102) - 44);
    return min(south, north, ponds, channel(x, m, 4));
  }
  return 1000;
}

// A91 shifts from the river side to the airport side at the Fiera junction.
// Each interval covers a stretch running roughly parallel to the rails.
export const airportJunction = 24615;
const arteries = [
  [[12620, -690], [13000, -104], [13230, -44], [13500, -24], [13610, -40], [14000, -206],
    [14500, -286], [15000, -85], [15200, -36], [15500, -29], [15800, -39], [16000, -68], [16630, -682]],
  [[17000, -680], [17500, -440], [18000, -273], [18500, -350], [19000, -513], [19500, -550],
    [20500, -457], [21000, -308], [21500, -165], [22000, -268], [22500, -402], [23000, -508],
    [23500, -441], [24000, -269], [airportJunction, 0], [25000, 167], [25500, 341], [26000, 404],
    [26500, 376], [27000, 328], [27500, 276], [28000, 223], [28500, 172], [29000, 119], [29500, 68],
    [30000, 61], [30500, 56], [30800, 141], [31280, 687]],
];
const streets = [
  [[1540, 28], [1580, 17], [1900, 20], [2440, 17], [2530, 26]],
  [[3300, 29], [3430, 25], [3510, 31]],
  [[14890, 27], [15000, 19], [15300, 17], [15520, 17], [15700, 18], [16000, 26], [16250, 20],
    [16500, 17], [16900, 19], [17220, 17], [17700, 16], [18000, 17], [18500, 21], [19170, 29],
    [19500, 33], [19700, 19], [20000, 18], [20500, 29], [20730, 24], [20900, 41], [21200, 26],
    [21500, 39], [21880, 116]],
  [[27080, -36], [27340, -30], [27750, -31], [27890, -51]],
];
function roadside(paths: number[][][], m: number) {
  for (const path of paths) {
    if (m < path[0][0] || m > path.at(-1)![0]) continue;
    for (let i = 1; i < path.length; i++) {
      const [end, b] = path[i];
      if (end < m) continue;
      const [start, a] = path[i - 1];
      return lerp(a, b, (m - start) / (end - start));
    }
  }
  return 1000;
}
export function motorway(m: number) {
  const x = roadside(arteries, m);
  return x === 1000 && m < airportJunction ? -1000 : x;
}
export const localRoad = (m: number) => roadside(streets, m);
export function streetMix(m: number) {
  for (const path of streets)
    if (m >= path[0][0] && m <= path.at(-1)![0]) return smoothstep(min(m - path[0][0], path.at(-1)![0] - m), 0, 35);
  return 0;
}
