"""Bake a face-only colour atlas and fit the adult head surfaces to the walking rig."""
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

out = Path(__file__).resolve().parents[1] / 'web/src/games/vatican'

sources = [
    ('1613f1ef3afca53094511d26620ed7cf1d2dedc29ed3d384d60bdebe250698ae',
     ['young_lightskinned_male_diffuse_Bronze.png', 'skin_male_african_middleage.png',
      'young_lightskinned_male_diffuse_Freckles.png', 'old_eurasian_male_diffuse.png']),
    ('7495ab99287053bd19ff1636114e64b608994d9f7437fea6cc75ea387f96dba9',
     ['young_eurasian_female_diffuse.png', 'middleage_eurasian_female_diffuse.png',
      'young_lightskinned_female_diffuse_freckles.png', 'old_eurasian_female_diffuse.png']),
]


def blend(a, b, f):
    k = np.clip((f-a)/(b-a), 0, 1)
    return k*k*(3-2*k)


def tile(image, index):
    # Preserve the original alignment of the lips, ears, nose and eye folds.
    # Mask the painted eyes: the moving corneas are separate geometry.
    if image.size != (2048, 2048):
        raise ValueError('Unexpected portrait UV scale')
    region = np.asarray(image.crop((1536, 672, 2048, 1440)).convert('RGB'), dtype=np.float32)
    y, x = np.mgrid[0:768, 0:512]
    u, v = (x + 1536.5)/2048, 1 - (y + 672.5)/2048
    a, b = (v - .48317)*1000, (u - .8385)*1000
    log = np.log(np.maximum(18, region))
    overall = np.median(log[(abs(a) < 57) & (b > -42) & (b < 76)], axis=0)
    variation = log - overall
    pores = log - gaussian_filter(log, (1.75, 1.75, 0))
    signal = 1.95 * variation + 1.18 * pores
    weight = blend(0, 27, np.minimum.reduce([x, 511-x, y, 767-y]))
    weight *= blend(.52, 1.54, ((abs(a)-32)/13.5)**2 + ((b-.9)/4.8)**2)
    weight *= blend(-75, -47, b) * blend(148, 115, b)
    # The brows follow the socket in UV space. Individual short hairs break
    # up the edge even when the expression changes or the eyes are closed.
    brow = Image.new('L', (512, 768))
    pencil = ImageDraw.Draw(brow)
    rng = np.random.default_rng(450 + index)
    for side in (-1, 1):
        for _ in range(310):
            t = rng.uniform(0, 1)
            at = .48317 + side*(.012 + .045*t)
            thick = (1 - t**2) * (2.7 if index < 4 else 2.2)
            height = 11.8 + 8.1 * np.sin(2.86*t) - 4.1*t + rng.normal(0, thick) + side*.54
            dx = 2048*(.8385-height*.001)-1536
            dy = 2048*(1-at)-672
            pencil.line([(dx, dy), (dx+7*t-6, dy-side*4), (dx+12*t-8, dy-side*(6+7*t))],
                        int(rng.integers(62, 219)), 1)
    hairs = np.asarray(brow, dtype=np.float32) / 255
    signal -= (.86*hairs + 1.62*gaussian_filter(hairs, 2.3))[:, :, None]
    # Fine folds follow the eyelids. Keep the highlight alongside the
    # furrow so the two filter back to skin tone at a walking distance.
    side = np.abs(a)
    age = [.21, .54, .16, .96][index % 4]
    def fold(distance, size):
        return np.exp(-((distance-.86)/size)**2) - np.exp(-(distance/size)**2)
    under = b - (7.4 + .37*(side-29) - .027*(side-31)**2)
    wrinkle = fold(under, .86) * blend(17, 24, side) * blend(47, 38, side)
    for offset, slope in ((-2.6, -.28), (.6, .05), (2.9, .38)):
        line = b - offset - slope * (side-46) + .38*np.sin(a*.67 + index)
        wrinkle += fold(line, .64) * blend(41, 48, side) * blend(67, 52, side)
    for i in range(3):
        furrow = b + 27 + 7*i + 1.3*np.cos(a*.09 + .4*i) + .6*np.sin(a*.32 + index)
        wrinkle += .61 * fold(furrow, .81) * blend(44-4*i, 12, side)
    signal += ((.08 + .22*age) * wrinkle)[:, :, None]
    signal = np.clip(signal, -2.7, 1.02) * weight[:, :, None]
    return Image.fromarray(np.rint(128 + np.where(signal < 0, 46, 120) * signal).astype(np.uint8))


def surface(mesh):
    if hashlib.sha256(mesh.read_bytes()).hexdigest() != '8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c':
        raise ValueError('Expected the pinned CC0 HM08 reference')
    xyz, tex, faces = [], [], []
    group = None
    for line in mesh.read_text().splitlines():
        if line.startswith('v '):
            xyz.append([float(x) for x in line.split()[1:]])
        elif line.startswith('vt '):
            tex.append([float(x) for x in line.split()[1:]])
        elif line.startswith('g '):
            group = line.split()[1]
        elif group == 'body' and line.startswith('f '):
            faces.append([[int(x)-1 for x in pair.split('/')[:2]] for pair in line.split()[1:]])
    xyz, tex, faces = map(np.asarray, [xyz, tex, faces])
    # Only the exterior head island; no other part of the source mesh ships.
    p, t = faces[:, :, 0], faces[:, :, 1]
    selected = (xyz[p, 1].min(1) > 6) & (tex[t, 0].min(1) > .64) & (tex[t, 1].min(1) > .14)
    p, t = p[selected], t[selected]
    ids, elements = np.unique(p, return_inverse=True)
    if len(ids) != 3185 or len(elements) != 3116:
        raise ValueError('Unexpected head island')
    coords = np.empty((len(ids), 2))
    coords[elements] = tex[t]
    uv = (coords - [.75, .296875]) / [.25, .375]
    # The only folded UV seam is behind the ears, outside the colour crop.
    uv = np.clip(uv, .001, .999)
    edges = list(zip(elements.ravel(), np.roll(elements, -1, axis=1).ravel()))
    counts = Counter(tuple(sorted(edge)) for edge in edges)
    border = {a: b for a, b in edges if counts[tuple(sorted((a, b)))] == 1}

    def ring(vertex):
        i = np.searchsorted(ids, vertex)
        loop = [int(i)]
        while border[loop[-1]] != i:
            loop.append(int(border[loop[-1]]))
        return loop

    return xyz, ids, elements, uv, ring(745), ring(524), [ring(1082), ring(7774)]


def occlusion(vertices, quads):
    # Visibility around the ear folds, philtrum, lids and nostrils, sampled
    # in head space so the shadows stay registered through animation.
    faces = vertices[quads]
    normals = np.cross(faces[:, 1]-faces[:, 3], faces[:, 2]-faces[:, 0])
    n = np.zeros_like(vertices)
    for i in range(4):
        np.add.at(n, quads[:, i], normals)
    n /= np.linalg.norm(n, axis=1)[:, None]
    samples = np.vstack([vertices, faces.mean(1), ((faces + np.roll(faces, -1, axis=1)) * .5).reshape(-1, 3)])
    cover, total = np.zeros(len(n)), np.zeros(len(n))
    for i in range(72):
        y = (i+.5)/36 - 1
        a = i * 2.399963
        x, z = np.sqrt(1-y*y)*np.array([np.cos(a), np.sin(a)])
        direction = np.array([x, y, z])
        side = np.array([np.sin(a), 0, -np.cos(a)])
        plane = np.rint(samples @ np.stack([side, np.cross(direction, side)]).T / 3.35).astype(int)
        key = plane[:, 0] + plane[:, 1]*128
        key -= key.min()
        depth = samples @ direction
        horizon = np.full(key.max()+1, -np.inf)
        np.maximum.at(horizon, key, depth)
        weight = np.maximum(0, n @ direction)
        cover += weight * blend(3.7, 11, horizon[key[:len(n)]] - depth[:len(n)])
        total += weight
    return 1 - .83 * cover / total


def expressions(folder, ids, eyes):
    # A full mouth-open target is much larger than a conversational opening.
    # Scale the deltas before quantising to tenths of a millimetre.
    hashes = hashlib.sha256()
    def unit(name):
        path = folder / (name + '.target')
        if 'explicitly released as CC0' not in path.read_text():
            raise ValueError(f'Missing CC0 declaration: {name}')
        checksum = hashlib.sha256(path.read_bytes()).hexdigest()
        hashes.update(f'{checksum}  {path.name}\n'.encode())
        data = np.loadtxt(path)
        move = np.zeros((max(ids[-1], int(data[:, 0].max())) + 1, 3))
        move[data[:, 0].astype(int)] = data[:, 1:] * [1000, 1000, -1000]
        return move[ids]
    grin = .88*unit('mouth-corner-puller') + .19*unit('mouth-upward-retraction')
    part = .19*unit('mouth-open')
    brow = unit('eyebrows-left-up') + unit('eyebrows-right-up')
    if hashes.hexdigest() != 'ebd9ce2bff3fdab395dc27eee3d1350401817a2a61c2452872cea55106ae3ef4':
        raise ValueError('Unexpected facial controls; check the pinned revision in ASSETS.md')
    weights = np.column_stack([grin, brow[:, 1], part])
    if np.any(weights[np.ravel(eyes)]) or np.max(np.abs(weights)) > 127:
        raise ValueError('Expression would unseal an eyelid or overflow the packed vertex data')
    return np.rint(weights).astype(int).ravel().tolist()


def heads(folder):
    xyz, ids, quads, uv, collar, mouth, eyes = surface(folder / 'uv-reference.obj')
    base = xyz[ids]
    shapes, hashes = {}, hashlib.sha256()
    for group in ('african', 'asian', 'caucasian'):
        for sex in ('female', 'male'):
            for age in ('old', 'young'):
                name = f'{group}-{sex}-{age}'
                source = folder / (name + '.target')
                if 'explicitly released as CC0' not in source.read_text():
                    raise ValueError(f'Missing CC0 declaration: {name}')
                checksum = hashlib.sha256(source.read_bytes()).hexdigest()
                hashes.update(f'{checksum}  {source.name}\n'.encode())
                morph = np.loadtxt(source)
                delta = np.zeros_like(xyz)
                delta[morph[:, 0].astype(int)] = morph[:, 1:]
                shapes[group, sex, age] = base + delta[ids]
    if hashes.hexdigest() != '7e4cbb152dc1d0670eea366a7f5fb994e6994c336808a77b080c059d5365f403':
        raise ValueError('Unexpected adult morph data; check the pinned revision in ASSETS.md')
    # Fit six distinct adult profiles to the shared scalp and eye pivots.
    models = {}
    for cut, sex, age, mix in [
        ('waves', 'male', .22, [.74, .19, .07]), ('bob', 'female', .35, [.25, .2, .55]),
        ('beard', 'male', .52, [.44, .38, .18]), ('bun', 'female', .12, [.71, .14, .15]),
        ('straw', 'female', .51, [.36, .55, .09]), ('curls', 'male', .1, [.17, .63, .2]),
    ]:
        p = sum(f * ((1-age)*shapes[g, sex, 'young'] + age*shapes[g, sex, 'old'])
                for f, g in zip(mix, ('caucasian', 'african', 'asian')))
        p = (.87*p + .13*base) * 100
        p[:, 1:] -= p[np.searchsorted(ids, [1, 44]), 1:].mean(0)
        x, y, z = p.T
        x *= (1.045 if sex == 'female' else 1.026)
        y *= np.where(y > 0, 105/y.max(), -111/y.min())
        z += 86
        z -= (z.max()-113) * blend(39, 111, z)
        z *= 1 - .071*blend(26, 90, y)
        z *= 1 - .069*blend(0, -89, z)
        x *= 1 - .065*blend(29, 94, y)
        # Restore the visible aperture after the thick lash and lid rims
        # are fitted. Move the complete socket, not just the open boundary.
        socket = blend(31, 14, abs(abs(x)-31)) * blend(16, 5, abs(y)) * blend(61, 75, z)
        y *= 1 + (.23 - .06*age)*socket
        x += .09*(x - np.sign(x)*31)*socket
        # Blend the cut collar into the procedural neck. Keep jaw and ear
        # silhouettes clear of that join when the character turns.
        nape = blend(-35, -87, y)*blend(22, -16, z)
        x *= 1 - .17*nape
        z *= 1 - .16*nape
        y += 8*nape
        x[collar] *= .61
        z[collar] *= .49
        y[collar] += 2
        models[cut] = np.rint(p*10).astype(int).ravel().tolist()
    light = occlusion(base * 100, quads)
    light[collar] *= .67
    light[mouth] *= .26
    x, y, z = base.T
    exposure = blend(26, 7.8, np.abs(y-7.284)*100) * blend(21, 13, abs(abs(x)-.31)*100) * blend(1.17, 1.34, z)
    for loop in eyes:
        exposure[loop] = 1
    lid = np.searchsorted(ids, [63, 60, 57, 54, 1, 0, 6, 9, 12, 15, 18])
    data = dict(uv=np.rint(uv*32767).astype(int).ravel().tolist(),
                quads=quads.ravel().tolist(), mouth=mouth, eyes=eyes, lid=lid.tolist(),
                lobe=int(np.searchsorted(ids, 12075)), motion=expressions(folder, ids, eyes),
                shade=np.rint(light*255).astype(int).tolist(),
                blink=np.rint(exposure*255).astype(int).tolist(), models=models)
    (out / 'rome/head-forms.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')


def main(folder):
    atlas = Image.new('RGB', (2048, 1536))
    female, male = folder / 'skins01_cc0.zip', folder / 'skins02_cc0.zip'
    for j, (path, (digest, names)) in enumerate(zip([male, female], sources)):
        with open(path, 'rb') as file:
            if hashlib.file_digest(file, 'sha256').hexdigest() != digest:
                raise ValueError(f'Unexpected {path.name}. See ASSETS.md.')
        with ZipFile(path) as pack:
            for i, name in enumerate(names):
                key, = [k for k in pack.namelist() if k.endswith('/' + name)]
                with Image.open(pack.open(key)) as image:
                    atlas.paste(tile(image, j*4 + i), (i * 512, j * 768))
    atlas.save(out / 'surfaces/portraits.webp', quality=91, method=6)
    heads(folder)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
