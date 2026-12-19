"""Pack the maps referenced by the pinned GLBs. Called by crowd.mjs."""
from io import BytesIO
import json
from pathlib import Path
from struct import unpack_from
import sys
from zipfile import ZipFile

from PIL import Image

out = Path(__file__).resolve().parents[1] / 'web/src/games/vatican/surfaces'
colour = Image.new('RGBA', (3072, 3072))
surface = Image.new('RGBA', (1536, 1536), (128, 128, 255, 176))


def put(atlas, image, tile):
    # Duplicate the edge pixels, so the first few mip levels never
    # bring a different garment's colour into an island.
    pitch = atlas.width // 6
    guard = pitch // 64
    extent = pitch - 2 * guard
    image = image.resize((extent, extent), Image.Resampling.LANCZOS)
    expanded = image.transform((pitch, pitch), Image.Transform.EXTENT,
                               (-guard, -guard, pitch-guard, pitch-guard))
    for start, edge in [(0, 0), (pitch-guard, extent-1)]:
        strip = image.crop((edge, 0, edge+1, extent))
        expanded.paste(strip.resize((guard, extent)), (start, guard))
    for start, edge in [(0, guard), (pitch-guard, pitch-guard-1)]:
        strip = expanded.crop((0, edge, pitch, edge+1))
        expanded.paste(strip.resize((pitch, guard)), (0, start))
    atlas.paste(expanded, (pitch * (tile % 6), pitch * (tile // 6)))


def paint(blob, index):
    end = 20 + unpack_from('<I', blob, 12)[0]
    gltf = json.loads(blob[20:end])

    def image(slot):
        source = gltf['textures'][slot['index']]['extensions']['EXT_texture_webp']['source']
        view = gltf['bufferViews'][gltf['images'][source]['bufferView']]
        start = end + 8 + view.get('byteOffset', 0)
        return Image.open(BytesIO(blob[start:start + view['byteLength']]))

    for material in gltf['materials']:
        layer = material['name'].split('_')[-1]
        tile = 3 * index + ['body', 'head', 'opacity'].index(layer)
        pbr = material['pbrMetallicRoughness']
        put(colour, image(pbr['baseColorTexture']).convert('RGBA'), tile)
        if layer != 'opacity':
            normal = image(material['normalTexture']).convert('RGB')
            rough = image(pbr['metallicRoughnessTexture']).getchannel('G')
            normal.putalpha(rough)
            put(surface, normal, tile)


with ZipFile(sys.argv[1]) as archive:
    for i, name in enumerate(sys.argv[2:]):
        paint(archive.read(name + '.mid.glb'), i)
colour.save(out / 'citizens.webp', quality=91, method=6)
surface.save(out / 'citizens-detail.webp', quality=92, method=6)
colour.resize((1920, 1920), Image.Resampling.LANCZOS).save(out / 'citizens-low.webp', quality=89, method=6)
surface.resize((768, 768), Image.Resampling.LANCZOS).save(out / 'citizens-detail-low.webp', quality=89, method=6)
