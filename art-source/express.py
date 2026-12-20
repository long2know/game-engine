"""Unroll the Roma Termini to Fiumicino window views. Sources and licenses: ASSETS.md."""
import json
import math
import sys
from pathlib import Path

import numpy as np
import osmium as osm
import rasterio
from PIL import Image, ImageDraw, ImageFilter
from rasterio.warp import transform
from scipy.ndimage import distance_transform_edt, gaussian_filter1d, map_coordinates
from shapely import LineString, Point, Polygon, prepare
from shapely.ops import substring

out = Path(__file__).resolve().parents[1] / 'web/src/games/vatican/rome/transit'
length = 32000


def xy(node):
    return (node.lon - 12.45727) * 83000, (node.lat - 41.90223) * 111080


def alignment(source):
    members = {r.id: [(m.ref, m.type, m.role) for m in r.members]
               for r in osm.FileProcessor(source, osm.osm.RELATION).with_filter(osm.filter.IdFilter([392946, 11856]))}
    track = [ref for ref, kind, _ in members[392946] if kind == 'w']
    ends = [ref for ref, kind, role in members[392946] if kind == 'n' and role == 'stop']
    fl1 = [ref for ref, kind, role in members[11856] if kind == 'n' and role == 'stop']
    nodes = {n.id: (n.tags['name'], Point(xy(n))) for n in osm.FileProcessor(source, osm.osm.NODE)
             .with_filter(osm.filter.IdFilter(ends + fl1))}
    ways = {w.id: [xy(n) for n in w.nodes] for w in osm.FileProcessor(source).with_locations()
            .with_filter(osm.filter.EntityFilter(osm.osm.WAY)).with_filter(osm.filter.IdFilter(track))}
    start, end = [nodes[key][1] for key in ends]
    path = []
    for key in track:
        points = ways[key]
        if not path:
            if start.distance(Point(points[0])) > start.distance(Point(points[-1])):
                points.reverse()
            path.extend(points)
        else:
            if path[-1] == points[-1]:
                points.reverse()
            if path[-1] != points[0]:
                raise ValueError(f'Disconnected Leonardo Express way {key}')
            path.extend(points[1:])
    line = LineString(path)
    route = substring(line, line.project(start), line.project(end))
    stops = [dict(name=name, m=round(length * route.project(p) / route.length))
             for name, p in (nodes[i] for i in reversed(fl1)) if p != end and route.distance(p) < 80]
    if len(stops) != 9 or not 31500 < route.length < 31800:
        raise ValueError('Expected the nine shared FL1 stations and the Termini to airport alignment')
    return route, stops


def sections(route, metres, offsets):
    # X points right when facing Fiumicino. Smooth the tangent at way joins.
    d = np.clip(metres, 0, length) * route.length / length
    pts = np.array(route.coords)
    chain = np.r_[0, np.hypot(*np.diff(pts, axis=0).T).cumsum()]

    def along(s):
        return np.array([np.interp(s, chain, axis) for axis in pts.T])

    dx, dy = along(d + 36) - along(d - 36)
    return along(d)[:, :, None] + np.array([dy, -dx])[:, :, None] / np.hypot(dx, dy)[:, None] * offsets


def elevation(dem, x, y):
    with rasterio.open(dem) as grid:
        east, north = transform('EPSG:4326', grid.crs, 12.45727 + x.ravel() / 83000, 41.90223 + y.ravel() / 111080)
        col, row = (~grid.transform) @ (np.array(east), np.array(north))
        h = map_coordinates(grid.read(1), [row - .5, col - .5], order=1, cval=np.nan)
        if not np.isfinite(h).all() or h.min() <= -100:
            raise ValueError('Incomplete TINITALY coverage')
    return h.reshape(x.shape)


def relief(route, dem):
    # Metres at the track, progressively coarser on the horizon. Keep signed
    # decimetres relative to a smoothed rail datum, not absolute train grades.
    step = 32
    u = [20, 40, 68, 104, 152, 216, 300, 404, 528, 700, 1030, 1560]
    radii = [-x for x in reversed(u)] + [0] + u
    h = elevation(dem, *sections(route, np.arange(0, length + 1, step), radii))
    datum = gaussian_filter1d(h[:, len(u)], 4)
    for j, x in enumerate(radii):
        h[:, j] = gaussian_filter1d(h[:, j], .85 + abs(x) / 360)
    heights = np.rint(10 * (h - datum[:, None])).astype(int)
    return dict(step=step, offsets=radii, heights=heights.tolist())


def records(source, route):
    strip = route.buffer(625)
    prepare(strip)
    select = osm.filter.KeyFilter('landuse', 'building', 'natural', 'highway', 'leisure', 'aeroway')
    for w in osm.FileProcessor(source).with_locations().with_filter(osm.filter.EntityFilter(osm.osm.WAY)).with_filter(select):
        if len(w.nodes) < 2:
            continue
        p = w.nodes[0]
        if not p.location.valid() or not 41.77 < p.lat < 41.92 or not 12.23 < p.lon < 12.55:
            continue
        points = [xy(n) for n in w.nodes if n.location.valid()]
        if len(points) > 1 and strip.intersects(LineString(points)):
            yield w.id, dict(w.tags), points


def project(route, pt):
    d = route.project(pt)
    a, b = route.interpolate(max(0, d - 8)), route.interpolate(d + 8)
    t = math.atan2(b.y - a.y, b.x - a.x)
    side = (pt.x - a.x) * math.sin(t) - (pt.y - a.y) * math.cos(t)
    return round(d * length / route.length), round(side), t


def lots(route, buildings):
    # Simplify busy Roman blocks to a few representative frontages. Preserve
    # each selected footprint's side, chainage and street angle. Leave sight
    # lines open at river crossings, overpasses and the two authored stations.
    candidates = []
    for key, tags, points in buildings:
        use = tags['building']
        if use in ('roof', 'no', 'construction', 'carport', 'garage', 'train_station', 'station', 'gasometer'):
            continue
        shape = Polygon(points)
        if shape.area < 74:
            continue
        m, x, tangent = project(route, shape.centroid)
        if not 125 < m < 31830 or abs(x) > 445:
            continue
        edges = list(shape.minimum_rotated_rectangle.exterior.coords)
        angle = math.atan2(edges[1][1] - edges[0][1], edges[1][0] - edges[0][0]) - tangent
        angle = (angle + math.pi / 4) % (math.pi / 2) - math.pi / 4
        direction = tangent + angle
        size = np.ptp(np.dot(points, [[math.cos(direction), -math.sin(direction)],
                                      [math.sin(direction), math.cos(direction)]]), axis=0)
        if min(size) < 6:
            continue
        rural = 5040 < m < 5900 or 12800 < m < 14200 or 15900 < m < 17500 or 19000 < m < 22400 \
            or 23100 < m < 24500 or 28100 < m < 30200
        if m > 30150 and (x > 0 or m > 31400):
            kind = 'terminal'
        elif use in ('industrial', 'warehouse', 'retail', 'hangar', 'commercial') or \
                (rural or 22500 < m < 26000 or m > 30150) and max(size) > 38:
            kind = 'shed'
        elif rural and use not in ('office', 'apartments') and max(size) < 29:
            kind = 'casale'
        else:
            kind = 'palazzo'
        bounds = {'terminal': (93, 52), 'shed': (64, 36), 'casale': (22, 14), 'palazzo': (43, 25)}
        w, d = [max(9, min(round(v), limit)) for v, limit in zip(size, bounds[kind])]
        levels = tags.get('building:levels', '')
        default = {'terminal': 13 + key % 11, 'shed': 7 + key % 6, 'casale': 6 + key % 4,
                   'palazzo': (14 if m < 12800 or 26000 < m < 27800 else 8) + key % 12}
        h = round(3.18 * float(levels) + 1) if levels.replace('.', '', 1).isdigit() else default[kind]
        h = max(6, min(34, h))
        if kind == 'palazzo' and (26000 < m < 27950 or 16800 < m < 18800 or use == 'office'):
            kind = 'residence'
        candidates.append((kind, m, x, w, d, h, round(math.degrees(angle))))
    # The south-side Fiera halls read as a group, not a single enormous
    # commercial outline. Bring them and a few farm courts into the view.
    chosen = [('fair', 24689 + i * 84, -309 + i * 9, 67, 80, 17, -6) for i in range(8)]
    chosen += [('casale', m, x, w, 13, h, a) for m, x, w, h, a in [
        (13202, 124, 22, 9, 16), (16660, 138, 23, 8, -17), (19758, -94, 21, 9, 12),
        (20735, 81, 23, 9, -13), (21520, -82, 19, 8, -9), (23738, 104, 24, 9, -14),
        (28802, -154, 22, 9, 18), (29764, -99, 21, 8, -21)]]
    blocks = {}
    for kind, m, x, w, d, h, a in chosen + sorted(candidates, key=lambda b: abs(b[2]) - b[3] / 2):
        tile = m // 96
        dx = .5 * (abs(math.sin(math.radians(a))) * w + d)
        dz = .5 * (abs(math.sin(math.radians(a))) * d + w)
        if abs(x) - dx < (51 if m < 1540 else 21) or abs(m - 8147 - .21 * x) < dz + 77 \
                or any(abs(m - bridge) < dz + 19 for bridge in flyovers) and abs(x) < 205:
            continue
        if len(blocks.get(tile, [])) >= 26:
            continue
        if any(abs(x - u) < dx + r + 2 and abs(m - v) < dz + s + 2
               for j in range(tile - 1, tile + 2) for u, v, r, s in blocks.get(j, [])):
            continue
        blocks.setdefault(tile, []).append((x, m, dx, dz))
        yield [m, x, w, h, d, a, kind]


# Rounded positions of the principal road decks (the two GRA carriageways
# and the airport interchange each read as one crossing from the train).
flyovers = [1881, 3810, 6048, 13023, 18875, 22611, 24615, 26872, 28036]


def courts(data, plots, start):
    # Fit paths to the simplified doors, not to the original outline that
    # has been replaced. Keep a soft contact mask at each foundation.
    image = Image.fromarray(data)
    draw = ImageDraw.Draw(image)
    shade = Image.new('L', image.size, 255)
    pen = ImageDraw.Draw(shade)
    distance, nearest = distance_transform_edt(data[:, :, 0] < 243, sampling=(4, 2), return_indices=True)
    for m, x, w, _, d, a, kind in plots:
        if m < start - 144 or m > start + 8144:
            continue
        yaw = math.radians(a) - math.copysign(math.pi / 2, x)
        c, s = math.cos(yaw), math.sin(yaw)

        def point(u, v):
            return (round(255.5 + (x + c * u + s * v) / 2), round(15.5 + (m - start + s * u - c * v) / 4))

        farm = kind == 'casale'
        paving = (107, 158, 18) if farm else (207, 116, 5)
        yard = [(u * (w / 2 + 2), v * (d / 2 + (5 if v == 1 else 2))) for u, v in
                [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
        draw.polygon([point(u, v) for u, v in yard], fill=paving)
        pen.polygon([point(u * w / 2, v * d / 2) for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]], fill=66)
        i, j = point(0, d / 2 + 1)
        if 0 <= j < data.shape[0] and 0 <= i < data.shape[1] and distance[j, i] < (91 if farm else 48):
            v, u = nearest[:, j, i]
            draw.line([(i, j), (int(u), int(v))], fill=paving if farm else (244, 115, 0), width=2)
    image.putalpha(shade.filter(ImageFilter.GaussianBlur(.91)))
    return np.asarray(image)


def land(route, source):
    # R: sealed ground, G: field mix, B: woody cover. Work in map space
    # first so fields, roads and tree lines continue around bends together.
    x0, y0, x1, y1 = route.buffer(690).bounds
    atlas = Image.new('RGB', (math.ceil((x1 - x0) / 2), math.ceil((y1 - y0) / 2)))
    draw = ImageDraw.Draw(atlas)
    palette = {
        'residential': (161, 96, 41), 'industrial': (213, 118, 21), 'commercial': (201, 94, 27),
        'retail': (203, 141, 24), 'railway': (209, 123, 5), 'grass': (0, 79, 48),
        'meadow': (0, 127, 28), 'park': (0, 87, 144), 'forest': (0, 25, 252),
        'scrub': (0, 96, 166), 'wood': (0, 45, 240), 'orchard': (0, 61, 144),
        'apron': (228, 113, 4), 'water': (0, 38, 119),
    }
    roads, areas, buildings = [], [], []
    for key, tags, points in records(source, route):
        if 'building' in tags and len(points) > 3:
            buildings.append((key, tags, points))
            continue
        road = tags.get('highway')
        pts = [((x - x0) / 2, (y - y0) / 2) for x, y in points]
        if road in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'track'):
            if 'tunnel' not in tags and 'bridge' not in tags:
                roads.append((pts, 6 if road in ('motorway', 'trunk') else 2 if road in ('track', 'service') else 4))
            continue
        kind = next((tags[k] for k in ('natural', 'leisure', 'landuse', 'aeroway') if k in tags), None)
        if kind == 'tree_row':
            draw.line(pts, (0, 73, 244), 4)
        if len(pts) > 3 and (kind in palette or kind == 'farmland'):
            areas.append((Polygon(points).area, pts, kind, key))
    for _, pts, kind, key in sorted(areas, reverse=True):
        if kind == 'farmland':
            draw.polygon(pts, (0, 40 + key * 47 % 213, 14), (0, 77, 165), 2)
        else:
            draw.polygon(pts, palette[kind])
    for pts, width in roads:
        draw.line(pts, (252, 122, 0), width)
    # Pack four 8 km strips with overlapping ends for filtered mip levels.
    # Split unclassified farmland into smaller, oblique cultivation strips.
    grid = np.asarray(atlas)
    plots = sorted(lots(route, buildings))
    result = []
    for index in range(4):
        m = np.arange(-62, 8064, 4) + index * 8000
        x = np.arange(-511, 512, 2)
        u, v = sections(route, m, x)
        data = grid[np.rint((v - y0) / 2).astype(int), np.rint((u - x0) / 2).astype(int)]
        urban = (m < 5050) | ((m > 6310) & (m < 12400)) | ((m > 26000) & (m < 27900)) | (m > 30900)
        left = (m[:, None] - .26 * x + 11 * np.sin(x / 80)) / 153
        across = (x + .19 * m[:, None] + 6 * np.sin(m[:, None] / 243)) / 92
        crop = 39 + (np.floor(left) * 71 + np.floor(across) * 101) % 204
        edge = (abs(left - np.rint(left)) < .013) | (abs(across - np.rint(across)) < .021)
        fill = np.stack([np.where(urban[:, None], 132, np.zeros_like(crop)), np.where(urban[:, None], 96, crop),
                         np.where(urban[:, None], 69, np.where(edge, 161, 20))], axis=2)
        data = np.where(data.any(axis=2, keepdims=True), data, fill).astype('uint8')
        result.append(courts(data, plots, index * 8000))
    Image.fromarray(np.concatenate(result, axis=1)).save(out / 'express.webp', lossless=True, method=6)
    return plots


if __name__ == '__main__':
    source, dem = sys.argv[1:]
    route, stops = alignment(source)
    data = dict(stops=stops, flyovers=flyovers, terrain=relief(route, dem), lots=land(route, source))
    (out / 'express.json').write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n')
