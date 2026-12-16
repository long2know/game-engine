"""Fit ATAC's stop/centreline samples to the two right-hand running lanes."""
import json
from math import hypot

from shapely import LineString, Point


def lanes(feed):
    routes = {r['id']: r for r in json.loads(feed.read_text())['routes']}
    east, west = routes['40E']['shape'], routes['40W']['shape']

    # Stop poles are sometimes in the pavement. Keep the bus on the road,
    # including at the two bridge abutments and the Piazza Venezia diversion.
    sassia, termini = (-174, 647), (-68, 3665)
    outbound = [sassia, (-210, 639), (-244, 631), (-272, 625), (-280, 625), (-279, 637),
                (-274, 749), (-271, 813), *east[15:20], *east[22:37], (-522, 1202), *east[39:53],
                (-667, 1736), *east[54:60], (-707, 1825), (-705, 1849), (-702, 1938),
                (-701, 1972), *east[65:71], (-802, 2079), (-790, 2128), *east[73:93],
                (-757, 2232), (-747, 2251), (-711, 2242), (-622, 2218),
                *east[98:102], (-603, 2324), *east[103:109], (-553, 2495),
                *east[110:126], *east[127:137], (-44, 3312), *east[138:156],
                (1, 3638), (-4, 3650), (-14, 3658), (-38, 3648), (-50, 3652), termini]
    inbound = [termini, *west[2:45], *west[45:48], (-37, 3310), *west[49:59],
               *west[60:74], (-552, 2495), *west[76:86], (-627, 2212),
               (-641, 2150), (-660, 2085), (-691, 1997), (-694, 1974),
               (-695.4, 1951), (-695.6, 1932), (-696, 1887), (-696, 1847),
               *west[97:99], (-685, 1803), *west[100:115],
               *west[116:143], (-199, 844), (-161, 805), (-78, 721), (-88, 705),
               (-124, 676), (-146, 659), sassia]

    def smooth(points):
        def toward(p, q, distance):
            dx, dz = q[0] - p[0], q[1] - p[1]
            t = min(.46, distance / hypot(dx, dz))
            return p[0] + t * dx, p[1] + t * dz

        yield points[0]
        for a, b, c in zip(points, points[1:], points[2:]):
            u, v = toward(b, a, 13), toward(b, c, 13)
            for i in range(7):
                t = i / 6
                yield tuple((1 - t)**2 * x + 2 * t * (1 - t) * y + t**2 * z for x, y, z in zip(u, b, v))
        yield points[-1]

    def fit(key, points):
        line = LineString(list(smooth(points))).simplify(.12)
        # Most of Corso Vittorio and Via Nazionale have one shared GTFS line.
        path = []
        for i, (x, z) in enumerate(line.coords):
            offset = (918 < z < 1730 or 2270 < z < 2483 or 2500 < z < 2580 or 2660 < z < 3374)
            if offset:
                a, b = line.coords[i - 1], line.coords[i + 1]
                dx, dz = b[0] - a[0], b[1] - a[1]
                shift = 1.72 / hypot(dx, dz)
                x, z = x - dz * shift, z + dx * shift
            path.append([round(x, 2), round(z, 2)])
        road = LineString(path)
        calls = [round(road.project(Point(s['x'], s['z'])), 2) for s in routes[key]['stops']]
        calls[0], calls[-1] = 0, round(road.length, 2)
        if any(b <= a for a, b in zip(calls, calls[1:])) or any(a == b for a, b in zip(path, path[1:])):
            raise ValueError(f'Invalid bus alignment for {key}')
        return dict(id=key, path=path, calls=calls)

    return [fit('40E', outbound), fit('40W', inbound)]
