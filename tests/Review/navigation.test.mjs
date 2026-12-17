import assert from 'node:assert/strict';
import test from 'node:test';
import { city, level, transitViews } from '../../web/src/games/vatican/route.ts';
import { createNavigation } from '../../web/src/games/vatican/rome/navigation.ts';
import { directions, gps } from '../../web/src/games/vatican/rome/gps.ts';
import rome from '../../web/src/games/vatican/rome/streets.json' with { type: 'json' };

const town = {
  terrain: { minX: -50, minZ: -50, columns: 2, spacing: 250, heights: [0, 0, 0, 0] },
  border: [[[-30, -50], [150, -50], [150, 60], [-30, 60]]],
  roads: [['Main', 0, 0, 100, 0]], blocks: [], banks: [], trees: [], busways: [],
};

test('a narrow obstacle between road samples changes the route only for wider vehicles', () => {
  const search = createNavigation({ ...town, roads: [...town.roads, ['Detour', 20, 0, 20, 22, 80, 22, 80, 0]] }, [
    { solid: true, at: [44.8, level.street + 1, .95], size: [.06, 2, .1], yaw: .4 },
    { solid: true, at: [15, level.street + 3, 0], size: [10, 1, 8] },
    { solid: true, at: [85, level.street - .4, 0], size: [10, .8, 8] },
  ]);
  const bike = search([0, 0], [100, 0], .5);
  const car = search([0, 0], [100, 0], 1.1);
  assert.equal(bike.length, 100);
  assert.ok(car.points.some(([, z]) => z === 22));
  assert.ok(car.length > bike.length + 30);
  assert.deepEqual(search([0, 0], [100, 0], .5), bike, 'a cached car closure stranded the bike');
});

test('prefer matching traffic over the survey line, without stranding a reverse trip', () => {
  const west = [0, 0], east = [100, 0];
  const outbound = { id: 'out', path: [west, [10, 5], [90, 5], east] };
  const inbound = { id: 'in', path: [east, [90, -5], [10, -5], west] };
  const search = createNavigation({ ...town, busways: [outbound, inbound] });
  assert.ok(search(west, east).points.some(([, z]) => z === 5));
  assert.ok(search(east, west).points.some(([, z]) => z === -5));
  const onlyLane = createNavigation({ ...town, roads: [], busways: [outbound] });
  assert.ok(onlyLane(east, west).points.some(([, z]) => z === 5));
  const bypass = { id: 'bypass', path: [west, [10, 24], [90, 24], east] };
  const incoming = { id: 'return', path: [[100, .2], [0, .2]] };
  const junction = createNavigation({ ...town, busways: [bypass, incoming] });
  assert.ok(junction(west, east, 1.1).points.some(([, z]) => z === 24),
    'the survey line sent a car into oncoming traffic to avoid the longer carriageway');
});

test('turning room is preferred but not required on an otherwise clear street', () => {
  const objects = [{ solid: true, at: [50, level.street + 1, -1.7], size: [60, 2, .1] }];
  const broad = ['Boulevard', 0, 0, 15, 9, 85, 9, 100, 0];
  const choice = createNavigation({ ...town, roads: [...town.roads, broad] }, objects);
  assert.ok(choice([0, 0], [100, 0], 1.1).points.some(([, z]) => z === 9));
  const narrow = createNavigation(town, objects);
  assert.equal(narrow([0, 0], [100, 0], 1.1).length, 100);
});

test('a legal off-road start joins the network; a blocked pin ends outside the block', () => {
  const search = createNavigation({ ...town, blocks: [[8, 95, -5, 105, -5, 105, 5, 95, 5]] });
  const start = [4, -14], stop = [100, 0];
  const route = search(start, stop, 1.1);
  assert.deepEqual(route.points[0], start);
  const [x, z] = route.points.at(-1);
  assert.ok(x < 95 - 1.1 && x > 85 && z === 0);
  const length = route.points.slice(1).reduce((n, [a, b], i) =>
    n + Math.hypot(a - route.points[i][0], b - route.points[i][1]), 0);
  assert.ok(Math.abs(length - route.length) < 1e-6, 'distance included an unreachable final leg');
  assert.equal(search(stop, start), undefined);
  assert.equal(search(start, start).length, 0);
});

test('disconnected streets, unmapped water crossings and enclosed starts have no fallback line', () => {
  assert.equal(createNavigation({ ...town, roads: [] })([0, 0], [10, 0]), undefined);
  const gap = createNavigation({ ...town, roads: [['West', 0, 0, 30, 0], ['East', 60, 0, 100, 0]] });
  assert.equal(gap([0, 0], [100, 0]), undefined);
  const river = createNavigation({ ...town, banks: [[[44, -60], [44, 65]], [[46, -60], [46, 65]]] });
  assert.equal(river([0, 0], [100, 0]), undefined);
  assert.equal(river([0, 0], [45, 0]), undefined);
  const wall = createNavigation(town, [{ solid: true, at: [0, level.street + 1, -5], size: [80, 2, .06] }]);
  assert.equal(wall([0, -10], [100, 0]), undefined);
  assert.equal(wall([0, 0], [151, 0]), undefined);
});

test('the Via, parked car and Beetle connect across Rome to landmarks and transit', () => {
  const search = createNavigation(rome, [
    { solid: true, at: [15.45942, level.street + 4.76, 353.51], size: [.96, 9.52, .96], yaw: Math.PI / 4 },
  ]);
  const poses = [...city.stops, ...city.viewpoints, ...transitViews];
  const point = id => {
    const { eye } = poses.find(p => p.id === id);
    return [eye[0], eye[2]];
  };
  for (const [origin, target, clearance] of [
    ['via', 'bus', .5], ['via', 'castel', 1.1], ['beetle', 'navona', 1.3],
    ['car', 'trevi', 1.1], ['car', 'metro-entrance', 1.3], ['beetle', 'termini-entrance', 1.1],
  ]) {
    const start = point(origin), stop = point(target);
    const route = search(start, stop, clearance);
    assert.ok(route, `${origin} → ${target}`);
    assert.deepEqual(route.points[0], start);
    assert.deepEqual(route.points.at(-1), stop);
    assert.ok(route.length > Math.hypot(stop[0] - start[0], stop[1] - start[1]) + 20);
  }
});

test('guidance switches turns, detects a reversal, and distinguishes the last walk from arrival', () => {
  const route = { length: 120, points: [[0, 0], [0, -40], [50, -40], [50, -70]] };
  const guide = directions(route, { point: [50, -78] });
  assert.match(guide([0, -10], 0).cue, /right in 30 m/);
  assert.match(guide([0, -10], Math.PI).cue, /Turn around/);
  assert.match(guide([10, -40], Math.PI / 2).cue, /left in 40 m/);
  assert.match(guide([50, -69], 0).cue, /End of road.*8 m/);
  assert.equal(directions(route, { point: [50, -70] })([50, -69], 0).cue, 'Arrived');
});

test('manual takeover retains the GPS, replans from the new street and never restarts the driver', () => {
  let status = 0, starts = 0;
  const guide = gps({
    DriveRoute() { status = 1; starts++; return true; },
    StopPilot() { status = 0; },
    Pilot() { return status; },
  });
  const bike = { riding: true, yaw: Math.PI / 2 };
  const goal = { name: 'East', point: [96, 0] };
  const update = (x, z, tick) => guide.update(x, z, -Math.PI / 2, tick, bike, search);
  const search = createNavigation(town);
  update(0, 0, 1);
  assert.ok(guide.plan(goal, true));
  update(10, 0, 60);
  assert.match(guide.hint, /Self-drive.*Continue ahead/, 'looking back reversed the route');
  status = 0;
  update(25, 13, 180);
  assert.ok(!guide.auto && guide.goal === goal);
  assert.deepEqual(guide.route.points[0], [25, 13]);
  assert.equal(starts, 1);
  assert.ok(guide.plan(goal, true));
  status = 4;
  update(32, 0, 220);
  assert.ok(!guide.auto && guide.hint.includes('Route blocked'));
  assert.deepEqual(guide.route.points[0], [32, 0]);
  update(50, 0, 530);
  assert.ok(!guide.hint.includes('take over') && guide.hint.includes('East'));
  assert.equal(starts, 2, 'a blocked trip silently resumed');
  assert.ok(!guide.plan({ name: 'Outside', point: [400, -100] }, true));
  assert.ok(!guide.route && !guide.auto && guide.message.includes('No clear route'));
});
