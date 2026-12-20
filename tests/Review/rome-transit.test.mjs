import assert from 'node:assert/strict';
import test from 'node:test';
import town from '../../web/src/games/vatican/rome/streets.json' with { type: 'json' };
import survey from '../../web/src/games/vatican/rome/transit/express.json' with { type: 'json' };
import { apronDepth, groundSampler, tread } from '../../web/src/games/vatican/rome/transit/express-ground.ts';
import {
  gateHalf, localRoad, motorway, railPlan, shore, span, stationZ, terminus, yardHalf,
} from '../../web/src/games/vatican/rome/transit/express-plan.ts';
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

test('passing FL1 landmarks follow the same ground in both directions without adding scheduled stops', () => {
  const { lines } = schedule(town, level.street);
  const [out, back] = lines.filter(l => l.kind === 'express');
  const { stations, ground } = railPlan(survey);
  assert.equal(out.stops.length, 2);
  assert.deepEqual(back.stops, out.stops.toReversed());
  assert.deepEqual(stations.map(s => s.name), ['Roma Tuscolana', 'Roma Ostiense', 'Roma Trastevere', 'Villa Bonelli',
    'Magliana', 'Muratella', 'Ponte Galeria', 'Fiera di Roma', 'Parco Leonardo']);
  for (const [i, { z }] of stations.entries()) {
    const m = survey.stops[i].m;
    assert.ok(z < (stations[i - 1]?.z ?? out.path[0][1]) && z > back.path[0][1]);
    assert.equal(z, back.path[0][1] + back.calls.at(-1) - m);
    for (const x of [0, -4.6]) assert.ok(ground(x, m) < -.4, `Ground over rails at ${m}`);
  }
  assert.equal(stationZ(terminus), out.path.at(-1)[1]);
});

test('the railway crosses the Tiber, follows the hills and rises above the coastal plain', () => {
  const { ground, carriageway } = railPlan(survey);
  for (const x of [-60, -15, 0, 55]) assert.ok(shore(x, 8147) < 0 && ground(x, 8147) < -7);
  assert.ok(shore(0, 15520) > 0 && shore(-105, 15520) < 0);
  assert.ok(ground(155, 15520) - ground(-155, 15520) > 30);
  assert.ok(Math.abs(ground(155, 29500) - ground(-155, 29500)) < 4);
  assert.ok(ground(-40, 31156) < -7);
  assert.ok(motorway(22000) < 0 && motorway(27000) > 0);
  for (const m of [16105, 21178]) {
    const x = localRoad(m);
    assert.ok(shore(x, m) < 0 && carriageway(m, x) - ground(x, m) > 4, `Submerged road at ${m}`);
  }
});

test('level frontages cross streamed tile edges without burying their doors', () => {
  const { plots, ground } = railPlan(survey);
  let shared = 0;
  for (const [key, lots] of plots) {
    for (const { x, m, base, c, s, d, w } of lots) {
      const u = x + s * d / 2, v = m - c * d / 2;
      assert.ok(Math.abs(ground(u, v) - base) < .8, `Unsupported frontage at ${x}, ${m}`);
      const edge = Math.round(m / span) * span;
      if (Math.abs(m - edge) > w / 2) continue;
      shared++;
      assert.equal(key, Math.floor(m / span));
      assert.ok(Math.abs(ground(x, edge - .001) - ground(x, edge + .001)) < .1, `Split lot at ${x}, ${edge}`);
    }
  }
  assert.ok(shared > 100);
});

test('Magliana and Muratella foundations contain both rendered terrain profiles, including rotated corners', () => {
  const { ground, plots } = railPlan(survey);
  const lots = [...plots.values()].flat().filter(p => p.m >= 14500 && p.m <= 19500 && Math.abs(p.x) < 150);
  assert.ok(lots.some(p => p.m === 15650) && lots.some(p => p.m === 17458));
  for (const high of [false, true]) {
    const at = groundSampler(ground, high);
    for (const { x, m, w, d, c, s, footing } of lots) {
      assert.ok(footing);
      const { top, bottom, steps, riser } = footing;
      for (const side of [-1, 1]) for (let i = -8; i <= 8; i++) {
        for (const [u, v] of [[side * w / 2, d * i / 16], [w * i / 16, side * d / 2]]) {
          const y = at(x + u * c + v * s, m + u * s - v * c);
          assert.ok(bottom < y && y < top, `Exposed or buried footing at ${x}, ${m}: ${bottom} < ${y} < ${top}`);
        }
      }
      if (!steps) continue;
      const reach = d / 2 + apronDepth + tread * steps;
      const y = at(x + s * reach, m - c * reach);
      assert.ok(Math.abs(top - riser * steps - y) < .19, `Suspended landing at ${x}, ${m}`);
    }
  }
});

test('freight yards have level, plant-free truck bays with a clear ramp to the adjacent road', () => {
  const { yards, driveway, paved, carriageway, ground } = railPlan(survey);
  assert.ok(yards.some(y => y.front < 0) && yards.some(y => y.front > 0));
  for (const high of [false, true]) {
    const surface = groundSampler(ground, high);
    for (const yard of yards) {
      const { m, parking, storage, front, level } = yard;
      for (const [center, half] of [[parking, 4.2], [storage, 3.06]]) for (const dx of [-half, 0, half]) {
        for (let t = -yardHalf + 1; t < yardHalf; t += 2) {
          const x = center + dx, y = surface(x, m + t);
          assert.ok(paved(x, m + t, 0) && y < level && y > level - 1.2, `Missing pavement at ${x}, ${m + t}`);
        }
      }
      for (const v of [m - gateHalf, m, m + gateHalf]) {
        const road = localRoad(v), entry = driveway(yard, v, 0);
        assert.ok(Math.abs(entry.x - road) < 4 && Math.abs(entry.y - carriageway(v, road)) < .05);
        assert.ok(Math.abs(level - entry.y) < .1 * Math.abs(front - entry.x), `Ramp too steep at ${m}`);
        for (let i = 0; i <= 12; i++) {
          const { x, y } = driveway(yard, v, i / 12);
          assert.ok(paved(x, v, .01) && surface(x, v) < y, `Obstructed gate at ${x}, ${v}`);
        }
        assert.deepEqual(driveway(yard, v, 1), { x: front, y: level });
      }
    }
  }
});
