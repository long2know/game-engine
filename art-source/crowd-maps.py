"""Pack the maps referenced by the pinned GLBs. Called by crowd.mjs."""
from io import BytesIO
import json
from math import atan2, cos, hypot, pi, sin
from pathlib import Path
from struct import unpack_from
import sys
from zipfile import ZipFile

from PIL import Image, ImageFilter

out = Path(__file__).resolve().parents[1] / 'web/src/games/vatican/surfaces'
colour = Image.new('RGBA', (3840, 3840))
surface = Image.new('RGBA', (2688, 2688), (128, 128, 255, 176))
small = Image.new('RGBA', (3072, 3072))


def portrait(image):
    # Inverse of the head lookup in crowd-portrait.ts. Reserve more of the
    # same tile for the face without moving seams, brows or mouth corners.
    def axis(start, end):
        grid = []
        for i in range(65):
            lo, hi = 0., 1.
            for _ in range(18):
                x = (lo + hi) / 2
                t = max(0., min(1., (x - start) / (end - start)))
                if .39 * x + .61 * t*t*(3 - 2*t) < i/64:
                    lo = x
                else:
                    hi = x
            grid.append(2048 * (lo + hi) / 2)
        return grid

    if image.size != (2048, 2048):
        raise ValueError('Expected the pinned 2048 square head maps')
    x, y = axis(.291, .709), axis(.115, .565)
    mesh = []
    for j in range(64):
        for i in range(64):
            mesh.append(((32*i, 32*j, 32*i+32, 32*j+32),
                         (x[i], y[j], x[i], y[j+1], x[i+1], y[j+1], x[i+1], y[j])))
    return image.transform(image.size, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)


def put(atlas, image, tile):
    # Duplicate the edge pixels, so the first few mip levels never
    # bring a different garment's colour into an island.
    pitch = atlas.width // 6
    guard = pitch // 64
    extent = pitch - 2 * guard
    if tile % 3 == 1:
        image = portrait(image)
    image = image.resize((extent, extent), Image.Resampling.LANCZOS)
    if tile in (1, 31):
        # The two open-collar heads end directly on the edge of the
        # painted neck. Carry the last inside texels out into the UV gutter.
        for x in range(round(.287 * extent), round(.713 * extent)):
            u = abs((x + .5) / extent - .5)
            edge = .919 - .039 * u - .245 * u * u
            row = round(edge * extent)
            image.paste(image.crop((x, row-1, x+1, row)).resize((1, 1 + extent // 48)), (x, row))
    if atlas is small and tile % 3 == 1:
        image = image.filter(ImageFilter.UnsharpMask(.97, 81, 2))
    elif atlas is colour and tile % 3 != 2:
        image = image.filter(ImageFilter.UnsharpMask(1.01, 61 if tile % 3 else 21, 3))
    expanded = image.transform((pitch, pitch), Image.Transform.EXTENT,
                               (-guard, -guard, pitch-guard, pitch-guard))
    for start, edge in [(0, 0), (pitch-guard, extent-1)]:
        strip = image.crop((edge, 0, edge+1, extent))
        expanded.paste(strip.resize((guard, extent)), (start, guard))
    for start, edge in [(0, guard), (pitch-guard, pitch-guard-1)]:
        strip = expanded.crop((0, edge, pitch, edge+1))
        expanded.paste(strip.resize((pitch, guard)), (0, start))
    atlas.paste(expanded, (pitch * (tile % 6), pitch * (tile // 6)))


def iris(colour, tile):
    # Resample the clean lower arc in polar coordinates. Reflecting
    # scanlines would stretch the two studio lights into vertical stripes
    # through the pupil. Only the live lighting supplies reflections.
    pitch = surface.width // 6
    side = pitch // 4
    patch = Image.new('RGB', (side, side))
    pixels = colour.load()
    for y in range(side):
        for x in range(side):
            u, v = x + .5 - side / 2, y + .5 - side / 2
            a = atan2(v, u)
            r = min(34.5, hypot(u, v) * 35 / (side * .39))
            angle = pi / 2 + 1.014 * sin(2*a + .31 * sin(3*a) + .417*tile)
            sx, sy = 538.5 + r * cos(angle), 1910 + r * sin(angle)
            i, j = int(sx), int(sy)
            t, f = sx-i, sy-j
            rgb = tuple(round((1-f) * ((1-t)*pixels[i, j][c] + t*pixels[i+1, j][c])
                              + f * ((1-t)*pixels[i, j+1][c] + t*pixels[i+1, j+1][c])) for c in range(3))
            patch.putpixel((x, y), rgb)
    # Opacity cards have no normal map, so the unused tile can hold
    # this insert in both presets without another sampler.
    margin = (pitch - side) // 2
    x, y = pitch * (tile % 6), pitch * (tile // 6)
    surface.paste(patch, (x + margin, y + margin))
    # The compressed fringe of the head map gives each incisor only a
    # handful of pixels. Keep the oral island next to the iris inset.
    span = round(pitch * .33)
    mouth = colour.transform((span, span), Image.Transform.EXTENT, (0, 1433.6, 450.56, 1884.16),
                             Image.Resampling.BICUBIC)
    surface.paste(mouth, (x + round(.024 * pitch), y + round(.024 * pitch)))


def tailoring(body, tile):
    # Opacity maps have no roughness channel. Keep a magnified luminance
    # sample of each jacket front there, separate from the iris/mouth RGB.
    pitch = surface.width // 6
    # Match the half-open UV rectangle in crowd-material.ts.
    panel = body.convert('L').transform((pitch, pitch), Image.Transform.EXTENT,
                                        (672, 736, 1376, 1632), Image.Resampling.BICUBIC)
    # An opaque floor preserves the colour precision of the RGB inserts
    # through premultiplied canvas/image decoders.
    panel = panel.point(lambda v: 80 + 175 * v / 255)
    x, y = pitch * (tile % 6), pitch * (tile // 6)
    patch = surface.crop((x, y, x+pitch, y+pitch))
    patch.putalpha(panel)
    surface.paste(patch, (x, y))


def paint(blob, index):
    end = 20 + unpack_from('<I', blob, 12)[0]
    gltf = json.loads(blob[20:end])

    def image(slot):
        source = gltf['textures'][slot['index']]['extensions']['EXT_texture_webp']['source']
        view = gltf['bufferViews'][gltf['images'][source]['bufferView']]
        start = end + 8 + view.get('byteOffset', 0)
        return Image.open(BytesIO(blob[start:start + view['byteLength']]))

    body = None
    for material in gltf['materials']:
        layer = material['name'].split('_')[-1]
        tile = 3 * index + ['body', 'head', 'opacity'].index(layer)
        pbr = material['pbrMetallicRoughness']
        base = image(pbr['baseColorTexture']).convert('RGBA')
        put(colour, base, tile)
        # Filter each smaller island directly from the scan, not from
        # already sharpened texels in the larger atlas.
        put(small, base, tile)
        if layer == 'body':
            body = base
        if layer == 'head':
            iris(base, tile + 1)
        if layer != 'opacity':
            normal = image(material['normalTexture']).convert('RGB')
            rough = image(pbr['metallicRoughnessTexture']).getchannel('G')
            normal.putalpha(rough)
            put(surface, normal, tile)
    if body is None or body.size != (2048, 2048):
        raise ValueError('Expected the pinned 2048 square clothing maps')
    tailoring(body, 3 * index + 2)


with ZipFile(sys.argv[1]) as archive:
    for i, name in enumerate(sys.argv[2:]):
        paint(archive.read(name + '.high.glb'), i)

# Relative to the player's complexion. Keep the knuckle and nail colours
# on the steering mesh so it doesn't need a second skin sampler.
swatches = [colour.getpixel(tuple(round(u * colour.width / 65535) for u in xy))[:3] for xy in json.load(sys.stdin)]
reference = [sorted(row)[len(row)//2] for row in zip(*swatches)]
print(json.dumps([round(min(207, max(73, 128 * (x / base)**1.84)))
                  for rgb in swatches for x, base in zip(rgb, reference)]))
colour.save(out / 'citizens.webp', quality=94, method=6)
surface.save(out / 'citizens-detail.webp', quality=92, method=6)
small.save(out / 'citizens-low.webp', quality=96, method=6)
surface.resize((2304, 2304), Image.Resampling.LANCZOS).save(out / 'citizens-detail-low.webp', quality=93, method=6)
