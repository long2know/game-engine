import feed from './atac.json' with { type: 'json' };
import type { Vec2, Vec3 } from '../../../../scene';
import { grade } from '../grade.ts';
import type { Town } from '../plan';
import { entrances, platformFoot, platformNames, platforms, transitStarts, type Platform } from './layout.ts';

interface Route {
  id: string;
  stops: { name: string; timepoint: boolean }[];
  profiles: { line: string; headsign: string; times: number[] }[];
  calendar: Partial<Record<string, number>>;
  days: number[][][];
}

export type Mode = 'bus' | 'metro' | 'express';
const defaultDate = '2026-12-16';
const defaultTime = '09:04:46';
const day = 86400;
const dates = [-1, 0, 1];
function dateAt(date: string, offset: number) {
  return new Date(Date.parse(date) + offset * day * 1000).toISOString().slice(0, 10);
}

// Use only the intersection with complete overnight carry and next-day service.
export const serviceDates = Object.keys(feed.routes[0].calendar).filter(date =>
  feed.routes.every((r: Route) => dates.every(i => Object.hasOwn(r.calendar, dateAt(date, i)))));

function runs(route: Route, date: string) {
  return dates.flatMap(i => {
    const key = dateAt(date, i), schedule = route.calendar[key];
    if (schedule === undefined) throw new Error(`Missing ATAC calendar for ${key}.`);
    const active = route.days[schedule];
    return active.map(([start, index]) => {
      const profile = route.profiles[index];
      const times = profile.times.map(offset => i * day + start + offset);
      return { times, headsign: `${profile.line}   ${profile.headsign.split(' (')[0]}` };
    });
  });
}

// Trenitalia winter 2026/27 timetable, including trains 4698 and 4699.
// The return at 23:53 is the table's train 4693, not the prose summary.
export function expressDepartures(date: string, airport: boolean) {
  const weekday = new Date(date).getUTCDay();
  const times: number[] = [];
  function hour(h: number, ...minutes: number[]) {
    for (const m of minutes) times.push((h * 60 + m) * 60);
  }
  if (airport) {
    if ([6, 0, 1].includes(weekday) && date !== '2026-12-19') hour(0, 23);
    hour(5, 38); hour(6, 8, 38); hour(7, 8, 23, 38, 53); hour(8, 23, 38, 53);
    for (let h = 9; h <= 22; h++) hour(h, 8, 23, 38, 53);
    hour(23, 23, 53);
  } else {
    hour(4, 50); hour(5, 20, 50); hour(6, 20, 35, 50); hour(7, 5, 35, 50);
    for (let h = 8; h <= 21; h++) hour(h, 5, 20, 35, 50);
    hour(22, 5, 35); hour(23, 5);
    if ([5, 6, 0].includes(weekday) && date !== '2026-12-18') hour(23, 35);
  }
  return times;
}

export interface Stop {
  id: string;
  name: string;
  at: Vec3;
  yaw: number;
  platform: boolean;
  links: number[];
  arrivalYaw?: number;
}
export interface Line {
  kind: Mode;
  turnaround?: number;
  stops: number[];
  calls: number[];
  path: Vec2[];
  runs: number[][];
  headsigns: string[];
  exact: boolean[];
}
export type Network = ReturnType<typeof schedule>;

const busNames = ['Termini · Bus 40', 'Nazionale / Torino', 'Nazionale / Quirinale', 'Plebiscito', 'Argentina',
  'Corso Vittorio / Navona', 'Ponte Vittorio', 'Sassia · Santo Spirito', 'Acciaioli', 'Chiesa Nuova',
  'Corso Vittorio / Argentina', 'Ara Coeli', 'Piazza Venezia', 'Nazionale / Quirinale', 'Nazionale / Torino'];

function busBay(path: Vec2[], at: number, town: Town, street: number): { at: Vec3; yaw: number } {
  let left = at;
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], dx = path[i][0] - x, dz = path[i][1] - z;
    const span = Math.hypot(dx, dz);
    if (left <= span) {
      const u = x + (left * dx - 3.6 * dz) / span, v = z + (left * dz + 3.6 * dx) / span;
      return { at: [u, grade(town.terrain, u, v) + street, v], yaw: Math.atan2(dx, -dz) - Math.PI / 2 };
    }
    left -= span;
  }
  throw new Error('The bus stop is beyond its track.');
}

export function schedule(town: Town, street: number, date = defaultDate, time = defaultTime) {
  if (!serviceDates.includes(date)) throw new Error(`No Rome timetable for ${date}. Choose ${serviceDates[0]} to ${serviceDates.at(-1)}.`);
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)) throw new Error('Use HH:MM or HH:MM:SS for the Rome clock.');
  const [h, m, s = 0] = time.split(':').map(Number);
  const start = h * 3600 + m * 60 + s;
  const stops: Stop[] = [], lines: Line[] = [];
  const starts = transitStarts(street);
  const index = (id: string) => {
    const i = stops.findIndex(stop => stop.id === id);
    if (i < 0) throw new Error(`Unknown connection ${id}.`);
    return i;
  };
  function add(id: string, name: string, platform: boolean, foot?: { at: Vec3; yaw: number }) {
    const pose = starts.find(p => p.id === id);
    if (!foot && pose) foot = { at: [pose.eye[0], pose.eye[1] - 1.65, pose.eye[2]], yaw: pose.yaw };
    if (!foot) throw new Error(`Missing landing at ${id}.`);
    stops.push({ id, name, platform, ...foot, links: [] });
  }
  const route = (id: string) => {
    const r = feed.routes.find(r => r.id === id);
    if (!r) throw new Error(`Missing ATAC service ${id}.`);
    return r;
  };
  function busway(id: string) {
    const road = town.busways.find(r => r.id === id);
    if (!road || road.calls.length !== route(id).stops.length) throw new Error(`Missing bus alignment ${id}.`);
    return road;
  }
  const west = busway('40W'), east = busway('40E');
  const path = [...west.path, ...east.path.slice(1)];
  const calls = [...west.calls, ...east.calls.slice(1).map(d => west.calls.at(-1)! + d)];
  for (const [i, name] of busNames.entries()) {
    add(i === 7 ? 'bus' : i === 0 ? 'termini-bus' : `40-${i}`, name, false, busBay(path, calls[i], town, street));
  }
  const returns = runs(route('40E'), date);
  const loop = runs(route('40W'), date).map(({ times }, i) => {
    if (times.at(-1) !== returns[i].times[0]) throw new Error('ATAC 40 lost its through service at Sassia.');
    return [...times, ...returns[i].times.slice(1)];
  }).filter(t => t.at(-1)! >= 0);
  lines.push({ kind: 'bus', path, calls, runs: loop, stops: [...stops.keys(), 0], turnaround: index('bus'),
    headsigns: loop.map(() => '40   TERMINI'), exact: [...route('40W').stops, ...route('40E').stops.slice(1)].map(s => s.timepoint) });

  for (const entry of entrances) add(entry.id, entry.name, false);
  add('termini-entrance', 'Roma Termini · Galleria', false);
  for (const id of Object.keys(platforms) as Platform[])
    add(id, platformNames[id], true, { at: platformFoot(id), yaw: -1.06 });
  stops[index('fiumicino')].arrivalYaw = 1.6;
  for (const [from, ...to] of [
    ['termini-bus', 'termini', 'termini-metro'], ['termini', 'termini-metro', 'termini-bus'],
    ['termini-metro', 'termini', 'termini-bus'],
    ['termini-entrance', 'termini', 'termini-metro', 'termini-bus'],
    ...entrances.flatMap(e => [[e.id, e.to], [e.to, e.id]]),
  ]) stops[index(from)].links = to.map(index);

  function rail(kind: Mode, ids: Platform[], services: { times: number[]; headsign: string }[]) {
    const path = ids.map((id): Vec2 => [platforms[id][0], platforms[id][2]]);
    const calls = path.map(([, z]) => Math.abs(path[0][1] - z));
    const active = services.filter(t => t.times.at(-1)! >= 0);
    lines.push({ kind, path, calls, stops: ids.map(index), runs: active.map(r => r.times),
      headsigns: active.map(r => r.headsign), exact: ids.map(() => kind === 'express') });
  }
  rail('metro', ['colosseo', 'cavour', 'termini-metro'], runs(route('BN'), date));
  rail('metro', ['termini-metro', 'cavour', 'colosseo'], runs(route('BS'), date));
  for (const airport of [false, true]) {
    const services = dates.flatMap(i => expressDepartures(dateAt(date, i), airport).map(d => ({
      times: [i * day + d, i * day + d + 32 * 60], headsign: airport ? 'ROMA   TERMINI' : 'FIUMICINO   AEROPORTO',
    })));
    rail('express', airport ? ['fiumicino', 'termini'] : ['termini', 'fiumicino'], services);
  }
  const days = [0, 1, 2].map(offset => {
    const service = dateAt(date, offset);
    return `${service.slice(8)} ${service.slice(5, 7) === '12' ? 'Dec' : 'Jan'}`;
  });
  return { date, start, days, stops, lines };
}
