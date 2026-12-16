"""Rebuild the offline Rome map. See ASSETS.md for the source files and licenses."""
import json
import math
import random
import sys
from pathlib import Path

import numpy as np
import osmium as osm
import rasterio
from PIL import Image, ImageDraw, ImageFilter
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter, map_coordinates
from shapely import LineString, Point, Polygon, STRtree, box, get_parts, orient_polygons, union_all
from shapely.affinity import rotate, translate

from busway import lanes as bus_lanes

out = Path(__file__).resolve().parents[1] / 'web/src/games/vatican/rome'
min_x, min_z, step = -2080, 288, 10
columns, rows = 281, 381
max_x, max_z = min_x + step * (columns - 1), min_z + step * (rows - 1)


def xy(lat, lon):
    return ((lat - 41.90223) * 111080, (lon - 12.45727) * 83000 + 179)


def records(source):
    keys = ['building', 'highway', 'landuse', 'leisure', 'natural', 'amenity']
    kinds = osm.osm.AREA | osm.osm.WAY | osm.osm.NODE
    areas = osm.FileProcessor(source).with_areas(osm.filter.KeyFilter(*keys)).with_filter(
        osm.filter.EntityFilter(kinds)).with_filter(osm.filter.KeyFilter(*keys))
    for item in areas:
        if item.is_node() and item.tags.get('natural') != 'tree':
            continue
        if item.is_area() and item.from_way():
            continue
        rings = item.outer_rings() if item.is_area() else [[item] if item.is_node() else item.nodes]
        for ring in rings:
            if not len(ring) or not ring[0].location.valid():
                continue
            p = ring[0]
            if 41.881 < p.lat < 41.913 and 12.455 < p.lon < 12.507:
                yield dict(item.tags), [xy(q.lat, q.lon) for q in ring if q.location.valid()]


def rect(x, z, a, b, w, d, turn):
    return translate(rotate(box(a, b, a + w, b + d), -turn, (0, 0), use_radians=True), x, z)


def compact(points):
    return [[round(x, 1), round(z, 1)] for x, z in points]


def flat(points):
    return [v for p in compact(points) for v in p]


# The two masonry quays follow the OSM embankments. Endpoints at each
# crossing are shared with the bridge decks, not rounded independently.
def portal(x, z):
    return [113 + x * math.cos(.063) + z * math.sin(.063), 932 - x * math.sin(.063) + z * math.cos(.063)]


banks = [
    [[590, 1645], [280, 1526], [204, 1480], [101, 1335], [52, 1178], [34, 1040],
     portal(-91, 16), portal(-91, -16), [10, 852], [-21, 799], [-48, 761], [-82, 726],
     [-119, 692], [-176, 657], [-240, 640], [-279, 637], [-295, 636], [-346, 646], [-389, 660],
     [-498, 720], [-657, 813], [-720, 863], [-783, 926], [-1117, 1242], [-1213, 1343],
     [-1256, 1412], [-1285, 1496], [-1301, 1594], [-1315, 1715], [-1343, 1843], [-1462, 1939],
     [-1539, 1973], [-1652, 1968], [-1756, 1915], [-1917, 1779], [-2060, 1650]],
    [[590, 1783], [273, 1632], [179, 1594], [130, 1562], [69, 1497], [4, 1384],
     [-46, 1259], [-74, 1156], [-92, 1061], portal(-226, 16), portal(-226, -16),
     [-119, 883], [-138, 837], [-160, 805], [-205, 765], [-263, 748], [-274, 749], [-328, 755],
     [-452, 815], [-593, 891], [-656, 948], [-874, 1150], [-1056, 1332], [-1132, 1412],
     [-1163, 1469], [-1177, 1523], [-1177, 1604], [-1161, 1822], [-1177, 1879], [-1216, 1944],
     [-1327, 2033], [-1441, 2080], [-1610, 2082], [-1729, 2045], [-1887, 1942], [-2060, 1785]],
]
river = Polygon(banks[0] + banks[1][::-1])
border = [[34, 288], [34, 300], [92, 307], [96, 349], [221, 351], [217, 609],
          [205, 720], [320, 913], [236, 1111], [126, 1174], [34, 1282], [112, 1503],
          [139, 1764], [115, 2250], [42, 2555], [-120, 2780], [202, 3330], [165, 3750],
          [-204, 3930], [-515, 3650], [-822, 3460],
          [-875, 3124], [-1100, 3397], [-1462, 3425], [-1689, 3303], [-1819, 2935],
          [-1792, 2584], [-1589, 2277], [-1377, 2067], [-1090, 1697], [-1122, 1394],
          [-921, 1071], [-619, 805], [-304, 657], [-239, 451], [-118, 362], [-87, 309],
          [-34, 300], [-34, 288]]
district = Polygon(border)

# Clear the footprints replaced by measured, hand-built monuments and the
# approaches retained from the original St. Peter's Square reconstruction.
reserved = [
    box(-84, 205, 84, 367), rect(113, 932, -89, -106, 194, 214, .063),
    rect(-364, 1492, -124, -26, 249, 52, .062), rect(-364, 1492, -35, -70, 70, 47, .062),
    rect(-407, 1802, -35, -29, 89, 58, .075), rect(-407, 1802, 47, -20, 54, 40, .075),
    rect(-130, 2336, -25, -10, 50, 39, -1.22), rect(-835, 2315, -71, -80, 167, 165, .267),
    Polygon([(-929, 2320), (-820, 2459), (-1188, 2962), (-1413, 2978), (-1413, 2448), (-1085, 2294)]),
    box(-1688, 2490, -1398, 2866), box(-1500, 2850, -1240, 3013),
    rect(-1331, 3092, -91, -112, 182, 224, -.243),
]


def relief(path):
    x, z = np.meshgrid(min_x + step * np.arange(columns), min_z + step * np.arange(rows))
    # TINITALY uses a single UTM zone, including for Rome east of the zone boundary.
    with rasterio.open(path) as source:
        east, north = transform('EPSG:4326', source.crs, (12.45727 + (z.ravel() - 179) / 83000).tolist(),
                                (41.90223 + x.ravel() / 111080).tolist())
        col, row = (~source.transform) * (np.array(east), np.array(north))
        samples = map_coordinates(source.read(1), [row - .5, col - .5], order=1, cval=np.nan)
        if not np.isfinite(samples).all() or samples.min() < 0:
            raise ValueError('The source DEM does not cover the Rome walk')
    # Tie the surveyed slopes to the authored 17 m local datum. Leave the
    # shared pavement, bridge decks and level monument footprints undisturbed.
    heights = gaussian_filter(samples.reshape(x.shape).astype(float), 1.3) - 17
    for a, b, c, d, h, feather in [(-112, 270, 122, 797, 0, 200),
                                   (-218, 677, 251, 1076, 0, 145),
                                   (-291, 622, -258, 769, 0, 49),
                                   (-518, 1420, -204, 1568, -1.5, 68),
                                   (-468, 1738, -285, 1860, -1.5, 72),
                                   (-183, 2280, -77, 2402, 5, 118),
                                   (-1700, 2270, -885, 2947, 4, 167),
                                   (-1491, 2830, -1206, 3240, 4, 130),
                                   (-944, 2180, -690, 2436, 4, 134)]:
        dx = np.maximum(0, np.maximum(a - x, x - c))
        dz = np.maximum(0, np.maximum(b - z, z - d))
        f = np.minimum(1, np.hypot(dx, dz) / feather)
        heights = h + (heights - h) * f * f * (3 - 2 * f)
    riverbed = Image.new('L', (columns, rows))
    ImageDraw.Draw(riverbed).polygon([((u - min_x) / step, (v - min_z) / step)
                                     for u, v in river.buffer(38).exterior.coords], 255)
    quays = np.array(riverbed.filter(ImageFilter.GaussianBlur(3))) / 255
    heights *= np.minimum(1, (1 - quays) * 1.5)
    return dict(minX=min_x, minZ=min_z, spacing=step, columns=columns,
                heights=np.round(heights, 2).ravel().tolist())


def skylight(terrain, blocks):
    # A cosine-weighted sky integral at pedestrian height. Keep ground level
    # and the sun-facing part of the horizon so tall walls can recover daylight.
    w, h = (max_z - min_z) // 2, (max_x - min_x) // 2
    roofs = Image.new('L', (w, h))
    draw = ImageDraw.Draw(roofs)
    for height, *ring in blocks:
        draw.polygon([((z - min_z) / 2, (x - min_x) / 2) for x, z in zip(ring[::2], ring[1::2])], round(height))
    for side in (-1, 1):
        draw.line([((z - min_z) / 2, (side * 25 + max(0, z - 324) * .042 - min_x) / 2)
                   for z in (300, 324, 740)], 18, 5)
    grid = np.array(terrain['heights'], dtype=np.float32).reshape(rows, columns)
    z, x = np.meshgrid((np.arange(w) + .5) / 5, (np.arange(h) + .5) / 5)
    base = map_coordinates(grid, [z, x], order=1)
    surface = np.pad(base + np.asarray(roofs), 32, mode='edge')
    shade = np.zeros_like(base)
    warm = np.zeros_like(base)
    for a in np.arange(16) * math.tau / 16:
        horizon = np.zeros_like(base)
        for n in (2, 3, 5, 7, 10, 14, 19, 25, 32):
            u, v = 32 + round(n * math.cos(a)), 32 + round(n * math.sin(a))
            slope = (surface[u:u+h, v:v+w] - base - 1.6) / (2 * n)
            np.maximum(horizon, slope, out=horizon)
        blocked = 1 - 1 / (1 + horizon**2)
        shade += blocked / 16
        warm += blocked * max(0, .817 * math.cos(a) - .576 * math.sin(a)) / 5.1
    data = np.stack([gaussian_filter(shade, .91), (base + 18) / 96, gaussian_filter(warm, 1.38)], axis=2)
    Image.fromarray(np.rint(np.clip(data, 0, 1) * 255).astype(np.uint8)).save(
        out / 'skylight.webp', lossless=True, method=6)


def generate(items, height_source):
    rng = random.Random(753)
    w, h = 4608, 3392
    sx, sz = w / (max_z - min_z), h / (max_x - min_x)

    def path(points):
        return [(round((z - min_z) * sx), round((x - min_x) * sz)) for x, z in points]

    grass = Image.new('L', (w, h))
    # Draw the centreline buffers above the mask resolution so the boundary
    # between asphalt and setts doesn't turn into metre-wide stair steps.
    scale = 3
    roads = Image.new('L', (w * scale, h * scale))
    shade = Image.new('L', (w, h), 246)
    garden, asphalt, ao = (ImageDraw.Draw(im) for im in [grass, roads, shade])
    buffered = district.buffer(320)
    widths = {'primary': 11, 'primary_link': 7, 'secondary': 9, 'tertiary': 7,
              'unclassified': 6, 'residential': 4.7, 'living_street': 3, 'service': 3.5, 'pedestrian': 4.6}
    blocks, named, lanes, trees, roadlines = [], [], [], [], []
    for t, ps in items:
        if len(ps) == 1:
            if t.get('natural') == 'tree' and buffered.contains(Point(ps[0])):
                trees.append(ps[0])
            continue
        if len(ps) < 2 or not buffered.intersects(LineString(ps)):
            continue
        if len(ps) >= 4 and ps[0] == ps[-1]:
            if t.get('leisure') in ('park', 'garden') or t.get('landuse') in ('grass', 'forest', 'meadow'):
                garden.polygon(path(ps), 228)
            if t.get('building') and t['building'] not in ['roof', 'ruins', 'bridge', 'no', 'construction']:
                p = Polygon(ps).buffer(0)
                if 22 < p.area < 82000:
                    try:
                        height = float(t.get('height', '0').split(' ')[0]) or float(t.get('building:levels', 0)) * 3.71
                    except ValueError:
                        height = 0
                    if not height:
                        height = (26 if t['building'] == 'church' else 18) + rng.uniform(-3.2, 3.8)
                    blocks.append((p, height))
        kind, name = t.get('highway'), t.get('name')
        if not name or kind not in widths or t.get('tunnel') == 'yes' or t.get('area') == 'yes' or t.get('access') == 'private':
            continue
        line = LineString(ps).simplify(.45)
        if line.length < 2:
            continue
        width = widths[kind]
        roadlines.append((line, width, kind, name))
        if district.intersects(line):
            if line.length > 6:
                named.append([name, *flat(line.coords)])
            lanes.append(line.buffer(min(width * .39, 3.25), quad_segs=2))

    # Keep the actual street network open even where mapped overhangs and
    # covered walkways would otherwise seal a passage at ground level.
    busways = bus_lanes(out / 'transit/atac.json')
    bus_roads = [LineString(route['path']) for route in busways]
    bays = [line.interpolate(d).buffer(6.3) for line, route in zip(bus_roads, busways) for d in route['calls']]
    clearance = union_all([*reserved, river, *lanes, *bays, *(line.buffer(3.35) for line in bus_roads),
                           Point(-800, 3223).buffer(8), Point(-1220, 3023).buffer(8)])
    outlines = union_all([p for p, height in blocks]).buffer(.49, join_style='mitre').buffer(-.49, join_style='mitre')
    polygons = [Polygon(p.exterior) for p in get_parts(outlines) if p.geom_type == 'Polygon']
    buildings = union_all(polygons).difference(clearance).intersection(box(min_x, min_z, max_x, max_z))
    index = STRtree([p for p, h in blocks])
    packed = []
    for p in get_parts(buildings):
        if p.geom_type != 'Polygon' or p.area < 31:
            continue
        p = orient_polygons(p.simplify(.63 if p.intersects(district) else 2.9))
        sample = p.representative_point()
        height = max(4, min(38, blocks[index.nearest(sample)][1]))
        ring = list(p.exterior.coords)[:-1]
        packed.append([round(height, 1), *flat(ring)])
        ao.polygon(path(ring), 83)
    packed.sort(key=lambda entry: (entry[1], entry[2]))
    garden.polygon(path([(-1281, 2351), (-1081, 2267), (-921, 2346), (-954, 2522), (-1260, 2944),
                         (-1633, 2772), (-1691, 2532)]), 214)
    garden.polygon(path([(-1564, 3064), (-1472, 3205), (-1536, 3325), (-1752, 3104)]), 248)
    garden.polygon(path([(-742, 2513), (-681, 2455), (-810, 2395), (-1100, 2762), (-1011, 2769)]), 171)
    for line, width, kind, name in roadlines:
        pts = path(line.coords)
        lane = [(round((z - min_z) * sx * scale), round((x - min_x) * sz * scale)) for x, z in line.coords]
        if name == 'Via dei Fori Imperiali':
            asphalt.line(lane, 197, width=round(14 * sx * scale), joint='curve')
            garden.line(pts, 0, width=round(26 * sx), joint='curve')
        elif kind not in ('pedestrian', 'service', 'living_street') and name not in ('Piazza Navona', 'Piazza della Rotonda'):
            asphalt.line(lane, 211 if width >= 6 else 97, width=round(width * sx * scale), joint='curve')
        garden.line(pts, 0, width=round((width + 3) * sx), joint='curve')
    for line in bus_roads:
        asphalt.line([(round((z - min_z) * sx * scale), round((x - min_x) * sz * scale))
                      for x, z in line.coords], 207, width=round(5.8 * sx * scale), joint='curve')
        garden.line(path(line.coords), 0, width=round(7 * sx), joint='curve')
    # The avenue has separate mapped carriageways. Retain the cobbled apron
    # at the square and the narrower stone margins outside the through lanes.
    asphalt.line([(round((z - min_z) * sx * scale), round((max(0, z - 324) * .042 - min_x) * sz * scale))
                  for z in (321, 324, 752)], 202, width=round(9.35 * sx * scale))
    for bank in banks:
        garden.line(path(bank), 0, width=round(31 * sx))
    garden.line(path([(-1300, 2970), (-1385, 2951), (-1459, 2934), (-1461, 2850)]), 0, width=round(24 * sx))
    garden.polygon(path(rect(-1331, 3092, -101, -169, 189, 280, -.243).exterior.coords), 0)
    garden.polygon(path([(-1355, 2980), (-1371, 2817), (-1448, 2871), (-1423, 3030)]), 0)
    ao.polygon(path(river.exterior.coords), 0)
    occlusion = shade.filter(ImageFilter.GaussianBlur(2.6))
    ImageDraw.Draw(occlusion).polygon(path(river.buffer(-.8).exterior.coords), 0)
    mask = Image.merge('RGB', [occlusion, grass, roads.resize((w, h), Image.Resampling.BILINEAR)])
    mask.save(out / 'ground.webp', lossless=True, method=6)
    terrain = relief(height_source)
    skylight(terrain, packed)
    grove = []
    for x, z in trees:
        p = Point(x, z)
        if not district.contains(p) or clearance.contains(p) or buildings.contains(p):
            continue
        if any((x - a) ** 2 + (z - b) ** 2 < 34 for a, b in grove):
            continue
        grove.append([x, z])
    town = dict(credit='© OpenStreetMap contributors, ODbL 1.0 https://www.openstreetmap.org/copyright',
                elevation='Tarquini et al. (2023), INGV TINITALY 1.1 https://doi.org/10.13127/tinitaly/1.1 '
                          'CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ Reprojected and locally levelled.',
                terrain=terrain, blocks=packed, roads=sorted(named), trees=compact(grove), busways=busways,
                banks=[compact(b) for b in banks],
                border=[compact(p.coords) for p in get_parts(LineString(border).difference(river))])
    (out / 'streets.json').write_text(json.dumps(town, separators=(',', ':'), ensure_ascii=False) + '\n')
    print(len(packed), 'blocks,', sum((len(p)-1)//2 for p in packed), 'edges,', len(named), 'streets,', len(grove), 'trees')


if __name__ == '__main__':
    generate(records(sys.argv[1]), sys.argv[2])
