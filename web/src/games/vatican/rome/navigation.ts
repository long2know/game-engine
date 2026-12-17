import type { PlacedObject, Vec2 } from '../../../scene';
import { transitViews } from '../route.ts';
import { circuits } from './circuits.ts';
import { roadGeometry } from './navigation-geometry.ts';
import type { Town } from './plan';
import { bridgeLoop, corso, muratte, pilgrimage, sacra } from './route.ts';
import { crossings } from './sites.ts';

export interface NavigationRoute {
  points: Vec2[];
  length: number;
}

interface Junction {
  id: number;
  point: Vec2;
  links: Link[];
  flow?: Vec2;
}

interface Link {
  a: Junction;
  b: Junction;
  forward: number;
  backward: number;
  clearance?: number;
  factor: number;
}

const distance = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const sampleSpacing = 7, laneRoom = 2.5;
const cell = (x: number) => Math.floor(x / 8);
const key = (i: number, j: number) => i + j * 2048;

function roads(town: Town, geometry: ReturnType<typeof roadGeometry>) {
  const cells = new Map<number, Junction[]>();
  let count = 0;

  function nearby([x, z]: Vec2, range: number, visit: (node: Junction, d: number) => void) {
    for (let j = cell(z - range); j <= cell(z + range); j++)
      for (let i = cell(x - range); i <= cell(x + range); i++) {
        const group = cells.get(key(i, j));
        if (group) for (const node of group) {
          const d = Math.hypot(x - node.point[0], z - node.point[1]);
          if (d <= range) visit(node, d);
        }
      }
  }

  function link(a: Junction, b: Junction, forward: number, backward = forward) {
    if (a === b) return;
    const existing = a.links.find(edge => edge.a === b || edge.b === b);
    if (existing) {
      existing.forward = Math.min(existing.forward, existing.a === a ? forward : backward);
      existing.backward = Math.min(existing.backward, existing.a === a ? backward : forward);
    } else {
      const edge = { a, b, forward, backward, factor: 1 };
      a.links.push(edge);
      b.links.push(edge);
    }
  }

  function junction(point: Vec2) {
    if (!geometry.land(point) || geometry.inBlock(point)) return;
    const k = key(cell(point[0]), cell(point[1]));
    const group = cells.get(k);
    const same = group?.find(n => n.point[0] === point[0] && n.point[1] === point[1]);
    if (same) return same;
    const node: Junction = { id: count++, point, links: [] };
    // The simplified street survey and the separately authored lanes rarely
    // share vertices. Join near crossings, preferring the original centreline.
    nearby(point, 5, (other, d) => link(node, other, d + 3));
    if (group) group.push(node);
    else cells.set(k, [node]);
    return node;
  }

  function add(path: Vec2[], forward = 1, backward = forward) {
    if (path.length < 2) return;
    let last = junction(path[0]);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], n = Math.ceil(distance(a, b) / sampleSpacing);
      for (let j = 1; j <= n; j++) {
        const next = junction(j === n ? b : [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
        if (last && next) {
          const length = distance(last.point, next.point);
          link(last, next, length * forward, length * backward);
          if (length && backward > forward)
            last.flow = [(next.point[0] - last.point[0]) / length, (next.point[1] - last.point[1]) / length];
        }
        last = next;
      }
    }
  }

  // Favour the continuous authored routes and the correct carriageway.
  // Survey-only alleys and reverse lanes remain usable where necessary.
  for (const [, ...p] of town.roads) {
    const path: Vec2[] = [];
    for (let i = 0; i < p.length; i += 2) path.push([p[i], p[i + 1]]);
    add(path, 1.25);
  }
  for (const lane of town.busways) {
    add(lane.path, 1, 1.35);
    // The street survey ends at the bus stand. Continue across the open
    // Piazza dei Cinquecento to the drop-off in front of the station canopy.
    if (lane.id === '40E' && lane.path.length) {
      const { eye: [x, , z], yaw } = transitViews.find(p => p.id === 'termini-entrance')!;
      add([lane.path.at(-1)!, [x - 20 * Math.sin(yaw), z + 20 * Math.cos(yaw)]]);
    }
  }
  for (const lane of circuits) add([...lane, lane[0]], 1, 1.35);
  for (const path of [pilgrimage, muratte, corso, bridgeLoop, sacra]) {
    add(path);
    // On wide approaches (notably Ponte Sant'Angelo) a single post beside
    // the walking line shouldn't force a vehicle onto a different bridge.
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], run = distance(a, b);
      if (run < 40 || geometry.clear(a, b, laneRoom)) continue;
      const dx = (b[0] - a[0]) / run, dz = (b[1] - a[1]) / run;
      for (const side of [-3, 3]) {
        const u: Vec2 = [a[0] + 12 * dx + side * dz, a[1] + 12 * dz - side * dx];
        const v: Vec2 = [b[0] - 12 * dx + side * dz, b[1] - 12 * dz - side * dx];
        if (geometry.clear(a, u, laneRoom) && geometry.clear(u, v, laneRoom) && geometry.clear(v, b, laneRoom))
          add([a, u, v, b], 1.04);
      }
    }
  }
  for (const { west, east } of crossings) add([west, east]);

  // A survey line or bridge can be drawn on top of an oncoming lane.
  // Apply the lane preference to all parallel links sharing its footprint.
  for (const group of cells.values()) for (const { point, flow } of group) {
    if (!flow) continue;
    const [dx, dz] = flow;
    nearby(point, 4.5, node => {
      // Half a 2.5 m bus and half the widest 2.2 m car.
      if (Math.abs((node.point[0] - point[0]) * dz - (node.point[1] - point[1]) * dx) > 2.35) return;
      for (const edge of node.links) {
        const x = edge.b.point[0] - edge.a.point[0], z = edge.b.point[1] - edge.a.point[1];
        const dot = x * dx + z * dz, length = Math.hypot(x, z);
        if (Math.abs(dot) < .75 * length) continue;
        const against = dot > 0 ? 'backward' : 'forward';
        // Even a tight but passable lane beats a head-on queue.
        edge[against] = Math.max(edge[against], 4.5 * length);
      }
    });
  }
  return { count, nearby };
}

interface Candidate {
  node: Junction;
  cost: number;
  estimate: number;
}

function frontier() {
  const heap: Candidate[] = [];
  function push(item: Candidate) {
    let i = heap.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].estimate <= item.estimate) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = item;
  }
  function pop() {
    const head = heap[0], tail = heap.pop();
    if (heap.length && tail) {
      let i = 0;
      while (2 * i + 1 < heap.length) {
        let child = 2 * i + 1;
        if (child + 1 < heap.length && heap[child + 1].estimate < heap[child].estimate) child++;
        if (tail.estimate <= heap[child].estimate) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = tail;
    }
    return head;
  }
  return { push, pop };
}

// Build once per street collision set, not once per position update. Distances
// are world metres; the last point is the legal arrival, not necessarily the pin.
export function createNavigation(town: Town, objects: readonly PlacedObject[] = []) {
  const geometry = roadGeometry(town, objects);
  const network = roads(town, geometry);
  const cost = new Float64Array(network.count);
  const parent = new Array<Junction | undefined>(network.count);

  return function route(start: Vec2, destination: Vec2, clearance = .45): NavigationRoute | undefined {
    if (!(clearance >= 0 && clearance <= 8) || !geometry.land(start) || !geometry.land(destination) ||
        geometry.inBlock(start) || !geometry.clear(start, start, Math.min(clearance, .245))) return;
    const blocked = geometry.inBlock(destination) || !geometry.clear(destination, destination, clearance);

    // A road behind a wall is not an access point. Only a genuinely blocked
    // destination can stop short, and the missing leg is never drawn.
    function access(point: Vec2, mode: 'depart' | 'arrive' | 'nearby') {
      const candidates = new Map<Junction, number>();
      let nearest = Infinity;
      network.nearby(point, 48, (node, d) => {
        const from = mode === 'nearby' ? node.point : point;
        if (d > nearest + sampleSpacing || !geometry.clear(from, node.point, clearance, mode === 'depart')) return;
        nearest = Math.min(nearest, d);
        candidates.set(node, d);
      });
      for (const [node, d] of candidates) if (d > nearest + sampleSpacing) candidates.delete(node);
      return candidates;
    }

    const starts = access(start, 'depart'), ends = access(destination, blocked ? 'nearby' : 'arrive');
    if (!starts.size || !ends.size) return;
    if (!blocked && distance(start, destination) === 0) return { points: [[...start]], length: 0 };

    // Multi-source A*: the straight-line distance is a lower bound even
    // with lane preferences and the proximity cost of a stop-short arrival.
    const queue = frontier();
    cost.fill(Infinity);
    function offer(node: Junction, g: number, from?: Junction) {
      cost[node.id] = g;
      parent[node.id] = from;
      queue.push({ node, cost: g, estimate: g + distance(node.point, destination) });
    }
    for (const [node, d] of starts) offer(node, d);

    const wide = Math.max(laneRoom, clearance + 1.2), tight = Math.max(2, clearance + .6);
    let end: Junction | undefined, best = Infinity;
    for (let next = queue.pop(); next && next.estimate < best; next = queue.pop()) {
      const { node, cost: g } = next;
      if (g > cost[node.id]) continue;
      const gap = ends.get(node);
      if (gap !== undefined) {
        const total = g + gap * (blocked ? 4 : 1);
        if (total < best) { best = total; end = node; }
      }
      for (const edge of node.links) {
        const other = edge.a === node ? edge.b : edge.a;
        const travel = edge.a === node ? edge.forward : edge.backward;
        if (g + travel >= cost[other.id]) continue;
        if (edge.clearance !== clearance) {
          // Reserve turning room for the axles when there is a choice, but
          // keep narrow streets reachable at the requested body clearance.
          const a = node.point, b = other.point;
          edge.clearance = clearance;
          edge.factor = geometry.clear(a, b, wide) ? 1 : !geometry.clear(a, b, clearance) ? Infinity :
            geometry.clear(a, b, tight) ? 1.2 : 3.25;
        }
        const trial = g + travel * edge.factor;
        if (trial < cost[other.id]) offer(other, trial, node);
      }
    }
    if (!end) return;

    const chain: Vec2[] = blocked ? [] : [destination];
    for (let node: Junction | undefined = end; node; node = parent[node.id]) chain.push(node.point);
    // Smooth small lane joins before merging collinear samples. Never
    // straighten a corner unless the new chord has room to steer.
    const path: Vec2[] = [start];
    for (let i = chain.length - 1; i >= 0; i--) {
      const a = path.at(-1)!, b = chain[i], c = chain[i - 1];
      const span = distance(a, b);
      if (span === 0) continue;
      if (path.length > 1 && c && Math.min(span, distance(b, c)) < 5 && distance(a, c) < 13 &&
          geometry.clear(a, c, tight)) continue;
      path.push(b);
    }
    const points: Vec2[] = [];
    let length = 0;
    for (const p of path) {
      const a = points.at(-2), b = points.at(-1);
      const d = b ? distance(b, p) : 0;
      if (a && b && Math.abs(distance(a, b) + d - distance(a, p)) < 1e-9) points.pop();
      points.push([...p]);
      length += d;
    }
    return { points, length };
  };
}
