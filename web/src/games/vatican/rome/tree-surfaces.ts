import * as THREE from 'three';
import { seed } from '../museums-paint';

const size = 128;

function tile(pixels: Uint8Array, format: THREE.PixelFormat) {
  const map = new THREE.DataTexture(pixels, size, size, format);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Break up the photographed outline in both the colour and shadow passes.
// Keep the centre dense where the wood meets the needles.
function fringe(x: number, y: number, grain: number) {
  const u = (x + .5) * 2 / size - 1, v = (y + .5) * 2 / size - 1;
  const d = u * u + v * v;
  if (d < .18 || d > 1) return d < .18 ? 255 : 0;
  const rim = .69 + .28 * Math.sin(12 * u + 1.86 * Math.cos(10 * v)) * Math.cos(13 * v + 2.46 * Math.sin(9 * u))
    + .143 * Math.sin(37 * v - 24 * u) + .43 * (grain - .5);
  return 255 * THREE.MathUtils.smoothstep(rim - d, -.075, .075);
}

// A single wrap of the bole. The gap between the two nearest plates gives
// the fissures, so the dark seams and the relief follow the same grain.
export async function treeSurfaces(high: boolean, pause?: () => Promise<void>) {
  const random = seed(2471), grain = seed(535), cols = 16, rows = 7;
  const cells = Array.from({ length: cols * rows }, () => [random(), random(), random()]);
  const pixels = new Uint8Array(size * size * 4), mask = new Uint8Array(size * size * 2);
  for (let y = 0; y < size; y++) {
    if (pause && y % 16 === 0) await pause();
    for (let x = 0; x < size; x++) {
      const a = x / size * Math.PI * 2, b = y / size * Math.PI * 2;
      const u = x / size * cols + .21 * Math.sin(3 * b + 2 * Math.cos(a)) + .054 * Math.sin(17 * b + 4 * a);
      const v = y / size * rows + .083 * Math.sin(7 * a + 3 * b) + .054 * random();
      const i = Math.floor(u), j = Math.floor(v);
      let near = Infinity, next = Infinity, warmth = 0;
      for (let r = j - 1; r <= j + 1; r++) for (let c = i - 1; c <= i + 1; c++) {
        const cell = cells[(r + rows) % rows * cols + (c + cols) % cols];
        const d = (u - c - cell[0]) ** 2 + (v - r - cell[1]) ** 2;
        if (d < near) { next = near; near = d; warmth = cell[2]; }
        else if (d < next) next = d;
      }
      const ridge = .49 + .51 * THREE.MathUtils.smoothstep(next - near, .016, .163);
      const fleck = (random() - .5) * 23 + Math.sin(3 * Math.PI * u + b) * 6;
      const k = (y * size + x) * 4;
      pixels[k] = ridge * (109 + 32 * warmth) + fleck;
      pixels[k + 1] = ridge * (91 + 9 * warmth) + fleck;
      pixels[k + 2] = ridge * (83 - 11 * warmth) + fleck;
      pixels[k + 3] = 255;
      mask[(y * size + x) * 2 + 1] = fringe(x, y, grain());
    }
  }
  const map = tile(pixels, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const wood = new THREE.MeshStandardMaterial({ name: 'Roma / corteccia', map, vertexColors: true,
    roughness: .91, bumpMap: high ? map : null, bumpScale: .044 });
  wood.userData.finish = 'wood';
  return { wood, alphaMap: tile(mask, THREE.RGFormat) };
}

export function needles(map: THREE.Texture, alphaMap: THREE.Texture) {
  const leaves = new THREE.MeshStandardMaterial({ name: 'Roma / pini', map, alphaMap, vertexColors: true,
    side: THREE.DoubleSide, alphaTest: .34, alphaToCoverage: true, roughness: .92 });
  leaves.onBeforeCompile = shader => {
    // Shade the volume, not the two sides of each spray. The city's sun is
    // the last direct light; reuse its shadowed irradiance for transmission.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
      #include <map_fragment>
      // At oblique angles, fetch the brighter needles from just inside
      // the silhouette rather than averaging them into the dark heart.
      vec3 spray = texture2D(map, clamp(vMapUv * .916 + .042, .0, 1.), -.72).rgb;
      float lobes = smoothstep(.29, .86, length(vMapUv - .5) * 2.);
      diffuseColor.rgb = mix(diffuseColor.rgb, spray * vColor.rgb, .31 * lobes);
      diffuseColor.rgb *= vec3(.87, .984, .795) * (.79 + .38 * lobes);
      `)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <lights_fragment_begin>', /* glsl */`
      #include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
        float back = saturate(.18 - dot(geometryNormal, directLight.direction));
        float forward = saturate(-dot(geometryViewDir, directLight.direction));
        float thin = .34 + .48 * smoothstep(.023, .128, diffuseColor.g) + .65 * (1. - diffuseColor.a);
        reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(diffuseColor.rgb * vec3(1.12, 1., .6))
          * back * thin * (.16 + .58 * forward * forward);
      #endif
    `);
  };
  return leaves;
}
