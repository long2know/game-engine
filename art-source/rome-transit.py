"""Rebuild the offline ATAC timetable with Python 3.11+. See transit/ATAC.txt."""
import csv
import hashlib
import io
import json
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
archive = root / 'artifacts/transit/rome-20261215.zip'
output = root / 'web/src/games/vatican/rome/transit/atac.json'
sha256 = '6e51616d5c0bbbc93bd61b5081fe8f7460cf5f38a178ad4ffd1564375a823240'
lines = {'40': '40', 'MEB': 'B', 'MEB1': 'B1'}


def rows(feed, table, keys=None):
    # Filter the large stop_times and shapes tables by their first column.
    with io.TextIOWrapper(feed.open(table + '.txt'), encoding='utf-8-sig', newline='') as text:
        reader = csv.reader(text)
        fields = next(reader)
        for row in reader:
            if keys is None or row[0] in keys:
                yield dict(zip(fields, row, strict=True))


def seconds(clock):
    h, m, s = map(int, clock.split(':'))
    return h * 3600 + m * 60 + s


def position(row, prefix):
    # Match the obelisk-relative metres of art-source/rome.py.
    x = (float(row[prefix + '_lat']) - 41.90223) * 111080
    z = (float(row[prefix + '_lon']) - 12.45727) * 83000 + 179
    return round(x, 1), round(z, 1)


def path(pattern, stations, shape):
    # The platform and track can differ by several metres. Keep both, using
    # GTFS distance along the shape (not nearest lat/lon) to anchor each call.
    stops = []
    for key, distance, timepoint in pattern:
        index = min(range(len(shape)), key=lambda i: abs(shape[i][1] - distance))
        if abs(shape[index][1] - distance) > 1 or (stops and index <= stops[-1]['index']):
            raise ValueError(f'No ordered shape vertex for stop {key}')
        station = stations[key]
        x, z = position(station, 'stop')
        stops.append(dict(id=key, name=station['stop_name'], x=x, z=z, index=index, timepoint=timepoint))
    start = stops[0]['index']
    points = [p for _, _, p in shape[start:stops[-1]['index'] + 1]]
    for stop in stops:
        stop['index'] -= start
    return stops, points


def route(name, trips, calendar, stations, shapes):
    patterns = set()
    profiles = []
    schedule = defaultdict(list)
    for trip, calls in trips:
        patterns.add((trip['shape_id'], tuple((c['stop_id'], float(c['shape_dist_traveled']),
                                              c['timepoint'] == '1') for c in calls)))
        times = [seconds(c['departure_time']) for c in calls]
        if any(a >= b for a, b in zip(times, times[1:])) or any(
                c['arrival_time'] != c['departure_time'] for c in calls):
            raise ValueError(f'Unexpected stop times for {trip["trip_id"]}')
        profile = dict(line=lines[trip['route_id']], headsign=trip['trip_headsign'],
                       times=[t - times[0] for t in times])
        if profile not in profiles:
            profiles.append(profile)
        run = (times[0], profiles.index(profile))
        for day in calendar[trip['service_id']]:
            schedule[day].append(run)

    # B and B1 share exactly the same vertices on this section.
    paths = [path(pattern, stations, shapes[key]) for key, pattern in patterns]
    if not all(p == paths[0] for p in paths):
        raise ValueError(f'Multiple paths for {name}')
    stops, points = paths[0]
    days, dates = [], {}
    weekdays = [Counter() for _ in range(7)]
    for day, runs in sorted(schedule.items()):
        runs.sort()
        if runs not in days:
            days.append(runs)
        index = days.index(runs)
        dates[day.isoformat()] = index
        weekdays[day.isoweekday() % 7][index] += 1
    week = [counts.most_common(1)[0][0] for counts in weekdays]
    return dict(id=name, stops=stops, shape=points, profiles=profiles, days=days, calendar=dates, week=week)


def extract(feed):
    agency = next(r for r in rows(feed, 'agency') if r['agency_id'] == 'OP1')
    # This publication enumerates every active date; there is no calendar.txt.
    calendar = defaultdict(list)
    for r in rows(feed, 'calendar_dates'):
        if r['exception_type'] != '1':
            raise ValueError('Expected an additions-only calendar')
        calendar[r['service_id']].append(date.fromisoformat(r['date']))
    stations = {r['stop_id']: r for r in rows(feed, 'stops')}
    trips = {r['trip_id']: r for r in rows(feed, 'trips', lines)}
    shapes = {r['shape_id']: [] for r in trips.values()}
    for r in rows(feed, 'shapes', shapes):
        shapes[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_dist_traveled']),
                                      position(r, 'shape_pt')))
    for shape in shapes.values():
        shape.sort()
    calls = defaultdict(list)
    for r in rows(feed, 'stop_times', trips):
        calls[r['trip_id']].append(r)

    routes = {'40E': [], '40W': [], 'BN': [], 'BS': []}
    for key, trip in trips.items():
        stops = sorted(calls[key], key=lambda c: int(c['stop_sequence']))
        if trip['route_id'] == '40':
            # The express is one continuous loop with a timepoint at Sassia.
            split = next(i for i, c in enumerate(stops) if c['stop_id'] == '82181')
            routes['40W'].append((trip, stops[:split + 1]))
            routes['40E'].append((trip, stops[split:]))
        else:
            section = [c for c in stops if c['stop_id'] in {'BP10', 'BP11', 'BP12', 'BD11', 'BD12', 'BD13'}]
            routes['BN' if trip['direction_id'] == '0' else 'BS'].append((trip, section))
    return dict(credit='Roma Servizi per la Mobilità · ATAC GTFS 2026-12-14 · selected, projected and repacked. '
                       'https://romamobilita.it/sistemi-e-tecnologie/open-data/ '
                       'CC BY 3.0 (Transitland listing) https://creativecommons.org/licenses/by/3.0/ See ATAC.txt.',
                timezone=agency['agency_timezone'],
                routes=[route(name, runs, calendar, stations, shapes) for name, runs in routes.items()])


if __name__ == '__main__':
    with archive.open('rb') as source:
        if hashlib.file_digest(source, 'sha256').hexdigest() != sha256:
            raise ValueError('Expected the pinned GTFS snapshot; see transit/ATAC.txt')
    with ZipFile(archive) as feed:
        data = extract(feed)
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf-8')
