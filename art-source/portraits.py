"""Make a face-only colour-variation atlas. Inputs, licenses and hashes: ASSETS.md."""
import hashlib
import sys
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

sources = [
    ('1613f1ef3afca53094511d26620ed7cf1d2dedc29ed3d384d60bdebe250698ae',
     ['young_lightskinned_male_diffuse_Bronze.png', 'skin_male_african_middleage.png',
      'young_lightskinned_male_diffuse_Freckles.png', 'old_eurasian_male_diffuse.png']),
    ('7495ab99287053bd19ff1636114e64b608994d9f7437fea6cc75ea387f96dba9',
     ['young_eurasian_female_diffuse.png', 'middleage_eurasian_female_diffuse.png',
      'young_lightskinned_female_diffuse_freckles.png', 'old_eurasian_female_diffuse.png']),
]


def tile(image):
    # Millimetres in the original head rig, with the eyes at y=0. Fit the
    # common MakeHuman face UV landmarks without importing any of its meshes.
    p = (np.arange(256) + .5) / 256
    x, y = np.meshgrid((p - .5) * 160, 80 - p * 196)
    u = np.interp(y, [-116, -97, -62, -37, 0, 18, 80], [.949, .934, .907, .878, .838, .82, .762])
    v = .483175 + .00109 * x + .000000018 * x**3
    region = np.asarray(image.crop((1550, 834, 1952, 1282)).convert('RGB'), dtype=np.float32)
    rgb = np.stack([map_coordinates(c, [(1-v)*2048-834, u*2048-1550], order=1, mode='nearest')
                    for c in region.transpose(2, 0, 1)], axis=2)
    # Suppress the original complexion and remove the baked-in eye and
    # mouth apertures. Lids, irises, lips and nostrils are separate geometry.
    def blend(a, b, f):
        k = np.clip((f-a)/(b-a), 0, 1)
        return k*k*(3-2*k)

    weight = blend(80, 57, abs(x)) * blend(-112, -92, y) * blend(77, 50, y)
    for dx, dy, w, h in [(31, 0, 18, 8), (0, -64, 27, 21), (8, -38, 7, 5)]:
        weight *= blend(.68, 1.35, ((abs(x) - dx)/w)**2 + ((y - dy)/h)**2)
    log = np.log(np.maximum(24, rgb))
    overall = np.median(log[50:175, 44:212], axis=(0, 1))
    variation = log - overall
    pores = log - gaussian_filter(log, (3.5, 3.5, 0))
    signal = (1.55 * variation + 1.85 * pores) * weight[:, :, None]
    return Image.fromarray(np.clip(128 + 127 * signal, 12, 250).astype(np.uint8))


def main(female, male):
    atlas = Image.new('RGB', (1024, 512))
    for j, (path, (digest, names)) in enumerate(zip([male, female], sources)):
        with open(path, 'rb') as file:
            if hashlib.file_digest(file, 'sha256').hexdigest() != digest:
                raise ValueError('Expected skins01_cc0.zip then skins02_cc0.zip. See ASSETS.md.')
        with ZipFile(path) as pack:
            for i, name in enumerate(names):
                key, = [k for k in pack.namelist() if k.endswith('/' + name)]
                with Image.open(pack.open(key)) as image:
                    atlas.paste(tile(image), (i * 256, j * 256))
    out = Path(__file__).resolve().parents[1] / 'web/src/games/vatican/surfaces'
    atlas.save(out / 'portraits.webp', lossless=True, method=6)


if __name__ == '__main__':
    main(*sys.argv[1:])
