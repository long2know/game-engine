import * as THREE from 'three';

type Band = readonly [columns: number, rows: number, height: number];
const reliefBands = {
  plaster: [[4, 8, .014], [11, 30, .0032], [39, 47, .0014]],
  concrete: [[7, 11, .011], [24, 30, .0065], [66, 59, .0017]],
  paint: [[8, 11, .0032], [25, 32, .0025], [63, 69, .0017]],
  tile: [[6, 8, .0048], [18, 27, .0015], [41, 45, .0007]],
  metal: [[7, 11, .0045], [17, 48, .0037], [39, 75, .0008]],
} as const satisfies Record<string, readonly Band[]>;

export type Response = keyof typeof reliefBands;

export const packedResponse = /* glsl */`
  vec3 responseNormal(vec4 sampleValue) {
    return (255.0 * sampleValue.rgb - 128.0) / 127.0;
  }
  float responseRoughness(vec4 sampleValue, vec3 slope, float strength) {
    float variance = max(0.0, 1.0 - dot(slope, slope));
    return .20 * (sampleValue.a - .5) + .30 * variance * strength * strength;
  }
`;

/** Apply a packed dressing response using the geometry's UVs; textures remain caller-owned. */
export function applyOutdoorResponse(material: THREE.MeshStandardMaterial, response: THREE.Texture,
  weather?: THREE.Texture, strength = 1) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.normalMap = response;
  material.normalScale.setScalar(strength);
  material.customProgramCacheKey = () => `${key}/outdoor-response/${weather ? 'weather' : 'clean'}`;
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    if (weather) shader.uniforms.outdoorWeather = { value: weather };
    shader.fragmentShader = `${packedResponse}
      ${weather ? 'uniform sampler2D outdoorWeather;' : ''}
      ${shader.fragmentShader}`.replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        vec4 outdoorPacked = texture2D(normalMap, vNormalMapUv);
        vec3 outdoorNormal = responseNormal(outdoorPacked);
        ${weather ? /* glsl */`
          vec2 outdoorWear = texture2D(outdoorWeather, vNormalMapUv * .131).rg - .5;
          roughnessFactor += .095 * outdoorWear.g;
          diffuseColor.rgb *= 1. + .15 * outdoorWear.r;
        ` : ''}
        roughnessFactor = clamp(roughnessFactor + responseRoughness(outdoorPacked, outdoorNormal, normalScale.x), .14, 1.);
      `);
  };
  material.needsUpdate = true;
}

function periodicNoise(seed: number) {
  return (cols: number, rows: number) => {
    const values = Float32Array.from({ length: cols * rows }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    });
    const at = (col: number, row: number) => values[(row % rows) * cols + col % cols];
    return (u: number, v: number) => {
      const x = u * cols, y = v * rows;
      const i = Math.floor(x), j = Math.floor(y);
      const a = THREE.MathUtils.smoothstep(x - i, 0, 1), b = THREE.MathUtils.smoothstep(y - j, 0, 1);
      const lerp = THREE.MathUtils.lerp;
      return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b);
    };
  };
}

function mipTexture(name: string, data: Uint8Array, size: number, anisotropy: number) {
  const map = new THREE.DataTexture(data, size, size);
  map.name = `W1 ${name}`;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = anisotropy;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function makeResponse(seed: number, profile: Response, anisotropy: number) {
  const size = profile === 'plaster' || profile === 'tile' ? 128 : 256;
  const field = periodicNoise(seed);
  const bands = reliefBands[profile].map(([x, y, height]) => ({ sample: field(x, y), height }));
  const finish = field(9, 12), grain = field(31, 37);
  const heights = new Float32Array(size * size);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + .5) / size, v = (y + .5) / size;
      const i = y * size + x;
      for (const band of bands) heights[i] += band.sample(u, v) * band.height;
      if (profile === 'concrete') {
        heights[i] -= .004 * THREE.MathUtils.smoothstep(bands[2].sample(u, v), .66, .90) *
          THREE.MathUtils.smoothstep(bands[1].sample(u, v), .47, .76);
      }
      data[4 * i + 3] = Math.round(255 * (.67 * finish(u, v) + .33 * grain(u, v)));
    }
  }
  const at = (x: number, y: number) => heights[(y & (size - 1)) * size + (x & (size - 1))];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * size / 2;
      const dy = (at(x, y - 1) - at(x, y + 1)) * size / 2;
      const scale = 127 / Math.hypot(dx, dy, 1);
      const i = 4 * (y * size + x);
      data[i] = Math.round(128 + dx * scale);
      data[i + 1] = Math.round(128 + dy * scale);
      data[i + 2] = Math.round(128 + scale);
    }
  }
  return mipTexture(`${profile} normal + roughness`, data, size, anisotropy);
}

export function makeWeather(seed: number, anisotropy: number) {
  const size = 256;
  const field = periodicNoise(seed);
  const bands = [field(5, 4), field(13, 15), field(32, 29), field(67, 73)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      for (let i = 0; i < bands.length; i++) {
        data[4 * (y * size + x) + i] = Math.round(255 * bands[i]((x + .5) / size, (y + .5) / size));
      }
    }
  }
  return mipTexture('weather bands', data, size, anisotropy);
}
