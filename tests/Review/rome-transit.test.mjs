import assert from 'node:assert/strict';
import test from 'node:test';
import town from '../../web/src/games/vatican/rome/streets.json' with { type: 'json' };
import { expressDepartures, schedule, serviceDates } from '../../web/src/games/vatican/rome/transit/schedule.ts';
import { level } from '../../web/src/games/vatican/route.ts';

test('Sassia is a through stop on the 40 loop; service dates and overnight trip times survive', () => {
  const { lines, stops } = schedule(town, level.street);
  const bus = lines.find(l => l.kind === 'bus');
  const names = bus.stops.map(s => stops[s].id);
  assert.equal(names[0], 'termini-bus');
  assert.equal(names.at(-1), names[0]);
  const sassia = names.indexOf('bus');
  const trip = bus.runs.find(times => times[sassia] === (9 * 60 + 5) * 60);
  assert.deepEqual(trip.slice(sassia, sassia + 3), [32700, 32830, 33048]);
  assert.equal(trip.at(-1), 34560);
  assert.ok(bus.runs.some(t => t[0] < 0 && t.at(-1) > 0));
  assert.ok(bus.runs.some(t => t[0] === 86400 && t.at(-1) > 86400));
  const count = date => schedule(town, level.street, date).lines[0].runs.filter(t => t[0] > 0 && t[0] <= 86400).length;
  assert.equal(count('2026-12-16'), 171);
  assert.equal(count('2026-12-19'), 143);
  assert.equal(count('2026-12-25'), 58);
  assert.throws(() => schedule(town, level.street, '2027-01-02'), /No Rome timetable/);
});

test('B and B1 share both directions, with reachable platforms and valid connections for every date', () => {
  for (const date of serviceDates) {
    const { stops, lines } = schedule(town, level.street, date);
    const [north, south] = lines.filter(l => l.kind === 'metro');
    assert.deepEqual(north.stops.map(i => stops[i].id), ['colosseo', 'cavour', 'termini-metro']);
    assert.deepEqual(north.stops, south.stops.toReversed());
    assert.ok(north.headsigns.some(s => s.startsWith('B1 ')) && north.headsigns.some(s => s.startsWith('B ')));
    const interchange = stops[north.stops.at(-1)];
    assert.deepEqual(interchange.links.map(i => stops[i].id), ['termini', 'termini-bus']);
    for (const line of lines) {
      assert.ok(line.runs.every(run => run.length === line.stops.length && run.every((t, i) => i === 0 || t > run[i - 1])));
      const length = line.path.slice(1).reduce((d, [x, z], i) => d + Math.hypot(x - line.path[i][0], z - line.path[i][1]), 0);
      assert.ok(Math.abs(length - line.calls.at(-1)) < .01);
    }
  }
});

test('Leonardo Express respects half-hour gaps and the two exceptional nights', () => {
  const at = (h, m) => (h * 60 + m) * 60;
  const trips = expressDepartures('2026-12-16', false);
  assert.equal(trips.find(t => t > at(7, 5)), at(7, 35));
  assert.equal(trips.at(-1), at(23, 5));
  assert.equal(expressDepartures('2026-12-18', false).at(-1), at(23, 5));
  assert.equal(expressDepartures('2026-12-19', false).at(-1), at(23, 35));
  assert.equal(expressDepartures('2026-12-19', true)[0], at(5, 38));
  assert.equal(expressDepartures('2026-12-20', true)[0], at(0, 23));
  const train = schedule(town, level.street).lines.at(-1);
  assert.ok(train.runs.some(([a, b]) => a === at(23, 53) && b === at(24, 25)));
});
