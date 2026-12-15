import * as THREE from 'three';
import type { Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { reproduction } from '../museums-paint';
import { sides, up, workshop } from '../piazza-stone';
import { basin, shelfDepth } from './trevi-basin';
import source from './trevi.webp';

export async function buildTrevi(s: Studio, hdr: boolean) {
  const yard = workshop(s), { b, m } = yard;
  const art = await reproduction(source, 'Trevi / Palazzo Poli', s.high);
  art.material.alphaTest = .48;
  art.material.color.setRGB(1.115, 1.177, 1.365);
  art.material.emissive.setRGB(.085, .102, .123);
  art.material.vertexColors = true;
  // The cutout includes small wedges beyond the flanking figures. Follow their
  // heads and shoulders as well as keying the sky out of the openwork.
  art.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      #include <map_fragment>
      if (vMapUv.y > .82) {
        vec2 crest = vec2(1280. * vMapUv.x - 622., 777. * (1. - vMapUv.y));
        float head = 1. - smoothstep(2.,10.,abs(crest.y - (crest.x < 0. ? 91. : 81.)));
        float shoulder = 39. + 23. * smoothstep(82.,126.,crest.y);
        float outline = max(shoulder,36. + 14. * head);
        float sky = smoothstep(.3,.45,sampledDiffuseColor.b)
          * smoothstep(-.075,.04,sampledDiffuseColor.b - sampledDiffuseColor.r);
        diffuseColor.a *= (1. - sky) * (1. - smoothstep(outline - 1.,outline,abs(crest.x)));
      }
    `);
  };
  art.material.map!.userData.caption = (uv: THREE.Vector2) => {
    const x = uv.x * 1280, y = (1 - uv.y) * 777;
    if (y > 426 && x > 552 && x < 683) return 'Oceanus / Pietro Bracci';
    if (x > 448 && x < 800 && y > 420 && y < 530) return 'Abundance and Salubrity / Filippo della Valle';
    return 'Trevi Fountain / Nicola Salvi and Giuseppe Pannini, 1732–62';
  };
  b.box(m.limestone, [0, 9.1, -5.01], [48.36, 18.2, 10]);
  b.box(m.pale, [0, 10.9, -3.86], [21.5, 21.8, 7.72]);
  b.box(m.limestone, [0, 18.28, -4.92], [48.83, .38, 10.08]);
  b.box(m.pale, [0, 21.98, -3.86], [22.21, .34, 8.14]);
  s.solid('Palazzo Poli', [0, 9.1, -4.92], [48.45, 18.2, 10.16]);

  // Register the relief to the photograph. The apse sits behind the columns;
  // the shell, horses and lower rock shelf project successively into the pool.
  const mound = (x: number, y: number, w: number, h: number) => Math.exp(-(x * x / (w * w) + y * y / (h * h)));
  const tones: number[] = [];
  const facade = sheet(s.high ? 252 : 146, s.high ? 164 : 99, (u, v) => {
    const px = u * 1280, py = (1 - v) * 777, dx = px - 622;
    const waist = THREE.MathUtils.smoothstep(py, 575, 624) * (1 - THREE.MathUtils.smoothstep(Math.abs(dx), 93, 169));
    const x = dx * .0544 * (1 - .246 * waist);
    const y = py < 540 ? 4.7 + (540 - py) * .043
      : 4.7 - (py - 540) * .025 - .32 * THREE.MathUtils.smoothstep(py, 666, 701);
    const cliff = THREE.MathUtils.smoothstep(py, 515, 691);
    let z = .115 + .009 * Math.cos(.078 * dx);
    z += .876 * THREE.MathUtils.smoothstep(228 - Math.abs(dx), 0, 35);
    z -= .51 * mound(dx, py - 403, 58, 156);
    const arch = Math.hypot(dx, .9 * Math.min(0, py - 399));
    z += .177 * mound(arch - 66, py - 369, 6, 56);
    const recess = (1 - THREE.MathUtils.smoothstep(arch, 52, 65)) * (1 - THREE.MathUtils.smoothstep(py, 481, 540));
    const oceanus = THREE.MathUtils.smoothstep(mound(dx, py - 487, 30, 54), .2, .72);
    let shade = 1 - .71 * recess * (1 - oceanus);
    for (const d of [90, 196]) {
      z += .815 * mound(Math.abs(dx) - d, py - 422, 16, 277);
      z += .311 * mound(Math.abs(dx) - d, py - 308, 19, 18);
      shade -= .37 * mound(Math.abs(dx + 15) - d, py - 418, 8, 108);
    }
    const ivory = 1 - THREE.MathUtils.smoothstep(py, 515, 591);
    tones.push(shade * (229 + 15 * ivory), shade * (217 + 38 * ivory), shade * (187 + 68 * ivory));
    z += 1.713 * mound(dx, py - 508, 36, 60) + 1.655 * mound(Math.abs(dx) - 137, py - 558, 59, 39);
    z += .667 * mound(Math.abs(dx) - 140, py - 478, 19, 41) + .83 * mound(dx, py - 107, 83, 42);
    z += cliff * (5.85 + 3.39 * mound(dx, 0, 268, 1) + .472 * Math.sin(dx * .062) + .178 * Math.cos(py * .17 + dx * .1));
    return [x, y, py > 570 ? shelfDepth(x, y, z) : z];
  });
  facade.setAttribute('color', new THREE.Uint8BufferAttribute(tones, 3, true));
  b.add(art.material, facade);
  for (const side of sides) {
    for (const x of [5, 10.72]) {
      b.turned(m.limestone, [side * x, 4.37, .93], up, [[.87, 0], [.87, .54], [.82, .79], [.657, .9],
        [.531, 9.27], [.634, 9.37], [.697, 9.87], [.826, 10.2]], 24);
    }
    for (const y of [5.04, 10.55, 15.73, 16.19, 18.11]) {
      const w = 12.8, h = y === 15.73 ? .407 : .132;
      b.box(m.pale, [side * 17.917, y, .089], [w, h, .748]);
    }
  }
  for (const y of [16.12, 16.47, 21.95])
    b.box(m.pale, [0, y, .954], [22.34, .21, 1.311]);

  const water = basin(yard, hdr);
  b.finish(s.root, 'Roma / Fontana di Trevi');
  return water;
}
